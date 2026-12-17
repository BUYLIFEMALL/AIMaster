/* 문구 길이 맞추기 — 실제로 쓰는 최소 기능판
   칸 가로·세로·안쪽 여백 · 글자 크기 · 줄 간격 · 굵기 · 글꼴 종류(고딕·명조) · 단위(화면 px / 인쇄 mm·pt)
   문구 후보 여러 개(빈 줄로 나눔, Enter 한 번은 강제 줄바꿈) → 후보마다 줄 수 · 들어가는 줄 수 · 넘침 · 약 몇 글자 줄여야 하는지
   칸 모양 미리 보기(넘친 줄은 빨강) · 후보 비교(짧은 순) · 결과 글로 복사 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 글자 폭은 이 브라우저 글꼴로 잰 값 — 실제 디자인 글꼴과 몇 글자 차이 날 수 있음(화면에 안내) */
NDT.register('copy-fit', function(root, NDT){
  var store = NDT.store('copy-fit');
  var PT = 25.4 / 72, MAXT = 2000;
  var FONTS = [['sans', '고딕(돋움)', '"Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'], ['serif', '명조(바탕)', '"AppleMyungjo", "Batang", serif']];
  var ctx = document.createElement('canvas').getContext('2d');
  function fam(k){ return (FONTS.filter(function(f){ return f[0] === k; })[0] || FONTS[0])[2]; }
  function n(v){ var t = Number(String(v == null ? '' : v).replace(/,/g, '').trim()); return isFinite(t) ? t : NaN; }
  function sample(){
    return { unit: 'px', w: '600', h: '200', pad: '20', size: '48', lh: '1.3', bold: 1, font: 'sans', brk: 'word', ex: 1,
      text: '(예시) 겉바속촉 군만두\n에어프라이어 8분이면 끝\n\n(예시) 한 봉지에 30개, 온 가족 간식 걱정 끝! 지금 주문하면 내일 도착\n\n(예시) 고기 듬뿍 손만두' };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || typeof s.text !== 'string') return sample();
    var o = sample(); ['w', 'h', 'pad', 'size', 'lh'].forEach(function(k){ o[k] = String(s[k] == null ? '' : s[k]).slice(0, 8); });
    o.unit = s.unit === 'mm' ? 'mm' : 'px'; o.bold = s.bold ? 1 : 0; o.font = s.font === 'serif' ? 'serif' : 'sans'; o.brk = s.brk === 'char' ? 'char' : 'word'; o.text = s.text.slice(0, MAXT); o.ex = s.ex ? 1 : 0;
    return o;
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.cf-note').textContent = saveOk ? '넣은 내용은 이 브라우저에만 저장돼요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 결과는 「결과 복사」로 남겨 두세요.'; }

  // 설정 → 계산에 쓰는 숫자(단위: px 또는 mm)
  function cfg(){
    var w = n(S.w), h = n(S.h), pad = S.pad === '' ? 0 : n(S.pad), size = n(S.size), lh = n(S.lh), bad = [];
    if (!(w > 0)) bad.push('w'); if (!(h > 0)) bad.push('h'); if (!(pad >= 0) || pad * 2 >= w) bad.push('pad'); if (!(size > 0)) bad.push('size'); if (!(lh >= 0.8 && lh <= 4)) bad.push('lh');
    var su = S.unit === 'mm' ? size * PT : size;
    return { bad: bad, w: w, h: h, pad: pad, su: su, lh: lh, lineH: su * lh, iw: w - 2 * pad, ih: h - 2 * pad };
  }
  function width(t, c){ ctx.font = (S.bold ? '700 ' : '400 ') + '100px ' + fam(S.font); return ctx.measureText(t).width / 100 * c.su; }
  // 줄 나누기 — 낱말 단위(띄어쓰기에서 끊음, 너무 긴 낱말만 글자 단위) 또는 글자 단위
  function wrap(t, c){
    var out = [], long = false;
    t.split('\n').forEach(function(para){
      if (para.trim() === ''){ out.push(''); return; }
      var tokens = S.brk === 'char' ? para.split('') : (para.match(/[^ ]+ *| +/g) || []), line = '';
      tokens.forEach(function(tok){
        if (line !== '' && width((line + tok).replace(/ +$/, ''), c) > c.iw + 0.01){ out.push(line.replace(/ +$/, '')); line = ''; tok = tok.replace(/^ +/, ''); if (!tok) return; }
        if (line === '' && width(tok.replace(/ +$/, ''), c) > c.iw + 0.01){
          // 한 낱말이 칸보다 김(줄 처음이든 중간이든) → 글자 단위로 끊음
          long = true; var part = '';
          tok.split('').forEach(function(ch){ if (width((part + ch).replace(/ +$/, ''), c) > c.iw + 0.01 && part){ out.push(part.replace(/ +$/, '')); part = ch.replace(/^ +/, ''); } else part += ch; });
          line = part;
        } else line += tok;
      });
      out.push(line.replace(/ +$/, ''));
    });
    return { lines: out, long: long };
  }
  function fit(t, c){
    var maxL = Math.floor(c.ih / c.lineH + 1e-9), w = wrap(t, c), over = w.lines.length - maxL, cut = 0;
    if (over > 0 && maxL > 0){
      var chars = Array.from(t), lo = 0, hi = chars.length;   // 들어가는 가장 긴 앞부분 길이(이분 탐색)
      while (lo < hi){ var mid = Math.ceil((lo + hi) / 2); if (wrap(chars.slice(0, mid).join(''), c).lines.length <= maxL) lo = mid; else hi = mid - 1; }
      cut = chars.filter(function(ch){ return ch !== '\n'; }).length - chars.slice(0, lo).filter(function(ch){ return ch !== '\n'; }).length;
    }
    var widest = Math.max.apply(null, w.lines.map(function(l){ return width(l, c); }).concat([0]));
    return { lines: w.lines, long: w.long, maxL: maxL, over: over, cut: cut, fill: c.iw > 0 ? widest / c.iw : 0, chars: Array.from(t.replace(/\n/g, '')).length };
  }
  function cands(){ return S.text.split(/\n\s*\n/).map(function(t){ return t.replace(/^\n+|\n+$/g, ''); }).filter(function(t){ return t.trim() !== ''; }).slice(0, 12); }
  function r1(v){ return Math.round(v * 10) / 10; }

  root.innerHTML =
    '<div class="cf-set">' +
      '<div class="cf-unit" role="group" aria-label="단위"><button type="button" class="ndt-btn sm" data-u="px">화면(px)</button><button type="button" class="ndt-btn sm" data-u="mm">인쇄(mm·pt)</button></div>' +
      '<div class="cf-grid">' +
        '<label class="cf-f"><span class="ndt-k">칸 가로 <i class="cf-u1"></i></span><input class="ndt-in" data-k="w" inputmode="decimal"></label>' +
        '<label class="cf-f"><span class="ndt-k">칸 세로 <i class="cf-u1"></i></span><input class="ndt-in" data-k="h" inputmode="decimal"></label>' +
        '<label class="cf-f"><span class="ndt-k">안쪽 여백 <i class="cf-u1"></i></span><input class="ndt-in" data-k="pad" inputmode="decimal"></label>' +
        '<label class="cf-f"><span class="ndt-k">글자 크기 <i class="cf-u2"></i></span><input class="ndt-in" data-k="size" inputmode="decimal"></label>' +
        '<label class="cf-f"><span class="ndt-k">줄 간격(배)</span><input class="ndt-in" data-k="lh" inputmode="decimal"></label>' +
        '<label class="cf-f"><span class="ndt-k">글꼴</span><select class="ndt-in" data-k="font">' + FONTS.map(function(f){ return '<option value="' + f[0] + '">' + f[1] + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<div class="ndt-row cf-opt"><label class="cf-ck"><input type="checkbox" data-k="bold"> 굵게</label><label class="cf-ck"><input type="checkbox" data-k="brk"> 낱말 중간에서도 끊기</label></div>' +
    '</div>' +
    '<label class="cf-f"><span class="ndt-k">문구 후보 <small class="ndt-muted">— 후보는 빈 줄로 나누고, Enter 한 번은 줄바꿈</small></span><textarea class="ndt-in cf-text" data-k="text" rows="6" maxlength="' + MAXT + '"></textarea></label>' +
    '<p class="cf-sum" aria-live="polite"></p>' +
    '<ol class="cf-list" aria-label="후보별 결과"></ol>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri cf-copy">결과 복사</button><button type="button" class="ndt-btn ghost cf-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted">글자 폭은 이 브라우저의 글꼴로 잰 값이라, 실제 디자인 글꼴과 몇 글자 차이 날 수 있어요. 마지막은 시안에서 확인하세요.</p>' +
    '<p class="ndt-muted cf-note"></p><div class="cf-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));

  function fill(){
    inputs.forEach(function(i){ var k = i.dataset.k; if (i.type === 'checkbox') i.checked = k === 'brk' ? S.brk === 'char' : !!S[k]; else i.value = S[k]; });
    root.querySelectorAll('[data-u]').forEach(function(b){ b.classList.toggle('pri', b.dataset.u === S.unit); b.setAttribute('aria-pressed', b.dataset.u === S.unit ? 'true' : 'false'); });
    root.querySelectorAll('.cf-u1').forEach(function(e){ e.textContent = S.unit === 'mm' ? '(mm)' : '(px)'; });
    root.querySelectorAll('.cf-u2').forEach(function(e){ e.textContent = S.unit === 'mm' ? '(pt)' : '(px)'; });
  }
  function svg(r, c){
    var H = Math.max(c.h, c.pad * 2 + r.lines.length * c.lineH), base = (c.lineH - c.su) / 2 + c.su * 0.86;
    var t = r.lines.map(function(l, i){ var y = c.pad + i * c.lineH + base; return '<text x="' + c.pad + '" y="' + r1(y * 100) / 100 + '" class="' + (i >= r.maxL ? 'cf-sv-over' : '') + '">' + NDT.esc(l) + '</text>'; }).join('');
    return '<svg class="cf-svg" viewBox="0 0 ' + c.w + ' ' + H + '" role="img" aria-label="칸 미리 보기"><rect x="0" y="0" width="' + c.w + '" height="' + c.h + '" class="cf-sv-box"/><rect x="' + c.pad + '" y="' + c.pad + '" width="' + Math.max(0, c.iw) + '" height="' + Math.max(0, c.ih) + '" class="cf-sv-in"/>' +
      '<g style="font-family:' + NDT.esc(fam(S.font)) + ';font-size:' + c.su + 'px;font-weight:' + (S.bold ? 700 : 400) + '">' + t + '</g></svg>';
  }
  function verdict(r){
    if (r.maxL < 1) return '<span class="cf-chip cf-no">칸이 글자보다 낮아요</span>';
    if (r.over > 0) return '<span class="cf-chip cf-no">' + r.over + '줄 넘침 · 약 ' + r.cut + '글자 줄이기</span>';
    return '<span class="cf-chip cf-ok">들어가요 · ' + r.lines.length + '줄 / ' + r.maxL + '줄</span>';
  }
  function paint(){
    var c = cfg();
    inputs.forEach(function(i){ i.classList.toggle('cf-bad', c.bad.indexOf(i.dataset.k) >= 0); });
    var L = cands(), box = $('.cf-list');
    if (c.bad.length){ $('.cf-sum').textContent = '빨간 칸의 숫자를 확인해 주세요(여백은 칸 가로의 절반보다 작게, 줄 간격은 0.8~4배).'; box.innerHTML = ''; return; }
    var unitS = S.unit === 'mm' ? 'mm' : 'px';
    $('.cf-sum').innerHTML = '한 줄 높이 <b>' + r1(c.lineH) + unitS + '</b> · 글이 들어가는 칸 ' + r1(c.iw) + '×' + r1(c.ih) + unitS + ' → 최대 <b>' + Math.max(0, Math.floor(c.ih / c.lineH + 1e-9)) + '줄</b>' + (L.length ? ' · 후보 ' + L.length + '개' : '');
    if (!L.length){ box.innerHTML = '<li class="ndt-muted">문구를 적어 보세요.</li>'; return; }
    box.innerHTML = L.map(function(t, i){
      var r = fit(t, c);
      return '<li class="cf-it' + (r.over > 0 || r.maxL < 1 ? ' cf-it-over' : '') + '"><div class="cf-head"><b>후보 ' + (i + 1) + '</b>' + verdict(r) + '<small>' + r.chars + '자 · 가장 긴 줄 ' + Math.round(r.fill * 100) + '%</small></div>' +
        (r.long ? '<p class="cf-warn">한 낱말이 칸 폭보다 길어 낱말 중간에서 끊었어요.</p>' : '') + svg(r, c) + '</li>';
    }).join('');
  }
  function text(){
    var c = cfg(), unitS = S.unit === 'mm' ? 'mm' : 'px';
    if (c.bad.length) return '';
    var L = ['[문구 길이 맞추기] 칸 ' + S.w + '×' + S.h + unitS + ' · 여백 ' + (S.pad || 0) + unitS + ' · 글자 ' + S.size + (S.unit === 'mm' ? 'pt' : 'px') + ' · 줄 간격 ' + S.lh + '배' + (S.bold ? ' · 굵게' : '') + ' → 최대 ' + Math.floor(c.ih / c.lineH + 1e-9) + '줄'];
    cands().forEach(function(t, i){ var r = fit(t, c); L.push('', '후보 ' + (i + 1) + ' (' + r.chars + '자): ' + (r.maxL < 1 ? '칸이 글자보다 낮음' : r.over > 0 ? r.over + '줄 넘침, 약 ' + r.cut + '글자 줄이기' : '들어감 ' + r.lines.length + '줄'), r.lines.map(function(l){ return '  | ' + l; }).join('\n')); });
    L.push('', '※ 이 브라우저 글꼴로 잰 값 — 실제 글꼴에서 확인 필요');
    return L.join('\n');
  }

  inputs.forEach(function(i){
    i.addEventListener(i.type === 'checkbox' || i.tagName === 'SELECT' ? 'change' : 'input', function(){
      var k = i.dataset.k;
      if (k === 'brk') S.brk = i.checked ? 'char' : 'word'; else if (k === 'bold') S.bold = i.checked ? 1 : 0; else S[k] = i.value;
      S.ex = 0; paint(); save();
    });
  });
  root.querySelectorAll('[data-u]').forEach(function(b){ b.addEventListener('click', function(){ if (S.unit === b.dataset.u) return; S.unit = b.dataset.u; fill(); paint(); save(); NDT.say(b.textContent + ' 단위로 바꿨어요. 숫자는 그대로라 칸 크기를 다시 넣어 주세요'); }); });
  $('.cf-copy').addEventListener('click', function(){ var t = text(); if (!t){ NDT.say('빨간 칸의 숫자를 먼저 확인해 주세요'); return; } NDT.copy(t, { btn: this, fallbackParent: $('.cf-fbw') }); });
  $('.cf-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ paint(); });

  fill(); paint(); save();
});
