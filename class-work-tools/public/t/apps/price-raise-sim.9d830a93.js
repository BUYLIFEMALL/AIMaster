/* 단가 인상 시뮬레이터 — 실제로 쓰는 최소 기능판
   품목 · 지금 원가 · 지금 판매가 · (품목별 상승률) + 전체 원가 상승률
   마진율 지키기: 새 판매가 = 새 원가 ÷ (1 − 지금 마진율)   · 개당 이익 지키기: 새 판매가 = 새 원가 + 지금 개당 이익
   끝자리 올림(그대로·10·100·1,000원) → 인상 금액 · 인상률 · 올린 뒤 마진율 · 지금도 손해인 품목은 빨간 표시(확인 필요)
   줄 더하기·지우기(두 번 확인) · 엑셀 붙여넣기 · 인상률 큰 순 줄 세우기 · CSV · 요약 복사 · 인쇄 · 내 브라우저 저장 */
NDT.register('price-raise-sim', function(root, NDT){
  var store = NDT.store('price-raise-sim');
  var MAXI = 300, ROUND = [[1, '그대로(원 단위)'], [10, '10원 단위 올림'], [100, '100원 단위 올림'], [1000, '1,000원 단위 올림']];
  function sample(){
    var I = [['매운 양념 소스 2kg', '7,800', '12,000'], ['데리야끼 소스 2kg', '6,400', '11,000'], ['드레싱 소스 1kg', '3,900', '7,000'],
      ['냉동 만두 1.4kg', '7,350', '7,000'], ['튀김가루 5kg', '7,500', '9,000'], ['고춧가루 1kg', '11,300', '15,000', '15']];
    return { items: I.map(function(a){ return { id: NDT.uid(), n: '(예시) ' + a[0], c: a[1], p: a[2], r: a[3] || '' }; }), rate: '8', mode: 'margin', round: 100 };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    return {
      items: s.items.filter(function(x){ return x && typeof x === 'object'; }).slice(0, MAXI).map(function(x){ return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), n: String(x.n || '').slice(0, 40), c: String(x.c || '').slice(0, 20), p: String(x.p || '').slice(0, 20), r: String(x.r || '').slice(0, 6) }; }),
      rate: String(s.rate == null ? '' : s.rate).slice(0, 6), mode: s.mode === 'profit' ? 'profit' : 'margin', round: ROUND.some(function(o){ return o[0] === s.round; }) ? s.round : 100
    };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.pr-note').textContent = saveOk ? '넣은 표는 이 브라우저에만 저장돼요. 원가와 판매가는 같은 기준(둘 다 부가세 별도 또는 둘 다 포함)으로 넣어 주세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }

  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''), m = /^(\d+(?:\.\d+)?)(만)?$/.exec(t); return m ? Number(m[1]) * (m[2] ? 10000 : 1) : NaN; }
  function rateOf(s){ var t = String(s == null ? '' : s).replace(/[\s%]/g, ''); if (!t) return null; return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) / 100 : NaN; }
  function pct(x){ return x == null || !isFinite(x) ? '—' : (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function up(x, u){ return Math.ceil(x / u - 1e-9) * u; }
  function calc(x){
    var c = money(x.c), p = money(x.p), own = rateOf(x.r), g = rateOf(S.rate), r = own != null ? own : g;
    var o = { c: c, p: p, own: own != null, bad: '' };
    if (!x.n.trim() && !x.c && !x.p) { o.empty = true; return o; }
    if (!(c > 0)) o.bad = '원가'; else if (!(p > 0)) o.bad = '판매가'; else if (r == null || isNaN(r) || r <= -1) o.bad = '상승률';
    if (o.bad) return o;
    o.r = r; o.m = (p - c) / p; o.unit = p - c; o.nc = c * (1 + r);
    var raw = S.mode === 'margin' ? (o.m < 1 ? o.nc / (1 - o.m) : NaN) : o.nc + o.unit;
    o.np = up(raw, S.round); o.inc = o.np - p; o.incR = o.inc / p; o.nm = (o.np - o.nc) / o.np; o.loss = c >= p;
    return o;
  }

  root.innerHTML =
    '<div class="pr-top ndt-noprint">' +
      '<label><span class="ndt-k">원가 상승률(모든 품목)</span><span class="pr-pc"><input class="ndt-in pr-rate" inputmode="decimal" maxlength="6" placeholder="예: 8">%</span></label>' +
      '<label><span class="ndt-k">무엇을 지킬까요?</span><select class="ndt-in pr-mode"><option value="margin">마진율(%) 지키기</option><option value="profit">개당 이익 금액 지키기</option></select></label>' +
      '<label><span class="ndt-k">새 판매가 끝자리</span><select class="ndt-in pr-round">' + ROUND.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '</div>' +
    '<p class="pr-sum" aria-live="polite"></p>' +
    '<div class="pr-tw"><table class="pr-t"><thead><tr><th>품목</th><th class="pr-r">지금 원가</th><th class="pr-r">지금 판매가</th><th class="pr-r">품목별<br>상승률 %</th><th class="pr-r">지금<br>마진율</th><th class="pr-r">새 원가</th><th class="pr-r pr-key">새 판매가</th><th class="pr-r">인상 금액</th><th class="pr-r pr-key">인상률</th><th class="pr-r">올린 뒤<br>마진율</th><th class="ndt-noprint"><span class="ndt-sr">지우기</span></th></tr></thead><tbody></tbody></table></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pr-add">+ 품목 더하기</button>' +
      '<button type="button" class="ndt-btn pr-sort">인상률 큰 순으로 줄 세우기</button></div>' +
    '<details class="pr-imp ndt-noprint"><summary>엑셀에서 붙여 넣기</summary>' +
      '<p class="ndt-muted">칸 순서: 품목 · 원가 · 판매가 · (품목별 상승률 %). 첫 줄이 칸 이름이면 건너뛰어요.</p>' +
      '<textarea class="ndt-in pr-imptext" rows="4" wrap="off" spellcheck="false" aria-label="품목·원가·판매가 표 붙여넣기"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pr-impr">이 표로 바꾸기</button><button type="button" class="ndt-btn pr-impa">뒤에 더하기</button><span class="pr-impmsg" aria-live="polite"></span></div></details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri pr-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn pr-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn pr-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost pr-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted pr-note ndt-noprint"></p><div class="pr-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var tb = $('.pr-t tbody');

  function rowHtml(x){
    return '<tr data-id="' + x.id + '">' +
      '<td><input class="ndt-in pr-n" data-f="n" maxlength="40" value="' + NDT.esc(x.n) + '" aria-label="품목"></td>' +
      '<td class="pr-r"><input class="ndt-in pr-num" data-f="c" inputmode="decimal" maxlength="20" value="' + NDT.esc(x.c) + '" aria-label="지금 원가"></td>' +
      '<td class="pr-r"><input class="ndt-in pr-num" data-f="p" inputmode="decimal" maxlength="20" value="' + NDT.esc(x.p) + '" aria-label="지금 판매가"></td>' +
      '<td class="pr-r"><input class="ndt-in pr-num pr-own" data-f="r" inputmode="decimal" maxlength="6" value="' + NDT.esc(x.r) + '" placeholder="전체" aria-label="품목별 상승률"></td>' +
      '<td class="pr-r" data-o="m"></td><td class="pr-r" data-o="nc"></td><td class="pr-r pr-key" data-o="np"></td><td class="pr-r" data-o="inc"></td><td class="pr-r pr-key" data-o="incR"></td><td class="pr-r" data-o="nm"></td>' +
      '<td class="ndt-noprint"><button type="button" class="ndt-btn sm ghost pr-del" aria-label="이 품목 지우기">✕</button></td></tr>';
  }
  function build(){ tb.innerHTML = S.items.map(rowHtml).join(''); }
  function out(){
    var ok = [], bad = 0;
    S.items.forEach(function(x){
      var tr = tb.querySelector('tr[data-id="' + x.id + '"]'); if (!tr) return;
      var o = calc(x), set = function(k, v){ tr.querySelector('[data-o="' + k + '"]').textContent = v; };
      tr.classList.toggle('pr-loss', !!o.loss); tr.classList.toggle('pr-bad', !!o.bad);
      tr.querySelector('[data-f="c"]').classList.toggle('pr-err', o.bad === '원가'); tr.querySelector('[data-f="p"]').classList.toggle('pr-err', o.bad === '판매가'); tr.querySelector('[data-f="r"]').classList.toggle('pr-err', o.bad === '상승률' && o.own);
      if (o.empty || o.bad){ ['m', 'nc', 'np', 'inc', 'incR', 'nm'].forEach(function(k){ set(k, k === 'm' && o.bad ? o.bad + ' 확인' : '—'); }); if (o.bad) bad++; return; }
      set('m', pct(o.m) + (o.loss ? ' 손해' : '')); set('nc', NDT.won(Math.round(o.nc))); set('np', isFinite(o.np) ? NDT.won(o.np) : '—'); set('inc', isFinite(o.inc) ? (o.inc >= 0 ? '+' : '') + NDT.won(o.inc) : '—'); set('incR', pct(o.incR)); set('nm', pct(o.nm));
      if (isFinite(o.np)) ok.push({ x: x, o: o });
    });
    var s = $('.pr-sum');
    if (!ok.length){ s.textContent = '품목의 원가와 판매가를 넣으면 새 판매가가 나와요.'; }
    else {
      var avg = ok.reduce(function(a, y){ return a + y.o.incR; }, 0) / ok.length, mx = ok.slice().sort(function(a, b){ return b.o.incR - a.o.incR; })[0], loss = ok.filter(function(y){ return y.o.loss; }).length;
      s.innerHTML = '품목 <b>' + ok.length + '</b>개 · 평균 인상률 <b>' + pct(avg) + '</b> · 가장 많이 오르는 품목 <b>' + NDT.esc(mx.x.n || '(이름 없음)') + '</b> ' + pct(mx.o.incR) +
        (loss ? ' · <span class="pr-red">지금도 손해인 품목 ' + loss + '개(확인 필요)</span>' : '') + (bad ? ' · 숫자 확인할 줄 ' + bad + '개' : '');
    }
    $('.pr-csv').disabled = $('.pr-copy').disabled = !ok.length;
    return ok;
  }
  function paintTop(){ $('.pr-rate').value = S.rate; $('.pr-mode').value = S.mode; $('.pr-round').value = String(S.round); var g = rateOf(S.rate); $('.pr-rate').classList.toggle('pr-err', g === null ? false : isNaN(g)); }
  function summary(){
    var ok = out(), L = ['[단가 인상 계산] 원가 ' + (S.rate || '0') + '% 상승 · ' + (S.mode === 'margin' ? '마진율 지키기' : '개당 이익 지키기') + ' · ' + ROUND.filter(function(o){ return o[0] === S.round; })[0][1]];
    ok.forEach(function(y){ L.push('- ' + (y.x.n || '(이름 없음)') + ': ' + NDT.won(money(y.x.p)) + ' → ' + NDT.won(y.o.np) + '원 (+' + pct(y.o.incR) + (y.o.own ? ', 원가 ' + pct(y.o.r) + ' 상승' : '') + ')' + (y.o.loss ? ' ※ 지금도 손해 — 확인 필요' : '')); });
    return L.join('\n');
  }
  function parseImport(text){
    var rows = NDT.parseTable(text), list = [];
    rows.forEach(function(r, i){ if (i === 0 && isNaN(money(r[1])) ) return; if (!String(r[0] || '').trim()) return; list.push({ id: NDT.uid(), n: String(r[0]).trim().slice(0, 40), c: String(r[1] || '').slice(0, 20), p: String(r[2] || '').slice(0, 20), r: String(r[3] || '').replace(/%/g, '').slice(0, 6) }); });
    return list;
  }

  tb.addEventListener('input', function(e){ var i = e.target.closest('[data-f]'); if (!i) return; var id = i.closest('tr').dataset.id; S.items.forEach(function(x){ if (x.id === id) x[i.dataset.f] = i.value; }); out(); save(); });
  tb.addEventListener('click', function(e){ var b = e.target.closest('.pr-del'); if (!b) return; var id = b.closest('tr').dataset.id; NDT.confirm2(b, '지워요', function(){ S.items = S.items.filter(function(x){ return x.id !== id; }); build(); out(); save(); NDT.say('지웠어요'); }); });
  $('.pr-rate').addEventListener('input', function(){ S.rate = this.value.slice(0, 6); paintTop(); out(); save(); });
  $('.pr-mode').addEventListener('change', function(){ S.mode = this.value; out(); save(); });
  $('.pr-round').addEventListener('change', function(){ S.round = +this.value; out(); save(); });
  $('.pr-add').addEventListener('click', function(){ if (S.items.length >= MAXI) return; var x = { id: NDT.uid(), n: '', c: '', p: '', r: '' }; S.items.push(x); build(); out(); save(); var f = tb.querySelector('tr[data-id="' + x.id + '"] .pr-n'); if (f) f.focus(); });
  $('.pr-sort').addEventListener('click', function(){ var m = {}; S.items.forEach(function(x){ var o = calc(x); m[x.id] = o.incR != null && isFinite(o.incR) ? o.incR : -1e9; }); S.items.sort(function(a, b){ return m[b.id] - m[a.id]; }); build(); out(); save(); NDT.say('인상률 큰 순으로 줄을 세웠어요'); });
  function imp(replace){
    var list = parseImport($('.pr-imptext').value), msg = $('.pr-impmsg');
    if (!list.length){ msg.textContent = '읽을 줄이 없어요.'; return; }
    S.items = (replace ? [] : S.items).concat(list).slice(0, MAXI); build(); out(); save(); $('.pr-imptext').value = ''; msg.textContent = list.length + '줄을 ' + (replace ? '넣었어요' : '더했어요');
  }
  $('.pr-impr').addEventListener('click', function(){ var b = this; NDT.confirm2(b, '한 번 더 누르면 바꿔요', function(){ imp(true); }); });
  $('.pr-impa').addEventListener('click', function(){ imp(false); });
  $('.pr-csv').addEventListener('click', function(){
    var rows = [['품목', '지금 원가', '지금 판매가', '원가 상승률(%)', '지금 마진율(%)', '새 원가', '새 판매가', '인상 금액', '인상률(%)', '올린 뒤 마진율(%)', '메모']];
    S.items.forEach(function(x){ var o = calc(x); if (o.empty) return; if (o.bad){ rows.push([x.n, x.c, x.p, x.r, '', '', '', '', '', '', o.bad + ' 확인']); return; }
      rows.push([x.n, money(x.c), money(x.p), (o.r * 100).toFixed(1), (o.m * 100).toFixed(1), Math.round(o.nc), o.np, o.inc, (o.incR * 100).toFixed(1), (o.nm * 100).toFixed(1), o.loss ? '지금도 손해 — 확인 필요' : '']); });
    NDT.csv('단가인상_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0] });
  });
  $('.pr-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.pr-fbw') }); });
  $('.pr-print').addEventListener('click', function(){ NDT.print(root, '단가 인상 계산 · 원가 ' + (S.rate || '0') + '% 상승'); });
  $('.pr-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; paintTop(); build(); out(); save(); }); });
  store.onChange(function(){ S = load(); paintTop(); build(); out(); });

  paintTop(); build(); out(); save();
});
