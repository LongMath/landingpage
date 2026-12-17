-- Đăng nhập Google/Facebook — bước 1 (GHI, người dùng chạy trong Supabase SQL Editor).
-- Hiện trạng (đọc ngày 17/12/2026): handle_new_user chèn public.users với ho_ten = coalesce(meta.ho_ten, '').
-- Tài khoản Google/Facebook không có ho_ten nên hồ sơ bị lưu họ tên rỗng (không lỗi).
-- Bản sửa: lấy thêm full_name / name do Google/Facebook gửi. Thân hàm giữ nguyên, chỉ đổi biểu thức ho_ten.
-- Trigger zz_enrollment_from_signup không đổi (chỉ chạy khi meta.dang_ky_hoc = true, và không bao giờ làm hỏng việc tạo tài khoản).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  insert into public.users (id, ho_ten, email, so_dien_thoai)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'ho_ten'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      ''
    ),
    new.email,
    new.raw_user_meta_data->>'so_dien_thoai'
  );
  return new;
end;
$function$;

-- Hoàn tác: chạy lại thân cũ
-- create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $f$
-- begin insert into public.users (id, ho_ten, email, so_dien_thoai) values (new.id, coalesce(new.raw_user_meta_data->>'ho_ten', ''), new.email, new.raw_user_meta_data->>'so_dien_thoai'); return new; end; $f$;
