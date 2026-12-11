/* Nhập nhiều đề vào THƯ VIỆN ĐỀ một lần từ một tệp ZIP (định dạng tbl-thu-vien-1).
 *
 * Cấu trúc ZIP:
 *   thu-vien.json   { "dinh_dang": "tbl-thu-vien-1", "de": [ {
 *                       "tieu_de", "ky_thi", "bang_de", "nhom" (past_paper | mock_paper | practice_paper),
 *                       "vong", "nam_hoc", "thu_tu", "thoi_gian_phut", "so_cau", "mo_ta", "nguon",
 *                       "de_truc_tuyen" (tên hoặc id đề thi trực tuyến ĐÃ ĐĂNG, không bắt buộc),
 *                       "tep_de" (bắt buộc), "tep_dap_an", "tep_loi_giai" (đường dẫn trong ZIP) } ... ] }
 *   các tệp PDF / Word mà thu-vien.json trỏ tới (một tệp có thể dùng cho nhiều đề, ví dụ đáp án chung mọi lớp).
 *
 * Mỗi đề: tạo dòng exam_documents (Nháp) → tải tệp vào kho riêng "thu-vien-de" → ghi đường dẫn và trạng thái.
 * Lỗi giữa chừng: xoá tệp vừa tải và dòng vừa tạo, đề cũ không bị đụng tới.
 * Đề trùng (cùng tiêu đề trong cùng bảng đề) thì bỏ qua. Không cần SQL mới: dùng đúng bảng và kho như khi thêm tay.
 */
