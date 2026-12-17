/* 판촉 효과 계산기 — 실제로 쓰는 최소 기능판
   행사 전(비교 기간) 매출·일수 · 행사 기간 매출·일수 → 기준 매출 = 행사 전 하루 평균 × 행사 일수
   늘어난 매출 · 증가율 · 판촉비(줄 더하기) · 매출 기준 효과(늘어난 매출 − 판촉비)
   이익 기준 효과 = 행사 매출 × 행사 때 이익률 − 기준 매출 × 평소 이익률 − 판촉비 · 본전 매출 · 기록 남기기 · 요약 복사 · 인쇄 · 내 브라우저 저장 */
NDT.register('promo-effect', function(root, NDT){
  var store = NDT.store('promo-effect');
  var MAXL = 10, MAXH = 30;
  function sample(){
    return { name: '(예시) 11월 소스 2+1 행사', bs: '4,200,000', bd: '14', ds: '4,200,000', dd: '7', m1: '35', m2: '28',
      cost: [['광고·홍보비', '200,000'], ['사은품·포장', '150,000']].map(function(a){ return { id: NDT.uid(), n: '(예시) ' + a[0], v: a[1] }; }), hist: [] };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.cost)) return sample();
    var f = function(v, n){ return String(v == null ? '' : v).slice(0, n); };
    return { name: f(s.name, 40), bs: f(s.bs, 16), bd: f(s.bd, 4), ds: f(s.ds, 16), dd: f(s.dd, 4), m1: f(s.m1, 6), m2: f(s.m2, 6),
      cost: s.cost.filter(function(x){ return x && typeof x === 'object'; }).slice(0, MAXL).map(function(x){ return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), n: f(x.n, 30), v: f(x.v, 16) }; }),
      hist: Array.isArray(s.hist) ? s.hist.filter(function(h){ return h && typeof h === 'object'; }).slice(0, MAXH).map(function(h){ return { id: String(h.id || NDT.uid()).slice(0, 24), t: f(h.t, 300), at: f(h.at, 10) }; }) : [] };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.pe-note').textContent = saveOk ? '넣은 숫자는 이 브라우저에만 저장돼요. 날씨·명절·재고 같은 다른 이유는 이 계산에 들어 있지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }
  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''), m = /^(\d+(?:\.\d+)?)(만)?$/.exec(t); return m ? Number(m[1]) * (m[2] ? 10000 : 1) : NaN; }
  function rate(s){ var t = String(s == null ? '' : s).replace(/[\s%]/g, ''); return t === '' ? null : /^\d+(\.\d+)?$/.test(t) && +t < 100 ? +t / 100 : NaN; }
  function pct(x){ return x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + (Math.round(Math.abs(x) * 1000) / 10).toFixed(1) + '%'; }
  function sw(n){ return (n < 0 ? '−' : n > 0 ? '+' : '') + NDT.won(Math.abs(n)) + '원'; }

  function calc(){
    var bs = money(S.bs), bd = money(S.bd), ds = money(S.ds), dd = money(S.dd), m1 = rate(S.m1), m2 = rate(S.m2);
    var o = { cost: S.cost.reduce(function(a, x){ var v = money(x.v); return a + (v > 0 ? v : 0); }, 0), badCost: S.cost.filter(function(x){ return x.v !== '' && isNaN(money(x.v)); }).length };
    if (!(bs >= 0) || !(bd > 0) || !(ds >= 0) || !(dd > 0)){ o.miss = true; return o; }
    o.base = bs / bd * dd; o.inc = ds - o.base; o.incR = o.base > 0 ? o.inc / o.base : null; o.netSales = o.inc - o.cost;
    if (m2 == null) m2 = m1;
    o.m1 = m1; o.m2 = m2; o.mBad = isNaN(m1) || isNaN(m2);
    if (m1 != null && !o.mBad){
      o.profit = ds * m2 - o.base * m1 - o.cost;
      o.roi = o.cost > 0 ? o.profit / o.cost : null;
      o.even = m2 > 0 ? (o.cost + o.base * m1) / m2 : NaN; o.evenR = o.base > 0 ? o.even / o.base - 1 : null;
    }
    return o;
  }
  function F(k, label, ph, unit, mode){ return '<label class="pe-f"><span class="ndt-k">' + label + '</span><span class="pe-u"><input class="ndt-in" data-k="' + k + '" inputmode="' + (mode || 'numeric') + '" maxlength="16" placeholder="' + ph + '"><em>' + unit + '</em></span></label>'; }
  root.innerHTML =
    '<label class="pe-f pe-name"><span class="ndt-k">행사 이름</span><input class="ndt-in" data-k="name" maxlength="40" placeholder="예: 12월 1+1 행사"></label>' +
    '<fieldset class="pe-box"><legend>① 행사 전(비교 기간)</legend><div class="pe-two">' + F('bs', '매출', '예: 4,200,000', '원') + F('bd', '일수', '예: 14', '일') + '</div></fieldset>' +
    '<fieldset class="pe-box"><legend>② 행사 기간</legend><div class="pe-two">' + F('ds', '매출', '예: 4,200,000', '원') + F('dd', '일수', '예: 7', '일') + '</div></fieldset>' +
    '<fieldset class="pe-box"><legend>③ 판촉비(할인 말고 따로 쓴 돈)</legend><div class="pe-costs"></div>' +
      '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm pe-add">+ 비용 더하기</button><span class="ndt-muted pe-ctot"></span></div></fieldset>' +
    '<fieldset class="pe-box"><legend>④ 이익률(있으면 더 정확해요)</legend><div class="pe-two">' + F('m1', '평소 이익률', '예: 35', '%', 'decimal') + F('m2', '행사 때 이익률', '비우면 평소와 같게', '%', 'decimal') + '</div>' +
      '<p class="ndt-muted pe-mhelp">이익률 = 매출 중 남는 비율. 할인을 했다면 행사 때 이익률이 낮아져요.</p></fieldset>' +
    '<div class="pe-out" aria-live="polite"></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri pe-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn pe-keep">기록 남기기</button>' +
      '<button type="button" class="ndt-btn pe-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost pe-sample">예시로 되돌리기</button></div>' +
    '<div class="pe-hist ndt-noprint"></div>' +
    '<p class="ndt-muted pe-note ndt-noprint"></p><div class="pe-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function costHtml(x){ return '<div class="pe-cl" data-id="' + x.id + '"><input class="ndt-in pe-cn" maxlength="30" value="' + NDT.esc(x.n) + '" placeholder="항목" aria-label="판촉비 항목"><span class="pe-u"><input class="ndt-in pe-cv" inputmode="numeric" maxlength="16" value="' + NDT.esc(x.v) + '" placeholder="금액" aria-label="판촉비 금액"><em>원</em></span><button type="button" class="ndt-btn sm ghost pe-del" aria-label="이 비용 지우기">✕</button></div>'; }
  function build(){
    root.querySelectorAll('[data-k]').forEach(function(i){ i.value = S[i.dataset.k]; });
    $('.pe-costs').innerHTML = S.cost.map(costHtml).join('');
    $('.pe-add').disabled = S.cost.length >= MAXL;
    out(); hist();
  }
  function lines(o){
    if (o.miss) return null;
    var L = [];
    L.push(['기준 매출(행사 전 하루 평균 × ' + NDT.won(money(S.dd)) + '일)', NDT.won(o.base) + '원']);
    L.push(['늘어난 매출', sw(o.inc) + ' (' + pct(o.incR) + ')']);
    L.push(['판촉비 합계', NDT.won(o.cost) + '원']);
    L.push(['매출 기준: 늘어난 매출 − 판촉비', sw(o.netSales)]);
    if (o.profit != null){
      L.push(['이익 기준: 늘어난 이익 − 판촉비', sw(o.profit)]);
      if (o.roi != null) L.push(['판촉비 1원당 남은 이익', (Math.round(o.roi * 100) / 100).toFixed(2) + '원']);
      if (isFinite(o.even)) L.push(['본전이 되는 행사 매출', NDT.won(Math.ceil(o.even)) + '원 (기준보다 ' + pct(o.evenR) + ')']);
    }
    return L;
  }
  function headline(o){
    if (o.profit == null) return '판촉비를 빼고도 매출이 ' + (o.netSales >= 0 ? NDT.won(o.netSales) + '원 더 들어왔어요' : NDT.won(-o.netSales) + '원 모자라요') + '. 이익률을 넣으면 실제로 남았는지까지 보여요.';
    return o.profit >= 0 ? '판촉비를 빼고 이익이 ' + NDT.won(o.profit) + '원 더 남았어요.' : '매출은 ' + (o.inc >= 0 ? '늘었지만' : '줄었고') + ' 판촉비를 빼면 이익이 ' + NDT.won(-o.profit) + '원 모자라요(확인 필요).';
  }
  function out(){
    var o = calc(), L = lines(o), box = $('.pe-out'), warn = [];
    $('.pe-ctot').textContent = '합계 ' + NDT.won(o.cost) + '원';
    if (o.badCost) warn.push('금액을 못 읽은 판촉비 ' + o.badCost + '줄은 뺐어요');
    if (o.mBad) warn.push('이익률은 0~99 사이 숫자로 넣어 주세요');
    else if (rate(S.m1) == null && rate(S.m2) != null) warn.push('평소 이익률도 넣어야 이익 기준 효과가 나와요');
    if (!L){ box.innerHTML = '<p class="pe-empty">①·② 매출과 일수를 넣으면 결과가 나와요.</p>' + (warn.length ? '<p class="pe-warn">' + NDT.esc(warn.join(' · ')) + '</p>' : ''); $('.pe-copy').disabled = $('.pe-keep').disabled = $('.pe-print').disabled = true; return; }
    if (money(S.bd) !== money(S.dd)) warn.push('두 기간 일수가 달라 하루 평균으로 맞췄어요');
    box.innerHTML = '<p class="pe-lead ' + ((o.profit != null ? o.profit : o.netSales) >= 0 ? 'pe-plus' : 'pe-minus') + '">' + NDT.esc(headline(o)) + '</p>' +
      '<table class="pe-t"><tbody>' + L.map(function(l, i){ return '<tr' + (i === 3 || i === 4 ? ' class="pe-key"' : '') + '><th>' + NDT.esc(l[0]) + '</th><td>' + NDT.esc(l[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      (warn.length ? '<p class="pe-warn">' + NDT.esc(warn.join(' · ')) + '</p>' : '') +
      '<p class="ndt-muted pe-why">행사 뒤 매출이 줄어드는 효과·남은 재고는 빠져 있어요. 결과는 판단 근거로만 쓰세요.</p>';
    $('.pe-copy').disabled = $('.pe-keep').disabled = $('.pe-print').disabled = false;
  }
  function summary(){
    var o = calc(), L = lines(o); if (!L) return '';
    return ['[판촉 효과] ' + (S.name || '행사'), '행사 전 ' + NDT.won(money(S.bs)) + '원/' + S.bd + '일 · 행사 ' + NDT.won(money(S.ds)) + '원/' + S.dd + '일' + (o.m1 != null && !o.mBad ? ' · 이익률 평소 ' + S.m1 + '%·행사 ' + (S.m2 || S.m1) + '%' : ''), headline(o)].concat(L.map(function(l){ return '· ' + l[0] + ': ' + l[1]; })).join('\n');
  }
  function hist(){
    var h = $('.pe-hist');
    h.innerHTML = S.hist.length ? '<p class="ndt-k">지난 기록 ' + S.hist.length + '개</p><ul class="pe-hl">' + S.hist.map(function(x){ return '<li data-id="' + NDT.esc(x.id) + '"><span>' + NDT.esc(x.at + ' · ' + x.t) + '</span><button type="button" class="ndt-btn sm ghost pe-hdel" aria-label="이 기록 지우기">✕</button></li>'; }).join('') + '</ul><div class="ndt-row"><button type="button" class="ndt-btn sm pe-hcopy">기록 모두 복사</button></div>' : '';
  }

  root.addEventListener('input', function(e){
    var t = e.target;
    if (t.dataset.k){ S[t.dataset.k] = t.value; out(); save(); return; }
    var cl = t.closest('.pe-cl'); if (!cl) return;
    var x = S.cost.filter(function(c){ return c.id === cl.dataset.id; })[0]; if (!x) return;
    if (t.classList.contains('pe-cn')) x.n = t.value; else x.v = t.value;
    out(); save();
  });
  root.addEventListener('click', function(e){
    var d = e.target.closest('.pe-del'), hd = e.target.closest('.pe-hdel');
    if (d){ var id = d.closest('.pe-cl').dataset.id; NDT.confirm2(d, '지우기', function(){ S.cost = S.cost.filter(function(x){ return x.id !== id; }); build(); save(); }); }
    if (hd){ var hid = hd.closest('li').dataset.id; NDT.confirm2(hd, '지우기', function(){ S.hist = S.hist.filter(function(x){ return x.id !== hid; }); hist(); save(); }); }
    if (e.target.closest('.pe-hcopy')) NDT.copy(S.hist.map(function(x){ return x.at + ' · ' + x.t; }).join('\n'), { btn: e.target.closest('.pe-hcopy'), fallbackParent: $('.pe-fbw') });
  });
  $('.pe-add').addEventListener('click', function(){ if (S.cost.length >= MAXL) return; var x = { id: NDT.uid(), n: '', v: '' }; S.cost.push(x); build(); save(); var i = root.querySelector('.pe-cl[data-id="' + x.id + '"] .pe-cn'); if (i) i.focus(); });
  $('.pe-keep').addEventListener('click', function(){
    var o = calc(); if (o.miss) return;
    var t = (S.name || '행사') + ' · 늘어난 매출 ' + sw(o.inc) + '(' + pct(o.incR) + ') · 판촉비 ' + NDT.won(o.cost) + '원' + (o.profit != null ? ' · 이익 기준 ' + sw(o.profit) : ' · 매출 기준 ' + sw(o.netSales));
    S.hist.unshift({ id: NDT.uid(), t: t, at: NDT.dayKey(NDT.now()) }); S.hist = S.hist.slice(0, MAXH); hist(); save(); NDT.say('기록을 남겼어요');
  });
  $('.pe-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.pe-fbw') }); });
  $('.pe-print').addEventListener('click', function(){ NDT.print(root, '판촉 효과 · ' + (S.name || '행사')); });
  $('.pe-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ var h = S.hist; S = sample(); S.hist = h; saveOk = true; build(); save(); }); });
  store.onChange(function(){ S = load(); build(); });

  build(); save();
});
