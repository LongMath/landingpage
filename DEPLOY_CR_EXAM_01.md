# DEPLOY CR-EXAM-01 — Hồ sơ kỳ thi thường trực + Mùa thi theo năm + Cập nhật có kiểm duyệt

Nhánh `feature/cr-exam-01` · repo `LongMath/landingpage` · Supabase `vmttxgndosucjpysdrzg` · ngày 14/12/2026.

## 1. Audit trước khi sửa (14/12/2026, đọc như khách + đọc mã)

| Hạng mục | Hiện trạng |
|---|---|
| `ky-thi/index.html`, `list.js` | Mỗi dòng `olympic_competitions` (đã `published` + `verified`) là một thẻ. Lọc khối, tên. |
| `ky-thi/chi-tiet.html`, `detail.js` | `?id=<slug>` (vd `amo-2026`). Thông tin chung và thông tin năm trộn chung một bản ghi → mỗi năm phải nhập lại toàn bộ. |
| `shared.js` | Đọc REST `olympic_competitions?select=*` bằng khoá anon. Hàm `safeUrl('')` trả về URL trang chủ → hiện nút "Đề mẫu ↗", "Cộng đồng ↗" rỗng (đã sửa). |
| Admin | Tab "Thông tin Olympic": CRUD `olympic_competitions` (form 1 bản ghi/kỳ thi/năm, ràng buộc công khai cần nguồn https + ngày xác minh). |
| `index.html` (trang chủ) | Khối "Lịch thi Olympic" đọc cùng bảng, link `chi-tiet.html?id=<slug>` — không đổi, vẫn chạy. |
| `olympic_competitions` | **3 bản ghi**, cả 3 công khai + đã xác minh: `amo-2026` (thi 25/10/2026), `itmc-2026` (thi 20/12/2026), `ikmc-2027` (thi 21/03/2027). |
| `exams` | 17 mã: IKMC, SASMO, IMAS, AMO, TIMO, IMSO, TU_DUY (chương trình), HKIMO, ASMO, AMC, ITMC, XIMC, VTMO, SEAMO, FMO, APMOPS, BBB. |
| `exam_levels` / `topics` / `papers` / `exam_documents` | 58 bảng đề · 193 chuyên đề đã đăng · 100 đề tương tác · 310 đề PDF (catalog). Không đổi. |

Sao lưu cục bộ (đọc như khách): `C:\TBL\handover\cr-exam-01\backup\*.anon.json`. Sao lưu đầy đủ trong DB: schema `backup_cr_exam_01` (bước 01).

**Dữ liệu cần Admin xem lại (không tự sửa vì chưa có nguồn đối chiếu):**
- ITMC 2026: "Đơn vị tổ chức" = AKSF và "Dạng đề" trùng nguyên văn IKMC — có vẻ chép nhầm từ IKMC.
- AMO 2026: "Khối lớp" = 1-5 nhưng "Đối tượng/Bảng" ghi lớp 2–12; khẩu hiệu "No pen, no rose".

## 2. Kiến trúc

```
exams (kho ôn luyện, không đổi) ──1:1── competition_profiles (Hồ sơ thường trực, status nhap/da_duyet/an)
                                              │1:n
                                              ├── olympic_competitions (= Mùa thi; giữ bảng cũ + thêm profile_id, season_year,
                                              │                          round_label, location, rules_specific, edition_status, hidden)
                                              ├── competition_sources (URL chính thức, loại, độ tin cậy, theo dõi, lần kiểm tra cuối)
                                              │      └── competition_source_snapshots (lịch sử mỗi lần kiểm tra: hash, tiêu đề, liên kết)
                                              └── competition_update_reviews (đề xuất: cũ/mới, bằng chứng, chờ duyệt → người duyệt, lúc công bố)
competition_change_log (trigger trên hồ sơ/mùa thi/nguồn: before/after → "Khôi phục bản trước")
competition_bot_config (chỉ SHA-256 của khoá tác vụ)
```

