/* 불량 유형 파레토판 — 실제로 쓰는 최소 기능판
   불량·클레임 기록 붙여넣기(한 줄 = 한 건, 또는 유형 · 건수 표) → 유형 칸·건수 칸 자동 추천 → 같은 유형 합치기 → 큰 순서
   비율 · 누적 비율 · 막대+누적 선 그림(SVG, 라이브러리 없음) · 누적 기준 %(기본 80)에 닿을 때까지 = 「먼저 볼 유형」
   작은 유형 「그 밖」으로 묶기 · 요약 복사 · CSV · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기 — 원인·대책은 사람이 */
NDT.register('defect-pareto', function(root, NDT){
  var store = NDT.store('defect-pareto');
  var MAXR = 20000, CHART = 12;
  var KINDS = [['포장 찢김', 18], ['중량 미달', 11], ['라벨 표기 오류', 6], ['이물 혼입', 4], ['실링 불량', 3], ['변색', 2], ['배송 중 파손', 1]];
  function sampleText(){
    var rows = [['접수일', '라인', '(예시) 불량 유형']], seq = [], i, d = 0;
    KINDS.forEach(function(k){ for (i = 0; i < k[1]; i++) seq.push(k[0]); });
    // 섞어서 실제 기록처럼(같은 순서로 늘 같게)
    var mix = []; for (i = 0; i < seq.length; i++) mix.push(seq[(i * 17) % seq.length]);
    var today = NDT.dayKey();
    mix.forEach(function(t, n){ d = Math.floor(n / 3) - 15; rows.push([NDT.addDays(today, d), (n % 2 ? '2라인' : '1라인'), '(예시) ' + t]); });
    return rows.map(function(r){ return r.join('\t'); }).join('\n');
  }
  function sample(){ return { text: sampleText(), ti: 2, ci: -1, sig: '', cut: '80', top: '0' }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, ti: +s.ti || 0, ci: s.ci == null ? -1 : +s.ci, sig: String(s.sig || ''), cut: String(s.cut || '80'), top: String(s.top || '0') };
  }
  var S = load(), saveOk = true, T = null, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function num(s){
    var t = String(s == null ? '' : s).replace(/[,\s]/g, '');
    var m = /^\d+(\.\d+)?/.exec(t); if (!m || !/^[^\d]*$/.test(t.slice(m[0].length))) return NaN;
    return Number(m[0]);
  }
  function key(s){ return String(s).replace(/\(예시\)/g, '').replace(/\s+/g, '').toLowerCase(); }
  function pct(x){ return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function lim(v, lo, hi, d){ var n = Number(String(v).replace(/[^\d.]/g, '')); return isFinite(n) && n >= lo && n <= hi ? n : d; }

  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && (r0.some(function(c, j){ return c !== '' && isNaN(num(c)) && !isNaN(num(r1[j])); }) || r0.some(function(c){ var k = key(c); return /^(불량|클레임|반품|민원)?(유형|종류|구분|원인|항목|내용|사유|건수|수량|개수)(명)?$/.test(k) || /^(불량|클레임|반품|민원)$/.test(k); }));
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var numeric = [], j;
    for (j = 0; j < t.cols; j++){ var n = 0, c = 0; t.rows.slice(0, 50).forEach(function(r){ if (r[j]){ c++; if (!isNaN(num(r[j]))) n++; } }); numeric.push(c && n / c >= 0.8); }
    var ti = -1, ci = -1;
    t.head.forEach(function(h, j){ var k = key(h); if (ti < 0 && !numeric[j] && /(유형|종류|불량|클레임|원인|구분|항목|내용)/.test(k) && !/(일|날짜)$/.test(k)) ti = j; });
    t.head.forEach(function(h, j){ var k = key(h); if (ci < 0 && numeric[j] && /(건수|수량|개수|횟수|건|count)/.test(k)) ci = j; });
    if (ti < 0) for (j = t.cols - 1; j >= 0; j--) if (!numeric[j]){ ti = j; break; }
    return { ti: Math.max(0, ti), ci: ci };
  }
  function analyze(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.ti = g.ti; S.ci = g.ci; S.sig = sig; }
    if (S.ti >= T.cols) S.ti = 0; if (S.ci >= T.cols) S.ci = -1;
    var m = Object.create(null), list = [], bad = 0, blank = 0;
    T.rows.forEach(function(r){
      var name = String(r[S.ti] == null ? '' : r[S.ti]).replace(/\(예시\)\s*/g, '').replace(/\s+/g, ' ').trim(), v = S.ci >= 0 ? num(r[S.ci]) : 1;
      if (!name){ blank++; return; }
      if (isNaN(v)){ bad++; return; }
      var k = key(name);
      if (!m[k]){ m[k] = { n: name, v: 0, rows: 0 }; list.push(m[k]); }
      m[k].v += v; m[k].rows++;
    });
    list = list.filter(function(x){ return x.v > 0; }).sort(function(a, b){ return b.v - a.v || (a.n < b.n ? -1 : 1); });
    var top = Math.round(lim(S.top, 0, 99, 0)), kinds = list.length;
    if (top >= 1 && list.length > top + 1){
      var rest = list.slice(top), o = { n: '그 밖 ' + rest.length + '가지', v: 0, rows: 0, other: true };
      rest.forEach(function(x){ o.v += x.v; o.rows += x.rows; }); list = list.slice(0, top).concat([o]);
    }
    var total = list.reduce(function(s, x){ return s + x.v; }, 0), cut = lim(S.cut, 1, 100, 80) / 100, cum = 0, nFirst = 0, vFirst = 0;
    list.forEach(function(x, i){ var before = total ? cum / total : 0; cum += x.v; x.rank = i + 1; x.share = total ? x.v / total : 0; x.cum = total ? cum / total : 0; x.first = !x.other && before < cut - 1e-12; if (x.first){ nFirst++; vFirst += x.v; } });
    R = { list: list, total: total, cut: cut, nFirst: nFirst, vFirst: vFirst, kinds: kinds, bad: bad, blank: blank };
  }
  function firstNames(){ return R.list.filter(function(x){ return x.first; }).map(function(x){ return x.n; }); }
  function lead(){
    if (!R.list.length) return '';
    return '전체 ' + R.kinds + '가지 유형 중 위의 ' + R.nFirst + '가지가 ' + pct(R.total ? R.vFirst / R.total : 0) + '를 차지해요 — 먼저 볼 유형: ' + firstNames().join(', ');
  }
  function chart(){
    var L = R.list.slice(0, CHART), n = L.length; if (!n) return '';
    var W = 640, H = 260, l = 40, r = 44, t = 14, b = 64, iw = W - l - r, ih = H - t - b, bw = iw / n, mx = L[0].v || 1;
    var s = '<svg class="dp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="불량 유형 파레토 그림: 막대는 건수, 선은 누적 비율">';
    [0, .25, .5, .75, 1].forEach(function(f){ var y = t + ih - ih * f; s += '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '" class="dp-grid"/><text x="' + (W - r + 6) + '" y="' + (y + 4) + '" class="dp-ax">' + Math.round(f * 100) + '%</text>'; });
    s += '<text x="' + (l - 6) + '" y="' + (t + 4) + '" class="dp-ax" text-anchor="end">' + NDT.won(mx) + '</text><text x="' + (l - 6) + '" y="' + (t + ih + 4) + '" class="dp-ax" text-anchor="end">0</text>';
    var cy = t + ih - ih * R.cut; s += '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + cy + '" y2="' + cy + '" class="dp-cut"/>';
    var pts = [];
    L.forEach(function(x, i){
      var h = ih * x.v / mx, x0 = l + i * bw + bw * 0.15, w = bw * 0.7;
      s += '<rect x="' + x0.toFixed(1) + '" y="' + (t + ih - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" class="' + (x.first ? 'dp-b1' : 'dp-b2') + '"><title>' + NDT.esc(x.n) + ' ' + x.v + '</title></rect>';
      var lab = x.n.length > 6 ? x.n.slice(0, 6) + '…' : x.n, cx = l + i * bw + bw / 2;
      s += '<text x="' + cx.toFixed(1) + '" y="' + (t + ih + 14) + '" class="dp-lb" transform="rotate(30 ' + cx.toFixed(1) + ' ' + (t + ih + 14) + ')">' + NDT.esc(lab) + '</text>';
      pts.push(cx.toFixed(1) + ',' + (t + ih - ih * x.cum).toFixed(1));
    });
    s += '<polyline points="' + pts.join(' ') + '" class="dp-line"/>';
    pts.forEach(function(p){ var a = p.split(','); s += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="3.5" class="dp-dot"/>'; });
    return s + '</svg>';
  }

  root.innerHTML =
    '<div class="dp-in ndt-noprint">' +
      '<div class="dp-ph"><p class="dp-help">불량·클레임 기록을 엑셀에서 복사해 붙여 넣으세요. <b>한 줄 = 한 건</b>이면 유형 칸만, 이미 <b>유형 · 건수</b>로 세어 둔 표면 건수 칸도 고르세요.</p>' +
        '<button type="button" class="ndt-btn sm ghost dp-clear">비우기</button></div>' +
      '<textarea class="ndt-in dp-text" wrap="off" rows="6" spellcheck="false" aria-label="불량 기록 붙여넣기"></textarea>' +
      '<div class="dp-opts">' +
        '<label><span class="ndt-k">유형 칸</span><select class="ndt-in dp-ti"></select></label>' +
        '<label><span class="ndt-k">건수 칸</span><select class="ndt-in dp-ci"></select></label>' +
        '<label><span class="ndt-k">먼저 볼 기준 · 누적</span><span class="dp-pc"><input class="ndt-in dp-cut" inputmode="decimal" maxlength="3">%까지</span></label>' +
        '<label><span class="ndt-k">위에서 몇 가지만 · 나머지 묶기</span><span class="dp-pc"><input class="ndt-in dp-top" inputmode="numeric" maxlength="2" placeholder="안 묶음">가지</span></label>' +
      '</div>' +
      '<p class="ndt-muted dp-rule">건수가 많은 순으로 세우고, 누적 비율이 기준 %에 닿을 때까지(닿는 유형 포함)를 「먼저 볼 유형」으로 표시해요. 같은 유형 이름은 띄어쓰기를 무시하고 합쳐요. 원인과 대책은 사람이 정해요.</p>' +
    '</div>' +
    '<div class="dp-out">' +
      '<p class="dp-lead" aria-live="polite"></p><p class="dp-warn"></p>' +
      '<div class="dp-chart"></div>' +
      '<div class="dp-tw"><table class="dp-t"><thead><tr><th>순위</th><th>유형</th><th class="dp-r">건수</th><th class="dp-r">비율</th><th>누적 비율</th><th>표시</th></tr></thead><tbody></tbody></table></div>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri dp-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn dp-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn dp-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost dp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted dp-note ndt-noprint"></p><div class="dp-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.dp-text');
  function colOpts(sel, cur, none){
    var h = none ? '<option value="-1"' + (cur < 0 ? ' selected' : '') + '>없음 · 한 줄 = 1건</option>' : '';
    for (var j = 0; j < T.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (T.head[j] ? ' · ' + NDT.esc(T.head[j].slice(0, 18)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.dp-note').textContent = saveOk ? '붙여 넣은 기록은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 표가 너무 큼). 계산은 그대로 돼요.'; }
  function paint(){
    analyze();
    colOpts($('.dp-ti'), S.ti); colOpts($('.dp-ci'), S.ci, true);
    if ($('.dp-cut').value !== S.cut) $('.dp-cut').value = S.cut; if ($('.dp-top').value !== (S.top === '0' ? '' : S.top)) $('.dp-top').value = S.top === '0' ? '' : S.top;
    var tb = root.querySelector('.dp-t tbody'), warn = [];
    if (!R.list.length){
      $('.dp-lead').textContent = S.text.trim() ? '셀 수 있는 유형이 없어요. 「유형 칸」을 불량 유형이 든 칸으로 골라 주세요.' : '기록을 붙여 넣으면 여기 결과가 나와요.';
      $('.dp-chart').innerHTML = ''; tb.innerHTML = '';
    } else {
      $('.dp-lead').innerHTML = '<b>' + NDT.esc(lead()) + '</b><br><span>모두 ' + NDT.won(R.total) + '건 · ' + R.kinds + '가지 유형</span>';
      $('.dp-chart').innerHTML = chart();
      tb.innerHTML = R.list.map(function(x){
        return '<tr class="' + (x.first ? 'dp-row1' : '') + '"><td>' + (x.other ? '-' : x.rank) + '</td><td class="dp-n">' + NDT.esc(x.n) + '</td><td class="dp-r">' + NDT.won(x.v) + '</td><td class="dp-r">' + pct(x.share) + '</td>' +
          '<td><div class="dp-cb"><span class="dp-bar" aria-hidden="true"><i style="width:' + (x.cum * 100).toFixed(1) + '%"></i></span><span>' + pct(x.cum) + '</span></div></td><td>' + (x.first ? '<span class="dp-tag">먼저 보기</span>' : '') + '</td></tr>';
      }).join('');
      if (R.list.length > CHART) warn.push('그림에는 위의 ' + CHART + '가지만 그려요(표에는 전부)');
    }
    if (R.bad) warn.push('건수를 못 읽은 줄 ' + R.bad + '개는 뺐어요');
    if (R.blank) warn.push('유형이 빈 줄 ' + R.blank + '개는 뺐어요');
    if (T.cut) warn.push('앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    $('.dp-warn').textContent = warn.join(' · '); $('.dp-warn').hidden = !warn.length;
    var none = !R.list.length; $('.dp-copy').disabled = none; $('.dp-csv').disabled = none; $('.dp-print').disabled = none;
  }
  function summary(){
    var L = ['[불량 유형 파레토] 모두 ' + NDT.won(R.total) + '건 · ' + R.kinds + '가지 유형', lead()];
    R.list.forEach(function(x){ L.push((x.other ? '-' : x.rank + '.') + ' ' + x.n + ' ' + NDT.won(x.v) + '건 (' + pct(x.share) + ' · 누적 ' + pct(x.cum) + ')' + (x.first ? ' ← 먼저 보기' : '')); });
    L.push('기준: 누적 ' + Math.round(R.cut * 100) + '%까지(닿는 유형 포함)');
    return L.join('\n');
  }
  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 250 : 0); });
  $('.dp-ti').addEventListener('change', function(){ S.ti = +this.value; paint(); save(); });
  $('.dp-ci').addEventListener('change', function(){ S.ci = +this.value; paint(); save(); });
  $('.dp-cut').addEventListener('input', function(){ S.cut = this.value.replace(/[^\d.]/g, '').slice(0, 3); paint(); save(); });
  $('.dp-top').addEventListener('input', function(){ S.top = this.value.replace(/\D/g, '').slice(0, 2) || '0'; paint(); save(); });
  $('.dp-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.dp-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.dp-fbw') }); });
  $('.dp-csv').addEventListener('click', function(){
    var rows = [['순위', '유형', '건수', '비율(%)', '누적 비율(%)', '먼저 보기']];
    R.list.forEach(function(x){ rows.push([x.other ? '' : x.rank, x.n, x.v, (x.share * 100).toFixed(1), (x.cum * 100).toFixed(1), x.first ? '먼저 보기' : '']); });
    NDT.csv('불량유형_파레토_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [1] });
  });
  $('.dp-print').addEventListener('click', function(){ NDT.print(root, '불량 유형 파레토 · ' + NDT.dateKo(NDT.dayKey(NDT.now()), true)); });
  $('.dp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });
  ta.value = S.text; paint(); paintNote();
});
