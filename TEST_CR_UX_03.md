# CR-UX-03 — Báo cáo thay đổi và kiểm thử

Ngày: 11/12/2026 · Nhánh: `fix/cr-ux-03` (tách từ `main` @ b501093, đã `git pull`) · Không đổi schema, không đổi dữ liệu, không chạy SQL ghi.

## 1. Tệp đã sửa

| Tệp | Thay đổi |
|---|---|
| `app/tbl-nav.js` (mới) | Thanh điều hướng chung: đánh dấu tab đang chọn (`active` + `aria-current`), nhớ ngữ cảnh (bảng đề / kỳ thi đang xem) trong `sessionStorage` để tab **Chuyên đề Olympic** mở lại đúng lớp, tab **Luyện đề / Thi thử** lọc đúng kỳ thi; kiểu chữ chung cho tab đang chọn và nút Quay lại. Trang nào còn menu cũ thì tự dựng lại đúng thứ tự. |
| 14 trang `app/*.html` có header chuẩn (platform, luyen-thi-olympic, chuyen-de, thi-thu, luyen-theo-khoi, thu-vien-de, tai-lieu, tien-do, bao-cao, phu-huynh, goc-tu-hoc, dang-ky-hoc, quen-mat-khau, dat-lai-mat-khau) | Thay `<nav>` bằng cùng một danh sách, cùng thứ tự: **Trang chủ · Chuyên đề Olympic · Luyện đề · Luyện theo khối · Thi thử · Thư viện đề · Tiến độ**; nạp `tbl-nav.js` ngay sau `</header>`. Trang vẫn độc lập, không gộp tệp. |
| `app/toanbaclong-platform.html` | Logo (header + footer) dẫn về `toanbaclong-platform.html` như mọi trang (trước là `#top`). |
| `app/luyen-thi-olympic.html` | Ẩn kỳ thi / bảng đề / lộ trình không có nội dung đã đăng (không còn "Sắp ra mắt", không ô trống); bỏ thẻ "Nháp"; chuyên đề không có PDF ghi **"Phiếu bài tập PDF đang cập nhật"**; breadcrumb động Trang chủ → Chuyên đề Olympic → Kỳ thi → Khối/Level; địa chỉ `#<id bảng đề>` (cũ) và `#<mã kỳ thi>` (mới, vd `#ITMC`) đều chạy; chọn kỳ thi/lớp cập nhật địa chỉ (replaceState) nên nút Back của trình duyệt quay về đúng lớp; bảng đề có 2–3 nhóm, mỗi nhóm ≥3 chuyên đề (ITMC lớp 3) được chia theo nhóm, các bảng đề khác giữ nguyên thứ tự cũ; điện thoại: hàng chip cuộn ngang, chip đang chọn luôn trong tầm nhìn. |
| `app/chuyen-de.html` | Breadcrumb đủ 5 chặng (mỗi chặng là liên kết), nút **← Quay lại danh sách <lớp>** về đúng bảng đề, tiêu đề tab theo tên chuyên đề; khu Bài giảng ghi "Phiếu bài tập PDF đang cập nhật" khi chưa có PDF; bỏ thẻ "Sắp ra mắt" ở Lý thuyết/Sổ tay trống. |
| `app/thi-thu.html` | Đọc `?loai=` và `?ky_thi=` (trước đây bị bỏ qua: tab Luyện đề và Thi thử mở cùng danh sách "Tất cả"); đổi bộ lọc thì cập nhật địa chỉ để Back giữ bộ lọc. |
| `app/goc-tu-hoc.html` | Nút Đăng nhập/Đăng ký giả (`href="#"`, thẻ "Sắp ra mắt") dẫn về hộp đăng nhập thật của Platform (`?auth=login|register`). |
| `TEST_CR_UX_03.md` | Báo cáo này. |

Không sửa: `admin.html`, `admin-bo-de.js`, công cụ nhập CR19 Topic Factory, `index.html`, các trang gốc cũ (`olympic.html`, `tuhoc.html`, `danhgia.html`, `luyentap/`, `ky-thi/`).

## 2. Đối chiếu dữ liệu thật ITMC K3/K4 (đọc như khách, khoá anon, 11/12/2026)

