/* 리뷰 낱말 분류판 — 실제로 쓰는 최소 기능판
   리뷰 붙여넣기(줄마다 한 개 · 엑셀 표면 리뷰 칸·별점 칸 고르기) + 내가 고치는 낱말 사전(분류: 낱말, 낱말 / 칭찬 낱말 / 불만 낱말)
   → 분류마다 리뷰 수 · 비중 · 칭찬·불만 수 막대 · 많이 나온 칭찬·불만 낱말 · 분류 눌러 해당 리뷰 보기(낱말 표시) · 분류 안 됨
   별점 칸이 있으면 4점 이상 칭찬 · 2점 이하 불만, 3점·별점 없음은 낱말로 · 낱말 세기라 「안 짜요」도 「짜」로 잡힘(확인 필요)
   요약 복사 · CSV · 인쇄 · 내 브라우저 저장 */
NDT.register('review-sorter', function(root, NDT){
  var store = NDT.store('review-sorter');
  var MAXR = 5000, SHOW = 60;
  var SAMPLE = [['별점', '리뷰'],
    ['5', '(예시) 맛있어요! 짜지 않고 감칠맛이 좋아서 재구매 했어요'], ['2', '(예시) 생각보다 너무 달아요. 단맛을 좀 줄였으면'], ['4', '(예시) 가격 대비 양이 넉넉해서 가성비 좋아요'],
    ['1', '(예시) 배송이 너무 늦게 왔고 상자가 찌그러져 있었어요'], ['5', '(예시) 배송 빠르고 포장도 꼼꼼해요. 추천합니다'], ['3', '(예시) 맛은 무난한데 가격이 조금 비싼 편이에요'],
    ['2', '(예시) 뚜껑이 잘 안 닫혀서 소스가 샜어요. 포장 개선 부탁드려요'], ['5', '(예시) 아이들도 잘 먹어요. 맵지 않아서 좋아요'], ['4', '(예시) 튜브라 짜서 쓰기 편해요'],
    ['1', '(예시) 너무 짜요. 물을 타야 먹을 수 있었어요'], ['5', '(예시) 최고예요 또 살게요'], ['3', '(예시) 양이 적어요. 이 가격이면 좀 더 주셨으면'], ['4', '(예시) 매콤달콤 맛있어요. 택배 도착도 빨랐어요'], ['2', '(예시) 용기가 커서 냉장고에 안 들어가요']];
  var DICT = '맛: 맛, 맛있, 달아, 달콤, 달달, 단맛, 짜, 싱거, 매콤, 맵, 매워, 감칠\n가격: 가격, 비싸, 비싼, 저렴, 가성비, 값, 할인\n포장: 포장, 용기, 뚜껑, 튜브, 샜, 새요, 상자, 찌그러\n배송: 배송, 도착, 택배, 늦게, 빨랐, 빠르\n양: 양이, 양은, 양도, 적어, 넉넉, 푸짐';
  var POS = '맛있, 좋아, 좋았, 최고, 만족, 추천, 재구매, 또 살, 꼼꼼, 편해, 넉넉, 가성비 좋, 빨랐, 빠르';
  var NEG = '별로, 실망, 아쉬, 너무 달, 너무 짜, 짜요, 늦게, 비싸, 비싼, 샜, 찌그러, 안 닫, 적어요, 불편, 안 들어가, 개선';
  function sample(){ return { text: SAMPLE.map(function(r){ return r.join('\t'); }).join('\n'), ti: 1, ri: 0, sig: '별점|리뷰#2', dict: DICT, pos: POS, neg: NEG, sel: '' }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    var f = function(v, n, d){ return typeof v === 'string' ? v.slice(0, n) : d; };
    return { text: s.text, ti: +s.ti || 0, ri: Number.isInteger(+s.ri) ? +s.ri : -1, sig: String(s.sig || ''), dict: f(s.dict, 4000, DICT), pos: f(s.pos, 2000, POS), neg: f(s.neg, 2000, NEG), sel: String(s.sel || '').slice(0, 40) };
  }
  var S = load(), saveOk = true, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function words(s){ return String(s || '').split(/[,\n、·]/).map(function(w){ return w.trim().toLowerCase(); }).filter(function(w, i, a){ return w && a.indexOf(w) === i; }).slice(0, 200); }
  function dict(){
    var cats = [];
    String(S.dict || '').split('\n').forEach(function(l){ var m = /^\s*([^:：]{1,20})[:：](.*)$/.exec(l); if (!m) return; var w = words(m[2]); if (w.length) cats.push({ n: m[1].trim(), w: w }); });
    return cats.slice(0, 30);
  }
  function rating(s){ var t = String(s == null ? '' : s).replace(/[\s점★⭐]/g, ''); if (/^\d+(\.\d+)?$/.test(t)) return +t; var st = (String(s).match(/[★⭐]/g) || []).length; return st || NaN; }
  function hits(lo, list){ return list.filter(function(w){ return lo.indexOf(w) >= 0; }); }
  function readReviews(){
    var text = String(S.text || '').replace(/\r\n?/g, '\n'), table = text.indexOf('\t') >= 0, rows, head = [], cols = 1, cut = 0;
    if (!table){ rows = text.split('\n').map(function(l){ return [l.trim()]; }).filter(function(r){ return r[0]; }); }
    else {
      rows = NDT.parseTable(text); rows.forEach(function(r){ if (r.length > cols) cols = r.length; });
      var r0 = rows[0] || [], hh = r0.some(function(c){ return /^(리뷰|후기|내용|리뷰내용|후기내용|본문|의견|별점|평점|점수|작성자|날짜|상품|상품명)$/.test(String(c).replace(/\s+/g, '')); });
      for (var j = 0; j < cols; j++) head.push(hh ? (r0[j] || '') : '');
      if (hh) rows = rows.slice(1);
    }
    cut = Math.max(0, rows.length - MAXR); rows = rows.slice(0, MAXR);
    return { rows: rows, head: head, cols: cols, table: table, cut: cut };
  }
  function guess(t){
    var ti = -1, ri = -1, len = [], j;
    for (j = 0; j < t.cols; j++){ var L = 0, n = 0, c = 0; t.rows.slice(0, 50).forEach(function(r){ var v = r[j] || ''; if (v){ c++; L += v.length; if (!isNaN(rating(v)) && rating(v) <= 10) n++; } }); len.push(c ? L / c : 0); if (ri < 0 && c && n / c >= 0.8 && (/(별점|평점|점수|rating)/i.test(t.head[j] || '') || !t.head[j])) ri = j; }
    t.head.forEach(function(h, j){ if (ti < 0 && /(리뷰|후기|내용|본문|의견)/.test(h)) ti = j; });
    if (ti < 0){ var best = 0; for (j = 0; j < t.cols; j++) if (len[j] > best && j !== ri){ best = len[j]; ti = j; } }
    return { ti: Math.max(0, ti), ri: ri };
  }
  function analyze(){
    var t = readReviews(), sig = t.table ? t.head.join('|') + '#' + t.cols : 'lines';
    if (sig !== S.sig){ if (t.table){ var g = guess(t); S.ti = g.ti; S.ri = g.ri; } else { S.ti = 0; S.ri = -1; } S.sig = sig; }
    if (S.ti >= t.cols) S.ti = 0; if (S.ri >= t.cols) S.ri = -1;
    var cats = dict(), pos = words(S.pos), neg = words(S.neg), list = [], C = cats.map(function(c){ return { n: c.n, w: c.w, c: 0, p: 0, m: 0, items: [] }; }), none = { n: '분류 안 됨', c: 0, p: 0, m: 0, items: [], none: true };
    var pw = Object.create(null), nw = Object.create(null), tone = { p: 0, m: 0, x: 0 };
    t.rows.forEach(function(r){
      var tx = String(r[S.ti] == null ? '' : r[S.ti]).trim(); if (!tx) return;
      var lo = tx.toLowerCase(), ph = hits(lo, pos), nh = hits(lo, neg), rt = S.ri >= 0 ? rating(r[S.ri]) : NaN, tn;
      if (rt >= 4) tn = 'p'; else if (rt <= 2) tn = 'm'; else tn = ph.length > nh.length ? 'p' : nh.length > ph.length ? 'm' : 'x';
      if (tn === 'p') ph.forEach(function(w){ pw[w] = (pw[w] || 0) + 1; }); if (tn === 'm') nh.forEach(function(w){ nw[w] = (nw[w] || 0) + 1; });
      tone[tn]++;
      var rv = { t: tx, tone: tn, rt: rt, cats: [], hw: ph.concat(nh) }, any = false;
      C.forEach(function(c){ var h = hits(lo, c.w); if (h.length){ any = true; c.c++; c[tn === 'p' ? 'p' : tn === 'm' ? 'm' : 'x'] = (c[tn === 'p' ? 'p' : tn === 'm' ? 'm' : 'x'] || 0) + 1; c.items.push(rv); rv.cats.push(c.n); rv.hw = rv.hw.concat(h); } });
      if (!any){ none.c++; none[tn === 'p' ? 'p' : tn === 'm' ? 'm' : 'x'] = (none[tn === 'p' ? 'p' : tn === 'm' ? 'm' : 'x'] || 0) + 1; none.items.push(rv); }
      list.push(rv);
    });
    C.sort(function(a, b){ return b.c - a.c; });
    var top = function(o){ return Object.keys(o).sort(function(a, b){ return o[b] - o[a]; }).slice(0, 5).map(function(k){ return [k, o[k]]; }); };
    R = { t: t, list: list, C: C, none: none, tone: tone, pw: top(pw), nw: top(nw), cats: cats.length };
  }
  function pct(a, b){ return b ? Math.round(a / b * 100) + '%' : '0%'; }
  function mark(text, ws){
    var lo = text.toLowerCase(), rg = [];
    ws.forEach(function(w){ var i = 0; while (w && (i = lo.indexOf(w, i)) >= 0){ rg.push([i, i + w.length]); i += w.length; } });
    rg.sort(function(a, b){ return a[0] - b[0]; });
    var out = '', at = 0; rg.forEach(function(r){ if (r[0] < at) return; out += NDT.esc(text.slice(at, r[0])) + '<mark>' + NDT.esc(text.slice(r[0], r[1])) + '</mark>'; at = r[1]; });
    return out + NDT.esc(text.slice(at));
  }

  root.innerHTML =
    '<div class="rs-in ndt-noprint">' +
      '<div class="rs-rev"><div class="rs-ph"><p class="rs-help">리뷰를 <b>한 줄에 하나씩</b> 붙여 넣거나, 엑셀 표(리뷰 칸·별점 칸)를 그대로 붙여 넣으세요.</p><button type="button" class="ndt-btn sm ghost rs-clear">비우기</button></div>' +
        '<textarea class="ndt-in rs-text" rows="7" spellcheck="false" aria-label="리뷰 붙여넣기"></textarea>' +
        '<div class="rs-opts"><label><span class="ndt-k">리뷰 칸</span><select class="ndt-in rs-ti"></select></label><label><span class="ndt-k">별점 칸</span><select class="ndt-in rs-ri"></select></label></div></div>' +
      '<div class="rs-dict"><label><span class="ndt-k">분류 사전 — 한 줄에 「분류: 낱말, 낱말」</span><textarea class="ndt-in rs-d" rows="5" spellcheck="false"></textarea></label>' +
        '<div class="rs-two"><label><span class="ndt-k">칭찬 낱말</span><textarea class="ndt-in rs-pos" rows="3" spellcheck="false"></textarea></label><label><span class="ndt-k">불만 낱말</span><textarea class="ndt-in rs-neg" rows="3" spellcheck="false"></textarea></label></div>' +
        '<p class="ndt-muted rs-dh">처음 사전은 예시예요. 우리 상품에 맞게 낱말을 더하고 빼세요. 「짜」처럼 짧게 쓰면 「짜요·짜서」가 모두 잡혀요.</p></div>' +
    '</div>' +
    '<div class="rs-out"><p class="rs-lead" aria-live="polite"></p><p class="rs-warn"></p>' +
      '<div class="rs-tw"><table class="rs-t"><thead><tr><th>분류</th><th class="rs-r">리뷰</th><th class="rs-r">비중</th><th class="rs-r">칭찬</th><th class="rs-r">불만</th><th>칭찬·불만 막대</th></tr></thead><tbody></tbody></table></div>' +
      '<div class="rs-list"></div></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri rs-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn rs-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn rs-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost rs-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rs-note ndt-noprint"></p><div class="rs-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.rs-text');

  function paintNote(){ $('.rs-note').textContent = saveOk ? '붙여 넣은 리뷰와 사전은 이 브라우저에만 저장돼요. 리뷰 속 이름·전화번호는 지우고 붙여 넣으세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 리뷰가 너무 많음). 분류는 그대로 돼요.'; }
  function opts(){
    var t = R.t, h = '', r = '<option value="-1"' + (S.ri < 0 ? ' selected' : '') + '>별점 칸 없음</option>';
    for (var j = 0; j < t.cols; j++){ var lab = (j + 1) + '번 칸' + (t.head[j] ? ' · ' + NDT.esc(t.head[j].slice(0, 12)) : ''); h += '<option value="' + j + '"' + (j === S.ti ? ' selected' : '') + '>' + lab + '</option>'; r += '<option value="' + j + '"' + (j === S.ri ? ' selected' : '') + '>' + lab + '</option>'; }
    $('.rs-ti').innerHTML = t.table ? h : '<option value="0">줄마다 한 개</option>'; $('.rs-ri').innerHTML = t.table ? r : '<option value="-1">별점 칸 없음</option>';
    $('.rs-ti').disabled = $('.rs-ri').disabled = !t.table;
  }
  function paint(){
    analyze(); opts();
    var n = R.list.length, tb = root.querySelector('.rs-t tbody'), warn = [];
    if (!n){ $('.rs-lead').textContent = S.text.trim() ? '읽을 수 있는 리뷰가 없어요. 리뷰 칸을 맞게 골라 주세요.' : '리뷰를 붙여 넣으면 여기 결과가 나와요.'; tb.innerHTML = ''; $('.rs-list').innerHTML = ''; }
    else {
      $('.rs-lead').innerHTML = '<b>리뷰 ' + n + '개 · 칭찬 ' + R.tone.p + '(' + pct(R.tone.p, n) + ') · 불만 ' + R.tone.m + '(' + pct(R.tone.m, n) + ') · 섞임·모름 ' + R.tone.x + '</b>' +
        (R.pw.length ? '<br>많이 나온 칭찬 낱말: ' + R.pw.map(function(x){ return NDT.esc(x[0]) + ' ' + x[1]; }).join(' · ') : '') + (R.nw.length ? '<br>많이 나온 불만 낱말: ' + R.nw.map(function(x){ return NDT.esc(x[0]) + ' ' + x[1]; }).join(' · ') : '');
      tb.innerHTML = R.C.concat([R.none]).map(function(c){
        var p = c.p || 0, m = c.m || 0, x = c.c - p - m;
        return '<tr class="' + (S.sel === c.n ? 'rs-on' : '') + (c.none ? ' rs-none' : '') + '"><td><button type="button" class="rs-cat" data-c="' + NDT.esc(c.n) + '" aria-pressed="' + (S.sel === c.n) + '">' + NDT.esc(c.n) + '</button></td><td class="rs-r">' + c.c + '</td><td class="rs-r">' + pct(c.c, n) + '</td><td class="rs-r rs-p">' + p + '</td><td class="rs-r rs-m">' + m + '</td>' +
          '<td><span class="rs-bar" aria-hidden="true">' + (c.c ? '<i class="p" style="width:' + (p / n * 100).toFixed(1) + '%"></i><i class="m" style="width:' + (m / n * 100).toFixed(1) + '%"></i><i class="x" style="width:' + (x / n * 100).toFixed(1) + '%"></i>' : '') + '</span></td></tr>';
      }).join('');
      var sel = R.C.concat([R.none]).filter(function(c){ return c.n === S.sel; })[0];
      $('.rs-list').innerHTML = sel ? '<p class="rs-lh">「' + NDT.esc(sel.n) + '」 리뷰 ' + sel.items.length + '개' + (sel.items.length > SHOW ? ' · 앞의 ' + SHOW + '개만 보여요' : '') + '</p><ul>' + sel.items.slice(0, SHOW).map(function(rv){
        return '<li class="rs-' + rv.tone + '"><span class="rs-tag">' + { p: '칭찬', m: '불만', x: '섞임' }[rv.tone] + (isFinite(rv.rt) ? ' ' + rv.rt + '점' : '') + '</span> ' + mark(rv.t, rv.hw) + '</li>';
      }).join('') + '</ul>' : '<p class="ndt-muted rs-lh ndt-noprint">분류 이름을 누르면 그 리뷰들을 낱말 표시와 함께 보여 줘요.</p>';
    }
    if (!R.cats) warn.push('분류 사전이 비었어요 — 「맛: 맛, 짜」처럼 적어 주세요');
    if (n) warn.push('낱말 세기라 「안 짜요」도 「짜」로 잡혀요 — 많이 나온 분류는 리뷰를 직접 읽어 확인해 주세요');
    if (R.t.cut) warn.push('앞의 ' + NDT.won(MAXR) + '개만 읽었어요');
    $('.rs-warn').textContent = warn.join(' · '); $('.rs-warn').hidden = !warn.length;
    $('.rs-copy').disabled = $('.rs-csv').disabled = $('.rs-print').disabled = !n;
  }
  function summary(){
    var n = R.list.length, L = ['[리뷰 낱말 분류] 리뷰 ' + n + '개 · 칭찬 ' + R.tone.p + ' · 불만 ' + R.tone.m + ' · 섞임·모름 ' + R.tone.x];
    R.C.concat([R.none]).forEach(function(c){ if (c.c) L.push('· ' + c.n + ' ' + c.c + '개(' + pct(c.c, n) + ') — 칭찬 ' + (c.p || 0) + ' · 불만 ' + (c.m || 0)); });
    if (R.pw.length) L.push('많이 나온 칭찬 낱말: ' + R.pw.map(function(x){ return x[0] + ' ' + x[1]; }).join(', '));
    if (R.nw.length) L.push('많이 나온 불만 낱말: ' + R.nw.map(function(x){ return x[0] + ' ' + x[1]; }).join(', '));
    L.push('※ 낱말 세기 결과예요. 부정 표현(「안 짜요」)은 직접 확인이 필요해요.');
    return L.join('\n');
  }

  function sched(){ clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 300 : 60); }
  ta.addEventListener('input', function(){ S.text = ta.value; sched(); });
  $('.rs-d').addEventListener('input', function(){ S.dict = this.value.slice(0, 4000); sched(); });
  $('.rs-pos').addEventListener('input', function(){ S.pos = this.value.slice(0, 2000); sched(); });
  $('.rs-neg').addEventListener('input', function(){ S.neg = this.value.slice(0, 2000); sched(); });
  $('.rs-ti').addEventListener('change', function(){ S.ti = +this.value; paint(); save(); });
  $('.rs-ri').addEventListener('change', function(){ S.ri = +this.value; paint(); save(); });
  root.querySelector('.rs-t').addEventListener('click', function(e){ var b = e.target.closest('.rs-cat'); if (!b) return; S.sel = S.sel === b.dataset.c ? '' : b.dataset.c; paint(); save(); });
  $('.rs-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.rs-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.rs-fbw') }); });
  $('.rs-csv').addEventListener('click', function(){
    var rows = [['리뷰', '별점', '분류', '느낌', '잡힌 낱말']];
    R.list.forEach(function(rv){ rows.push([rv.t, isFinite(rv.rt) ? rv.rt : '', rv.cats.join(', ') || '분류 안 됨', { p: '칭찬', m: '불만', x: '섞임·모름' }[rv.tone], rv.hw.filter(function(w, i, a){ return a.indexOf(w) === i; }).join(', ')]); });
    NDT.csv('리뷰분류_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0, 2, 4] });
  });
  $('.rs-print').addEventListener('click', function(){ NDT.print(root, '리뷰 낱말 분류 · ' + NDT.dayKey(NDT.now())); });
  $('.rs-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; fill(); paint(); paintNote(); }); });
  function fill(){ ta.value = S.text; $('.rs-d').value = S.dict; $('.rs-pos').value = S.pos; $('.rs-neg').value = S.neg; }
  store.onChange(function(){ S = load(); fill(); paint(); });

  fill(); paint(); paintNote();
});
