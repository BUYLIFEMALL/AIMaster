/* 새로 생긴 상품 찾기 — 실제로 쓰는 최소 기능판
   지난번 목록 · 이번 목록(엑셀 표 붙여넣기) → 상품 이름(띄어쓰기·대소문자 무시)으로 짝 맞추기
   → 새로 생김 · 없어짐 · 가격 바뀜(오름·내림, 차이·변동률) · 그대로 개수 · 골라 보기
   「이번 목록을 지난번으로 옮기기」(다음 비교 준비) · 요약 복사 · CSV · 인쇄 · 내 브라우저 저장 */
NDT.register('new-item-finder', function(root, NDT){
  var store = NDT.store('new-item-finder');
  var MAXR = 5000, SHOW = 300;
  var OLD = [['상품', '판매가'], ['(예시) 매운 양념 소스 2kg', '12,000'], ['(예시) 데리야끼 소스 2kg', '11,000'], ['(예시) 바질 페스토 190g', '6,900'], ['(예시) 스리라차 소스 435ml', '5,900'],
    ['(예시) 굴소스 510g', '4,800'], ['(예시) 쯔유 1L', '7,200'], ['(예시) 마요네즈 3.2kg', '9,900'], ['(예시) 허니머스타드 1kg', '6,500']];
  var NEW = [['상품', '판매가'], ['(예시) 매운 양념 소스 2kg', '12,000'], ['(예시) 데리야끼 소스 2kg', '11,000'], ['(예시) 바질 페스토 190g', '7,500'], ['(예시) 스리라차 소스 435ml', '5,900'],
    ['(예시) 굴소스 510g', '4,500'], ['(예시) 마요네즈 3.2kg', '9,900'], ['(예시) 허니머스타드 1kg', '6,500'], ['(예시) 마라 소스 500g', '8,900'], ['(예시) 트러플 마요 300g', '9,800']];
  function tx(a){ return a.map(function(r){ return r.join('\t'); }).join('\n'); }
  function side(text){ return { text: text, ni: 0, pi: 1, sig: '' }; }
  function sample(){ var a = side(tx(OLD)), b = side(tx(NEW)); a.sig = b.sig = '상품|판매가#2'; return { a: a, b: b, view: 'chg' }; }
  function load(){
    var s = store.get(null);
    if (!s || !s.a || !s.b || typeof s.a.text !== 'string' || typeof s.b.text !== 'string') return sample();
    function one(x){ return { text: x.text, ni: +x.ni || 0, pi: Number.isInteger(+x.pi) ? +x.pi : 1, sig: String(x.sig || '') }; }
    return { a: one(s.a), b: one(s.b), view: /^(chg|new|gone|price|same)$/.test(s.view) ? s.view : 'chg' };
  }
  var S = load(), saveOk = true, R = null, TA = {}, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function key(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }
  function table(text){
    var all = NDT.parseTable(text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && (r0.some(function(c, j){ return c !== '' && isNaN(money(c)) && !isNaN(money(r1[j])); }) || r0.some(function(c){ return /^(상품|상품명|제품|제품명|품목|품명|이름|가격|판매가|정가|금액)$/.test(key(c)); }));
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var num = [], j;
    for (j = 0; j < t.cols; j++){ var n = 0, c = 0; t.rows.slice(0, 50).forEach(function(r){ if (r[j]){ c++; if (!isNaN(money(r[j]))) n++; } }); num.push(c && n / c >= 0.8); }
    var ni = -1, pi = -1;
    t.head.forEach(function(h, j){ var k = key(h);
      if (ni < 0 && /(상품|제품|품목|품명|이름|메뉴)/.test(k) && !num[j]) ni = j;
      if (pi < 0 && /(가격|판매가|정가|금액|단가|할인가)/.test(k) && num[j]) pi = j; });
    if (ni < 0) for (j = 0; j < t.cols; j++) if (!num[j]){ ni = j; break; }
    if (pi < 0) for (j = 0; j < t.cols; j++) if (num[j]){ pi = j; break; }
    return { ni: Math.max(0, ni), pi: pi };
  }
  function read(sd){
    var t = table(sd.text), sig = t.head.join('|') + '#' + t.cols;
    if (sig !== sd.sig){ var g = guess(t); sd.ni = g.ni; sd.pi = g.pi; sd.sig = sig; }
    if (sd.ni >= t.cols) sd.ni = 0; if (sd.pi >= t.cols) sd.pi = -1;
    var m = Object.create(null), list = [], dup = 0;
    t.rows.forEach(function(r){
      var n = String(r[sd.ni] == null ? '' : r[sd.ni]).replace(/\s+/g, ' ').trim(); if (!n) return;
      var k = key(n); if (m[k]){ dup++; return; }
      m[k] = { n: n, p: sd.pi >= 0 ? money(r[sd.pi]) : NaN }; list.push(k);
    });
    return { t: t, m: m, list: list, dup: dup };
  }
  function analyze(){
    var A = read(S.a), B = read(S.b), out = { neu: [], gone: [], price: [], same: [] }, usePrice = S.a.pi >= 0 && S.b.pi >= 0;
    B.list.forEach(function(k){
      var b = B.m[k], a = A.m[k];
      if (!a){ out.neu.push({ g: 'new', n: b.n, b: b.p }); return; }
      if (usePrice && isFinite(a.p) && isFinite(b.p) && Math.abs(a.p - b.p) > 1e-9){ out.price.push({ g: 'price', n: b.n, a: a.p, b: b.p, d: b.p - a.p, r: a.p ? (b.p - a.p) / a.p : null }); return; }
      out.same.push({ g: 'same', n: b.n, a: a.p, b: b.p });
    });
    A.list.forEach(function(k){ if (!B.m[k]) out.gone.push({ g: 'gone', n: A.m[k].n, a: A.m[k].p }); });
    out.price.sort(function(x, y){ return Math.abs(y.r || 0) - Math.abs(x.r || 0); });
    R = { A: A, B: B, o: out, usePrice: usePrice, up: out.price.filter(function(x){ return x.d > 0; }).length };
    R.down = out.price.length - R.up;
  }
  var GN = { 'new': '새로 생김', gone: '없어짐', price: '가격 바뀜', same: '그대로' };
  function pct(r){ return r == null ? '—' : (r > 0 ? '+' : r < 0 ? '−' : '') + (Math.round(Math.abs(r) * 1000) / 10).toFixed(1) + '%'; }
  function wn(n){ return isFinite(n) ? NDT.won(n) : ''; }
  function rowsOf(v){ var o = R.o; return v === 'chg' ? o.neu.concat(o.gone, o.price) : v === 'new' ? o.neu : v === 'gone' ? o.gone : v === 'price' ? o.price : o.same; }
  function headLine(){ var o = R.o; return '새로 생김 ' + o.neu.length + ' · 없어짐 ' + o.gone.length + ' · 가격 바뀜 ' + o.price.length + (o.price.length ? '(오름 ' + R.up + ' · 내림 ' + R.down + ')' : '') + ' · 그대로 ' + o.same.length; }

  function sideHtml(w, title, help){
    return '<div class="ni-side" data-s="' + w + '"><div class="ni-sh"><span class="ni-st">' + title + '</span><button type="button" class="ndt-btn sm ghost ni-clear" data-s="' + w + '">비우기</button></div>' +
      '<p class="ndt-muted ni-help">' + help + '</p>' +
      '<textarea class="ndt-in ni-text" data-s="' + w + '" wrap="off" rows="6" spellcheck="false" aria-label="' + title + ' 붙여넣기"></textarea>' +
      '<div class="ni-opts"><label><span class="ndt-k">상품 칸</span><select class="ndt-in ni-ni" data-s="' + w + '"></select></label><label><span class="ndt-k">가격 칸</span><select class="ndt-in ni-pi" data-s="' + w + '"></select></label></div>' +
      '<p class="ndt-muted ni-cnt" data-s="' + w + '"></p></div>';
  }
  root.innerHTML =
    '<div class="ni-in ndt-noprint">' +
      sideHtml('a', '① 지난번 목록', '어제·지난주에 모은 상품 표') + sideHtml('b', '② 이번 목록', '오늘 새로 모은 상품 표') +
    '</div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm ni-move">이번 목록을 지난번으로 옮기기</button><span class="ndt-muted">다음 비교 때 ②만 새로 붙여 넣으면 돼요.</span></div>' +
    '<div class="ni-out"><p class="ni-lead" aria-live="polite"></p><p class="ni-warn"></p>' +
      '<div class="ni-view ndt-noprint" role="group" aria-label="골라 보기"></div>' +
      '<div class="ni-tw"><table class="ni-t"><thead><tr><th>구분</th><th>상품</th><th class="ni-r">지난 가격</th><th class="ni-r">이번 가격</th><th class="ni-r">차이</th><th class="ni-r">변동률</th></tr></thead><tbody></tbody></table></div>' +
      '<p class="ndt-muted ni-more"></p></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ni-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ni-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn ni-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ni-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ni-note ndt-noprint"></p><div class="ni-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  ['a', 'b'].forEach(function(w){ TA[w] = root.querySelector('.ni-text[data-s="' + w + '"]'); });

  function colOpts(sel, t, cur, none){
    var h = none ? '<option value="-1"' + (cur < 0 ? ' selected' : '') + '>가격 칸 없음</option>' : '';
    for (var j = 0; j < t.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (t.head[j] ? ' · ' + NDT.esc(t.head[j].slice(0, 14)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.ni-note').textContent = saveOk ? '붙여 넣은 목록은 이 브라우저에만 저장돼요. 상품 이름의 띄어쓰기·영문 대소문자는 무시하고 짝을 맞춰요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 목록이 너무 큼). 비교는 그대로 돼요.'; }
  function paint(){
    analyze();
    ['a', 'b'].forEach(function(w){ var X = R[w.toUpperCase()];
      colOpts(root.querySelector('.ni-ni[data-s="' + w + '"]'), X.t, S[w].ni, false); colOpts(root.querySelector('.ni-pi[data-s="' + w + '"]'), X.t, S[w].pi, true);
      root.querySelector('.ni-cnt[data-s="' + w + '"]').textContent = X.list.length ? '상품 ' + X.list.length + '개' + (X.dup ? ' · 같은 이름 ' + X.dup + '줄은 첫 줄만 씀(확인 필요)' : '') : ''; });
    var ready = R.A.list.length && R.B.list.length, lead = $('.ni-lead'), tb = root.querySelector('.ni-t tbody'), warn = [];
    if (!ready){
      lead.textContent = !R.A.list.length && !R.B.list.length ? '① 지난번 목록과 ② 이번 목록을 붙여 넣으면 여기 결과가 나와요.' : !R.A.list.length ? '① 지난번 목록을 붙여 넣어 주세요.' : '② 이번 목록을 붙여 넣어 주세요.';
      tb.innerHTML = ''; $('.ni-view').innerHTML = ''; $('.ni-more').textContent = '';
    } else {
      lead.innerHTML = '<b>' + NDT.esc(headLine()) + '</b>';
      var o = R.o, V = [['chg', '바뀐 것 모두', o.neu.length + o.gone.length + o.price.length], ['new', '새로 생김', o.neu.length], ['gone', '없어짐', o.gone.length], ['price', '가격 바뀜', o.price.length], ['same', '그대로', o.same.length]];
      $('.ni-view').innerHTML = V.map(function(v){ return '<button type="button" class="ndt-btn sm' + (S.view === v[0] ? ' pri' : '') + '" data-v="' + v[0] + '" aria-pressed="' + (S.view === v[0]) + '">' + v[1] + ' ' + v[2] + '</button>'; }).join('');
      var rows = rowsOf(S.view);
      tb.innerHTML = rows.length ? rows.slice(0, SHOW).map(function(x){
        var cls = x.g === 'price' ? (x.d > 0 ? 'ni-up' : 'ni-down') : 'ni-' + x.g;
        return '<tr class="' + cls + '"><td><span class="ni-tag">' + GN[x.g] + (x.g === 'price' ? (x.d > 0 ? ' ▲' : ' ▼') : '') + '</span></td><td class="ni-n">' + NDT.esc(x.n) + '</td><td class="ni-r">' + wn(x.a) + '</td><td class="ni-r">' + wn(x.b) + '</td>' +
          '<td class="ni-r">' + (x.g === 'price' ? (x.d > 0 ? '+' : '−') + NDT.won(Math.abs(x.d)) : '') + '</td><td class="ni-r">' + (x.g === 'price' ? pct(x.r) : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="ni-none">해당하는 상품이 없어요.</td></tr>';
      $('.ni-more').textContent = rows.length > SHOW ? '화면에는 앞의 ' + SHOW + '줄만 보여요. 전부는 「엑셀(CSV)로 저장」에 들어가요.' : '';
    }
    if (ready && !R.usePrice) warn.push('가격 칸을 고르지 않아 새로 생김·없어짐만 찾았어요');
    if (R.A.t.cut || R.B.t.cut) warn.push('목록마다 앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    if (ready && R.o.neu.length > R.B.list.length * 0.7 && R.B.list.length > 4) warn.push('새로 생긴 것이 너무 많아요 — 두 목록의 상품 칸이 같은 칸인지, 이름 표기가 바뀌지 않았는지 확인해 주세요');
    $('.ni-warn').textContent = warn.join(' · '); $('.ni-warn').hidden = !warn.length;
    $('.ni-copy').disabled = !ready; $('.ni-csv').disabled = !ready; $('.ni-print').disabled = !ready; $('.ni-move').disabled = !R.B.list.length;
  }
  function summary(){
    var o = R.o, L = ['[상품 목록 비교] ' + NDT.dayKey(NDT.now()), headLine()];
    if (o.neu.length){ L.push('', '■ 새로 생김'); o.neu.forEach(function(x){ L.push('· ' + x.n + (isFinite(x.b) ? ' ' + NDT.won(x.b) + '원' : '')); }); }
    if (o.gone.length){ L.push('', '■ 없어짐'); o.gone.forEach(function(x){ L.push('· ' + x.n + (isFinite(x.a) ? ' (지난 가격 ' + NDT.won(x.a) + '원)' : '')); }); }
    if (o.price.length){ L.push('', '■ 가격 바뀜'); o.price.forEach(function(x){ L.push('· ' + x.n + ' ' + NDT.won(x.a) + ' → ' + NDT.won(x.b) + '원 (' + pct(x.r) + ')'); }); }
    return L.join('\n');
  }

  ['a', 'b'].forEach(function(w){
    TA[w].addEventListener('input', function(){ S[w].text = this.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, this.value.length > 50000 ? 250 : 0); });
    root.querySelector('.ni-ni[data-s="' + w + '"]').addEventListener('change', function(){ S[w].ni = +this.value; paint(); save(); });
    root.querySelector('.ni-pi[data-s="' + w + '"]').addEventListener('change', function(){ S[w].pi = +this.value; paint(); save(); });
    root.querySelector('.ni-clear[data-s="' + w + '"]').addEventListener('click', function(){ if (!S[w].text){ TA[w].focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S[w].text = ''; TA[w].value = ''; paint(); save(); TA[w].focus(); }); });
  });
  $('.ni-move').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 옮겨요', function(){ S.a = { text: S.b.text, ni: S.b.ni, pi: S.b.pi, sig: S.b.sig }; S.b = { text: '', ni: 0, pi: 1, sig: '' }; TA.a.value = S.a.text; TA.b.value = ''; paint(); save(); TA.b.focus(); NDT.say('이번 목록을 지난번 목록으로 옮겼어요'); }); });
  $('.ni-view').addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if (!b) return; S.view = b.dataset.v; paint(); save(); });
  $('.ni-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ni-fbw') }); });
  $('.ni-csv').addEventListener('click', function(){
    var rows = [['구분', '상품', '지난 가격', '이번 가격', '차이', '변동률(%)']], o = R.o;
    o.neu.concat(o.gone, o.price, o.same).forEach(function(x){ rows.push([GN[x.g] + (x.g === 'price' ? (x.d > 0 ? '(오름)' : '(내림)') : ''), x.n, isFinite(x.a) ? x.a : '', isFinite(x.b) ? x.b : '', x.g === 'price' ? x.d : '', x.g === 'price' && x.r != null ? (x.r * 100).toFixed(1) : '']); });
    NDT.csv('상품목록비교_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [1] });
  });
  $('.ni-print').addEventListener('click', function(){ NDT.print(root, '상품 목록 비교 · ' + NDT.dateKo(NDT.dayKey(NDT.now()), true)); });
  $('.ni-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; TA.a.value = S.a.text; TA.b.value = S.b.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); TA.a.value = S.a.text; TA.b.value = S.b.text; paint(); });

  TA.a.value = S.a.text; TA.b.value = S.b.text; paint(); paintNote();
});
