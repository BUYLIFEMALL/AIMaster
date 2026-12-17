/* 포장 상자 전개도 치수 — 실제로 쓰는 최소 기능판
   꽂아 닫는 상자(위·아래 뚜껑을 꽂아 닫음, 옆면 풀칠 한 줄) 기준
   가로(앞면 폭)·세로(옆면 폭=깊이)·높이 + 풀칠 날개·꽂는 날개·옆 날개 길이·재단 여유(도련) → 펼친 전체 크기 · 면마다 치수 · 그림(자르는 선=실선, 접는 선=점선)
   종이 크기를 넣으면 한 장에 몇 개(돌려 놓기 포함, 간격 없이) · 상자 안 부피 · 펼친 크기 넓이(네모 기준)
   그림 파일(SVG) 받기 · 인쇄 · 치수 글로 복사 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 종이 두께 보정·실제 칼선(톰슨)은 인쇄소 확인 필요 — 도구는 기본 치수까지 */
NDT.register('box-dieline', function(root, NDT){
  var store = NDT.store('box-dieline');
  var F = [['L', '가로(앞면 폭)', 1], ['W', '세로(옆면 폭·깊이)', 1], ['H', '높이', 1], ['g', '풀칠 날개 폭', 1], ['t', '꽂는 날개 길이', 1], ['d', '옆 날개 길이', 1], ['b', '재단 여유(도련)', 0]];
  function n(v){ var t = Number(String(v == null ? '' : v).replace(/,/g, '').replace(/mm$/i, '').trim()); return isFinite(t) ? t : NaN; }
  function r1(v){ return Math.round(v * 10) / 10; }
  function f1(v){ return String(r1(v)).replace(/\.0$/, ''); }
  function sample(){ return { name: '(예시) 김부각 선물 상자', L: '150', W: '80', H: '200', g: '15', t: '15', d: '35', b: '3', sw: '788', sh: '545', ex: 1 }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || s.L == null) return sample();
    var o = sample(); o.name = String(s.name == null ? '' : s.name).slice(0, 30); F.forEach(function(f){ o[f[0]] = String(s[f[0]] == null ? '' : s[f[0]]).slice(0, 8); }); o.sw = String(s.sw == null ? '' : s.sw).slice(0, 8); o.sh = String(s.sh == null ? '' : s.sh).slice(0, 8); o.ex = s.ex ? 1 : 0;
    return o;
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.bd-note').textContent = saveOk ? '넣은 치수는 이 브라우저에만 저장돼요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 치수는 「치수 복사」로 남겨 두세요.'; }

  function calc(){
    var v = {}, bad = [];
    F.forEach(function(f){ var x = S[f[0]] === '' && !f[2] ? 0 : n(S[f[0]]); v[f[0]] = x; if (!(x >= 0) || (f[2] && !(x > 0)) || x > 5000) bad.push(f[0]); });
    if (bad.length) return { bad: bad };
    var ext = Math.max(v.W + v.t, v.d), w = v.g + 2 * v.L + 2 * v.W, h = v.H + 2 * ext, warn = [];
    if (v.d * 2 > v.L) warn.push('옆 날개 두 개가 안에서 겹쳐요(옆 날개 길이가 가로의 절반 ' + f1(v.L / 2) + 'mm보다 김).');
    if (v.t > v.H) warn.push('꽂는 날개가 높이보다 길어요.');
    if (v.d > v.H) warn.push('옆 날개가 높이보다 길어요.');
    if (v.g > v.W) warn.push('풀칠 날개 폭이 옆면 폭(세로 ' + f1(v.W) + 'mm)보다 커서 붙일 면 밖으로 나와요.');
    if (v.d > v.W + v.t) warn.push('옆 날개가 뚜껑+꽂는 날개(' + f1(v.W + v.t) + 'mm)보다 길어 펼친 세로가 옆 날개 기준으로 커졌어요.');
    var res = { bad: [], v: v, ext: ext, w: w, h: h, pw: w + 2 * v.b, ph: h + 2 * v.b, warn: warn, vol: v.L * v.W * v.H / 1000, area: w * h / 1e6 };
    var sw = n(S.sw), sh = n(S.sh);
    if (sw > 0 && sh > 0){
      var a = Math.floor(sw / res.pw) * Math.floor(sh / res.ph), c = Math.floor(sw / res.ph) * Math.floor(sh / res.pw);
      res.sheet = { a: a, c: c, best: Math.max(a, c), rot: c > a };
    }
    return res;
  }
  function panels(r){
    var v = r.v;
    return [
      ['앞면', v.L, v.H], ['옆면 ×2', v.W, v.H], ['뒷면', v.L, v.H], ['위·아래 뚜껑 ×2', v.L, v.W], ['꽂는 날개 ×2', v.L, v.t], ['옆 날개 ×4', v.W, v.d], ['풀칠 날개', v.g, v.H]
    ];
  }
  // 전개도 그림 — 왼쪽부터 풀칠 날개 · 앞면 · 옆면 · 뒷면 · 옆면, 뚜껑·바닥은 뒷면 위아래
  function svg(r){
    var v = r.v, M = Math.max(r.w, r.h) * 0.08 + 10, b = v.b, x0 = M + b, y0 = M + b, mid0 = y0 + r.ext, mid1 = mid0 + v.H;
    var xA = x0 + v.g, xB = xA + v.L, xC = xB + v.W, xD = xC + v.L, xE = xD + v.W;
    var cut = [], fold = [], lab = [];
    function P(pts){ return pts.map(function(p){ return r1(p[0]) + ',' + r1(p[1]); }).join(' '); }
    var tp = Math.min(v.g * 0.35, v.H * 0.1), ch = Math.min(v.t * 0.5, v.L * 0.15), dc = Math.min(v.d * 0.4, v.W * 0.3);
    // 바깥 자르는 선(한 줄로)
    cut.push(P([[xA, mid0], [x0, mid0 + tp], [x0, mid1 - tp], [xA, mid1],
      [xB, mid1], [xB, mid1 + v.d - dc], [xB + dc, mid1 + v.d], [xC - dc, mid1 + v.d], [xC, mid1 + v.d - dc], [xC, mid1],
      [xC, mid1 + v.W], [xC + ch, mid1 + v.W + v.t], [xD - ch, mid1 + v.W + v.t], [xD, mid1 + v.W], [xD, mid1],
      [xD, mid1 + v.d - dc], [xD + dc, mid1 + v.d], [xE - dc, mid1 + v.d], [xE, mid1 + v.d - dc], [xE, mid1],
      [xE, mid0], [xE, mid0 - v.d + dc], [xE - dc, mid0 - v.d], [xD + dc, mid0 - v.d], [xD, mid0 - v.d + dc], [xD, mid0],
      [xD, mid0 - v.W], [xD - ch, mid0 - v.W - v.t], [xC + ch, mid0 - v.W - v.t], [xC, mid0 - v.W], [xC, mid0],
      [xC, mid0 - v.d + dc], [xC - dc, mid0 - v.d], [xB + dc, mid0 - v.d], [xB, mid0 - v.d + dc], [xB, mid0], [xA, mid0]]));
    // 앞면 위아래 가장자리도 자르는 선
    var cutL = [[xA, mid0, xB, mid0], [xA, mid1, xB, mid1]];
    // 접는 선
    fold.push([xA, mid0, xA, mid1], [xB, mid0, xB, mid1], [xC, mid0, xC, mid1], [xD, mid0, xD, mid1],
      [xC, mid0, xD, mid0], [xC, mid1, xD, mid1], [xC, mid0 - v.W, xD, mid0 - v.W], [xC, mid1 + v.W, xD, mid1 + v.W],
      [xB, mid0, xC, mid0], [xB, mid1, xC, mid1], [xD, mid0, xE, mid0], [xD, mid1, xE, mid1]);
    var fs = Math.max(6, Math.min(r.w, r.h) * 0.035);
    // <style> 없이 속성만 씀 — 페이지에 넣었을 때 다른 도구의 그림 글자에 번지지 않게
    var TA = { '': ' font-size="' + r1(fs) + '" font-weight="700" fill="#222"', 'bd-sv-s': ' font-size="' + r1(fs * 0.8) + '" font-weight="400" fill="#555"', 'bd-sv-d': ' font-size="' + r1(fs * 0.85) + '" font-weight="700" fill="#2F3A55"' };
    function T(x, y, s, cls){ lab.push('<text x="' + r1(x) + '" y="' + r1(y) + '" text-anchor="middle"' + TA[cls || ''] + '>' + s + '</text>'); }
    T((xA + xB) / 2, (mid0 + mid1) / 2, '앞면'); T((xA + xB) / 2, (mid0 + mid1) / 2 + fs * 1.3, f1(v.L) + '×' + f1(v.H), 'bd-sv-s');
    T((xB + xC) / 2, (mid0 + mid1) / 2, '옆면'); T((xB + xC) / 2, (mid0 + mid1) / 2 + fs * 1.3, f1(v.W) + '×' + f1(v.H), 'bd-sv-s');
    T((xC + xD) / 2, (mid0 + mid1) / 2, '뒷면'); T((xC + xD) / 2, (mid0 + mid1) / 2 + fs * 1.3, f1(v.L) + '×' + f1(v.H), 'bd-sv-s');
    T((xD + xE) / 2, (mid0 + mid1) / 2, '옆면');
    T((xC + xD) / 2, mid0 - v.W / 2 + fs * 0.4, '뚜껑'); T((xC + xD) / 2, mid1 + v.W / 2 + fs * 0.4, '바닥');
    if (v.t >= fs * 1.2){ T((xC + xD) / 2, mid0 - v.W - v.t / 2 + fs * 0.35, '꽂는 날개', 'bd-sv-s'); T((xC + xD) / 2, mid1 + v.W + v.t / 2 + fs * 0.35, '꽂는 날개', 'bd-sv-s'); }
    // 전체 치수
    var top = y0 - b - M * 0.45, left = x0 - b - M * 0.45, DIM = ' stroke="#555" stroke-width="' + r1(fs * 0.06) + '"';
    var dim = '<line x1="' + r1(x0) + '" y1="' + r1(top) + '" x2="' + r1(xE) + '" y2="' + r1(top) + '" ' + DIM + '/><text x="' + r1((x0 + xE) / 2) + '" y="' + r1(top - fs * 0.4) + '" text-anchor="middle"' + TA['bd-sv-d'] + '>펼친 가로 ' + f1(r.w) + 'mm</text>' +
      '<line x1="' + r1(left) + '" y1="' + r1(y0) + '" x2="' + r1(left) + '" y2="' + r1(y0 + r.h) + '" ' + DIM + '/><text x="' + r1(left - fs * 0.4) + '" y="' + r1(y0 + r.h / 2) + '" text-anchor="middle"' + TA['bd-sv-d'] + ' transform="rotate(-90 ' + r1(left - fs * 0.4) + ' ' + r1(y0 + r.h / 2) + ')">펼친 세로 ' + f1(r.h) + 'mm</text>';
    var W = r.w + 2 * b + 2 * M, H = r.h + 2 * b + 2 * M;
    var CUTW = ' stroke="#111" stroke-width="' + r1(fs * 0.12) + '"';
    return '<svg xmlns="http://www.w3.org/2000/svg" class="bd-svg" viewBox="0 0 ' + r1(W) + ' ' + r1(H) + '" role="img" aria-label="상자 전개도 그림" font-family="sans-serif">' +
      (b > 0 ? '<rect x="' + r1(x0 - b) + '" y="' + r1(y0 - b) + '" width="' + r1(r.pw) + '" height="' + r1(r.ph) + '" fill="none" stroke="#2F6FE0" stroke-width="' + r1(fs * 0.07) + '" stroke-dasharray="' + r1(fs * 0.2) + ' ' + r1(fs * 0.2) + '"/>' : '') +
      '<polygon points="' + cut[0] + '" fill="#FFFDF5"' + CUTW + '/>' + cutL.map(function(l){ return '<line x1="' + r1(l[0]) + '" y1="' + r1(l[1]) + '" x2="' + r1(l[2]) + '" y2="' + r1(l[3]) + '"' + CUTW + '/>'; }).join('') +
      fold.map(function(l){ return '<line x1="' + r1(l[0]) + '" y1="' + r1(l[1]) + '" x2="' + r1(l[2]) + '" y2="' + r1(l[3]) + '" stroke="#C8291C" stroke-width="' + r1(fs * 0.1) + '" stroke-dasharray="' + r1(fs * 0.5) + ' ' + r1(fs * 0.3) + '"/>'; }).join('') + lab.join('') + dim + '</svg>';
  }

  root.innerHTML =
    '<div class="bd-wrap">' +
      '<div class="bd-form">' +
        '<label class="bd-f bd-full"><span class="ndt-k">상자 이름</span><input class="ndt-in" data-k="name" maxlength="30" placeholder="예: 선물 상자 중"></label>' +
        F.map(function(f){ return '<label class="bd-f"><span class="ndt-k">' + f[1] + ' <i>mm</i></span><input class="ndt-in" data-k="' + f[0] + '" inputmode="decimal"></label>'; }).join('') +
        '<p class="ndt-muted bd-full bd-hint">날개 길이·재단 여유·종이 크기는 인쇄소마다 달라요. 처음 값은 예시이니 인쇄소 기준으로 바꾸세요.</p>' +
        '<label class="bd-f"><span class="ndt-k">종이 가로 <i>mm</i></span><input class="ndt-in" data-k="sw" inputmode="decimal" placeholder="비우면 계산 안 함"></label>' +
        '<label class="bd-f"><span class="ndt-k">종이 세로 <i>mm</i></span><input class="ndt-in" data-k="sh" inputmode="decimal" placeholder="비우면 계산 안 함"></label>' +
      '</div>' +
      '<div class="bd-out"><div class="bd-res" aria-live="polite"></div><div class="bd-pic"></div></div>' +
    '</div>' +
    '<table class="bd-t"><caption>면마다 치수 (mm)</caption><thead><tr><th>면</th><th>가로</th><th>세로</th></tr></thead><tbody></tbody></table>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri bd-svgdl">그림 파일(SVG) 받기</button><button type="button" class="ndt-btn bd-print">인쇄</button><button type="button" class="ndt-btn bd-copy">치수 복사</button><button type="button" class="ndt-btn ghost bd-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted">실선은 자르는 선, 빨간 점선은 접는 선, 파란 점선은 재단 여유예요. 종이 두께만큼 줄이는 보정과 실제 칼선은 인쇄소와 확인이 필요해요.</p>' +
    '<p class="ndt-muted bd-note"></p><div class="bd-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));
  function fill(){ inputs.forEach(function(i){ i.value = S[i.dataset.k] == null ? '' : S[i.dataset.k]; }); }
  function paint(){
    var r = calc();
    inputs.forEach(function(i){ i.classList.toggle('bd-bad', r.bad.indexOf(i.dataset.k) >= 0); });
    if (r.bad.length){ $('.bd-res').innerHTML = '<p class="bd-warn">빨간 칸의 숫자를 확인해 주세요(가로·세로·높이·날개는 0보다 크게).</p>'; $('.bd-pic').innerHTML = ''; root.querySelector('.bd-t tbody').innerHTML = ''; return null; }
    var sh = r.sheet ? '<p>종이 한 장에 <b>' + r.sheet.best + '개</b> <small>(' + (r.sheet.rot ? '돌려 놓을 때 · 그대로 ' + r.sheet.a + '개' : '그대로 놓을 때' + (r.sheet.c ? ' · 돌리면 ' + r.sheet.c + '개' : '')) + ' · 간격 없이 계산)</small></p>' : '';
    $('.bd-res').innerHTML =
      '<p class="bd-big">펼친 크기 <b>' + f1(r.w) + ' × ' + f1(r.h) + '</b> mm</p>' +
      (r.v.b > 0 ? '<p>재단 여유 포함 인쇄 크기 <b>' + f1(r.pw) + ' × ' + f1(r.ph) + '</b> mm</p>' : '') +
      '<p class="bd-calc">가로 = 풀칠 ' + f1(r.v.g) + ' + 가로 ' + f1(r.v.L) + '×2 + 세로 ' + f1(r.v.W) + '×2 · 세로 = 높이 ' + f1(r.v.H) + (r.v.d > r.v.W + r.v.t ? ' + 옆 날개 ' + f1(r.v.d) + '×2' : ' + (세로 ' + f1(r.v.W) + ' + 꽂는 날개 ' + f1(r.v.t) + ')×2') + '</p>' +
      '<p>상자 안 부피 약 <b>' + NDT.won(r.vol) + '</b> ㎤ (≈ ' + NDT.won(r.vol) + 'mL) · 펼친 크기 넓이(네모 기준) ' + (Math.round(r.area * 1000) / 1000) + '㎡</p>' + sh +
      r.warn.map(function(w){ return '<p class="bd-warn">확인 필요 — ' + w + '</p>'; }).join('');
    $('.bd-pic').innerHTML = svg(r);
    root.querySelector('.bd-t tbody').innerHTML = panels(r).map(function(p){ return '<tr><th>' + p[0] + '</th><td>' + f1(p[1]) + '</td><td>' + f1(p[2]) + '</td></tr>'; }).join('') + '<tr class="bd-tot"><th>펼친 전체</th><td>' + f1(r.w) + '</td><td>' + f1(r.h) + '</td></tr>';
    return r;
  }
  function title(){ return (S.name || '').trim() || '상자 전개도'; }
  function text(){
    var r = calc(); if (r.bad.length) return '';
    var v = r.v, L = ['[상자 전개도 치수] ' + title(), '상자: 가로 ' + f1(v.L) + ' × 세로 ' + f1(v.W) + ' × 높이 ' + f1(v.H) + ' mm (꽂아 닫는 상자)', '날개: 풀칠 ' + f1(v.g) + ' · 꽂는 날개 ' + f1(v.t) + ' · 옆 날개 ' + f1(v.d) + ' · 재단 여유 ' + f1(v.b) + ' mm',
      '펼친 크기: ' + f1(r.w) + ' × ' + f1(r.h) + ' mm' + (v.b > 0 ? ' (재단 여유 포함 ' + f1(r.pw) + ' × ' + f1(r.ph) + ' mm)' : '')];
    panels(r).forEach(function(p){ L.push('- ' + p[0] + ': ' + f1(p[1]) + ' × ' + f1(p[2])); });
    if (r.sheet) L.push('종이 ' + S.sw + ' × ' + S.sh + ' mm 한 장에 ' + r.sheet.best + '개(간격 없이)');
    r.warn.forEach(function(w){ L.push('※ 확인 필요: ' + w); });
    L.push('※ 종이 두께 보정·실제 칼선은 인쇄소 확인 필요');
    return L.join('\n');
  }
  inputs.forEach(function(i){ i.addEventListener('input', function(){ S[i.dataset.k] = i.value; S.ex = 0; paint(); save(); }); });
  $('.bd-svgdl').addEventListener('click', function(){ var r = calc(); if (r.bad.length){ NDT.say('빨간 칸의 숫자를 먼저 확인해 주세요'); return; } NDT.download(title().replace(/[\\\/:*?"<>|]/g, '_') + '-전개도.svg', svg(r).replace(' class="bd-svg"', ' width="' + r1(r.w + 2 * r.v.b + 2 * (Math.max(r.w, r.h) * 0.08 + 10)) + 'mm" height="' + r1(r.h + 2 * r.v.b + 2 * (Math.max(r.w, r.h) * 0.08 + 10)) + 'mm"'), 'image/svg+xml'); NDT.say('그림 파일을 받았어요'); });
  $('.bd-print').addEventListener('click', function(){ NDT.print($('.bd-print').closest('[data-app]'), title() + ' 전개도'); });
  $('.bd-copy').addEventListener('click', function(){ var t = text(); if (!t){ NDT.say('빨간 칸의 숫자를 먼저 확인해 주세요'); return; } NDT.copy(t, { btn: this, fallbackParent: $('.bd-fbw') }); });
  $('.bd-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });
  fill(); paint(); save();
});
