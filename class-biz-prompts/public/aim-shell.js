// © BUYLIFE (buylife.xyz). AI Class 1안 좌측 메뉴 동작 — class-workflows workflow-shell.tsx 동작을 옮김.
(function () {
  var doc = document, html = doc.documentElement, body = doc.body;
  var sb = doc.getElementById('aim-sidebar'), tog = doc.getElementById('aim-menu-toggle'), cls = doc.getElementById('aim-menu-close'), bd = doc.getElementById('aim-backdrop');
  if (!sb || !tog) return;
  var mq = window.matchMedia('(max-width: 1024px)');
  var FOC = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var others = function () { return Array.prototype.filter.call(body.children, function (el) { return el !== sb && el.id !== 'aim-mobbar' && el !== bd && el.tagName !== 'SCRIPT'; }); };
  var isOpen = function () { return body.classList.contains('aim-drawer-open'); };
  function syncInert() {
    var hide = mq.matches && !isOpen();
    sb.inert = hide; if (hide) sb.setAttribute('aria-hidden', 'true'); else sb.removeAttribute('aria-hidden');
    var lockMain = mq.matches && isOpen();
    others().forEach(function (el) { el.inert = lockMain; });
    var mb = doc.getElementById('aim-mobbar'); if (mb) mb.inert = lockMain;
    if (lockMain) html.setAttribute('data-aimaster-storage-hide', ''); else html.removeAttribute('data-aimaster-storage-hide');
  }
  function open() { body.classList.add('aim-drawer-open'); tog.setAttribute('aria-expanded', 'true'); syncInert(); var f = sb.querySelector(FOC); if (f) f.focus(); }
  function close(back) { body.classList.remove('aim-drawer-open'); tog.setAttribute('aria-expanded', 'false'); syncInert(); if (back && mq.matches) tog.focus(); }
  tog.addEventListener('click', function () { isOpen() ? close(true) : open(); });
  if (cls) cls.addEventListener('click', function () { close(true); });
  if (bd) bd.addEventListener('click', function () { close(true); });
  window.addEventListener('keydown', function (e) {
    if (!isOpen() || !mq.matches) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(sb.querySelectorAll(FOC), function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }, true);
  var onMq = function () { if (!mq.matches && isOpen()) close(false); else syncInert(); };
  if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq);
  syncInert();

})();
