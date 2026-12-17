# Đăng nhập Google / Facebook — hướng dẫn bật

Mã trang đã sẵn sàng: `app/tbl-auth.js` (nạp qua `app/tbl-nav.js`) tự chèn nút **Tiếp tục với Google / Facebook** vào khung Đăng nhập và Đăng ký của mọi trang trong /app. Nút **chỉ hiện khi nhà cung cấp đã bật trên Supabase**, nên chưa làm các bước dưới thì trang vẫn như cũ.

Địa chỉ dùng chung:
- Callback Supabase: `https://vmttxgndosucjpysdrzg.supabase.co/auth/v1/callback`
- Trang chủ: `https://toanbaclong.com`
- Chính sách bảo mật: `https://toanbaclong.com/chinh-sach-bao-mat.html`
- Xoá dữ liệu: `https://toanbaclong.com/chinh-sach-bao-mat.html#xoa-du-lieu`

## Bước 0 — Kiểm hàm tạo hồ sơ (bắt buộc, trước khi bật)
Chạy `sql/dang-nhap-mxh/00_doc_cau_hinh.sql` (chỉ đọc) trong Supabase SQL Editor, gửi kết quả cho Claude.
Lý do: hàm `handle_new_user` tạo hồ sơ `public.users` từ `ho_ten`, `so_dien_thoai` của form email. Tài khoản Google/Facebook không có hai trường này; nếu cột nào bắt buộc thì việc tạo tài khoản sẽ lỗi ("Database error saving new user"). Claude soạn bản sửa, bạn chạy.

## Bước 1 — Supabase: địa chỉ được phép quay về
Supabase → Authentication → URL Configuration:
- Site URL: `https://toanbaclong.com`
- Redirect URLs → Add URL: `https://toanbaclong.com/**`

## Bước 2 — Google
1. https://console.cloud.google.com → tạo dự án mới, tên `Toan Bac Long`.
2. Menu → **Google Auth Platform** (hoặc APIs & Services → OAuth consent screen) → Get started:
   - App name: `Toán Bác Long`; User support email: email của bạn.
   - Audience: **External**.
   - Contact email: email của bạn → Create.
3. **Branding**: App home page `https://toanbaclong.com`, Privacy policy `https://toanbaclong.com/chinh-sach-bao-mat.html`; Authorized domains: thêm `toanbaclong.com` và `supabase.co` → Save.
4. **Audience** → bấm **Publish app** (để mọi người đăng nhập được, không chỉ người thử). Chỉ dùng email/tên nên không phải chờ Google duyệt.
5. **Clients** → Create client → Application type **Web application**:
   - Authorized JavaScript origins: `https://toanbaclong.com`
   - Authorized redirect URIs: `https://vmttxgndosucjpysdrzg.supabase.co/auth/v1/callback`
   - Create → chép **Client ID** và **Client secret**.
6. Supabase → Authentication → Sign In / Providers → **Google** → Enable → dán Client ID, Client secret → Save.

## Bước 3 — Facebook
1. https://developers.facebook.com → My Apps → **Create App**.
   - Use case: **Authenticate and request data from users with Facebook Login**.
   - App name `Toán Bác Long`, email liên hệ → Create.
2. Use cases → Facebook Login → **Customize**:
   - Permissions: thêm **email** (public_profile có sẵn).
   - Settings → **Valid OAuth Redirect URIs**: `https://vmttxgndosucjpysdrzg.supabase.co/auth/v1/callback` → Save.
3. App settings → **Basic**:
   - App domains: `toanbaclong.com`
   - Privacy Policy URL: `https://toanbaclong.com/chinh-sach-bao-mat.html`
   - User data deletion → Data deletion instructions URL: `https://toanbaclong.com/chinh-sach-bao-mat.html#xoa-du-lieu`
   - Category: Education; App icon (1024×1024) → Save. Chép **App ID** và **App secret** (bấm Show).
4. Chuyển ứng dụng sang **Live / Published** (nút ở đầu trang). Facebook có thể yêu cầu xác minh doanh nghiệp/nhà phát triển trước khi Live; trong lúc chờ chỉ tài khoản có vai trò trong ứng dụng đăng nhập được.
5. Supabase → Sign In / Providers → **Facebook** → Enable → dán App ID (Client ID), App secret → Save.

## Bước 4 — Kiểm
Mở `https://toanbaclong.com/app/toanbaclong-platform.html?auth=register` → thấy nút Google/Facebook → đăng nhập → quay về đúng trang, góc phải hiện "Xin chào, <tên>".
Tài khoản đã đăng ký bằng email trùng Gmail: Supabase tự gộp khi email đã xác nhận.

## Gỡ
Tắt provider trong Supabase → nút tự ẩn, trang trở lại như cũ (không cần sửa mã).
