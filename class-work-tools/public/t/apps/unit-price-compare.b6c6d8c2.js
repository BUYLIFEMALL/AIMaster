/* 단위 가격 비교표 — 실제로 쓰는 최소 기능판
   엑셀 표 붙여넣기(상품 · 가격 · 용량[· 단위]) → 용량 읽기(500g · 1.5kg · 2L · 330ml · 200g×2 · 10개입)
   → 100g(100ml)당 / 1kg(1L)당 가격으로 바꿔 싼 순서 줄 세우기 · 무게·부피·개수는 따로 줄 세움(섞어 비교하지 않음)
   → 가격대 구간(폭 자동 또는 직접)별 개수 막대 · 내 상품 표시 · 요약 복사 · CSV · 인쇄 · 내 브라우저 저장 */
NDT.register('unit-price-compare', function(root, NDT){
  var store = NDT.store('unit-price-compare');
  var MAXR = 3000;
  var SAMPLE = [
    ['상품', '판매가(원)', '용량'],
    ['(예시) 우리 고추장', '4,980', '500g'], ['(예시) 가나 고추장', '8,900', '1kg'], ['(예시) 다라 태양초 고추장', '5,500', '500g'],
    ['(예시) 마바 고추장', '15,800', '2kg'], ['(예시) 사아 찹쌀 고추장', '4,600', '450g'], ['(예시) 자차 고추장 업소용', '21,900', '3kg'],
    ['(예시) 카타 고추장 2개 묶음', '3,980', '200g×2'], ['(예시) 파하 순한 고추장', '13,500', '1.8kg']
  ];
  function sample(){ return { text: SAMPLE.map(function(r){ return r.join('\t'); }).join('\n'), ni: 0, pi: 1, ci: 2, sig: SAMPLE[0].join('|') + '#3', base: 100, step: '', mine: '우리 고추장' }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, ni: +s.ni || 0, pi: +s.pi || 0, ci: +s.ci || 0, sig: String(s.sig || ''), base: s.base === 1000 ? 1000 : 100, step: String(s.step || '').slice(0, 9), mine: String(s.mine || '').slice(0, 30) };
  }
  var S = load(), saveOk = true, T = null, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  // 용량 글자 → { q: g·ml·개 기준 양, k: 'w'(무게)·'v'(부피)·'n'(개수) } 또는 null
  var UN = { mg: ['w', 0.001], g: ['w', 1], kg: ['w', 1000], ml: ['v', 1], l: ['v', 1000], cc: ['v', 1] };
  function cap(s){
    var t = String(s == null ? '' : s).toLowerCase().replace(/[\s,]/g, '')
      .replace(/㎏|킬로그램|킬로/g, 'kg').replace(/㎎|밀리그램/g, 'mg').replace(/㎖|밀리리터|미리/g, 'ml').replace(/ℓ|리터|ｌ/g, 'l').replace(/그램|ｇ/g, 'g').replace(/[×xX＊*]/g, '*');
    var m = /^(?:(\d+)(?:개|입|봉|팩|ea)?\*)?(\d+(?:\.\d+)?)(mg|kg|g|ml|l|cc)(?:\*(\d+)(?:개|입|봉|팩|ea)?)?(?:\(.*\))?$/.exec(t);
    if (m){ var u = UN[m[3]], n = (m[1] ? +m[1] : 1) * (m[4] ? +m[4] : 1), q = +m[2] * u[1] * n; return q > 0 ? { q: q, k: u[0] } : null; }
    var c = /^(\d+(?:\.\d+)?)(개|입|개입|봉|팩|ea|매|장|구|알|병|캔|롤|포)$/.exec(t);
    if (c && +c[1] > 0) return { q: +c[1], k: 'n' };
    return null;
  }
  function key(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }
  function nice(range){ if (!(range > 0)) return 100; var raw = range / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  var KIND = { w: function(){ return S.base === 1000 ? '1kg' : '100g'; }, v: function(){ return S.base === 1000 ? '1L' : '100ml'; }, n: function(){ return '1개'; } };

  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && r0.some(function(c, j){ return c !== '' && isNaN(money(c)) && !cap(c) && (!isNaN(money(r1[j])) || !!cap(r1[j])); });
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var isNum = [], isCap = [], j;
    for (j = 0; j < t.cols; j++){
      var n = 0, c = 0, k = 0; t.rows.slice(0, 50).forEach(function(r){ if (r[j] != null && r[j] !== ''){ c++; if (!isNaN(money(r[j]))) n++; if (cap(r[j])) k++; } });
      isNum.push(c && n / c >= 0.8); isCap.push(c && k / c >= 0.6);
    }
    var ni = -1, pi = -1, ci = -1;
    t.head.forEach(function(h, j){ var x = key(h);
      if (ci < 0 && /(용량|중량|내용량|규격|무게|g\)|ml)/.test(x) && isCap[j]) ci = j;
      if (pi < 0 && /(가격|판매가|금액|단가|정가|소비자가|할인가)/.test(x) && isNum[j]) pi = j;
      if (ni < 0 && /(상품|제품|품목|품명|이름|브랜드|메뉴)/.test(x) && !isNum[j] && !isCap[j]) ni = j; });
    if (ci < 0) for (j = 0; j < t.cols; j++) if (isCap[j]){ ci = j; break; }
    if (pi < 0) for (j = 0; j < t.cols; j++) if (isNum[j] && j !== ci){ pi = j; break; }
    if (ni < 0) for (j = 0; j < t.cols; j++) if (!isNum[j] && !isCap[j]){ ni = j; break; }
    return { ni: Math.max(0, ni), pi: Math.max(0, pi), ci: Math.max(0, ci) };
  }
  function analyze(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.ni = g.ni; S.pi = g.pi; S.ci = g.ci; S.sig = sig; }
    ['ni', 'pi', 'ci'].forEach(function(k){ if (S[k] >= T.cols) S[k] = 0; });
    var G = { w: [], v: [], n: [] }, badP = 0, badC = 0, blank = 0, mk = key(S.mine);
    T.rows.forEach(function(r){
      var name = String(r[S.ni] == null ? '' : r[S.ni]).replace(/\s+/g, ' ').trim(), p = money(r[S.pi]), raw = String(r[S.ci] == null ? '' : r[S.ci]).trim(), c = cap(raw);
      if (!name && !raw && isNaN(p)){ blank++; return; }
      if (!(p > 0)){ badP++; return; }
      if (!c){ badC++; return; }
      var per = c.k === 'n' ? 1 : S.base;
      G[c.k].push({ n: name || '(이름 없음)', p: p, raw: raw, q: c.q, k: c.k, u: p / c.q * per, mine: !!mk && key(name).indexOf(mk) >= 0 });
    });
    var step0 = money(S.step);
    ['w', 'v', 'n'].forEach(function(k){
      var L = G[k]; if (!L.length) return;
      L.sort(function(a, b){ return a.u - b.u; });
      L.forEach(function(x, i){ x.rank = i + 1; });
      var lo = L[0].u, hi = L[L.length - 1].u, mid = L.length % 2 ? L[(L.length - 1) / 2].u : (L[L.length / 2 - 1].u + L[L.length / 2].u) / 2;
      var step = step0 > 0 ? step0 : nice(hi - lo), auto = false;
      if ((hi - lo) / step > 30){ step = nice(hi - lo); auto = step0 > 0; }
      var start = Math.floor(lo / step) * step, bands = [];
      L.forEach(function(x){ var b = Math.floor((x.u - start) / step + 1e-9); x.band = b; (bands[b] = bands[b] || { c: 0, mine: false }).c++; if (x.mine) bands[b].mine = true; });
      for (var b = 0; b < bands.length; b++) bands[b] = { from: start + b * step, to: start + (b + 1) * step, c: bands[b] ? bands[b].c : 0, mine: bands[b] ? bands[b].mine : false };
      G[k] = { list: L, lo: lo, hi: hi, mid: mid, step: step, bands: bands, auto: auto };
    });
    R = { G: G, badP: badP, badC: badC, blank: blank };
  }
  function w(n){ return NDT.won(n); }
  function bandName(b){ return w(b.from) + '~' + w(b.to) + '원'; }
  function lines(k){
    var g = R.G[k], per = KIND[k](), L = [], m = g.list.filter(function(x){ return x.mine; });
    L.push(per + '당 가장 싼 것 ' + g.list[0].n + ' ' + w(g.lo) + '원 · 가장 비싼 것 ' + g.list[g.list.length - 1].n + ' ' + w(g.hi) + '원' + (g.lo > 0 ? '(' + (Math.round(g.hi / g.lo * 10) / 10) + '배)' : '') + ' · 가운데값 ' + w(g.mid) + '원');
    m.forEach(function(x){ L.push('내 상품 ' + x.n + ': ' + per + '당 ' + w(x.u) + '원 · ' + g.list.length + '개 중 ' + x.rank + '번째로 쌈'); });
    return L;
  }

  root.innerHTML =
    '<div class="up-in ndt-noprint">' +
      '<div class="up-ph"><p class="up-help">엑셀에서 <b>상품 · 가격 · 용량</b> 칸을 복사(Ctrl+C)해 붙여 넣으세요. 용량은 「500g」「1.5kg」「2L」「200g×2」「10개입」처럼 적혀 있으면 돼요.</p>' +
        '<button type="button" class="ndt-btn sm ghost up-clear">비우기</button></div>' +
      '<textarea class="ndt-in up-text" wrap="off" rows="6" spellcheck="false" aria-label="상품·가격·용량 표 붙여넣기"></textarea>' +
      '<div class="up-opts">' +
        '<label><span class="ndt-k">상품 칸</span><select class="ndt-in up-ni"></select></label>' +
        '<label><span class="ndt-k">가격 칸</span><select class="ndt-in up-pi"></select></label>' +
        '<label><span class="ndt-k">용량 칸</span><select class="ndt-in up-ci"></select></label>' +
        '<label><span class="ndt-k">무엇당 가격</span><select class="ndt-in up-base"><option value="100">100g · 100ml당</option><option value="1000">1kg · 1L당</option></select></label>' +
        '<label><span class="ndt-k">가격대 구간 폭(원)</span><input class="ndt-in up-step" inputmode="numeric" maxlength="9" placeholder="비우면 자동"></label>' +
        '<label><span class="ndt-k">내 상품(이름 일부)</span><input class="ndt-in up-mine" maxlength="30" placeholder="예: 우리 고추장"></label>' +
      '</div>' +
    '</div>' +
    '<div class="up-out"><p class="up-warn" aria-live="polite"></p><div class="up-groups"></div></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri up-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn up-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn up-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost up-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted up-note ndt-noprint"></p><div class="up-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.up-text');

  function colOpts(sel, cur){
    var h = ''; for (var j = 0; j < T.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (T.head[j] ? ' · ' + NDT.esc(T.head[j].slice(0, 16)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.up-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 가격은 모두 같은 기준(행사가·정가 중 하나)으로 넣어야 비교가 맞아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }
  function groupHtml(k){
    var g = R.G[k], per = KIND[k](), title = { w: '무게(g·kg)', v: '부피(ml·L)', n: '개수' }[k];
    var maxB = Math.max.apply(null, g.bands.map(function(b){ return b.c; }).concat(1));
    return '<section class="up-g"><h4 class="up-gt">' + title + ' · ' + g.list.length + '개 · ' + per + '당 가격</h4>' +
      '<p class="up-lead">' + lines(k).map(NDT.esc).join('<br>') + '</p>' +
      '<div class="up-bands" aria-label="가격대 구간별 개수">' + g.bands.map(function(b){
        return '<div class="up-band' + (b.mine ? ' up-mineb' : '') + '"><span class="up-bl">' + bandName(b) + '</span><span class="up-bb" aria-hidden="true"><i style="width:' + (b.c / maxB * 100).toFixed(1) + '%"></i></span><span class="up-bc">' + b.c + '개' + (b.mine ? ' · 내 상품' : '') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="up-tw"><table class="up-t"><thead><tr><th>순위</th><th>상품</th><th class="up-r">가격</th><th>용량</th><th class="up-r">' + per + '당</th><th>비교</th></tr></thead><tbody>' +
      g.list.map(function(x){
        return '<tr' + (x.mine ? ' class="up-mine"' : '') + '><td>' + x.rank + '</td><td class="up-n">' + (x.mine ? '★ ' : '') + NDT.esc(x.n) + '</td><td class="up-r">' + w(x.p) + '</td><td>' + NDT.esc(x.raw) + '</td><td class="up-r up-key">' + w(x.u) + '원</td>' +
          '<td><span class="up-bar" aria-hidden="true"><i style="width:' + (g.hi ? x.u / g.hi * 100 : 0).toFixed(1) + '%"></i></span></td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }
  function kinds(){ return ['w', 'v', 'n'].filter(function(k){ return R.G[k].list; }); }
  function paint(){
    analyze();
    colOpts($('.up-ni'), S.ni); colOpts($('.up-pi'), S.pi); colOpts($('.up-ci'), S.ci);
    $('.up-base').value = String(S.base);
    if ($('.up-step').value !== S.step) $('.up-step').value = S.step;
    if ($('.up-mine').value !== S.mine) $('.up-mine').value = S.mine;
    var ks = kinds(), warn = [];
    $('.up-groups').innerHTML = ks.length ? ks.map(groupHtml).join('') : '<p class="up-empty">' + (S.text.trim() ? '읽을 수 있는 줄이 없어요. 위에서 가격 칸과 용량 칸을 맞게 골라 주세요.' : '표를 붙여 넣으면 여기 결과가 나와요.') + '</p>';
    if (ks.length > 1) warn.push('무게·부피·개수는 섞어 비교하지 않고 따로 줄 세웠어요');
    if (R.badC) warn.push('용량을 못 읽은 줄 ' + R.badC + '개는 뺐어요(「500g」처럼 단위를 붙여 주세요)');
    if (R.badP) warn.push('가격을 못 읽은 줄 ' + R.badP + '개는 뺐어요');
    if (ks.some(function(k){ return R.G[k].auto; })) warn.push('구간 폭이 너무 작아 자동 폭으로 나눴어요');
    if (T.cut) warn.push('앞의 ' + w(MAXR) + '줄만 읽었어요');
    if (S.mine.trim() && ks.length && !ks.some(function(k){ return R.G[k].list.some(function(x){ return x.mine; }); })) warn.push('「' + S.mine.trim() + '」이 든 상품이 없어요');
    $('.up-warn').textContent = warn.join(' · '); $('.up-warn').hidden = !warn.length;
    var none = !ks.length; $('.up-copy').disabled = none; $('.up-csv').disabled = none; $('.up-print').disabled = none;
  }
  function summary(){
    var L = ['[단위 가격 비교] ' + NDT.dayKey(NDT.now())];
    kinds().forEach(function(k){
      var g = R.G[k], per = KIND[k]();
      L.push(''); L.push('■ ' + { w: '무게', v: '부피', n: '개수' }[k] + ' ' + g.list.length + '개'); L = L.concat(lines(k));
      L.push('가격대(' + per + '당): ' + g.bands.filter(function(b){ return b.c; }).map(function(b){ return bandName(b) + ' ' + b.c + '개'; }).join(' · '));
      g.list.slice(0, 10).forEach(function(x){ L.push(x.rank + '. ' + x.n + ' ' + x.raw + ' ' + w(x.p) + '원 → ' + per + '당 ' + w(x.u) + '원'); });
      if (g.list.length > 10) L.push('… 외 ' + (g.list.length - 10) + '개');
    });
    return L.join('\n');
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 250 : 0); });
  [['.up-ni', 'ni'], ['.up-pi', 'pi'], ['.up-ci', 'ci']].forEach(function(p){ $(p[0]).addEventListener('change', function(){ S[p[1]] = +this.value; paint(); save(); }); });
  $('.up-base').addEventListener('change', function(){ S.base = this.value === '1000' ? 1000 : 100; paint(); save(); });
  $('.up-step').addEventListener('input', function(){ S.step = this.value.replace(/[^\d,]/g, '').slice(0, 9); paint(); save(); });
  $('.up-mine').addEventListener('input', function(){ S.mine = this.value.slice(0, 30); paint(); save(); });
  $('.up-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.up-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.up-fbw') }); });
  $('.up-csv').addEventListener('click', function(){
    var rows = [['구분', '순위', '상품', '가격(원)', '용량(적힌 그대로)', '환산 양(g·ml·개)', '단위', '단위당 가격(원)', '가격대', '내 상품']];
    kinds().forEach(function(k){ var g = R.G[k], per = KIND[k](); g.list.forEach(function(x){ rows.push([{ w: '무게', v: '부피', n: '개수' }[k], x.rank, x.n, x.p, x.raw, Math.round(x.q * 1000) / 1000, per, Math.round(x.u * 10) / 10, bandName(g.bands[x.band]), x.mine ? '★' : '']); }); });
    NDT.csv('단위가격비교_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [2, 4] });
  });
  $('.up-print').addEventListener('click', function(){ NDT.print(root, '단위 가격 비교표'); });
  $('.up-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); paintNote();
});
