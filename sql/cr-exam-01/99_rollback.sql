-- CR-EXAM-01 · ROLLBACK. Chỉ chạy khi cần quay về trạng thái trước migration.
-- Đưa olympic_competitions về đúng dữ liệu + policy đã sao lưu; xoá các bảng/hàm mới.
-- CẢNH BÁO: mọi đề xuất, nguồn, nhật ký và MÙA THI MỚI tạo sau migration sẽ mất.
--           Nếu muốn giữ, xuất các bảng competition_* ra CSV trước khi chạy.

begin;

do $$ begin
  if to_regclass('backup_cr_exam_01.olympic_competitions') is null then
    raise exception 'Khong co ban sao luu backup_cr_exam_01';
  end if;
end $$;

drop trigger if exists competition_log on public.olympic_competitions;

-- 1) Policy: xoá policy mới, tạo lại policy cũ y như bản sao lưu.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'olympic_competitions' loop
    execute format('drop policy %I on public.olympic_competitions', r.policyname);
  end loop;
  for r in select * from backup_cr_exam_01.policies loop
    execute format('create policy %I on public.olympic_competitions as %s for %s to %s %s %s',
      r.policyname, r.permissive, r.cmd,
      (select string_agg(quote_ident(x), ', ') from unnest(r.roles) x),
      case when r.qual is not null then 'using (' || r.qual || ')' else '' end,
      case when r.with_check is not null then 'with check (' || r.with_check || ')' else '' end);
  end loop;
end $$;

-- 2) Dữ liệu: xoá mùa thi tạo sau migration, đưa dòng cũ về bản sao lưu.
delete from public.olympic_competitions o
 where not exists (select 1 from backup_cr_exam_01.olympic_competitions b where b.id = o.id);
drop index if exists public.olympic_competitions_profile_season;
alter table public.olympic_competitions
  drop constraint if exists olympic_competitions_season_year_chk,
  drop constraint if exists olympic_competitions_edition_status_chk,
  drop column if exists profile_id,
  drop column if exists season_year,
  drop column if exists round_label,
  drop column if exists location,
  drop column if exists rules_specific,
  drop column if exists edition_status,
  drop column if exists hidden;

do $$ declare cols text; begin
  select string_agg(format('%I = b.%I', c.column_name, c.column_name), ', ') into cols
    from information_schema.columns c
   where c.table_schema = 'backup_cr_exam_01' and c.table_name = 'olympic_competitions' and c.column_name <> 'id';
  execute 'update public.olympic_competitions o set ' || cols || ' from backup_cr_exam_01.olympic_competitions b where b.id = o.id';
  execute 'insert into public.olympic_competitions select * from backup_cr_exam_01.olympic_competitions b
           where not exists (select 1 from public.olympic_competitions o where o.id = b.id)';
end $$;

-- 3) Bảng và hàm mới.
drop function if exists public.competition_bot_ingest(text, uuid, jsonb);
drop function if exists public.competition_bot_sources(text);
drop function if exists public.competition_bot_auth(text);
drop function if exists public.competition_restore(bigint);
drop function if exists public.competition_review_decide(uuid, text, jsonb, text);
drop table if exists public.competition_update_reviews;
drop table if exists public.competition_source_snapshots;
drop table if exists public.competition_sources;
drop table if exists public.competition_change_log;
drop table if exists public.competition_bot_config;
drop table if exists public.competition_profiles;
drop function if exists public.competition_log_change();
drop function if exists public.competition_touch();
drop function if exists public.competition_is_admin();

commit;

select (select count(*) from public.olympic_competitions) as so_ky_thi,
       (select string_agg(policyname, ', ') from pg_policies where schemaname='public' and tablename='olympic_competitions') as policy;
