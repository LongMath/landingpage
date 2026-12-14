-- CR-EXAM-01 · Bước 2/3 · MIGRATION: Hồ sơ kỳ thi thường trực + Mùa thi theo năm + Cập nhật có kiểm duyệt
-- Chạy SAU 01_backup.sql. Cả tệp chạy trong một giao dịch: lỗi ở đâu thì không có gì thay đổi.
-- Chạy lại được (idempotent). KHÔNG xoá dòng dữ liệu nào.
--
-- Mô hình:
--   competition_profiles        Hồ sơ chung, 1 dòng/kỳ thi (gắn exams.id) — không nhân bản theo năm.
--   olympic_competitions        Giữ nguyên, trở thành "Mùa thi" (edition): thêm profile_id, season_year, ...
--                               URL cũ /ky-thi/chi-tiet.html?id=amo-2026 vẫn dùng slug của bảng này.
--   competition_sources         Nguồn chính thức (URL, loại, độ tin cậy, lần kiểm tra cuối).
--   competition_source_snapshots Lịch sử mỗi lần kiểm tra nguồn (mã băm, trích đoạn, liên kết).
--   competition_update_reviews  Đề xuất thay đổi chờ duyệt (cũ/mới, bằng chứng, người duyệt, lúc công bố).
--   competition_change_log      Nhật ký mọi thay đổi hồ sơ/mùa thi/nguồn, dùng để khôi phục bản trước.
--   competition_bot_config      Mã băm SHA-256 của khoá tác vụ tự động (không lưu khoá gốc).
-- Kho câu hỏi (exams/exam_levels/topics/papers/exam_documents) không bị đụng tới; chỉ tham chiếu qua exams.id.

begin;

create extension if not exists pgcrypto with schema extensions;

do $$ begin
  if to_regclass('backup_cr_exam_01.olympic_competitions') is null then
    raise exception 'Chua chay 01_backup.sql: hay sao luu truoc.';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 0. Hàm tiện ích
-- ---------------------------------------------------------------------------------------------
create or replace function public.competition_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_admin(), false)
$$;

create or replace function public.competition_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Hồ sơ kỳ thi
-- ---------------------------------------------------------------------------------------------
create table if not exists public.competition_profiles (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique check (code ~ '^[A-Z0-9_]{2,20}$'),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  exam_id               uuid unique references public.exams(id) on delete set null,
  name                  text not null check (length(name) between 2 and 200),
  abbr                  text,
  tagline               text,
  intro                 text,
  history               text,
  organizer             text,
  international_founder text,
  vietnam_coordinator   text,
  country               text,
  official_website      text check (official_website is null or official_website ~ '^https?://'),
  educational_goals     text,
  audience              text,
  grades                text,
  khoi_tu               smallint check (khoi_tu between 0 and 12),
  khoi_den              smallint check (khoi_den between 0 and 12),
  divisions             text,
  standard_structure    jsonb not null default '{}'::jsonb,
  awards                text,
  international_round   text,
  result_analysis       text,
  faq                   jsonb not null default '[]'::jsonb check (jsonb_typeof(faq) = 'array'),
  contact               jsonb not null default '{}'::jsonb,
  status                text not null default 'nhap' check (status in ('nhap','da_duyet','an')),
  verified_at           date,
  source_url            text,
  thu_tu                int not null default 100,
  note                  text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint competition_profiles_khoi check (khoi_tu is null or khoi_den is null or khoi_tu <= khoi_den),
  constraint competition_profiles_duyet check (status <> 'da_duyet' or (verified_at is not null and source_url ~ '^https://'))
);
drop trigger if exists competition_profiles_touch on public.competition_profiles;
create trigger competition_profiles_touch before update on public.competition_profiles
  for each row execute function public.competition_touch();