| | ITMC lớp 3 | ITMC lớp 4 |
|---|---|---|
| Chuyên đề Đã đăng | **16** = 8 `ITMC-K3-01…08` (nhóm "Tư duy logic – Quy luật – Thống kê") + 8 `ITMC-K3-TH-01…08` (nhóm "Tổ hợp – Đếm có hệ thống", có từ trước) | **10** `ITMC-K4-01…10` |
| Quyền | Thành viên (cả 16) | Thành viên (cả 10) |
| Bài thử khách thấy | 3/chuyên đề ở K3-01…08; **0** ở K3-TH-01…08 dù `so_bai_thu = 3` | 3/chuyên đề |
| PDF | 16/16, mỗi chuyên đề 1 tệp `ly_thuyet_day_du`, Thành viên, bucket `tai-lieu-rieng`; đường dẫn tệp khớp đúng id và mã chuyên đề (16/16) | **0** — hiện "Phiếu bài tập PDF đang cập nhật" |
| Lý thuyết / thuật ngữ | Khách không đọc được (RLS theo quyền Thành viên — đúng). Gói nguồn `goi-itmc-k3/*.json` có `ly_thuyet_md` và `thuat_ngu`. | như K3 (gói `goi-itmc-k4`, 24 thuật ngữ ở K4-01) |

Lệch so với mô tả CR: CR ghi ITMC lớp 3 có 8 chuyên đề, thực tế trang có 16 (thêm 8 chuyên đề Tổ hợp đã đăng từ trước). Không đổi dữ liệu; trang chia 2 nhóm để không xen kẽ số 1–8 của hai bộ.

## 3. Nháp và RLS (đọc như khách)

| Bảng | Khách đọc được | Kết luận |
|---|---|---|
| topics | 168 dòng, tất cả `da_dang` | Nháp bị RLS chặn |
| materials | 108 dòng, tất cả `da_dang`, không dòng nào thuộc chuyên đề khách không thấy | đạt |
| problems | chỉ thuộc chuyên đề đã đăng (0 dòng lạc) | đạt |
| topic_content / topic_terms | 3 / 64 dòng, đều thuộc chuyên đề Công khai đã đăng | đạt |
| exam_levels, papers (`list_papers`) | 33 / 93, tất cả `da_dang` | đạt |
| Storage `tai-lieu-rieng` | khách xin link ký → bị từ chối | đạt |

Trang `chuyen-de.html#<id Nháp>`: RLS trả rỗng → "Không tìm thấy chuyên đề" (kiểm bằng id không tồn tại; khách không lấy được id Nháp thật). Lọc trong JavaScript chỉ để giao diện gọn, không phải lớp bảo mật.
**Chưa kiểm chứng:** RLS với tài khoản Thành viên/Trả phí đã đăng nhập (không có tài khoản thử; không dùng mật khẩu người dùng).

## 4. Bảng đối chiếu trang

| Trang | Vai trò | Nguồn dữ liệu | Đường vào | Đường ra | Lỗi trước CR-UX-03 | Cách sửa |
|---|---|---|---|---|---|---|
| `index.html` (Landing) | Giới thiệu, bán gói | tĩnh | domain gốc | "Vào học" → Platform; Chuyên đề/Luyện đề/Thi thử/Luyện theo khối | — | Không đổi |
| `app/toanbaclong-platform.html` | Trang chủ học tập duy nhất | Supabase Auth | Landing, logo/tab Trang chủ mọi trang | 6 phân hệ qua menu + thẻ Chuyên đề / Luyện đề ở đầu trang | Logo trỏ `#top`; menu khác các trang | Logo → platform; menu chuẩn |
| `app/luyen-thi-olympic.html` | Kho chuyên đề: Kỳ thi → Khối | exams, exam_levels, topics, materials (da_dang), videos | Tab Chuyên đề Olympic, Platform, breadcrumb, Quay lại | `chuyen-de.html#id`, tải PDF | Hiện kỳ thi/bảng đề rỗng + "Sắp ra mắt"; chọn kỳ thi không lưu vào địa chỉ; breadcrumb tĩnh; K3 xen kẽ 2 bộ | Lọc nội dung rỗng, hash `#level`/`#MÃ`, breadcrumb động, chia nhóm |
| `app/chuyen-de.html` | Học 1 chuyên đề: Lý thuyết, Bài giảng, Sổ tay, Bài tập | topics, topic_content, topic_terms, problems, materials, videos, RPC chấm | Nút "Học chuyên đề", link trực tiếp | Breadcrumb, Quay lại | Breadcrumb thiếu kỳ thi/chuyên đề, không có Quay lại, "Sắp ra mắt" ở khu trống | Breadcrumb 5 chặng, nút Quay lại, câu PDF chuẩn |
| `app/thi-thu.html` | Luyện đề / Thi thử / Kiểm tra tuần | RPC list_papers, attempts | Tab Luyện đề, Thi thử; Platform | Làm bài `#lam/…`, kết quả | Bỏ qua `?loai=` | Đọc/ghi `?loai`, `?ky_thi` |
| `app/luyen-theo-khoi.html`, `app/luyen-tap.html` | Luyện theo khối, luyện tuỳ chọn | Supabase | Tab Luyện theo khối | chuyen-de (practice) | Menu khác | Menu chuẩn (luyen-tap.html giữ header gọn riêng) |
| `app/thu-vien-de.html`, `app/tai-lieu.html` | Thư viện | Supabase | Tab Thư viện đề | — | Menu khác | Menu chuẩn |
| `app/tien-do.html`, `bao-cao.html`, `phu-huynh.html` | Tiến độ, báo cáo, phụ huynh | practice_log, attempts | Tab Tiến độ | Góc tự học, Báo cáo (liên kết trong trang) | Menu khác; "Góc tự học", "Báo cáo" chiếm 2 tab | Gộp dưới tab Tiến độ |
| `app/goc-tu-hoc.html` | Tài liệu bổ trợ (tĩnh) | không | Thẻ Góc tự học ở Platform, Tiến độ | — | Nút Đăng nhập/Đăng ký giả | Dẫn về đăng nhập Platform |
| `admin.html` | Quản lý Nháp/Đã đăng | Supabase (is_admin) | trực tiếp | — | — | Không đổi |

