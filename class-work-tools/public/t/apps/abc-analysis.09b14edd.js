/* 거래처·품목 ABC 분석표 — 실제로 쓰는 최소 기능판
   엑셀 표 붙여넣기 → 이름 칸·숫자 칸 고르기(첫 줄 칸 이름으로 자동 추천) → 같은 이름 합치기 → 큰 순서
   비중 · 누적 비중 · 등급(누적 비중이 기준 %에 닿을 때까지 — 닿는 곳 포함 — A, 다음 기준까지 B, 나머지 C)
   요약 「상위 ○곳(전체의 ○%)이 매출의 ○%」 · 등급별 개수·합계 · 등급 골라 보기 · 요약 복사 · CSV · 인쇄 · 내 브라우저 저장 */
NDT.register('abc-analysis', function(root, NDT){
  var store = NDT.store('abc-analysis');
  var MAXR = 20000, SHOW = 300;
  var SAMPLE = [
    ['거래처', '담당', '연간 매출(원)'],
    ['(예시) 한빛푸드 본사', '김영업', '412,000,000'], ['(예시) 바른식자재', '이영업', '268,500,000'], ['(예시) 소담 프랜차이즈', '김영업', '196,000,000'],
    ['(예시) 들녘마트', '박영업', '88,200,000'], ['(예시) 온누리 급식', '이영업', '64,000,000'], ['(예시) 바른식자재', '이영업', '31,500,000'],
    ['(예시) 새봄 베이커리', '박영업', '42,300,000'], ['(예시) 하늘 도시락', '김영업', '27,800,000'], ['(예시) 고운 반찬가게', '박영업', '15,600,000'],
    ['(예시) 마루 카페', '이영업', '9,400,000'], ['(예시) 다온 분식', '김영업', '6,100,000'], ['(예시) 별빛 펜션', '박영업', '3,700,000'], ['(예시) 시골 정육점', '이영업', '2,900,000']
  ];
  function sample(){ return { text: SAMPLE.map(function(r){ return r.join('\t'); }).join('\n'), ni: 0, vi: 2, sig: SAMPLE[0].join('|'), a: '80', b: '95', view: 'all' }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, ni: +s.ni || 0, vi: +s.vi || 0, sig: String(s.sig || ''), a: String(s.a || '80'), b: String(s.b || '95'), view: /^(all|A|B|C)$/.test(s.view) ? s.view : 'all' };
  }
  var S = load(), saveOk = true, T = null, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function money(s){
    var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''), neg = false;
    if (/^\(.+\)$/.test(t)){ neg = true; t = t.slice(1, -1); }
    if (/^[-−]/.test(t)){ neg = true; t = t.slice(1); }
    if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
    return (neg ? -1 : 1) * Number(t);
  }
  function key(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }
  function pct(x){ return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function num(v, lo, hi, d){ var n = Number(String(v).replace(/[^\d.]/g, '')); return isFinite(n) && n >= lo && n <= hi ? n : d; }

  // ── 표 읽기 · 칸 추천 ──
  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && r0.some(function(c, j){ return c !== '' && isNaN(money(c)) && !isNaN(money(r1[j])); });
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, hasHead: hasHead, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var numeric = [], j;
    for (j = 0; j < t.cols; j++){
      var n = 0, c = 0; t.rows.slice(0, 50).forEach(function(r){ if (r[j] != null && r[j] !== ''){ c++; if (!isNaN(money(r[j]))) n++; } });
      numeric.push(c && n / c >= 0.8);
    }
    var ni = -1, vi = -1;
    t.head.forEach(function(h, j){ var k = key(h); if (ni < 0 && /(거래처|고객|업체|품목|상품|제품|품명|이름|매장|지점|브랜드|메뉴)/.test(k) && !numeric[j]) ni = j; });
    t.head.forEach(function(h, j){ var k = key(h); if (vi < 0 && /(매출|금액|판매액|이익|합계|실적|수량|건수)/.test(k) && numeric[j]) vi = j; });
    if (ni < 0) for (j = 0; j < t.cols; j++) if (!numeric[j]){ ni = j; break; }
    if (vi < 0) for (j = t.cols - 1; j >= 0; j--) if (numeric[j]){ vi = j; break; }
    return { ni: Math.max(0, ni), vi: Math.max(0, vi) };
  }
  function analyze(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.ni = g.ni; S.vi = g.vi; S.sig = sig; }
    if (S.ni >= T.cols) S.ni = 0; if (S.vi >= T.cols) S.vi = Math.max(0, T.cols - 1);
    var m = Object.create(null), list = [], bad = 0, nonpos = 0, blank = 0;
    T.rows.forEach(function(r){
      var name = String(r[S.ni] == null ? '' : r[S.ni]).replace(/\s+/g, ' ').trim(), v = money(r[S.vi]);
      if (!name){ blank++; return; }
      if (isNaN(v)){ bad++; return; }
      var k = key(name);
      if (!m[k]){ m[k] = { n: name, v: 0, c: 0 }; list.push(m[k]); }
      m[k].v += v; m[k].c++;
    });
    var pos = list.filter(function(x){ return x.v > 0; }); nonpos = list.length - pos.length;
    pos.sort(function(x, y){ return y.v - x.v; });
    var total = pos.reduce(function(s, x){ return s + x.v; }, 0), a = num(S.a, 1, 99, 80) / 100, b = num(S.b, 1, 100, 95) / 100;
    if (b < a) b = a;
    var cum = 0, G = { A: { c: 0, v: 0 }, B: { c: 0, v: 0 }, C: { c: 0, v: 0 } };
    pos.forEach(function(x, i){
      var before = cum; cum += x.v; x.rank = i + 1; x.share = total ? x.v / total : 0; x.cum = total ? cum / total : 0;
      var bs = total ? before / total : 0;
      x.g = bs < a - 1e-12 ? 'A' : bs < b - 1e-12 ? 'B' : 'C';
      G[x.g].c++; G[x.g].v += x.v;
    });
    R = { list: pos, total: total, G: G, bad: bad, nonpos: nonpos, blank: blank, merged: T.rows.length - bad - blank - list.length, a: a, b: b };
  }
  function headLine(){
    if (!R.list.length) return '';
    var A = R.G.A;
    return '상위 ' + A.c + '곳(전체 ' + R.list.length + '곳의 ' + pct(A.c / R.list.length) + ')이 ' + colName() + '의 ' + pct(A.v / R.total) + '를 차지해요.';
  }
  function colName(){ var h = (T.head[S.vi] || '').replace(/\(.*?\)/g, '').trim(); return h || '합계'; }

  // ── 화면 ──
  root.innerHTML =
    '<div class="ab-in ndt-noprint">' +
      '<div class="ab-ph"><p class="ab-help">엑셀에서 표를 복사(Ctrl+C)해 아래에 붙여 넣으세요. <b>첫 줄에 칸 이름</b>이 있으면 칸을 알아서 골라요.</p>' +
        '<button type="button" class="ndt-btn sm ghost ab-clear">비우기</button></div>' +
      '<textarea class="ndt-in ab-text" wrap="off" rows="6" spellcheck="false" aria-label="매출 표 붙여넣기"></textarea>' +
      '<div class="ab-opts">' +
        '<label><span class="ndt-k">이름 칸</span><select class="ndt-in ab-ni"></select></label>' +
        '<label><span class="ndt-k">숫자 칸</span><select class="ndt-in ab-vi"></select></label>' +
        '<label><span class="ndt-k">A 등급 · 누적</span><span class="ab-pc"><input class="ndt-in ab-a" inputmode="decimal" maxlength="4">%까지</span></label>' +
        '<label><span class="ndt-k">B 등급 · 누적</span><span class="ab-pc"><input class="ndt-in ab-b" inputmode="decimal" maxlength="4">%까지</span></label>' +
      '</div>' +
      '<p class="ndt-muted ab-rule">누적 비중이 기준 %에 닿을 때까지(닿는 곳 포함) A, 다음 기준까지 B, 나머지는 C예요. 기준 %는 회사 기준에 맞게 바꾸세요.</p>' +
    '</div>' +
    '<div class="ab-out">' +
      '<p class="ab-lead" aria-live="polite"></p><p class="ab-warn"></p>' +
      '<div class="ab-gs"></div>' +
      '<div class="ab-view ndt-noprint" role="group" aria-label="등급 골라 보기"></div>' +
      '<div class="ab-tw"><table class="ab-t"><thead><tr><th>순위</th><th>이름</th><th class="ab-r">금액</th><th class="ab-r">비중</th><th>누적 비중</th><th>등급</th></tr></thead><tbody></tbody></table></div>' +
      '<p class="ndt-muted ab-more"></p>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ab-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ab-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn ab-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ab-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ab-note ndt-noprint"></p><div class="ab-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.ab-text');

  function colOpts(sel, cur){
    var h = ''; for (var j = 0; j < T.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (T.head[j] ? ' · ' + NDT.esc(T.head[j].slice(0, 20)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.ab-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 표가 너무 큼). 분석은 그대로 돼요.'; }
  function paint(){
    analyze();
    colOpts($('.ab-ni'), S.ni); colOpts($('.ab-vi'), S.vi);
    $('.ab-a').value === S.a || ($('.ab-a').value = S.a); $('.ab-b').value === S.b || ($('.ab-b').value = S.b);
    var lead = $('.ab-lead'), warn = [], tb = root.querySelector('.ab-t tbody');
    if (!R.list.length){
      lead.textContent = S.text.trim() ? '읽을 수 있는 숫자가 없어요. 「숫자 칸」을 금액이 든 칸으로 골라 주세요.' : '표를 붙여 넣으면 여기 결과가 나와요.';
      $('.ab-gs').innerHTML = ''; tb.innerHTML = ''; $('.ab-view').innerHTML = ''; $('.ab-more').textContent = '';
    } else {
      lead.innerHTML = '<b>' + NDT.esc(headLine()) + '</b><br><span>' + R.list.length + '곳 · 합계 ' + NDT.won(R.total) + '</span>';
      $('.ab-gs').innerHTML = '<table class="ab-gt"><thead><tr><th>등급</th><th class="ab-r">개수</th><th class="ab-r">개수 비중</th><th class="ab-r">합계</th><th class="ab-r">합계 비중</th></tr></thead><tbody>' +
        ['A', 'B', 'C'].map(function(g){ var x = R.G[g]; return '<tr><td><span class="ab-g ab-g' + g + '">' + g + '</span></td><td class="ab-r">' + x.c + '</td><td class="ab-r">' + pct(x.c / R.list.length) + '</td><td class="ab-r">' + NDT.won(x.v) + '</td><td class="ab-r">' + pct(R.total ? x.v / R.total : 0) + '</td></tr>'; }).join('') + '</tbody></table>';
      $('.ab-view').innerHTML = [['all', '전체'], ['A', 'A만'], ['B', 'B만'], ['C', 'C만']].map(function(o){ return '<button type="button" class="ndt-btn sm' + (S.view === o[0] ? ' pri' : '') + '" data-v="' + o[0] + '" aria-pressed="' + (S.view === o[0]) + '">' + o[1] + '</button>'; }).join('');
      var rows = R.list.filter(function(x){ return S.view === 'all' || x.g === S.view; });
      tb.innerHTML = rows.slice(0, SHOW).map(function(x){
        return '<tr class="ab-row' + x.g + '"><td>' + x.rank + '</td><td class="ab-n">' + NDT.esc(x.n) + (x.c > 1 ? ' <small>' + x.c + '줄 합침</small>' : '') + '</td><td class="ab-r">' + NDT.won(x.v) + '</td><td class="ab-r">' + pct(x.share) + '</td>' +
          '<td><div class="ab-cb"><span class="ab-bar" aria-hidden="true"><i style="width:' + (x.cum * 100).toFixed(1) + '%"></i></span><span>' + pct(x.cum) + '</span></div></td><td><span class="ab-g ab-g' + x.g + '">' + x.g + '</span></td></tr>';
      }).join('');
      $('.ab-more').textContent = rows.length > SHOW ? '화면에는 앞의 ' + SHOW + '줄만 보여요. 전부는 「엑셀(CSV)로 저장」에 들어가요.' : '';
    }
    if (R.merged > 0) warn.push('같은 이름 ' + R.merged + '줄을 합쳤어요');
    if (R.bad) warn.push('숫자를 못 읽은 줄 ' + R.bad + '개는 뺐어요');
    if (R.nonpos) warn.push('합계가 0 이하인 ' + R.nonpos + '곳은 등급에서 뺐어요(확인 필요)');
    if (R.blank) warn.push('이름이 빈 줄 ' + R.blank + '개는 뺐어요');
    if (T.cut) warn.push('앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    $('.ab-warn').textContent = warn.join(' · '); $('.ab-warn').hidden = !warn.length;
    var none = !R.list.length; $('.ab-copy').disabled = none; $('.ab-csv').disabled = none; $('.ab-print').disabled = none;
  }
  function summary(){
    var L = ['[ABC 분석] ' + colName() + ' 기준 · ' + R.list.length + '곳 · 합계 ' + NDT.won(R.total), headLine()];
    ['A', 'B', 'C'].forEach(function(g){ var x = R.G[g]; L.push(g + '등급 ' + x.c + '곳 · ' + NDT.won(x.v) + '(' + pct(R.total ? x.v / R.total : 0) + ')' + (g !== 'C' && x.c ? ': ' + R.list.filter(function(y){ return y.g === g; }).slice(0, 8).map(function(y){ return y.n; }).join(', ') + (x.c > 8 ? ' 외 ' + (x.c - 8) + '곳' : '') : '')); });
    L.push('기준: 누적 ' + Math.round(R.a * 100) + '%까지 A · ' + Math.round(R.b * 100) + '%까지 B');
    return L.join('\n');
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 250 : 0); });
  $('.ab-ni').addEventListener('change', function(){ S.ni = +this.value; paint(); save(); });
  $('.ab-vi').addEventListener('change', function(){ S.vi = +this.value; paint(); save(); });
  [['.ab-a', 'a'], ['.ab-b', 'b']].forEach(function(p){ $(p[0]).addEventListener('input', function(){ S[p[1]] = this.value.replace(/[^\d.]/g, '').slice(0, 4); paint(); save(); }); });
  $('.ab-view').addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if (!b) return; S.view = b.dataset.v; paint(); save(); });
  $('.ab-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.ab-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ab-fbw') }); });
  $('.ab-csv').addEventListener('click', function(){
    var rows = [['순위', '이름', colName(), '비중(%)', '누적 비중(%)', '등급']];
    R.list.forEach(function(x){ rows.push([x.rank, x.n, Math.round(x.v * 100) / 100, (x.share * 100).toFixed(1), (x.cum * 100).toFixed(1), x.g]); });
    NDT.csv('ABC분석_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [1] });
  });
  $('.ab-print').addEventListener('click', function(){ NDT.print(root, 'ABC 분석 · ' + colName() + ' 기준'); });
  $('.ab-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); paintNote();
});