-- ---------------------------------------------------------------------------------------------
-- 2. Mùa thi = bảng olympic_competitions có sẵn (thêm cột, không đổi cột cũ)
-- ---------------------------------------------------------------------------------------------
alter table public.olympic_competitions
  add column if not exists profile_id     uuid references public.competition_profiles(id) on delete set null,
  add column if not exists season_year    int,
  add column if not exists round_label    text,
  add column if not exists location       text,
  add column if not exists rules_specific text,
  add column if not exists edition_status text,
  add column if not exists hidden         boolean not null default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'olympic_competitions_season_year_chk') then
    alter table public.olympic_competitions add constraint olympic_competitions_season_year_chk
      check (season_year is null or season_year between 2000 and 2100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'olympic_competitions_edition_status_chk') then
    alter table public.olympic_competitions add constraint olympic_competitions_edition_status_chk
      check (edition_status is null or edition_status in ('chua_cong_bo','mo_dang_ky','dong_dang_ky','tam_hoan','huy','da_dien_ra'));
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 3. Nguồn chính thức + lịch sử kiểm tra
-- ---------------------------------------------------------------------------------------------
create table if not exists public.competition_sources (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null references public.competition_profiles(id) on delete cascade,
  url             text not null check (url ~ '^https://'),
  label           text,
  source_type     text not null default 'website'
                  check (source_type in ('website','thong_bao','the_le','dang_ky','tai_lieu','mang_xa_hoi','khac')),
  is_official     boolean not null default true,
  social_verified boolean not null default false,
  reliability     text not null default 'chinh_thuc' check (reliability in ('chinh_thuc','cao','trung_binh','thap')),
  active          boolean not null default true,
  watch           boolean not null default true,
  last_checked_at timestamptz,
  last_status     int,
  last_hash       text,
  last_changed_at timestamptz,
  last_error      text,
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (profile_id, url),
  -- Mạng xã hội chỉ được theo dõi khi Admin đã xác minh đó là kênh chính thức.
  constraint competition_sources_mxh check (source_type <> 'mang_xa_hoi' or social_verified or not watch)
);
drop trigger if exists competition_sources_touch on public.competition_sources;
create trigger competition_sources_touch before update on public.competition_sources
  for each row execute function public.competition_touch();

create table if not exists public.competition_source_snapshots (
  id           bigserial primary key,
  source_id    uuid not null references public.competition_sources(id) on delete cascade,
  fetched_at   timestamptz not null default now(),
  http_status  int,
  content_hash text,
  title        text,
  excerpt      text,
  links        jsonb not null default '[]'::jsonb,
  changed      boolean not null default false,
  error        text
);
create index if not exists competition_source_snapshots_src on public.competition_source_snapshots(source_id, fetched_at desc);

-- ---------------------------------------------------------------------------------------------
-- 4. Đề xuất thay đổi chờ duyệt
-- ---------------------------------------------------------------------------------------------
create table if not exists public.competition_update_reviews (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid not null references public.competition_profiles(id) on delete cascade,
  edition_id       uuid references public.olympic_competitions(id) on delete set null,
  source_id        uuid references public.competition_sources(id) on delete set null,
  snapshot_id      bigint references public.competition_source_snapshots(id) on delete set null,
  season_year      int check (season_year is null or season_year between 2000 and 2100),
  field            text not null check (field in (
                     'exam_date','registration_deadline','fee_vnd','fee_includes','mode','location','grades',
                     'rules_specific','official_registration_url','registration_status','round_label',
                     'tai_lieu_moi','thong_bao_moi')),
  old_value        jsonb,
  new_value        jsonb,
  extracted_value  jsonb,
  evidence_url     text,
  evidence_excerpt text,
  verified_on      date,
  evidence_ok      boolean not null default false,
  origin           text not null default 'tu_dong' check (origin in ('tu_dong','thu_cong')),
  status           text not null default 'cho_duyet' check (status in ('cho_duyet','da_duyet','tu_choi','bo_qua')),
  reviewer         uuid,
  reviewed_at      timestamptz,
  published_at     timestamptz,
  review_note      text,
  dedupe_key       text unique,
  created_at       timestamptz not null default now()
);
create index if not exists competition_update_reviews_st on public.competition_update_reviews(status, created_at desc);
create index if not exists competition_update_reviews_pf on public.competition_update_reviews(profile_id, season_year);