(function () {
  'use strict';
  var BUCKET = 'thu-vien-de', MAX_FILE = 25 * 1024 * 1024, MAX_DE = 120;
  var NHOM = { past_paper: 'past_paper', de_cac_nam: 'past_paper', 'đề các năm': 'past_paper', mock_paper: 'mock_paper', de_mo_phong: 'mock_paper', 'đề mô phỏng': 'mock_paper', practice_paper: 'practice_paper', de_luyen_tong_hop: 'practice_paper', 'đề luyện tổng hợp': 'practice_paper' };
  var MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

  function chuan(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ').replace(/[–—]/g, '-'); }
  function duoi(name) { var m = String(name || '').match(/\.([A-Za-z0-9]{2,5})$/); return m ? m[1].toLowerCase() : ''; }
  function soHoacNull(v, ten, min, max) {
    if (v === undefined || v === null || v === '') return null;
    var n = Number(v); if (!isFinite(n) || n < min || n > max) throw new Error(ten + ' phải từ ' + min + ' đến ' + max);
    return Math.round(n);
  }
  function chuoiHoacNull(v, max) { v = v == null ? '' : String(v).trim(); return v ? v.slice(0, max) : null; }

  /* ctx = { exams, levels, papers (đề trực tuyến), docs (exam_documents hiện có) } → danh sách đề đã kiểm tra */
  async function doc(zipFile, ctx) {
    if (!window.JSZip) throw new Error('Thư viện ZIP chưa tải xong, hãy thử lại sau vài giây.');
    var zip = await window.JSZip.loadAsync(zipFile);
    var tep = {}, metaPath = null;
    Object.keys(zip.files).forEach(function (k) {
      if (zip.files[k].dir) return; var p = k.replace(/\\/g, '/');
      tep[p.toLowerCase()] = zip.files[k];
      if (/(^|\/)thu-vien\.json$/i.test(p) && (!metaPath || p.length < metaPath.length)) metaPath = p;
    });
    if (!metaPath) throw new Error('Trong ZIP không có tệp thu-vien.json. Đây không phải gói "thư viện đề".');
    var goc = metaPath.replace(/thu-vien\.json$/i, '').toLowerCase(), meta;
    try { meta = JSON.parse((await tep[metaPath.toLowerCase()].async('string')).replace(/^﻿/, '')); } catch (e) { throw new Error('thu-vien.json không đọc được: ' + e.message); }
    if (!meta || meta.dinh_dang !== 'tbl-thu-vien-1' || !Array.isArray(meta.de)) throw new Error('thu-vien.json sai định dạng (cần "dinh_dang": "tbl-thu-vien-1" và danh sách "de").');
    if (!meta.de.length) throw new Error('Gói không có đề nào.');
    if (meta.de.length > MAX_DE) throw new Error('Mỗi gói tối đa ' + MAX_DE + ' đề.');

    var daCo = new Set((ctx.docs || []).map(function (d) { return d.level_id + '|' + chuan(d.title); }));
    var trongGoi = new Set(), out = [];
    function layTep(duongDan, nhan) {
      if (!duongDan) return null;
      var p = String(duongDan).replace(/\\/g, '/').replace(/^\/+/, '');
      if (/(^|\/)\.\.(\/|$)/.test(p)) throw new Error(nhan + ': đường dẫn không hợp lệ');
      var e = tep[(goc + p).toLowerCase()] || tep[p.toLowerCase()];
      if (!e) throw new Error(nhan + ': không thấy tệp "' + duongDan + '" trong ZIP');
      var ext = duoi(p); if (!MIME[ext]) throw new Error(nhan + ': chỉ nhận PDF hoặc Word (.doc, .docx)');
      var size = e._data && e._data.uncompressedSize; if (size > MAX_FILE) throw new Error(nhan + ': tệp lớn hơn 25 MB');
      return { entry: e, ext: ext, ten: p.split('/').pop() };
    }
    for (var i = 0; i < meta.de.length; i++) {
      var m = meta.de[i] || {}, item = { stt: i + 1, tieu_de: String(m.tieu_de || '').trim(), loi: null, boQua: null };
      out.push(item);
      try {
        if (!item.tieu_de) throw new Error('thiếu tiêu đề');
        if (item.tieu_de.length > 200) throw new Error('tiêu đề dài quá 200 ký tự');
        var ex = (ctx.exams || []).find(function (e) { return chuan(e.ma) === chuan(m.ky_thi) || chuan(e.ten) === chuan(m.ky_thi); });
        if (!ex) throw new Error('không thấy kỳ thi "' + (m.ky_thi || '') + '"');
        var lv = (ctx.levels || []).find(function (l) { return l.exam_id === ex.id && chuan(l.ten) === chuan(m.bang_de); });
        if (!lv) throw new Error('kỳ thi ' + ex.ten + ' chưa có bảng đề "' + (m.bang_de || '') + '"');
        var khoa = lv.id + '|' + chuan(item.tieu_de);
        if (trongGoi.has(khoa)) throw new Error('đề bị lặp trong gói'); trongGoi.add(khoa);
        item.pham_vi = ex.ten + ' › ' + lv.ten;
        if (daCo.has(khoa)) { item.boQua = 'đã có trong thư viện'; continue; }
        var nhom = NHOM[chuan(m.nhom || 'past_paper')]; if (!nhom) throw new Error('nhóm đề "' + m.nhom + '" không hợp lệ');
        var paperId = null;
        if (m.de_truc_tuyen) {
          var p = (ctx.papers || []).find(function (x) { return x.id === m.de_truc_tuyen || chuan(x.ten) === chuan(m.de_truc_tuyen); });
          if (!p) throw new Error('không thấy đề trực tuyến đã đăng "' + m.de_truc_tuyen + '"');
          paperId = p.id; item.de_truc_tuyen = p.ten;
        }
        item.tep = { question: layTep(m.tep_de, 'tệp đề'), answer: layTep(m.tep_dap_an, 'tệp đáp án'), solution: layTep(m.tep_loi_giai, 'tệp lời giải') };
        if (!item.tep.question) throw new Error('thiếu tệp đề ("tep_de")');
        item.row = {
          level_id: lv.id, title: item.tieu_de, category: nhom,
          exam_round: chuoiHoacNull(m.vong, 80), year_label: chuoiHoacNull(m.nam_hoc, 40),
          sort_order: Number(m.thu_tu) || 0,
          duration_minutes: soHoacNull(m.thoi_gian_phut, 'thời gian làm bài', 1, 600),
          question_count: soHoacNull(m.so_cau, 'số câu', 1, 500),
          description: chuoiHoacNull(m.mo_ta, 2000), source_note: chuoiHoacNull(m.nguon, 1000),
          linked_paper_id: paperId
        };
      } catch (e) { item.loi = e.message || String(e); }
    }
    return out;
  }

  function loiChu(e) { return (e && (e.message || e.details || e.hint)) || String(e); }

  /* opts = { sb, quyen_phan_phoi (bool), dang (bool), log(msg) } → [{ tieu_de, ok, loi }] */
  async function nhap(items, opts) {
    var sb = opts.sb, log = opts.log || function () {}, kq = [];
    var viec = items.filter(function (x) { return !x.loi && !x.boQua; });
    if (opts.dang && !opts.quyen_phan_phoi) throw new Error('Muốn đăng ngay thì phải tích xác nhận quyền phân phối.');
    for (var d = 0; d < viec.length; d++) {
      var it = viec[d], id = null, daTai = [], nhan = '(' + (d + 1) + '/' + viec.length + ') ' + it.tieu_de;
      log(nhan + ': đang tạo…');
      try {
        var ins = await sb.from('exam_documents').insert(Object.assign({ status: 'nhap', rights_confirmed: !!opts.quyen_phan_phoi }, it.row)).select('id').single();
        if (ins.error) throw ins.error;
        id = ins.data.id;
        var patch = {}, kinds = ['question', 'answer', 'solution'];
        for (var k = 0; k < kinds.length; k++) {
          var t = it.tep[kinds[k]]; if (!t) continue;
          var bytes = await t.entry.async('uint8array');
          if (bytes.length > MAX_FILE) throw new Error('Tệp ' + t.ten + ' lớn hơn 25 MB');
          var path = id + '/' + kinds[k] + '-' + Date.now() + '.' + t.ext;
          var up = await sb.storage.from(BUCKET).upload(path, new Blob([bytes], { type: MIME[t.ext] }), { upsert: false, contentType: MIME[t.ext] });
          if (up.error) throw up.error;
          daTai.push(path); patch[kinds[k] + '_path'] = path;
        }
        patch.status = opts.dang ? 'da_dang' : 'nhap';
        var r = await sb.from('exam_documents').update(patch).eq('id', id);
        if (r.error) throw r.error;
        kq.push({ tieu_de: it.tieu_de, ok: true });
        log(nhan + ': xong' + (opts.dang ? ', đã đăng.' : ', để Nháp.'));
      } catch (e) {
        var msg = loiChu(e);
        try { if (daTai.length) await sb.storage.from(BUCKET).remove(daTai); } catch (e2) { /* bỏ qua */ }
        var donDep = '';
        if (id) { try { var del = await sb.from('exam_documents').delete().eq('id', id); donDep = del.error ? ' Dòng dở dang (Nháp) chưa xoá được, hãy xoá tay.' : ' Đã dọn phần dở dang.'; } catch (e3) { donDep = ' Dòng dở dang (Nháp) chưa xoá được, hãy xoá tay.'; } }
        kq.push({ tieu_de: it.tieu_de, ok: false, loi: msg });
        log(nhan + ': LỖI – ' + msg + '.' + donDep);
      }
    }
    return kq;
  }

  window.TBLThuVien = { doc: doc, nhap: nhap };
})();