- **Không tạo trùng**: mùa thi dùng lại `olympic_competitions` (giữ id, slug, dữ liệu). Hồ sơ gắn `exams.id` (unique) → kho ôn luyện (exam_levels/topics/papers/exam_documents) dùng chung, không nhân bản.
- **URL cũ**: `/ky-thi/chi-tiet.html?id=amo-2026` → tìm mùa có slug đó → mở hồ sơ AMO, mùa 2026 (URL đổi thành `?id=amo&nam=2026`). `?id=amo` mở mùa hiện hành. Trang chủ vẫn link slug mùa thi.
- **Không suy diễn**: trang chi tiết chỉ đọc lịch/hạn/lệ phí/hình thức/địa điểm/quy chế riêng từ **đúng mùa đang xem**. Năm chưa có mùa → "Chưa có thông báo chính thức cho mùa thi này." Mùa đã qua → nhãn "Đã diễn ra" + cảnh báo không áp dụng cho mùa sau. Mùa mới tạo (tay hoặc qua duyệt) luôn trống.
- **RLS**: khách đọc hồ sơ `da_duyet`, mùa thi `published and verified and not hidden`, nguồn chính thức của hồ sơ đã duyệt (MXH chỉ khi đã xác minh), lịch sử đề xuất đã duyệt. Admin (`is_admin()`) toàn quyền. Snapshot/nhật ký/bot_config: khách không đọc/ghi.
- **Duyệt**: RPC `competition_review_decide` (SECURITY DEFINER, kiểm `is_admin()`): bắt buộc URL bằng chứng https; ghi giá trị vào đúng mùa (tạo mùa mới chỉ chứa trường đã duyệt nếu chưa có), ghi người duyệt, `published_at`.
- **Khôi phục**: RPC `competition_restore(log_id)` trả dòng về `before` (UPDATE) hoặc chèn lại (DELETE).
- **Tác vụ tự động**: không có service role key trên trình duyệt hay GitHub. Bot dùng khoá riêng `TBL_BOT_TOKEN` (DB chỉ lưu SHA-256), chỉ gọi được 2 RPC: đọc danh sách nguồn và ghi snapshot + đề xuất `cho_duyet`.

## 3. Migration (chạy trong Supabase SQL Editor, theo thứ tự)

| Tệp | Việc | Ghi chú |
|---|---|---|
| `sql/cr-exam-01/01_backup.sql` | Sao lưu `olympic_competitions`, `exams`, `exam_levels`, policy + ràng buộc cũ vào schema `backup_cr_exam_01` | Chỉ đọc dữ liệu cũ |
| `sql/cr-exam-01/02_migration.sql` | Tạo bảng/cột/RLS/RPC, tạo hồ sơ AMO/ITMC/IKMC (đã duyệt, chép nguyên văn), hồ sơ **Nháp** cho các kỳ thi khác trong kho, gắn 3 mùa thi, tạo nguồn | 1 giao dịch, chạy lại được, **không xoá dòng nào**. Thay policy của `olympic_competitions` (đã sao lưu) |
| `sql/cr-exam-01/03_verify.sql` | 10 kiểm tra, mỗi dòng phải `DAT` | Chỉ đọc |
| `sql/cr-exam-01/99_rollback.sql` | Quay về trạng thái trước | Chỉ khi cần |

Trạng thái: **đã chạy 15/12/2026** (người dùng tự chạy trong SQL Editor). 01: backup 3 mùa thi, 4 policy cũ. 02: 3 mùa = backup 3; policy mới `oc_read`, `oc_admin`; 3 nguồn. 03: cả 10 dòng `DAT`.

## 4. Dữ liệu trước / sau (đã đối chiếu 15/12/2026, đọc như khách)

