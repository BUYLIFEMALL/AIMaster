/* 품목별 손익 한눈표 — 실제로 쓰는 최소 기능판
   엑셀 표 붙여넣기 → 품목·매출·원가(·수량) 칸 고르기(칸 이름으로 자동 추천) → 같은 품목 합치기
   품목마다 이익 = 매출 − 원가 · 이익률 = 이익 ÷ 매출 · 원가율 = 원가 ÷ 매출 (수량이 있으면 개당 값)
   원가 > 매출 → 빨간 줄 「역마진」 · 이익률 < 내 기준 → 노란 줄 · 정렬 3가지 · 문제 품목만 보기 · CSV · 요약 복사 · 인쇄 · 내 브라우저 저장 */
NDT.register('item-profit', function(root, NDT){
  var store = NDT.store('item-profit');
  var MAXR = 20000, SHOW = 300;
  var SAMPLE = [
    ['품목', '판매 수량', '매출액', '원가'],
    ['(예시) 매운 양념 소스 2kg', '1,200', '14,400,000', '9,360,000'],
    ['(예시) 데리야끼 소스 2kg', '950', '10,450,000', '6,080,000'],
    ['(예시) 냉동 떡갈비 1kg', '600', '7,800,000', '6,900,000'],
    ['(예시) 간장 불고기 양념 5kg', '300', '6,900,000', '4,350,000'],
    ['(예시) 치킨 파우더 10kg', '210', '6,300,000', '5,600,000'],
    ['(예시) 냉동 만두 1.4kg', '800', '5,600,000', '5,880,000'],
    ['(예시) 깐마늘 1kg', '700', '4,900,000', '4,410,000'],
    ['(예시) 드레싱 소스 1kg', '520', '3,640,000', '2,040,000'],
    ['(예시) 튀김가루 5kg', '260', '2,340,000', '1,950,000'],
    ['(예시) 고춧가루 1kg', '150', '2,250,000', '1,690,000']
  ];
  function sample(){ return { text: SAMPLE.map(function(r){ return r.join('\t'); }).join('\n'), sig: '', ni: 0, si: 2, ci: 3, qi: 1, base: '15', sort: 'rate', only: 0 }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, sig: String(s.sig || ''), ni: +s.ni || 0, si: +s.si || 0, ci: +s.ci || 0, qi: s.qi == null ? -1 : +s.qi, base: String(s.base == null ? '' : s.base).slice(0, 5), sort: /^(profit|rate|sales)$/.test(s.sort) ? s.sort : 'rate', only: s.only ? 1 : 0 };
  }
  var S = load(), saveOk = true, T = null, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function money(s){
    var t = String(s == null ? '' : s).replace(/[\s,₩원개]/g, ''), neg = false;
    if (/^\(.+\)$/.test(t)){ neg = true; t = t.slice(1, -1); }
    if (/^[-−]/.test(t)){ neg = true; t = t.slice(1); }
    if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
    return (neg ? -1 : 1) * Number(t);
  }
  function key(s){ return String(s).replace(/[\s()（）\[\]]/g, '').toLowerCase(); }
  function pct(x){ return x == null || !isFinite(x) ? '—' : (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function baseRate(){ var t = String(S.base).replace(/[^\d.]/g, ''); if (!t) return null; var n = Number(t); return isFinite(n) && n >= 0 && n < 100 ? n / 100 : null; }

  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && r0.some(function(c, j){ return c !== '' && isNaN(money(c)) && !isNaN(money(r1[j])); });
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var numeric = [], j, g = { ni: -1, si: -1, ci: -1, qi: -1 };
    for (j = 0; j < t.cols; j++){
      var n = 0, c = 0; t.rows.slice(0, 50).forEach(function(r){ if (r[j] != null && r[j] !== ''){ c++; if (!isNaN(money(r[j]))) n++; } });
      numeric.push(c && n / c >= 0.8);
    }
    function find(re, wantNum){ for (var j = 0; j < t.cols; j++){ if (numeric[j] === wantNum && re.test(key(t.head[j])) && [g.ni, g.si, g.ci, g.qi].indexOf(j) < 0) return j; } return -1; }
    g.ni = find(/(품목|상품|제품|품명|메뉴|이름|sku|모델)/, false);
    g.qi = find(/(수량|판매량|개수|qty|박스)/, true);
    g.ci = find(/(원가|매입|비용|원재료)/, true);
    g.si = find(/(매출|판매액|판매금액|공급가액|금액|판매가)/, true);
    if (g.ni < 0) for (j = 0; j < t.cols; j++) if (!numeric[j]){ g.ni = j; break; }
    var rest = []; for (j = 0; j < t.cols; j++) if (numeric[j] && [g.si, g.ci, g.qi].indexOf(j) < 0) rest.push(j);
    if (g.si < 0) g.si = rest.shift(); if (g.ci < 0) g.ci = rest.shift();
    return { ni: Math.max(0, g.ni), si: g.si == null || g.si < 0 ? 0 : g.si, ci: g.ci == null || g.ci < 0 ? 0 : g.ci, qi: g.qi };
  }
  function analyze(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.ni = g.ni; S.si = g.si; S.ci = g.ci; S.qi = g.qi; S.sig = sig; }
    ['ni', 'si', 'ci'].forEach(function(k){ if (S[k] >= T.cols) S[k] = 0; }); if (S.qi >= T.cols) S.qi = -1;
    var m = Object.create(null), list = [], bad = 0, blank = 0;
    T.rows.forEach(function(r){
      var name = String(r[S.ni] == null ? '' : r[S.ni]).replace(/\s+/g, ' ').trim(), s = money(r[S.si]), c = money(r[S.ci]), q = S.qi >= 0 ? money(r[S.qi]) : NaN;
      if (!name){ blank++; return; }
      if (isNaN(s) || isNaN(c)){ bad++; return; }
      var k = key(name);
      if (!m[k]){ m[k] = { n: name, s: 0, c: 0, q: 0, qok: true, rows: 0 }; list.push(m[k]); }
      var x = m[k]; x.s += s; x.c += c; x.rows++; if (isNaN(q)) x.qok = false; else x.q += q;
    });
    var base = baseRate(), tot = { s: 0, c: 0, loss: 0, low: 0 };
    list.forEach(function(x){
      x.p = x.s - x.c; x.rate = x.s > 0 ? x.p / x.s : null; x.cr = x.s > 0 ? x.c / x.s : null;
      x.flag = x.s <= 0 ? 'chk' : x.c > x.s ? 'loss' : base != null && x.rate < base ? 'low' : '';
      if (x.flag === 'loss') tot.loss++; if (x.flag === 'low') tot.low++;
      tot.s += x.s; tot.c += x.c;
    });
    tot.p = tot.s - tot.c; tot.rate = tot.s > 0 ? tot.p / tot.s : null;
    var srt = { profit: function(a, b){ return b.p - a.p; }, sales: function(a, b){ return b.s - a.s; }, rate: function(a, b){ return (a.rate == null ? -1e9 : a.rate) - (b.rate == null ? -1e9 : b.rate); } };
    list.sort(srt[S.sort]);
    R = { list: list, tot: tot, bad: bad, blank: blank, base: base, hasQ: S.qi >= 0 && list.some(function(x){ return x.qok && x.q > 0; }), merged: T.rows.length - bad - blank - list.length };
  }
  var FLAG = { loss: '역마진', low: '기준 미달', chk: '확인 필요' };

  root.innerHTML =
    '<div class="ip-in ndt-noprint">' +
      '<div class="ip-ph"><p class="ip-help">엑셀에서 품목·매출·원가가 든 표를 복사(Ctrl+C)해 붙여 넣으세요. <b>첫 줄에 칸 이름</b>이 있으면 칸을 알아서 골라요.</p>' +
        '<button type="button" class="ndt-btn sm ghost ip-clear">비우기</button></div>' +
      '<textarea class="ndt-in ip-text" wrap="off" rows="6" spellcheck="false" aria-label="품목별 매출·원가 표 붙여넣기"></textarea>' +
      '<div class="ip-opts">' +
        '<label><span class="ndt-k">품목 칸</span><select class="ndt-in" data-c="ni"></select></label>' +
        '<label><span class="ndt-k">매출 칸</span><select class="ndt-in" data-c="si"></select></label>' +
        '<label><span class="ndt-k">원가 칸</span><select class="ndt-in" data-c="ci"></select></label>' +
        '<label><span class="ndt-k">수량 칸(없어도 됨)</span><select class="ndt-in" data-c="qi"></select></label>' +
        '<label><span class="ndt-k">내 기준 이익률</span><span class="ip-pc"><input class="ndt-in ip-base" inputmode="decimal" maxlength="5" placeholder="예: 15">%</span></label>' +
        '<label><span class="ndt-k">줄 세우기</span><select class="ndt-in ip-sort"><option value="rate">이익률 낮은 순</option><option value="profit">이익 큰 순</option><option value="sales">매출 큰 순</option></select></label>' +
      '</div>' +
    '</div>' +
    '<div class="ip-out">' +
      '<dl class="ip-sum" aria-live="polite"></dl><p class="ip-warn"></p>' +
      '<label class="ip-only ndt-noprint"><input type="checkbox" class="ip-onlyc"> 역마진·기준 미달 품목만 보기</label>' +
      '<div class="ip-tw"><table class="ip-t"><thead></thead><tbody></tbody></table></div>' +
      '<p class="ndt-muted ip-more"></p>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ip-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn ip-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ip-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ip-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ip-note ndt-noprint"></p><div class="ip-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.ip-text');

  function colOpts(sel, cur, allowNone){
    var h = allowNone ? '<option value="-1"' + (cur < 0 ? ' selected' : '') + '>없음</option>' : '';
    for (var j = 0; j < T.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (T.head[j] ? ' · ' + NDT.esc(T.head[j].slice(0, 20)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.ip-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 표가 너무 큼). 계산은 그대로 돼요.'; }
  function paint(){
    analyze();
    root.querySelectorAll('[data-c]').forEach(function(s){ colOpts(s, S[s.dataset.c], s.dataset.c === 'qi'); });
    if ($('.ip-base') !== document.activeElement) $('.ip-base').value = S.base;
    $('.ip-sort').value = S.sort; $('.ip-onlyc').checked = !!S.only;
    var t = R.tot, sum = $('.ip-sum'), w = [];
    if (!R.list.length){
      sum.innerHTML = '<div class="ip-wide"><dt>결과</dt><dd>' + (S.text.trim() ? '읽을 수 있는 숫자가 없어요. 매출·원가 칸을 골라 주세요.' : '표를 붙여 넣으면 여기 결과가 나와요.') + '</dd></div>';
      root.querySelector('.ip-t thead').innerHTML = ''; root.querySelector('.ip-t tbody').innerHTML = ''; $('.ip-more').textContent = '';
    } else {
      sum.innerHTML = [['품목', R.list.length + '개'], ['전체 매출', NDT.won(t.s)], ['전체 이익', NDT.won(t.p), t.p < 0 ? 'ip-neg' : ''], ['전체 이익률', pct(t.rate)],
        ['역마진', t.loss + '개', t.loss ? 'ip-neg' : ''], ['기준 미달', R.base == null ? '기준 없음' : t.low + '개', t.low ? 'ip-lowt' : '']]
        .map(function(c){ return '<div' + (c[2] ? ' class="' + c[2] + '"' : '') + '><dt>' + c[0] + '</dt><dd>' + c[1] + '</dd></div>'; }).join('');
      var q = R.hasQ;
      root.querySelector('.ip-t thead').innerHTML = '<tr><th>품목</th>' + (q ? '<th class="ip-r">수량</th>' : '') + '<th class="ip-r">매출</th><th class="ip-r">원가</th><th class="ip-r">이익</th><th class="ip-r">이익률</th><th class="ip-r">원가율</th>' + (q ? '<th class="ip-r">개당 이익</th>' : '') + '<th>표시</th></tr>';
      var rows = R.list.filter(function(x){ return !S.only || x.flag; });
      root.querySelector('.ip-t tbody').innerHTML = rows.slice(0, SHOW).map(function(x){
        var qq = q && x.qok && x.q > 0;
        return '<tr class="' + (x.flag ? 'ip-' + x.flag : '') + '"><td class="ip-n">' + NDT.esc(x.n) + (x.rows > 1 ? ' <small>' + x.rows + '줄 합침</small>' : '') + '</td>' +
          (q ? '<td class="ip-r">' + (qq ? NDT.won(x.q) : '—') + '</td>' : '') +
          '<td class="ip-r">' + NDT.won(x.s) + '</td><td class="ip-r">' + NDT.won(x.c) + '</td><td class="ip-r ip-b">' + NDT.won(x.p) + '</td><td class="ip-r ip-b">' + pct(x.rate) + '</td><td class="ip-r">' + pct(x.cr) + '</td>' +
          (q ? '<td class="ip-r">' + (qq ? NDT.won(x.p / x.q) : '—') + '</td>' : '') +
          '<td>' + (x.flag ? '<span class="ip-tag ip-tag-' + x.flag + '">' + FLAG[x.flag] + '</span>' : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="9" class="ip-none">문제 품목이 없어요.</td></tr>';
      $('.ip-more').textContent = rows.length > SHOW ? '화면에는 앞의 ' + SHOW + '줄만 보여요. 전부는 「엑셀(CSV)로 저장」에 들어가요.' : '';
    }
    if (R.merged > 0) w.push('같은 품목 ' + R.merged + '줄을 합쳤어요');
    if (R.bad) w.push('매출·원가 숫자를 못 읽은 줄 ' + R.bad + '개는 뺐어요');
    if (R.blank) w.push('품목 이름이 빈 줄 ' + R.blank + '개는 뺐어요');
    if (T.cut) w.push('앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    $('.ip-warn').textContent = w.join(' · '); $('.ip-warn').hidden = !w.length;
    var none = !R.list.length; $('.ip-csv').disabled = none; $('.ip-copy').disabled = none; $('.ip-print').disabled = none;
  }
  function summary(){
    var t = R.tot, L = ['[품목별 손익] ' + R.list.length + '개 품목 · 매출 ' + NDT.won(t.s) + ' · 이익 ' + NDT.won(t.p) + '(' + pct(t.rate) + ')'];
    var loss = R.list.filter(function(x){ return x.flag === 'loss'; }), low = R.list.filter(function(x){ return x.flag === 'low'; });
    if (loss.length) L.push('역마진 ' + loss.length + '개: ' + loss.map(function(x){ return x.n + '(' + pct(x.rate) + ')'; }).join(', '));
    if (R.base != null) L.push('기준 이익률 ' + pct(R.base) + ' 미달 ' + low.length + '개' + (low.length ? ': ' + low.map(function(x){ return x.n + '(' + pct(x.rate) + ')'; }).join(', ') : ''));
    var top = R.list.slice().sort(function(a, b){ return b.p - a.p; }).slice(0, 3);
    L.push('이익 큰 품목: ' + top.map(function(x){ return x.n + ' ' + NDT.won(x.p); }).join(', '));
    return L.join('\n');
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 250 : 0); });
  root.querySelectorAll('[data-c]').forEach(function(s){ s.addEventListener('change', function(){ S[s.dataset.c] = +s.value; paint(); save(); }); });
  $('.ip-base').addEventListener('input', function(){ S.base = this.value.replace(/[^\d.]/g, '').slice(0, 5); paint(); save(); });
  $('.ip-sort').addEventListener('change', function(){ S.sort = this.value; paint(); save(); });
  $('.ip-onlyc').addEventListener('change', function(){ S.only = this.checked ? 1 : 0; paint(); save(); });
  $('.ip-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.ip-csv').addEventListener('click', function(){
    var rows = [['품목', '수량', '매출', '원가', '이익', '이익률(%)', '원가율(%)', '개당 이익', '표시']];
    R.list.forEach(function(x){ var qq = x.qok && x.q > 0 && S.qi >= 0; rows.push([x.n, qq ? x.q : '', x.s, x.c, x.p, x.rate == null ? '' : (x.rate * 100).toFixed(1), x.cr == null ? '' : (x.cr * 100).toFixed(1), qq ? Math.round(x.p / x.q) : '', FLAG[x.flag] || '']); });
    NDT.csv('품목별손익_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0] });
  });
  $('.ip-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ip-fbw') }); });
  $('.ip-print').addEventListener('click', function(){ NDT.print(root, '품목별 손익'); });
  $('.ip-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); paintNote();
});
