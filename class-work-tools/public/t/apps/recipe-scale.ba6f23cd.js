/* 배합비 계산기 — 실제로 쓰는 최소 기능판
   원료 + 비율(%) 또는 무게 → 합이 100%인지 확인 · 만들 양(kg·g)을 넣으면 원료마다 몇 kg인지 · 합이 100이 아니면 「합을 100%로 맞춰 나누기」 선택
   엑셀에서 「원료·값」 두 칸 붙여넣기 · 결과 복사 · 엑셀(CSV) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 배합이 맞는지(맛·규격)는 사람이 판단 — 도구는 숫자만 바꿈 */
NDT.register('recipe-scale', function(root, NDT){
  var store = NDT.store('recipe-scale');
  var MAXR = 80, MAXN = 40;
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/(%|kg|g|킬로|그램)$/i, ''); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function f(x, d){ if (!isFinite(x)) return '—'; var p = Math.pow(10, d); return (Math.round(x * p) / p).toLocaleString('ko-KR', { maximumFractionDigits: d }); }
  function sample(){
    return { title: '(예시) 버터 쿠키 반죽', mode: 'pct', unit: 'kg', target: '20', tunit: 'kg', dec: 2, norm: false,
      rows: [['(예시) 박력분', '45'], ['(예시) 버터', '22'], ['(예시) 설탕', '20'], ['(예시) 달걀', '12'], ['(예시) 소금', '0.6'], ['(예시) 바닐라 향', '0.4']].map(function(r){ return { n: r[0], v: r[1] }; }) };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.rows)) return sample();
    return { title: clean(s.title, 60), mode: s.mode === 'wt' ? 'wt' : 'pct', unit: s.unit === 'g' ? 'g' : 'kg', target: clean(s.target, 20), tunit: s.tunit === 'g' ? 'g' : 'kg',
      dec: [0, 1, 2, 3].indexOf(+s.dec) >= 0 ? +s.dec : 2, norm: !!s.norm,
      rows: s.rows.slice(0, MAXR).map(function(r){ return { n: clean(r && r.n, MAXN), v: clean(r && r.v, 20) }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.rs-note').textContent = saveOk ? '넣은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  root.innerHTML =
    '<div class="rs-top">' +
      '<label class="rs-f rs-ti"><span class="ndt-k">제품·레시피 이름</span><input class="ndt-in" data-k="title" maxlength="60" placeholder="예: 버터 쿠키 반죽"></label>' +
      '<label class="rs-f"><span class="ndt-k">넣는 값</span><select class="ndt-in" data-k="mode"><option value="pct">비율(%)</option><option value="wt">무게</option></select></label>' +
      '<label class="rs-f rs-wu"><span class="ndt-k">무게 단위</span><select class="ndt-in" data-k="unit"><option value="kg">kg</option><option value="g">g</option></select></label>' +
    '</div>' +
    '<div class="rs-rows" role="list"></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm rs-add">＋ 원료 더하기</button>' +
      '<details class="rs-paste"><summary class="ndt-btn sm ghost">엑셀에서 붙여넣기</summary><div class="rs-pbox"><p class="ndt-muted">엑셀에서 「원료 · 값」 두 칸을 골라 복사한 뒤 붙여 넣으세요. 지금 목록을 바꿔요.</p><textarea class="ndt-in rs-pta" rows="4" placeholder="박력분&#9;45&#10;버터&#9;22"></textarea><button type="button" class="ndt-btn sm pri rs-pgo">표로 넣기</button><p class="rs-pmsg" aria-live="polite"></p></div></details></div>' +
    '<p class="rs-sum" aria-live="polite"></p>' +
    '<div class="rs-mk">' +
      '<label class="rs-f"><span class="ndt-k">만들 양</span><span class="rs-tw"><input class="ndt-in" data-k="target" inputmode="decimal" maxlength="20"><select class="ndt-in" data-k="tunit"><option value="kg">kg</option><option value="g">g</option></select></span></label>' +
      '<label class="rs-f"><span class="ndt-k">소수점</span><select class="ndt-in" data-k="dec"><option value="0">0자리</option><option value="1">1자리</option><option value="2">2자리</option><option value="3">3자리</option></select></label>' +
      '<label class="rs-ck"><input type="checkbox" data-k="norm"> 합을 100%로 맞춰 나누기</label>' +
    '</div>' +
    '<div class="rs-tw2"><table class="rs-t"><thead><tr><th>원료</th><th class="rs-r">비율(%)</th><th class="rs-r rs-oh">만들 양</th></tr></thead><tbody></tbody><tfoot></tfoot></table></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri rs-copy">결과 복사</button><button type="button" class="ndt-btn rs-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn rs-print">인쇄</button><button type="button" class="ndt-btn ghost rs-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rs-note ndt-noprint"></p><div class="rs-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calc(){
    var rows = S.rows.map(function(r){ return { n: r.n, v: num(r.v), raw: r.v }; });
    var ok = rows.filter(function(r){ return r.n && isFinite(r.v) && r.v >= 0; });
    var total = ok.reduce(function(a, r){ return a + r.v; }, 0);
    var tgt = num(S.target), useTotal = S.mode === 'wt' || S.norm;
    ok.forEach(function(r){
      r.pct = S.mode === 'pct' ? (S.norm && total > 0 ? r.v / total * 100 : r.v) : (total > 0 ? r.v / total * 100 : NaN);
      r.out = isFinite(tgt) && tgt > 0 ? (useTotal ? (total > 0 ? tgt * r.v / total : NaN) : tgt * r.v / 100) : NaN;
    });
    return { rows: rows, ok: ok, total: total, tgt: tgt, bad: rows.filter(function(r){ return (r.n || r.raw) && !(r.n && isFinite(r.v) && r.v >= 0); }).length };
  }
  function paintRows(){
    $('.rs-rows').innerHTML = S.rows.map(function(r, i){
      var bad = r.v !== '' && !(isFinite(num(r.v)) && num(r.v) >= 0);
      return '<div class="rs-row" role="listitem" data-i="' + i + '"><span class="rs-no">' + (i + 1) + '</span>' +
        '<input class="ndt-in rs-n" data-r="n" maxlength="' + MAXN + '" value="' + NDT.esc(r.n) + '" placeholder="원료 이름" aria-label="' + (i + 1) + '번 원료 이름">' +
        '<input class="ndt-in rs-v' + (bad ? ' rs-badin' : '') + '" data-r="v" inputmode="decimal" maxlength="20" value="' + NDT.esc(r.v) + '" placeholder="' + (S.mode === 'pct' ? '%' : S.unit) + '" aria-label="' + (i + 1) + '번 ' + (S.mode === 'pct' ? '비율' : '무게') + '">' +
        '<span class="rs-u">' + (S.mode === 'pct' ? '%' : S.unit) + '</span>' +
        '<button type="button" class="ndt-btn sm ghost rs-del ndt-noprint" aria-label="' + (i + 1) + '번 원료 지우기">✕</button></div>';
    }).join('') || '<p class="rs-none">원료가 없어요. 「＋ 원료 더하기」를 누르세요.</p>';
  }
  function paint(full){
    if (full) paintRows();
    ['title', 'mode', 'unit', 'target', 'tunit', 'dec'].forEach(function(k){ var el = $('[data-k="' + k + '"]'); if (el !== document.activeElement) el.value = S[k]; });
    $('[data-k="norm"]').checked = S.norm; $('.rs-wu').hidden = S.mode !== 'wt';
    var C = calc(), sum = $('.rs-sum'), d = S.dec, tu = S.tunit;
    root.querySelectorAll('.rs-row').forEach(function(el){ var v = S.rows[+el.dataset.i].v, b = v !== '' && !(isFinite(num(v)) && num(v) >= 0); el.querySelector('.rs-v').classList.toggle('rs-badin', b); });
    var msg = '';
    if (!C.ok.length) msg = '원료와 값을 넣어 주세요.';
    else if (S.mode === 'pct'){
      var gap = Math.round((C.total - 100) * 1e6) / 1e6;
      msg = gap === 0 ? '<span class="rs-good">합 100% ✓</span>' : '<span class="rs-warn">합 ' + f(C.total, 4) + '% — ' + f(Math.abs(gap), 4) + '% ' + (gap < 0 ? '모자라요' : '넘쳐요') + ' · 확인 필요</span>' + (S.norm ? ' → 합을 100%로 맞춰 나눴어요' : ' (「합을 100%로 맞춰 나누기」를 켜면 비율대로 나눠요)');
    } else msg = '원래 양 합계 <b>' + f(C.total, 3) + S.unit + '</b>' + (isFinite(C.tgt) && C.tgt > 0 && C.total > 0 ? ' → ' + f(C.tgt, 3) + tu + ' (' + f((C.tgt * (tu === 'g' ? 1 : 1000)) / (C.total * (S.unit === 'g' ? 1 : 1000)), 3) + '배)' : '');
    if (C.bad) msg += ' · <span class="rs-warn">숫자로 못 읽은 줄 ' + C.bad + '개(빨간 칸) — 계산에서 뺐어요</span>';
    sum.innerHTML = msg;
    $('.rs-oh').textContent = '만들 양(' + tu + ')';
    root.querySelector('.rs-t tbody').innerHTML = C.ok.map(function(r){
      var small = tu === 'kg' && isFinite(r.out) && r.out < 1 ? ' <small>(' + f(r.out * 1000, Math.max(0, d - 1)) + 'g)</small>' : '';
      return '<tr><td>' + NDT.esc(r.n) + '</td><td class="rs-r">' + f(r.pct, Math.max(d, 2)) + '</td><td class="rs-r rs-b">' + f(r.out, d) + small + '</td></tr>';
    }).join('') || '<tr><td colspan="3" class="rs-none">—</td></tr>';
    var outSum = C.ok.reduce(function(a, r){ return a + (isFinite(r.out) ? r.out : 0); }, 0), pSum = C.ok.reduce(function(a, r){ return a + (isFinite(r.pct) ? r.pct : 0); }, 0);
    root.querySelector('.rs-t tfoot').innerHTML = C.ok.length ? '<tr><th>합계</th><th class="rs-r">' + f(pSum, Math.max(d, 2)) + '</th><th class="rs-r">' + (isFinite(C.tgt) && C.tgt > 0 ? f(outSum, d) : '만들 양을 넣어 주세요') + '</th></tr>' : '';
    var has = C.ok.length && isFinite(C.tgt) && C.tgt > 0;
    $('.rs-copy').disabled = !has; $('.rs-csv').disabled = !has; $('.rs-print').disabled = !C.ok.length;
    return C;
  }
  function text(){
    var C = calc(), L = ['[배합비] ' + (S.title || '제품') + ' · 만들 양 ' + f(C.tgt, 3) + S.tunit];
    C.ok.forEach(function(r){ L.push('- ' + r.n + ' ' + f(r.pct, Math.max(S.dec, 2)) + '% → ' + f(r.out, S.dec) + S.tunit); });
    if (S.mode === 'pct' && Math.abs(C.total - 100) > 1e-6) L.push('※ 입력 비율 합 ' + f(C.total, 4) + '%' + (S.norm ? ' (100%로 맞춰 나눔)' : ' — 확인 필요'));
    return L.join('\n');
  }

  root.addEventListener('input', function(e){
    var t = e.target, k = t.dataset.k, r = t.dataset.r;
    if (k && k !== 'norm' && t.tagName === 'INPUT'){ S[k] = clean(t.value, k === 'title' ? 60 : 20); paint(); save(); }
    if (r){ var i = +t.closest('.rs-row').dataset.i; S.rows[i][r] = clean(t.value, r === 'n' ? MAXN : 20); paint(); save(); }
  });
  root.addEventListener('change', function(e){
    var t = e.target, k = t.dataset.k; if (!k) return;
    if (k === 'norm') S.norm = t.checked; else if (t.tagName === 'SELECT') S[k] = k === 'dec' ? +t.value : t.value; else return;
    paint(k === 'mode' || k === 'unit'); save();
  });
  $('.rs-rows').addEventListener('click', function(e){
    var b = e.target.closest('.rs-del'); if (!b) return; var i = +b.closest('.rs-row').dataset.i;
    S.rows.splice(i, 1); paint(true); save(); NDT.say('원료 한 줄을 지웠어요');
  });
  $('.rs-add').addEventListener('click', function(){
    if (S.rows.length >= MAXR){ $('.rs-sum').textContent = '원료는 ' + MAXR + '줄까지예요.'; return; }
    S.rows.push({ n: '', v: '' }); paint(true); save(); var ins = root.querySelectorAll('.rs-n'); ins[ins.length - 1].focus();
  });
  $('.rs-pgo').addEventListener('click', function(){
    var T = NDT.parseTable($('.rs-pta').value), out = [], m = $('.rs-pmsg');
    T.forEach(function(row){
      var name = '', val = '';
      row.forEach(function(c){ if (!name && c && !isFinite(num(c))) name = c; else if (name && val === '' && isFinite(num(c))) val = c; });
      if (name && val !== '') out.push({ n: clean(name, MAXN), v: clean(val, 20) });
    });
    if (!out.length){ m.textContent = '원료 이름과 숫자가 있는 줄을 못 찾았어요. 「원료 · 값」 두 칸을 복사해 주세요.'; return; }
    S.rows = out.slice(0, MAXR); paint(true); save(); m.textContent = out.length + '줄을 넣었어요' + (out.length > MAXR ? ' (' + MAXR + '줄까지만)' : '') + '.'; $('.rs-pta').value = ''; NDT.say(m.textContent);
  });
  $('.rs-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.rs-fbw') }); });
  $('.rs-csv').addEventListener('click', function(){
    var C = calc(), rows = [['원료', '입력 값(' + (S.mode === 'pct' ? '%' : S.unit) + ')', '비율(%)', '만들 양(' + S.tunit + ')']];
    C.ok.forEach(function(r){ rows.push([r.n, r.v, Math.round(r.pct * 1e4) / 1e4, Math.round(r.out * Math.pow(10, S.dec)) / Math.pow(10, S.dec)]); });
    NDT.csv('배합비_' + (S.title || '제품').replace(/[\\\/:*?"<>|()]/g, '').trim() + '_' + NDT.dayKey() + '.csv', rows, { text: [0] });
  });
  $('.rs-print').addEventListener('click', function(){ NDT.print(root, '배합비 · ' + (S.title || '제품')); });
  $('.rs-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  paint(true); save();
});
