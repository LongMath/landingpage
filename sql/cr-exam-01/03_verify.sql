-- CR-EXAM-01 · Bước 3/3 · KIỂM TRA (chỉ đọc). Mỗi dòng kết quả phải có ket_qua = 'DAT'.
with t as (
  select 'Giu nguyen so mua thi'::text as kiem_tra,
         (select count(*) from public.olympic_competitions) = (select count(*) from backup_cr_exam_01.olympic_competitions) as ok
  union all
  select 'Du lieu cu khong doi (slug, ten, ngay thi, han DK, data, cong khai)',
         not exists (select 1 from backup_cr_exam_01.olympic_competitions b
                     join public.olympic_competitions o on o.id = b.id
                     where o.slug is distinct from b.slug or o.name is distinct from b.name
                        or o.exam_date is distinct from b.exam_date
                        or o.registration_deadline is distinct from b.registration_deadline
                        or o.data is distinct from b.data or o.published is distinct from b.published
                        or o.verified is distinct from b.verified)
  union all
  select 'AMO 2026, ITMC 2026, IKMC 2027 con va gan dung ho so',
         (select count(*) from public.olympic_competitions o join public.competition_profiles p on p.id = o.profile_id
           where (o.slug, p.code, o.season_year) in (('amo-2026','AMO',2026),('itmc-2026','ITMC',2026),('ikmc-2027','IKMC',2027))) = 3
  union all
  select 'Moi ky thi chi 1 ho so (khong nhan ban theo nam)',
         not exists (select exam_id from public.competition_profiles where exam_id is not null group by exam_id having count(*) > 1)
  union all
  select 'Ho so da duyet deu co nguon https va ngay xac minh',
         not exists (select 1 from public.competition_profiles where status = 'da_duyet' and (source_url !~ '^https://' or verified_at is null))
  union all
  select 'Chi AMO/ITMC/IKMC duoc duyet tu dong; con lai la Nhap',
         (select coalesce(string_agg(code, ',' order by code), '') from public.competition_profiles where status = 'da_duyet') = 'AMO,IKMC,ITMC'
  union all
  select 'Co nguon chinh thuc cho 3 ho so da duyet',
         (select count(distinct profile_id) from public.competition_sources s join public.competition_profiles p on p.id = s.profile_id where p.status = 'da_duyet') = 3
  union all
  select 'RLS bat tren bang moi',
         (select bool_and(relrowsecurity) from pg_class where oid in (
            'public.competition_profiles'::regclass, 'public.competition_sources'::regclass,
            'public.competition_source_snapshots'::regclass, 'public.competition_update_reviews'::regclass,
            'public.competition_change_log'::regclass, 'public.competition_bot_config'::regclass,
            'public.olympic_competitions'::regclass))
  union all
  select 'Khach (anon) khong ghi duoc bang bot_config/snapshot/log',
         not has_table_privilege('anon', 'public.competition_bot_config', 'select')
         and not has_table_privilege('anon', 'public.competition_source_snapshots', 'insert')
         and not has_table_privilege('anon', 'public.competition_change_log', 'insert')
  union all
  select 'Kho cau hoi khong doi (so ky thi, bang de)',
         (select count(*) from public.exams) = (select count(*) from backup_cr_exam_01.exams)
         and (select count(*) from public.exam_levels) = (select count(*) from backup_cr_exam_01.exam_levels)
)
select kiem_tra, case when ok then 'DAT' else 'KHONG DAT' end as ket_qua from t;
