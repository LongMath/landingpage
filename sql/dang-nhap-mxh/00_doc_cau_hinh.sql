-- Đăng nhập Google/Facebook — bước 0: CHỈ ĐỌC, không thay đổi dữ liệu.
-- Chạy trong Supabase SQL Editor rồi gửi kết quả cho Claude để soạn bản sửa hàm tạo hồ sơ.

-- 1. Hàm tạo hồ sơ khi có tài khoản mới
select pg_get_functiondef('public.handle_new_user'::regproc) as handle_new_user;

-- 2. Các cột bảng public.users (cột nào bắt buộc, giá trị mặc định)
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'users'
order by ordinal_position;

-- 3. Trigger đang gắn trên auth.users
select tgname, pg_get_triggerdef(t.oid) as definition
from pg_trigger t
where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal;
