/* Toán Bác Long — đo lượt truy cập ẩn danh (Google Analytics 4, không dùng cookie).
 * CÁCH BẬT: thay GA_ID bên dưới bằng "Mã đo lường" dạng G-XXXXXXXXXX (GA4 > Quản trị > Luồng dữ liệu > Web).
 * Chưa thay mã thì tệp này KHÔNG làm gì và KHÔNG gửi dữ liệu đi đâu.
 * Quyền riêng tư: không cookie (chế độ đồng ý: từ chối lưu trữ), không tín hiệu quảng cáo, không gửi tên/email/ID tài khoản,
 * không chạy ở trang quản trị và trang học sinh/phụ huynh có dữ liệu cá nhân.
 * Tự loại lượt của bạn: mở trang bất kỳ với đuôi ?no_analytics=1 một lần trên mỗi thiết bị (xoá bằng ?no_analytics=0).
 */
(function () {
  'use strict';
  var GA_ID = 'G-F551BLKFH8';
  var HOSTS = ['toanbaclong.com', 'www.toanbaclong.com'];

  try {
    if (!/^G-[A-Z0-9]{6,}$/.test(GA_ID) || GA_ID === 'G-XXXXXXXXXX') return;
    if (HOSTS.indexOf(location.hostname) === -1) return;                 // không đo khi chạy thử trên máy
    if (/\/(admin|bao-cao|phu-huynh|ho-so-hoc-sinh|tien-do|quen-mat-khau|dat-lai-mat-khau)(\.html)?(\/|$)/i.test(location.pathname)) return;
    if (/[?&]no_analytics=1/.test(location.search)) { try { localStorage.setItem('tbl_no_analytics', '1'); } catch (e) {} }
    if (/[?&]no_analytics=0/.test(location.search)) { try { localStorage.removeItem('tbl_no_analytics'); } catch (e) {} }
    try { if (localStorage.getItem('tbl_no_analytics') === '1') return; } catch (e) {}
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return; // tôn trọng Do Not Track
  } catch (e) { return; }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  // Chế độ đồng ý: từ chối mọi lưu trữ (cookie) ngay từ đầu. Google chỉ nhận lượt xem trang ẩn danh, không cookie.
  gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());
  gtag('config', GA_ID, {
    allow_google_signals: false,           // không dùng tín hiệu quảng cáo
    allow_ad_personalization_signals: false,
    page_location: location.origin + location.pathname + (location.search.replace(/([?&])(email|token|access_token|refresh_token|code)=[^&]*/gi, '$1_') || ''),
    page_referrer: document.referrer || undefined
  });

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
  document.head.appendChild(s);

  // Sự kiện hữu ích để biết hành vi chuyển đổi: bấm Đăng ký / Đăng nhập / Zalo
  document.addEventListener('click', function (ev) {
    try {
      var el = ev.target && ev.target.closest ? ev.target.closest('a,button') : null;
      if (!el) return;
      var txt = (el.textContent || '').trim().toLowerCase();
      var href = (el.getAttribute('href') || '').toLowerCase();
      var name = '';
      if (href.indexOf('zalo.me') > -1 || href.indexOf('tel:') === 0) name = 'bam_lien_he';
      else if (/^(đăng ký|tạo tài khoản)/.test(txt) || href.indexOf('dang-ky') > -1) name = 'bam_dang_ky';
      else if (/^đăng nhập/.test(txt)) name = 'bam_dang_nhap';
      if (name) gtag('event', name, { vi_tri: location.pathname });
    } catch (e) {}
  }, true);
})();