Phiên đăng nhập: mọi trang dùng `createClient(SUPABASE_URL, ANON)` mặc định, cùng origin → cùng khoá `localStorage` `sb-vmttxgndosucjpysdrzg-auth-token`, nên dùng chung một phiên.

## 5. Kiểm thử TC01–TC12

Môi trường: bản cục bộ của nhánh (`http://localhost:8765`, máy chủ tĩnh) đọc Supabase thật bằng khoá anon, trong trình duyệt của app; khách chưa đăng nhập. "Tự động" = script Node/JS đọc dữ liệu hoặc DOM; "Trình duyệt" = thao tác bấm thật.

| Ca | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC01 | Landing → Platform | Tự động: link "Vào học" `/app/toanbaclong-platform.html`, trang trả 200; logo/tab Trang chủ của 16 trang đều trỏ platform | **Đạt** |
| TC02 | Platform → Chuyên đề → ITMC K3 | Trình duyệt: `luyen-thi-olympic.html#<K3>` → chip ITMC + ITMC lớp 3, 16 chuyên đề, 2 nhóm, breadcrumb đúng | **Đạt** |
| TC03 | → ITMC K4 | Trình duyệt: bấm "ITMC lớp 4" → 10 chuyên đề, địa chỉ + breadcrumb đổi theo | **Đạt** (lỗi breadcrumb không đổi khi bấm lớp được phát hiện và đã sửa) |
| TC04 | Lý thuyết, thuật ngữ K3 theo ID | Trình duyệt: "Học chuyên đề" mở đúng `chuyen-de.html#<id>`, đúng tên/nhóm/3 bài thử; khách thấy khoá Lý thuyết/Sổ tay (đúng quyền). Nhánh hiển thị lý thuyết + sổ tay kiểm bằng dữ liệu giả lập trong trang | **Đạt một phần** — nội dung lý thuyết/thuật ngữ thật khi đăng nhập Thành viên **chưa kiểm chứng** |
| TC05 | Lý thuyết K4 khi chưa có PDF | Giả lập Thành viên trên K4-01: Lý thuyết hiện, Bài giảng ghi đúng "Phiếu bài tập PDF đang cập nhật"; danh sách K4 ghi cùng câu ở 10/10 thẻ | **Đạt một phần** — dữ liệu thật khi đăng nhập chưa kiểm chứng |
| TC06 | PDF K3 đúng tệp, đúng quyền | Tự động: 16/16 PDF khớp id + mã chuyên đề, quyền Thành viên; khách thấy "Đăng nhập để tải", xin link ký bị từ chối | **Đạt** với khách; tải bằng tài khoản Thành viên **chưa kiểm chứng** |
| TC07 | Nháp không hiện với người học | Tự động (RLS, mục 3) + DOM: 0 thẻ "Nháp", 0 "Sắp ra mắt" ở kho chuyên đề; id lạ → "Không tìm thấy chuyên đề" | **Đạt** (khách) |
| TC08 | Admin vẫn quản lý Nháp | `admin.html` không đổi; không đăng nhập được Admin trong phiên này | **Chưa kiểm chứng** |
| TC09 | Quyền khách / Thành viên / Trả phí | Khách: đạt (3 bài thử, khoá lý thuyết, khoá PDF). Logic quyền không bị sửa | Khách **Đạt**; Thành viên, Trả phí **chưa kiểm chứng** |
| TC10 | Chuyên đề → Platform → Luyện đề → Quay lại | Trình duyệt: chuyen-de K4-01 → Trang chủ → tab Luyện đề mở `thi-thu.html?loai=luyen_de&ky_thi=ITMC` (tab Luyện đề sáng, lọc ITMC, 14 đề) → Back → Platform → Back → đúng chuyên đề K4-01; nút "Quay lại danh sách ITMC lớp 4" → đúng ITMC + lớp 4 | **Đạt** |
| TC11 | PC, tablet, mobile | Tự động 16 trang × 375/768/1280 px (48 lượt): không tràn ngang, header 1 hàng (63 px), menu đủ 7 mục đúng thứ tự, tab đang chọn đúng cả menu ngang lẫn menu 3 gạch; 1024 px kho chuyên đề đạt; chụp màn hình 375 px kho chuyên đề, menu 3 gạch, chuyên đề | **Đạt** (lỗi breadcrumb bị ẩn trên điện thoại và chip đang chọn bị khuất đã sửa) |
| TC12 | Không ảnh hưởng IKMC, TIMO, IMAS, SASMO, SEAMO, VTMO, APMOPS | Tự động: duyệt mọi kỳ thi/bảng đề — số chuyên đề khớp `trang-thai-ky-thi.js` (IKMC 17+5, SASMO 6+6, IMAS 19, TIMO 14, SEAMO 16, APMOPS 5, ITMC 15/16/10, Toán tư duy 8/12/19), thứ tự giữ như cũ (chỉ ITMC lớp 3 chia nhóm). VTMO (0 chuyên đề, 1 đề) không còn hiện ở Chuyên đề Olympic, đề VTMO vẫn ở Luyện đề/Thi thử | **Đạt** |

