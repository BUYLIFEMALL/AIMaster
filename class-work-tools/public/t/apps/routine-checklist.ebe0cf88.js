/* 반복 업무 체크리스트 — 카드 안에서 실제로 쓰는 최소 기능판
   매일(평일만 가능)·매주(요일)·매월(날짜·말일) 반복 일 → 오늘 할 것만 골라 보여 줌
   체크하면 다음 주기에 저절로 다시 나타남 · 놓친 일은 「밀림」(며칠째) · 다음 예정 날짜 · 내 브라우저에 저장 · 예시로 되돌리기
   ⛔ 공휴일 건너뛰기는 넣지 않음 — 공식 근거 확인 전(T6). 화면에 「공휴일은 따로 빼지 않아요」라고 알림.
   날짜는 이 컴퓨터 시각(NDT.now) 기준. 열어 둔 채 자정을 넘겨도 20초 안에 오늘 목록이 바뀐다. */
NDT.register('routine-checklist', function(root, NDT){
  var store = NDT.store('routine-checklist');
  var DN = ['일', '월', '화', '수', '목', '금', '토'], WEEK = [1, 2, 3, 4, 5, 6, 0];
  var MAX = 60, MAXLEN = 40, LOOK = 70;   // LOOK: 「해야 하는 날」을 앞뒤로 찾아보는 날 수(매월 주기 두 번이 들어가게)

  // ── 날짜 ('YYYY-MM-DD', 내 컴퓨터 시각) ──
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function keyOf(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today(){ return keyOf(new Date(NDT.now())); }
  function parse(k){ var a = String(k).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function addDays(k, n){ var d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); }
  function isKey(k){ return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k); }
  function diff(a, b){ return Math.round((parse(b) - parse(a)) / 86400000); }
  function md(k){ var d = parse(k); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DN[d.getDay()] + ')'; }
  function longDate(k){ var d = parse(k); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DN[d.getDay()] + '요일'; }
  function hm(ms){ var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function lastDay(d){ return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }

  // ── 반복 규칙 ── 항목: {id, t, rep:'d'|'w'|'m', wk(평일만), days[0~6], dom(1~31, 31=말일), start, done(마지막으로 체크한 날), pd(체크 전 값), at(체크 시각)}
  function isDue(it, d){
    var w = d.getDay();
    if (it.rep === 'd') return !it.wk || (w >= 1 && w <= 5);
    if (it.rep === 'w') return it.days.indexOf(w) >= 0;
    return d.getDate() === Math.min(it.dom, lastDay(d));   // 31일·30일이 없는 달은 그달 말일
  }
  // k 날짜(그날 포함)부터 거슬러 가장 가까운 「해야 하는 날」 — 항목을 만든 날 이전은 보지 않음
  function occ(it, k){
    if (!k || k < it.start) return '';
    var d = parse(k);
    for (var i = 0; i < LOOK; i++){ var kk = keyOf(d); if (kk < it.start) return ''; if (isDue(it, d)) return kk; d.setDate(d.getDate() - 1); }
    return '';
  }
  function nextOcc(it, k){ var d = parse(k); for (var i = 0; i < LOOK; i++){ d.setDate(d.getDate() + 1); if (isDue(it, d)) return keyOf(d); } return ''; }
  function status(it, T){
    if (it.done === T) return { s: 'done' };
    var o = occ(it, T);
    if (!o || (it.done && it.done >= o)) return { s: 'later', n: nextOcc(it, T) };
    if (o === T){ var p = occ(it, addDays(o, -1)); return { s: 'today', miss: p && (!it.done || it.done < p) ? p : '' }; }
    return { s: 'late', o: o, days: diff(o, T) };
  }
  function rule(it){
    if (it.rep === 'd') return it.wk ? '평일마다' : '매일';
    if (it.rep === 'w'){
      if (it.days.length === 7) return '매일';
      if (it.days.length === 5 && it.days.indexOf(0) < 0 && it.days.indexOf(6) < 0) return '평일마다';
      return '매주 ' + WEEK.filter(function(w){ return it.days.indexOf(w) >= 0; }).map(function(w){ return DN[w]; }).join('·');
    }
    return '매월 ' + (it.dom >= 31 ? '말일' : it.dom + '일');
  }

  // ── 자료 ──
  function clean(x){
    x = x || {};
    var rep = x.rep === 'w' || x.rep === 'm' ? x.rep : 'd', days = [];
    if (Array.isArray(x.days)) x.days.forEach(function(n){ n = Number(n); if (n >= 0 && n <= 6 && n % 1 === 0 && days.indexOf(n) < 0) days.push(n); });
    if (rep === 'w' && !days.length) days = [1];
    var dom = Math.round(Number(x.dom)); if (!(dom >= 1 && dom <= 31)) dom = 1;
    return {
      id: typeof x.id === 'string' && /^[a-z0-9]{1,24}$/.test(x.id) ? x.id : NDT.uid(),
      t: String(x.t == null ? '' : x.t).replace(/\s+/g, ' ').trim().slice(0, MAXLEN) || '반복 업무',
      rep: rep, wk: rep === 'd' && !!x.wk, days: rep === 'w' ? days.sort() : [], dom: rep === 'm' ? dom : 1,
      start: isKey(x.start) ? x.start : today(), done: isKey(x.done) ? x.done : '', pd: isKey(x.pd) ? x.pd : '', at: Number(x.at) > 0 ? Number(x.at) : 0,
      ex: x.ex ? 1 : 0   // 예시 항목 표시 — 「예시 지우고 내 일 넣기」로 한꺼번에 지움, 이름을 고치면 내 항목이 됨
    };
  }
  // 예시: 오늘 날짜에 맞춰 「밀림 · 오늘 할 것 · 오늘 체크함 · 다음 예정」이 골고루 보이게
  var SAMPLE = [
    { t: '우편물·택배 정리', rep: 'd', wk: true, mode: 'today' },
    { t: '오늘 매출·지출 기록', rep: 'd', mode: 'checked' },
    { t: '비품·소모품 재고 확인', rep: 'w', days: [1], mode: 'late' },
    { t: '주간 일정 팀에 공유', rep: 'w', days: [5], mode: 'later' },
    { t: '소화기·비상구 점검', rep: 'm', dom: 1, mode: 'late' },
    { t: '카드 사용 내역 정리', rep: 'm', dom: 5, mode: 'later' },
    { t: '월말 마감 서류 점검', rep: 'm', dom: 31, mode: 'later' }
  ];
  function sample(){
    var T = today(), sod = parse(T).getTime();
    return SAMPLE.map(function(s){
      var it = clean({ t: s.t, rep: s.rep, wk: s.wk, days: s.days, dom: s.dom, start: addDays(T, -LOOK), ex: 1 });
      var o = occ(it, T), p = occ(it, addDays(o || T, -1));
      if (s.mode === 'checked'){ if (o === T){ it.done = T; it.pd = p; it.at = Math.max(sod, NDT.now() - 25 * 60000); } else it.done = o; }
      else if (s.mode === 'today') it.done = o === T ? p : o;
      else if (s.mode === 'late') it.done = p;
      else it.done = o;
      return it;
    });
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    var seen = {};
    return s.items.slice(0, MAX).map(clean).map(function(it){ if (seen[it.id]) it.id = NDT.uid(); seen[it.id] = 1; return it; });
  }
  function save(){ store.set({ v: 1, items: items }); }
  function byId(id){ for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  var items = load();

  // ── 화면 ──
  var domOpts = '';
  for (var dd = 1; dd <= 30; dd++) domOpts += '<option value="' + dd + '">' + dd + '일</option>';
  domOpts += '<option value="31">말일</option>';
  root.innerHTML =
    '<div class="rc-top"><p class="rc-date"></p><p class="rc-sum" aria-live="polite"></p></div>' +
    '<div class="rc-bar" aria-hidden="true"><div class="rc-fill"></div></div>' +
    '<p class="rc-exnote" hidden><span class="rc-exk">지금 보이는 반복 일은 <b>예시</b>예요.</span><button type="button" class="ndt-btn sm rc-exdel">예시 지우고 내 일 넣기</button></p>' +
    '<ul class="rc-today" aria-label="오늘 할 반복 업무"></ul>' +
    '<p class="rc-empty" hidden>오늘 할 반복 업무가 없어요. 아래 「다음 예정」에서 다음 날짜를 확인하세요.</p>' +
    '<details class="rc-next"><summary>다음 예정 <span class="rc-ncount"></span></summary><ul class="rc-nlist"></ul></details>' +
    '<details class="rc-edit ndt-noprint"><summary>반복 일 추가·고치기 <span class="rc-ecount"></span></summary>' +
      '<div class="rc-form">' +
        '<input class="ndt-in rc-new" maxlength="' + MAXLEN + '" placeholder="할 일 이름 (예: 비품 재고 확인)" aria-label="새 반복 일 이름" enterkeyhint="done" autocomplete="off">' +
        '<div class="rc-seg" role="group" aria-label="얼마나 자주">' +
          '<button type="button" class="rc-rep" data-rep="d" aria-pressed="true">매일</button>' +
          '<button type="button" class="rc-rep" data-rep="w" aria-pressed="false">매주</button>' +
          '<button type="button" class="rc-rep" data-rep="m" aria-pressed="false">매월</button>' +
        '</div>' +
        '<label class="rc-opt rc-od"><input type="checkbox" class="rc-wk"> 주말(토·일)은 빼고 평일만</label>' +
        '<div class="rc-opt rc-ow" hidden><div class="rc-days" role="group" aria-label="요일 고르기(여러 개 가능)">' +
          WEEK.map(function(w){ return '<button type="button" class="rc-day" data-w="' + w + '" aria-pressed="false">' + DN[w] + '</button>'; }).join('') +
        '</div></div>' +
        '<div class="rc-opt rc-om" hidden><label class="rc-domlab">매월 <select class="ndt-in rc-dom" aria-label="매월 며칠">' + domOpts + '</select></label><span class="rc-domhint"></span></div>' +
        '<button type="button" class="ndt-btn pri rc-add">추가하기</button>' +
        '<p class="rc-amsg" aria-live="polite"></p>' +
      '</div>' +
      '<p class="ndt-k rc-rk">등록된 반복 일 · 이름을 눌러 고치기</p>' +
      '<ol class="rc-rows"></ol>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm ghost rc-sample">예시로 되돌리기</button></div>' +
      '<p class="ndt-muted rc-note">체크와 항목은 이 브라우저에만 저장돼요. 공휴일은 따로 빼지 않아요(공휴일에도 그대로 나와요).</p>' +
    '</details>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { date: $('.rc-date'), sum: $('.rc-sum'), fill: $('.rc-fill'), today: $('.rc-today'), empty: $('.rc-empty'), nlist: $('.rc-nlist'), ncount: $('.rc-ncount'),
    ecount: $('.rc-ecount'), rows: $('.rc-rows'), add: $('.rc-add'), name: $('.rc-new'), wk: $('.rc-wk'), dom: $('.rc-dom'), domhint: $('.rc-domhint'), amsg: $('.rc-amsg'),
    od: $('.rc-od'), ow: $('.rc-ow'), om: $('.rc-om'), exnote: $('.rc-exnote'), exk: $('.rc-exk'), exdel: $('.rc-exdel'), edit: $('.rc-edit') };
  function txt(e, s){ if (e.textContent !== s) e.textContent = s; }
  function when(T, k){ var n = diff(T, k); return n === 1 ? '내일' : n === 2 ? '모레' : n + '일 뒤'; }

  var shownDay = '';
  function rowHtml(r){
    var it = r.it, s = r.st, meta = '<span class="rc-rule">' + NDT.esc(rule(it)) + '</span>';
    if (s.s === 'late') meta += ' · <b class="rc-late">' + s.days + '일 밀림</b> <span class="rc-due">' + md(s.o) + '에 할 일</span>';
    else if (s.s === 'today' && s.miss) meta += ' · <span class="rc-miss">지난번 ' + md(s.miss) + '엔 체크 안 함</span>';
    else if (s.s === 'done') meta += ' · <span class="rc-ok">✓ ' + (it.at ? hm(it.at) + ' 체크' : '오늘 체크함') + '</span>';
    return '<li class="rc-it ' + s.s + '"><label class="rc-lab">' +
      '<input type="checkbox" class="rc-cb" data-id="' + NDT.esc(it.id) + '"' + (s.s === 'done' ? ' checked' : '') + '>' +
      '<span class="rc-box" aria-hidden="true"></span>' +
      '<span class="rc-tx"><span class="rc-name">' + NDT.esc(it.t) + '</span><span class="rc-meta">' + meta + '</span></span></label></li>';
  }
  function render(){
    var T = today(); shownDay = T;
    var rows = items.map(function(it, k){ return { it: it, k: k, st: status(it, T) }; });
    var now = rows.filter(function(r){ return r.st.s !== 'later'; });
    var rank = { late: 0, today: 1, done: 2 };
    now.sort(function(a, b){ return rank[a.st.s] - rank[b.st.s] || (a.st.s === 'late' ? b.st.days - a.st.days : 0) || a.k - b.k; });
    var done = 0, late = 0;
    now.forEach(function(r){ if (r.st.s === 'done') done++; if (r.st.s === 'late') late++; });
    txt(el.date, longDate(T));
    txt(el.sum, now.length ? '오늘 ' + now.length + '개 중 ' + done + '개 끝' + (late ? ' · 밀림 ' + late + '개' : '') : '오늘은 할 것 없음');
    el.fill.style.width = now.length ? Math.round(done / now.length * 100) + '%' : '0%';
    var act = document.activeElement, focusId = act && root.contains(act) && act.classList.contains('rc-cb') ? act.getAttribute('data-id') : '';
    el.today.innerHTML = now.map(rowHtml).join('');
    el.empty.hidden = now.length > 0;
    txt(el.empty, items.length ? '오늘 할 반복 업무가 없어요. 아래 「다음 예정」에서 다음 날짜를 확인하세요.'
      : el.edit.open ? '아직 등록된 반복 일이 없어요. 아래 칸에 할 일 이름을 적고 「추가하기」를 눌러 보세요.' : '아직 등록된 반복 일이 없어요. 아래 「반복 일 추가·고치기」를 눌러 넣어 보세요.');
    // 예시 안내: 모두 예시면 「예시예요 · 예시 지우고 내 일 넣기」, 내 것과 섞이면 「예시 N개가 섞여 있어요 · 예시만 지우기」
    var nEx = items.filter(function(x){ return x.ex; }).length, allEx = nEx === items.length;
    el.exnote.hidden = !nEx;
    if (nEx){
      var k = allEx ? '지금 보이는 반복 일은 <b>예시</b>예요.' : '<b>예시</b> 반복 일 ' + nEx + '개가 섞여 있어요.';
      if (el.exk.innerHTML !== k) el.exk.innerHTML = k;
      txt(el.exdel, allEx ? '예시 지우고 내 일 넣기' : '예시만 지우기');
    }
    if (focusId){ var f = el.today.querySelector('.rc-cb[data-id="' + focusId + '"]'); if (f) f.focus(); }
    var later = rows.filter(function(r){ return r.st.s === 'later'; });
    later.sort(function(a, b){ var x = a.st.n || '9999', y = b.st.n || '9999'; return x < y ? -1 : x > y ? 1 : a.k - b.k; });
    el.nlist.innerHTML = later.length ? later.map(function(r){
      var n = r.st.n;
      return '<li><span class="rc-name">' + NDT.esc(r.it.t) + '</span><span class="rc-meta">' + NDT.esc(rule(r.it)) + (n ? ' · ' + md(n) + ' · ' + when(T, n) : '') + '</span></li>';
    }).join('') : '<li class="rc-none">다음 예정이 없어요.</li>';
    txt(el.ncount, '(' + later.length + ')');
  }
  function renderRows(){
    el.rows.innerHTML = items.length ? items.map(function(it, k){
      return '<li data-id="' + NDT.esc(it.id) + '"><input class="ndt-in rc-et" value="' + NDT.esc(it.t) + '" maxlength="' + MAXLEN + '" aria-label="반복 일 ' + (k + 1) + ' 이름" autocomplete="off">' +
        '<button type="button" class="ndt-btn sm rc-del" aria-label="' + NDT.esc(it.t) + ' 지우기">✕</button><span class="rc-rule">' + NDT.esc(rule(it)) + '</span></li>';
    }).join('') : '<li class="rc-none">아직 없어요. 위에서 추가하세요.</li>';
    txt(el.ecount, '(' + items.length + '개)');
  }

  // ── 체크 ──
  el.today.addEventListener('change', function(e){
    var cb = e.target; if (!cb.classList || !cb.classList.contains('rc-cb')) return;
    var it = byId(cb.getAttribute('data-id')); if (!it) return;
    var T = today();
    if (cb.checked){ if (it.done !== T){ it.pd = it.done; it.done = T; it.at = NDT.now(); } }
    else if (it.done === T){ it.done = it.pd; it.pd = ''; it.at = 0; }
    save(); render();
  });

  // ── 추가 ──
  var rep = 'd', wdays = [];
  function paintForm(){
    root.querySelectorAll('.rc-rep').forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-rep') === rep ? 'true' : 'false'); });
    el.od.hidden = rep !== 'd'; el.ow.hidden = rep !== 'w'; el.om.hidden = rep !== 'm';
    root.querySelectorAll('.rc-day').forEach(function(b){ b.setAttribute('aria-pressed', wdays.indexOf(Number(b.getAttribute('data-w'))) >= 0 ? 'true' : 'false'); });
    var v = Number(el.dom.value);
    txt(el.domhint, v === 31 ? '30일·28일로 끝나는 달도 마지막 날에 나와요' : v >= 29 ? '이 날짜가 없는 달은 그달 마지막 날에 나와요' : '');
  }
  function amsg(s){ el.amsg.textContent = s; }
  $('.rc-seg').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.rc-rep') : null; if (!b) return;
    rep = b.getAttribute('data-rep');
    if (rep === 'w' && !wdays.length) wdays = [new Date(NDT.now()).getDay()];
    amsg(''); paintForm();
  });
  $('.rc-days').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.rc-day') : null; if (!b) return;
    var w = Number(b.getAttribute('data-w')), i = wdays.indexOf(w);
    if (i >= 0) wdays.splice(i, 1); else wdays.push(w);
    paintForm();
  });
  el.dom.addEventListener('change', paintForm);
  function add(){
    var name = el.name.value.replace(/\s+/g, ' ').trim();
    if (!name){ amsg('할 일 이름을 적어 주세요.'); el.name.focus(); return; }
    if (rep === 'w' && !wdays.length){ amsg('요일을 하나 이상 골라 주세요.'); return; }
    if (items.length >= MAX){ amsg('반복 일은 ' + MAX + '개까지 넣을 수 있어요.'); return; }
    var it = clean({ t: name, rep: rep, wk: el.wk.checked, days: wdays.slice(), dom: Number(el.dom.value), start: today() });
    items.push(it); save(); renderRows(); render();
    var s = status(it, today());
    amsg('「' + it.t + '」 추가 · ' + rule(it) + ' — ' + (s.s === 'later' ? (s.n ? md(s.n) + '에 처음 나와요.' : '') : '오늘 할 일에 들어갔어요.'));
    el.name.value = ''; el.name.focus();
  }
  el.add.addEventListener('click', add);
  el.name.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); add(); } });

  // ── 고치기·지우기 ──
  el.rows.addEventListener('input', function(e){
    if (!e.target.classList.contains('rc-et')) return;
    var li = e.target.closest('li'), it = li && byId(li.getAttribute('data-id')); if (!it) return;
    var v = e.target.value.replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
    if (v){ it.t = v; it.ex = 0; save(); render(); }
  });
  el.rows.addEventListener('focusout', function(e){
    if (!e.target.classList.contains('rc-et')) return;
    var li = e.target.closest('li'), it = li && byId(li.getAttribute('data-id')); if (!it) return;
    if (e.target.value !== it.t) e.target.value = it.t;   // 비워 두고 나가면 원래 이름으로
  });
  el.rows.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.rc-del') : null; if (!b) return;
    var id = b.closest('li').getAttribute('data-id');
    NDT.confirm2(b, '한 번 더 누르면 지워요', function(){
      items = items.filter(function(x){ return x.id !== id; });
      save(); renderRows(); render(); amsg('지웠어요.');
    });
  });
  $('.rc-sample').addEventListener('click', function(){
    var own = items.filter(function(x){ return !x.ex; }).length;   // 내가 넣은 반복 일도 지워진다는 걸 먼저 알림
    NDT.confirm2(this, own ? '한 번 더 누르면 내 반복 일 ' + own + '개도 지워져요' : '한 번 더 누르면 예시로 바뀌어요', function(){ items = sample(); store.clear(); renderRows(); render(); amsg('예시로 되돌렸어요.'); });
  });
  // 예시만 한꺼번에 지우고 바로 내 반복 일을 넣게(예시 7개를 하나씩 두 번 눌러 지우지 않게)
  $('.rc-exdel').addEventListener('click', function(){
    var n = items.filter(function(x){ return x.ex; }).length;
    items = items.filter(function(x){ return !x.ex; }); save();
    el.edit.open = true; renderRows(); render();   // 펼친 다음에 그려야 빈 화면 안내가 「아래 칸에 적고…」로 바로 맞음
    amsg('예시 ' + n + '개를 지웠어요. 내 반복 일을 넣어 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)');
    el.name.focus();
  });
  // 같은 체크리스트를 다른 탭에서도 열어 두고 바꾸면 이 탭도 따라감 — 한쪽 저장이 다른 쪽 체크·항목을 덮어 지우지 않게
  store.onChange(function(){
    var act = document.activeElement, li = act && root.contains(act) && act.classList && act.classList.contains('rc-et') ? act.closest('li') : null;
    var fid = li ? li.getAttribute('data-id') : '', pos = li ? [act.selectionStart, act.selectionEnd] : null;
    items = load(); renderRows(); render();
    if (fid) Array.prototype.forEach.call(el.rows.querySelectorAll('li[data-id]'), function(row){
      var f = row.getAttribute('data-id') === fid ? row.querySelector('.rc-et') : null;
      if (f){ f.focus(); try { f.setSelectionRange(pos[0], pos[1]); } catch(err){} }
    });
  });

  el.edit.addEventListener('toggle', function(){ if (!items.length) render(); });   // 빈 화면 안내 글을 펼침 상태에 맞춤
  // 날짜가 바뀌면(자정·다음 날 다시 열기) 오늘 목록을 다시 계산
  NDT.every(20000, function(){ if (today() !== shownDay) render(); });
  document.addEventListener('visibilitychange', function(){ if (!document.hidden && today() !== shownDay) render(); });

  el.dom.value = String(new Date(NDT.now()).getDate());   // 매월 날짜는 오늘 날짜로 시작
  paintForm(); renderRows(); render();
});
