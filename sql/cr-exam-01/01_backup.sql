-- CR-EXAM-01 · Bước 1/3 · SAO LƯU (chỉ đọc dữ liệu cũ, ghi vào schema riêng backup_cr_exam_01)
-- Chạy trong Supabase SQL Editor TRƯỚC 02_migration.sql. Chạy lại được (bỏ qua nếu đã có bản sao).
-- Schema backup_cr_exam_01 không nằm trong danh sách schema API nên trình duyệt không đọc được.

create schema if not exists backup_cr_exam_01;
revoke all on schema backup_cr_exam_01 from public, anon, authenticated;

do $$
begin
  if to_regclass('backup_cr_exam_01.olympic_competitions') is null then
    execute 'create table backup_cr_exam_01.olympic_competitions as select * from public.olympic_competitions';
    execute 'create table backup_cr_exam_01.exams as select * from public.exams';
    execute 'create table backup_cr_exam_01.exam_levels as select * from public.exam_levels';
    execute $q$create table backup_cr_exam_01.policies as
      select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
      from pg_policies where schemaname = 'public' and tablename = 'olympic_competitions'$q$;
    execute $q$create table backup_cr_exam_01.constraints as
      select conname, pg_get_constraintdef(oid) as def
      from pg_constraint where conrelid = 'public.olympic_competitions'::regclass$q$;
    execute $q$create table backup_cr_exam_01.columns as
      select table_name, column_name, data_type, is_nullable, column_default
      from information_schema.columns
      where table_schema = 'public'
        and table_name in ('olympic_competitions','exams','exam_levels','topics','papers','exam_documents')$q$;
    execute 'create table backup_cr_exam_01.taken_at as select now() as taken_at';
  end if;
end $$;

-- Kết quả để đối chiếu (chụp màn hình hoặc chép lại):
select
  (select taken_at from backup_cr_exam_01.taken_at)                    as backup_luc,
  (select count(*) from backup_cr_exam_01.olympic_competitions)        as so_ky_thi_backup,
  (select count(*) from public.olympic_competitions)                   as so_ky_thi_hien_tai,
  (select string_agg(slug || case when published and verified then ' (công khai)' else ' (nháp)' end, ', ' order by slug)
     from backup_cr_exam_01.olympic_competitions)                      as cac_ky_thi,
  (select count(*) from backup_cr_exam_01.policies)                    as so_policy_cu,
  (select string_agg(policyname || ' [' || cmd || ']', '; ') from backup_cr_exam_01.policies) as policy_cu,
  (select string_agg(conname, ', ') from backup_cr_exam_01.constraints) as rang_buoc_cu;