URL cũ (trả 200 trên bản cục bộ): `/index.html`, `/olympic.html`, `/tuhoc.html`, `/danhgia.html`, `/luyentap/`, `/ky-thi/`, `/app/luyen-tap.html`, `/app/ho-so-hoc-sinh.html`, `/app/danhgia/`, `/admin.html`; `luyen-thi-olympic.html#<id bảng đề>` và `chuyen-de.html#<id>` vẫn chạy.

## 6. Tồn tại

1. Chưa kiểm chứng với tài khoản Thành viên, Trả phí, Admin (TC04–TC06 phần đăng nhập, TC08, TC09). Cần người dùng đăng nhập trên bản xem trước/production để kiểm.
2. ITMC-K3-TH-01…08: `so_bai_thu = 3` nhưng khách thấy 0 bài thử (các bài có thể chưa đăng hoặc thiếu bài số 1–3). Chưa sửa dữ liệu — cần kiểm trong Admin.
3. `app/luyen-tap.html` và `app/ho-so-hoc-sinh.html` dùng header gọn riêng, chưa có menu 7 mục.
4. Còn "Sắp ra mắt" ở tính năng tĩnh (mindmap Góc tự học, khối 3–5 Luyện theo khối, điểm/huy hiệu Platform) — không phải chuyên đề Nháp, ngoài phạm vi.
5. "Góc tự học" và "Báo cáo" không còn là tab riêng; vào qua thẻ ở Platform và liên kết trong Tiến độ / Phụ huynh.
6. Platform: nút "Mầm non" vẫn `href="#"` (có từ trước).

## 7. Rollback

- Chưa merge: đóng PR, xoá nhánh `fix/cr-ux-03`.
- Đã merge: `git revert -m 1 <commit merge>` rồi đẩy lên `main` qua PR; GitHub Pages tự triển khai lại. Không có thay đổi dữ liệu hay schema nên không cần rollback phía Supabase. `sessionStorage` `tbl.nav.ctx` tự hết khi đóng tab.