-- ---------------------------------------------------------------------------------------------
-- 5. Nhật ký thay đổi + khôi phục
-- ---------------------------------------------------------------------------------------------
create table if not exists public.competition_change_log (
  id         bigserial primary key,
  table_name text not null,
  row_id     uuid,
  action     text not null,
  before     jsonb,
  after      jsonb,
  actor      uuid,
  at         timestamptz not null default now()
);
create index if not exists competition_change_log_at on public.competition_change_log(at desc);

create or replace function public.competition_log_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into competition_change_log(table_name,row_id,action,before,after,actor)
    values (tg_table_name, old.id, tg_op, to_jsonb(old), null, auth.uid());
    return old;
  elsif tg_op = 'UPDATE' then
    if to_jsonb(old) - 'updated_at' = to_jsonb(new) - 'updated_at' then return new; end if;
    insert into competition_change_log(table_name,row_id,action,before,after,actor)
    values (tg_table_name, new.id, tg_op, to_jsonb(old), to_jsonb(new), auth.uid());
    return new;
  else
    insert into competition_change_log(table_name,row_id,action,before,after,actor)
    values (tg_table_name, new.id, tg_op, null, to_jsonb(new), auth.uid());
    return new;
  end if;
end $$;
revoke all on function public.competition_log_change() from public, anon, authenticated;

drop trigger if exists competition_log on public.competition_profiles;
create trigger competition_log after insert or update or delete on public.competition_profiles
  for each row execute function public.competition_log_change();
drop trigger if exists competition_log on public.olympic_competitions;
create trigger competition_log after insert or update or delete on public.olympic_competitions
  for each row execute function public.competition_log_change();
drop trigger if exists competition_log on public.competition_sources;
create trigger competition_log after insert or update or delete on public.competition_sources
  for each row execute function public.competition_log_change();

