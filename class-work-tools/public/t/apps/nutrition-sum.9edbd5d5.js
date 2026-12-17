/* 영양성분 합산기 — 실제로 쓰는 최소 기능판
   엑셀에서 「원료 · 배합비 · 영양 항목들(100g당)」 표를 붙여 넣으면 제품 100g당 값(= 원료 영양값 × 배합비의 합)과 1회 제공량당 값
   가열 뒤 남는 무게(%)로 나눠 농축 반영 · 항목마다 가장 많이 준 원료 · 빈 칸은 0으로 치지 않고 「확인 필요」 표시
   ⛔ 분석값이 아닌 추정 — 영양값은 사용자가 넣은 값만 씀(도구에 영양 자료 없음) · 표시 여부·반올림 규칙은 사람이 확인 */
NDT.register('nutrition-sum', function(root, NDT){
  var store = NDT.store('nutrition-sum');
  var MAXT = 30000, MAXC = 16;
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/(%|kcal|mg|g)$/i, ''); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function f(x, d){ if (!isFinite(x)) return '—'; var p = Math.pow(10, d); return (Math.round(x * p) / p).toLocaleString('ko-KR', { maximumFractionDigits: d }); }
  function sample(){
    return { title: '(예시) 버터 쿠키', mode: 'pct', yld: '90', serv: '30',
      table: ['원료\t배합비(%)\t열량(kcal)\t탄수화물(g)\t당류(g)\t단백질(g)\t지방(g)\t나트륨(mg)',
        '(예시) 곡물 가루\t50\t350\t75\t1\t10\t1\t2', '(예시) 설탕류\t20\t400\t100\t100\t0\t0\t0', '(예시) 유지\t20\t900\t0\t0\t0\t100\t0',
        '(예시) 달걀물\t9\t150\t1\t1\t12\t10\t140', '(예시) 소금\t1\t0\t0\t0\t0\t0\t39000'].join('\n') };
  }
  function load(){
    var s = store.get(null); if (!s || typeof s.table !== 'string') return sample();
    return { title: clean(s.title, 60), mode: s.mode === 'wt' ? 'wt' : 'pct', yld: clean(s.yld, 10), serv: clean(s.serv, 10), table: String(s.table).slice(0, MAXT) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.ns-note').textContent = saveOk ? '넣은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  root.innerHTML =
    '<p class="ns-warn">분석값이 아닌 <b>추정값</b>이에요. 원료마다 넣은 100g당 영양값 × 배합비를 더한 값이라 실제 분석과 다를 수 있어요. 표시에 쓰기 전 확인 필요.</p>' +
    '<div class="ns-top">' +
      '<label class="ns-f ns-ti"><span class="ndt-k">제품 이름</span><input class="ndt-in" data-k="title" maxlength="60" placeholder="예: 버터 쿠키"></label>' +
      '<label class="ns-f"><span class="ndt-k">배합비 값</span><select class="ndt-in" data-k="mode"><option value="pct">비율(%)</option><option value="wt">사용량(무게)</option></select></label>' +
      '<label class="ns-f"><span class="ndt-k">가열 뒤 남는 무게(%)</span><input class="ndt-in ns-num" data-k="yld" inputmode="decimal" maxlength="10" placeholder="100"></label>' +
      '<label class="ns-f"><span class="ndt-k">1회 제공량(g)</span><input class="ndt-in ns-num" data-k="serv" inputmode="decimal" maxlength="10" placeholder="예: 30"></label>' +
    '</div>' +
    '<label class="ns-f ndt-noprint"><span class="ndt-k">원료표 — 첫 줄 = 칸 이름(원료 · 배합비 · 영양 항목들, 원료 100g당 값)</span>' +
      '<textarea class="ndt-in ns-ta" data-k="table" rows="7" spellcheck="false"></textarea></label>' +
    '<p class="ns-msg" aria-live="polite"></p>' +
    '<div class="ns-tw"><table class="ns-t"><thead><tr><th>영양 항목</th><th class="ns-r">제품 100g당</th><th class="ns-r ns-sh">1회 제공량당</th><th>가장 많이 준 원료</th></tr></thead><tbody></tbody></table></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri ns-copy">결과 복사</button><button type="button" class="ndt-btn ns-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn ns-print">인쇄</button><button type="button" class="ndt-btn ghost ns-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ns-note ndt-noprint"></p><div class="ns-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calc(){
    var T = NDT.parseTable(S.table), res = { ok: false, msg: '' };
    if (!T.length){ res.msg = '원료표를 붙여 넣어 주세요.'; return res; }
    var head = T[0];
    if (head.length < 3){ res.msg = '칸이 3개 이상 필요해요(원료 · 배합비 · 영양 항목). 엑셀에서 여러 칸을 함께 복사해 주세요.'; return res; }
    if (isFinite(num(head[1]))){ res.msg = '첫 줄에 칸 이름을 넣어 주세요(예: 원료 · 배합비(%) · 열량(kcal) · 나트륨(mg)).'; return res; }
    var cols = head.slice(2, 2 + MAXC).map(function(h, i){ return clean(h, 30) || ('항목 ' + (i + 1)); });
    var rows = T.slice(1).map(function(r){ return { n: clean(r[0], 40), w: num(r[1]), v: cols.map(function(_, j){ return num(r[j + 2]); }), raw: cols.map(function(_, j){ return r[j + 2] == null ? '' : String(r[j + 2]); }) }; })
      .filter(function(r){ return r.n; });
    var badW = rows.filter(function(r){ return !(isFinite(r.w) && r.w >= 0); });
    rows = rows.filter(function(r){ return isFinite(r.w) && r.w >= 0; });
    var tot = rows.reduce(function(a, r){ return a + r.w; }, 0);
    if (!rows.length || !(tot > 0)){ res.msg = '배합비 칸(둘째 칸)에 숫자가 있는 원료가 없어요.'; return res; }
    var yld = S.yld === '' ? 100 : num(S.yld), serv = num(S.serv);
    var div = isFinite(yld) && yld > 0 ? yld / 100 : NaN;
    var out = cols.map(function(c, j){
      var sum = 0, miss = [], top = null, topV = -1;
      rows.forEach(function(r){
        var share = S.mode === 'pct' ? r.w / 100 : r.w / tot, v = r.v[j];
        if (!isFinite(v)){ miss.push(r.n); return; }
        var part = share * v; sum += part; if (part > topV){ topV = part; top = r.n; }
      });
      var per100 = sum / div;
      return { c: c, per100: per100, serv: isFinite(serv) && serv > 0 ? per100 * serv / 100 : NaN, miss: miss, top: top, topPct: sum > 0 ? topV / sum * 100 : NaN };
    });
    res.ok = true; res.out = out; res.rows = rows; res.tot = tot; res.badW = badW; res.yld = yld; res.serv = serv;
    var m = [];
    m.push('원료 ' + rows.length + '개 · 항목 ' + cols.length + '개' + (S.mode === 'pct' ? ' · 배합비 합 ' + f(tot, 3) + '%' : ' · 사용량 합 ' + f(tot, 3)));
    if (S.mode === 'pct' && Math.abs(tot - 100) > 1e-6) m.push('<span class="ns-x">배합비 합이 100%가 아니에요 — 확인 필요(무게로 넣었다면 「사용량(무게)」를 고르세요)</span>');
    if (badW.length) m.push('<span class="ns-x">배합비가 숫자가 아닌 원료 ' + badW.length + '개는 뺐어요: ' + badW.slice(0, 4).map(function(r){ return NDT.esc(r.n); }).join(', ') + '</span>');
    if (!isFinite(div)) m.push('<span class="ns-x">가열 뒤 남는 무게(%)를 숫자로 넣어 주세요</span>');
    else if (yld !== 100) m.push('가열 뒤 ' + f(yld, 1) + '%가 남는다고 보고 나눴어요');
    res.msg = m.join(' · ');
    return res;
  }
  function paint(full){
    ['title', 'mode', 'yld', 'serv'].forEach(function(k){ var el = $('[data-k="' + k + '"]'); if (el !== document.activeElement) el.value = S[k]; });
    if (full) $('[data-k="table"]').value = S.table;
    var R = calc(), sv = num(S.serv), hasS = isFinite(sv) && sv > 0;
    $('.ns-msg').innerHTML = R.msg;
    $('.ns-sh').textContent = hasS ? '1회(' + f(sv, 1) + 'g)당' : '1회 제공량당';
    root.querySelector('.ns-t tbody').innerHTML = R.ok ? R.out.map(function(o){
      var warn = o.miss.length ? '<br><span class="ns-x">빈 칸 ' + o.miss.length + '개(' + NDT.esc(o.miss.slice(0, 3).join(', ')) + (o.miss.length > 3 ? ' 등' : '') + ') — 0으로 치지 않고 빼서 확인 필요</span>' : '';
      return '<tr' + (o.miss.length ? ' class="ns-mr"' : '') + '><td><b>' + NDT.esc(o.c) + '</b>' + warn + '</td><td class="ns-r ns-b">' + f(o.per100, 1) + '</td><td class="ns-r">' + (hasS ? f(o.serv, 1) : '—') + '</td><td>' + (o.top ? NDT.esc(o.top) + ' <small>(' + f(o.topPct, 0) + '%)</small>' : '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="4" class="ns-none">원료표를 넣으면 여기에 더해져요.</td></tr>';
    $('.ns-copy').disabled = !R.ok; $('.ns-csv').disabled = !R.ok; $('.ns-print').disabled = !R.ok;
    return R;
  }
  function text(){
    var R = calc(); if (!R.ok) return '';
    var L = ['[영양성분 추정] ' + (S.title || '제품') + ' · 제품 100g당' + (isFinite(R.serv) && R.serv > 0 ? ' / 1회(' + f(R.serv, 1) + 'g)당' : '') + ' — 분석값 아님'];
    R.out.forEach(function(o){ L.push('- ' + o.c + ' ' + f(o.per100, 1) + (isFinite(o.serv) ? ' / ' + f(o.serv, 1) : '') + (o.miss.length ? ' (빈 칸 ' + o.miss.length + '개 — 확인 필요)' : '')); });
    if (R.yld !== 100) L.push('※ 가열 뒤 남는 무게 ' + f(R.yld, 1) + '% 반영');
    return L.join('\n');
  }
  root.addEventListener('input', function(e){ var t = e.target, k = t.dataset.k; if (!k || t.tagName === 'SELECT') return; S[k] = t.tagName === 'TEXTAREA' ? t.value.slice(0, MAXT) : clean(t.value, k === 'title' ? 60 : 10); paint(); save(); });
  root.addEventListener('change', function(e){ var t = e.target, k = t.dataset.k; if (k && t.tagName === 'SELECT'){ S[k] = t.value; paint(); save(); } });
  $('.ns-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.ns-fbw') }); });
  $('.ns-csv').addEventListener('click', function(){
    var R = calc(); if (!R.ok) return;
    var rows = [['영양 항목', '제품 100g당(추정)', '1회 제공량당', '가장 많이 준 원료', '빈 칸 원료']];
    R.out.forEach(function(o){ rows.push([o.c, Math.round(o.per100 * 10) / 10, isFinite(o.serv) ? Math.round(o.serv * 10) / 10 : '', o.top || '', o.miss.join(' · ')]); });
    NDT.csv('영양성분추정_' + (S.title || '제품').replace(/[\\\/:*?"<>|()]/g, '').trim() + '_' + NDT.dayKey() + '.csv', rows, { text: [0, 3, 4] });
  });
  $('.ns-print').addEventListener('click', function(){ NDT.print(root, '영양성분 추정 · ' + (S.title || '제품')); });
  $('.ns-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  paint(true); save();
});
