/* 표시사항 표 조판기 — 실제로 쓰는 최소 기능판
   항목·내용 붙여 넣기(엑셀 두 칸 복사 = 탭, 또는 「항목: 내용」 줄마다) → 칸 폭(mm)·글자 크기(pt)·줄 간격·칸 여백에 맞춰
   줄바꿈과 칸 높이를 계산한 표 그림 · 표 전체 높이 · 높이 한도를 넘으면 들어가는 글자 크기 찾기(최소 글자 크기 아래로는 안 내림)
   최소 글자 크기·높이 한도는 사용자가 넣는 칸(기준값을 도구가 정하지 않음) · 그림 파일(SVG) 받기 · 인쇄 · 엑셀(CSV) · 내 브라우저 저장
   ⛔ 표시 의무 항목·글자 크기 법 기준의 맞고 틀림은 판정하지 않음 — 「확인 필요」까지 · 글자 폭은 이 브라우저 글꼴로 잰 값 */
NDT.register('label-table', function(root, NDT){
  var store = NDT.store('label-table');
  var PT = 25.4 / 72, MAXT = 6000, MAXR = 60;
  var FONT = '"Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  var ctx = document.createElement('canvas').getContext('2d');
  var NUM = [['tw', '표 전체 폭', 'mm', 1], ['kw', '항목 칸 폭', 'mm', 1], ['fs', '글자 크기', 'pt', 1], ['min', '최소 글자 크기', 'pt', 0], ['lh', '줄 간격', '배', 1], ['pad', '칸 안 여백', 'mm', 0], ['maxH', '표 높이 한도', 'mm', 0]];
  function n(v){ var t = Number(String(v == null ? '' : v).replace(/,/g, '').replace(/(mm|pt)$/i, '').trim()); return isFinite(t) ? t : NaN; }
  function r1(v){ return Math.round(v * 10) / 10; }
  function f1(v){ return String(r1(v)).replace(/\.0$/, ''); }
  function sample(){
    return { tw: '90', kw: '20', fs: '7', min: '6', lh: '1.25', pad: '1', maxH: '45', brk: 'word', kb: 1, ex: 1,
      src: ['제품명\t(예시) 바삭 김부각 오리지널', '식품유형\t(예시) 과자', '내용량\t(예시) 50 g', '원재료명\t(예시) 김(국산), 찹쌀가루(국산), 해바라기유, 참깨, 정제소금, 백설탕, 혼합 간장 소스[간장, 물엿, 마늘]',
        '보관방법\t(예시) 직사광선을 피하고 서늘하고 건조한 곳에 보관하세요. 개봉 후에는 밀봉하여 빨리 드세요.', '소비기한\t(예시) 앞면 별도 표시일까지', '제조원\t(예시) 가상식품(주) ○○도 ○○시 ○○로 00', '반품·교환\t(예시) 구입처 또는 본사 고객 상담실 000-0000-0000'].join('\n') };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || typeof s.src !== 'string') return sample();
    var o = sample(); NUM.forEach(function(f){ o[f[0]] = String(s[f[0]] == null ? '' : s[f[0]]).slice(0, 8); });
    o.src = s.src.slice(0, MAXT); o.brk = s.brk === 'char' ? 'char' : 'word'; o.kb = s.kb ? 1 : 0; o.ex = s.ex ? 1 : 0;
    return o;
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.lt-note').textContent = saveOk ? '넣은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  // 붙여 넣은 글 → [[항목, 내용]]
  function rows(){
    var t = S.src.replace(/\r\n?/g, '\n'), out;
    if (t.indexOf('\t') >= 0) out = NDT.parseTable(t).map(function(r){ return [r[0] || '', r.slice(1).filter(function(c){ return c !== ''; }).join(' ')]; });
    else out = t.split('\n').filter(function(l){ return l.trim(); }).map(function(l){ var m = /^\s*([^:：]{1,20})\s*[:：]\s*(.*)$/.exec(l); return m ? [m[1].trim(), m[2].trim()] : ['', l.trim()]; });
    return out.slice(0, MAXR);
  }
  function cfg(fsOverride){
    var v = {}, bad = [];
    NUM.forEach(function(f){ var x = S[f[0]] === '' && !f[3] ? (f[0] === 'pad' ? 0 : null) : n(S[f[0]]); v[f[0]] = x; if (x !== null && !(x >= 0)) bad.push(f[0]); if (f[3] && !(x > 0)) bad.push(f[0]); });
    if (v.lh !== null && (v.lh < 0.8 || v.lh > 4)) bad.push('lh');
    if (v.kw >= v.tw) bad.push('kw');
    if (v.tw - v.kw - 2 * v.pad <= 0 || v.kw - 2 * v.pad <= 0) bad.push('pad');
    v.bad = bad; if (fsOverride) v.fs = fsOverride;
    v.fm = v.fs * PT; v.lineH = v.fm * v.lh;
    return v;
  }
  function width(t, c, bold){ ctx.font = (bold ? '700 ' : '400 ') + '100px ' + FONT; return ctx.measureText(t).width / 100 * c.fm; }
  function wrap(t, c, iw, bold){
    var out = [];
    String(t).split('\n').forEach(function(para){
      var tokens = S.brk === 'char' ? para.split('') : (para.match(/[^ ]+ *| +/g) || ['']), line = '';
      tokens.forEach(function(tok){
        if (line !== '' && width((line + tok).replace(/ +$/, ''), c, bold) > iw + 0.001){ out.push(line.replace(/ +$/, '')); line = ''; tok = tok.replace(/^ +/, ''); if (!tok) return; }
        if (line === '' && width(tok.replace(/ +$/, ''), c, bold) > iw + 0.001){
          // 칸보다 긴 낱말(줄 처음이든 중간이든) → 글자 단위로 끊음
          var part = '';
          tok.split('').forEach(function(ch){ if (part && width((part + ch).replace(/ +$/, ''), c, bold) > iw + 0.001){ out.push(part.replace(/ +$/, '')); part = ch.replace(/^ +/, ''); } else part += ch; });
          line = part;
        } else line += tok;
      });
      out.push(line.replace(/ +$/, ''));
    });
    return out;
  }
  function layout(c){
    var R = rows(), y = 0;
    var L = R.map(function(r){
      var kl = wrap(r[0], c, c.kw - 2 * c.pad, !!S.kb), vl = wrap(r[1], c, c.tw - c.kw - 2 * c.pad, false), nL = Math.max(kl.length, vl.length, 1), h = nL * c.lineH + 2 * c.pad;
      var o = { k: r[0], v: r[1], kl: kl, vl: vl, n: nL, h: h, y: y }; y += h; return o;
    });
    return { rows: L, total: y };
  }
  // 높이 한도 안에 드는 가장 큰 글자 크기(0.5pt 단위, 최소 글자 크기 아래로는 안 내림)
  function fitSize(c){
    if (!(c.maxH > 0)) return null;
    var floor = c.min > 0 ? c.min : 1;
    for (var f = Math.floor(c.fs * 2) / 2; f >= floor - 1e-9; f -= 0.5){ var cc = cfg(f); if (layout(cc).total <= c.maxH + 1e-6) return f; }
    return 0;
  }

  // 그림 — <style> 없이 속성만 씀(페이지에 넣었을 때 다른 도구의 그림 글자에 번지지 않게)
  function svg(c, lay){
    var W = c.tw, H = Math.max(lay.total, 1), sw = 0.2, base = (c.lineH - c.fm) / 2 + c.fm * 0.86, g = [];
    function q(v){ return Math.round(v * 100) / 100; }
    var LN = ' stroke="#111" stroke-width="' + sw + '"', TX = ' font-size="' + (Math.round(c.fm * 1000) / 1000) + '" fill="#111" xml:space="preserve"';
    lay.rows.forEach(function(r){
      g.push('<rect x="0" y="' + q(r.y) + '" width="' + c.kw + '" height="' + q(r.h) + '" fill="#F2F3F5"/>');
      g.push('<line x1="0" y1="' + q(r.y) + '" x2="' + W + '" y2="' + q(r.y) + '"' + LN + '/>');
      r.kl.forEach(function(l, i){ g.push('<text x="' + c.pad + '" y="' + q(r.y + c.pad + i * c.lineH + base) + '"' + TX + (S.kb ? ' font-weight="700"' : '') + '>' + NDT.esc(l) + '</text>'); });
      r.vl.forEach(function(l, i){ g.push('<text x="' + (c.kw + c.pad) + '" y="' + q(r.y + c.pad + i * c.lineH + base) + '"' + TX + '>' + NDT.esc(l) + '</text>'); });
    });
    var limit = c.maxH > 0 ? '<line x1="-2" y1="' + c.maxH + '" x2="' + (W + 2) + '" y2="' + c.maxH + '" stroke="#C8291C" stroke-width="0.3" stroke-dasharray="1.2 0.8"/>' : '';
    var vbH = Math.max(H, c.maxH > 0 ? c.maxH : 0) + 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" class="lt-svg" width="' + (W + 4) + 'mm" height="' + r1(vbH + 1) + 'mm" viewBox="-2 -1 ' + (W + 4) + ' ' + r1(vbH + 1) + '" role="img" aria-label="표시사항 표 그림" font-family="' + NDT.esc(FONT) + '">' +
      g.join('') + '<line x1="' + c.kw + '" y1="0" x2="' + c.kw + '" y2="' + q(H) + '"' + LN + '/><rect x="0" y="0" width="' + W + '" height="' + q(H) + '" fill="none" stroke="#111" stroke-width="' + (sw * 1.5) + '"/>' + limit + '</svg>';
  }

  root.innerHTML =
    '<div class="lt-wrap">' +
      '<div class="lt-in">' +
        '<label class="lt-f"><span class="ndt-k">항목과 내용 <small class="ndt-muted">— 엑셀에서 두 칸(항목·내용)을 복사해 붙여 넣거나, 줄마다 「항목: 내용」</small></span><textarea class="ndt-in lt-src" data-k="src" rows="9" maxlength="' + MAXT + '" spellcheck="false"></textarea></label>' +
        '<div class="lt-grid">' + NUM.map(function(f){ return '<label class="lt-f"><span class="ndt-k">' + f[1] + ' <i>' + f[2] + '</i></span><input class="ndt-in" data-k="' + f[0] + '" inputmode="decimal"' + (f[3] ? '' : ' placeholder="비우면 검사 안 함"') + '></label>'; }).join('') + '</div>' +
        '<div class="ndt-row lt-opt"><label class="lt-ck"><input type="checkbox" data-k="kb"> 항목 굵게</label><label class="lt-ck"><input type="checkbox" data-k="brk"> 낱말 중간에서도 끊기</label></div>' +
        '<p class="ndt-muted lt-hint">최소 글자 크기·표 높이 한도는 회사·법령 기준을 직접 확인해 넣는 칸이에요. 처음 들어 있는 숫자는 예시일 뿐 기준이 아니에요. 도구는 기준이 맞는지 판단하지 않아요.</p>' +
      '</div>' +
      '<div class="lt-out"><div class="lt-res" aria-live="polite"></div><div class="lt-pic"></div></div>' +
    '</div>' +
    '<details class="lt-det"><summary>줄마다 계산 보기</summary><table class="lt-t"><thead><tr><th>항목</th><th>줄 수</th><th>칸 높이(mm)</th></tr></thead><tbody></tbody></table></details>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri lt-svgdl">그림 파일(SVG) 받기</button><button type="button" class="ndt-btn lt-print">표 인쇄</button><button type="button" class="ndt-btn lt-csv">엑셀(CSV)</button><button type="button" class="ndt-btn ghost lt-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted">글자 폭은 이 브라우저 글꼴로 잰 값이라 실제 인쇄 글꼴과 조금 다를 수 있어요. 최종은 디자인 파일·교정쇄로 확인하세요.</p>' +
    '<p class="ndt-muted lt-note"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));
  function fill(){ inputs.forEach(function(i){ var k = i.dataset.k; if (i.type === 'checkbox') i.checked = k === 'brk' ? S.brk === 'char' : !!S[k]; else i.value = S[k] == null ? '' : S[k]; }); }
  var last = null;
  function paint(){
    var c = cfg();
    inputs.forEach(function(i){ i.classList.toggle('lt-bad', c.bad.indexOf(i.dataset.k) >= 0); });
    last = null;
    if (c.bad.length){ $('.lt-res').innerHTML = '<p class="lt-warn">빨간 칸의 숫자를 확인해 주세요(항목 칸 폭은 표 전체 폭보다 작게, 여백은 칸 폭 안에, 줄 간격은 0.8~4배).</p>'; $('.lt-pic').innerHTML = ''; $('.lt-t tbody').innerHTML = ''; return; }
    var lay = layout(c); last = { c: c, lay: lay };
    if (!lay.rows.length){ $('.lt-res').innerHTML = '<p class="ndt-muted">항목과 내용을 붙여 넣어 보세요.</p>'; $('.lt-pic').innerHTML = ''; $('.lt-t tbody').innerHTML = ''; return; }
    var msg = [], lines = lay.rows.reduce(function(a, r){ return a + r.n; }, 0);
    msg.push('<p class="lt-big">표 높이 <b>' + f1(lay.total) + '</b> mm <small>· 폭 ' + f1(c.tw) + 'mm · ' + lay.rows.length + '줄 항목 · 글 ' + lines + '줄</small></p>');
    msg.push('<p class="lt-calc">한 줄 높이 = ' + f1(c.fs) + 'pt × 0.3528 × ' + c.lh + '배 = ' + (Math.round(c.lineH * 100) / 100) + 'mm · 칸 높이 = 줄 수 × 한 줄 높이 + 여백 ' + f1(c.pad) + 'mm × 2</p>');
    if (c.min > 0 && c.fs < c.min) msg.push('<p class="lt-warn">확인 필요 — 글자 크기 ' + f1(c.fs) + 'pt가 최소 글자 크기 ' + f1(c.min) + 'pt보다 작아요.</p>');
    if (c.maxH > 0){
      if (lay.total <= c.maxH + 1e-6) msg.push('<p class="lt-ok">높이 한도 ' + f1(c.maxH) + 'mm 안에 들어가요 · 여유 ' + f1(c.maxH - lay.total) + 'mm</p>');
      else {
        var fz = fitSize(c);
        msg.push('<p class="lt-warn">높이 한도 ' + f1(c.maxH) + 'mm를 ' + f1(lay.total - c.maxH) + 'mm 넘어요.</p>');
        if (fz) msg.push('<p class="lt-sug"><span>글자 크기를 <b>' + f1(fz) + 'pt</b>로 줄이면 들어가요.</span><button type="button" class="ndt-btn sm lt-apply" data-f="' + fz + '">' + f1(fz) + 'pt로 바꾸기</button></p>');
        else if (c.min > 0 && c.fs < c.min) msg.push('<p class="lt-warn">글자 크기가 이미 최소 글자 크기보다 작아요 — 표 폭을 넓히거나 글을 줄여야 해요(확인 필요).</p>');
        else msg.push('<p class="lt-warn">' + (c.min > 0 ? '최소 글자 크기 ' + f1(c.min) + 'pt' : '1pt') + '까지 줄여도 안 들어가요 — 표 폭을 넓히거나 글을 줄여야 해요(확인 필요).</p>');
      }
    }
    if (lay.rows.some(function(r){ return !r.k; })) msg.push('<p class="lt-warn">항목 이름이 빈 줄이 있어요. 「항목: 내용」 또는 엑셀 두 칸으로 넣어 주세요.</p>');
    $('.lt-res').innerHTML = msg.join('');
    $('.lt-pic').innerHTML = svg(c, lay);
    $('.lt-t tbody').innerHTML = lay.rows.map(function(r){ return '<tr><th>' + NDT.esc(r.k || '(빈 항목)') + '</th><td>' + r.n + '</td><td>' + (Math.round(r.h * 100) / 100) + '</td></tr>'; }).join('') + '<tr class="lt-tot"><th>합계</th><td>' + lines + '</td><td>' + (Math.round(lay.total * 100) / 100) + '</td></tr>';
  }
  inputs.forEach(function(i){
    i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', function(){
      var k = i.dataset.k;
      if (k === 'brk') S.brk = i.checked ? 'char' : 'word'; else if (k === 'kb') S.kb = i.checked ? 1 : 0; else S[k] = i.value;
      S.ex = 0; paint(); save();
    });
  });
  root.addEventListener('click', function(e){ var a = e.target.closest('.lt-apply'); if (!a) return; S.fs = a.dataset.f; S.ex = 0; fill(); paint(); save(); NDT.say('글자 크기를 ' + a.dataset.f + 'pt로 바꿨어요'); });
  $('.lt-svgdl').addEventListener('click', function(){
    if (!last || !last.lay.rows.length){ NDT.say('표를 먼저 만들어 주세요'); return; }
    var s = svg(last.c, last.lay);
    NDT.download('표시사항-표.svg', s, 'image/svg+xml'); NDT.say('그림 파일을 받았어요');
  });
  $('.lt-print').addEventListener('click', function(){ if (!last || !last.lay.rows.length) return; NDT.print($('.lt-pic'), '표시사항 표', { heading: false }); });
  $('.lt-csv').addEventListener('click', function(){
    if (!last || !last.lay.rows.length){ NDT.say('표를 먼저 만들어 주세요'); return; }
    var R = [['항목', '내용', '줄 수', '칸 높이(mm)']].concat(last.lay.rows.map(function(r){ return [r.k, r.v, r.n, Math.round(r.h * 100) / 100]; }));
    R.push(['합계', '', '', Math.round(last.lay.total * 100) / 100]);
    NDT.csv('표시사항-표.csv', R, { text: [0, 1] });
  });
  $('.lt-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ paint(); });
  fill(); paint(); save();
});