create table if not exists public.competition_bot_config (
  id           int primary key default 1 check (id = 1),
  token_sha256 text check (token_sha256 ~ '^[0-9a-f]{64}$'),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- 6. Dữ liệu: tạo hồ sơ từ 3 kỳ thi đang công khai (AMO 2026, ITMC 2026, IKMC 2027)
--    Hồ sơ đã duyệt chỉ lấy từ bản ghi đã verified+published; nội dung copy NGUYÊN VĂN, không bổ sung.
-- ---------------------------------------------------------------------------------------------
insert into public.competition_profiles (
  code, slug, exam_id, name, abbr, tagline, history, organizer, international_founder, vietnam_coordinator,
  official_website, educational_goals, audience, grades, khoi_tu, khoi_den, divisions, standard_structure,
  awards, international_round, result_analysis, faq, contact, status, verified_at, source_url, thu_tu, note)
select
  upper(x.ma),
  regexp_replace(lower(x.ma), '[^a-z0-9]+', '-', 'g'),
  x.id,
  o.name,
  upper(coalesce(nullif(o.abbr,''), x.ma)),
  nullif(o.data->>'tagline',''),
  nullif(o.data->>'history',''),
  nullif(o.data->>'organizer',''),
  nullif(o.data->>'international_founder',''),
  nullif(o.data->>'vietnam_coordinator',''),
  case when o.source_url ~ '^https?://' then o.source_url end,
  nullif(o.data->>'educational_goals',''),
  nullif(o.data->>'eligibility',''),
  nullif(o.grades,''),
  nullif(substring(o.grades from '^\s*(\d{1,2})'),'')::smallint,
  nullif(substring(o.grades from '(\d{1,2})\s*$'),'')::smallint,
  nullif(o.data->>'divisions',''),
  jsonb_strip_nulls(jsonb_build_object(
    'exam_format',      nullif(o.data->>'exam_format',''),
    'question_count',   nullif(o.data->>'question_count',''),
    'duration_minutes', case when jsonb_typeof(o.data->'duration_minutes') = 'number' then o.data->'duration_minutes' end,
    'language',         nullif(o.data->>'language',''),
    'negative_marking', nullif(o.data->>'negative_marking',''),
    'topics',           nullif(o.data->>'topics',''))),
  nullif(o.data->>'awards',''),
  nullif(o.data->>'international_round',''),
  nullif(o.data->>'result_analysis',''),
  case when jsonb_typeof(o.data->'faq') = 'array' then o.data->'faq' else '[]'::jsonb end,
  jsonb_strip_nulls(jsonb_build_object(
    'hotline',           nullif(o.data->>'hotline',''),
    'support_email',     nullif(o.data->>'support_email',''),
    'community_url',     nullif(o.data->>'community_url',''),
    'official_logo_url', nullif(o.data->>'official_logo_url',''),
    'terms_url',         nullif(o.data->>'terms_url',''),
    'sample_paper_url',  nullif(o.data->>'sample_paper_url',''))),
  case when o.published and o.verified and o.verified_at is not null and o.source_url ~ '^https://' then 'da_duyet' else 'nhap' end,
  o.verified_at,
  o.source_url,
  x.thu_tu,
  'Tạo từ ' || o.slug || ' (CR-EXAM-01)'
from public.olympic_competitions o
join public.exams x on upper(x.ma) = upper(split_part(o.slug, '-', 1))
where o.profile_id is null
  and o.slug ~ '-20[0-9]{2}$'
  and not exists (select 1 from public.competition_profiles p where p.code = upper(x.ma) or p.exam_id = x.id)
  -- nếu có nhiều mùa cùng kỳ thi, lấy bản xác minh mới nhất làm hồ sơ chung
  and o.id = (select o2.id from public.olympic_competitions o2
              where upper(split_part(o2.slug,'-',1)) = upper(x.ma)
              order by (o2.published and o2.verified) desc, o2.verified_at desc nulls last, o2.updated_at desc limit 1)
on conflict do nothing;

-- Hồ sơ NHÁP (không công khai) cho các kỳ thi khác đang có trong kho ôn luyện, chỉ có mã/tên/ánh xạ.
insert into public.competition_profiles (code, slug, exam_id, name, abbr, status, thu_tu, note)
select upper(x.ma), regexp_replace(lower(x.ma), '[^a-z0-9]+', '-', 'g'), x.id, x.ten, x.ma, 'nhap', x.thu_tu,
       'Hồ sơ nháp tự tạo để ánh xạ kho ôn luyện; cần nhập và xác minh nguồn trước khi duyệt.'
from public.exams x
where x.loai = 'ky_thi'
  and upper(x.ma) ~ '^[A-Z0-9_]{2,20}$'
  and not exists (select 1 from public.competition_profiles p where p.code = upper(x.ma) or p.exam_id = x.id)
on conflict do nothing;

-- Gắn các mùa thi cũ vào hồ sơ; năm mùa thi = năm của ngày thi (hoặc năm trong slug).
update public.olympic_competitions o
set profile_id  = p.id,
    season_year = coalesce(o.season_year,
                           extract(year from o.exam_date)::int,
                           nullif(substring(o.slug from '(20[0-9]{2})'),'')::int)
from public.competition_profiles p
where o.profile_id is null
  and p.code = upper(split_part(o.slug, '-', 1));

create unique index if not exists olympic_competitions_profile_season
  on public.olympic_competitions(profile_id, season_year, coalesce(round_label, ''))
  where profile_id is not null and season_year is not null;

-- Nguồn chính thức: URL nguồn đã xác minh + trang đăng ký chính thức (nếu khác).
insert into public.competition_sources (profile_id, url, label, source_type, is_official, reliability, note)
select distinct on (o.profile_id, rtrim(o.source_url,'/'))
       o.profile_id, o.source_url, 'Website ban tổ chức', 'website', true, 'chinh_thuc',
       'Nguồn đã xác minh ngày ' || to_char(o.verified_at, 'DD/MM/YYYY') || ' (từ ' || o.slug || ')'
from public.olympic_competitions o
where o.profile_id is not null and o.verified and o.source_url ~ '^https://'
on conflict (profile_id, url) do nothing;

insert into public.competition_sources (profile_id, url, label, source_type, is_official, reliability, note)
select distinct on (o.profile_id, rtrim(o.data->>'official_registration_url','/'))
       o.profile_id, o.data->>'official_registration_url', 'Trang đăng ký chính thức', 'dang_ky', true, 'chinh_thuc',
       'Từ ' || o.slug
from public.olympic_competitions o
where o.profile_id is not null and o.verified
  and (o.data->>'official_registration_url') ~ '^https://'
  and not exists (select 1 from public.competition_sources s
                  where s.profile_id = o.profile_id and rtrim(s.url,'/') = rtrim(o.data->>'official_registration_url','/'))
on conflict (profile_id, url) do nothing;

-- ---------------------------------------------------------------------------------------------
-- 7. RLS
-- ---------------------------------------------------------------------------------------------
alter table public.competition_profiles         enable row level security;
alter table public.competition_sources          enable row level security;
alter table public.competition_source_snapshots enable row level security;
alter table public.competition_update_reviews   enable row level security;
alter table public.competition_change_log       enable row level security;
alter table public.competition_bot_config       enable row level security;
alter table public.olympic_competitions         enable row level security;

drop policy if exists cp_read  on public.competition_profiles;
drop policy if exists cp_admin on public.competition_profiles;
create policy cp_read  on public.competition_profiles for select using (status = 'da_duyet' or public.competition_is_admin());
create policy cp_admin on public.competition_profiles for all to authenticated
  using (public.competition_is_admin()) with check (public.competition_is_admin());

drop policy if exists cs_read  on public.competition_sources;
drop policy if exists cs_admin on public.competition_sources;
create policy cs_read on public.competition_sources for select using (
  public.competition_is_admin()
  or (active and is_official and (source_type <> 'mang_xa_hoi' or social_verified)
      and exists (select 1 from public.competition_profiles p where p.id = profile_id and p.status = 'da_duyet')));
create policy cs_admin on public.competition_sources for all to authenticated
  using (public.competition_is_admin()) with check (public.competition_is_admin());

drop policy if exists css_admin on public.competition_source_snapshots;
create policy css_admin on public.competition_source_snapshots for select to authenticated using (public.competition_is_admin());

drop policy if exists cur_read  on public.competition_update_reviews;
drop policy if exists cur_admin on public.competition_update_reviews;
create policy cur_read on public.competition_update_reviews for select using (
  public.competition_is_admin()
  or (status = 'da_duyet' and published_at is not null
      and exists (select 1 from public.competition_profiles p where p.id = profile_id and p.status = 'da_duyet')));
create policy cur_admin on public.competition_update_reviews for all to authenticated
  using (public.competition_is_admin()) with check (public.competition_is_admin());

drop policy if exists ccl_admin on public.competition_change_log;
create policy ccl_admin on public.competition_change_log for select to authenticated using (public.competition_is_admin());

revoke all on public.competition_bot_config from anon, authenticated;
revoke insert, update, delete on public.competition_source_snapshots from anon, authenticated;
revoke insert, update, delete on public.competition_change_log from anon, authenticated;

-- olympic_competitions: thay toàn bộ policy cũ (đã lưu ở backup_cr_exam_01.policies) bằng:
--   khách: chỉ mùa thi đã xác minh + công khai + không bị tạm ẩn; Admin: toàn quyền.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'olympic_competitions' loop
    execute format('drop policy %I on public.olympic_competitions', r.policyname);
  end loop;
end $$;
create policy oc_read  on public.olympic_competitions for select
  using ((published and verified and not hidden) or public.competition_is_admin());
create policy oc_admin on public.olympic_competitions for all to authenticated
  using (public.competition_is_admin()) with check (public.competition_is_admin());

-- ---------------------------------------------------------------------------------------------
-- 8. RPC duyệt đề xuất (Admin) — áp giá trị vào đúng mùa thi, ghi người duyệt và lúc công bố
-- ---------------------------------------------------------------------------------------------
create or replace function public.competition_review_decide(
  p_id uuid, p_decision text, p_value jsonb default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  rv  public.competition_update_reviews%rowtype;
  pf  public.competition_profiles%rowtype;
  ed  public.olympic_competitions%rowtype;
  v   jsonb;
  s   text;
  new_slug text;
begin
  if not public.competition_is_admin() then raise exception 'Khong co quyen'; end if;
  select * into rv from competition_update_reviews where id = p_id for update;
  if not found then raise exception 'Khong tim thay de xuat'; end if;
  if rv.status <> 'cho_duyet' then raise exception 'De xuat da duoc xu ly'; end if;

  if p_decision in ('tu_choi','bo_qua') then
    update competition_update_reviews set status = p_decision, reviewer = auth.uid(), reviewed_at = now(),
      review_note = coalesce(p_note, review_note) where id = p_id;
    return jsonb_build_object('ok', true, 'status', p_decision);
  end if;
  if p_decision <> 'da_duyet' then raise exception 'Quyet dinh khong hop le'; end if;

  v := coalesce(p_value, rv.new_value);
  if v is null or v = 'null'::jsonb then raise exception 'Thieu gia tri'; end if;
  if coalesce(rv.evidence_url,'') !~ '^https://' then raise exception 'Thieu bang chung: can URL nguon https'; end if;
  if rv.verified_on is null then rv.verified_on := current_date; end if;
  select * into pf from competition_profiles where id = rv.profile_id;

  if rv.field not in ('tai_lieu_moi','thong_bao_moi') then
    if rv.edition_id is not null then
      select * into ed from olympic_competitions where id = rv.edition_id for update;
    elsif rv.season_year is not null then
      select * into ed from olympic_competitions
       where profile_id = rv.profile_id and season_year = rv.season_year and coalesce(round_label,'') = ''
       for update;
    else
      raise exception 'De xuat chua xac dinh mua thi (nam)';
    end if;

    if ed.id is null then
      -- Mùa thi mới: chỉ có đúng trường vừa duyệt; mọi trường khác để trống ("Chưa có thông báo chính thức").
      new_slug := pf.slug || '-' || rv.season_year;
      if exists (select 1 from olympic_competitions where slug = new_slug) then
        new_slug := new_slug || '-' || substr(md5(random()::text), 1, 4);
      end if;
      insert into olympic_competitions (slug, name, abbr, profile_id, season_year, published, verified, verified_at, source_url, data)
      values (new_slug, pf.name, pf.abbr, pf.id, rv.season_year, true, true, rv.verified_on, rv.evidence_url, '{}'::jsonb)
      returning * into ed;
    end if;

    s := v #>> '{}';
    case rv.field
      when 'exam_date'             then update olympic_competitions set exam_date = s::date where id = ed.id;
      when 'registration_deadline' then update olympic_competitions set registration_deadline = s::date where id = ed.id;
      when 'grades'                then update olympic_competitions set grades = s where id = ed.id;
      when 'location'              then update olympic_competitions set location = s where id = ed.id;
      when 'rules_specific'        then update olympic_competitions set rules_specific = s where id = ed.id;
      when 'round_label'           then update olympic_competitions set round_label = s where id = ed.id;
      when 'fee_vnd' then
        if jsonb_typeof(v) <> 'number' then v := to_jsonb((regexp_replace(s, '[^0-9]', '', 'g'))::bigint); end if;
        update olympic_competitions set data = jsonb_set(coalesce(data,'{}'::jsonb), '{fee_vnd}', v) where id = ed.id;
      else
        update olympic_competitions set data = jsonb_set(coalesce(data,'{}'::jsonb), array[rv.field], v) where id = ed.id;
    end case;
    update olympic_competitions
       set verified_at = greatest(coalesce(verified_at, rv.verified_on), rv.verified_on)
     where id = ed.id and verified;
  end if;

  update competition_update_reviews
     set status = 'da_duyet', new_value = v, edition_id = coalesce(ed.id, edition_id),
         verified_on = rv.verified_on, reviewer = auth.uid(), reviewed_at = now(), published_at = now(),
         review_note = coalesce(p_note, review_note)
   where id = p_id;
  return jsonb_build_object('ok', true, 'status', 'da_duyet', 'edition_id', ed.id);
end $$;
revoke all on function public.competition_review_decide(uuid, text, jsonb, text) from public, anon;
grant execute on function public.competition_review_decide(uuid, text, jsonb, text) to authenticated;

-- Khôi phục bản trước từ nhật ký (UPDATE → trả về "before"; DELETE → chèn lại dòng đã xoá).
create or replace function public.competition_restore(p_log bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare lg competition_change_log%rowtype; cols text;
begin
  if not public.competition_is_admin() then raise exception 'Khong co quyen'; end if;
  select * into lg from competition_change_log where id = p_log;
  if not found then raise exception 'Khong tim thay nhat ky'; end if;
  if lg.table_name not in ('competition_profiles','olympic_competitions','competition_sources') then
    raise exception 'Bang khong ho tro khoi phuc'; end if;
  if lg.before is null then raise exception 'Ban ghi nay khong co ban truoc (thao tac tao moi)'; end if;
  if lg.action = 'DELETE' then
    execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1) on conflict (id) do nothing',
                   lg.table_name, lg.table_name) using lg.before;
  else
    select string_agg(format('%I = r.%I', column_name, column_name), ', ') into cols
      from information_schema.columns
     where table_schema = 'public' and table_name = lg.table_name
       and column_name not in ('id','created_at','updated_at');
    execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r where t.id = $2',
                   lg.table_name, cols, lg.table_name) using lg.before, lg.row_id;
  end if;
  return jsonb_build_object('ok', true, 'table', lg.table_name, 'row_id', lg.row_id);
