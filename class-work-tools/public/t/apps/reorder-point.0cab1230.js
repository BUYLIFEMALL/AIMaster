/* 발주 시점 계산기 — 실제로 쓰는 최소 기능판
   품목마다 하루 사용량 · 주문 후 도착까지 걸리는 날 · 안전 재고 · 지금 재고 → 발주점(이만큼 남으면 주문) · 지금 재고로 버티는 날 · 주문할 날
   하루 사용량은 「300/30」(30일에 300개)처럼 적어도 계산 · 안전 재고는 수량 또는 며칠 치 · 급한 순 정렬
   엑셀 붙여넣기 · 주문할 것 복사 · CSV · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기 — 주문할지·얼마나는 사람이 정함 */
NDT.register('reorder-point', function(root, NDT){
  var store = NDT.store('reorder-point');
  var MAXI = 300;
  function sample(){
    return { ss: 'qty', items: [
      { id: NDT.uid(), n: '(예시) 밀가루', u: 'kg', d: '40', l: '3', s: '100', q: '230' },
      { id: NDT.uid(), n: '(예시) 설탕', u: 'kg', d: '15', l: '5', s: '30', q: '400' },
      { id: NDT.uid(), n: '(예시) 포장 상자', u: '개', d: '120', l: '7', s: '300', q: '900' },
      { id: NDT.uid(), n: '(예시) 식용유', u: 'L', d: '8', l: '2', s: '10', q: '40' },
      { id: NDT.uid(), n: '(예시) 라벨 스티커', u: '장', d: '15000/30', l: '10', s: '1000', q: '3000' }
    ] };
  }
  function clean(it){ return { id: String(it.id || NDT.uid()), n: String(it.n || '').slice(0, 60), u: String(it.u || '').slice(0, 10), d: String(it.d || '').slice(0, 20), l: String(it.l || '').slice(0, 10), s: String(it.s || '').slice(0, 15), q: String(it.q || '').slice(0, 15) }; }
  function load(){ var s = store.get(null); if (!s || !Array.isArray(s.items)) return sample(); return { ss: s.ss === 'day' ? 'day' : 'qty', items: s.items.slice(0, MAXI).map(clean) }; }
  var S = load(), saveOk = true, undo = null;
  function save(){ saveOk = store.set(S); paintNote(); }

  function num(v){
    var t = String(v == null ? '' : v).replace(/[,\s]/g, '').replace(/(개|kg|g|L|l|장|박스|봉|일|원|ea)$/i, '');
    var m = /^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(t); if (!m) return NaN;
    var a = Number(m[1]); if (m[2] != null){ var b = Number(m[2]); return b > 0 ? a / b : NaN; } return a;
  }
  function nf(x){ if (!isFinite(x)) return '-'; return Number(x.toFixed(x >= 100 ? 0 : 1)).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }
  function calc(it){
    var d = num(it.d), l = num(it.l), s = it.s === '' ? 0 : num(it.s), q = num(it.q), r = { ok: false };
    if (!(d > 0) || isNaN(l) || l < 0 || isNaN(s) || s < 0 || isNaN(q) || q < 0){ r.err = !(d > 0) ? (it.d === '' ? '하루 사용량을 넣으세요' : '하루 사용량은 0보다 큰 숫자로') : '숫자를 확인해 주세요'; return r; }
    var safety = S.ss === 'day' ? s * d : s, rop = d * l + safety, last = q / d, wait = (q - rop) / d;
    r = { ok: true, d: d, l: l, safety: safety, rop: rop, last: last, wait: wait };
    r.st = last < l ? 'out' : q <= rop ? 'now' : wait < 7 ? 'soon' : 'fine';
    r.day = r.st === 'out' || r.st === 'now' ? NDT.dayKey() : NDT.addDays(NDT.dayKey(), Math.floor(wait));
    return r;
  }
  var ST = { out: ['지금 주문 · 도착 전에 떨어질 수 있어요', 'rp-out'], now: ['지금 주문할 때예요', 'rp-now'], soon: ['이번 주 안에 주문', 'rp-soon'], fine: ['여유 있어요', 'rp-fine'] };
  var ORDER = { out: 0, now: 1, soon: 2, fine: 3 };

  root.innerHTML =
    '<div class="rp-top ndt-noprint">' +
      '<div class="rp-ss" role="group" aria-label="안전 재고를 적는 방법"><span class="ndt-k">안전 재고를</span><button type="button" class="ndt-btn sm" data-ss="qty">수량으로</button><button type="button" class="ndt-btn sm" data-ss="day">며칠 치로</button></div>' +
      '<p class="ndt-muted rp-rule">발주점 = 하루 사용량 × 도착까지 걸리는 날 + 안전 재고. 지금 재고가 발주점 이하로 내려가면 주문할 때예요. 하루 사용량은 「300/30」(30일에 300)처럼 적어도 돼요.</p>' +
    '</div>' +
    '<div class="rp-sum" aria-live="polite"></div>' +
    '<div class="rp-list"></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn rp-add">＋ 품목 더하기</button><button type="button" class="ndt-btn ghost rp-sort">급한 순으로 줄 세우기</button><button type="button" class="ndt-btn ghost rp-undo" hidden>방금 지운 품목 되돌리기</button></div>' +
    '<details class="rp-paste ndt-noprint"><summary>엑셀에서 한 번에 붙여 넣기</summary>' +
      '<p class="ndt-muted">칸 순서: <b>품목 · 하루 사용량 · 도착까지 일수 · 안전 재고 · 지금 재고 · 단위</b>(단위는 없어도 돼요). 첫 줄에 칸 이름이 있으면 이름으로 맞춰요.</p>' +
      '<textarea class="ndt-in rp-ta" rows="4" wrap="off" spellcheck="false" aria-label="품목 표 붙여넣기"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri rp-pin">목록 뒤에 더하기</button><button type="button" class="ndt-btn rp-prep">목록을 이걸로 바꾸기</button></div><p class="rp-pmsg" aria-live="polite"></p>' +
    '</details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri rp-copy">주문할 것 복사</button>' +
      '<button type="button" class="ndt-btn rp-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn rp-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost rp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rp-note ndt-noprint"></p><div class="rp-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var list = $('.rp-list');

  function itemHtml(it){
    return '<div class="rp-it" data-id="' + NDT.esc(it.id) + '">' +
      '<div class="rp-h"><input class="ndt-in rp-n" data-f="n" maxlength="60" placeholder="품목 이름" aria-label="품목 이름" value="' + NDT.esc(it.n) + '">' +
        '<input class="ndt-in rp-u" data-f="u" maxlength="10" placeholder="단위" aria-label="단위" value="' + NDT.esc(it.u) + '">' +
        '<button type="button" class="ndt-btn sm ghost rp-del" aria-label="이 품목 지우기">✕</button></div>' +
      '<div class="rp-g">' +
        '<label><span>하루 사용량</span><input class="ndt-in rp-v" data-f="d" inputmode="decimal" maxlength="20" value="' + NDT.esc(it.d) + '"></label>' +
        '<label><span>도착까지(일)</span><input class="ndt-in rp-v" data-f="l" inputmode="decimal" maxlength="10" value="' + NDT.esc(it.l) + '"></label>' +
        '<label><span class="rp-sl">안전 재고</span><input class="ndt-in rp-v" data-f="s" inputmode="decimal" maxlength="15" value="' + NDT.esc(it.s) + '"></label>' +
        '<label><span>지금 재고</span><input class="ndt-in rp-v" data-f="q" inputmode="decimal" maxlength="15" value="' + NDT.esc(it.q) + '"></label>' +
      '</div><div class="rp-r"></div></div>';
  }
  function resHtml(it){
    var r = calc(it), u = NDT.esc(it.u);
    if (!r.ok) return '<p class="rp-err">' + NDT.esc(r.err) + '</p>';
    var st = ST[r.st];
    var when = r.st === 'out' || r.st === 'now' || r.wait < 1 ? '오늘' : NDT.dateKo(r.day) + ' 무렵(' + Math.floor(r.wait) + '일 뒤)';
    return '<div class="rp-st ' + st[1] + '"><b>' + st[0] + '</b><span>주문할 날: ' + when + '</span></div>' +
      '<dl class="rp-dl"><div><dt>발주점</dt><dd>' + nf(r.rop) + u + ' 남으면 주문</dd></div><div><dt>지금 재고로</dt><dd>' + nf(r.last) + '일 버텨요</dd></div>' +
      (S.ss === 'day' ? '<div><dt>안전 재고</dt><dd>' + nf(r.safety) + u + '</dd></div>' : '') +
      (r.st === 'out' ? '<div class="rp-wide"><dt>모자랄 수 있는 양</dt><dd>도착 전 ' + nf(r.d * r.l - num(it.q)) + u + ' 부족 — 급히 구할 곳 확인 필요</dd></div>' : '') + '</dl>';
  }
  function paintSum(){
    var c = { out: 0, now: 0, soon: 0, fine: 0 }, bad = 0;
    S.items.forEach(function(it){ var r = calc(it); if (r.ok) c[r.st]++; else bad++; });
    var h = '<span class="rp-chip rp-out">지금 주문 ' + (c.out + c.now) + '</span><span class="rp-chip rp-soon">이번 주 ' + c.soon + '</span><span class="rp-chip rp-fine">여유 ' + c.fine + '</span>' + (bad ? '<span class="rp-chip">숫자 확인 ' + bad + '</span>' : '');
    $('.rp-sum').innerHTML = '<b>오늘 ' + NDT.esc(NDT.dateKo(NDT.dayKey())) + ' 기준</b>' + h;
  }
  function paintItem(el){ var it = find(el.dataset.id); if (it) el.querySelector('.rp-r').innerHTML = resHtml(it); }
  function paint(){
    list.innerHTML = S.items.length ? S.items.map(itemHtml).join('') : '<p class="ndt-muted rp-empty">품목이 없어요. 「＋ 품목 더하기」나 엑셀 붙여넣기로 넣으세요.</p>';
    list.querySelectorAll('.rp-it').forEach(paintItem);
    root.querySelectorAll('[data-ss]').forEach(function(b){ var on = b.dataset.ss === S.ss; b.classList.toggle('pri', on); b.setAttribute('aria-pressed', String(on)); });
    root.querySelectorAll('.rp-sl').forEach(function(s){ s.textContent = S.ss === 'day' ? '안전 재고(며칠 치)' : '안전 재고(수량)'; });
    paintSum(); $('.rp-undo').hidden = !undo;
  }
  function find(id){ for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function paintNote(){ $('.rp-note').textContent = saveOk ? '넣은 숫자는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }

  list.addEventListener('input', function(e){
    var f = e.target.dataset.f, el = e.target.closest('.rp-it'); if (!f || !el) return;
    var it = find(el.dataset.id); if (!it) return; it[f] = e.target.value; paintItem(el); paintSum(); save();
  });
  list.addEventListener('click', function(e){
    var b = e.target.closest('.rp-del'); if (!b) return; var el = b.closest('.rp-it');
    NDT.confirm2(b, '지우기', function(){ var i = S.items.findIndex(function(x){ return x.id === el.dataset.id; }); if (i < 0) return; undo = { it: S.items[i], i: i }; S.items.splice(i, 1); save(); paint(); NDT.say('품목을 지웠어요. 되돌리기 단추가 있어요'); });
  });
  root.querySelector('.rp-ss').addEventListener('click', function(e){ var b = e.target.closest('[data-ss]'); if (!b) return; S.ss = b.dataset.ss; save(); paint(); });
  $('.rp-add').addEventListener('click', function(){ if (S.items.length >= MAXI) return; var it = clean({ n: '', u: '개' }); S.items.push(it); save(); paint(); var el = list.querySelector('[data-id="' + it.id + '"] .rp-n'); if (el) el.focus(); });
  $('.rp-sort').addEventListener('click', function(){
    S.items.sort(function(a, b){ var x = calc(a), y = calc(b); var ox = x.ok ? ORDER[x.st] : 4, oy = y.ok ? ORDER[y.st] : 4; return ox - oy || (x.ok && y.ok ? x.wait - y.wait : 0); });
    save(); paint(); NDT.say('급한 순으로 줄 세웠어요');
  });
  $('.rp-undo').addEventListener('click', function(){ if (!undo) return; S.items.splice(Math.min(undo.i, S.items.length), 0, undo.it); undo = null; save(); paint(); });

  function parsePaste(text){
    var rows = NDT.parseTable(text); if (!rows.length) return [];
    var map = { n: 0, d: 1, l: 2, s: 3, q: 4, u: 5 }, h = rows[0].map(function(c){ return String(c).replace(/\s/g, ''); });
    if (!h.slice(1).some(function(c){ return c !== '' && !isNaN(num(c)); }) && h.some(function(c){ return /(품목|품명|이름|재료|사용량|재고|리드|도착)/.test(c); })){
      var m = {}; h.forEach(function(c, j){
        if (m.n == null && /(품목|품명|이름|재료|상품)/.test(c)) m.n = j;
        else if (m.d == null && /(사용량|소모|하루)/.test(c)) m.d = j;
        else if (m.l == null && /(도착|리드|납기|걸리)/.test(c)) m.l = j;
        else if (m.s == null && /안전/.test(c)) m.s = j;
        else if (m.q == null && /(재고|현재|남은)/.test(c)) m.q = j;
        else if (m.u == null && /단위/.test(c)) m.u = j;
      });
      Object.keys(map).forEach(function(k){ map[k] = m[k] != null ? m[k] : k === 'n' ? 0 : -1; });
      rows = rows.slice(1);
    }
    return rows.filter(function(r){ return String(r[map.n] || '').trim(); }).map(function(r){
      function g(k){ return map[k] < 0 ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim(); }
      var u = g('u'); if (!u){ var mu = /(kg|g|L|개|장|박스|봉)$/i.exec(g('q') || g('d')); u = mu ? mu[1] : ''; }
      return clean({ n: g('n'), d: g('d'), l: g('l'), s: g('s'), q: g('q'), u: u });
    });
  }
  function doPaste(replace){
    var got = parsePaste($('.rp-ta').value), msg = $('.rp-pmsg');
    if (!got.length){ msg.textContent = '읽을 줄이 없어요. 칸 순서를 확인해 주세요.'; return; }
    S.items = (replace ? [] : S.items).concat(got).slice(0, MAXI); save(); paint();
    msg.textContent = got.length + '개 품목을 ' + (replace ? '목록으로 바꿨어요.' : '더했어요.'); $('.rp-ta').value = '';
  }
  $('.rp-pin').addEventListener('click', function(){ doPaste(false); });
  $('.rp-prep').addEventListener('click', function(){ var b = this; NDT.confirm2(b, '한 번 더 누르면 바꿔요', function(){ doPaste(true); }); });

  function orderText(){
    var L = ['[주문할 것] ' + NDT.dateKo(NDT.dayKey(), true) + ' 기준'];
    S.items.forEach(function(it){ var r = calc(it); if (r.ok && (r.st === 'out' || r.st === 'now')) L.push('- ' + it.n.replace(/^\(예시\)\s*/, '') + ': 지금 ' + nf(num(it.q)) + it.u + ' (발주점 ' + nf(r.rop) + it.u + ' · ' + nf(r.last) + '일 버팀 · 도착까지 ' + nf(r.l) + '일)' + (r.st === 'out' ? ' ⚠ 도착 전에 떨어질 수 있음' : '')); });
    var soon = S.items.filter(function(it){ var r = calc(it); return r.ok && r.st === 'soon'; });
    if (soon.length) L.push('이번 주 안: ' + soon.map(function(it){ return it.n.replace(/^\(예시\)\s*/, '') + '(' + NDT.dateKo(calc(it).day) + ')'; }).join(', '));
    if (L.length === 1) L.push('지금 주문할 품목이 없어요.');
    return L.join('\n');
  }
  $('.rp-copy').addEventListener('click', function(){ NDT.copy(orderText(), { btn: this, fallbackParent: $('.rp-fbw') }); });
  $('.rp-csv').addEventListener('click', function(){
    var rows = [['품목', '단위', '하루 사용량', '도착까지(일)', S.ss === 'day' ? '안전 재고(며칠 치)' : '안전 재고', '지금 재고', '발주점', '버티는 날', '주문할 날', '상태']];
    S.items.forEach(function(it){ var r = calc(it); rows.push([it.n, it.u, r.ok ? Number(r.d.toFixed(2)) : it.d, it.l, it.s, it.q, r.ok ? Number(r.rop.toFixed(1)) : '', r.ok ? Number(r.last.toFixed(1)) : '', r.ok ? r.day : '', r.ok ? ST[r.st][0] : '숫자 확인']); });
    NDT.csv('발주시점_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0] });
  });
  $('.rp-print').addEventListener('click', function(){ NDT.print(root, '발주 시점 · ' + NDT.dateKo(NDT.dayKey(), true)); });
  $('.rp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); undo = null; store.clear(); saveOk = true; paint(); paintNote(); }); });
  store.onChange(function(v){ if (!v) return; S = load(); paint(); });
  NDT.onNewDay(function(){ paint(); });
  paint(); paintNote();
});