| | Trước | Sau |
|---|---|---|
| `olympic_competitions` | 3 dòng | 3 dòng, dữ liệu cũ không đổi; thêm `profile_id`, `season_year` (AMO 2026, ITMC 2026, IKMC 2027) |
| `competition_profiles` | — | 3 đã duyệt (AMO, ITMC, IKMC) + Nháp cho 13 kỳ thi còn lại (SASMO, IMAS, TIMO, IMSO, HKIMO, ASMO, AMC, XIMC, VTMO, SEAMO, FMO, APMOPS, BBB); TU_DUY là chương trình nên không tạo |
| `competition_sources` | — | 3 website BTC: kangaroo-math.vn, itmc.vn, thiquocte.hcmussh.edu.vn (trang đăng ký trùng URL nên không thêm) |
| Trang /ky-thi/ | 3 thẻ (theo năm) | 3 thẻ (theo hồ sơ); AMO hiện mùa 2027 "Chưa có thông báo chính thức", có tab 2026 "Đã diễn ra" |

## 5. Tác vụ tự động hằng ngày

- `.github/workflows/competition-watch.yml`: 07:15 giờ VN mỗi ngày + chạy tay (Actions → Run workflow).
- `.github/scripts/competition-watch.mjs`: tải nguồn đang theo dõi, **tôn trọng robots.txt và trang chặn bot** (ghi lỗi để Admin tự kiểm), so mã băm; nếu đổi thì trích xuất bằng quy tắc cố định (ngày dạng dd/mm/yyyy, "ngày … tháng … năm …", tiếng Anh; từ khoá "hạn đăng ký", "ngày thi", "lệ phí", "hình thức thi", "địa điểm", "dành cho lớp a đến b") và liên kết thông báo/tài liệu mới. Không AI, không đoán năm: không xác định được mùa hoặc có nhiều giá trị khác nhau → đánh dấu **thiếu bằng chứng**.
- Máy chủ so với giá trị hiện có, bỏ qua giá trị trùng, chống trùng đề xuất (`dedupe_key`), chỉ tạo `cho_duyet`.
- Chạy thử không ghi: `node .github/scripts/competition-watch.mjs --dry-run https://itmc.vn/`.

**Kích hoạt (người dùng làm, Claude không thấy khoá):**
1. Tạo khoá và mã băm trên máy (khoá vào clipboard, chỉ in mã băm):
   ```powershell
   $b=New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); $t=[Convert]::ToBase64String($b) -replace '[+/=]',''; Set-Clipboard $t; "SHA-256: " + [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($t))).Replace('-','').ToLower()
   ```
2. GitHub → repo → Settings → Secrets and variables → Actions → New repository secret: tên `TBL_BOT_TOKEN`, dán clipboard.
3. Supabase SQL Editor (thay `<MA_BAM>`):
   ```sql
   insert into public.competition_bot_config(id, token_sha256) values (1, '<MA_BAM>')
   on conflict (id) do update set token_sha256 = excluded.token_sha256, updated_at = now();
   ```
4. Actions → "Theo dõi nguồn kỳ thi (CR-EXAM-01)" → Run workflow. Lần đầu chỉ lấy mốc (hash + liên kết), từ lần sau mới có đề xuất.

Chưa có secret thì workflow kết thúc xanh với thông báo "bỏ qua".

## 6. Admin (tab Thông tin Olympic)

Hồ sơ kỳ thi (danh mục, ánh xạ kho, trạng thái, sửa hồ sơ chung, duyệt) · Mùa thi (lọc theo kỳ thi, sửa nội dung bằng form cũ, năm/vòng/địa điểm/quy chế riêng/trạng thái mùa, **Tạm ẩn/Hiện lại**, **Thêm mùa thi** trống) · Nguồn chính thức (thêm/sửa, MXH phải xác minh mới theo dõi, lịch sử kiểm tra) · Thông tin mới phát hiện (cũ ↔ mới, bằng chứng + trích đoạn, cờ thiếu bằng chứng, Duyệt & công bố / sửa giá trị rồi duyệt / Từ chối / Bỏ qua, thêm tay) · Nhật ký (mọi thay đổi + **Khôi phục bản trước**).

## 7. Kiểm thử