end $$;
revoke all on function public.competition_restore(bigint) from public, anon;
grant execute on function public.competition_restore(bigint) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 9. RPC cho tác vụ tự động hằng ngày (GitHub Actions). Xác thực bằng khoá riêng (chỉ lưu SHA-256).
--    Tác vụ chỉ GHI được: lịch sử kiểm tra nguồn + đề xuất 'cho_duyet'. Không sửa được hồ sơ/mùa thi.
-- ---------------------------------------------------------------------------------------------
create or replace function public.competition_bot_auth(p_token text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select token_sha256 into h from competition_bot_config where id = 1;
  if h is null or p_token is null or length(p_token) < 32
     or encode(extensions.digest(p_token, 'sha256'), 'hex') <> h then
    raise exception 'Khoa tac vu khong hop le';
  end if;
end $$;
revoke all on function public.competition_bot_auth(text) from public, anon, authenticated;

create or replace function public.competition_bot_sources(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.competition_bot_auth(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'url', s.url, 'source_type', s.source_type, 'last_hash', s.last_hash,
      'profile_code', p.code, 'profile_name', p.name,
      'last_links', coalesce((select ss.links from competition_source_snapshots ss
                               where ss.source_id = s.id and ss.error is null
                               order by ss.fetched_at desc limit 1), '[]'::jsonb)))
    from competition_sources s join competition_profiles p on p.id = s.profile_id
    where s.active and s.watch and p.status <> 'an'
      and (s.source_type <> 'mang_xa_hoi' or s.social_verified)), '[]'::jsonb);
