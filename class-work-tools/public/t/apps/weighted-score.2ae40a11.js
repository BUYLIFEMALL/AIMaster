/* 가중치 점수표 — 실제로 쓰는 최소 기능판
   후보(업체·상품·안) 2~8개 × 기준 1~12개(중요도) × 점수(1~5점 또는 1~10점)
   100점 만점 환산 = Σ(중요도×점수) ÷ (Σ중요도 × 만점) × 100 · 순위(같은 점수는 같은 순위) · 후보마다 강한 기준·약한 기준(그 기준 후보 평균과 비교)
   빈 칸은 0점으로 세고 「확인 필요」 · 결정은 사람이 — 도구는 순위와 근거만 · 요약 복사 · 인쇄 · 내 브라우저 저장 */
NDT.register('weighted-score', function(root, NDT){
  var store = NDT.store('weighted-score');
  var MAXK = 8, MAXC = 12;
  function sample(){
    var K = ['(예시) 가람포장', '(예시) 나래팩', '(예시) 다온패키지'].map(function(n){ return { id: NDT.uid(), n: n }; });
    var C = [['단가', '5', [3, 5, 4]], ['품질(불량률)', '4', [5, 3, 4]], ['납기 지키기', '3', [4, 3, 5]], ['최소 주문량', '2', [2, 5, 3]], ['소통·대응 속도', '2', [5, 2, 4]]];
    var sc = {}, crit = C.map(function(c){ var id = NDT.uid(); sc[id] = {}; K.forEach(function(k, i){ sc[id][k.id] = String(c[2][i]); }); return { id: id, n: '(예시) ' + c[0], w: c[1] }; });
    return { title: '(예시) 포장재 업체 고르기', cands: K, crit: crit, sc: sc, max: 5 };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.cands) || !Array.isArray(s.crit)) return sample();
    var ok = function(x){ return /^[a-z0-9]{4,24}$/.test(String(x)); };
    var cands = s.cands.filter(function(x){ return x && ok(x.id); }).slice(0, MAXK).map(function(x){ return { id: x.id, n: String(x.n || '').slice(0, 30) }; });
    var crit = s.crit.filter(function(x){ return x && ok(x.id); }).slice(0, MAXC).map(function(x){ return { id: x.id, n: String(x.n || '').slice(0, 40), w: String(x.w == null ? '' : x.w).slice(0, 5) }; });
    var sc = {}; crit.forEach(function(c){ sc[c.id] = {}; cands.forEach(function(k){ var v = s.sc && s.sc[c.id] ? s.sc[c.id][k.id] : ''; sc[c.id][k.id] = String(v == null ? '' : v).slice(0, 4); }); });
    return { title: String(s.title || '').slice(0, 50), cands: cands, crit: crit, sc: sc, max: s.max === 10 ? 10 : 5 };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.ws-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 점수표는 판단을 돕는 근거예요 — 최종 결정은 사람이 해요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }
  function num(s){ var t = String(s == null ? '' : s).replace(/\s/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function r1(x){ return (Math.round(x * 10) / 10).toFixed(1); }

  function calc(){
    var W = 0, miss = 0, bad = 0, wBad = 0;
    S.crit.forEach(function(c){ var w = num(c.w); if (!(w > 0)){ wBad++; c._w = 0; } else { c._w = w; W += w; } });
    var res = S.cands.map(function(k){ return { id: k.id, n: k.n || '(이름 없음)', sum: 0, per: [] }; });
    S.crit.forEach(function(c){
      var vals = res.map(function(r){ var v = num(S.sc[c.id][r.id]); if (S.sc[c.id][r.id] === '' || S.sc[c.id][r.id] == null){ miss++; v = 0; } else if (!(v >= 0 && v <= S.max)){ bad++; v = 0; } return v; });
      var avg = vals.reduce(function(a, b){ return a + b; }, 0) / (vals.length || 1);
      res.forEach(function(r, i){ r.sum += c._w * vals[i]; r.per.push({ c: c, v: vals[i], d: (vals[i] - avg) * c._w }); });
    });
    res.forEach(function(r){
      r.score = W ? r.sum / (W * S.max) * 100 : 0;
      var per = r.per.filter(function(x){ return x.c._w > 0; }), hi = per.slice().sort(function(a, b){ return b.d - a.d; })[0], lo = per.slice().sort(function(a, b){ return a.d - b.d; })[0];
      r.strong = hi && hi.d > 1e-9 ? hi.c.n : ''; r.weak = lo && lo.d < -1e-9 ? lo.c.n : '';
    });
    var sorted = res.slice().sort(function(a, b){ return b.score - a.score; });
    sorted.forEach(function(r, i){ r.rank = i && Math.abs(r.score - sorted[i - 1].score) < 1e-9 ? sorted[i - 1].rank : i + 1; });
    return { res: res, sorted: sorted, W: W, miss: miss, bad: bad, wBad: wBad };
  }

  root.innerHTML =
    '<div class="ws-top"><label class="ws-title"><span class="ndt-k">무엇을 고르나요?</span><input class="ndt-in ws-tin" maxlength="50" placeholder="예: 포장재 업체 고르기"></label>' +
      '<label class="ws-maxl ndt-noprint"><span class="ndt-k">점수 범위</span><select class="ndt-in ws-max"><option value="5">1~5점</option><option value="10">1~10점</option></select></label></div>' +
    '<p class="ndt-muted ws-swipe ndt-noprint">표를 옆으로 밀면 후보가 더 보여요.</p><div class="ws-tw"><table class="ws-t"><thead></thead><tbody></tbody><tfoot></tfoot></table></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm ws-addk">+ 후보 더하기</button><button type="button" class="ndt-btn sm ws-addc">+ 기준 더하기</button><span class="ndt-muted ws-hint">중요도는 1~5처럼 숫자로 — 클수록 중요해요.</span></div>' +
    '<p class="ws-warn" aria-live="polite"></p>' +
    '<div class="ws-res" aria-live="polite"></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ws-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ws-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ws-clr">점수만 비우기</button>' +
      '<button type="button" class="ndt-btn ghost ws-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ws-note ndt-noprint"></p><div class="ws-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function build(){
    $('.ws-tin').value = S.title; $('.ws-max').value = String(S.max);
    var th = '<tr><th class="ws-cn">기준</th><th class="ws-w">중요도</th>' + S.cands.map(function(k){
      return '<th class="ws-k"><div class="ws-kh"><input class="ndt-in ws-kin" data-k="' + k.id + '" maxlength="30" value="' + NDT.esc(k.n) + '" placeholder="후보 이름" aria-label="후보 이름">' +
        '<button type="button" class="ndt-btn sm ghost ws-delk ndt-noprint" data-k="' + k.id + '" aria-label="이 후보 지우기">✕</button></div></th>';
    }).join('') + '</tr>';
    $('.ws-t thead').innerHTML = th;
    $('.ws-t tbody').innerHTML = S.crit.map(function(c){
      return '<tr data-c="' + c.id + '"><td class="ws-cn"><div class="ws-ch"><input class="ndt-in ws-cin" maxlength="40" value="' + NDT.esc(c.n) + '" placeholder="기준 이름" aria-label="기준 이름">' +
        '<button type="button" class="ndt-btn sm ghost ws-delc ndt-noprint" aria-label="이 기준 지우기">✕</button></div><span class="ws-share"></span></td>' +
        '<td class="ws-w"><input class="ndt-in ws-win" inputmode="decimal" maxlength="5" value="' + NDT.esc(c.w) + '" aria-label="중요도"></td>' +
        S.cands.map(function(k){ return '<td class="ws-k"><input class="ndt-in ws-sin" data-k="' + k.id + '" inputmode="decimal" maxlength="4" value="' + NDT.esc(S.sc[c.id][k.id]) + '" aria-label="점수"></td>'; }).join('') + '</tr>';
    }).join('');
    $('.ws-addk').disabled = S.cands.length >= MAXK; $('.ws-addc').disabled = S.crit.length >= MAXC;
    out();
  }
  function out(){
    var R = calc(), warn = [];
    $('.ws-t tfoot').innerHTML = '<tr><td class="ws-cn">100점 만점</td><td class="ws-w">' + (R.W ? '' : '—') + '</td>' + R.res.map(function(r){ return '<td class="ws-k ws-sum' + (r.rank === 1 && R.W ? ' ws-top1' : '') + '"><b>' + r1(r.score) + '</b><small>' + r.rank + '위</small></td>'; }).join('') + '</tr>';
    S.crit.forEach(function(c){ var tr = root.querySelector('tr[data-c="' + c.id + '"]'); if (!tr) return; tr.querySelector('.ws-share').textContent = R.W && c._w ? '비중 ' + Math.round(c._w / R.W * 100) + '%' : '';
      S.cands.forEach(function(k){ var i = tr.querySelector('.ws-sin[data-k="' + k.id + '"]'), v = S.sc[c.id][k.id], n = num(v); i.classList.toggle('ws-bad', v !== '' && !(n >= 0 && n <= S.max)); i.classList.toggle('ws-miss', v === ''); });
      tr.querySelector('.ws-win').classList.toggle('ws-bad', !(num(c.w) > 0)); });
    if (S.cands.length < 2) warn.push('후보를 2개 이상 넣어 주세요');
    if (!S.crit.length) warn.push('기준을 1개 이상 넣어 주세요');
    if (R.miss) warn.push('빈 점수 칸 ' + R.miss + '개는 0점으로 셌어요(확인 필요)');
    if (R.bad) warn.push('0~' + S.max + '점을 벗어난 칸 ' + R.bad + '개는 0점으로 셌어요');
    if (R.wBad) warn.push('중요도가 비었거나 0인 기준 ' + R.wBad + '개는 계산에서 뺐어요');
    var top = R.sorted.filter(function(r){ return r.rank === 1; });
    if (R.W && top.length > 1) warn.push('1위가 ' + top.length + '곳 같은 점수예요 — 사람이 따져 볼 차례예요');
    else if (R.W && R.sorted.length > 1 && R.sorted[0].score - R.sorted[1].score < 3) warn.push('1·2위 차이가 3점 안쪽이에요 — 점수 하나로 순위가 바뀔 수 있어요');
    $('.ws-warn').textContent = warn.join(' · '); $('.ws-warn').hidden = !warn.length;
    $('.ws-res').innerHTML = R.W && S.cands.length ? '<p class="ws-lead"><b>' + NDT.esc(R.sorted[0].n) + '</b> ' + r1(R.sorted[0].score) + '점으로 1위' + (R.sorted[1] ? ' · 2위 ' + NDT.esc(R.sorted[1].n) + ' ' + r1(R.sorted[1].score) + '점' : '') + '</p>' + R.sorted.map(function(r){
      return '<div class="ws-bar"><span class="ws-bn">' + r.rank + '위 ' + NDT.esc(r.n) + '</span><span class="ws-bb" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, r.score)).toFixed(1) + '%"></i></span><span class="ws-bs">' + r1(r.score) + '점</span>' +
        '<span class="ws-sw">' + (r.strong ? '강점 ' + NDT.esc(r.strong.replace(/^\(예시\)\s*/, '')) : '') + (r.strong && r.weak ? ' · ' : '') + (r.weak ? '약점 ' + NDT.esc(r.weak.replace(/^\(예시\)\s*/, '')) : '') + (!r.strong && !r.weak ? '기준마다 고른 편' : '') + '</span></div>';
    }).join('') : '';
    var none = !R.W || S.cands.length < 1; $('.ws-copy').disabled = none; $('.ws-print').disabled = none;
    return R;
  }
  function summary(){
    var R = calc(), L = ['[가중치 점수표] ' + (S.title || '후보 비교') + ' · ' + S.max + '점 척도'];
    L.push('기준(중요도): ' + S.crit.filter(function(c){ return c._w > 0; }).map(function(c){ return c.n + ' ' + c.w + (R.W ? '(' + Math.round(c._w / R.W * 100) + '%)' : ''); }).join(' · '));
    R.sorted.forEach(function(r){ L.push(r.rank + '위 ' + r.n + ' ' + r1(r.score) + '점' + (r.strong ? ' · 강점 ' + r.strong : '') + (r.weak ? ' · 약점 ' + r.weak : '')); });
    if (R.miss) L.push('※ 빈 점수 칸 ' + R.miss + '개는 0점으로 셈(확인 필요)');
    L.push('※ 점수는 판단 근거예요. 최종 결정은 담당자가 해요.');
    return L.join('\n');
  }

  root.addEventListener('input', function(e){
    var t = e.target, tr = t.closest('tr[data-c]'), c = tr ? S.crit.filter(function(x){ return x.id === tr.dataset.c; })[0] : null;
    if (t.classList.contains('ws-tin')) S.title = t.value.slice(0, 50);
    else if (t.classList.contains('ws-kin')){ var k = S.cands.filter(function(x){ return x.id === t.dataset.k; })[0]; if (k) k.n = t.value.slice(0, 30); }
    else if (c && t.classList.contains('ws-cin')) c.n = t.value.slice(0, 40);
    else if (c && t.classList.contains('ws-win')) c.w = t.value.replace(/[^\d.]/g, '').slice(0, 5);
    else if (c && t.classList.contains('ws-sin')) S.sc[c.id][t.dataset.k] = t.value.replace(/[^\d.]/g, '').slice(0, 4);
    else return;
    out(); save();
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest('.ws-delk, .ws-delc'); if (!b) return;
    if (b.classList.contains('ws-delk')){ var id = b.dataset.k; NDT.confirm2(b, '지우기', function(){ S.cands = S.cands.filter(function(x){ return x.id !== id; }); S.crit.forEach(function(c){ delete S.sc[c.id][id]; }); build(); save(); }); }
    else { var cid = b.closest('tr').dataset.c; NDT.confirm2(b, '지우기', function(){ S.crit = S.crit.filter(function(x){ return x.id !== cid; }); delete S.sc[cid]; build(); save(); }); }
  });
  $('.ws-max').addEventListener('change', function(){ S.max = this.value === '10' ? 10 : 5; out(); save(); });
  $('.ws-addk').addEventListener('click', function(){ if (S.cands.length >= MAXK) return; var k = { id: NDT.uid(), n: '' }; S.cands.push(k); S.crit.forEach(function(c){ S.sc[c.id][k.id] = ''; }); build(); save(); var i = root.querySelector('.ws-kin[data-k="' + k.id + '"]'); if (i) i.focus(); });
  $('.ws-addc').addEventListener('click', function(){ if (S.crit.length >= MAXC) return; var c = { id: NDT.uid(), n: '', w: '3' }; S.crit.push(c); S.sc[c.id] = {}; S.cands.forEach(function(k){ S.sc[c.id][k.id] = ''; }); build(); save(); var i = root.querySelector('tr[data-c="' + c.id + '"] .ws-cin'); if (i) i.focus(); });
  $('.ws-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ws-fbw') }); });
  $('.ws-print').addEventListener('click', function(){ NDT.print(root, '가중치 점수표 · ' + (S.title || '후보 비교')); });
  $('.ws-clr').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.crit.forEach(function(c){ S.cands.forEach(function(k){ S.sc[c.id][k.id] = ''; }); }); build(); save(); }); });
  $('.ws-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; build(); save(); }); });
  store.onChange(function(){ S = load(); build(); });

  build(); save();
});
