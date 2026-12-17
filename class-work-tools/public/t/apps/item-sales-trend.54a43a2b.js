/* 품목별 매출 흐름판 — 실제로 쓰는 최소 기능판
   일별 매출 표(날짜 · 품목 · 매출) 붙여넣기 → 날짜 읽기(2026-11-03 · 2026.11.3 · 20261103 · 2026년 11월 3일 · 엑셀 날짜 숫자 · 「2026-11」 같은 달 자료)
   → 품목마다 월별 또는 분기별 합계 · 누적 · 흐름 막대 · 비교할 달(분기) vs 바로 앞 달(분기) 증감 · 오른 품목·내린 품목
   마지막 달이 덜 찼으면 「확인 필요」 · 줄 세우기 · 요약 복사 · CSV · 인쇄 · 내 브라우저 저장 */
NDT.register('item-sales-trend', function(root, NDT){
  var store = NDT.store('item-sales-trend');
  var MAXR = 50000, SHOWP = 12;
  // 예시: 2026년 7~11월 하루 매출(가상) — 품목마다 흐름이 다르게(오름·내림·제자리·계절)
  function sampleText(){
    var IT = [['(예시) 매운 양념 소스', 420000, 0.07], ['(예시) 데리야끼 소스', 360000, -0.05], ['(예시) 냉동 만두', 510000, 0.0], ['(예시) 드레싱 소스', 230000, -0.09], ['(예시) 떡볶이 밀키트', 280000, 0.12]];
    var L = ['날짜\t품목\t매출(원)'], d = new Date(2026, 6, 1), end = new Date(2026, 10, 30), k = 0;
    while (d <= end){
      var mi = d.getMonth() - 6, key = NDT.dayKey(d.getTime()), wd = d.getDay();
      IT.forEach(function(it, i){
        var wave = 1 + 0.12 * Math.sin(k * 1.3 + i * 2.1) + (wd === 0 || wd === 6 ? 0.1 : 0), v = it[1] * Math.pow(1 + it[2], mi) * wave;
        if (i === 2 && mi === 3) v *= 1.25;   // 냉동 만두: 10월에 한 번 오름(행사)
        L.push(key + '\t' + it[0] + '\t' + Math.round(v / 1000) * 1000);
      });
      d.setDate(d.getDate() + 1); k++;
    }
    return L.join('\n');
  }
  function sample(){ return { text: sampleText(), di: 0, ii: 1, vi: 2, sig: '날짜|품목|매출(원)#3', unit: 'm', cmp: '', sort: 'total' }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, di: +s.di || 0, ii: +s.ii || 0, vi: +s.vi || 0, sig: String(s.sig || ''), unit: s.unit === 'q' ? 'q' : 'm', cmp: String(s.cmp || '').slice(0, 8), sort: /^(total|up|down|name)$/.test(s.sort) ? s.sort : 'total' };
  }
  var S = load(), saveOk = true, T = null, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function money(s){
    var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''), neg = false;
    if (/^\(.+\)$/.test(t)){ neg = true; t = t.slice(1, -1); }
    if (/^[-−]/.test(t)){ neg = true; t = t.slice(1); }
    return /^\d+(\.\d+)?$/.test(t) ? (neg ? -1 : 1) * Number(t) : NaN;
  }
  // 날짜 글자 → [년, 월, 일](일 0 = 달 자료) 또는 null
  function dateOf(s){
    var t = String(s == null ? '' : s).trim(), m;
    if ((m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?\.?(?:\s.*)?$/.exec(t))) return ok(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(t))) return ok(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*월?\.?$/.exec(t))) return ok(+m[1], +m[2], 0);
    if ((m = /^(\d{5})(\.\d+)?$/.exec(t)) && +m[1] > 20000 && +m[1] < 80000){ var d = new Date(Date.UTC(1899, 11, 30) + (+m[1]) * 86400000); return ok(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
    return null;
    function ok(y, mo, d){ return y > 1990 && y < 2100 && mo >= 1 && mo <= 12 && d >= 0 && d <= 31 ? [y, mo, d] : null; }
  }
  function key(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }
  function pkey(y, mo){ return S.unit === 'q' ? y + '-Q' + Math.ceil(mo / 3) : y + '-' + String(mo).padStart(2, '0'); }
  function pname(k){ var m = /^(\d{4})-(Q?)(\d+)$/.exec(k); if (!m) return k; return m[2] ? m[1].slice(2) + '년 ' + m[3] + '분기' : m[1].slice(2) + '년 ' + (+m[3]) + '월'; }
  function pnext(k){ var m = /^(\d{4})-(Q?)(\d+)$/.exec(k), y = +m[1], n = +m[3] + 1, top = m[2] ? 4 : 12; if (n > top){ n = 1; y++; } return y + '-' + (m[2] ? 'Q' + n : String(n).padStart(2, '0')); }
  function pct(r){ return r == null || !isFinite(r) ? '—' : (r > 0 ? '+' : r < 0 ? '−' : '') + (Math.round(Math.abs(r) * 1000) / 10).toFixed(1) + '%'; }

  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && r0.some(function(c, j){ return c !== '' && isNaN(money(c)) && !dateOf(c) && (!isNaN(money(r1[j])) || !!dateOf(r1[j])); });
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var isD = [], isN = [], j;
    for (j = 0; j < t.cols; j++){ var c = 0, d = 0, n = 0; t.rows.slice(0, 60).forEach(function(r){ if (r[j]){ c++; if (dateOf(r[j])) d++; else if (!isNaN(money(r[j]))) n++; } }); isD.push(c && d / c >= 0.8); isN.push(c && n / c >= 0.8); }
    var di = -1, ii = -1, vi = -1;
    t.head.forEach(function(h, j){ var k = key(h);
      if (di < 0 && /(날짜|일자|판매일|매출일|일시|date)/.test(k) && isD[j]) di = j;
      if (ii < 0 && /(품목|상품|제품|품명|메뉴|sku|브랜드)/.test(k) && !isD[j] && !isN[j]) ii = j;
      if (vi < 0 && /(매출|금액|판매액|실적|합계|수량)/.test(k) && isN[j]) vi = j; });
    if (di < 0) for (j = 0; j < t.cols; j++) if (isD[j]){ di = j; break; }
    if (ii < 0) for (j = 0; j < t.cols; j++) if (!isD[j] && !isN[j]){ ii = j; break; }
    if (vi < 0) for (j = t.cols - 1; j >= 0; j--) if (isN[j]){ vi = j; break; }
    return { di: Math.max(0, di), ii: Math.max(0, ii), vi: Math.max(0, vi) };
  }
  function analyze(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.di = g.di; S.ii = g.ii; S.vi = g.vi; S.sig = sig; S.cmp = ''; }
    ['di', 'ii', 'vi'].forEach(function(k){ if (S[k] >= T.cols) S[k] = 0; });
    var items = Object.create(null), list = [], badD = 0, badV = 0, blank = 0, minK = '', maxK = '', last = null;
    T.rows.forEach(function(r){
      var d = dateOf(r[S.di]), name = String(r[S.ii] == null ? '' : r[S.ii]).replace(/\s+/g, ' ').trim(), v = money(r[S.vi]);
      if (!name){ blank++; return; }
      if (!d){ badD++; return; }
      if (isNaN(v)){ badV++; return; }
      var pk = pkey(d[0], d[1]), k = key(name);
      if (!items[k]){ items[k] = { n: name, p: Object.create(null), total: 0 }; list.push(items[k]); }
      items[k].p[pk] = (items[k].p[pk] || 0) + v; items[k].total += v;
      if (!minK || pk < minK) minK = pk; if (!maxK || pk > maxK) maxK = pk;
      var dn = d[0] * 10000 + d[1] * 100 + d[2]; if (!last || dn > last.n) last = { n: dn, d: d };
    });
    var P = []; if (minK){ for (var k = minK, g = 0; k <= maxK && g < 400; k = pnext(k), g++) P.push(k); }
    var cmp = P.indexOf(S.cmp) >= 0 ? S.cmp : P[P.length - 1], ci = P.indexOf(cmp), prev = ci > 0 ? P[ci - 1] : '';
    list.forEach(function(x){ x.c = x.p[cmp] || 0; x.b = prev ? (x.p[prev] || 0) : 0; x.d = x.c - x.b; x.r = prev && x.b > 0 ? x.d / x.b : null; });
    var sum = function(pk){ return list.reduce(function(s, x){ return s + (x.p[pk] || 0); }, 0); };
    var partial = '';
    if (last && last.d[2]){
      var lastP = pkey(last.d[0], last.d[1]), endM = S.unit === 'q' ? Math.ceil(last.d[1] / 3) * 3 : last.d[1], dim = new Date(last.d[0], endM, 0).getDate();
      if (lastP === cmp && (last.d[1] !== endM || last.d[2] < dim)) partial = NDT.josa(pname(cmp), '은/는') + ' ' + last.d[1] + '월 ' + last.d[2] + '일까지만 있어요 — 앞 ' + (S.unit === 'q' ? '분기' : '달') + '보다 낮게 나올 수 있어요(확인 필요)';
    }
    R = { list: list, P: P, cmp: cmp, prev: prev, tc: cmp ? sum(cmp) : 0, tp: prev ? sum(prev) : 0, total: list.reduce(function(s, x){ return s + x.total; }, 0), badD: badD, badV: badV, blank: blank, partial: partial };
    var srt = { total: function(a, b){ return b.total - a.total; }, up: function(a, b){ return (b.r == null ? -1e9 : b.r) - (a.r == null ? -1e9 : a.r); }, down: function(a, b){ return (a.r == null ? 1e9 : a.r) - (b.r == null ? 1e9 : b.r); }, name: function(a, b){ return a.n.localeCompare(b.n, 'ko'); } }[S.sort];
    R.list.sort(srt);
  }
  function movers(){
    var c = R.list.filter(function(x){ return x.r != null; }), up = c.filter(function(x){ return x.d > 0; }).sort(function(a, b){ return b.r - a.r; }), dn = c.filter(function(x){ return x.d < 0; }).sort(function(a, b){ return a.r - b.r; });
    return { up: up, dn: dn };
  }
  function lead(){
    var U = S.unit === 'q' ? '분기' : '달', L = [pname(R.cmp) + ' 합계 ' + NDT.won(R.tc) + '원' + (R.prev ? ' · ' + pname(R.prev) + '보다 ' + pct(R.tp > 0 ? (R.tc - R.tp) / R.tp : null) : ' · 비교할 앞 ' + U + ' 자료 없음')], m = movers();
    if (R.prev){
      L.push('오른 품목 ' + m.up.length + '개' + (m.up.length ? ': ' + m.up.slice(0, 3).map(function(x){ return x.n + ' ' + pct(x.r); }).join(', ') : ''));
      L.push('내린 품목 ' + m.dn.length + '개' + (m.dn.length ? ': ' + m.dn.slice(0, 3).map(function(x){ return x.n + ' ' + pct(x.r); }).join(', ') : ''));
    }
    return L;
  }

  root.innerHTML =
    '<div class="st-in ndt-noprint">' +
      '<div class="st-ph"><p class="st-help">엑셀에서 <b>날짜 · 품목 · 매출</b> 칸을 복사(Ctrl+C)해 붙여 넣으세요. 하루에 여러 줄이어도, 달마다 한 줄이어도 돼요.</p>' +
        '<button type="button" class="ndt-btn sm ghost st-clear">비우기</button></div>' +
      '<textarea class="ndt-in st-text" wrap="off" rows="6" spellcheck="false" aria-label="날짜·품목·매출 표 붙여넣기"></textarea>' +
      '<div class="st-opts">' +
        '<label><span class="ndt-k">날짜 칸</span><select class="ndt-in st-di"></select></label>' +
        '<label><span class="ndt-k">품목 칸</span><select class="ndt-in st-ii"></select></label>' +
        '<label><span class="ndt-k">매출 칸</span><select class="ndt-in st-vi"></select></label>' +
        '<label><span class="ndt-k">묶는 단위</span><select class="ndt-in st-unit"><option value="m">월별</option><option value="q">분기별</option></select></label>' +
        '<label><span class="ndt-k">비교할 달</span><select class="ndt-in st-cmp"></select></label>' +
        '<label><span class="ndt-k">줄 세우기</span><select class="ndt-in st-sort"><option value="total">누적 큰 순</option><option value="up">많이 오른 순</option><option value="down">많이 내린 순</option><option value="name">이름 순</option></select></label>' +
      '</div>' +
    '</div>' +
    '<div class="st-out"><p class="st-lead" aria-live="polite"></p><p class="st-warn"></p>' +
      '<div class="st-tw"><table class="st-t"><thead></thead><tbody></tbody><tfoot></tfoot></table></div><p class="ndt-muted st-more"></p></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri st-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn st-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn st-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost st-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted st-note ndt-noprint"></p><div class="st-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.st-text');

  function colOpts(sel, cur){
    var h = ''; for (var j = 0; j < T.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (T.head[j] ? ' · ' + NDT.esc(T.head[j].slice(0, 14)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.st-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 표가 너무 큼). 계산은 그대로 돼요.'; }
  function paint(){
    analyze();
    colOpts($('.st-di'), S.di); colOpts($('.st-ii'), S.ii); colOpts($('.st-vi'), S.vi);
    $('.st-unit').value = S.unit; $('.st-sort').value = S.sort;
    $('.st-cmp').previousElementSibling.textContent = S.unit === 'q' ? '비교할 분기' : '비교할 달';
    $('.st-cmp').innerHTML = R.P.length ? R.P.slice().reverse().map(function(k){ return '<option value="' + k + '"' + (k === R.cmp ? ' selected' : '') + '>' + pname(k) + '</option>'; }).join('') : '<option value="">—</option>';
    var th = $('.st-t thead'), tb = $('.st-t tbody'), tf = $('.st-t tfoot'), warn = [];
    if (!R.list.length || !R.P.length){
      $('.st-lead').textContent = S.text.trim() ? '읽을 수 있는 줄이 없어요. 날짜·품목·매출 칸을 맞게 골라 주세요.' : '표를 붙여 넣으면 여기 결과가 나와요.';
      th.innerHTML = tb.innerHTML = tf.innerHTML = ''; $('.st-more').textContent = '';
    } else {
      $('.st-lead').innerHTML = lead().map(function(l, i){ return i ? NDT.esc(l) : '<b>' + NDT.esc(l) + '</b>'; }).join('<br>');
      var ci = R.P.indexOf(R.cmp), from = Math.max(0, ci - SHOWP + 1), PS = R.P.slice(from, ci + 1), cmpH = R.prev ? pname(R.prev).replace(/^\d+년 /, '') + ' 대비' : '앞과 비교';
      th.innerHTML = '<tr><th class="st-n">품목</th>' + PS.map(function(k){ return '<th class="st-r' + (k === R.cmp ? ' st-cur' : '') + '">' + pname(k) + '</th>'; }).join('') + '<th class="st-r">누적</th><th>흐름</th><th class="st-r">' + NDT.esc(cmpH) + '</th></tr>';
      tb.innerHTML = R.list.map(function(x){
        var mx = Math.max.apply(null, PS.map(function(k){ return Math.abs(x.p[k] || 0); }).concat(1));
        var cls = x.r == null ? '' : x.d > 0 ? 'st-up' : x.d < 0 ? 'st-dn' : '';
        return '<tr><td class="st-n">' + NDT.esc(x.n) + '</td>' + PS.map(function(k){ return '<td class="st-r' + (k === R.cmp ? ' st-cur' : '') + '">' + NDT.won(x.p[k] || 0) + '</td>'; }).join('') +
          '<td class="st-r st-tot">' + NDT.won(x.total) + '</td><td><span class="st-spark" aria-hidden="true">' + PS.map(function(k){ return '<i style="height:' + Math.max(2, Math.round(Math.abs(x.p[k] || 0) / mx * 22)) + 'px"' + (k === R.cmp ? ' class="on"' : '') + '></i>'; }).join('') + '</span></td>' +
          '<td class="st-r ' + cls + '">' + (x.r == null ? (R.prev && !x.b && x.c ? '새로 나옴' : '—') : (x.d > 0 ? '▲ ' : x.d < 0 ? '▼ ' : '') + pct(x.r)) + '</td></tr>';
      }).join('');
      tf.innerHTML = '<tr><td class="st-n">합계</td>' + PS.map(function(k){ var s = R.list.reduce(function(a, x){ return a + (x.p[k] || 0); }, 0); return '<td class="st-r' + (k === R.cmp ? ' st-cur' : '') + '">' + NDT.won(s) + '</td>'; }).join('') +
        '<td class="st-r st-tot">' + NDT.won(R.total) + '</td><td></td><td class="st-r">' + (R.prev && R.tp > 0 ? pct((R.tc - R.tp) / R.tp) : '—') + '</td></tr>';
      $('.st-more').textContent = from > 0 ? '화면에는 ' + pname(R.cmp) + '까지 ' + SHOWP + '칸만 보여요. 누적은 전체 기간 합계예요. 전부는 「엑셀(CSV)로 저장」에 들어가요.' : '누적은 붙여 넣은 전체 기간(' + pname(R.P[0]) + '~' + pname(R.P[R.P.length - 1]) + ') 합계예요.';
    }
    if (R.partial) warn.push(R.partial);
    if (R.badD) warn.push('날짜를 못 읽은 줄 ' + R.badD + '개는 뺐어요');
    if (R.badV) warn.push('매출을 못 읽은 줄 ' + R.badV + '개는 뺐어요');
    if (T.cut) warn.push('앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    $('.st-warn').textContent = warn.join(' · '); $('.st-warn').hidden = !warn.length;
    var none = !R.list.length || !R.P.length; $('.st-copy').disabled = none; $('.st-csv').disabled = none; $('.st-print').disabled = none;
  }
  function summary(){
    var L = ['[품목별 매출 흐름] ' + pname(R.P[0]) + '~' + pname(R.P[R.P.length - 1]) + ' · 품목 ' + R.list.length + '개 · 누적 ' + NDT.won(R.total) + '원'].concat(lead());
    L.push('');
    R.list.slice(0, 20).forEach(function(x){ L.push('· ' + x.n + ': ' + pname(R.cmp) + ' ' + NDT.won(x.c) + '원' + (x.r != null ? ' (' + pct(x.r) + ')' : '') + ' · 누적 ' + NDT.won(x.total) + '원'); });
    if (R.partial) L.push('※ ' + R.partial);
    return L.join('\n');
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 300 : 0); });
  [['.st-di', 'di'], ['.st-ii', 'ii'], ['.st-vi', 'vi']].forEach(function(p){ $(p[0]).addEventListener('change', function(){ S[p[1]] = +this.value; paint(); save(); }); });
  $('.st-unit').addEventListener('change', function(){ S.unit = this.value === 'q' ? 'q' : 'm'; S.cmp = ''; paint(); save(); });
  $('.st-cmp').addEventListener('change', function(){ S.cmp = this.value; paint(); save(); });
  $('.st-sort').addEventListener('change', function(){ S.sort = this.value; paint(); save(); });
  $('.st-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.st-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.st-fbw') }); });
  $('.st-csv').addEventListener('click', function(){
    var rows = [['품목'].concat(R.P.map(pname), ['누적', (R.prev ? pname(R.prev) + ' 대비(%)' : '앞과 비교(%)')])];
    R.list.forEach(function(x){ rows.push([x.n].concat(R.P.map(function(k){ return x.p[k] || 0; }), [x.total, x.r == null ? '' : (x.r * 100).toFixed(1)])); });
    NDT.csv('품목별매출흐름_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0] });
  });
  $('.st-print').addEventListener('click', function(){ NDT.print(root, '품목별 매출 흐름 · ' + pname(R.cmp) + ' 기준'); });
  $('.st-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); paintNote();
});
