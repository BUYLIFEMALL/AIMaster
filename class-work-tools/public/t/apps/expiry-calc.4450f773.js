/* 소비기한 날짜 계산기 — 실제로 쓰는 최소 기능판
   제조일 + 기간(일 · 개월 · 년) → 마감 날짜 · 오늘부터 남은 날(지났으면 며칠 지났는지) · 셈법 고르기(제조일 + 기간 / 제조일을 1일째로)
   개월 계산에서 그달에 없는 날(예: 1/31 + 1개월)은 그달 말일로 맞추고 표시 · 여러 품목 목록(엑셀 「품목 · 제조일 · 기간」 붙여넣기) · 임박 기준 일수 안이면 노랑, 지나면 빨강
   임박·지난 목록 복사 · 엑셀(CSV) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 소비기한(기간) 자체를 정하지 않음 — 회사·제품 기준으로 사람이 넣은 기간만 계산 · 달력 날짜 기준 */
NDT.register('expiry-calc', function(root, NDT){
  var store = NDT.store('expiry-calc');
  var MAXR = 1000, MAXN = 40, U = { d: '일', m: '개월', y: '년' };
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return +m[1] >= 1990 && +m[1] <= 2200 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function toDate(s){
    s = String(s || '').trim(); var m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s), y;
    if (!m){ m = /^(\d{2})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})$/.exec(s); if (m) m[1] = '20' + m[1]; }
    if (!m) return ''; y = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0'); return okDate(y) ? y : '';
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function parsePeriod(s, defU){
    var m = /^\s*(\d{1,4})\s*(일|개월|달|월|년|d|m|y)?\s*$/i.exec(String(s || '')); if (!m) return null;
    var u = (m[2] || '').toLowerCase(), uu = !u ? defU : u === '일' || u === 'd' ? 'd' : u === '년' || u === 'y' ? 'y' : 'm';
    var n = +m[1]; return n >= 1 && n <= (uu === 'd' ? 9999 : uu === 'm' ? 600 : 50) ? { n: n, u: uu } : null;
  }
  // 마감 날짜: plus = 제조일 + 기간 · incl = 제조일을 1일째로(하루 앞당김) — 개월·년은 그달에 없는 날이면 말일로
  function endOf(d, n, u, mode){
    var p = d.split('-'), y = +p[0], mo = +p[1], da = +p[2], key, clamp = false;
    if (u === 'd') key = NDT.addDays(d, n);
    else {
      var add = u === 'y' ? n * 12 : n, t = (mo - 1) + add, ty = y + Math.floor(t / 12), tm = t % 12, last = new Date(ty, tm + 1, 0).getDate();
      if (da > last){ clamp = true; da = last; }
      key = ty + '-' + String(tm + 1).padStart(2, '0') + '-' + String(da).padStart(2, '0');
    }
    if (mode === 'incl') key = NDT.addDays(key, -1);
    return { key: key, clamp: clamp };
  }
  function left(k){ return NDT.diffDays(today(), k); }
  function leftTxt(n){ return n > 0 ? n + '일 남음' : n === 0 ? '오늘까지' : (-n) + '일 지남'; }
  function dk(k){ return k.slice(0, 4) + '. ' + (+k.slice(5, 7)) + '. ' + (+k.slice(8, 10)) + '.(' + '일월화수목금토'[new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)).getDay()] + ')'; }
  function sample(){
    var t = today(), A = function(n){ return NDT.addDays(t, n); };
    var R = [['(예시) 연두부', -10, 14, 'd'], ['(예시) 우유 식빵', -4, 3, 'd'], ['(예시) 참깨 드레싱', -60, 90, 'd'], ['(예시) 양념 소스', -200, 12, 'm'], ['(예시) 냉동 만두', -30, 9, 'm']];
    return { one: { name: '', d: t, n: '12', u: 'm' }, mode: 'plus', warn: 7, list: R.map(function(r, i){ return { id: NDT.uid(), name: r[0], d: A(r[1]), n: r[2], u: r[3], o: i }; }) };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.list)) return sample();
    var o = s.one || {};
    return { one: { name: clean(o.name, MAXN), d: okDate(o.d) ? o.d : today(), n: clean(o.n, 4), u: U[o.u] ? o.u : 'm' }, mode: s.mode === 'incl' ? 'incl' : 'plus', warn: Math.round(Number(s.warn)) >= 0 && Math.round(Number(s.warn)) <= 365 ? Math.round(Number(s.warn)) : 7,
      list: s.list.filter(function(x){ return x && okDate(x.d) && U[x.u] && +x.n >= 1; }).slice(0, MAXR).map(function(x, i){ return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), name: clean(x.name, MAXN) || '(이름 없음)', d: x.d, n: Math.round(+x.n), u: x.u, o: isFinite(+x.o) ? +x.o : i }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.ec-note').textContent = saveOk ? '넣은 품목은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  root.innerHTML =
    '<div class="ec-one">' +
      '<label class="ec-f"><span class="ndt-k">제조일</span><input class="ndt-in" type="date" data-o="d"></label>' +
      '<label class="ec-f"><span class="ndt-k">기간</span><span class="ec-pw"><input class="ndt-in ec-n" data-o="n" inputmode="numeric" maxlength="4" placeholder="12"><select class="ndt-in" data-o="u"><option value="d">일</option><option value="m">개월</option><option value="y">년</option></select></span></label>' +
      '<label class="ec-f ec-mode"><span class="ndt-k">셈법</span><select class="ndt-in" data-k="mode"><option value="plus">제조일 + 기간</option><option value="incl">제조일을 1일째로 셈(하루 앞당김)</option></select></label>' +
    '</div>' +
    '<div class="ec-res" aria-live="polite"></div>' +
    '<div class="ec-addw ndt-noprint"><input class="ndt-in" data-o="name" maxlength="' + MAXN + '" placeholder="품목 이름(목록에 더할 때)" aria-label="품목 이름"><button type="button" class="ndt-btn ec-add">목록에 더하기</button></div>' +
    '<div class="ec-bar"><h4>품목 목록</h4><label class="ndt-noprint">임박 기준 <input class="ndt-in ec-warn" inputmode="numeric" maxlength="3"> 일 안</label></div>' +
    '<p class="ec-stat" aria-live="polite"></p>' +
    '<div class="ec-tw"><table class="ec-t"><thead><tr><th>품목</th><th>제조일</th><th class="ec-r">기간</th><th>마감 날짜</th><th class="ec-r">남은 날</th><th class="ndt-noprint" aria-label="지우기"></th></tr></thead><tbody></tbody></table></div>' +
    '<details class="ec-paste ndt-noprint"><summary>엑셀에서 품목 붙여넣기</summary><p class="ndt-muted">칸 순서: 품목 · 제조일 · 기간(예: 90일 · 12개월 · 1년, 숫자만이면 아래 단위). 날짜는 2026-12-01 · 2026.12.1 · 20261201 모두 돼요. 목록 뒤에 더해요.</p>' +
      '<textarea class="ndt-in ec-pta" rows="4"></textarea><div class="ec-pr"><label>숫자만 있을 때 <select class="ndt-in ec-pu"><option value="d">일</option><option value="m">개월</option></select></label><button type="button" class="ndt-btn sm pri ec-pgo">더하기</button></div><p class="ec-pmsg" aria-live="polite"></p></details>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri ec-copy">임박·지난 목록 복사</button><button type="button" class="ndt-btn ec-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn ec-print">인쇄</button><button type="button" class="ndt-btn ghost ec-clear">목록 비우기</button><button type="button" class="ndt-btn ghost ec-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ec-law ndt-noprint">기간(소비기한)은 회사·제품 기준으로 정한 값을 넣으세요. 셈법도 회사 기준을 확인하세요 — 도구는 넣은 값으로 날짜만 계산해요.</p>' +
    '<p class="ndt-muted ec-note ndt-noprint"></p><div class="ec-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function rows(){
    return S.list.map(function(x){ var e = endOf(x.d, x.n, x.u, S.mode); return { x: x, e: e.key, clamp: e.clamp, l: left(e.key) }; })
      .sort(function(a, b){ return a.e < b.e ? -1 : a.e > b.e ? 1 : a.x.o - b.x.o; });
  }
  function cls(l){ return l < 0 ? 'ec-past' : l <= S.warn ? 'ec-soon' : ''; }
  function paintOne(){
    var o = S.one, p = parsePeriod(o.n, o.u), r = $('.ec-res');
    if (!okDate(o.d)){ r.innerHTML = '<p class="ec-x">제조일을 골라 주세요.</p>'; return; }
    if (!p){ r.innerHTML = '<p class="ec-x">기간을 숫자로 넣어 주세요(예: 12).</p>'; return; }
    var e = endOf(o.d, p.n, p.u, S.mode), l = left(e.key);
    r.innerHTML = '<div class="ec-big ' + cls(l) + '"><span class="ec-lb">마감 날짜</span><b class="ec-date">' + dk(e.key) + '</b><span class="ec-left">' + leftTxt(l) + '</span></div>' +
      '<p class="ec-how">' + dk(o.d) + ' + ' + p.n + U[p.u] + (S.mode === 'incl' ? ' − 1일(제조일을 1일째로)' : '') + (e.clamp ? ' · <b>그달에 없는 날이라 말일로 맞췄어요</b>' : '') + '</p>';
  }
  function paint(){
    var o = S.one;
    ['d', 'n', 'u', 'name'].forEach(function(k){ var el = $('[data-o="' + k + '"]'); if (el !== document.activeElement) el.value = o[k]; });
    $('[data-k="mode"]').value = S.mode; if ($('.ec-warn') !== document.activeElement) $('.ec-warn').value = S.warn;
    paintOne();
    var R = rows(), past = R.filter(function(r){ return r.l < 0; }).length, soon = R.filter(function(r){ return r.l >= 0 && r.l <= S.warn; }).length;
    $('.ec-stat').innerHTML = '품목 <b>' + R.length + '</b> · <span class="ec-sy">' + S.warn + '일 안 <b>' + soon + '</b></span> · <span class="ec-sr">지남 <b>' + past + '</b></span> <small>(오늘 ' + NDT.dateKo(today()) + ' 기준)</small>';
    root.querySelector('.ec-t tbody').innerHTML = R.map(function(r){
      return '<tr class="' + cls(r.l) + '" data-id="' + r.x.id + '"><td class="ec-b">' + NDT.esc(r.x.name) + '</td><td>' + r.x.d.replace(/-/g, '.') + '</td><td class="ec-r">' + r.x.n + U[r.x.u] + '</td><td>' + dk(r.e) + (r.clamp ? '<small>말일로 맞춤</small>' : '') + '</td><td class="ec-r ec-l">' + leftTxt(r.l) + '</td>' +
        '<td class="ndt-noprint"><button type="button" class="ndt-btn sm ghost ec-del" aria-label="' + NDT.esc(r.x.name) + ' 지우기">✕</button></td></tr>';
    }).join('') || '<tr><td colspan="6" class="ec-none">목록이 비어 있어요. 위에서 계산한 뒤 「목록에 더하기」를 누르거나 엑셀에서 붙여 넣으세요.</td></tr>';
    var has = R.length > 0; $('.ec-csv').disabled = !has; $('.ec-print').disabled = !has; $('.ec-clear').disabled = !has; $('.ec-copy').disabled = !(past + soon);
  }
  function nextO(){ return S.list.reduce(function(m, x){ return Math.max(m, x.o); }, -1) + 1; }
  root.addEventListener('input', function(e){
    var t = e.target, k = t.dataset.o; if (!k || t.tagName === 'SELECT') return;
    S.one[k] = k === 'd' ? (okDate(t.value) ? t.value : S.one.d) : clean(t.value, k === 'name' ? MAXN : 4); if (k !== 'name') paintOne(); save();
  });
  root.addEventListener('change', function(e){
    var t = e.target;
    if (t.dataset.o === 'u'){ S.one.u = t.value; paint(); save(); }
    else if (t.dataset.k === 'mode'){ S.mode = t.value; paint(); save(); }
  });
  $('.ec-warn').addEventListener('input', function(){ var n = Math.round(Number(this.value.replace(/[^\d]/g, ''))); if (this.value !== '' && n >= 0 && n <= 365){ S.warn = n; paint(); save(); } });
  $('.ec-add').addEventListener('click', function(){
    var o = S.one, p = parsePeriod(o.n, o.u);
    if (!okDate(o.d) || !p){ paintOne(); return; }
    if (S.list.length >= MAXR) return;
    var name = clean($('[data-o="name"]').value, MAXN) || '품목 ' + (S.list.length + 1);
    S.list.push({ id: NDT.uid(), name: name, d: o.d, n: p.n, u: p.u, o: nextO() }); S.one.name = ''; paint(); save(); NDT.say(name + '을(를) 목록에 더했어요');
  });
  root.querySelector('.ec-t tbody').addEventListener('click', function(e){
    var b = e.target.closest('.ec-del'); if (!b) return; var id = b.closest('tr').dataset.id;
    NDT.confirm2(b, '한 번 더', function(){ S.list = S.list.filter(function(x){ return x.id !== id; }); paint(); save(); NDT.say('지웠어요'); });
  });
  $('.ec-pgo').addEventListener('click', function(){
    var T = NDT.parseTable($('.ec-pta').value), du = $('.ec-pu').value, add = 0, bad = 0, m = $('.ec-pmsg');
    T.forEach(function(r, i){
      var name = clean(r[0], MAXN), d = toDate(r[1]), p = parsePeriod(r[2], du);
      if (!d || !p){ if (i > 0 || (name && toDate(r[1]))) bad++; return; }
      if (S.list.length >= MAXR){ bad++; return; }
      S.list.push({ id: NDT.uid(), name: name || '품목 ' + (S.list.length + 1), d: d, n: p.n, u: p.u, o: nextO() }); add++;
    });
    m.textContent = add ? add + '개를 더했어요' + (bad ? ' · 날짜나 기간을 못 읽은 줄 ' + bad + '개는 뺐어요' : '') + '.' : '더할 줄을 못 찾았어요. 품목 · 제조일 · 기간 순서인지 확인해 주세요.';
    if (add){ $('.ec-pta').value = ''; paint(); save(); } NDT.say(m.textContent);
  });
  function text(){
    var L = ['[소비기한 임박·지난 품목] 오늘 ' + NDT.dateKo(today()) + ' · 임박 기준 ' + S.warn + '일'];
    rows().filter(function(r){ return r.l <= S.warn; }).forEach(function(r){ L.push('- ' + r.x.name + ' · 마감 ' + NDT.dateKo(r.e) + ' · ' + leftTxt(r.l) + ' (제조 ' + r.x.d + ' + ' + r.x.n + U[r.x.u] + ')'); });
    return L.join('\n');
  }
  $('.ec-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.ec-fbw') }); });
  $('.ec-csv').addEventListener('click', function(){
    var out = [['품목', '제조일', '기간', '마감 날짜', '남은 날(일)', '상태']];
    rows().forEach(function(r){ out.push([r.x.name, r.x.d, r.x.n + U[r.x.u], r.e, r.l, r.l < 0 ? '지남' : r.l <= S.warn ? '임박' : '']); });
    NDT.csv('소비기한_' + today() + '.csv', out, { text: [0, 2] });
  });
  $('.ec-print').addEventListener('click', function(){ NDT.print(root, '소비기한 목록 · ' + NDT.dateKo(today())); });
  $('.ec-clear').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비움', function(){ S.list = []; paint(); save(); NDT.say('목록을 비웠어요'); }); });
  $('.ec-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(); });
  NDT.onNewDay(function(){ paint(); });
  paint(); save();
});