| # | Ca | Kết quả |
|---|---|---|
| T1 | Trang danh sách, chế độ dự phòng (chưa migration): 3 thẻ, lọc khối/tên/thời gian/đề tương tác/PDF, số liệu kho | Đạt (cục bộ) |
| T2 | URL cũ `chi-tiet.html?id=amo-2026` mở AMO mùa 2026 "Đã diễn ra" + cảnh báo; tab 2027 "chưa có thông báo" | Đạt (cục bộ) |
| T3 | AMO mùa 2027: "Chưa có thông báo chính thức cho mùa thi này", không hiện ngày/lệ phí 2026 | Đạt (cục bộ) |
| T4 | Nút liên kết rỗng (đề mẫu, cộng đồng) không còn hiện | Đạt (cục bộ) |
| T5 | Bot dry-run 3 nguồn thật: HTTP 200, không bịa đề xuất; bộ quy tắc trên văn bản mẫu trích đúng 6 trường; robots.txt | Đạt |
| T6 | Khách đọc REST sau migration: 3 hồ sơ `da_duyet` (IKMC, AMO, ITMC); 13 hồ sơ Nháp không lộ; 3 mùa gắn đúng (amo-2026→2026, itmc-2026→2026, ikmc-2027→2027), không nhân bản | Đạt |
| T7 | RLS khách: snapshot, nhật ký, đề xuất chưa duyệt trả rỗng; `competition_bot_config` bị từ chối (401); RPC bot với khoá sai bị từ chối (400) | Đạt |
| T8 | Trang danh sách (giao diện mới chạy cục bộ, dữ liệu thật): 3 thẻ theo hồ sơ; khối 1 → IKMC, AMO; Sắp diễn ra → IKMC, ITMC; Đã diễn ra / Chưa có lịch mới → AMO; Có đề tương tác → IKMC, ITMC; Có PDF → cả 3; tìm "kangaroo" → IKMC; bộ lọc ghi vào URL | Đạt |
| T9 | Chuyển mùa: `?id=amo` → mùa 2027 "Chưa có thông báo chính thức cho mùa thi này", không hiện ngày/lệ phí 2026; tab 2026 "Đã diễn ra" hiện 25/10/2026, 500.000đ kèm cảnh báo; `?id=ikmc&nam=2028` → chưa có thông báo | Đạt |
| T10 | URL cũ: `?id=amo-2026` → `?id=amo&nam=2026`; `?id=itmc-2026` → `?id=itmc&nam=2026`; hồ sơ Nháp `?id=sasmo` và mã lạ → "Kỳ thi chưa được công bố" | Đạt |
| T11 | Liên kết kho: IKMC/ITMC → `luyen-thi-olympic.html#MÃ`, `thi-thu.html?loai=luyen_de&ky_thi=MÃ`, `thu-vien-de.html?ky_thi=MÃ` (chọn sẵn đúng kỳ thi), `luyen-tap.html?khoi=N`; AMO (0 chuyên đề, 0 đề tương tác) chỉ hiện Thư viện đề + theo khối | Đạt |
| T12 | Điện thoại 375 px: danh sách và chi tiết không tràn ngang | Đạt |
| T13 | Admin (cục bộ, chưa đăng nhập): 5 mục Hồ sơ / Mùa thi / Nguồn / Thông tin mới / Nhật ký hiện đúng, mở form sửa hồ sơ, 0 lỗi JS | Đạt |
| T14 | Production mã cũ sau migration: /ky-thi/ vẫn 3 thẻ, `chi-tiet.html?id=amo-2026` trả 200 | Đạt |
| T15 | Admin đăng nhập thật trên production (15/12/2026, người dùng cho phép), dùng hồ sơ thử Nháp `TESTCR01`: (a) đề xuất chờ duyệt → khách thấy 0 đề xuất, 0 mùa; (b) Duyệt → tạo mùa `test-cr01-2030` chỉ có đúng trường "Địa điểm" (ngày thi, hạn ĐK, lệ phí trống), `verified_at` = ngày kiểm tra, `source_url` = URL bằng chứng; đề xuất ghi người duyệt + `published_at`; khách đọc được mùa đó; (c) Tạm ẩn → khách thấy 0; (d) Từ chối đề xuất thứ hai → trạng thái `tu_choi`, địa điểm không đổi; (e) Duyệt đề xuất không có URL bằng chứng → bị chặn, vẫn `cho_duyet`; (f) sửa ghi chú hồ sơ rồi "Khôi phục bản trước" → ghi chú về như cũ; nhật ký ghi đủ 6 thao tác; (g) giao diện Admin khi đăng nhập: 17 hồ sơ (gồm hồ sơ thử), 4 mùa, 1 đề xuất chờ duyệt, nhật ký 30 dòng, mùa thử hiện "Tạm ẩn". Sau kiểm đã xoá hồ sơ, mùa và 3 đề xuất thử: còn 16 hồ sơ, 3 mùa, 0 đề xuất (dòng nhật ký giữ lại) | Đạt |

