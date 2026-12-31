/* CR-EXAM-01 · Khu quản lý kỳ thi trong Admin (tab "Thông tin Olympic").
 * Hồ sơ kỳ thi (competition_profiles) · Mùa thi (olympic_competitions) · Nguồn chính thức (competition_sources)
 * · Thông tin mới phát hiện (competition_update_reviews, duyệt qua RPC competition_review_decide)
 * · Nhật ký (competition_change_log, khôi phục qua RPC competition_restore).
 * Dùng các biến chung của admin.html: sb, $, esc, toast, friendlyError, S. Mọi quyền thật nằm ở RLS + RPC kiểm is_admin(). */
(function () {
  'use strict';
  var K = { pane: 'profiles', profiles: [], editions: [], sources: [], reviews: [], log: [], ready: false, missing: false, editP: null, editS: null };
  var FIELD = { exam_date: 'Ngày thi', registration_deadline: 'Hạn đăng ký', fee_vnd: 'Lệ phí (VNĐ)', fee_includes: 'Lệ phí bao gồm', mode: 'Hình thức', location: 'Địa điểm', grades: 'Khối dự thi', rules_specific: 'Quy chế riêng', official_registration_url: 'Link đăng ký', registration_status: 'Tình trạng đăng ký', round_label: 'Vòng thi', tai_lieu_moi: 'Tài liệu mới', thong_bao_moi: 'Thông báo mới' };
  var ST_P = { nhap: 'Nháp', da_duyet: 'Đã duyệt (công khai)', an: 'Tạm ẩn' };
  var ST_R = { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tu_choi: 'Từ chối', bo_qua: 'Bỏ qua' };
  var SRC_T = { website: 'Website BTC', thong_bao: 'Trang thông báo', the_le: 'Thể lệ / quy chế', dang_ky: 'Trang đăng ký', tai_lieu: 'Tài liệu', mang_xa_hoi: 'Mạng xã hội', khac: 'Khác' };
  var ED_ST = { '': '(tự tính theo ngày)', chua_cong_bo: 'Chưa công bố', mo_dang_ky: 'Đang mở đăng ký', dong_dang_ky: 'Đã đóng đăng ký', tam_hoan: 'Tạm hoãn', huy: 'Đã huỷ', da_dien_ra: 'Đã diễn ra' };
  var P_TEXT = ['name', 'abbr', 'tagline', 'intro', 'history', 'organizer', 'international_founder', 'vietnam_coordinator', 'country', 'official_website', 'educational_goals', 'audience', 'grades', 'divisions', 'awards', 'international_round', 'result_analysis', 'source_url', 'note'];
  var P_LONG = { intro: 1, history: 1, educational_goals: 1, audience: 1, divisions: 1, awards: 1, international_round: 1, result_analysis: 1, note: 1 };
  var P_LABEL = { name: 'Tên kỳ thi *', abbr: 'Viết tắt', tagline: 'Khẩu hiệu', intro: 'Giới thiệu', history: 'Lịch sử & quy mô', organizer: 'Đơn vị tổ chức', international_founder: 'Sáng lập / bảo trợ', vietnam_coordinator: 'Điều phối tại Việt Nam', country: 'Quốc gia', official_website: 'Website chính thức', educational_goals: 'Mục tiêu', audience: 'Đối tượng / điều kiện dự thi', grades: 'Khối lớp (vd 1-5)', divisions: 'Bảng / cấp độ', awards: 'Giải thưởng', international_round: 'Vòng tiếp theo', result_analysis: 'Kết quả', source_url: 'URL nguồn xác minh hồ sơ (https://) *', note: 'Ghi chú nội bộ' };
  var STRUCT = { exam_format: 'Dạng đề', question_count: 'Số câu', duration_minutes: 'Thời gian (phút)', language: 'Ngôn ngữ', negative_marking: 'Cách tính điểm', topics: 'Phạm vi kiến thức' };
  var CONTACT = { hotline: 'Hotline / Zalo BTC', support_email: 'Email BTC', community_url: 'Link cộng đồng', official_logo_url: 'Logo chính thức (URL)', terms_url: 'Link thuật ngữ', sample_paper_url: 'Link đề mẫu' };

  function h(v) { return esc(v); }
  function opt(map, sel) { return Object.keys(map).map(function (k) { return '<option value="' + h(k) + '"' + (String(k) === String(sel == null ? '' : sel) ? ' selected' : '') + '>' + h(map[k]) + '</option>'; }).join(''); }
  function pName(id) { var p = K.profiles.find(function (x) { return x.id === id; }); return p ? p.code : '—'; }
  function profileOpts(sel, blank) { return (blank ? '<option value="">' + h(blank) + '</option>' : '') + K.profiles.map(function (p) { return '<option value="' + h(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + h(p.code + ' · ' + p.name) + '</option>'; }).join(''); }
  function dmy(x) { if (!x) return '—'; var d = String(x).slice(0, 10).split('-'); return d.length === 3 ? d[2] + '/' + d[1] + '/' + d[0] : String(x); }
  function dt(x) { if (!x) return '—'; try { return new Date(x).toLocaleString('vi-VN'); } catch (e) { return String(x); } }
  function show(v, field) { if (v === null || v === undefined) return '<i class="muted">(trống)</i>'; if (typeof v === 'object') { var u = v.url ? '<a href="' + h(v.url) + '" target="_blank" rel="noopener">' + h(v.title || v.url) + '</a>' : h(JSON.stringify(v)); return u; } var s = String(v); if (field === 'exam_date' || field === 'registration_deadline') return h(dmy(s)); if (field === 'fee_vnd' && /^\d+$/.test(s)) return h(Number(s).toLocaleString('vi-VN') + 'đ'); return h(s); }

  /* ---------- KHUNG ---------- */
  function mount() {
    var tab = $('tab-olympic-info'); if (!tab || $('kt-root')) return;
    var old = Array.prototype.slice.call(tab.children);
    var root = document.createElement('div'); root.id = 'kt-root';
    root.innerHTML =
      '<div class="card"><h2>Quản lý kỳ thi (hồ sơ thường trực + mùa thi theo năm)</h2>' +
      '<p class="hint">Hồ sơ chung lập <b>một lần</b> cho mỗi kỳ thi. Mỗi năm chỉ thêm <b>Mùa thi</b> (lịch, hạn đăng ký, lệ phí, địa điểm, quy chế riêng). Mùa mới luôn trống, không chép lịch năm trước. Tác vụ tự động hằng ngày chỉ tạo <b>đề xuất chờ duyệt</b>; chỉ khi bạn Duyệt thì thông tin mới hiện công khai.</p>' +
      '<div class="row-actions" id="kt-nav" role="tablist">' +
      '<button class="btn ghost small" data-kt="profiles">Hồ sơ kỳ thi</button>' +
      '<button class="btn ghost small" data-kt="editions">Mùa thi</button>' +
      '<button class="btn ghost small" data-kt="sources">Nguồn chính thức</button>' +
      '<button class="btn ghost small" data-kt="reviews">Thông tin mới phát hiện <span class="nbadge" id="kt-badge" hidden></span></button>' +
      '<button class="btn ghost small" data-kt="log">Nhật ký</button>' +
      '<a href="/ky-thi/" target="_blank" rel="noopener" class="btn ghost small">Xem trang công khai ↗</a></div>' +
      '<p id="kt-msg" class="hint" aria-live="polite"></p></div>' +
      '<div id="kt-pane-profiles"></div><div id="kt-pane-editions"></div><div id="kt-pane-sources"></div><div id="kt-pane-reviews"></div><div id="kt-pane-log"></div>';
    tab.insertBefore(root, tab.firstChild);
    // Danh sách cũ (bảng olympic_competitions) và form cũ chuyển vào mục Mùa thi.
    var ep = $('kt-pane-editions');
    var wrap = document.createElement('div'); wrap.id = 'kt-old'; old.forEach(function (n) { wrap.appendChild(n); });
    ep.appendChild(document.createElement('div')).id = 'kt-ed-body';
    ep.appendChild(wrap);
    if (old[0]) old[0].hidden = true; // bảng cũ: đã thay bằng bảng mùa thi mới
    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    root.addEventListener('change', onChange);
  }
  function setPane(p) {
    K.pane = p;
    ['profiles', 'editions', 'sources', 'reviews', 'log'].forEach(function (n) { var el = $('kt-pane-' + n); if (el) el.hidden = n !== p; });
    document.querySelectorAll('#kt-nav [data-kt]').forEach(function (b) { b.classList.toggle('primary', b.dataset.kt === p); b.classList.toggle('ghost', b.dataset.kt !== p); });
    render();
  }
  function msg(t) { var m = $('kt-msg'); if (m) m.textContent = t || ''; }

  /* ---------- TẢI ---------- */
  async function load() {
    msg('Đang tải…');
    var r = await Promise.all([
      sb.from('competition_profiles').select('*').order('thu_tu'),
      sb.from('olympic_competitions').select('*').order('season_year', { ascending: false, nullsFirst: false }),
      sb.from('competition_sources').select('*').order('created_at'),
      sb.from('competition_update_reviews').select('*').order('created_at', { ascending: false }).limit(500),
      sb.from('competition_change_log').select('*').order('at', { ascending: false }).limit(150)
    ]);
    if (r[0].error && /does not exist|schema cache|relation/i.test(r[0].error.message || '')) {
      K.missing = true; msg(''); $('kt-pane-profiles').innerHTML = '<div class="card"><h3>Chưa chạy SQL CR-EXAM-01</h3><p class="hint">Chạy lần lượt sql/cr-exam-01/01_backup.sql, 02_migration.sql, 03_verify.sql trong Supabase SQL Editor. Trong lúc chờ, bảng mùa thi cũ vẫn dùng được ở mục Mùa thi.</p></div>';
      var o = $('kt-old'); if (o && o.firstElementChild) o.firstElementChild.hidden = false; return;
    }
    for (var i = 0; i < r.length; i++) if (r[i].error) { msg('Lỗi tải dữ liệu: ' + friendlyError(r[i].error)); return; }
    K.missing = false;
    K.profiles = r[0].data || []; K.editions = r[1].data || []; K.sources = r[2].data || []; K.reviews = r[3].data || []; K.log = r[4].data || [];
    var pend = K.reviews.filter(function (x) { return x.status === 'cho_duyet'; }).length;
    var b = $('kt-badge'); if (b) { b.hidden = !pend; b.textContent = pend; }
    msg(K.profiles.length + ' hồ sơ · ' + K.editions.length + ' mùa thi · ' + K.sources.length + ' nguồn · ' + pend + ' đề xuất chờ duyệt.');
    K.ready = true; render();
  }
  function render() {
    if (K.missing || !K.ready) return;
    ({ profiles: renderProfiles, editions: renderEditions, sources: renderSources, reviews: renderReviews, log: renderLog })[K.pane]();
  }

  /* ---------- HỒ SƠ ---------- */
  function bankInfo(examId) {
    if (!examId || !window.S) return '—';
    var ex = (S.exams || []).find(function (e) { return e.id === examId; }); if (!ex) return '—';
    var lv = (S.levels || []).filter(function (l) { return l.exam_id === examId; });
    var ids = {}; lv.forEach(function (l) { ids[l.id] = 1; });
    var tp = (S.topics || []).filter(function (t) { return ids[t.level_id] && t.trang_thai === 'da_dang'; }).length;
    return h(ex.ma) + ' · ' + lv.length + ' bảng đề · ' + tp + ' CĐ đã đăng';
  }
  function renderProfiles() {
    var el = $('kt-pane-profiles');
    var rows = K.profiles.map(function (p) {
      var ne = K.editions.filter(function (e) { return e.profile_id === p.id; }).length, ns = K.sources.filter(function (s) { return s.profile_id === p.id; }).length, nr = K.reviews.filter(function (r) { return r.profile_id === p.id && r.status === 'cho_duyet'; }).length;
      return '<tr><td><b>' + h(p.code) + '</b><br><small>' + h(p.name) + '</small></td><td><small>' + bankInfo(p.exam_id) + '</small></td><td>' + h(ST_P[p.status] || p.status) + (p.verified_at ? '<br><small>xác minh ' + h(dmy(p.verified_at)) + '</small>' : '') + '</td><td>' + ne + '</td><td>' + ns + '</td><td>' + (nr ? '<b>' + nr + '</b>' : '0') + '</td><td><button class="btn ghost small" data-kta="p-edit" data-id="' + h(p.id) + '">Sửa hồ sơ</button>' + (p.status === 'da_duyet' ? ' <a class="btn ghost small" target="_blank" rel="noopener" href="/ky-thi/chi-tiet.html?id=' + h(p.slug) + '">Xem ↗</a>' : '') + '</td></tr>';
    }).join('');
    el.innerHTML = '<div class="card"><h3>Danh mục kỳ thi</h3><p class="hint">Chỉ hồ sơ <b>Đã duyệt</b> hiện ở trang /ky-thi/. Hồ sơ Nháp được tạo sẵn cho các kỳ thi đã có kho ôn luyện để ánh xạ; hãy nhập nội dung đã kiểm chứng và URL nguồn trước khi duyệt.</p>' +
      '<div class="row-actions"><button class="btn primary small" data-kta="p-new">+ Tạo hồ sơ</button></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Kỳ thi</th><th>Ánh xạ kho ôn luyện</th><th>Trạng thái</th><th>Mùa</th><th>Nguồn</th><th>Chờ duyệt</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="7">Chưa có hồ sơ.</td></tr>') + '</tbody></table></div></div>' +
      '<div id="kt-p-editor"></div>';
    if (K.editP !== null) profileEditor(K.editP);
  }
  function profileEditor(id) {
    K.editP = id; var p = id ? K.profiles.find(function (x) { return x.id === id; }) || {} : {};
    var ss = p.standard_structure || {}, ct = p.contact || {};
    function inp(k, v, label, long) { return '<div><label for="ktp-' + k + '">' + h(label) + '</label>' + (long ? '<textarea id="ktp-' + k + '" rows="3">' + h(v == null ? '' : v) + '</textarea>' : '<input id="ktp-' + k + '" value="' + h(v == null ? '' : v) + '">') + '</div>'; }
    var exOpts = '<option value="">(không gắn)</option>' + (S.exams || []).filter(function (e) { return e.loai !== 'chuong_trinh'; }).map(function (e) { return '<option value="' + h(e.id) + '"' + (e.id === p.exam_id ? ' selected' : '') + '>' + h(e.ma + ' · ' + e.ten) + '</option>'; }).join('');
    $('kt-p-editor').innerHTML = '<form class="card" id="kt-p-form"><h3>' + (id ? 'Sửa hồ sơ ' + h(p.code) : 'Tạo hồ sơ kỳ thi') + '</h3>' +
      '<div class="grid3"><div><label for="ktp-code">Mã chuẩn * (IN HOA)</label><input id="ktp-code" required pattern="[A-Z0-9_]{2,20}" value="' + h(p.code || '') + '"></div>' +
      '<div><label for="ktp-slug">Slug URL *</label><input id="ktp-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value="' + h(p.slug || '') + '"></div>' +
      '<div><label for="ktp-exam_id">Kỳ thi trong kho ôn luyện</label><select id="ktp-exam_id">' + exOpts + '</select></div></div>' +
      '<div class="grid2">' + P_TEXT.map(function (k) { return inp(k, p[k], P_LABEL[k], P_LONG[k]); }).join('') +
      '<div><label for="ktp-khoi_tu">Khối từ</label><input id="ktp-khoi_tu" type="number" min="0" max="12" value="' + h(p.khoi_tu == null ? '' : p.khoi_tu) + '"></div>' +
      '<div><label for="ktp-khoi_den">Khối đến</label><input id="ktp-khoi_den" type="number" min="0" max="12" value="' + h(p.khoi_den == null ? '' : p.khoi_den) + '"></div>' +
      '<div><label for="ktp-thu_tu">Thứ tự</label><input id="ktp-thu_tu" type="number" value="' + h(p.thu_tu == null ? 100 : p.thu_tu) + '"></div>' +
      '<div><label for="ktp-verified_at">Ngày xác minh hồ sơ *</label><input id="ktp-verified_at" type="date" value="' + h(p.verified_at || '') + '"></div></div>' +
      '<h4>Cấu trúc chuẩn</h4><div class="grid3">' + Object.keys(STRUCT).map(function (k) { return inp('ss-' + k, ss[k], STRUCT[k]); }).join('') + '</div>' +
      '<h4>Liên hệ & tài liệu</h4><div class="grid3">' + Object.keys(CONTACT).map(function (k) { return inp('ct-' + k, ct[k], CONTACT[k]); }).join('') + '</div>' +
      '<div><label for="ktp-faq">FAQ (JSON mảng [{"q":"…","a":"…"}])</label><textarea id="ktp-faq" rows="4">' + h(JSON.stringify(p.faq || [], null, 2)) + '</textarea></div>' +
      '<div class="grid2"><div><label for="ktp-status">Trạng thái</label><select id="ktp-status">' + opt(ST_P, p.status || 'nhap') + '</select></div></div>' +
      '<p class="hint">Duyệt (công khai) cần URL nguồn https:// và ngày xác minh. Không nhập thông tin chưa đối chiếu với nguồn chính thức.</p>' +
      '<p class="row-actions"><button class="btn primary" type="submit">Lưu hồ sơ</button><button class="btn ghost" type="button" data-kta="p-cancel">Đóng</button></p></form>';
    $('kt-p-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function saveProfile() {
    var id = K.editP, v = function (k) { var el = $('ktp-' + k); return el ? el.value.trim() : ''; };
    var row = { code: v('code').toUpperCase(), slug: v('slug').toLowerCase(), exam_id: v('exam_id') || null, status: v('status'), verified_at: v('verified_at') || null, thu_tu: Number(v('thu_tu')) || 100 };
    P_TEXT.forEach(function (k) { row[k] = v(k) || null; });
    ['khoi_tu', 'khoi_den'].forEach(function (k) { row[k] = v(k) === '' ? null : Number(v(k)); });
    var ss = {}; Object.keys(STRUCT).forEach(function (k) { var x = v('ss-' + k); if (x) ss[k] = k === 'duration_minutes' && /^\d+$/.test(x) ? Number(x) : x; }); row.standard_structure = ss;
    var ct = {}; Object.keys(CONTACT).forEach(function (k) { var x = v('ct-' + k); if (x) ct[k] = x; }); row.contact = ct;
    try { row.faq = JSON.parse(v('faq') || '[]'); if (!Array.isArray(row.faq)) throw Error('phải là mảng'); } catch (e) { toast('FAQ không hợp lệ: ' + e.message, 'err'); return; }
    if (!row.name) { toast('Chưa nhập tên kỳ thi', 'err'); return; }
    if (row.status === 'da_duyet' && (!/^https:\/\//.test(row.source_url || '') || !row.verified_at)) { toast('Duyệt hồ sơ cần URL nguồn https:// và ngày xác minh.', 'err'); return; }
    var res = id ? await sb.from('competition_profiles').update(row).eq('id', id) : await sb.from('competition_profiles').insert(row);
    if (res.error) { toast('Không lưu được: ' + friendlyError(res.error), 'err'); return; }
    toast('Đã lưu hồ sơ ' + row.code + '.', 'ok'); K.editP = null; await load();
  }

  /* ---------- MÙA THI ---------- */
  function renderEditions() {
    var el = $('kt-ed-body'); var f = K.fEd || '';
    var list = K.editions.filter(function (e) { return !f || e.profile_id === f || (f === '_none' && !e.profile_id); });
    var rows = list.map(function (e) {
      var st = e.hidden ? 'Tạm ẩn' : (e.published && e.verified ? 'Công khai' : (e.verified ? 'Đã xác minh · chưa đăng' : 'Nháp'));
      return '<tr><td><b>' + h(pName(e.profile_id)) + '</b> ' + h(e.season_year || '?') + (e.round_label ? ' · ' + h(e.round_label) : '') + '<br><small>' + h(e.slug) + '</small></td><td>' + h(dmy(e.exam_date)) + '</td><td>' + h(dmy(e.registration_deadline)) + '</td><td>' + h(st) + (e.edition_status ? '<br><small>' + h(ED_ST[e.edition_status] || e.edition_status) + '</small>' : '') + '</td>' +
        '<td><button class="btn ghost small" data-kta="e-content" data-id="' + h(e.id) + '">Sửa nội dung</button> <button class="btn ghost small" data-kta="e-meta" data-id="' + h(e.id) + '">Mùa / vòng / địa điểm</button> <button class="btn ' + (e.hidden ? 'primary' : 'ghost') + ' small" data-kta="e-hide" data-id="' + h(e.id) + '">' + (e.hidden ? 'Hiện lại' : 'Tạm ẩn') + '</button></td></tr>';
    }).join('');
    el.innerHTML = '<div class="card"><h3>Các mùa thi</h3><p class="hint">Mỗi dòng là một mùa (năm / vòng) của một kỳ thi. "Sửa nội dung" mở form lịch, lệ phí, các bước đăng ký, xác minh và công khai. "Tạm ẩn" gỡ mùa khỏi trang công khai mà không xoá.</p>' +
      '<div class="grid3"><div><label for="kt-fed">Lọc theo kỳ thi</label><select id="kt-fed">' + profileOpts(f, 'Tất cả') + '<option value="_none"' + (f === '_none' ? ' selected' : '') + '>(chưa gắn hồ sơ)</option></select></div></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Mùa thi</th><th>Ngày thi</th><th>Hạn ĐK</th><th>Trạng thái</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="5">Chưa có mùa thi.</td></tr>') + '</tbody></table></div></div>' +
      '<form class="card" id="kt-e-new"><h3>Thêm mùa thi thủ công</h3><p class="hint">Mùa mới được tạo <b>trống ở trạng thái Nháp</b> (không chép lịch, lệ phí, quy chế năm trước). Sau khi tạo, form "Sửa nội dung" mở ra để nhập thông tin đã đối chiếu nguồn.</p>' +
      '<div class="grid3"><div><label for="kten-p">Kỳ thi *</label><select id="kten-p" required>' + profileOpts('', '— chọn —') + '</select></div><div><label for="kten-y">Năm mùa thi *</label><input id="kten-y" type="number" min="2000" max="2100" required value="' + (new Date().getFullYear() + 1) + '"></div><div><label for="kten-r">Vòng (không bắt buộc)</label><input id="kten-r" placeholder="Vòng quốc gia"></div></div>' +
      '<p class="row-actions"><button class="btn primary" type="submit">Tạo mùa thi</button></p></form><div id="kt-e-meta"></div>';
  }
  function editionMeta(id) {
    var e = K.editions.find(function (x) { return x.id === id; }); if (!e) return;
    $('kt-e-meta').innerHTML = '<form class="card" id="kt-e-meta-form" data-id="' + h(id) + '"><h3>Mùa / vòng / địa điểm: ' + h(e.slug) + '</h3><div class="grid3">' +
      '<div><label for="ktm-p">Kỳ thi</label><select id="ktm-p">' + profileOpts(e.profile_id, '(chưa gắn)') + '</select></div>' +
      '<div><label for="ktm-y">Năm</label><input id="ktm-y" type="number" min="2000" max="2100" value="' + h(e.season_year || '') + '"></div>' +
      '<div><label for="ktm-r">Vòng</label><input id="ktm-r" value="' + h(e.round_label || '') + '"></div>' +
      '<div><label for="ktm-l">Địa điểm</label><input id="ktm-l" value="' + h(e.location || '') + '"></div>' +
      '<div><label for="ktm-s">Trạng thái mùa</label><select id="ktm-s">' + opt(ED_ST, e.edition_status || '') + '</select></div></div>' +
      '<div><label for="ktm-q">Quy chế riêng của mùa này</label><textarea id="ktm-q" rows="3">' + h(e.rules_specific || '') + '</textarea></div>' +
      '<p class="row-actions"><button class="btn primary" type="submit">Lưu</button><button class="btn ghost" type="button" data-kta="m-cancel">Đóng</button></p></form>';
    $('kt-e-meta').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function saveMeta(form) {
    var id = form.dataset.id, y = $('ktm-y').value.trim();
    var row = { profile_id: $('ktm-p').value || null, season_year: y ? Number(y) : null, round_label: $('ktm-r').value.trim() || null, location: $('ktm-l').value.trim() || null, edition_status: $('ktm-s').value || null, rules_specific: $('ktm-q').value.trim() || null };
    var r = await sb.from('olympic_competitions').update(row).eq('id', id);
    if (r.error) { toast('Không lưu được: ' + friendlyError(r.error), 'err'); return; }
    toast('Đã lưu mùa thi.', 'ok'); $('kt-e-meta').innerHTML = ''; await load(); reloadOld();
  }
  async function newEdition() {
    var pid = $('kten-p').value, y = Number($('kten-y').value), rd = $('kten-r').value.trim();
    var p = K.profiles.find(function (x) { return x.id === pid; }); if (!p || !(y >= 2000 && y <= 2100)) { toast('Chọn kỳ thi và năm hợp lệ.', 'err'); return; }
    var slug = p.slug + '-' + y + (rd ? '-' + rd.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '');
    if (K.editions.some(function (e) { return e.slug === slug; })) { toast('Đã có mùa ' + slug + '.', 'err'); return; }
    var r = await sb.from('olympic_competitions').insert({ slug: slug, name: p.name, abbr: p.abbr, grades: null, profile_id: p.id, season_year: y, round_label: rd || null, published: false, verified: false, data: {} }).select('id').single();
    if (r.error) { toast('Không tạo được: ' + friendlyError(r.error), 'err'); return; }
    toast('Đã tạo mùa ' + slug + ' (Nháp).', 'ok'); await load();
    if (window.TBLOlympic) { await window.TBLOlympic.reload(); window.TBLOlympic.open(r.data.id); }
  }
  async function toggleHide(id) {
    var e = K.editions.find(function (x) { return x.id === id; }); if (!e) return;
    var r = await sb.from('olympic_competitions').update({ hidden: !e.hidden }).eq('id', id);
    if (r.error) { toast('Không đổi được: ' + friendlyError(r.error), 'err'); return; }
    toast(e.hidden ? 'Đã hiện lại mùa thi.' : 'Đã tạm ẩn mùa thi khỏi trang công khai.', 'ok'); await load();
  }
  async function reloadOld() { if (window.TBLOlympic) await window.TBLOlympic.reload(); }

  /* ---------- NGUỒN ---------- */
  function renderSources() {
    var el = $('kt-pane-sources'), f = K.fSrc || '';
    var list = K.sources.filter(function (s) { return !f || s.profile_id === f; });
    var rows = list.map(function (s) {
      return '<tr><td><b>' + h(pName(s.profile_id)) + '</b><br><a href="' + h(s.url) + '" target="_blank" rel="noopener" style="word-break:break-all">' + h(s.label || s.url) + '</a></td><td>' + h(SRC_T[s.source_type] || s.source_type) + '<br><small>' + (s.is_official ? 'chính thức' : 'không chính thức') + (s.source_type === 'mang_xa_hoi' ? (s.social_verified ? ' · đã xác minh kênh' : ' · CHƯA xác minh kênh') : '') + ' · ' + h(s.reliability) + '</small></td>' +
        '<td>' + (s.active && s.watch ? 'Theo dõi' : (s.active ? 'Không theo dõi' : 'Tắt')) + '</td><td><small>' + h(dt(s.last_checked_at)) + (s.last_status ? ' · HTTP ' + h(s.last_status) : '') + (s.last_error ? '<br><b>Lỗi:</b> ' + h(s.last_error) : '') + '<br>Thay đổi: ' + h(dt(s.last_changed_at)) + '</small></td>' +
        '<td><button class="btn ghost small" data-kta="s-edit" data-id="' + h(s.id) + '">Sửa</button> <button class="btn ghost small" data-kta="s-hist" data-id="' + h(s.id) + '">Lịch sử kiểm tra</button></td></tr>';
    }).join('');
    el.innerHTML = '<div class="card"><h3>Nguồn chính thức</h3><p class="hint">Tác vụ tự động chỉ đọc các nguồn đang "Theo dõi". Mạng xã hội chỉ theo dõi được sau khi bạn xác minh đó là kênh chính thức của ban tổ chức.</p>' +
      '<div class="grid3"><div><label for="kt-fsrc">Lọc theo kỳ thi</label><select id="kt-fsrc">' + profileOpts(f, 'Tất cả') + '</select></div></div>' +
      '<div class="row-actions"><button class="btn primary small" data-kta="s-new">+ Thêm nguồn</button></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Nguồn</th><th>Loại · độ tin cậy</th><th>Theo dõi</th><th>Kiểm tra gần nhất</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="5">Chưa có nguồn.</td></tr>') + '</tbody></table></div></div><div id="kt-s-editor"></div><div id="kt-s-hist"></div>';
  }
  function sourceEditor(id) {
    var s = id ? K.sources.find(function (x) { return x.id === id; }) || {} : { profile_id: K.fSrc || '', source_type: 'website', is_official: true, reliability: 'chinh_thuc', active: true, watch: true };
    function cb(k, label) { return '<label style="display:inline-flex;gap:6px;align-items:center;margin-right:16px"><input type="checkbox" id="kts-' + k + '"' + (s[k] ? ' checked' : '') + '> ' + h(label) + '</label>'; }
    $('kt-s-editor').innerHTML = '<form class="card" id="kt-s-form" data-id="' + h(id || '') + '"><h3>' + (id ? 'Sửa nguồn' : 'Thêm nguồn') + '</h3><div class="grid3">' +
      '<div><label for="kts-p">Kỳ thi *</label><select id="kts-p" required>' + profileOpts(s.profile_id, '— chọn —') + '</select></div>' +
      '<div><label for="kts-url">URL (https://) *</label><input id="kts-url" type="url" required value="' + h(s.url || '') + '"></div>' +
      '<div><label for="kts-label">Tên hiển thị</label><input id="kts-label" value="' + h(s.label || '') + '"></div>' +
      '<div><label for="kts-type">Loại</label><select id="kts-type">' + opt(SRC_T, s.source_type) + '</select></div>' +
      '<div><label for="kts-rel">Độ tin cậy</label><select id="kts-rel">' + opt({ chinh_thuc: 'Chính thức (BTC)', cao: 'Cao', trung_binh: 'Trung bình', thap: 'Thấp' }, s.reliability) + '</select></div>' +
      '<div><label for="kts-note">Ghi chú</label><input id="kts-note" value="' + h(s.note || '') + '"></div></div>' +
      '<p>' + cb('is_official', 'Nguồn chính thức của BTC') + cb('social_verified', 'Đã xác minh kênh MXH chính thức') + cb('active', 'Đang dùng') + cb('watch', 'Theo dõi tự động hằng ngày') + '</p>' +
      '<p class="row-actions"><button class="btn primary" type="submit">Lưu nguồn</button><button class="btn ghost" type="button" data-kta="s-cancel">Đóng</button></p></form>';
    $('kt-s-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function saveSource(form) {
    var id = form.dataset.id;
    var row = { profile_id: $('kts-p').value, url: $('kts-url').value.trim(), label: $('kts-label').value.trim() || null, source_type: $('kts-type').value, reliability: $('kts-rel').value, note: $('kts-note').value.trim() || null, is_official: $('kts-is_official').checked, social_verified: $('kts-social_verified').checked, active: $('kts-active').checked, watch: $('kts-watch').checked };
    if (!row.profile_id || !/^https:\/\//.test(row.url)) { toast('Chọn kỳ thi và nhập URL https://', 'err'); return; }
    if (row.source_type === 'mang_xa_hoi' && row.watch && !row.social_verified) { toast('Mạng xã hội chỉ theo dõi được khi đã xác minh là kênh chính thức.', 'err'); return; }
    var r = id ? await sb.from('competition_sources').update(row).eq('id', id) : await sb.from('competition_sources').insert(row);
    if (r.error) { toast('Không lưu được: ' + friendlyError(r.error), 'err'); return; }
    toast('Đã lưu nguồn.', 'ok'); $('kt-s-editor').innerHTML = ''; await load();
  }
  async function sourceHistory(id) {
    var r = await sb.from('competition_source_snapshots').select('id,fetched_at,http_status,content_hash,title,changed,error,links').eq('source_id', id).order('fetched_at', { ascending: false }).limit(20);
    if (r.error) { toast(friendlyError(r.error), 'err'); return; }
    $('kt-s-hist').innerHTML = '<div class="card"><h3>Lịch sử kiểm tra nguồn</h3><div class="tablewrap"><table><thead><tr><th>Lúc</th><th>HTTP</th><th>Thay đổi</th><th>Tiêu đề</th><th>Liên kết</th><th>Mã băm</th></tr></thead><tbody>' +
      ((r.data || []).map(function (x) { return '<tr><td>' + h(dt(x.fetched_at)) + '</td><td>' + h(x.http_status || '') + '</td><td>' + (x.error ? 'Lỗi: ' + h(x.error) : (x.changed ? '<b>Có</b>' : 'Không')) + '</td><td>' + h(x.title || '') + '</td><td>' + ((x.links || []).length) + '</td><td><small>' + h(String(x.content_hash || '').slice(0, 12)) + '</small></td></tr>'; }).join('') || '<tr><td colspan="6">Chưa có lần kiểm tra nào.</td></tr>') + '</tbody></table></div></div>';
  }

  /* ---------- ĐỀ XUẤT ---------- */
  function renderReviews() {
    var el = $('kt-pane-reviews'), st = K.fRs === undefined ? 'cho_duyet' : K.fRs, pf = K.fRp || '';
    var list = K.reviews.filter(function (r) { return (!st || r.status === st) && (!pf || r.profile_id === pf); });
    var cards = list.slice(0, 200).map(function (r) {
      var pend = r.status === 'cho_duyet', isDoc = r.field === 'tai_lieu_moi' || r.field === 'thong_bao_moi';
      var val = r.new_value == null ? '' : (typeof r.new_value === 'object' ? JSON.stringify(r.new_value) : String(r.new_value));
      var input = r.field === 'exam_date' || r.field === 'registration_deadline' ? '<input type="date" id="ktr-v-' + h(r.id) + '" value="' + h(val) + '">' : (isDoc ? '' : '<input id="ktr-v-' + h(r.id) + '" value="' + h(val) + '">');
      return '<div class="card" style="border-left:4px solid ' + (r.evidence_ok ? '#2e9d5b' : '#d9a441') + '">' +
        '<p><b>' + h(pName(r.profile_id)) + (r.season_year ? ' · mùa ' + h(r.season_year) : ' · <span style="color:#b45309">chưa rõ mùa</span>') + '</b> — ' + h(FIELD[r.field] || r.field) + ' · <small>' + h(ST_R[r.status]) + ' · ' + (r.origin === 'tu_dong' ? 'tự động' : 'thủ công') + ' · phát hiện ' + h(dt(r.created_at)) + '</small>' + (r.evidence_ok ? '' : ' <span class="pill" style="background:#fff4d8;color:#98691b">THIẾU BẰNG CHỨNG — cần tự kiểm tra</span>') + '</p>' +
        '<div class="grid2"><div><label>Giá trị hiện có</label><div>' + show(r.old_value, r.field) + '</div></div><div><label>Giá trị mới phát hiện</label><div><b>' + show(r.new_value, r.field) + '</b>' + (r.extracted_value != null && JSON.stringify(r.extracted_value) !== JSON.stringify(r.new_value) ? '<br><small>Trích xuất gốc: ' + show(r.extracted_value, r.field) + '</small>' : '') + '</div></div></div>' +
        '<p><label>Bằng chứng</label>' + (r.evidence_url ? '<a href="' + h(r.evidence_url) + '" target="_blank" rel="noopener" style="word-break:break-all">' + h(r.evidence_url) + '</a>' : '<i>không có URL</i>') + (r.verified_on ? ' · ngày kiểm tra ' + h(dmy(r.verified_on)) : '') + '</p>' +
        (r.evidence_excerpt ? '<blockquote style="margin:6px 0;padding:8px 12px;background:#f7f9fc;border-left:3px solid #cbd5e1;white-space:pre-wrap">' + h(r.evidence_excerpt) + '</blockquote>' : '') +
        (pend ? '<div class="grid3">' + (input ? '<div><label for="ktr-v-' + h(r.id) + '">Giá trị sẽ công bố (sửa nếu cần)</label>' + input + '</div>' : '') + '<div><label for="ktr-n-' + h(r.id) + '">Ghi chú duyệt</label><input id="ktr-n-' + h(r.id) + '"></div>' +
          (r.season_year ? '' : '<div><label for="ktr-y-' + h(r.id) + '">Mùa thi (năm) *</label><input id="ktr-y-' + h(r.id) + '" type="number" min="2000" max="2100" placeholder="VD: 2026" style="max-width:130px"></div>') +
          (r.evidence_ok ? '' : '<div><label><input type="checkbox" id="ktr-c-' + h(r.id) + '"> Tôi đã tự mở nguồn và xác nhận</label></div>') + '</div>' +
          '<p class="row-actions"><button class="btn primary small" data-kta="r-ok" data-id="' + h(r.id) + '">Duyệt & công bố</button><button class="btn ghost small" data-kta="r-no" data-id="' + h(r.id) + '">Từ chối</button><button class="btn ghost small" data-kta="r-skip" data-id="' + h(r.id) + '">Bỏ qua</button></p>'
          : '<p class="hint">' + h(ST_R[r.status]) + ' lúc ' + h(dt(r.reviewed_at)) + (r.published_at ? ' · công bố ' + h(dt(r.published_at)) : '') + (r.review_note ? ' · ' + h(r.review_note) : '') + '</p>') +
        '</div>';
    }).join('');
    el.innerHTML = '<div class="card"><h3>Thông tin mới phát hiện</h3><p class="hint">Đề xuất từ tác vụ tự động (hoặc bạn thêm tay). So sánh giá trị hiện có với giá trị mới, mở URL bằng chứng để kiểm tra. Chỉ khi bấm <b>Duyệt & công bố</b> giá trị mới được ghi vào đúng mùa thi và hiện công khai. Nếu mùa đó chưa có, hệ thống tạo mùa mới chỉ chứa đúng thông tin đã duyệt.</p>' +
      '<div class="grid3"><div><label for="kt-frs">Trạng thái</label><select id="kt-frs">' + opt(Object.assign({ '': 'Tất cả' }, ST_R), st) + '</select></div><div><label for="kt-frp">Kỳ thi</label><select id="kt-frp">' + profileOpts(pf, 'Tất cả') + '</select></div></div>' +
      '<details style="margin-top:12px"><summary><b>+ Thêm thông tin thủ công</b></summary><form id="kt-r-new" style="margin-top:10px"><div class="grid3">' +
      '<div><label for="ktrn-p">Kỳ thi *</label><select id="ktrn-p" required>' + profileOpts(pf, '— chọn —') + '</select></div><div><label for="ktrn-y">Năm mùa thi *</label><input id="ktrn-y" type="number" min="2000" max="2100" required></div>' +
      '<div><label for="ktrn-f">Trường *</label><select id="ktrn-f">' + opt(FIELD, 'exam_date') + '</select></div><div><label for="ktrn-v">Giá trị * (ngày dạng YYYY-MM-DD)</label><input id="ktrn-v" required></div>' +
      '<div><label for="ktrn-u">URL bằng chứng (https://) *</label><input id="ktrn-u" type="url" required></div><div><label for="ktrn-e">Trích đoạn nguồn</label><input id="ktrn-e"></div></div>' +
      '<p class="row-actions"><button class="btn primary small" type="submit">Thêm vào hàng chờ duyệt</button></p></form></details></div>' +
      (cards || '<div class="card"><p class="hint">Không có đề xuất nào.</p></div>');
  }
  async function decide(id, decision) {
    var r = K.reviews.find(function (x) { return x.id === id; }); if (!r) return;
    var note = ($('ktr-n-' + id) || {}).value || null, val = null, inp = $('ktr-v-' + id);
    if (decision === 'da_duyet') {
      if (!r.evidence_ok && !($('ktr-c-' + id) || {}).checked) { var cb = $('ktr-c-' + id); if (cb) { cb.scrollIntoView({ block: 'center' }); cb.focus(); if (cb.parentNode) cb.parentNode.style.cssText = 'background:#fff4d8;outline:2px solid #d9a441;padding:4px;border-radius:6px'; } toast('Chưa duyệt: đề xuất thiếu bằng chứng. Hãy mở link nguồn, kiểm tra rồi TÍCH Ô "Tôi đã tự mở nguồn và xác nhận" (ô đang được tô vàng), sau đó bấm Duyệt lại.', 'err'); return; }
      if (!r.season_year) {
        var yi = $('ktr-y-' + id), yv = yi ? Number(yi.value) : 0;
        if (!yv || yv < 2000 || yv > 2100) { if (yi) { yi.scrollIntoView({ block: 'center' }); yi.focus(); yi.style.outline = '2px solid #d9a441'; } toast('Chưa duyệt: đề xuất chưa rõ mùa thi. Hãy điền "Mùa thi (năm)" rồi bấm Duyệt lại.', 'err'); return; }
        var up = await sb.from('competition_update_reviews').update({ season_year: yv }).eq('id', id);
        if (up.error) { toast('Không lưu được mùa thi: ' + friendlyError(up.error), 'err'); return; }
        r.season_year = yv;
      }
      if (inp) { var s = inp.value.trim(); if (!s) { toast('Giá trị trống.', 'err'); return; } val = r.field === 'fee_vnd' && /^\d[\d.,\s]*$/.test(s) ? Number(s.replace(/\D/g, '')) : s; if (r.field === 'exam_date' || r.field === 'registration_deadline') { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) { toast('Ngày không hợp lệ.', 'err'); return; } } }
      if (!r.evidence_ok && !note) note = 'Admin tự kiểm tra nguồn trước khi duyệt';
    }
    var res = await sb.rpc('competition_review_decide', { p_id: id, p_decision: decision, p_value: val === null ? null : val, p_note: note });
    if (res.error) { var em = (res.error.message || ''), msg = /chua xac dinh mua thi/i.test(em) ? 'Đề xuất chưa rõ mùa thi. Hãy điền "Mùa thi (năm)" rồi duyệt lại.' : (/Thieu bang chung/i.test(em) ? 'Đề xuất thiếu URL bằng chứng https. Hãy dùng "Thêm thông tin thủ công" kèm URL nguồn.' : friendlyError(res.error)); toast('Không xử lý được: ' + msg, 'err'); return; }
    toast(decision === 'da_duyet' ? 'Đã duyệt và công bố.' : 'Đã cập nhật đề xuất.', 'ok'); await load(); reloadOld();
  }
  async function newReview() {
    var f = $('ktrn-f').value, s = $('ktrn-v').value.trim(), y = Number($('ktrn-y').value), u = $('ktrn-u').value.trim(), ex = $('ktrn-e').value.trim();
    if (!/^https:\/\//.test(u)) { toast('Cần URL bằng chứng https://', 'err'); return; }
    if ((f === 'exam_date' || f === 'registration_deadline') && !/^\d{4}-\d{2}-\d{2}$/.test(s)) { toast('Ngày phải dạng YYYY-MM-DD', 'err'); return; }
    var v = f === 'fee_vnd' ? Number(s.replace(/\D/g, '')) : (f === 'tai_lieu_moi' || f === 'thong_bao_moi' ? { title: s, url: u } : s);
    var pid = $('ktrn-p').value, ed = K.editions.find(function (e) { return e.profile_id === pid && e.season_year === y && !e.round_label; });
    var old = null; if (ed) { old = f === 'fee_vnd' || f === 'mode' || f === 'fee_includes' || f === 'official_registration_url' || f === 'registration_status' ? ((ed.data || {})[f] === undefined ? null : ed.data[f]) : (ed[f] === undefined ? null : ed[f]); }
    var r = await sb.from('competition_update_reviews').insert({ profile_id: pid, edition_id: ed ? ed.id : null, season_year: y, field: f, old_value: old, new_value: v, extracted_value: v, evidence_url: u, evidence_excerpt: ex || null, verified_on: new Date().toISOString().slice(0, 10), evidence_ok: !!ex, origin: 'thu_cong' });
    if (r.error) { toast('Không thêm được: ' + friendlyError(r.error), 'err'); return; }
    toast('Đã thêm vào hàng chờ duyệt.', 'ok'); await load();
  }

  /* ---------- NHẬT KÝ ---------- */
  function rowLabel(l) { var x = l.after || l.before || {}; return x.slug || x.code || x.url || x.name || String(l.row_id || '').slice(0, 8); }
  function changed(l) { if (!l.before || !l.after) return ''; return Object.keys(l.after).filter(function (k) { return k !== 'updated_at' && JSON.stringify(l.after[k]) !== JSON.stringify(l.before[k]); }).join(', '); }
  function renderLog() {
    var T = { competition_profiles: 'Hồ sơ', olympic_competitions: 'Mùa thi', competition_sources: 'Nguồn' }, A = { INSERT: 'Tạo', UPDATE: 'Sửa', DELETE: 'Xoá' };
    $('kt-pane-log').innerHTML = '<div class="card"><h3>Nhật ký thay đổi</h3><p class="hint">Mọi thay đổi hồ sơ, mùa thi và nguồn đều được ghi lại kèm bản trước. "Khôi phục bản trước" đưa dòng đó về đúng trạng thái trước thao tác (thao tác khôi phục cũng được ghi nhật ký).</p><div class="tablewrap"><table><thead><tr><th>Lúc</th><th>Bảng</th><th>Mục</th><th>Thao tác</th><th>Trường đổi</th><th></th></tr></thead><tbody>' +
      (K.log.map(function (l) { return '<tr><td>' + h(dt(l.at)) + '</td><td>' + h(T[l.table_name] || l.table_name) + '</td><td>' + h(rowLabel(l)) + '</td><td>' + h(A[l.action] || l.action) + (l.actor ? '' : ' <small>(hệ thống)</small>') + '</td><td><small>' + h(changed(l)) + '</small></td><td>' + (l.before ? '<button class="btn ghost small" data-kta="l-restore" data-id="' + h(l.id) + '">Khôi phục bản trước</button>' : '') + '</td></tr>'; }).join('') || '<tr><td colspan="6">Chưa có thay đổi.</td></tr>') + '</tbody></table></div></div>';
  }
  async function restore(id) {
    var l = K.log.find(function (x) { return String(x.id) === String(id); }); if (!l) return;
    if (!confirm('Khôi phục ' + rowLabel(l) + ' về bản trước thao tác lúc ' + dt(l.at) + '?')) return;
    var r = await sb.rpc('competition_restore', { p_log: Number(id) });
    if (r.error) { toast('Không khôi phục được: ' + friendlyError(r.error), 'err'); return; }
    toast('Đã khôi phục.', 'ok'); await load(); reloadOld();
  }

  /* ---------- SỰ KIỆN ---------- */
  function onClick(ev) {
    var nav = ev.target.closest('[data-kt]'); if (nav) { ev.preventDefault(); setPane(nav.dataset.kt); return; }
    var b = ev.target.closest('[data-kta]'); if (!b) return; ev.preventDefault();
    var id = b.dataset.id, a = b.dataset.kta;
    if (a === 'p-new') profileEditor(null);
    else if (a === 'p-edit') profileEditor(id);
    else if (a === 'p-cancel') { K.editP = null; $('kt-p-editor').innerHTML = ''; }
    else if (a === 'e-content') { if (window.TBLOlympic) window.TBLOlympic.reload().then(function () { window.TBLOlympic.open(id); }); }
    else if (a === 'e-meta') editionMeta(id);
    else if (a === 'm-cancel') $('kt-e-meta').innerHTML = '';
    else if (a === 'e-hide') toggleHide(id);
    else if (a === 's-new') sourceEditor(null);
    else if (a === 's-edit') sourceEditor(id);
    else if (a === 's-cancel') $('kt-s-editor').innerHTML = '';
    else if (a === 's-hist') sourceHistory(id);
    else if (a === 'r-ok') decide(id, 'da_duyet');
    else if (a === 'r-no') decide(id, 'tu_choi');
    else if (a === 'r-skip') decide(id, 'bo_qua');
    else if (a === 'l-restore') restore(id);
  }
  function onSubmit(ev) {
    var f = ev.target; if (!f.id || f.id.indexOf('kt-') !== 0) return; ev.preventDefault();
    if (f.id === 'kt-p-form') saveProfile();
    else if (f.id === 'kt-e-new') newEdition();
    else if (f.id === 'kt-e-meta-form') saveMeta(f);
    else if (f.id === 'kt-s-form') saveSource(f);
    else if (f.id === 'kt-r-new') newReview();
  }
  function onChange(ev) {
    var t = ev.target;
    if (t.id === 'kt-fed') { K.fEd = t.value; renderEditions(); }
    else if (t.id === 'kt-fsrc') { K.fSrc = t.value; renderSources(); }
    else if (t.id === 'kt-frs') { K.fRs = t.value; renderReviews(); }
    else if (t.id === 'kt-frp') { K.fRp = t.value; renderReviews(); }
  }

  window.TBLKyThi = { open: function () { mount(); setPane(K.pane); load(); }, reload: load };
})();
