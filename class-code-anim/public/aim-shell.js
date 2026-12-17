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

  var links = Array.prototype.slice.call(sb.querySelectorAll('[data-aim-sec]'));
  function setActive(id) {
    links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-aim-sec') === id); });
  }
  links.forEach(function (a) {
    a.addEventListener('click', function () {
      setActive(a.getAttribute('data-aim-sec'));
      if (isOpen()) close(false);
    });
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-12% 0px -70% 0px', threshold: 0 });
    links.forEach(function (a) {
      var el = doc.getElementById(a.getAttribute('data-aim-sec'));
      if (el) io.observe(el);
    });
  }
})();
