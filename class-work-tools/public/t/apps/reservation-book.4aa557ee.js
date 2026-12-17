/* 예약 대장 — 실제로 쓰는 최소 기능판
   날짜 고르기(이전·다음·오늘·달력) → 그날 예약 목록(시간 순): 시간·이름·인원·연락처·요청 메모·상태(예약/방문/노쇼/취소)
   설정: 한 팀 머무는 시간(기본 90분) · 자리 기준(인원/테이블) · 동시에 받을 수 있는 최대 → 넣기 전에 「이 시간엔 이미 n명」, 넘치면 한 번 더 눌러야 넣음
   그날 요약(예약 팀·인원·아직 안 온 예약·다음 손님) · 예약 확인 문자 글 복사(가게 이름·문자 글 저장) · 이름·연락처 찾기(다른 날 예약도)
   처음엔 오늘 기준 (예시) 예약 · 예시만 지우기 · 예시로 되돌리기 · 이름·연락처는 이 브라우저에만 저장 */
NDT.register('reservation-book', function(root, NDT){
  var store = NDT.store('reservation-book');
  var MAXN = 3000, IDRX = /^[a-z0-9]{4,24}$/, TRX = /^([01]\d|2[0-3]):[0-5]\d$/, DRX = /^\d{4}-\d{2}-\d{2}$/;
  var ST = [['book', '예약'], ['came', '방문'], ['noshow', '노쇼'], ['cancel', '취소']], STN = {};
  ST.forEach(function(s){ STN[s[0]] = s[1]; });
  var DEFMSG = '[{가게}] {이름}님, {날짜} {시간} {인원}명 예약이 확인되었습니다. 바뀌거나 못 오시게 되면 미리 연락 부탁드립니다. 감사합니다.';
  var DEFCFG = { shop: '(예시) 우리 식당', stay: 90, mode: 'people', cap: 20, msg: DEFMSG };
  // 예시: [며칠 뒤, 시간, 이름, 인원, 연락처, 메모, 상태] — 가상의 손님(번호는 실제로 쓰지 않는 모양)
  var SAMPLE = [
    [-1, '18:00', '문태양', 4, '010-0000-1201', '', 'noshow'],
    [-1, '19:00', '배수지', 2, '010-0000-1202', '', 'came'],
    [0, '11:30', '박지훈', 2, '010-0000-1101', '창가 자리', 'came'],
    [0, '12:00', '이서연', 4, '010-0000-1102', '아이 의자 1개', 'came'],
    [0, '12:30', '정민수', 8, '010-0000-1103', '회식 · 생일 케이크 보관', 'book'],
    [0, '18:00', '최유진', 2, '010-0000-1104', '', 'book'],
    [0, '18:30', '한도윤', 6, '010-0000-1105', '방(룸) 원하심', 'book'],
    [0, '19:00', '김하늘', 4, '010-0000-1106', '', 'book'],
    [0, '19:00', '오세훈', 3, '010-0000-1107', '주차 문의', 'book'],
    [0, '19:30', '윤가람', 5, '010-0000-1108', '', 'book'],
    [1, '12:00', '강민호', 3, '010-0000-1301', '', 'book'],
    [1, '18:30', '서지아', 2, '010-0000-1302', '기념일 · 꽃 받아 두기', 'book']
  ];

  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function digits(s){ return String(s || '').replace(/\D/g, ''); }
  function toMin(t){ var p = String(t).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function hm(m){ m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function clock(t){ var m = toMin(t), h = Math.floor(m / 60), mm = m % 60; return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + ':' + String(mm).padStart(2, '0'); }
  function int(v, lo, hi, def){ var n = parseInt(String(v).replace(/[^\d]/g, ''), 10); if (!isFinite(n)) return def; return Math.min(hi, Math.max(lo, n)); }
  function mk(o, ex){
    var st = STN[o.st] ? o.st : 'book';
    return { id: (typeof o.id === 'string' && IDRX.test(o.id)) ? o.id : NDT.uid(), d: o.d, t: o.t, n: clean(o.n, 30), p: int(o.p, 1, 999, 1), tel: clean(o.tel, 20), memo: clean(o.memo, 80), st: st, ex: !!ex };
  }
  function sample(){ var today = NDT.dayKey(); return SAMPLE.map(function(x){ return mk({ d: NDT.addDays(today, x[0]), t: x[1], n: x[2], p: x[3], tel: x[4], memo: x[5], st: x[6] }, true); }); }
  function loadCfg(c){
    c = c || {};
    return { shop: clean(c.shop != null ? c.shop : DEFCFG.shop, 30), stay: int(c.stay, 10, 720, 90), mode: c.mode === 'table' ? 'table' : 'people', cap: int(c.cap, 1, 9999, 20), msg: typeof c.msg === 'string' && c.msg.trim() ? c.msg.slice(0, 400) : DEFMSG };
  }
  function load(){
    var s = store.get(null), seen = {}, out = [];
    if (!s || !Array.isArray(s.items)) return { items: sample(), cfg: loadCfg(null) };
    s.items.forEach(function(x){
      if (!x || out.length >= MAXN || !DRX.test(x.d) || !TRX.test(x.t)) return;
      var it = mk(x, x.ex); if (!it.n || seen[it.id]) return; seen[it.id] = 1; out.push(it);
    });
    return { items: out, cfg: loadCfg(s.cfg) };
  }
  function save(){
    var ok = store.set({ cfg: cfg, items: items.map(function(x){ var o = { id: x.id, d: x.d, t: x.t, n: x.n, p: x.p, tel: x.tel, memo: x.memo, st: x.st }; if (x.ex) o.ex = true; return o; }) });
    el.warn.hidden = !!ok; return ok;
  }

  var data = load(), items = data.items, cfg = data.cfg;
  var day = NDT.dayKey(), editId = null, query = '', flashId = null, sayT = 0;

  root.innerHTML =
    '<div class="rb-top">' +
      '<input type="search" class="ndt-in rb-find" maxlength="30" placeholder="이름·연락처 찾기" aria-label="이름이나 연락처로 예약 찾기" autocomplete="off">' +
      '<button type="button" class="ndt-btn rb-setb" aria-expanded="false">⚙ 설정</button>' +
    '</div>' +
    '<div class="rb-found" hidden></div>' +
    '<div class="rb-set" hidden role="group" aria-label="예약 대장 설정">' +
      '<label class="rb-l rb-l-shop"><span>가게 이름 (문자에 들어가요)</span><input class="ndt-in rb-shop" maxlength="30" autocomplete="off"></label>' +
      '<label class="rb-l"><span>한 팀 머무는 시간(분)</span><input class="ndt-in rb-stay" type="number" inputmode="numeric" min="10" max="720" step="10"></label>' +
      '<div class="rb-l"><span>자리 기준</span><div class="rb-seg rb-mode" role="group" aria-label="자리 기준">' +
        '<button type="button" data-m="people">인원 수</button><button type="button" data-m="table">테이블 수</button></div></div>' +
      '<label class="rb-l"><span class="rb-capk">동시에 받을 수 있는 최대 인원</span><input class="ndt-in rb-cap" type="number" inputmode="numeric" min="1" max="9999"></label>' +
      '<label class="rb-l rb-l-msg"><span>예약 확인 문자 글 — {가게} {이름} {날짜} {시간} {인원} 자리에 채워져요</span><textarea class="ndt-in rb-msgt" rows="3" maxlength="400"></textarea></label>' +
      '<div class="ndt-row rb-l-msg"><button type="button" class="ndt-btn sm rb-msgdef">기본 문자 글로</button><button type="button" class="ndt-btn sm rb-setx">설정 닫기</button></div>' +
    '</div>' +
    '<p class="rb-warn" role="alert" hidden>⚠ 이 브라우저에 저장하지 못했어요(저장이 막혔거나 꽉 찼어요) · 새로고침하면 넣은 예약이 사라질 수 있어요</p>' +
    '<div class="rb-main">' +
      '<section class="rb-day" aria-label="그날 예약">' +
        '<div class="rb-nav">' +
          '<button type="button" class="ndt-btn rb-prev" aria-label="전날">◀</button>' +
          '<div class="rb-dwrap"><b class="rb-dlabel"></b><span class="rb-drel"></span><input type="date" class="rb-dpick" aria-label="날짜 고르기"></div>' +
          '<button type="button" class="ndt-btn rb-next" aria-label="다음 날">▶</button>' +
          '<button type="button" class="ndt-btn sm rb-today">오늘</button>' +
        '</div>' +
        '<div class="rb-sum" aria-live="polite"></div>' +
        '<p class="rb-exnote" hidden>들어 있는 예약은 <b>(예시)</b>예요. 내 예약을 넣고 <button type="button" class="rb-exdel">예시만 지우기</button></p>' +
        '<button type="button" class="ndt-btn rb-jump">+ 이날 예약 넣기</button>' +
        '<ol class="rb-list"></ol>' +
        '<div class="rb-none" hidden>이날은 예약이 없어요. 「예약 넣기」 칸에서 넣어 주세요.</div>' +
      '</section>' +
      '<section class="rb-form" aria-label="예약 넣기">' +
        '<p class="rb-fk">예약 넣기</p>' +
        '<div class="rb-g2 rb-g2dt">' +
          '<label class="rb-l"><span>날짜</span><input type="date" class="ndt-in rb-fd"></label>' +
          '<label class="rb-l"><span>시간</span><input type="time" class="ndt-in rb-ft" step="300"></label>' +
        '</div>' +
        '<div class="rb-g2">' +
          '<label class="rb-l"><span>이름</span><input class="ndt-in rb-fn" maxlength="30" placeholder="예: 김하늘" autocomplete="off"></label>' +
          '<label class="rb-l"><span>인원</span><input class="ndt-in rb-fp" type="number" inputmode="numeric" min="1" max="999" value="2"></label>' +
        '</div>' +
        '<label class="rb-l"><span>연락처</span><input class="ndt-in rb-ftel" type="tel" maxlength="20" placeholder="예: 010-1234-5678" autocomplete="off"></label>' +
        '<label class="rb-l"><span>요청 메모</span><input class="ndt-in rb-fm" maxlength="80" placeholder="예: 창가 자리 · 아이 의자" autocomplete="off"></label>' +
        '<p class="rb-hint" aria-live="polite"></p>' +
        '<p class="rb-ferr" role="alert"></p>' +
        '<div class="ndt-row rb-facts"><button type="button" class="ndt-btn pri rb-save">예약 넣기</button>' +
          '<button type="button" class="ndt-btn rb-cancel" hidden>고치기 취소</button>' +
          '<button type="button" class="ndt-btn rb-del" hidden>이 예약 지우기</button></div>' +
      '</section>' +
    '</div>' +
    '<div class="rb-tail">' +
      '<button type="button" class="ndt-btn sm ghost rb-sample">예시로 되돌리기</button>' +
      '<span class="rb-msg" role="status" aria-live="polite"></span>' +
      '<span class="ndt-muted rb-priv">🔒 손님 이름·연락처는 이 브라우저에만 저장돼요(어디에도 보내지 않아요) · 같이 쓰는 PC라면 지난 예약은 지워 주세요</span>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = {
    find: $('.rb-find'), found: $('.rb-found'), setb: $('.rb-setb'), set: $('.rb-set'), shop: $('.rb-shop'), stay: $('.rb-stay'), mode: $('.rb-mode'), capk: $('.rb-capk'), cap: $('.rb-cap'), msgt: $('.rb-msgt'),
    warn: $('.rb-warn'), dlabel: $('.rb-dlabel'), drel: $('.rb-drel'), dpick: $('.rb-dpick'), sum: $('.rb-sum'), exnote: $('.rb-exnote'), list: $('.rb-list'), none: $('.rb-none'),
    form: $('.rb-form'), fk: $('.rb-fk'), fd: $('.rb-fd'), ft: $('.rb-ft'), fn: $('.rb-fn'), fp: $('.rb-fp'), ftel: $('.rb-ftel'), fm: $('.rb-fm'), hint: $('.rb-hint'), ferr: $('.rb-ferr'),
    save: $('.rb-save'), cancel: $('.rb-cancel'), del: $('.rb-del'), msg: $('.rb-msg')
  };

  function say(t, ms){ el.msg.textContent = t; clearTimeout(sayT); sayT = setTimeout(function(){ el.msg.textContent = ''; }, ms || 5000); }
  function focusQuiet(n){ if (!n) return; try { n.focus({ preventScroll: true }); } catch(e){ n.focus(); } }
  function byId(id){ for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function unitName(){ return cfg.mode === 'table' ? '테이블' : '명'; }
  function unitOf(x){ return cfg.mode === 'table' ? 1 : x.p; }
  function amount(n){ return cfg.mode === 'table' ? n + '테이블' : n + '명'; }
  function relDay(k){ var n = NDT.diffDays(NDT.dayKey(), k); return n === 0 ? '오늘' : n === 1 ? '내일' : n === -1 ? '어제' : n > 0 ? n + '일 뒤' : (-n) + '일 전'; }
  function dayItems(k){ return items.filter(function(x){ return x.d === k; }).sort(function(a, b){ return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; }); }
  function active(k, except){ return items.filter(function(x){ return x.d === k && x.id !== except && (x.st === 'book' || x.st === 'came'); }); }
  // [start, start+머무는 시간) 사이에 가장 많이 겹치는 순간의 자리 수 — 이미 들어 있는 예약만
  function peak(k, start, except){
    var L = active(k, except), end = start + cfg.stay, pts = [start], mx = 0;
    L.forEach(function(x){ var s = toMin(x.t); if (s > start && s < end) pts.push(s); });
    pts.forEach(function(pt){ var sum = 0; L.forEach(function(x){ var s = toMin(x.t); if (s <= pt && pt < s + cfg.stay) sum += unitOf(x); }); if (sum > mx) mx = sum; });
    return mx;
  }
  function overflowing(x){ return (x.st === 'book' || x.st === 'came') && peak(x.d, toMin(x.t), x.id) + unitOf(x) > cfg.cap; }

  // ── 설정 ──
  function paintSet(){
    el.shop.value = cfg.shop; el.stay.value = cfg.stay; el.cap.value = cfg.cap; el.msgt.value = cfg.msg;
    Array.prototype.forEach.call(el.mode.querySelectorAll('button'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === cfg.mode)); });
    el.capk.textContent = cfg.mode === 'table' ? '테이블 수(한 팀 = 한 테이블)' : '동시에 받을 수 있는 최대 인원';
  }

  // ── 그리기 ──
  function render(){
    var today = NDT.dayKey(), L = dayItems(day);
    el.dlabel.textContent = (day.slice(0, 4) !== today.slice(0, 4) ? day.slice(0, 4) + '년 ' : '') + NDT.dateKo(day, true);   // 다른 해는 연도도
    el.drel.textContent = relDay(day);
    el.drel.className = 'rb-drel' + (day === today ? ' is-today' : '');
    el.dpick.value = day;
    renderSum(L); renderList(L);
  }
  function renderSum(L){
    var today = NDT.dayKey(); L = L || dayItems(day);
    var live = L.filter(function(x){ return x.st !== 'cancel'; }), wait = L.filter(function(x){ return x.st === 'book'; });
    var ppl = function(a){ return a.reduce(function(s, x){ return s + x.p; }, 0); };
    var cnt = function(st){ return L.filter(function(x){ return x.st === st; }).length; };
    var next = null, nowM = new Date(NDT.now()).getHours() * 60 + new Date(NDT.now()).getMinutes();
    if (day === today) wait.some(function(x){ if (toMin(x.t) >= nowM - 30){ next = x; return true; } return false; });
    el.sum.innerHTML = L.length ?
      '<span class="rb-s"><i>예약</i><b class="rb-s-team">' + live.length + '팀</b></span>' +
      '<span class="rb-s"><i>총 인원</i><b class="rb-s-ppl">' + ppl(live) + '명</b></span>' +
      '<span class="rb-s is-wait"><i>아직 안 온 예약</i><b class="rb-s-wait">' + wait.length + '팀 · ' + ppl(wait) + '명</b></span>' +
      '<span class="rb-s rb-s-etc">방문 ' + cnt('came') + ' · 노쇼 ' + cnt('noshow') + ' · 취소 ' + cnt('cancel') + '</span>' +
      (next ? '<span class="rb-s rb-s-next">다음 손님 <b>' + NDT.esc(next.t) + ' ' + NDT.esc(next.n) + ' ' + next.p + '명</b>' + (toMin(next.t) > nowM ? ' · ' + NDT.dur(toMin(next.t) - nowM) + ' 뒤' : ' · 도착 시간 지남') + '</span>' : '')
      : '<span class="rb-s rb-s-etc">예약 0팀</span>';
  }
  function renderList(L){
    el.list.innerHTML = L.map(function(x){
      var ov = overflowing(x), tel = digits(x.tel);
      return '<li class="rb-it st-' + x.st + (ov ? ' is-over' : '') + (x.id === editId ? ' is-edit' : '') + '" data-id="' + x.id + '">' +
        '<div class="rb-time">' + NDT.esc(x.t) + '<small>~' + hm(toMin(x.t) + cfg.stay) + '</small></div>' +
        '<div class="rb-who">' +
          '<p class="rb-name"><b>' + NDT.esc(x.n) + '</b> <span class="rb-p">' + x.p + '명</span>' + (x.ex ? ' <span class="rb-ex">예시</span>' : '') + (ov ? ' <span class="rb-ovb" title="머무는 시간 동안 최대를 넘어요">자리 넘침</span>' : '') + '</p>' +
          (x.tel ? '<p class="rb-tel">' + (tel.length >= 8 ? '<a href="tel:' + tel + '">' + NDT.esc(x.tel) + '</a>' : NDT.esc(x.tel)) + '</p>' : '') +
          (x.memo ? '<p class="rb-memo">' + NDT.esc(x.memo) + '</p>' : '') +
        '</div>' +
        '<div class="rb-stseg" role="group" aria-label="' + NDT.esc(x.n) + ' 예약 상태">' + ST.map(function(s){
          return '<button type="button" class="rb-st" data-st="' + s[0] + '" aria-pressed="' + (x.st === s[0]) + '">' + s[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="rb-acts"><button type="button" class="ndt-btn sm rb-sms" aria-label="' + NDT.esc(x.n) + ' 예약 확인 문자 복사">문자 복사</button>' +
          '<button type="button" class="ndt-btn sm rb-edit" aria-label="' + NDT.esc(x.n) + ' 예약 고치기">고치기</button></div>' +
      '</li>';
    }).join('');
    el.none.hidden = L.length > 0;
    el.exnote.hidden = !items.some(function(x){ return x.ex; });
    if (flashId){ var li = el.list.querySelector('[data-id="' + flashId + '"]'); flashId = null; if (li){ li.classList.add('rb-flash'); if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); setTimeout(function(){ li.classList.remove('rb-flash'); }, 1300); } }
    if (!editId && !el.fd.dataset.touched) el.fd.value = day;
    hint(); renderFound();
  }

  // 넣기 전 안내: 「이 시간엔 이미 n명」
  function formVals(){ return { d: el.fd.value, t: el.ft.value, n: clean(el.fn.value, 30), p: int(el.fp.value, 0, 999, 0), tel: clean(el.ftel.value, 20), memo: clean(el.fm.value, 80) }; }
  function over(v){
    if (!DRX.test(v.d) || !TRX.test(v.t) || v.p < 1) return null;
    var start = toMin(v.t), has = peak(v.d, start, editId), add = cfg.mode === 'table' ? 1 : v.p;
    return { has: has, after: has + add, over: has + add > cfg.cap, range: v.t + '~' + hm(start + cfg.stay) };
  }
  function hint(){
    var v = formVals(), o = over(v);
    el.hint.className = 'rb-hint';
    if (!o){ el.hint.textContent = '시간과 인원을 넣으면 그 시간에 이미 몇 ' + (cfg.mode === 'table' ? '테이블' : '명') + '인지 알려 줘요 (머무는 시간 ' + NDT.dur(cfg.stay) + ' 기준)'; return; }
    if (o.over){ el.hint.classList.add('is-over'); el.hint.textContent = '⚠ ' + o.range + '에 이미 ' + amount(o.has) + ' — 넣으면 ' + amount(o.after) + '이 되어 최대 ' + amount(cfg.cap) + '을 넘어요'; }
    else { el.hint.classList.add('is-ok'); el.hint.textContent = o.range + '에 이미 ' + amount(o.has) + ' · 넣으면 ' + amount(o.after) + ' / 최대 ' + amount(cfg.cap); }
  }
  function resetForm(keepDay){
    NDT.disarm(el.save); NDT.disarm(el.del);
    editId = null; delete el.fd.dataset.touched;
    el.fd.value = keepDay || day; el.ft.value = ''; el.fn.value = ''; el.fp.value = '2'; el.ftel.value = ''; el.fm.value = ''; el.ferr.textContent = '';
    el.fk.textContent = '예약 넣기'; el.save.textContent = '예약 넣기'; el.cancel.hidden = true; el.del.hidden = true; el.form.classList.remove('is-edit');
  }
  function startEdit(x){
    NDT.disarm(el.save); NDT.disarm(el.del);
    editId = x.id; el.fd.dataset.touched = '1';
    el.fd.value = x.d; el.ft.value = x.t; el.fn.value = x.n; el.fp.value = x.p; el.ftel.value = x.tel; el.fm.value = x.memo; el.ferr.textContent = '';
    el.fk.textContent = '예약 고치기 · ' + x.n; el.save.textContent = '고친 내용 저장'; el.cancel.hidden = false; el.del.hidden = false; el.form.classList.add('is-edit');
    render(); focusQuiet(el.ft); if (el.form.scrollIntoView) el.form.scrollIntoView({ block: 'nearest' });
  }
  function commit(){
    var v = formVals();
    if (!DRX.test(v.d)){ el.ferr.textContent = '날짜를 골라 주세요'; focusQuiet(el.fd); return; }
    if (!TRX.test(v.t)){ el.ferr.textContent = '시간을 넣어 주세요 (예: 19:00)'; focusQuiet(el.ft); return; }
    if (!v.n){ el.ferr.textContent = '이름을 적어 주세요'; focusQuiet(el.fn); return; }
    if (v.p < 1){ el.ferr.textContent = '인원을 1명 이상으로 적어 주세요'; focusQuiet(el.fp); return; }
    var o = over(v), x = editId ? byId(editId) : null;
    function go(){
      var isNew = !x;
      if (isNew){
        if (items.length >= MAXN){ el.ferr.textContent = '예약은 ' + NDT.won(MAXN) + '개까지 저장돼요. 지난 예약을 지운 뒤 넣어 주세요'; return; }
        x = mk({ d: v.d, t: v.t, n: v.n, p: v.p, tel: v.tel, memo: v.memo, st: 'book' }, false); items.push(x);
      } else { x.d = v.d; x.t = v.t; x.n = v.n; x.p = v.p; x.tel = v.tel; x.memo = v.memo; x.ex = false; }
      var ok = save(), moved = day !== v.d; day = v.d; flashId = x.id;
      resetForm(day); render();
      say((isNew ? '넣었어요: ' : '고쳤어요: ') + NDT.dateKo(v.d) + ' ' + v.t + ' ' + v.n + ' ' + v.p + '명' + (o && o.over ? ' (자리 넘침)' : '') + (moved ? ' · 그날로 옮겨 보여 줘요' : '') + (ok ? '' : ' · 브라우저에는 저장하지 못했어요'));
      focusQuiet(isNew ? el.ft : el.list.querySelector('[data-id="' + x.id + '"] .rb-edit'));
    }
    if (o && o.over && el.save.dataset.ndtArm !== '1'){
      el.ferr.textContent = '이 시간엔 이미 ' + amount(o.has) + '이에요 · 그래도 넣으려면 한 번 더 눌러 주세요';
    }
    if (o && o.over) NDT.confirm2(el.save, '넘쳐도 넣기', go);
    else go();
  }

  // ── 찾기(모든 날짜) ──
  function renderFound(){
    if (!query){ el.found.hidden = true; el.found.innerHTML = ''; return; }
    var q = query.replace(/\s+/g, ''), qd = digits(query), today = NDT.dayKey();
    var hits = items.filter(function(x){ return x.n.replace(/\s+/g, '').indexOf(q) >= 0 || (qd.length >= 3 && digits(x.tel).indexOf(qd) >= 0) || (x.tel && x.tel.indexOf(query) >= 0); });
    // 오늘부터 다가오는 예약 먼저(가까운 순) → 지난 예약(최근 순)
    hits.sort(function(a, b){ var fa = a.d >= today, fb = b.d >= today; if (fa !== fb) return fa ? -1 : 1; var ka = a.d + a.t, kb = b.d + b.t; return fa ? (ka < kb ? -1 : 1) : (ka > kb ? -1 : 1); });
    var shown = hits.slice(0, 30);
    el.found.hidden = false;
    el.found.innerHTML = '<p class="rb-fh">‘' + NDT.esc(query) + '’ 찾은 예약 <b class="rb-fcount">' + hits.length + '</b>건' + (hits.length > 30 ? ' (가까운 30건만)' : '') + '<button type="button" class="ndt-btn sm rb-fclose">찾기 닫기</button></p>' +
      (shown.length ? '<ul class="rb-flist">' + shown.map(function(x){
        return '<li><button type="button" class="rb-fgo" data-id="' + x.id + '"><span class="rb-fdate">' + (x.d.slice(0, 4) !== today.slice(0, 4) ? x.d.slice(0, 4) + '. ' : '') + NDT.dateKo(x.d) + ' ' + NDT.esc(x.t) + '</span><b>' + NDT.esc(x.n) + '</b> ' + x.p + '명' + (x.tel ? ' · ' + NDT.esc(x.tel) : '') + ' <span class="rb-fst st-' + x.st + '">' + STN[x.st] + '</span></button></li>';
      }).join('') + '</ul>' : '<p class="rb-fnone">찾는 예약이 없어요.</p>');
  }

  // ── 문자 글 ──
  function smsText(x){
    var p = x.d.split('-');
    return cfg.msg.replace(/\{가게\}/g, cfg.shop || '').replace(/\{이름\}/g, x.n).replace(/\{날짜\}/g, (+p[1]) + '월 ' + (+p[2]) + '일(' + NDT.dateKo(x.d).slice(-2, -1) + ')')
      .replace(/\{시간\}/g, clock(x.t)).replace(/\{인원\}/g, String(x.p)).replace(/^\[\]\s*/, '');
  }

  // ── 이벤트 ──
  root.addEventListener('input', function(e){
    var t = e.target;
    if (t === el.find){ query = clean(t.value, 30); renderFound(); return; }
    if (t === el.shop){ cfg.shop = clean(t.value, 30); save(); return; }
    if (t === el.msgt){ cfg.msg = t.value.slice(0, 400) || DEFMSG; save(); return; }
    if (t === el.stay || t === el.cap){
      var v = t === el.stay ? int(t.value, 10, 720, 0) : int(t.value, 1, 9999, 0);
      if (!v) return;
      if (t === el.stay) cfg.stay = v; else cfg.cap = v;
      save(); render(); return;
    }
    if (t.closest && t.closest('.rb-form')){
      if (t === el.fd) el.fd.dataset.touched = '1';
      el.ferr.textContent = ''; NDT.disarm(el.save); hint();
    }
  });
  root.addEventListener('change', function(e){
    var t = e.target;
    if (t === el.dpick && DRX.test(t.value)){ day = t.value; render(); }
    if (t === el.stay || t === el.cap) paintSet();   // 범위를 벗어난 값은 저장된 값으로 되돌려 보여 줌
  });
  root.addEventListener('keydown', function(e){
    if (e.isComposing || e.keyCode === 229) return;
    var t = e.target;
    if (t === el.find && e.key === 'Escape'){ el.find.value = ''; query = ''; renderFound(); return; }
    if (e.key === 'Enter' && t.closest && t.closest('.rb-form') && t.tagName === 'INPUT'){ e.preventDefault(); commit(); }
    if (e.key === 'Escape' && editId && t.closest && t.closest('.rb-form')){ e.preventDefault(); resetForm(); render(); }
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('rb-prev')){ day = NDT.addDays(day, -1); render(); return; }
    if (b.classList.contains('rb-next')){ day = NDT.addDays(day, 1); render(); return; }
    if (b.classList.contains('rb-today')){ day = NDT.dayKey(); render(); return; }
    if (b === el.setb || b.classList.contains('rb-setx')){ var on = el.set.hidden; el.set.hidden = !on; el.setb.setAttribute('aria-expanded', String(on)); if (on){ paintSet(); focusQuiet(el.shop); } else focusQuiet(el.setb); return; }
    if (b.parentNode === el.mode){ cfg.mode = b.getAttribute('data-m') === 'table' ? 'table' : 'people'; save(); paintSet(); render(); say(cfg.mode === 'table' ? '이제 테이블 수로 자리를 따져요(한 팀 = 한 테이블)' : '이제 인원 수로 자리를 따져요'); return; }
    if (b.classList.contains('rb-msgdef')){ cfg.msg = DEFMSG; el.msgt.value = DEFMSG; save(); say('기본 문자 글로 바꿨어요'); return; }
    if (b.classList.contains('rb-fclose')){ el.find.value = ''; query = ''; renderFound(); focusQuiet(el.find); return; }
    if (b.classList.contains('rb-fgo')){ var f = byId(b.getAttribute('data-id')); if (f){ day = f.d; flashId = f.id; el.find.value = ''; query = ''; render(); } return; }
    if (b.classList.contains('rb-jump')){ if (el.form.scrollIntoView) el.form.scrollIntoView({ block: 'start' }); focusQuiet(el.ft); return; }
    if (b === el.save){ commit(); return; }
    if (b === el.cancel){ resetForm(); render(); return; }
    if (b === el.del){
      var dx = byId(editId); if (!dx){ resetForm(); render(); return; }
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ items = items.filter(function(y){ return y.id !== dx.id; }); save(); resetForm(); render(); say('지웠어요: ' + dx.t + ' ' + dx.n); });
      return;
    }
    if (b.classList.contains('rb-exdel')){ items = items.filter(function(x){ return !x.ex; }); if (cfg.shop === DEFCFG.shop) cfg.shop = ''; save(); render(); paintSet(); say('예시 예약을 지웠어요'); return; }
    if (b.classList.contains('rb-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로', function(){ items = sample(); cfg = loadCfg(null); store.clear(); day = NDT.dayKey(); resetForm(); paintSet(); render(); say('오늘 기준 예시 예약으로 되돌렸어요'); });
      return;
    }
    var li = b.closest('.rb-it'), x = li ? byId(li.getAttribute('data-id')) : null; if (!x) return;
    if (b.classList.contains('rb-st')){
      var st = b.getAttribute('data-st'); if (x.st === st) return;
      x.st = st; save(); render(); say(x.t + ' ' + x.n + ' → ' + STN[st]);
      focusQuiet(el.list.querySelector('[data-id="' + x.id + '"] .rb-st[data-st="' + st + '"]'));
    } else if (b.classList.contains('rb-sms')){
      if (b.dataset.busy) return; b.dataset.busy = '1';
      NDT.copy(smsText(x), { fallbackParent: li }).then(function(ok){
        b.textContent = ok ? '복사됨' : '아래에서 복사'; b.classList.toggle('ndt-ok', ok);
        say(ok ? x.n + '님 예약 확인 문자를 복사했어요 · 문자 앱에 붙여 넣으세요' : '자동 복사가 막혔어요 · 아래 글상자에서 복사하세요');
        setTimeout(function(){ b.textContent = '문자 복사'; b.classList.remove('ndt-ok'); delete b.dataset.busy; }, 1800);
      });
    } else if (b.classList.contains('rb-edit')){ startEdit(x); }
  });

  store.onChange(function(){ var d = load(); items = d.items; cfg = d.cfg; if (editId && !byId(editId)) resetForm(); paintSet(); render(); });
  NDT.onNewDay(function(k, old){ if (day === old) day = k; render(); });
  NDT.every(60000, function(){ if (day === NDT.dayKey()) renderSum(); });

  paintSet(); resetForm(); render();
});
