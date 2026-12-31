/* CR-UX-03: thanh điều hướng chung của khu học tập (app/).
   Mỗi trang vẫn độc lập: trang tự có sẵn thẻ <nav> đúng thứ tự (viết tĩnh trong HTML), tệp này chỉ
   1) đánh dấu tab đang chọn (class "active" + aria-current) theo trang và bộ lọc hiện tại,
   2) nhớ ngữ cảnh đang xem (kỳ thi, bảng đề, bộ lọc) trong sessionStorage để tab và nút Quay lại về đúng chỗ,
   3) thêm kiểu chữ chung cho tab đang chọn.
   Nạp ngay sau </header>, TRƯỚC đoạn mã dựng menu điện thoại của trang (đoạn đó chép class "active"). */
(function () {
  'use strict';
  var ITEMS = [
    { key: 'home', href: 'toanbaclong-platform.html', label: 'Trang chủ' },
    { key: 'chuyen-de', href: 'luyen-thi-olympic.html', label: 'Chuyên đề Olympic' },
    { key: 'luyen-de', href: 'thi-thu.html?loai=luyen_de', label: 'Luyện đề' },
    { key: 'theo-khoi', href: 'luyen-theo-khoi.html', label: 'Luyện theo khối' },
    { key: 'thi-thu', href: 'thi-thu.html?loai=thi_thu', label: 'Thi thử' },
    { key: 'thu-vien', href: 'thu-vien-de.html', label: 'Thư viện đề' },
    { key: 'tien-do', href: 'tien-do.html', label: 'Tiến độ' }
  ];
  var PAGE_TAB = {
    'toanbaclong-platform.html': 'home', '': 'home',
    'luyen-thi-olympic.html': 'chuyen-de', 'chuyen-de.html': 'chuyen-de',
    'luyen-theo-khoi.html': 'theo-khoi', 'luyen-tap.html': 'theo-khoi',
    'thu-vien-de.html': 'thu-vien', 'tai-lieu.html': 'thu-vien',
    'tien-do.html': 'tien-do', 'bao-cao.html': 'tien-do', 'phu-huynh.html': 'tien-do', 'ho-so-hoc-sinh.html': 'tien-do'
  };
  var CTX_KEY = 'tbl.nav.ctx';

  function page() { return (location.pathname.split('/').pop() || '').toLowerCase(); }
  function param(name) { try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; } }

  function currentTab() {
    var p = page();
    if (p === 'thi-thu.html') return param('loai') === 'luyen_de' ? 'luyen-de' : 'thi-thu';
    return PAGE_TAB.hasOwnProperty(p) ? PAGE_TAB[p] : null;
  }

  function readCtx() { try { return JSON.parse(sessionStorage.getItem(CTX_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveCtx(part) {
    var c = readCtx();
    Object.keys(part || {}).forEach(function (k) { if (part[k] == null || part[k] === '') delete c[k]; else c[k] = part[k]; });
    try { sessionStorage.setItem(CTX_KEY, JSON.stringify(c)); } catch (e) { /* chế độ riêng tư: bỏ qua */ }
    refresh();
    return c;
  }

  // Đường dẫn của tab, có ngữ cảnh đã nhớ (vd. Chuyên đề Olympic → đúng bảng đề đang học).
  function hrefFor(item) {
    var c = readCtx();
    if (item.key === 'chuyen-de' && c.olympic) return 'luyen-thi-olympic.html#' + encodeURIComponent(c.olympic);
    if ((item.key === 'luyen-de' || item.key === 'thi-thu') && c.exam) return item.href + '&ky_thi=' + encodeURIComponent(c.exam);
    return item.href;
  }

  function refresh() {
    var nav = document.querySelector('header nav');
    var tab = currentTab();
    var lists = [];
    if (nav) lists.push(nav);
    var mm = document.getElementById('mobile-menu');
    if (mm) lists.push(mm);
    lists.forEach(function (box) {
      Array.prototype.forEach.call(box.querySelectorAll('a[data-nav]'), function (a) {
        var item = ITEMS.filter(function (i) { return i.key === a.getAttribute('data-nav'); })[0];
        if (!item) return;
        a.setAttribute('href', hrefFor(item));
        var on = item.key === tab;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    });
  }

  // Thẻ <nav> tĩnh của trang phải có data-nav; nếu trang nào còn bản cũ thì dựng lại cho đúng thứ tự.
  function ensureNav() {
    var nav = document.querySelector('header nav');
    if (!nav) return;
    var keys = Array.prototype.map.call(nav.querySelectorAll('a[data-nav]'), function (a) { return a.getAttribute('data-nav'); }).join(',');
    if (keys === ITEMS.map(function (i) { return i.key; }).join(',')) return;
    nav.setAttribute('aria-label', 'Điều hướng chính');
    nav.innerHTML = ITEMS.map(function (i) { return '<a data-nav="' + i.key + '" href="' + i.href + '">' + i.label + '</a>'; }).join('');
  }

  // Menu điện thoại của các trang được dựng bằng cách chép <nav>; chép lại data-nav để còn đánh dấu được.
  function tagMobileMenu() {
    var mm = document.getElementById('mobile-menu');
    if (!mm) return;
    Array.prototype.forEach.call(mm.querySelectorAll('a:not([data-nav])'), function (a) {
      var t = (a.textContent || '').trim();
      var item = ITEMS.filter(function (i) { return i.label === t; })[0];
      if (item) a.setAttribute('data-nav', item.key);
    });
    refresh();
  }

  var css = document.createElement('style');
  css.textContent =
    'header nav a.active, header nav a[aria-current="page"]{background:var(--paper-deep,#F3EBDD); color:var(--navy,#0C2050); box-shadow:inset 0 -2px 0 var(--gold,#E3A038);}' +
    '.mobile-menu a[aria-current="page"]{color:var(--gold-deep,#B7791F);}' +
    '.tbl-back{display:inline-flex; align-items:center; gap:6px; margin:6px 0 10px; font-size:13.5px; font-weight:700; color:var(--gold-deep,#B7791F); text-decoration:none;}' +
    '.tbl-back:hover{text-decoration:underline;}' +
    '.tbl-site-bar{background:var(--navy,#0C2050); font-size:12.5px; line-height:1.2;}' +
    '.tbl-site-bar .in{max-width:1440px; margin:0 auto; padding:6px 20px; display:flex; gap:18px; align-items:center; flex-wrap:wrap;}' +
    '.tbl-site-bar a{color:rgba(255,255,255,.88); text-decoration:none; font-weight:600;}' +
    '.tbl-site-bar a:hover{color:var(--gold,#E3A038); text-decoration:underline;}' +
    '@media (max-width:640px){.tbl-site-bar .in{padding:6px 14px; gap:14px;}}';
  document.head.appendChild(css);

  // Dải liên kết ra ngoài khu học tập: về trang chủ ToanBacLong.com (landing) Lịch thi Olympic và Thi học bổng.
  function siteBar() {
    if (document.querySelector('.tbl-site-bar')) return;
    var header = document.querySelector('body > header') || document.querySelector('header');
    if (!header || !header.parentNode) return;
    var bar = document.createElement('div');
    bar.className = 'tbl-site-bar';
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Trang ToanBacLong.com');
    bar.innerHTML = '<div class="in"><a href="/">← Trang chủ ToanBacLong.com</a><a href="/ky-thi/">Lịch thi Olympic</a><a href="/thi-hoc-bong.html">Thi học bổng</a></div>';
    header.parentNode.insertBefore(bar, header);
  }

  // Nút đăng nhập Google/Facebook (tệp riêng, cùng thư mục với tbl-nav.js).
  (function () {
    if (window.TBLAuth || document.querySelector('script[data-tbl-auth]')) return;
    var me = document.currentScript && document.currentScript.src;
    var s = document.createElement('script');
    s.src = (me ? me.replace(/[^\/]*$/, '') : '') + 'tbl-auth.js?v=20261217';
    s.setAttribute('data-tbl-auth', '1');
    document.head.appendChild(s);
  })();

  siteBar();
  ensureNav();
  refresh();
  document.addEventListener('DOMContentLoaded', tagMobileMenu);
  window.addEventListener('load', tagMobileMenu);
  window.addEventListener('pageshow', refresh);

  window.TBLNav = { items: ITEMS, refresh: refresh, saveCtx: saveCtx, readCtx: readCtx, currentTab: currentTab };
})();
