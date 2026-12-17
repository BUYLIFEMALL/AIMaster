/* 예산 집행률 판 — 실제로 쓰는 최소 기능판
   항목별 예산·쓴 돈(직접 적기 · 엑셀 표 붙여 넣기 · 쓴 내역 쌓기 → 자동 합계) → 항목별 집행률 막대·남은 돈·전체 합계
   기간(시작·끝)을 넣으면 오늘까지 지난 기간 비율과 비교해 「너무 빠름 / 알맞음 / 너무 느림」 + «이 속도면 끝날 때 ○% 쓰게 돼요»
   원 단위 쉼표 · 보고용 글 복사 · CSV 저장 · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('budget-burn', function(root, NDT){
  var store = NDT.store('budget-burn');
  var MAXI = 60, MAXL = 1000, SHOWL = 100;
  var FAST = 10, SLOW = 20;   // 지난 기간 비율보다 10%p 넘게 빠르면 「너무 빠름」, 20%p 넘게 느리면 「너무 느림」

  // 예시 — 오늘이 기간 한가운데쯤 오도록 「석 달 전 1일 ~ 두 달 뒤 말일」, 쓴 돈은 지난 기간 비율에 맞춰 빠름·알맞음·느림·넘음이 다 보이게(가상의 숫자)
  function sample(){
    var t = NDT.dayKey(NDT.now()), p = t.split('-'), y = +p[0], m = +p[1];
    var s = new Date(y, m - 4, 1), e = new Date(y, m + 2, 0);
    var start = NDT.dayKey(s.getTime()), end = NDT.dayKey(e.getTime());
    var el = elapsedOf(start, end, t).r;
    function r10(x){ return Math.round(x / 10000) * 10000; }
    var items = [
      { id: 'i1', n: '교육·연수비', b: 6000000, f: 1.3 },
      { id: 'i2', n: '회의·행사비', b: 3000000, f: 1.0 },
      { id: 'i3', n: '소모품·비품', b: 2400000, f: 0.4 },
      { id: 'i4', n: '출장·교통비', b: 4000000, f: 0.95 },
      { id: 'i5', n: '홍보물 제작', b: 1500000, f: 0 }
    ];
    var log = [
      { id: 'l1', d: NDT.addDays(t, -9), it: 'i1', a: 450000, m: '외부 강의 수강료' },
      { id: 'l2', d: NDT.addDays(t, -4), it: 'i2', a: 280000, m: '분기 회의 다과' },
      { id: 'l3', d: NDT.addDays(t, -1), it: 'i5', a: 160000, m: '안내 전단 추가 인쇄' }
    ];
    items = items.map(function(x){
      var target = x.f ? r10(x.b * el * x.f) : 1560000;
      var logSum = log.reduce(function(a, l){ return a + (l.it === x.id ? l.a : 0); }, 0);
      return { id: x.id, n: x.n, b: x.b, s: Math.max(0, target - logSum) };
    });
    return { title: '(예시) 하반기 팀 운영 예산', start: start, end: end, items: items, log: log };
  }
  function num(v){ v = Number(v); return isFinite(v) ? Math.max(0, Math.min(1e13, Math.round(v))) : 0; }
  function isDay(s){ return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function fromSaved(x){
    var d = sample();
    if (!x || typeof x !== 'object' || !Array.isArray(x.items)) return d;
    var items = x.items.slice(0, MAXI).map(function(it){ return { id: String(it && it.id || NDT.uid()), n: String(it && it.n == null ? '' : it.n).slice(0, 30), b: num(it && it.b), s: num(it && it.s) }; });
    var ids = items.map(function(i){ return i.id; });
    var log = (Array.isArray(x.log) ? x.log : []).slice(0, MAXL).filter(function(l){ return l && ids.indexOf(String(l.it)) >= 0; })
      .map(function(l){ return { id: String(l.id || NDT.uid()), d: isDay(l.d) ? l.d : NDT.dayKey(NDT.now()), it: String(l.it), a: num(l.a), m: String(l.m == null ? '' : l.m).slice(0, 60) }; });
    return { title: String(x.title == null ? '' : x.title).slice(0, 40), start: isDay(x.start) ? x.start : '', end: isDay(x.end) ? x.end : '', items: items, log: log };
  }
  var st = fromSaved(store.get(null)), saveOk = true, R = null;
  function save(){ saveOk = store.set(st); paintNote(); }

  // 「1,200,000원」「120만」「1억 2천만」「3.5만」 → 숫자
  function money(v){
    var s = String(v == null ? '' : v).replace(/[\s,원₩]/g, '');
    if (!s) return 0;
    if (/^-?\d+(\.\d+)?$/.test(s)) return num(s);
    var total = 0, m, re = /(\d+(?:\.\d+)?)(억|천만|백만|십만|만|천|백)?/g, unit = { '억': 1e8, '천만': 1e7, '백만': 1e6, '십만': 1e5, '만': 1e4, '천': 1e3, '백': 100 }, any = false;
    while ((m = re.exec(s))){ if (!m[0]) { re.lastIndex++; continue; } any = true; total += parseFloat(m[1]) * (m[2] ? unit[m[2]] : 1); }
    return any ? num(total) : 0;
  }
  function elapsedOf(start, end, t){
    if (!isDay(start) || !isDay(end)) return { ok: false };
    var all = NDT.diffDays(start, end) + 1, gone = NDT.diffDays(start, t) + 1;
    if (all < 1) return { ok: false, bad: true };
    return { ok: true, all: all, gone: Math.max(0, Math.min(all, gone)), r: Math.max(0, Math.min(1, gone / all)), before: gone < 1, after: gone > all, left: Math.max(0, all - Math.max(0, gone)) };
  }

  // ── 계산 ──
  function compute(){
    var t = NDT.dayKey(NDT.now()), E = elapsedOf(st.start, st.end, t), logBy = Object.create(null), logCnt = Object.create(null);
    st.log.forEach(function(l){ logBy[l.it] = (logBy[l.it] || 0) + l.a; logCnt[l.it] = (logCnt[l.it] || 0) + 1; });
    var rows = st.items.map(function(it){
      var spent = it.s + (logBy[it.id] || 0);
      return { it: it, spent: spent, logSum: logBy[it.id] || 0, logN: logCnt[it.id] || 0, left: it.b - spent, rate: it.b ? spent / it.b * 100 : (spent ? Infinity : 0) };
    });
    var B = rows.reduce(function(a, r){ return a + r.it.b; }, 0), S = rows.reduce(function(a, r){ return a + r.spent; }, 0);
    var tot = { b: B, spent: S, left: B - S, rate: B ? S / B * 100 : 0 };
    function pace(rate, b){
      if (!b) return { k: 'none', t: '예산 없음' };
      if (rate > 100) return { k: 'over', t: '예산 넘음' };
      if (!E.ok) return { k: 'none', t: '' };
      if (E.before) return { k: 'none', t: '기간 전' };
      var el = E.r * 100;
      if (E.after) return { k: 'done', t: '기간 끝남' };
      if (rate - el > FAST) return { k: 'fast', t: '너무 빠름' };
      if (el - rate > SLOW) return { k: 'slow', t: '너무 느림' };
      return { k: 'ok', t: '알맞음' };
    }
    // 기간 초반(10% 전)엔 한 번 낸 큰 돈 때문에 「끝날 때 600%」처럼 터무니없게 나와서 예상을 미룸
    function proj(rate){ return E.ok && !E.before && E.r >= 0.1 && isFinite(rate) ? rate / E.r : null; }
    rows.forEach(function(r){ r.pace = pace(r.rate, r.it.b); r.proj = proj(r.rate); });
    tot.pace = pace(tot.rate, B); tot.proj = proj(tot.rate);
    tot.daily = E.ok && !E.after && E.left > 0 && tot.left > 0 ? tot.left / (E.before ? E.all : E.left) : 0;
    return { t: t, E: E, rows: rows, tot: tot };
  }

  // ── 글자 ──
  function w(x){ return NDT.won(x); }
  function pct(x){ if (!isFinite(x)) return '—'; return (Math.round(x * 10) / 10).toString().replace(/\.0$/, ''); }
  function title(){ return String(st.title || '').trim() || '예산'; }
  function nameOf(id){ var it = st.items.filter(function(i){ return i.id === id; })[0]; return it ? (String(it.n).trim() || '이름 없는 항목') : ''; }
  function projText(p){ return p == null ? '' : '이 속도면 끝날 때 ' + pct(p) + '% 쓰게 돼요'; }

  // ── 화면 ──
  root.innerHTML =
    '<p class="bb-help">항목마다 예산과 쓴 돈을 적거나 엑셀 표를 붙여 넣으세요. 기간을 넣으면 오늘까지 지난 기간과 비교해 속도를 알려 줘요.</p>' +
    '<label class="bb-tw"><span class="ndt-k">예산 이름</span><input class="ndt-in bb-title" maxlength="40" placeholder="예: 2027년 부서 운영비"></label>' +
    '<div class="bb-period" role="group" aria-label="기간"><label class="bb-dw"><span class="ndt-k">시작</span><input class="ndt-in bb-start" type="date"></label>' +
      '<label class="bb-dw"><span class="ndt-k">끝</span><input class="ndt-in bb-end" type="date"></label></div>' +
    '<p class="bb-pinfo" aria-live="polite"></p>' +
    '<section class="bb-sum" aria-label="전체 합계"><div class="bb-big"><span class="bb-bigl">전체 집행률</span><b class="bb-bign">0%</b><span class="bb-badge bb-tpace"></span></div>' +
      '<div class="bb-bar bb-tbar" aria-hidden="true"><span class="bb-fill"></span><span class="bb-line"></span></div>' +
      '<dl class="bb-kv"><div><dt>전체 예산</dt><dd class="bb-tb">0원</dd></div><div><dt>쓴 돈</dt><dd class="bb-ts">0원</dd></div><div><dt>남은 돈</dt><dd class="bb-tl">0원</dd></div></dl>' +
      '<p class="bb-proj"></p></section>' +
    '<ul class="bb-items" aria-label="항목별 예산"></ul>' +
    '<div class="ndt-row bb-ibtns"><button type="button" class="ndt-btn bb-add">＋ 항목 더하기</button></div>' +
    '<details class="bb-paste"><summary>엑셀 표 붙여 넣기(항목 · 예산 · 쓴 돈)</summary>' +
      '<textarea class="ndt-in bb-pt" rows="5" wrap="off" spellcheck="false" autocomplete="off" aria-label="엑셀 예산표 붙여넣기" placeholder="항목&#9;예산&#9;쓴 돈&#10;교육비&#9;3,000,000&#9;1,200,000&#10;(「120만」처럼 적어도 돼요)"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn bb-pgo">이 표로 바꾸기</button><span class="ndt-muted bb-pmsg" aria-live="polite"></span></div></details>' +
    '<section class="bb-logw" aria-label="쓴 내역"><h4 class="bb-h">쓴 내역 쌓기 <small class="ndt-muted">— 적을 때마다 그 항목 쓴 돈에 더해져요</small></h4>' +
      '<div class="bb-lform"><input class="ndt-in bb-ld" type="date" aria-label="쓴 날짜"><select class="ndt-in bb-li" aria-label="항목"></select>' +
        '<input class="ndt-in bb-la" type="text" inputmode="numeric" placeholder="금액(원)" aria-label="쓴 금액"><input class="ndt-in bb-lm" maxlength="60" placeholder="메모(선택)" aria-label="메모">' +
        '<button type="button" class="ndt-btn pri bb-lgo">내역 추가</button></div>' +
      '<p class="ndt-muted bb-lmsg" aria-live="polite"></p><ul class="bb-log"></ul></section>' +
    '<div class="ndt-row bb-btns"><button type="button" class="ndt-btn pri bb-copy">보고용 글 복사</button><button type="button" class="ndt-btn bb-csv">CSV 저장(엑셀)</button><button type="button" class="ndt-btn ghost bb-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted bb-note"></p><div class="bb-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function itemHtml(it, i){
    return '<li class="bb-it" data-id="' + NDT.esc(it.id) + '"><div class="bb-ih"><input class="ndt-in bb-in" maxlength="30" aria-label="' + (i + 1) + '번째 항목 이름" placeholder="항목 이름" value="' + NDT.esc(it.n) + '">' +
      '<button type="button" class="ndt-btn sm ghost bb-del" aria-label="' + (i + 1) + '번째 항목 지우기">✕</button></div>' +
      '<div class="bb-iv"><label><span class="ndt-k">예산</span><input class="ndt-in bb-ib" type="text" inputmode="numeric" aria-label="' + (i + 1) + '번째 항목 예산(원)" value="' + (it.b ? w(it.b) : '') + '"></label>' +
      '<label><span class="ndt-k bb-isl">쓴 돈</span><input class="ndt-in bb-is" type="text" inputmode="numeric" aria-label="' + (i + 1) + '번째 항목 쓴 돈(원)" value="' + (it.s ? w(it.s) : '') + '"></label></div>' +
      '<div class="bb-bar" aria-hidden="true"><span class="bb-fill"></span><span class="bb-line"></span></div>' +
      '<p class="bb-ir"></p></li>';
  }
  function renderItems(){ $('.bb-items').innerHTML = st.items.map(itemHtml).join(''); $('.bb-add').disabled = st.items.length >= MAXI; }
  function fillInputs(){
    $('.bb-title').value = st.title; $('.bb-start').value = st.start; $('.bb-end').value = st.end;
    renderItems();
    if (!$('.bb-ld').value) $('.bb-ld').value = NDT.dayKey(NDT.now());
  }
  function paintBar(el, rate, elR){
    var f = el.querySelector('.bb-fill'), l = el.querySelector('.bb-line');
    f.style.width = Math.max(0, Math.min(100, isFinite(rate) ? rate : 100)).toFixed(1) + '%';
    l.hidden = elR == null; if (elR != null) l.style.left = (elR * 100).toFixed(1) + '%';
  }
  function paint(){
    R = compute();
    var E = R.E, elR = E.ok && !E.before && !E.after ? E.r : null, T = R.tot;
    var pi = $('.bb-pinfo');
    if (!E.ok) pi.textContent = E.bad ? '끝 날짜가 시작보다 앞이에요. 날짜를 확인해 주세요.' : '시작·끝 날짜를 넣으면 지난 기간과 비교해 속도를 알려 줘요.';
    else if (E.before) pi.textContent = '아직 기간 전이에요(' + NDT.dateKo(st.start) + ' 시작 · 전체 ' + w(E.all) + '일).';
    else if (E.after) pi.textContent = '기간이 끝났어요(' + NDT.dateKo(st.end) + ' 끝). 최종 집행률이에요.';
    else pi.textContent = '오늘 ' + NDT.dateKo(R.t) + ' · 전체 ' + w(E.all) + '일 중 ' + w(E.gone) + '일 지남(' + pct(E.r * 100) + '%) · ' + w(E.left) + '일 남음';
    // 전체
    $('.bb-bign').textContent = pct(T.rate) + '%';
    var tp = $('.bb-tpace'); tp.textContent = T.pace.t; tp.className = 'bb-badge bb-tpace bb-' + T.pace.k; tp.hidden = !T.pace.t;
    paintBar($('.bb-tbar'), T.rate, elR); $('.bb-tbar').className = 'bb-bar bb-tbar bb-' + T.pace.k;
    $('.bb-tb').textContent = w(T.b) + '원'; $('.bb-ts').textContent = w(T.spent) + '원';
    $('.bb-tl').textContent = (T.left < 0 ? '−' + w(-T.left) + '원(넘음)' : w(T.left) + '원'); $('.bb-tl').classList.toggle('bb-neg', T.left < 0);
    var pj = [];
    if (T.proj != null && !E.after) pj.push(projText(T.proj));
    else if (E.ok && !E.before && !E.after && E.r < 0.1 && T.b) pj.push('기간의 10%가 지나면 끝날 때 예상도 보여 줘요');
    if (T.daily) pj.push('남은 돈을 남은 ' + w(E.before ? E.all : E.left) + '일에 나누면 하루 ' + w(T.daily) + '원');
    if (elR != null) pj.push('막대의 세로 줄 = 오늘까지 지난 기간');
    $('.bb-proj').textContent = pj.join(' · ');
    // 항목
    R.rows.forEach(function(r){
      var li = root.querySelector('.bb-it[data-id="' + (window.CSS && CSS.escape ? CSS.escape(r.it.id) : r.it.id) + '"]'); if (!li) return;
      li.className = 'bb-it bb-' + r.pace.k;
      li.querySelector('.bb-isl').textContent = r.logN ? '쓴 돈(내역 빼고)' : '쓴 돈';
      paintBar(li.querySelector('.bb-bar'), r.rate, elR);
      var t = [];
      t.push('<b class="bb-ip">' + (r.it.b ? pct(r.rate) + '%' : '—') + '</b>');
      if (r.pace.t) t.push('<span class="bb-badge bb-' + r.pace.k + '">' + r.pace.t + '</span>');
      t.push('<span>남은 돈 ' + (r.left < 0 ? '<b class="bb-neg">−' + w(-r.left) + '원</b>' : w(r.left) + '원') + '</span>');
      if (r.logN) t.push('<span class="ndt-muted">쓴 돈 ' + w(r.spent) + '원 = 직접 ' + w(r.it.s) + ' + 내역 ' + r.logN + '건 ' + w(r.logSum) + '</span>');
      if (r.proj != null && !E.after && r.it.b) t.push('<span class="ndt-muted">' + projText(r.proj) + '</span>');
      li.querySelector('.bb-ir').innerHTML = t.join(' ');
    });
    // 쓴 내역
    var sel = $('.bb-li'), cur = sel.value;
    sel.innerHTML = st.items.map(function(it){ return '<option value="' + NDT.esc(it.id) + '">' + NDT.esc(String(it.n).trim() || '이름 없는 항목') + '</option>'; }).join('');
    if (cur && st.items.some(function(i){ return i.id === cur; })) sel.value = cur;
    $('.bb-lgo').disabled = !st.items.length;
    var logs = st.log.slice().sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    $('.bb-log').innerHTML = logs.length ? logs.slice(0, SHOWL).map(function(l){
      return '<li data-id="' + NDT.esc(l.id) + '"><span class="bb-lday">' + NDT.esc(NDT.dateKo(l.d)) + '</span><b class="bb-lname">' + NDT.esc(nameOf(l.it)) + '</b><span class="bb-lamt">' + w(l.a) + '원</span>' +
        (l.m ? '<span class="bb-lmemo">' + NDT.esc(l.m) + '</span>' : '') + '<button type="button" class="ndt-btn sm ghost bb-ldel" aria-label="' + NDT.esc(NDT.dateKo(l.d) + ' ' + nameOf(l.it) + ' ' + w(l.a) + '원') + ' 내역 지우기">✕</button></li>';
    }).join('') + (logs.length > SHOWL ? '<li class="bb-none">최근 ' + SHOWL + '건만 보여요. 나머지는 「CSV 저장」에 모두 들어가요.</li>' : '')
      : '<li class="bb-none">아직 적은 내역이 없어요. 쓸 때마다 적으면 항목 쓴 돈이 저절로 늘어요.</li>';
    var none = !st.items.length;
    $('.bb-copy').disabled = none; $('.bb-csv').disabled = none;
  }
  function paintNote(){
    var el = $('.bb-note');
    el.textContent = saveOk ? '적은 예산은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 계산은 그대로 돼요 — 창을 닫기 전에 글을 복사하거나 CSV로 저장해 두세요.';
    el.classList.toggle('bb-warn', !saveOk);
  }

  // ── 내보내기 ──
  function reportText(){
    var E = R.E, T = R.tot, L = ['[' + title() + ' 집행 현황] ' + NDT.dateKo(R.t, true) + ' 기준'];
    L.push('전체 예산 ' + w(T.b) + '원 중 ' + w(T.spent) + '원 사용(집행률 ' + pct(T.rate) + '%) · 남은 돈 ' + (T.left < 0 ? '−' + w(-T.left) + '원(예산 넘음)' : w(T.left) + '원'));
    if (E.ok){
      var line = '기간 ' + NDT.dateKo(st.start) + '~' + NDT.dateKo(st.end) + ' 중 ' + pct(E.r * 100) + '% 지남';
      if (T.pace.t) line += ' → ' + T.pace.t;
      if (T.proj != null && !E.after) line += ' · ' + projText(T.proj);
      L.push(line);
    }
    R.rows.forEach(function(r){
      L.push('- ' + (String(r.it.n).trim() || '이름 없는 항목') + ': 예산 ' + w(r.it.b) + '원 · 사용 ' + w(r.spent) + '원(' + (r.it.b ? pct(r.rate) + '%' : '—') + ') · 남음 ' + (r.left < 0 ? '−' + w(-r.left) : w(r.left)) + '원' + (r.pace.t ? ' · ' + r.pace.t : '') + (r.proj != null && !E.after && r.it.b ? ' · 끝날 때 약 ' + pct(r.proj) + '%' : ''));
    });
    return L.join('\n');
  }
  function csvRows(){
    var E = R.E, rows = [['항목', '예산(원)', '쓴 돈(원)', '남은 돈(원)', '집행률(%)', '속도', '끝날 때 예상(%)']];
    R.rows.forEach(function(r){ rows.push([String(r.it.n).trim() || '이름 없는 항목', r.it.b, r.spent, r.left, r.it.b ? pct(r.rate) : '', r.pace.t, r.proj != null && !E.after && r.it.b ? pct(r.proj) : '']); });
    rows.push(['합계', R.tot.b, R.tot.spent, R.tot.left, pct(R.tot.rate), R.tot.pace.t, R.tot.proj != null && !E.after ? pct(R.tot.proj) : '']);
    if (E.ok) rows.push(['기간', st.start + ' ~ ' + st.end, '지난 기간(%)', pct(E.r * 100)]);
    if (st.log.length){
      rows.push([]); rows.push(['쓴 내역 — 날짜', '항목', '금액(원)', '메모']);
      st.log.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).forEach(function(l){ rows.push([l.d, nameOf(l.it), l.a, l.m]); });
    }
    return rows;
  }
  function safe(s){ return String(s).replace(/[\\/:*?"<>|\s()]+/g, '').slice(0, 20) || '예산'; }

  // ── 이벤트 ──
  function changed(){ paint(); save(); }
  $('.bb-title').addEventListener('input', function(e){ st.title = e.target.value.slice(0, 40); save(); });
  $('.bb-start').addEventListener('change', function(e){ st.start = isDay(e.target.value) ? e.target.value : ''; changed(); });
  $('.bb-end').addEventListener('change', function(e){ st.end = isDay(e.target.value) ? e.target.value : ''; changed(); });
  var list = $('.bb-items');
  function itemOf(el){ var li = el.closest ? el.closest('.bb-it') : null; if (!li) return null; var id = li.getAttribute('data-id'); return st.items.filter(function(i){ return i.id === id; })[0] || null; }
  list.addEventListener('input', function(e){
    var it = itemOf(e.target); if (!it) return;
    if (e.target.classList.contains('bb-in')){ it.n = e.target.value.slice(0, 30); save(); paint(); return; }
    if (e.target.classList.contains('bb-ib')) it.b = money(e.target.value);
    else if (e.target.classList.contains('bb-is')) it.s = money(e.target.value);
    changed();
  });
  list.addEventListener('focusout', function(e){
    var it = itemOf(e.target); if (!it) return;
    if (e.target.classList.contains('bb-ib')) e.target.value = it.b ? w(it.b) : '';
    if (e.target.classList.contains('bb-is')) e.target.value = it.s ? w(it.s) : '';
  });
  list.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.bb-del') : null; if (!b) return;
    var it = itemOf(b); if (!it) return;
    function del(){ st.items = st.items.filter(function(i){ return i !== it; }); st.log = st.log.filter(function(l){ return l.it !== it.id; }); renderItems(); changed(); }
    var used = st.log.some(function(l){ return l.it === it.id; });
    if (!it.b && !it.s && !used && !String(it.n).trim()) del(); else NDT.confirm2(b, used ? '내역까지 지워요' : '한 번 더', del);
  });
  $('.bb-add').addEventListener('click', function(){
    if (st.items.length >= MAXI) return;
    st.items.push({ id: NDT.uid(), n: '', b: 0, s: 0 }); renderItems(); changed();
    var last = root.querySelector('.bb-it:last-child .bb-in'); if (last) last.focus();
  });
  $('.bb-pgo').addEventListener('click', function(){
    var rows = NDT.parseTable($('.bb-pt').value), btn = this, msg = $('.bb-pmsg');
    var items = [];
    rows.forEach(function(r, i){
      var name = String(r[0] || '').trim(), b = money(r[1]), s = money(r[2]);
      if (!name) return;
      if (!b && !s && /예산|금액|항목|구분|과목/.test(name + (r[1] || '') + (r[2] || ''))) return;   // 첫 줄 칸 이름
      if (i === 0 && !/\d/.test(String(r[1] || '') + String(r[2] || ''))) return;   // 첫 줄에 숫자가 하나도 없으면 칸 이름(「비목 · 편성액 · 집행액」 등)
      if (/^(합계|총계|계|소계)$/.test(name.replace(/\s+/g, ''))) return;
      items.push({ id: NDT.uid(), n: name.slice(0, 30), b: b, s: s });
    });
    if (!items.length){ msg.textContent = '읽을 줄이 없어요. 「항목 · 예산 · 쓴 돈」 세 칸을 엑셀에서 복사해 붙여 넣어 주세요.'; return; }
    items = items.slice(0, MAXI);
    function go(){ st.items = items; st.log = []; renderItems(); changed(); msg.textContent = items.length + '개 항목으로 바꿨어요(쓴 내역은 비웠어요).'; NDT.say(msg.textContent); }
    if (st.items.length || st.log.length) NDT.confirm2(btn, '한 번 더 누르면 바꿔요', go); else go();
  });
  $('.bb-lgo').addEventListener('click', function(){
    var a = money($('.bb-la').value), d = $('.bb-ld').value, it = $('.bb-li').value, msg = $('.bb-lmsg');
    if (!it){ msg.textContent = '먼저 항목을 하나 더해 주세요.'; return; }
    if (!a){ msg.textContent = '금액을 적어 주세요(예: 35000 · 3만5천).'; $('.bb-la').focus(); return; }
    if (!isDay(d)) d = NDT.dayKey(NDT.now());
    if (st.log.length >= MAXL){ msg.textContent = '내역은 ' + w(MAXL) + '건까지예요. CSV로 저장한 뒤 오래된 내역을 지워 주세요.'; return; }
    st.log.push({ id: NDT.uid(), d: d, it: it, a: a, m: $('.bb-lm').value.trim().slice(0, 60) });
    msg.textContent = NDT.dateKo(d) + ' ' + nameOf(it) + ' ' + w(a) + '원을 더했어요.'; NDT.say(msg.textContent);
    $('.bb-la').value = ''; $('.bb-lm').value = ''; $('.bb-la').focus();
    changed();
  });
  $('.bb-la').addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); $('.bb-lgo').click(); } });
  $('.bb-lm').addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); $('.bb-lgo').click(); } });
  $('.bb-log').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.bb-ldel') : null; if (!b) return;
    var id = b.closest('li').getAttribute('data-id');
    NDT.confirm2(b, '한 번 더', function(){ st.log = st.log.filter(function(l){ return l.id !== id; }); changed(); });
  });
  $('.bb-copy').addEventListener('click', function(){ NDT.copy(reportText(), { btn: this, fallbackParent: $('.bb-fbw') }); });
  $('.bb-csv').addEventListener('click', function(){ NDT.csv('예산집행_' + safe(title()) + '_' + R.t + '.csv', csvRows()); });
  $('.bb-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); saveOk = true; fillInputs(); paint(); paintNote(); });
  });
  store.onChange(function(v){ st = fromSaved(v); saveOk = true; fillInputs(); paint(); paintNote(); });
  NDT.onNewDay(function(){ paint(); });

  fillInputs(); paint(); paintNote();
});
