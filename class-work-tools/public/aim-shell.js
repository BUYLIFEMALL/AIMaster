// © BUYLIFE (buylife.xyz). AIMaster AI Class 2안 좌측 메뉴 + 즐겨찾기 + 우측 사용 매뉴얼/Q&A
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

  var manualBtn = doc.getElementById('aim-open-manual');
  var manualBack = doc.getElementById('aim-manual-back');
  var manualPage = doc.getElementById('aim-manual-page');
  var tlMain = doc.querySelector('.tl-main');
  var manualOpen = false;

  var FAV_KEY = 'aim_worktools_favs_v1';
  var favs = new Set();
  try { JSON.parse(localStorage.getItem(FAV_KEY) || '[]').forEach(function (id) { favs.add(id); }); } catch (e) {}
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favs))); } catch (e) {} }
  var favMode = false;
  var favBtn = sb.querySelector('[data-aim-fav]');
  var favCnt = doc.getElementById('aim-fav-cnt');
  var tiles = Array.prototype.slice.call(doc.querySelectorAll('article.tl-tile[id]'));

  function updateFavCount() { if (favCnt) favCnt.textContent = String(favs.size); }
  function applyFavFilter() {
    tiles.forEach(function (t) {
      if (favMode) t.style.display = favs.has(t.id) ? '' : 'none';
      else t.style.display = '';
    });
  }

  tiles.forEach(function (tile) {
    if (tile.querySelector('.aim-fav-btn')) return;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'aim-fav-btn' + (favs.has(tile.id) ? ' on' : '');
    btn.setAttribute('aria-pressed', favs.has(tile.id) ? 'true' : 'false');
    btn.setAttribute('aria-label', '즐겨찾기');
    btn.title = '즐겨찾기';
    btn.textContent = favs.has(tile.id) ? '★' : '☆';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (favs.has(tile.id)) favs.delete(tile.id); else favs.add(tile.id);
      var on = favs.has(tile.id);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '★' : '☆';
      saveFavs();
      updateFavCount();
      if (favMode) applyFavFilter();
    });
    tile.appendChild(btn);
  });
  updateFavCount();

  var sceneWrap = doc.querySelector('.tl-chips[data-axis="scene"]');
  var sceneBtns = sb.querySelectorAll('[data-aim-scene]');

  function showManual(show) {
    manualOpen = show;
    if (manualPage) manualPage.hidden = !show;
    if (tlMain) tlMain.hidden = show;
    if (manualBtn) {
      manualBtn.classList.toggle('is-active', show);
      manualBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
    }
    syncActive();
    if (show) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncActive() {
    if (favBtn) { favBtn.classList.toggle('is-active', !manualOpen && favMode); favBtn.setAttribute('aria-pressed', !manualOpen && favMode ? 'true' : 'false'); }
    var onChip = sceneWrap && sceneWrap.querySelector('.tl-chip[aria-pressed="true"]');
    var cur = onChip ? (onChip.getAttribute('data-v') || '') : '';
    Array.prototype.forEach.call(sceneBtns, function (b) {
      var hit = !manualOpen && !favMode && (b.getAttribute('data-aim-scene') || '') === cur;
      b.classList.toggle('is-active', hit);
      b.setAttribute('aria-pressed', hit ? 'true' : 'false');
    });
  }

  if (manualBtn) manualBtn.addEventListener('click', function () { showManual(true); if (isOpen()) close(false); });
  if (manualBack) manualBack.addEventListener('click', function () { showManual(false); });

  if (favBtn) {
    favBtn.addEventListener('click', function () {
      showManual(false);
      favMode = !favMode;
      if (favMode && sceneWrap) {
        var allChip = sceneWrap.querySelector('.tl-chip[data-v=""]');
        if (allChip && allChip.getAttribute('aria-pressed') !== 'true') allChip.click();
      }
      applyFavFilter();
      syncActive();
      if (isOpen()) close(false);
    });
  }

  Array.prototype.forEach.call(sceneBtns, function (btn) {
    btn.addEventListener('click', function () {
      showManual(false);
      favMode = false;
      applyFavFilter();
      var v = btn.getAttribute('data-aim-scene') || '';
      var chip = sceneWrap && sceneWrap.querySelector('.tl-chip[data-v="' + v + '"]');
      if (chip && chip.getAttribute('aria-pressed') !== 'true') chip.click();
      syncActive();
      if (isOpen()) close(false);
    });
  });

  if (sceneWrap) new MutationObserver(syncActive).observe(sceneWrap, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
  syncActive();
})();
