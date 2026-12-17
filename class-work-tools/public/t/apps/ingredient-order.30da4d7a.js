/* 원재료명 순서 정리기 — 실제로 쓰는 최소 기능판
   원료 · 사용량 · (복합원재료면) 괄호 안에 넣을 원료 → 많이 쓴 순서로 줄 세워 한 줄 글로 · 같은 양이면 「순서 확인」 표시
   비율(%) 함께 보기 · 글 복사 · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 표시 기준(생략·함량 표시·알레르기 표시 등)은 법령·담당자 확인 — 도구는 순서 정리만. 괄호 안 순서는 적은 그대로 */
NDT.register('ingredient-order', function(root, NDT){
  var store = NDT.store('ingredient-order');
  var MAXR = 60, MAXN = 40, MAXS = 160;
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/(%|kg|g)$/i, ''); if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function f(x, d){ if (!isFinite(x)) return '—'; var p = Math.pow(10, d); return (Math.round(x * p) / p).toLocaleString('ko-KR', { maximumFractionDigits: d }); }
  function sample(){
    return { title: '(예시) 매콤 볶음 소스', unit: 'g', sep: ', ', pct: false, rows: [
      ['설탕', '180', ''], ['정제수', '320', ''], ['(예시) 양조간장', '150', '탈지대두, 소맥, 정제염'], ['고춧가루', '60', ''],
      ['물엿', '150', ''], ['마늘', '60', ''], ['(예시) 혼합 향신료', '20', '후추, 생강분말, 양파분말'], ['참기름', '10', '']
    ].map(function(r){ return { n: r[0], v: r[1], s: r[2] }; }) };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.rows)) return sample();
    return { title: clean(s.title, 60), unit: ['g', 'kg', '%'].indexOf(s.unit) >= 0 ? s.unit : 'g', sep: s.sep === '·' ? '·' : ', ', pct: !!s.pct,
      rows: s.rows.slice(0, MAXR).map(function(r){ return { n: clean(r && r.n, MAXN), v: clean(r && r.v, 20), s: clean(r && r.s, MAXS) }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.io-note').textContent = saveOk ? '넣은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 결과 글을 복사해 두세요.'; }

  root.innerHTML =
    '<div class="io-top ndt-noprint"><label class="io-f io-ti"><span class="ndt-k">제품 이름</span><input class="ndt-in" data-k="title" maxlength="60" placeholder="예: 볶음 소스"></label>' +
      '<label class="io-f"><span class="ndt-k">사용량 단위</span><select class="ndt-in" data-k="unit"><option value="g">g</option><option value="kg">kg</option><option value="%">%</option></select></label></div>' +
    '<div class="io-head ndt-noprint" aria-hidden="true"><span></span><span>원료 이름</span><span>사용량</span><span>복합원재료면 괄호 안 원료(쉼표로)</span><span></span></div>' +
    '<div class="io-rows ndt-noprint" role="list"></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm io-add">＋ 원료 더하기</button></div>' +
    '<section class="io-out"><div class="io-oh"><h4>많이 쓴 순서</h4><label class="io-ck ndt-noprint"><input type="checkbox" data-k="pct"> 비율(%) 붙이기</label>' +
      '<span class="ndt-noprint io-sepw"><select class="ndt-in io-sep" data-k="sep" aria-label="구분 기호"><option value=", ">쉼표(, )로 잇기</option><option value="·">가운뎃점(·)으로 잇기</option></select></span></div>' +
      '<ol class="io-ol"></ol><p class="io-text" aria-live="polite"></p><p class="io-chk" aria-live="polite"></p></section>' +
    '<p class="ndt-muted io-law">순서만 정리해요. 표시를 줄이거나 빼는 기준, 함량·알레르기 표시는 관련 법령과 담당자 확인이 필요해요. 괄호 안 원료 순서는 적은 그대로 붙어요(많이 쓴 순으로 적어 주세요).</p>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri io-copy">원재료명 글 복사</button><button type="button" class="ndt-btn io-print">인쇄</button><button type="button" class="ndt-btn ghost io-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted io-note ndt-noprint"></p><div class="io-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calc(){
    var list = S.rows.map(function(r, i){ return { n: r.n, v: num(r.v), s: r.s, i: i }; }).filter(function(r){ return r.n && isFinite(r.v) && r.v > 0; });
    var tot = list.reduce(function(a, r){ return a + r.v; }, 0);
    list.sort(function(a, b){ return b.v - a.v || a.i - b.i; });
    list.forEach(function(r, k){ r.pct = tot > 0 ? r.v / tot * 100 : NaN; r.tie = list.some(function(o){ return o !== r && o.v === r.v; }); });
    var bad = S.rows.filter(function(r){ return (r.n || r.v) && !(r.n && isFinite(num(r.v)) && num(r.v) > 0); }).length;
    return { list: list, tot: tot, bad: bad };
  }
  function label(r){
    var subs = r.s ? r.s.split(/[,，、]/).map(function(x){ return x.trim(); }).filter(Boolean) : [];
    return r.n + (subs.length ? '(' + subs.join(', ') + ')' : '') + (S.pct ? ' ' + f(r.pct, 1) + '%' : '');
  }
  function line(C){ return C.list.map(label).join(S.sep === '·' ? '·' : ', '); }
  function paintRows(){
    $('.io-rows').innerHTML = S.rows.map(function(r, i){
      var bad = r.v !== '' && !(isFinite(num(r.v)) && num(r.v) > 0);
      return '<div class="io-row" role="listitem" data-i="' + i + '"><span class="io-no">' + (i + 1) + '</span>' +
        '<input class="ndt-in" data-r="n" maxlength="' + MAXN + '" value="' + NDT.esc(r.n) + '" placeholder="원료 이름" aria-label="' + (i + 1) + '번 원료 이름">' +
        '<input class="ndt-in io-v' + (bad ? ' io-bad' : '') + '" data-r="v" inputmode="decimal" maxlength="20" value="' + NDT.esc(r.v) + '" placeholder="' + S.unit + '" aria-label="' + (i + 1) + '번 사용량">' +
        '<input class="ndt-in io-s" data-r="s" maxlength="' + MAXS + '" value="' + NDT.esc(r.s) + '" placeholder="없으면 비움" aria-label="' + (i + 1) + '번 괄호 안 원료">' +
        '<button type="button" class="ndt-btn sm ghost io-del" aria-label="' + (i + 1) + '번 원료 지우기">✕</button></div>';
    }).join('') || '<p class="io-none">원료가 없어요. 「＋ 원료 더하기」를 누르세요.</p>';
  }
  function paint(full){
    if (full) paintRows();
    ['title', 'unit', 'sep'].forEach(function(k){ var el = $('[data-k="' + k + '"]'); if (el !== document.activeElement) el.value = S[k]; });
    $('[data-k="pct"]').checked = S.pct;
    root.querySelectorAll('.io-row').forEach(function(el){ var v = S.rows[+el.dataset.i].v; el.querySelector('.io-v').classList.toggle('io-bad', v !== '' && !(isFinite(num(v)) && num(v) > 0)); });
    var C = calc();
    $('.io-ol').innerHTML = C.list.map(function(r){
      return '<li><b>' + NDT.esc(r.n) + '</b>' + (r.s ? ' <span class="io-sub">(' + NDT.esc(r.s) + ')</span>' : '') + ' <span class="io-amt">' + f(r.v, 3) + S.unit + ' · ' + f(r.pct, 1) + '%</span>' + (r.tie ? ' <span class="io-tie">같은 양 — 순서 확인</span>' : '') + '</li>';
    }).join('');
    $('.io-text').textContent = C.list.length ? line(C) : '원료와 사용량을 넣으면 여기에 원재료명 글이 만들어져요.';
    var chk = [];
    var ties = C.list.filter(function(r){ return r.tie; }).length;
    if (ties) chk.push('같은 양인 원료 ' + ties + '개는 적은 순서대로 두었어요 — 순서 확인 필요');
    if (C.bad) chk.push('사용량을 숫자로 못 읽은 줄 ' + C.bad + '개(빨간 칸)는 뺐어요');
    if (S.unit === '%' && C.list.length && Math.abs(C.tot - 100) > 1e-6) chk.push('비율 합이 ' + f(C.tot, 3) + '%예요 — 확인 필요');
    $('.io-chk').textContent = chk.join(' · ');
    $('.io-copy').disabled = !C.list.length; $('.io-print').disabled = !C.list.length;
  }
  root.addEventListener('input', function(e){
    var t = e.target, k = t.dataset.k, r = t.dataset.r;
    if (k === 'title'){ S.title = clean(t.value, 60); save(); return; }
    if (r){ var i = +t.closest('.io-row').dataset.i; S.rows[i][r] = clean(t.value, r === 'n' ? MAXN : r === 'v' ? 20 : MAXS); paint(); save(); }
  });
  root.addEventListener('change', function(e){
    var t = e.target, k = t.dataset.k; if (!k || k === 'title') return;
    if (k === 'pct') S.pct = t.checked; else S[k] = t.value;
    paint(k === 'unit'); save();
  });
  $('.io-rows').addEventListener('click', function(e){ var b = e.target.closest('.io-del'); if (!b) return; S.rows.splice(+b.closest('.io-row').dataset.i, 1); paint(true); save(); NDT.say('원료 한 줄을 지웠어요'); });
  $('.io-add').addEventListener('click', function(){
    if (S.rows.length >= MAXR) return;
    S.rows.push({ n: '', v: '', s: '' }); paint(true); save(); var ins = root.querySelectorAll('.io-row [data-r="n"]'); ins[ins.length - 1].focus();
  });
  $('.io-copy').addEventListener('click', function(){ NDT.copy(line(calc()), { btn: this, fallbackParent: $('.io-fbw') }); });
  $('.io-print').addEventListener('click', function(){ NDT.print(root, '원재료명 · ' + (S.title || '제품')); });
  $('.io-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  $('[data-k="title"]').value = S.title;
  paint(true); save();
});
