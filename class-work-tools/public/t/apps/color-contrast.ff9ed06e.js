/* 색 대비 점검기 — 실제로 쓰는 최소 기능판
   글자색·바탕색(색 고르기 또는 #RRGGBB) → 대비 비율(웹 콘텐츠 접근성 지침 WCAG 2 계산식)
   기준 비율은 직접 바꿀 수 있는 칸(처음 값: 보통 글자 4.5 · 큰 글자 3 — WCAG 2 AA 값)
   기준에 못 미치면 글자색·바탕색을 기준 넘는 가장 가까운 밝기로 바꾼 색을 제안 · 「이 색 쓰기」
   미리 보기(보통 글자·큰 글자) · 조합 목록(대비 낮은 순) · 글로 복사 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 접근성 인증·법 준수 여부는 판정하지 않음 — 「기준 못 미침 · 확인 필요」까지 */
NDT.register('color-contrast', function(root, NDT){
  var store = NDT.store('color-contrast');
  var MAXL = 30;
  function hex(s){
    s = String(s == null ? '' : s).trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map(function(c){ return c + c; }).join('');
    return /^[0-9a-f]{6}$/i.test(s) ? '#' + s.toUpperCase() : null;
  }
  function rgb(h){ return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function toHex(r){ return '#' + r.map(function(v){ return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join('').toUpperCase(); }
  function lum(h){ var c = rgb(h).map(function(v){ v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function ratio(a, b){ var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function show(r){ return (Math.floor(r * 100) / 100).toFixed(2); }   // 내림 — 4.499가 4.50으로 보여 기준을 넘은 것처럼 보이지 않게
  function hsl(h){
    var c = rgb(h).map(function(v){ return v / 255; }), mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), l = (mx + mn) / 2, s = 0, hu = 0, d = mx - mn;
    if (d){ s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hu = mx === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; hu /= 6; }
    return [hu, s, l];
  }
  function fromHsl(hu, s, l){
    function f(p, q, t){ if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    if (!s) return toHex([l * 255, l * 255, l * 255]);
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return toHex([f(p, q, hu + 1 / 3) * 255, f(p, q, hu) * 255, f(p, q, hu - 1 / 3) * 255]);
  }
  // 같은 빛깔(색상·채도)을 두고 밝기만 바꿔 기준을 넘는 가장 가까운 색 — 어둡게·밝게 중 덜 바뀐 쪽
  function nearest(move, fixed, target){
    var h = hsl(move), best = null;
    [-1, 1].forEach(function(dir){
      for (var i = 1; i <= 200; i++){
        var l = h[2] + dir * i * 0.005; if (l < 0 || l > 1) l = Math.max(0, Math.min(1, l));
        var c = fromHsl(h[0], h[1], l);
        if (ratio(c, fixed) >= target){ if (!best || i < best.step) best = { c: c, step: i, dir: dir }; break; }
        if (l === 0 || l === 1) break;
      }
    });
    return best;
  }
  function num(v, d){ var n = Number(String(v == null ? '' : v).replace(/,/g, '').trim()); return isFinite(n) && n >= 1 && n <= 21 ? n : d; }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }

  function sample(){
    return { fg: '#FFFFFF', bg: '#F28C28', size: 'n', tn: 4.5, tl: 3, ex: 1, list: [
      { id: NDT.uid(), name: '(예시) 행사 배너 — 흰 글자·주황 바탕', fg: '#FFFFFF', bg: '#F28C28' },
      { id: NDT.uid(), name: '(예시) 안내문 본문 — 회색 글자', fg: '#9A9A9A', bg: '#FFFFFF' },
      { id: NDT.uid(), name: '(예시) 브랜드 기본 — 남색·연노랑', fg: '#1F2A44', bg: '#FFF4CC' }
    ] };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !hex(s.fg) || !hex(s.bg)) return sample();
    return { fg: hex(s.fg), bg: hex(s.bg), size: s.size === 'l' ? 'l' : 'n', tn: num(s.tn, 4.5), tl: num(s.tl, 3), ex: s.ex ? 1 : 0,
      list: (Array.isArray(s.list) ? s.list : []).filter(function(x){ return x && hex(x.fg) && hex(x.bg); }).slice(0, 60).map(function(x){ return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), name: clean(x.name, MAXL) || '이름 없음', fg: hex(x.fg), bg: hex(x.bg) }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.cc-note').textContent = saveOk ? '고른 색과 목록은 이 브라우저에만 저장돼요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 목록은 「글로 복사」로 남겨 두세요.'; }

  root.innerHTML =
    '<div class="cc-pick">' +
      '<label class="cc-f"><span class="ndt-k">글자색</span><span class="cc-pair"><input type="color" class="cc-sw" data-c="fg" aria-label="글자색 고르기"><input class="ndt-in cc-hex" data-h="fg" maxlength="7" spellcheck="false" aria-label="글자색 코드"></span></label>' +
      '<button type="button" class="ndt-btn sm ghost cc-swap" aria-label="글자색과 바탕색 바꾸기">⇄ 바꾸기</button>' +
      '<label class="cc-f"><span class="ndt-k">바탕색</span><span class="cc-pair"><input type="color" class="cc-sw" data-c="bg" aria-label="바탕색 고르기"><input class="ndt-in cc-hex" data-h="bg" maxlength="7" spellcheck="false" aria-label="바탕색 코드"></span></label>' +
    '</div>' +
    '<div class="cc-prev" aria-label="미리 보기"><p class="cc-pn">보통 글자 — 매장 안내문과 상세페이지 본문은 이 크기예요.</p><p class="cc-pl">큰 글자 · 제목 크기</p></div>' +
    '<div class="cc-res" aria-live="polite"></div>' +
    '<div class="cc-set">' +
      '<span class="ndt-k">이 글자는</span>' +
      '<label class="cc-rd"><input type="radio" name="cc-size-' + NDT.uid() + '" value="n"> 보통 크기(본문)</label>' +
      '<label class="cc-rd"><input type="radio" name="cc-size-x" value="l"> 큰 글자(제목·굵은 큰 글)</label>' +
    '</div>' +
    '<details class="cc-std"><summary>기준 비율 바꾸기</summary>' +
      '<div class="ndt-row"><label class="cc-f2">보통 글자 기준 <input class="ndt-in cc-num" data-t="tn" inputmode="decimal"> : 1</label><label class="cc-f2">큰 글자 기준 <input class="ndt-in cc-num" data-t="tl" inputmode="decimal"> : 1</label></div>' +
      '<p class="ndt-muted">처음 값은 웹 콘텐츠 접근성 지침(WCAG 2) AA 값이에요. 회사·기관 기준이 따로 있으면 그 값으로 바꾸세요.</p></details>' +
    '<div class="cc-sug"></div>' +
    '<div class="cc-save ndt-noprint"><input class="ndt-in cc-name" maxlength="' + MAXL + '" placeholder="조합 이름 예: 봄 행사 배너" aria-label="조합 이름"><button type="button" class="ndt-btn pri cc-add">목록에 저장</button></div>' +
    '<ul class="cc-list" aria-label="저장한 색 조합"></ul>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn cc-copy">글로 복사</button><button type="button" class="ndt-btn ghost cc-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted cc-note"></p><div class="cc-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var radios = root.querySelectorAll('.cc-set input'); radios[1].name = radios[0].name;

  function target(){ return S.size === 'l' ? S.tl : S.tn; }
  function fill(){
    ['fg', 'bg'].forEach(function(k){ $('[data-c="' + k + '"]').value = S[k].toLowerCase(); var h = $('[data-h="' + k + '"]'); h.value = S[k]; h.classList.remove('cc-bad'); });
    radios[0].checked = S.size === 'n'; radios[1].checked = S.size === 'l';
    $('[data-t="tn"]').value = S.tn; $('[data-t="tl"]').value = S.tl;
  }
  function verdict(r, t){ return r >= t ? '<span class="cc-chip cc-ok">기준 넘음</span>' : '<span class="cc-chip cc-no">기준 못 미침 · 확인 필요</span>'; }
  function paint(){
    var r = ratio(S.fg, S.bg), t = target();
    var pv = $('.cc-prev'); pv.style.color = S.fg; pv.style.background = S.bg;
    $('.cc-res').innerHTML =
      '<p class="cc-big"><b>' + show(r) + '</b> : 1</p>' +
      '<p class="cc-line">보통 글자(기준 ' + S.tn + ') ' + verdict(r, S.tn) + '</p>' +
      '<p class="cc-line">큰 글자(기준 ' + S.tl + ') ' + verdict(r, S.tl) + '</p>';
    var box = $('.cc-sug');
    if (r >= t){ box.innerHTML = '<p class="cc-good">지금 고른 ' + (S.size === 'l' ? '큰 글자' : '보통 글자') + '는 기준(' + t + ' : 1)을 넘어요.</p>'; }
    else {
      var a = nearest(S.fg, S.bg, t), b = nearest(S.bg, S.fg, t), html = '<p class="ndt-k">더 읽기 좋은 색 제안 (기준 ' + t + ' : 1)</p><div class="cc-opts">';
      [[a, 'fg', '글자색을 ' ], [b, 'bg', '바탕색을 ']].forEach(function(o){
        if (!o[0]) return;
        var c = o[0].c, fg = o[1] === 'fg' ? c : S.fg, bg = o[1] === 'bg' ? c : S.bg;
        html += '<div class="cc-opt"><span class="cc-mini" style="color:' + fg + ';background:' + bg + '">가나다 Aa</span><span class="cc-ot">' + o[2] + (o[0].dir < 0 ? '어둡게' : '밝게') + ' <b>' + c + '</b><br><small>' + show(ratio(fg, bg)) + ' : 1</small></span><button type="button" class="ndt-btn sm cc-use" data-k="' + o[1] + '" data-v="' + c + '">이 색 쓰기</button></div>';
      });
      if (!a && !b) html += '<p class="cc-warn">밝기만 바꿔서는 기준을 넘기 어려워요. 다른 색을 골라 보세요.</p>';
      box.innerHTML = html + '</div><p class="ndt-muted">같은 빛깔에서 밝기만 바꾼 가장 가까운 색이에요. 브랜드 색을 바꿔도 되는지는 담당자 확인이 필요해요.</p>';
    }
    var L = S.list.slice().sort(function(x, y){ return ratio(x.fg, x.bg) - ratio(y.fg, y.bg); });
    $('.cc-list').innerHTML = L.length ? L.map(function(x){
      var q = ratio(x.fg, x.bg);
      return '<li class="cc-it"><button type="button" class="cc-load" data-id="' + x.id + '" aria-label="' + NDT.esc(x.name) + ' 불러오기"><span class="cc-mini" style="color:' + x.fg + ';background:' + x.bg + '">가나다</span><span class="cc-in"><b>' + NDT.esc(x.name) + '</b><small>' + x.fg + ' / ' + x.bg + ' · ' + show(q) + ' : 1</small></span>' + (q >= S.tn ? '<span class="cc-chip cc-ok">보통 글자 넘음</span>' : q >= S.tl ? '<span class="cc-chip cc-mid">큰 글자만</span>' : '<span class="cc-chip cc-no">확인 필요</span>') + '</button><button type="button" class="ndt-btn sm ghost cc-del" data-id="' + x.id + '" aria-label="' + NDT.esc(x.name) + ' 지우기">✕</button></li>';
    }).join('') : '<li class="ndt-muted">저장한 조합이 없어요. 위에서 색을 고르고 「목록에 저장」을 누르세요.</li>';
  }
  function text(){
    var L = ['[색 대비 점검] 기준 — 보통 글자 ' + S.tn + ' : 1 · 큰 글자 ' + S.tl + ' : 1', '지금: 글자 ' + S.fg + ' / 바탕 ' + S.bg + ' → ' + show(ratio(S.fg, S.bg)) + ' : 1'];
    S.list.slice().sort(function(x, y){ return ratio(x.fg, x.bg) - ratio(y.fg, y.bg); }).forEach(function(x){ var q = ratio(x.fg, x.bg); L.push('- ' + x.name + ': ' + x.fg + ' / ' + x.bg + ' → ' + show(q) + ' : 1 (' + (q >= S.tn ? '보통 글자 기준 넘음' : q >= S.tl ? '큰 글자만 기준 넘음' : '확인 필요') + ')'); });
    return L.join('\n');
  }
  function set(k, v){ S[k] = v; S.ex = 0; fill(); paint(); save(); }

  root.querySelectorAll('.cc-sw').forEach(function(i){ i.addEventListener('input', function(){ set(i.dataset.c, hex(i.value)); }); });
  root.querySelectorAll('.cc-hex').forEach(function(i){
    i.addEventListener('input', function(){ var h = hex(i.value); i.classList.toggle('cc-bad', !h && i.value.trim() !== ''); if (h){ S[i.dataset.h] = h; S.ex = 0; $('[data-c="' + i.dataset.h + '"]').value = h.toLowerCase(); paint(); save(); } });
    i.addEventListener('blur', function(){ fill(); });
  });
  root.querySelectorAll('.cc-num').forEach(function(i){ i.addEventListener('change', function(){ S[i.dataset.t] = num(i.value, i.dataset.t === 'tn' ? 4.5 : 3); fill(); paint(); save(); }); });
  Array.prototype.forEach.call(radios, function(r){ r.addEventListener('change', function(){ S.size = r.value; paint(); save(); }); });
  $('.cc-swap').addEventListener('click', function(){ var t = S.fg; S.fg = S.bg; S.bg = t; S.ex = 0; fill(); paint(); save(); NDT.say('글자색과 바탕색을 바꿨어요'); });
  root.addEventListener('click', function(e){
    var u = e.target.closest('.cc-use'); if (u){ set(u.dataset.k, u.dataset.v); NDT.say('제안한 색으로 바꿨어요'); return; }
    var l = e.target.closest('.cc-load'); if (l){ var x = S.list.filter(function(y){ return y.id === l.dataset.id; })[0]; if (x){ S.fg = x.fg; S.bg = x.bg; $('.cc-name').value = x.name; fill(); paint(); save(); NDT.say(x.name + ' 불러옴'); } return; }
    var d = e.target.closest('.cc-del'); if (d){ NDT.confirm2(d, '지우기', function(){ S.list = S.list.filter(function(y){ return y.id !== d.dataset.id; }); paint(); save(); }); }
  });
  $('.cc-add').addEventListener('click', function(){
    var n = clean($('.cc-name').value, MAXL) || ('조합 ' + (S.list.length + 1));
    var same = S.list.filter(function(y){ return y.name === n; })[0];
    if (same){ same.fg = S.fg; same.bg = S.bg; } else { if (S.list.length >= 60){ NDT.say('목록은 60개까지예요'); return; } S.list.push({ id: NDT.uid(), name: n, fg: S.fg, bg: S.bg }); }
    S.ex = 0; paint(); save(); NDT.say(n + ' 저장했어요');
  });
  $('.cc-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.cc-fbw') }); });
  $('.cc-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); $('.cc-name').value = ''; fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });

  fill(); paint(); save();
});