end $$;
revoke all on function public.competition_bot_sources(text) from public;
grant execute on function public.competition_bot_sources(text) to anon, authenticated;

create or replace function public.competition_bot_ingest(p_token text, p_source uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  src competition_sources%rowtype;
  snap_id bigint;
  changed boolean;
  pr jsonb;
  ed olympic_competitions%rowtype;
  oldv jsonb; newv jsonb; yr int; fld text; n_new int := 0; n_skip int := 0;
begin
  perform public.competition_bot_auth(p_token);
  select * into src from competition_sources where id = p_source and active and watch;
  if not found then raise exception 'Nguon khong ton tai hoac da tat'; end if;

  changed := (p_payload->>'error') is null and (p_payload->>'hash') is not null
             and (src.last_hash is null or src.last_hash <> (p_payload->>'hash'));
  insert into competition_source_snapshots(source_id, http_status, content_hash, title, excerpt, links, changed, error)
  values (src.id, nullif(p_payload->>'http_status','')::int, p_payload->>'hash',
          left(p_payload->>'title', 300), left(p_payload->>'excerpt', 4000),
          coalesce((select jsonb_agg(l) from (select l from jsonb_array_elements(coalesce(p_payload->'links','[]'::jsonb)) l limit 300) z), '[]'::jsonb),
          changed, left(p_payload->>'error', 500))
  returning id into snap_id;

  update competition_sources
     set last_checked_at = now(), last_status = nullif(p_payload->>'http_status','')::int,
         last_error = left(p_payload->>'error', 500),
         last_hash = coalesce(p_payload->>'hash', last_hash),
         last_changed_at = case when changed then now() else last_changed_at end
   where id = src.id;

  if not changed then return jsonb_build_object('changed', false, 'snapshot', snap_id); end if;

  for pr in select * from jsonb_array_elements(coalesce(p_payload->'proposals','[]'::jsonb)) limit 50 loop
    fld := pr->>'field';
    if fld is null or fld not in ('exam_date','registration_deadline','fee_vnd','mode','location','grades',
                                  'official_registration_url','tai_lieu_moi','thong_bao_moi') then
      n_skip := n_skip + 1; continue;
    end if;
    yr := nullif(pr->>'season_year','')::int;
    if yr is not null and (yr < 2000 or yr > 2100) then yr := null; end if;
    newv := pr->'value';
    oldv := null; ed := null;
    if yr is not null then
      select * into ed from olympic_competitions
       where profile_id = src.profile_id and season_year = yr and coalesce(round_label,'') = '' limit 1;
      if ed.id is not null then
        oldv := case fld
          when 'exam_date' then to_jsonb(ed.exam_date::text)
          when 'registration_deadline' then to_jsonb(ed.registration_deadline::text)
          when 'grades' then to_jsonb(ed.grades)
          when 'location' then to_jsonb(ed.location)
          else ed.data->fld end;
      end if;
    end if;
    if oldv is not null and oldv = newv then n_skip := n_skip + 1; continue; end if;

    insert into competition_update_reviews(profile_id, edition_id, source_id, snapshot_id, season_year, field,
        old_value, new_value, extracted_value, evidence_url, evidence_excerpt, verified_on, evidence_ok, origin, dedupe_key)
    values (src.profile_id, ed.id, src.id, snap_id, yr, fld, oldv, newv, newv,
        coalesce(nullif(pr->>'evidence_url',''), src.url), left(pr->>'excerpt', 1000), current_date,
        (yr is not null or fld in ('tai_lieu_moi','thong_bao_moi'))
          and coalesce((pr->>'ambiguous')::boolean, false) = false
          and length(coalesce(pr->>'excerpt','')) >= 10,
        'tu_dong',
        md5(src.profile_id::text || '|' || coalesce(yr::text,'') || '|' || fld || '|' || coalesce(newv::text,'')))
    on conflict (dedupe_key) do nothing;
    if found then n_new := n_new + 1; else n_skip := n_skip + 1; end if;
  end loop;
  return jsonb_build_object('changed', true, 'snapshot', snap_id, 'proposals_new', n_new, 'skipped', n_skip);
end $$;
revoke all on function public.competition_bot_ingest(text, uuid, jsonb) from public;
grant execute on function public.competition_bot_ingest(text, uuid, jsonb) to anon, authenticated;

commit;

-- Kiểm tra nhanh sau khi chạy (một dòng kết quả):
select
  (select count(*) from public.olympic_competitions)                               as so_mua_thi,
  (select count(*) from backup_cr_exam_01.olympic_competitions)                    as so_mua_thi_backup,
  (select string_agg(code || ':' || status, ', ' order by thu_tu) from public.competition_profiles) as ho_so,
  (select string_agg(o.slug || '→' || p.code || ' ' || o.season_year, ', ' order by o.slug)
     from public.olympic_competitions o left join public.competition_profiles p on p.id = o.profile_id) as mua_thi,
  (select count(*) from public.competition_sources)                                as so_nguon,
  (select string_agg(policyname, ', ') from pg_policies where schemaname='public' and tablename='olympic_competitions') as policy_moi;
