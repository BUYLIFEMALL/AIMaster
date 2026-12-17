/* 예비 원가 계산서 — 실제로 쓰는 최소 기능판
   배합비(원료 · 비율% 또는 사용량 kg)와 원료 단가표(원료 · 원/kg 또는 원/g)를 엑셀에서 붙여 넣으면 원료별 원료비 · kg당 원료비 · 수율 반영 kg당 원가 · 배치 원가
   단가표에 없는 원료는 빨갛게 따로 알려 줌(원가가 그만큼 낮게 나옴) · 결과 복사 · 엑셀(CSV) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 판매가·마진 판단은 하지 않음(단가·마진 계산기 몫) · 단가는 사용자가 넣은 값만 씀 */
NDT.register('recipe-cost', function(root, NDT){
  var store = NDT.store('recipe-cost');
  var MAXT = 20000;
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s원₩]/g, '').replace(/(%|kg|g)$/i, ''); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function key(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function f(x, d){ if (!isFinite(x)) return '—'; var p = Math.pow(10, d || 0); return (Math.round(x * p) / p).toLocaleString('ko-KR', { maximumFractionDigits: d || 0 }); }
  function sample(){
    return { title: '(예시) 돼지불고기 양념육', mode: 'pct', pu: 'kg', batch: '100', yld: '90', extra: '',
      recipe: ['원료\t비율(%)', '돼지고기\t60', '양파\t15', '간장\t10', '설탕\t5', '물엿\t5', '참기름\t2', '마늘\t2.5', '후추\t0.5'].join('\n'),
      price: ['원료\t단가(원/kg) — (예시) 가상 단가', '돼지고기\t9,000', '양파\t1,500', '간장\t3,000', '설탕\t1,200', '물엿\t1,800', '참기름\t15,000', '후추\t25,000'].join('\n') };
  }
  function load(){
    var s = store.get(null); if (!s || typeof s.recipe !== 'string') return sample();
    return { title: clean(s.title, 60), mode: s.mode === 'kg' ? 'kg' : 'pct', pu: s.pu === 'g' ? 'g' : 'kg', batch: clean(s.batch, 20), yld: clean(s.yld, 10), extra: clean(s.extra, 20),
      recipe: String(s.recipe).slice(0, MAXT), price: String(s.price || '').slice(0, MAXT) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.rc-note').textContent = saveOk ? '넣은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }
  function pairs(text){
    var out = [];
    NDT.parseTable(text).forEach(function(row, ri){
      var name = '', val = NaN, raw = '';
      for (var i = 0; i < row.length; i++){ var c = row[i]; if (!name){ if (c && !isFinite(num(c))) name = c; } else if (c !== ''){ raw = c; val = num(c); break; } }
      if (ri === 0 && !isFinite(val)) return;   // 첫 줄 제목(원료 · 비율)은 건너뜀
      if (name && raw !== '') out.push({ n: clean(name, 40), v: val, raw: raw });
    });
    return out;
  }

  root.innerHTML =
    '<div class="rc-top">' +
      '<label class="rc-f rc-ti"><span class="ndt-k">제품 이름</span><input class="ndt-in" data-k="title" maxlength="60" placeholder="예: 불고기 양념육"></label>' +
      '<label class="rc-f"><span class="ndt-k">배치 투입량(kg)</span><input class="ndt-in rc-num" data-k="batch" inputmode="decimal" maxlength="20"></label>' +
      '<label class="rc-f"><span class="ndt-k">수율(%)</span><input class="ndt-in rc-num" data-k="yld" inputmode="decimal" maxlength="10" placeholder="100"></label>' +
      '<label class="rc-f"><span class="ndt-k">kg당 더할 비용(원)</span><input class="ndt-in rc-num" data-k="extra" inputmode="decimal" maxlength="20" placeholder="포장·가공비"></label>' +
    '</div>' +
    '<div class="rc-two ndt-noprint">' +
      '<section class="rc-box"><div class="rc-bh"><h4>① 배합비</h4><select class="ndt-in" data-k="mode" aria-label="배합비 값"><option value="pct">비율(%)</option><option value="kg">사용량(kg)</option></select></div>' +
        '<textarea class="ndt-in rc-ta" data-k="recipe" rows="9" spellcheck="false" aria-label="배합비 표 — 엑셀에서 원료와 값 두 칸을 붙여 넣기"></textarea><p class="rc-cnt" data-c="recipe"></p></section>' +
      '<section class="rc-box"><div class="rc-bh"><h4>② 원료 단가표</h4><select class="ndt-in" data-k="pu" aria-label="단가 단위"><option value="kg">원/kg</option><option value="g">원/g</option></select></div>' +
        '<textarea class="ndt-in rc-ta" data-k="price" rows="9" spellcheck="false" aria-label="단가표 — 엑셀에서 원료와 단가 두 칸을 붙여 넣기"></textarea><p class="rc-cnt" data-c="price"></p></section>' +
    '</div>' +
    '<p class="ndt-muted rc-how ndt-noprint">엑셀에서 「원료 · 값」 두 칸을 골라 복사해 각 칸에 붙여 넣으세요. 원료 이름은 띄어쓰기·대소문자를 무시하고 맞춰요. 첫 줄 제목은 저절로 건너뛰어요.</p>' +
    '<div class="rc-miss" aria-live="polite"></div>' +
    '<div class="rc-tw"><table class="rc-t"><thead><tr><th>원료</th><th class="rc-r">비율(%)</th><th class="rc-r">단가(원/kg)</th><th class="rc-r">kg당 원료비</th><th class="rc-r">배치 원료비</th></tr></thead><tbody></tbody></table></div>' +
    '<div class="rc-sum" aria-live="polite"></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri rc-copy">결과 복사</button><button type="button" class="ndt-btn rc-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn rc-print">인쇄</button><button type="button" class="ndt-btn ghost rc-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rc-note ndt-noprint"></p><div class="rc-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calc(){
    var R = pairs(S.recipe), P = pairs(S.price), pm = {}, dupP = [];
    P.forEach(function(p){ if (!isFinite(p.v) || p.v < 0) return; var k = key(p.n); if (pm[k] != null && dupP.indexOf(p.n) < 0) dupP.push(p.n); pm[k] = S.pu === 'g' ? p.v * 1000 : p.v; });
    var good = R.filter(function(r){ return isFinite(r.v) && r.v >= 0; }), bad = R.length - good.length;
    var tot = good.reduce(function(a, r){ return a + r.v; }, 0);
    var batch = num(S.batch), yld = S.yld === '' ? 100 : num(S.yld), extra = S.extra === '' ? 0 : num(S.extra);
    var rows = good.map(function(r){
      var pct = S.mode === 'pct' ? r.v : (tot > 0 ? r.v / tot * 100 : NaN), pr = pm[key(r.n)];
      var share = S.mode === 'pct' ? r.v / 100 : (tot > 0 ? r.v / tot : NaN);
      return { n: r.n, pct: pct, pr: pr, perKg: pr != null ? share * pr : NaN, inBatch: pr != null && isFinite(batch) ? share * batch * pr : NaN, miss: pr == null };
    });
    var perKg = rows.reduce(function(a, r){ return a + (isFinite(r.perKg) ? r.perKg : 0); }, 0);
    return { rows: rows, miss: rows.filter(function(r){ return r.miss; }), tot: tot, bad: bad, dupP: dupP, perKg: perKg, batch: batch, yld: yld, extra: extra,
      costKg: isFinite(yld) && yld > 0 && isFinite(extra) ? perKg / (yld / 100) + extra : NaN, pN: Object.keys(pm).length };
  }
  function paint(full){
    ['title', 'batch', 'yld', 'extra', 'mode', 'pu'].forEach(function(k){ var el = $('[data-k="' + k + '"]'); if (el !== document.activeElement) el.value = S[k]; });
    if (full){ $('[data-k="recipe"]').value = S.recipe; $('[data-k="price"]').value = S.price; }
    var C = calc();
    $('[data-c="recipe"]').textContent = '원료 ' + C.rows.length + '줄' + (C.bad ? ' · 숫자로 못 읽은 줄 ' + C.bad + '개' : '') + (S.mode === 'pct' && C.rows.length ? ' · 비율 합 ' + f(C.tot, 3) + '%' : '');
    $('[data-c="price"]').textContent = '단가 ' + C.pN + '개' + (C.dupP.length ? ' · 같은 원료가 두 번: ' + C.dupP.slice(0, 3).join(', ') + ' (아래 줄 값을 씀)' : '');
    var w = [];
    if (C.miss.length) w.push('<b>단가표에 없는 원료 ' + C.miss.length + '개</b>: ' + C.miss.map(function(r){ return NDT.esc(r.n); }).join(', ') + ' — 이 원료비는 빠져서 원가가 그만큼 낮게 나와요. 단가를 넣어 주세요.');
    if (S.mode === 'pct' && C.rows.length && Math.abs(C.tot - 100) > 1e-6) w.push('비율 합이 ' + f(C.tot, 3) + '%예요(100%가 아님) — 확인 필요');
    if (!(isFinite(C.yld) && C.yld > 0 && C.yld <= 200)) w.push('수율을 숫자로 넣어 주세요(예: 90)');
    $('.rc-miss').innerHTML = w.map(function(x){ return '<p>' + x + '</p>'; }).join('');
    root.querySelector('.rc-t tbody').innerHTML = C.rows.map(function(r){
      return '<tr' + (r.miss ? ' class="rc-mr"' : '') + '><td>' + NDT.esc(r.n) + '</td><td class="rc-r">' + f(r.pct, 2) + '</td><td class="rc-r">' + (r.miss ? '<span class="rc-x">단가표에 없음</span>' : f(r.pr, 2)) + '</td><td class="rc-r">' + f(r.perKg, 1) + '</td><td class="rc-r">' + f(r.inBatch) + '</td></tr>';
    }).join('') || '<tr><td colspan="5" class="rc-none">배합비를 붙여 넣으면 여기에 계산돼요.</td></tr>';
    var ok = C.rows.length > 0, b = isFinite(C.batch) && C.batch > 0, yl = isFinite(C.yld) && C.yld > 0;
    $('.rc-sum').innerHTML = ok ? '<dl>' +
      '<div><dt>kg당 원료비(투입 기준)</dt><dd>' + f(C.perKg, 1) + '원</dd></div>' +
      '<div class="rc-big"><dt>완제품 kg당 예비 원가</dt><dd>' + (yl ? f(C.costKg, 1) + '원' : '—') + '</dd></div>' +
      (b ? '<div><dt>배치 원료비(' + f(C.batch, 2) + 'kg 투입)</dt><dd>' + f(C.perKg * C.batch) + '원</dd></div><div><dt>완제품 양(수율 ' + f(C.yld, 1) + '%)</dt><dd>' + (yl ? f(C.batch * C.yld / 100, 2) + 'kg' : '—') + '</dd></div>' : '') +
      '</dl><p class="rc-s">' + (C.miss.length ? '<span class="rc-x">빠진 단가 ' + C.miss.length + '개가 있어 아직 확정 값이 아니에요.</span> ' : '') + '계산: 원료비 합 ÷ 수율' + (C.extra ? ' + kg당 더할 비용 ' + f(C.extra) + '원' : '') + '. 인건비·경비 등 넣지 않은 비용은 빠져 있어요.</p>' : '';
    $('.rc-copy').disabled = !ok; $('.rc-csv').disabled = !ok; $('.rc-print').disabled = !ok;
  }
  function text(){
    var C = calc(), L = ['[예비 원가] ' + (S.title || '제품') + (isFinite(C.batch) ? ' · 배치 ' + f(C.batch, 2) + 'kg' : '') + ' · 수율 ' + f(C.yld, 1) + '%'];
    C.rows.forEach(function(r){ L.push('- ' + r.n + ' ' + f(r.pct, 2) + '% × ' + (r.miss ? '단가 없음' : f(r.pr, 2) + '원/kg') + ' = ' + (r.miss ? '?' : f(r.perKg, 1) + '원') ); });
    L.push('kg당 원료비 ' + f(C.perKg, 1) + '원 · 완제품 kg당 예비 원가 ' + f(C.costKg, 1) + '원' + (isFinite(C.batch) ? ' · 배치 원료비 ' + f(C.perKg * C.batch) + '원' : ''));
    if (C.miss.length) L.push('※ 단가표에 없는 원료: ' + C.miss.map(function(r){ return r.n; }).join(', ') + ' (원가에서 빠짐 — 확인 필요)');
    return L.join('\n');
  }
  root.addEventListener('input', function(e){
    var t = e.target, k = t.dataset.k; if (!k || t.tagName === 'SELECT') return;
    S[k] = t.tagName === 'TEXTAREA' ? t.value.slice(0, MAXT) : clean(t.value, k === 'title' ? 60 : 20); paint(); save();
  });
  root.addEventListener('change', function(e){ var t = e.target, k = t.dataset.k; if (k && t.tagName === 'SELECT'){ S[k] = t.value; paint(); save(); } });
  $('.rc-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.rc-fbw') }); });
  $('.rc-csv').addEventListener('click', function(){
    var C = calc(), rows = [['원료', '비율(%)', '단가(원/kg)', 'kg당 원료비(원)', '배치 원료비(원)', '비고']];
    C.rows.forEach(function(r){ rows.push([r.n, Math.round(r.pct * 1e4) / 1e4, r.miss ? '' : r.pr, isFinite(r.perKg) ? Math.round(r.perKg * 10) / 10 : '', isFinite(r.inBatch) ? Math.round(r.inBatch) : '', r.miss ? '단가표에 없음' : '']); });
    rows.push([]); rows.push(['kg당 원료비', '', '', Math.round(C.perKg * 10) / 10]); rows.push(['수율(%)', C.yld]); rows.push(['완제품 kg당 예비 원가', '', '', isFinite(C.costKg) ? Math.round(C.costKg * 10) / 10 : '']);
    NDT.csv('예비원가_' + (S.title || '제품').replace(/[\\\/:*?"<>|()]/g, '').trim() + '_' + NDT.dayKey() + '.csv', rows, { text: [0] });
  });
  $('.rc-print').addEventListener('click', function(){ NDT.print(root, '예비 원가 계산서 · ' + (S.title || '제품')); });
  $('.rc-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  paint(true); save();
});
