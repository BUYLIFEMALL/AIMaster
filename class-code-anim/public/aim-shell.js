// © BUYLIFE (buylife.xyz). AIMaster AI Class 2안 좌측 메뉴 동작
(function () {
  var doc = document, html = doc.documentElement, body = doc.body;
  var sb = doc.getElementById('aim-sidebar'), tog = doc.getElementById('aim-menu-toggle'), cls = doc.getElementById('aim-menu-close'), bd = doc.getElementById('aim-backdrop');
  if (!sb || !tog) return;
  var mq = window.matchMedia('(max-width: 1024px)');
  var isOpen = function () { return body.classList.contains('aim-drawer-open'); };
  function syncInert() {
    sb.inert = mq.matches && !isOpen();
    if (mq.matches && isOpen()) html.setAttribute('data-aimaster-storage-hide', ''); else html.removeAttribute('data-aimaster-storage-hide');
  }
  function open() { body.classList.add('aim-drawer-open'); tog.setAttribute('aria-expanded', 'true'); syncInert(); }
  function close(back) { body.classList.remove('aim-drawer-open'); tog.setAttribute('aria-expanded', 'false'); syncInert(); if (back && mq.matches) tog.focus(); }
  tog.addEventListener('click', function () { isOpen() ? close(true) : open(); });
  if (cls) cls.addEventListener('click', function () { close(true); });
  if (bd) bd.addEventListener('click', function () { close(true); });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) close(true); });
  mq.addEventListener('change', function () { if (!mq.matches && isOpen()) close(false); else syncInert(); });
  syncInert();

  // 예전 한 장짜리 주소(/#cards, /#R01)로 들어오면 해당 페이지로 보낸다
  var h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  if (h && location.pathname === '/') {
    if (h !== 'diff' && sb.querySelector('[data-aim-sec="' + h.replace(/[^\w-]/g, '') + '"]')) location.replace('/' + h);
    else if (/^[A-Z]\d{2}$/.test(h)) location.replace('/cards#' + h);
    else if (/^cat-/.test(h)) location.replace('/cards#' + h);
    else if (/^layer-/.test(h)) location.replace('/layers#' + h);
    else if (/^xd\d$/.test(h)) location.replace('/extreme#' + h);
  }
})();
