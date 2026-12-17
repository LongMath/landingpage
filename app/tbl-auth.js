/* Đăng nhập một chạm bằng Google / Facebook cho khu học tập (app/).
   - Nạp tự động từ tbl-nav.js, nên không phải sửa từng trang.
   - Tự chèn nút vào khung đăng nhập có sẵn (#form-login, #form-register) của trang.
   - Chỉ hiện nút của nhà cung cấp đã BẬT trên Supabase (đọc /auth/v1/settings bằng khoá công khai),
     nên chưa cấu hình xong thì trang vẫn y như cũ.
   - Sau khi quay về, thư viện Supabase của trang tự nhận phiên trong địa chỉ; tệp này chỉ bổ sung tên phụ huynh
     (ho_ten) từ tên tài khoản Google/Facebook nếu hồ sơ chưa có, và báo lỗi dễ hiểu nếu đăng nhập bị huỷ. */
(function () {
  'use strict';
  var PROJECT = 'https://vmttxgndosucjpysdrzg.supabase.co';
  var PROVIDERS = [
    { key: 'google', label: 'Tiếp tục với Google',
      icon: '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>' },
    { key: 'facebook', label: 'Tiếp tục với Facebook',
      icon: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>' }
  ];
  var FLAG = 'tbl.oauth.pending';

  function client() { try { return typeof sb !== 'undefined' && sb && sb.auth ? sb : null; } catch (e) { return null; } }
  function anonKey() { try { return typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : null; } catch (e) { return null; } }
  function sbUrl() { try { return typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : PROJECT; } catch (e) { return PROJECT; } }

  var css = document.createElement('style');
  css.textContent =
    '.tbl-oauth{display:flex; flex-direction:column; gap:8px; margin:0 0 14px;}' +
    '.tbl-oauth button{display:flex; align-items:center; justify-content:center; gap:10px; width:100%; padding:10px 12px; border:1.5px solid #D9D2C3; border-radius:10px; background:#fff; color:#1F2A44; font:700 14px/1.2 inherit; cursor:pointer;}' +
    '.tbl-oauth button:hover{background:#F7F3EA;}' +
    '.tbl-oauth button[disabled]{opacity:.6; cursor:wait;}' +
    '.tbl-oauth .or{display:flex; align-items:center; gap:10px; margin-top:6px; color:#7A8194; font-size:12.5px;}' +
    '.tbl-oauth .or:before,.tbl-oauth .or:after{content:""; flex:1; height:1px; background:#E4DED0;}' +
    '.tbl-oauth .note{margin:0; font-size:12px; color:#7A8194; text-align:center;}' +
    '.tbl-oauth .err{margin:0; font-size:13px; color:#C2413A;}';
  document.head.appendChild(css);

  function returnUrl() { return location.origin + location.pathname + location.search; }

  function start(provider, btn, box) {
    var c = client(); if (!c) return;
    btn.disabled = true;
    try { sessionStorage.setItem(FLAG, provider); } catch (e) { /* bỏ qua */ }
    var opts = { redirectTo: returnUrl() };
    if (provider === 'facebook') opts.scopes = 'email public_profile';
    c.auth.signInWithOAuth({ provider: provider, options: opts }).then(function (r) {
      if (r && r.error) { btn.disabled = false; showErr(box, 'Chưa mở được đăng nhập ' + (provider === 'google' ? 'Google' : 'Facebook') + '. Bạn thử lại hoặc dùng email.'); }
    });
  }

  function showErr(box, text) {
    var p = box.querySelector('.err');
    if (!p) { p = document.createElement('p'); p.className = 'err'; box.appendChild(p); }
    p.textContent = text;
  }

  function inject(enabled) {
    ['form-login', 'form-register'].forEach(function (id) {
      var form = document.getElementById(id);
      if (!form || form.querySelector('.tbl-oauth')) return;
      var box = document.createElement('div');
      box.className = 'tbl-oauth';
      enabled.forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-provider', p.key);
        b.innerHTML = p.icon + '<span>' + p.label + '</span>';
        b.addEventListener('click', function () { start(p.key, b, box); });
        box.appendChild(b);
      });
      if (id === 'form-register') {
        var n = document.createElement('p'); n.className = 'note';
        n.textContent = 'Không cần mật khẩu, không cần xác nhận email.';
        box.appendChild(n);
      }
      var or = document.createElement('div'); or.className = 'or'; or.textContent = 'hoặc dùng email';
      box.appendChild(or);
      form.insertBefore(box, form.firstChild);
    });
  }

  // Bổ sung tên phụ huynh cho tài khoản Google/Facebook (trang hiển thị "Xin chào, <ho_ten>").
  function fillName(session) {
    var c = client(), u = session && session.user;
    if (!c || !u) return;
    var prov = (u.app_metadata && u.app_metadata.provider) || '';
    var md = u.user_metadata || {};
    if (prov !== 'google' && prov !== 'facebook') return;
    if (md.ho_ten) return;
    var name = md.full_name || md.name || '';
    if (name) c.auth.updateUser({ data: { ho_ten: name } });
  }

  // Lỗi trả về trong địa chỉ sau khi người dùng huỷ hoặc nhà cung cấp từ chối.
  function readReturnError() {
    var pending = null;
    try { pending = sessionStorage.getItem(FLAG); sessionStorage.removeItem(FLAG); } catch (e) { /* bỏ qua */ }
    if (!pending) return;
    var q = new URLSearchParams((location.hash || '').replace(/^#/, '') + '&' + location.search.replace(/^\?/, ''));
    if (!q.get('error') && !q.get('error_description')) return;
    var who = pending === 'google' ? 'Google' : 'Facebook';
    var msg = /access_denied/i.test(q.get('error') || '') ? 'Bạn đã huỷ đăng nhập bằng ' + who + '.' : 'Đăng nhập bằng ' + who + ' chưa thành công. Bạn thử lại hoặc dùng email.';
    var t = document.createElement('div');
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:200; background:#1F2A44; color:#fff; padding:12px 18px; border-radius:12px; font-size:14px; max-width:90vw; box-shadow:0 8px 24px rgba(0,0,0,.2);';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 7000);
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])(error|error_code|error_description)=[^&]*/g, '$1').replace(/[?&]+$/, '')); } catch (e) { /* bỏ qua */ }
  }

  function boot() {
    var c = client(), key = anonKey();
    readReturnError();
    if (!c) return;
    c.auth.onAuthStateChange(function (ev, session) { if (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') setTimeout(function () { fillName(session); }, 0); });
    if (!key) return;
    fetch(sbUrl() + '/auth/v1/settings', { headers: { apikey: key } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) {
        var ext = (s && s.external) || {};
        var on = PROVIDERS.filter(function (p) { return ext[p.key] === true; });
        if (on.length) inject(on);
      })
      .catch(function () { /* không có mạng: giữ khung email như cũ */ });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.TBLAuth = { providers: PROVIDERS.map(function (p) { return p.key; }) };
})();
