// 영상·소리 견본을 불러오지 못했을 때 그 칸에 안내와 «다시 시도» 버튼을 띄운다(R2, 12-17 독립 검수 지적 2번).
// 미디어 error 이벤트는 위로 올라오지 않으므로 문서에서 «잡기 단계»로 받는다.
(function () {
  function holder(m) { return m.closest('.vw') || m.parentElement; }
  function clear(m) { var h = holder(m), o = h && h.querySelector(':scope > .bl-mfail'); if (o) o.remove(); }
  function show(m) {
    var h = holder(m); if (!h || h.querySelector(':scope > .bl-mfail')) return;
    if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
    var pair = m.closest('.pair');
    var o = document.createElement('div');
    o.className = 'bl-mfail'; o.setAttribute('role', 'alert');
    o.style.cssText = 'position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px;text-align:center;background:rgba(15,23,42,.86);color:#fff;font-size:13px;line-height:1.5;border-radius:inherit';
    var p = document.createElement('p');
    p.style.margin = '0';
    p.textContent = (m.tagName === 'AUDIO' ? '소리' : '영상') + ' 견본을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.' + (pair ? ' 옆 영상은 따로 재생할 수 있어요.' : '');
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = '↻ 다시 시도';
    b.style.cssText = 'border:0;border-radius:999px;padding:7px 16px;font-weight:800;font-size:13px;background:#fff;color:#0f172a;cursor:pointer';
    b.addEventListener('click', function (e) {
      e.stopPropagation(); clear(m);
      // 실패한 응답(503 등)을 브라우저가 같은 주소로 다시 쓰지 않게, 다시 시도마다 새 주소 꼬리를 붙여 새로 받는다(R5 독립 검수 지적)
      var src = m.getAttribute('src') || (m.dataset && m.dataset.src);
      if (src) {
        var base = src.replace(/([?&])r=\d+(&|$)/, '$1').replace(/[?&]$/, '');
        m.removeAttribute('src'); m.load();
        m.src = base + (base.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now();
      }
      m.preload = 'auto';
      m.addEventListener('canplay', function go() {
        m.removeEventListener('canplay', go);
        var r = m.play(); if (r && r.catch) r.catch(function () {});
      });
      m.load();
    });
    o.appendChild(p); o.appendChild(b); h.appendChild(o);
  }
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'VIDEO' || t.tagName === 'AUDIO') && t.getAttribute('src')) show(t);
  }, true);
  document.addEventListener('loadeddata', function (e) {
    var t = e.target; if (t && (t.tagName === 'VIDEO' || t.tagName === 'AUDIO')) clear(t);
  }, true);
})();
