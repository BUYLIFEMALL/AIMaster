/* 판매 데이터 피벗표 — 실제로 쓰는 최소 기능판
   판매 원장 붙여넣기(첫 줄 = 칸 이름) → 세로 기준 · 가로 기준(없음 가능) · 합칠 숫자(또는 건수) 고르기
   날짜 칸을 기준으로 고르면 월로 묶기 · 연도로 묶기 · 날짜 그대로 · 칸 이름으로 날짜·채널·품목·금액 자동 추천
   행 합계 · 열 합계 · 총합 · 합계 큰 순/이름 순 · 비중(%) 보기 · CSV · 인쇄 · 내 브라우저 저장 */
NDT.register('sales-pivot', function(root, NDT){
  var store = NDT.store('sales-pivot');
  var MAXR = 50000, MAXCOL = 40, MAXROW = 500;
  var CH = ['스마트스토어', '쿠팡', '자사몰', '거래처 납품'], IT = ['매운 양념 소스 2kg', '데리야끼 소스 2kg', '드레싱 소스 1kg', '냉동 만두 1.4kg'];
  var PRICE = [12000, 11000, 7000, 7000];
  // 예시 원장 — 여는 날 기준 지난 석 달, 날마다가 아니라 채널·품목마다 몇 줄씩(가상의 수량)
  function sampleText(){
    var t = NDT.dayKey(NDT.now()), y = +t.slice(0, 4), m = +t.slice(5, 7), rows = [['주문일', '판매 채널', '품목', '수량', '판매 금액']];
    var Q = [[30, 22, 14, 18], [41, 35, 10, 26], [12, 8, 20, 9], [60, 40, 0, 55]];
    for (var k = 2; k >= 0; k--){
      var mm = m - k, yy = y; if (mm < 1){ mm += 12; yy--; }
      CH.forEach(function(c, ci){ IT.forEach(function(it, ii){
        var q = Math.max(0, Q[ci][ii] + (2 - k) * (ci + ii) - k * 3); if (!q) return;
        var day = 3 + ci * 5 + ii; if (!k) day = Math.max(1, Math.min(day, +t.slice(8, 10)));   // 이번 달은 오늘보다 뒤 날짜가 없게
        var d = yy + '-' + String(mm).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        rows.push([d, c, '(예시) ' + it, String(q), NDT.won(q * PRICE[ii])]);
      }); });
    }
    return rows.map(function(r){ return r.join('\t'); }).join('\n');
  }
  function sample(){ return { text: sampleText(), sig: '', ri: 1, ci: 0, vi: 4, agg: 'sum', grp: 'month', sort: 'total', share: 0 }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, sig: String(s.sig || ''), ri: +s.ri || 0, ci: s.ci == null ? -1 : +s.ci, vi: s.vi == null ? -1 : +s.vi, agg: s.agg === 'count' ? 'count' : 'sum', grp: /^(month|year|day)$/.test(s.grp) ? s.grp : 'month', sort: s.sort === 'name' ? 'name' : 'total', share: s.share ? 1 : 0 };
  }
  var S = load(), saveOk = true, T = null, P = null, tmr = 0;
  function save(){ saveOk = store.set(S); $('.sp-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(표가 너무 크거나 개인 정보 보호 창). 집계는 그대로 돼요.'; }

  function money(s){
    var t = String(s == null ? '' : s).replace(/[\s,₩원개]/g, ''), neg = false;
    if (/^\(.+\)$/.test(t)){ neg = true; t = t.slice(1, -1); }
    if (/^[-−]/.test(t)){ neg = true; t = t.slice(1); }
    return /^\d+(\.\d+)?$/.test(t) ? (neg ? -1 : 1) * Number(t) : NaN;
  }
  function date(s){
    var m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(String(s || '').trim());
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return null;
    return m[1] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[3]).padStart(2, '0');
  }
  function key(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0, kind: [] };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var head = []; for (var j = 0; j < cols; j++) head.push(all[0][j] || (j + 1) + '번 칸');
    var rows = all.slice(1, MAXR + 1), kind = [];
    for (j = 0; j < cols; j++){
      var n = 0, d = 0, c = 0; rows.slice(0, 200).forEach(function(r){ var v = r[j]; if (v == null || v === '') return; c++; if (date(v)) d++; else if (!isNaN(money(v))) n++; });
      kind.push(c && d / c >= 0.8 ? 'date' : c && n / c >= 0.8 ? 'num' : 'text');
    }
    return { rows: rows, head: head, cols: cols, kind: kind, cut: Math.max(0, all.length - 1 - MAXR) };
  }
  function guess(t){
    function find(re, k){ for (var j = 0; j < t.cols; j++) if ((!k || t.kind[j] === k) && re.test(key(t.head[j]))) return j; return -1; }
    var ri = find(/(채널|판매처|쇼핑몰|몰|주문처|거래처|매장)/, 'text'), di = find(/(날짜|일자|주문일|판매일|결제일|일시)/) , ii = find(/(품목|상품|제품|품명|메뉴)/, 'text');
    if (di < 0) di = t.kind.indexOf('date');
    var vi = find(/(금액|매출|판매액|결제액|합계)/, 'num'); if (vi < 0) vi = find(/(수량|개수)/, 'num'); if (vi < 0) vi = t.kind.lastIndexOf('num');
    if (ri < 0) ri = ii >= 0 ? ii : t.kind.indexOf('text');
    var ci = di >= 0 ? di : (ii >= 0 && ii !== ri ? ii : -1);
    return { ri: Math.max(0, ri), ci: ci, vi: vi };
  }
  function label(j, v){
    if (T.kind[j] !== 'date') return String(v == null || v === '' ? '(빈칸)' : v).replace(/\s+/g, ' ').trim() || '(빈칸)';
    var d = date(v); if (!d) return '(날짜 아님)';
    return S.grp === 'month' ? d.slice(0, 7) : S.grp === 'year' ? d.slice(0, 4) : d;
  }
  function pivot(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.ri = g.ri; S.ci = g.ci; S.vi = g.vi; S.sig = sig; S.agg = g.vi >= 0 ? 'sum' : 'count'; }
    if (S.ri >= T.cols) S.ri = 0; if (S.ci >= T.cols) S.ci = -1; if (S.vi >= T.cols) S.vi = -1;
    if (S.vi < 0) S.agg = 'count';
    var rm = Object.create(null), cm = Object.create(null), cell = Object.create(null), rk = [], ck = [], bad = 0, n = 0;
    T.rows.forEach(function(r){
      var v = S.agg === 'count' ? 1 : money(r[S.vi]);
      if (isNaN(v)){ bad++; return; }
      var a = label(S.ri, r[S.ri]), b = S.ci >= 0 ? label(S.ci, r[S.ci]) : '합계';
      if (!(a in rm)){ rm[a] = 0; rk.push(a); } if (!(b in cm)){ cm[b] = 0; ck.push(b); }
      rm[a] += v; cm[b] += v; cell[a + '\u0001' + b] = (cell[a + '\u0001' + b] || 0) + v; n++;
    });
    var byName = function(x, y){ return x.localeCompare(y, 'ko', { numeric: true }); };
    if (S.sort === 'name' || T.kind[S.ri] === 'date') rk.sort(byName); else rk.sort(function(x, y){ return rm[y] - rm[x]; });
    if (S.ci >= 0 && T.kind[S.ci] === 'date') ck.sort(byName); else ck.sort(function(x, y){ return cm[y] - cm[x]; });
    var total = rk.reduce(function(s, k){ return s + rm[k]; }, 0);
    P = { rk: rk, ck: ck.slice(0, MAXCOL), ckCut: Math.max(0, ck.length - MAXCOL), rm: rm, cm: cm, cell: cell, total: total, bad: bad, n: n };
  }
  function fv(v){ return S.agg === 'count' ? NDT.won(v) + '건' : NDT.won(Math.round(v * 100) / 100); }
  function sh(v, t){ return t ? (Math.round(v / t * 1000) / 10).toFixed(1) + '%' : '—'; }

  root.innerHTML =
    '<div class="sp-in ndt-noprint">' +
      '<div class="sp-ph"><p class="sp-help">쇼핑몰·ERP에서 내려받은 판매 엑셀을 열어 전체 복사(Ctrl+A → Ctrl+C) 후 붙여 넣으세요. <b>첫 줄은 칸 이름</b>이에요.</p>' +
        '<button type="button" class="ndt-btn sm ghost sp-clear">비우기</button></div>' +
      '<textarea class="ndt-in sp-text" wrap="off" rows="6" spellcheck="false" aria-label="판매 원장 붙여넣기(첫 줄은 칸 이름)"></textarea>' +
      '<div class="sp-opts">' +
        '<label><span class="ndt-k">세로(줄) 기준</span><select class="ndt-in" data-s="ri"></select></label>' +
        '<label><span class="ndt-k">가로(칸) 기준</span><select class="ndt-in" data-s="ci"></select></label>' +
        '<label><span class="ndt-k">합칠 숫자</span><select class="ndt-in" data-s="vi"></select></label>' +
        '<label class="sp-grp"><span class="ndt-k">날짜 묶기</span><select class="ndt-in" data-s="grp"><option value="month">월로 묶기</option><option value="year">연도로 묶기</option><option value="day">날짜 그대로</option></select></label>' +
        '<label><span class="ndt-k">줄 순서</span><select class="ndt-in" data-s="sort"><option value="total">합계 큰 순</option><option value="name">이름 순</option></select></label>' +
        '<label class="sp-chk"><input type="checkbox" class="sp-share"> 비중(%) 보기 <small>줄 안에서</small></label>' +
      '</div>' +
    '</div>' +
    '<p class="sp-stat" aria-live="polite"></p>' +
    '<div class="sp-tw"><table class="sp-t"><thead></thead><tbody></tbody><tfoot></tfoot></table></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri sp-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn sp-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost sp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sp-note ndt-noprint"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.sp-text');

  function opts(sel, cur, none, onlyNum){
    var h = none ? '<option value="-1"' + (cur < 0 ? ' selected' : '') + '>' + none + '</option>' : '';
    for (var j = 0; j < T.cols; j++){ if (onlyNum && T.kind[j] !== 'num') continue; h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + NDT.esc(T.head[j].slice(0, 24)) + (T.kind[j] === 'date' ? ' (날짜)' : '') + '</option>'; }
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function title(){ return T.head[S.ri] + (S.ci >= 0 ? ' × ' + T.head[S.ci] : '') + ' · ' + (S.agg === 'count' ? '건수' : T.head[S.vi] + ' 합계'); }
  function paint(){
    pivot();
    opts($('[data-s="ri"]'), S.ri); opts($('[data-s="ci"]'), S.ci, '없음(합계만)'); opts($('[data-s="vi"]'), S.agg === 'count' ? -1 : S.vi, '건수 세기', true);
    $('[data-s="grp"]').value = S.grp; $('[data-s="sort"]').value = S.sort; $('.sp-share').checked = !!S.share;
    $('.sp-grp').hidden = !(T.kind[S.ri] === 'date' || (S.ci >= 0 && T.kind[S.ci] === 'date'));
    var th = $('.sp-t thead'), tb = $('.sp-t tbody'), tf = $('.sp-t tfoot');
    if (!P.n){
      $('.sp-stat').textContent = S.text.trim() ? '합칠 숫자를 읽지 못했어요. 「합칠 숫자」 칸을 확인해 주세요.' : '판매 원장을 붙여 넣으면 여기 표가 나와요.';
      th.innerHTML = tb.innerHTML = tf.innerHTML = ''; $('.sp-csv').disabled = $('.sp-print').disabled = true; return;
    }
    $('.sp-csv').disabled = $('.sp-print').disabled = false;
    var w = []; if (P.bad) w.push('숫자를 못 읽은 줄 ' + NDT.won(P.bad) + '개는 뺐어요'); if (P.ckCut) w.push('가로 칸이 많아 앞의 ' + MAXCOL + '칸만 보여요(나머지 ' + P.ckCut + '칸은 합계에만)'); if (P.rk.length > MAXROW) w.push('화면엔 앞의 ' + MAXROW + '줄만(CSV엔 전부)'); if (T.cut) w.push('앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    $('.sp-stat').innerHTML = '<b>' + NDT.esc(title()) + '</b> · 읽은 줄 ' + NDT.won(P.n) + '개 · 총합 <b>' + fv(P.total) + '</b>' + (w.length ? '<br><span class="sp-warn">' + w.join(' · ') + '</span>' : '');
    var multi = S.ci >= 0;
    th.innerHTML = '<tr><th>' + NDT.esc(T.head[S.ri]) + (multi ? ' \\ ' + NDT.esc(T.head[S.ci]) : '') + '</th>' + (multi ? P.ck.map(function(c){ return '<th class="sp-r">' + NDT.esc(c) + '</th>'; }).join('') : '') + '<th class="sp-r sp-tot">합계</th>' + (multi ? '' : '<th class="sp-r">비중</th>') + '</tr>';
    tb.innerHTML = P.rk.slice(0, MAXROW).map(function(r){
      var rt = P.rm[r];
      return '<tr><th>' + NDT.esc(r) + '</th>' + (multi ? P.ck.map(function(c){ var v = P.cell[r + '\u0001' + c]; return '<td class="sp-r">' + (v == null ? '<span class="sp-dim">·</span>' : S.share ? sh(v, rt) : fv(v)) + '</td>'; }).join('') : '') +
        '<td class="sp-r sp-tot">' + fv(rt) + '</td>' + (multi ? '' : '<td class="sp-r">' + sh(rt, P.total) + '</td>') + '</tr>';
    }).join('');
    tf.innerHTML = '<tr><th>합계</th>' + (multi ? P.ck.map(function(c){ return '<td class="sp-r">' + (S.share ? sh(P.cm[c], P.total) : fv(P.cm[c])) + '</td>'; }).join('') : '') + '<td class="sp-r sp-tot">' + fv(P.total) + '</td>' + (multi ? '' : '<td class="sp-r">100%</td>') + '</tr>';
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 300 : 0); });
  root.querySelectorAll('[data-s]').forEach(function(sel){ sel.addEventListener('change', function(){
    var k = sel.dataset.s;
    if (k === 'vi'){ S.vi = +sel.value; S.agg = S.vi < 0 ? 'count' : 'sum'; }
    else if (k === 'grp' || k === 'sort') S[k] = sel.value; else S[k] = +sel.value;
    paint(); save();
  }); });
  $('.sp-share').addEventListener('change', function(){ S.share = this.checked ? 1 : 0; paint(); save(); });
  $('.sp-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.sp-csv').addEventListener('click', function(){
    var multi = S.ci >= 0, allC = multi ? Object.keys(P.cm) : [];
    if (multi){ if (T.kind[S.ci] === 'date') allC.sort(); else allC.sort(function(x, y){ return P.cm[y] - P.cm[x]; }); }
    var rows = [[T.head[S.ri] + (multi ? ' \\ ' + T.head[S.ci] : '')].concat(allC, ['합계'])];
    P.rk.forEach(function(r){ rows.push([r].concat(allC.map(function(c){ var v = P.cell[r + '\u0001' + c]; return v == null ? '' : Math.round(v * 100) / 100; }), [Math.round(P.rm[r] * 100) / 100])); });
    rows.push(['합계'].concat(allC.map(function(c){ return Math.round(P.cm[c] * 100) / 100; }), [Math.round(P.total * 100) / 100]));
    NDT.csv('피벗표_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0] });
  });
  $('.sp-print').addEventListener('click', function(){ NDT.print(root, title()); });
  $('.sp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); save(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); save();
});