## 8. Deploy

- Migration: xong 15/12/2026 (người dùng chạy trong SQL Editor, 03_verify đều `DAT`).
- Giao diện: PR LongMath/landingpage#16 do người dùng tạo và merge (main @ `c826338`). GitHub Pages triển khai trong khoảng 1–2 phút.
- Kiểm production 15/12/2026, khách chưa đăng nhập:

| # | Ca | Kết quả |
|---|---|---|
| P1 | /ky-thi/: 3 thẻ theo hồ sơ (IKMC sắp diễn ra còn hạn ĐK, ITMC sắp diễn ra 20/12/2026, AMO mùa 2027 "Chưa có thông báo chính thức"); lọc khối 1, Sắp/Đã diễn ra, Có đề tương tác, Có PDF đúng như T8 | Đạt |
| P2 | `chi-tiet.html?id=amo-2026` → `?id=amo&nam=2026`, mùa 2026 "Đã diễn ra" + cảnh báo, tab 2027 "chưa có thông báo"; `?id=amo` → 2027 + thông báo chưa có | Đạt |
| P3 | `?id=ikmc` → 2027, 34 chuyên đề · 31 đề tương tác · 30 PDF · khối 1–6; `?id=itmc-2026` → `?id=itmc&nam=2026`, 41 · 14 · 9; liên kết Chuyên đề `#MÃ`, Luyện đề `?ky_thi=`, Thư viện đề `?ky_thi=` | Đạt |
| P4 | Hồ sơ Nháp `?id=sasmo` → "Kỳ thi chưa được công bố" | Đạt |
| P5 | Điện thoại 375 px: danh sách và chi tiết không tràn ngang | Đạt |
| P6 | URL cũ trả 200: `/`, `/index.html`, `/olympic.html`, `/tuhoc.html`, `/luyentap/`, `/app/thu-vien-de.html?ky_thi=IKMC`, `/app/luyen-thi-olympic.html`, `/admin.html` (đã nạp `admin-ky-thi.js`) | Đạt |
| P7 | Trình duyệt còn giữ `chi-tiet.html` + `shared.js` bản cũ trong cache (GitHub Pages `max-age=600`) mà chạy `detail.js` mới → lỗi `H.loadAll is not a function`, trang kẹt "Đang tải". Chỉ xảy ra trong ≤10 phút với ai mở trang ngay trước deploy | Đã sửa: PR LongMath/landingpage#17 (main @ `f011d7f`), list.js/detail.js tự nạp lại `shared.js` đúng bản; production chạy `v=20261215`, kiểm lại đạt |
| P8 | Thao tác Admin ghi production (T15) | Đạt (xem T15) |

## 9. Rollback

- Giao diện: revert commit merge của PR trên GitHub (Revert) → Pages tự triển khai lại. Giao diện mới cũng tự chạy được khi chưa có bảng mới (chế độ dự phòng), nên có thể rollback DB và giao diện độc lập.
- Dữ liệu/phân quyền: chạy `sql/cr-exam-01/99_rollback.sql` (khôi phục dữ liệu + policy cũ từ `backup_cr_exam_01`, xoá bảng/hàm mới). Muốn giữ đề xuất/nhật ký thì xuất CSV các bảng `competition_*` trước.
- Tắt riêng tác vụ tự động: Actions → workflow → Disable, hoặc xoá dòng trong `competition_bot_config`.
- Gỡ một thay đổi đã công bố: Admin → Nhật ký → Khôi phục bản trước; hoặc Mùa thi → Tạm ẩn.
