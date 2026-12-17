// © BUYLIFE (buylife.xyz). AIMaster AI Class 좌측 메뉴 + 즐겨찾기 동작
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

  // 즐겨찾기 기능
  var FAV_KEY = 'aim_vfx_favs_v1';
  var favs = new Set();
  try { JSON.parse(localStorage.getItem(FAV_KEY) || '[]').forEach(function (id) { favs.add(id); }); } catch (e) {}
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favs))); } catch (e) {} }
  var favMode = false;
  var favBtn = sb.querySelector('[data-aim-fav]');
  var favCnt = doc.getElementById('aim-fav-cnt');
  var cards = Array.prototype.slice.call(doc.querySelectorAll('article.ecard[id]'));

  function updateFavCount() { if (favCnt) favCnt.textContent = String(favs.size); }
  function applyFavFilter() {
    if (!cards.length) return;
    cards.forEach(function (card) {
      if (favMode) card.style.display = favs.has(card.id) ? '' : 'none';
      else card.style.display = '';
    });
    Array.prototype.forEach.call(doc.querySelectorAll('section[id^="cat-"]'), function (sec) {
      if (!favMode) { sec.style.display = ''; return; }
      var any = Array.prototype.some.call(sec.querySelectorAll('article.ecard[id]'), function (c) { return favs.has(c.id); });
      sec.style.display = any ? '' : 'none';
    });
  }

  cards.forEach(function (card) {
    var top = card.querySelector('.etop');
    if (!top || top.querySelector('.aim-fav-btn')) return;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'aim-fav-btn' + (favs.has(card.id) ? ' on' : '');
    btn.setAttribute('aria-pressed', favs.has(card.id) ? 'true' : 'false');
    btn.setAttribute('aria-label', '즐겨찾기');
    btn.title = '즐겨찾기';
    btn.textContent = favs.has(card.id) ? '★' : '☆';
    btn.addEventListener('click', function () {
      if (favs.has(card.id)) favs.delete(card.id); else favs.add(card.id);
      var on = favs.has(card.id);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '★' : '☆';
      saveFavs();
      updateFavCount();
      if (favMode) applyFavFilter();
    });
    top.appendChild(btn);
  });
  updateFavCount();

  var row = doc.getElementById('catRow');
  var links = sb.querySelectorAll('[data-aim-cat]');
  if (!row) return;

  function mark() {
    if (favBtn) {
      favBtn.classList.toggle('is-active', favMode);
      favBtn.setAttribute('aria-pressed', favMode ? 'true' : 'false');
    }
    var on = row.querySelector('button[data-cat][aria-pressed="true"]'), cur = on ? on.getAttribute('data-cat') : 'all';
    Array.prototype.forEach.call(links, function (a) {
      var hit = !favMode && a.getAttribute('data-aim-cat') === cur;
      a.classList.toggle('is-active', hit);
      a.setAttribute('aria-pressed', hit ? 'true' : 'false');
    });
  }

  if (favBtn) {
    favBtn.addEventListener('click', function (e) {
      e.preventDefault();
      favMode = !favMode;
      if (favMode) {
        var allBtn = row.querySelector('button[data-cat="all"]');
        if (allBtn && allBtn.getAttribute('aria-pressed') !== 'true') allBtn.click();
      }
      applyFavFilter();
      mark();
      if (isOpen()) close(false);
      var list = doc.getElementById('list'); if (list) list.scrollIntoView({ block: 'start' });
    });
  }

  Array.prototype.forEach.call(links, function (a) {
    a.addEventListener('click', function (e) {
      var b = row.querySelector('button[data-cat="' + a.getAttribute('data-aim-cat') + '"]');
      if (!b) return;
      e.preventDefault();
      favMode = false;
      applyFavFilter();
      if (b.getAttribute('aria-pressed') !== 'true') b.click();
      mark();
      var wasOpen = isOpen();
      if (wasOpen) close(false);
      var list = doc.getElementById('list'); if (list) list.scrollIntoView({ block: 'start' });
    });
  });
  new MutationObserver(mark).observe(row, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
  mark();
})();
