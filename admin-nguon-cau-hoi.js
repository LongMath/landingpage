/* CR-PR-01.1: Bảng đếm "Nguồn câu hỏi luyện tập" trong tab Thống kê (chỉ Admin).
 * Kỳ thi -> Khối/cấp độ -> Chuyên đề: tổng câu, trắc nghiệm, tự luận, đã đăng, có lời giải, luyện được.
 * Phân biệt: gắn trực tiếp (problems.topic_id), qua bảng ánh xạ (problem_topics), chỉ nằm trong bộ đề,
 * chuyên đề chỉ có lý thuyết/PDF, Nháp hoặc cần quyền. Chỉ đọc dữ liệu, không ghi gì.
 */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { return Number(v || 0).toLocaleString('vi-VN'); }
  function norm(s) { return String(s || '').normalize('NFC').toLowerCase().replace(/[\s!-\/:-@\[-`{-~]+/g, ''); }
  var ACC = { cong_khai: 'Công khai', thanh_vien: 'Thành viên', tra_phi: 'Trả phí' };
  var D = null;

  async function all(table, cols) {
    var out = [], from = 0;
    for (;;) {
      var r = await window.sb.from(table).select(cols).range(from, from + 999);
      if (r.error) throw new Error(table + ': ' + r.error.message);
      out = out.concat(r.data || []);
      if (!r.data || r.data.length < 1000) break;
      from += 1000;
    }
    return out;
  }

  async function loadData() {
    var st = $('ncq-status');
    st.textContent = 'Đang đọc dữ liệu (câu hỏi, đáp án, chuyên đề, bộ đề)…';
    var r = await Promise.all([
      all('exams', 'id,ma,ten,thu_tu'), all('exam_levels', 'id,exam_id,ten,khoi_tu,khoi_den,trang_thai,thu_tu'),
      all('topics', 'id,level_id,ten,trang_thai,access_level,thu_tu'), all('papers', 'id,level_id,ten,loai,trang_thai,access_level'),
      all('problems', 'id,topic_id,loai,trang_thai,de_en,de_vi'), all('problem_solutions', 'problem_id,dap_so,loi_giai'),
      all('problem_topics', 'problem_id,topic_id'), all('paper_items', 'paper_id,problem_id'),
      all('topic_content', 'topic_id,ly_thuyet'), all('materials', 'topic_id,level_id,trang_thai')
    ]);
    D = { E: r[0], L: r[1], T: r[2], PA: r[3], P: r[4], S: r[5], PT: r[6], PI: r[7], TC: r[8], M: r[9] };
    var sel = $('ncq-exam'), keep = sel.value;
    sel.innerHTML = '<option value="">Tất cả kỳ thi</option>' + D.E.slice().sort(function (a, b) { return (a.thu_tu || 0) - (b.thu_tu || 0); })
      .map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.ma || e.ten) + '</option>'; }).join('');
    sel.value = keep;
    render();
  }

  function render() {
    if (!D) return;
    var P = {}, S = {}, L = {}, T = {}, PA = {};
    D.P.forEach(function (p) { P[p.id] = p; });
    D.S.forEach(function (s) { S[s.problem_id] = s; });
    D.L.forEach(function (l) { L[l.id] = l; });
    D.T.forEach(function (t) { T[t.id] = t; });
    D.PA.forEach(function (p) { PA[p.id] = p; });
    var theory = {}, mats = {};
    D.TC.forEach(function (c) { if (String(c.ly_thuyet || '').trim()) theory[c.topic_id] = true; });
    D.M.forEach(function (m) { if (m.topic_id && m.trang_thai === 'da_dang') mats[m.topic_id] = true; });
    function hasAns(id) { var s = S[id]; return !!(s && String(s.dap_so || '').trim()); }
    function hasSol(id) { var s = S[id]; return !!(s && String(s.loi_giai || '').trim()); }
    // problem -> topics (trực tiếp + ánh xạ)
    var byTopic = {};
    function link(tid, pid, how) { (byTopic[tid] = byTopic[tid] || {})[pid] = byTopic[tid][pid] === 'truc_tiep' ? 'truc_tiep' : how; }
    D.P.forEach(function (p) { if (p.topic_id) link(p.topic_id, p.id, 'truc_tiep'); });
    D.PT.forEach(function (x) { if (P[x.problem_id]) link(x.topic_id, x.problem_id, P[x.problem_id].topic_id === x.topic_id ? 'truc_tiep' : 'anh_xa'); });
    var inTopic = {};
    Object.keys(byTopic).forEach(function (tid) { Object.keys(byTopic[tid]).forEach(function (pid) { inTopic[pid] = true; }); });

    var exId = $('ncq-exam').value, tot = { cd: 0, map: 0, paper: 0, theoryOnly: 0, empty: 0, draft: 0 };
    var exams = D.E.slice().sort(function (a, b) { return (a.thu_tu || 0) - (b.thu_tu || 0); }).filter(function (e) { return !exId || e.id === exId; });
    var html = [];
    exams.forEach(function (e) {
      var lvs = D.L.filter(function (l) { return l.exam_id === e.id; }).sort(function (a, b) { return (a.thu_tu || 0) - (b.thu_tu || 0); });
      var block = [];
      lvs.forEach(function (l) {
        var ts = D.T.filter(function (t) { return t.level_id === l.id; }).sort(function (a, b) { return (a.thu_tu || 0) - (b.thu_tu || 0); });
        var pas = D.PA.filter(function (p) { return p.level_id === l.id; });
        if (!ts.length && !pas.length) return;
        var lvOk = l.trang_thai === 'da_dang', rows = [], keys = {};
        ts.forEach(function (t) {
          var m = byTopic[t.id] || {}, ids = Object.keys(m), tOk = lvOk && t.trang_thai === 'da_dang';
          var c = { all: ids.length, tn: 0, tl: 0, pub: 0, sol: 0, ok: 0, direct: 0, map: 0 };
          ids.forEach(function (id) {
            var p = P[id]; if (!p) return;
            if (p.loai === 'trac_nghiem') c.tn++; else c.tl++;
            if (p.trang_thai === 'da_dang') c.pub++;
            if (hasSol(id)) c.sol++;
            if (m[id] === 'truc_tiep') c.direct++; else c.map++;
            if (tOk && p.trang_thai === 'da_dang' && hasAns(id)) { c.ok++; [norm(p.de_en), norm(p.de_vi)].forEach(function (k) { if (k.length > 15) keys[k] = true; }); }
          });
          var note = [];
          if (t.trang_thai !== 'da_dang') { note.push('Nháp'); tot.draft++; }
          if (!c.all) { if (theory[t.id] || mats[t.id]) { note.push('Chỉ lý thuyết/PDF'); tot.theoryOnly++; } else { note.push('Chưa có nội dung'); tot.empty++; } }
          else if (!c.ok) note.push('Chưa luyện được');
          if (c.map) note.push(c.map + ' câu qua ánh xạ');
          tot.cd += c.direct; tot.map += c.map;
          rows.push('<tr><td>' + esc(t.ten) + '</td><td>' + esc(ACC[t.access_level] || t.access_level) + '</td><td>' + n(c.all) + '</td><td>' + n(c.tn) + '</td><td>' + n(c.tl) + '</td><td>' + n(c.pub) + '</td><td>' + n(c.sol) + '</td><td><b>' + n(c.ok) + '</b></td><td>' + n(c.direct) + '</td><td>' + n(c.map) + '</td><td>' + esc(note.join(' · ')) + '</td></tr>');
        });
        if (pas.length) {
          var seen = {}, c2 = { all: 0, tn: 0, tl: 0, pub: 0, sol: 0, ok: 0, dup: 0 }, ld = 0, other = 0;
          pas.forEach(function (pa) { if (pa.loai === 'luyen_de' && pa.trang_thai === 'da_dang') ld++; else other++; });
          D.PI.forEach(function (x) {
            var pa = PA[x.paper_id]; if (!pa || pa.level_id !== l.id || seen[x.problem_id]) return;
            var p = P[x.problem_id]; if (!p || inTopic[p.id]) return;
            seen[x.problem_id] = true; c2.all++;
            if (p.loai === 'trac_nghiem') c2.tn++; else c2.tl++;
            if (p.trang_thai === 'da_dang') c2.pub++;
            if (hasSol(p.id)) c2.sol++;
            var practicable = lvOk && p.trang_thai === 'da_dang' && hasAns(p.id) && D.PI.some(function (y) { var q = PA[y.paper_id]; return y.problem_id === p.id && q && q.loai === 'luyen_de' && q.trang_thai === 'da_dang'; });
            if (practicable) { c2.ok++; if (keys[norm(p.de_en)] || keys[norm(p.de_vi)]) c2.dup++; }
          });
          tot.paper += c2.all;
          rows.push('<tr style="background:#f6f1e4"><td><b>Bộ đề – câu chưa gắn chuyên đề</b><br><span class="hint">' + ld + ' bộ Luyện đề đã đăng' + (other ? ', ' + other + ' bộ khác (Nháp/Thi thử/Kiểm tra tuần – không mở luyện từng câu)' : '') + '</span></td><td>Theo quyền bộ đề</td><td>' + n(c2.all) + '</td><td>' + n(c2.tn) + '</td><td>' + n(c2.tl) + '</td><td>' + n(c2.pub) + '</td><td>' + n(c2.sol) + '</td><td><b>' + n(c2.ok) + '</b></td><td>–</td><td>–</td><td>' + (c2.dup ? esc(c2.dup + ' câu trùng nội dung với chuyên đề (Tổng hợp tự bỏ trùng)') : '') + '</td></tr>');
        }
        block.push('<tr><th colspan="11" style="text-align:left;background:#eef2f8">' + esc(l.ten) + (l.khoi_tu != null ? ' <span class="hint">(lớp ' + esc(l.khoi_tu) + (l.khoi_den !== l.khoi_tu ? '–' + esc(l.khoi_den) : '') + ')</span>' : ' <span class="hint">(chưa ghi khối – không hiện khi lọc theo lớp)</span>') + (lvOk ? '' : ' · <b>Bảng đề Nháp</b>') + '</th></tr>' + rows.join(''));
      });
      if (block.length) html.push('<h3 style="margin:18px 0 6px">' + esc(e.ma || '') + ' · ' + esc(e.ten || '') + '</h3><div class="tablewrap"><table><thead><tr><th>Chuyên đề / nguồn</th><th>Quyền</th><th>Tổng</th><th>TN</th><th>TL</th><th>Đã đăng</th><th>Có lời giải</th><th>Luyện được</th><th>Trực tiếp</th><th>Qua ánh xạ</th><th>Ghi chú</th></tr></thead><tbody>' + block.join('') + '</tbody></table></div>');
    });
    $('ncq-out').innerHTML = '<p class="hint">Tổng (theo bộ lọc): ' + n(tot.cd) + ' câu gắn trực tiếp chuyên đề · ' + n(tot.map) + ' câu chỉ qua bảng ánh xạ · ' + n(tot.paper) + ' câu chỉ nằm trong bộ đề · ' + n(tot.theoryOnly) + ' chuyên đề chỉ có lý thuyết/PDF · ' + n(tot.empty) + ' chuyên đề chưa có nội dung · ' + n(tot.draft) + ' chuyên đề Nháp. ' +
      '“Luyện được” = câu đã đăng, có đáp số, thuộc chuyên đề/bảng đề đã đăng hoặc bộ Luyện đề đã đăng (học sinh còn cần đúng quyền Thành viên/Trả phí).</p>' + (html.join('') || '<p>Không có dữ liệu.</p>');
    $('ncq-status').textContent = 'Đã tải lúc ' + new Date().toLocaleTimeString('vi-VN') + '.';
  }

  function init() {
    if (!$('ncq-load')) return;
    $('ncq-load').addEventListener('click', function () {
      var b = this; b.disabled = true;
      loadData().catch(function (e) { $('ncq-status').textContent = 'Không tải được: ' + ((e && e.message) || 'lỗi kết nối'); }).then(function () { b.disabled = false; });
    });
    $('ncq-exam').addEventListener('change', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
