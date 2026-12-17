/* 신입 적응 체크리스트 — 실제로 쓰는 최소 기능판
   신입 이름·입사일 → 첫날·첫 주·첫 달·석 달 묶음으로 할 일이 날짜와 함께(입사일 + n일) · 체크하면 진행률 · 오늘 기준 늦은 항목 빨강
   항목마다 담당(본인·팀장·인사·짝꿍)·메모 · 더하기·고치기·지우기·순서 바꾸기(같은 묶음 안)
   「우리 회사 틀로 저장」 → 다음 신입은 이름·입사일만 바꿔 틀로 새로 시작 · 진행 상황 글 복사 · 인쇄 · 예시로 되돌리기
   날짜는 달력 날짜 기준(공휴일·영업일 계산 없음 — README T6) · 저장은 이 브라우저(NDT.store)만 */
NDT.register('onboarding-checklist', function(root, NDT){
  var store = NDT.store('onboarding-checklist');
  var GROUPS = [
    { k: 0, name: '첫날', from: 0, to: 0 },
    { k: 1, name: '첫 주', from: 1, to: 6 },
    { k: 2, name: '첫 달', from: 7, to: 29 },
    { k: 3, name: '석 달', from: 30, to: 120 }
  ];
  var WHO = ['본인', '팀장', '인사', '짝꿍'];
  var MAXOFF = 120, MAXN = 60;

  function today(){ return NDT.dayKey(NDT.now()); }
  function groupOf(off){ return off <= 0 ? 0 : off <= 6 ? 1 : off <= 29 ? 2 : 3; }
  function int(v, lo, hi, def){ v = Math.round(Number(v)); return isFinite(v) && v >= lo && v <= hi ? v : def; }
  function okKey(k){ return /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')) && !isNaN(new Date(String(k) + 'T00:00:00').getTime()); }
  function str(v, n){ return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); }
  function memoStr(v){ return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').slice(0, 300); }

  // 예시: 입사 10일째인 신입 — 첫날은 다 끝, 첫 주에 늦은 항목 2개, 첫 달·석 달은 아직
  function baseItems(){
    return [
      [0, '자리·명패·사물함 준비', '인사', '전날까지 자리 정리'],
      [0, '노트북·장비 받기', '인사', ''],
      [0, '메일·메신저·업무 계정 만들기', '인사', '비밀번호는 본인이 바꾸기'],
      [0, '짝꿍 소개·건물 둘러보기', '짝꿍', '화장실·탕비실·비상구'],
      [0, '팀 인사·점심 함께', '팀장', ''],
      [1, '팀 소개·조직도 설명', '팀장', ''],
      [2, '맡을 업무 설명·자료 받기', '짝꿍', ''],
      [3, '회사 규칙·보안 교육 듣기', '본인', '온라인 교육 30분'],
      [4, '자주 쓰는 프로그램 써 보기', '본인', ''],
      [5, '첫 주 돌아보기 대화', '팀장', '어려운 점 묻기'],
      [14, '첫 업무 혼자 해 보기', '본인', '짝꿍이 결과 같이 보기'],
      [21, '중간 면담', '팀장', ''],
      [28, '궁금한 점 모음 정리', '본인', ''],
      [60, '맡은 업무 범위 넓히기', '팀장', ''],
      [89, '석 달 정리 면담', '팀장', '잘한 점·다음 목표'],
      [90, '적응 기간 기록 정리', '인사', '']
    ];
  }
  function sample(){
    var t = today(), start = NDT.addDays(t, -10);
    var done = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 9: 1 };
    return { name: '(예시) 김민준', start: start, ex: 1, tpl: null,
      items: baseItems().map(function(r, i){ return { id: NDT.uid(), off: r[0], t: r[1], who: r[2], memo: r[3], done: !!done[i] }; }) };
  }
  function cleanItem(it){
    if (!it || typeof it !== 'object') return null;
    var t = str(it.t, 80); if (!t) return null;
    return { id: str(it.id, 24) || NDT.uid(), off: int(it.off, 0, MAXOFF, 0), t: t, who: WHO.indexOf(it.who) >= 0 ? it.who : '본인', memo: memoStr(it.memo), done: !!it.done };
  }
  function cleanTpl(tp){
    if (!tp || typeof tp !== 'object' || !Array.isArray(tp.items)) return null;
    var items = tp.items.map(cleanItem).filter(Boolean).slice(0, MAXN);
    if (!items.length) return null;
    items.forEach(function(x){ x.done = false; });
    return { at: Number(tp.at) || 0, items: items };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return sample();
    return { name: str(s.name, 40), start: okKey(s.start) ? s.start : today(), ex: s.ex ? 1 : 0, tpl: cleanTpl(s.tpl),
      items: s.items.map(cleanItem).filter(Boolean).slice(0, MAXN) };
  }
  var D = load(), editId = null, saveOk = true;
  function save(){ saveOk = store.set(D); el.warn.hidden = saveOk; }

  root.innerHTML =
    '<div class="oc-head">' +
      '<label class="oc-f"><span class="ndt-k">신입 이름</span><input class="ndt-in oc-name" type="text" maxlength="40" placeholder="예: 이서연" autocomplete="off"></label>' +
      '<label class="oc-f"><span class="ndt-k">입사일</span><input class="ndt-in oc-start" type="date"></label>' +
    '</div>' +
    '<p class="oc-ex ndt-noprint" hidden><span>예시 신입이에요. 이름과 입사일을 바꾸면 날짜가 다시 계산돼요.</span></p>' +
    '<div class="oc-sum"><p class="oc-pct" aria-live="polite"></p><div class="oc-bar" aria-hidden="true"><div class="oc-fill"></div></div><p class="oc-late"></p></div>' +
    '<div class="oc-list"></div>' +
    '<details class="oc-add ndt-noprint"><summary>할 일 더하기</summary>' +
      '<div class="oc-form">' +
        '<label class="oc-f"><span class="ndt-k">할 일</span><input class="ndt-in oc-at" type="text" maxlength="80" placeholder="예: 거래처 연락처 받기"></label>' +
        '<div class="oc-two">' +
          '<label class="oc-f"><span class="ndt-k">날짜</span><input class="ndt-in oc-ad" type="date"></label>' +
          '<label class="oc-f"><span class="ndt-k">담당</span><select class="ndt-in oc-aw">' + WHO.map(function(w){ return '<option>' + w + '</option>'; }).join('') + '</select></label>' +
        '</div>' +
        '<p class="oc-ag ndt-muted"></p>' +
        '<label class="oc-f"><span class="ndt-k">메모(선택)</span><input class="ndt-in oc-am" type="text" maxlength="300"></label>' +
        '<button type="button" class="ndt-btn pri oc-addb">더하기</button>' +
        '<p class="oc-amsg" aria-live="polite"></p>' +
      '</div>' +
    '</details>' +
    '<details class="oc-tpl ndt-noprint"><summary>우리 회사 틀 · 다음 신입 시작</summary>' +
      '<div class="oc-form">' +
        '<p class="oc-tinfo ndt-muted"></p>' +
        '<button type="button" class="ndt-btn oc-tsave">지금 목록을 우리 회사 틀로 저장</button>' +
        '<div class="oc-two">' +
          '<label class="oc-f"><span class="ndt-k">다음 신입 이름</span><input class="ndt-in oc-nn" type="text" maxlength="40" placeholder="예: 박지호"></label>' +
          '<label class="oc-f"><span class="ndt-k">입사일</span><input class="ndt-in oc-ns" type="date"></label>' +
        '</div>' +
        '<button type="button" class="ndt-btn pri oc-tnew">틀로 새로 시작</button>' +
        '<p class="oc-tmsg" aria-live="polite"></p>' +
      '</div>' +
    '</details>' +
    '<div class="ndt-row oc-acts ndt-noprint">' +
      '<button type="button" class="ndt-btn oc-copy">진행 상황 글 복사</button>' +
      '<button type="button" class="ndt-btn oc-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost oc-sample">예시로 되돌리기</button>' +
    '</div>' +
    '<p class="oc-warn" hidden>이 브라우저에 저장이 막혀 있어요(사생활 보호 창 등). 닫으면 내용이 사라질 수 있어요.</p>' +
    '<p class="ndt-muted oc-note ndt-noprint">날짜는 입사일에서 달력 날짜로 세요(공휴일은 따로 빼지 않아요). 내용은 이 브라우저에만 저장돼요.</p>';

  var $ = function(c){ return root.querySelector(c); };
  var el = { name: $('.oc-name'), start: $('.oc-start'), ex: $('.oc-ex'), pct: $('.oc-pct'), fill: $('.oc-fill'), late: $('.oc-late'), list: $('.oc-list'),
    at: $('.oc-at'), ad: $('.oc-ad'), aw: $('.oc-aw'), am: $('.oc-am'), ag: $('.oc-ag'), addb: $('.oc-addb'), amsg: $('.oc-amsg'), add: $('.oc-add'),
    tinfo: $('.oc-tinfo'), tsave: $('.oc-tsave'), nn: $('.oc-nn'), ns: $('.oc-ns'), tnew: $('.oc-tnew'), tmsg: $('.oc-tmsg'),
    copy: $('.oc-copy'), print: $('.oc-print'), sample: $('.oc-sample'), warn: $('.oc-warn'), acts: $('.oc-acts') };

  function dateOf(it){ return NDT.addDays(D.start, it.off); }
  function isLate(it){ return !it.done && NDT.diffDays(dateOf(it), today()) > 0; }
  function ordered(){
    var out = [];
    GROUPS.forEach(function(g){ D.items.forEach(function(it){ if (groupOf(it.off) === g.k) out.push(it); }); });
    return out;
  }
  function stats(){
    var n = D.items.length, d = 0, late = [];
    D.items.forEach(function(it){ if (it.done) d++; else if (isLate(it)) late.push(it); });
    return { n: n, d: d, pct: n ? Math.round(d * 100 / n) : 0, late: late };
  }
  function dayLabel(it){
    var k = dateOf(it), dd = NDT.diffDays(today(), k);
    var rel = dd === 0 ? '오늘' : dd === 1 ? '내일' : dd > 1 ? dd + '일 뒤' : '';
    return NDT.dateKo(k) + (it.off ? ' · ' + (it.off + 1) + '일째' : ' · 입사일') + (rel && !it.done ? ' · ' + rel : '');
  }

  function itemHtml(it, first, last){
    var late = isLate(it), id = NDT.esc(it.id);
    if (editId === it.id){
      return '<li class="oc-it oc-edit" data-id="' + id + '">' +
        '<label class="oc-f"><span class="ndt-k">할 일</span><input class="ndt-in oc-et" type="text" maxlength="80" value="' + NDT.esc(it.t) + '"></label>' +
        '<div class="oc-two">' +
          '<label class="oc-f"><span class="ndt-k">날짜</span><input class="ndt-in oc-ed" type="date" min="' + D.start + '" max="' + NDT.addDays(D.start, MAXOFF) + '" value="' + dateOf(it) + '"></label>' +
          '<label class="oc-f"><span class="ndt-k">담당</span><select class="ndt-in oc-ew">' + WHO.map(function(w){ return '<option' + (w === it.who ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select></label>' +
        '</div>' +
        '<label class="oc-f"><span class="ndt-k">메모</span><input class="ndt-in oc-em" type="text" maxlength="300" value="' + NDT.esc(it.memo) + '"></label>' +
        '<p class="oc-amsg oc-emsg" aria-live="polite"></p>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn pri oc-esave">저장</button><button type="button" class="ndt-btn oc-ecancel">취소</button><button type="button" class="ndt-btn ghost oc-del">지우기</button></div>' +
      '</li>';
    }
    return '<li class="oc-it' + (it.done ? ' done' : '') + (late ? ' late' : '') + '" data-id="' + id + '">' +
      '<label class="oc-lab"><input type="checkbox" class="oc-cb"' + (it.done ? ' checked' : '') + '><span class="oc-box" aria-hidden="true"></span>' +
        '<span class="oc-tx"><span class="oc-t">' + NDT.esc(it.t) + '</span>' +
        '<span class="oc-meta">' + (late ? '<span class="oc-lt">늦음 ' + NDT.diffDays(dateOf(it), today()) + '일</span> ' : '') + NDT.esc(dayLabel(it)) + ' · <b class="oc-who w' + WHO.indexOf(it.who) + '">' + NDT.esc(it.who) + '</b></span>' +
        (it.memo ? '<span class="oc-memo">' + NDT.esc(it.memo) + '</span>' : '') + '</span></label>' +
      '<div class="oc-tools ndt-noprint">' +
        '<button type="button" class="ndt-btn sm oc-up" aria-label="' + NDT.esc(it.t) + ' 위로"' + (first ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="ndt-btn sm oc-dn" aria-label="' + NDT.esc(it.t) + ' 아래로"' + (last ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="ndt-btn sm oc-ed1" aria-label="' + NDT.esc(it.t) + ' 고치기">고치기</button>' +
      '</div></li>';
  }
  function render(){
    if (document.activeElement !== el.name) el.name.value = D.name;
    el.start.value = D.start; el.ex.hidden = !D.ex;
    var s = stats();
    el.pct.innerHTML = '진행 <b>' + s.d + '</b> / ' + s.n + ' · <b>' + s.pct + '%</b>';
    el.fill.style.width = s.pct + '%';
    el.late.textContent = s.late.length ? '늦은 항목 ' + s.late.length + '개 — 빨간 칸부터 챙겨 주세요' : (s.n && s.d === s.n ? '모두 끝났어요. 수고했어요!' : '늦은 항목 없음');
    el.late.className = 'oc-late' + (s.late.length ? ' bad' : '');
    var html = '';
    GROUPS.forEach(function(g){
      var its = D.items.filter(function(it){ return groupOf(it.off) === g.k; });
      var gd = its.filter(function(it){ return it.done; }).length, gl = its.filter(isLate).length;
      var range = NDT.dateKo(NDT.addDays(D.start, g.from)) + (g.to > g.from ? ' ~ ' + NDT.dateKo(NDT.addDays(D.start, g.k === 3 ? 89 : g.to)) : '');
      html += '<section class="oc-g' + (its.length && gd === its.length ? ' gdone' : '') + '"><h4 class="oc-gh"><span>' + g.name + '</span><span class="oc-gr">' + range + '</span><span class="oc-gc">' + gd + '/' + its.length + (gl ? ' · <em>늦음 ' + gl + '</em>' : '') + '</span></h4>';
      html += its.length ? '<ul class="oc-ul">' + its.map(function(it, i){ return itemHtml(it, i === 0, i === its.length - 1); }).join('') + '</ul>' : '<p class="oc-none">이 묶음에 할 일이 없어요.</p>';
      html += '</section>';
    });
    el.list.innerHTML = html;
    el.tinfo.textContent = D.tpl ? '저장된 틀: 할 일 ' + D.tpl.items.length + '개' + (D.tpl.at ? ' · ' + NDT.dateKo(NDT.dayKey(D.tpl.at)) + ' 저장' : '') + '. 다음 신입 이름·입사일만 넣고 시작하세요.' : '아직 저장된 틀이 없어요. 지금 목록을 틀로 저장하면 다음 신입에게 그대로 다시 쓸 수 있어요(틀이 없으면 지금 목록으로 시작).';
    if (!el.ad.value) el.ad.value = D.start;
    el.ad.min = D.start; el.ad.max = NDT.addDays(D.start, MAXOFF); addHint();
  }
  function addHint(){
    var k = el.ad.value; if (!okKey(k)){ el.ag.textContent = ''; return; }
    var off = NDT.diffDays(D.start, k);
    el.ag.textContent = off < 0 ? '입사일보다 앞이라 첫날로 들어가요.' : off > MAXOFF ? '입사 ' + (MAXOFF + 1) + '일째까지만 넣을 수 있어요.' : '→ 「' + GROUPS[groupOf(off)].name + '」 묶음 · 입사 ' + (off + 1) + '일째';
  }
  function find(id){ for (var i = 0; i < D.items.length; i++) if (D.items[i].id === id) return i; return -1; }
  function offFrom(k){ return okKey(k) ? Math.min(Math.max(NDT.diffDays(D.start, k), 0), MAXOFF) : 0; }

  el.name.addEventListener('input', function(){ D.name = str(el.name.value, 40); if (D.ex){ D.ex = 0; el.ex.hidden = true; } save(); });
  el.name.addEventListener('change', render);
  el.start.addEventListener('change', function(){
    if (!okKey(el.start.value)){ el.start.value = D.start; return; }
    D.start = el.start.value; D.ex = 0; el.ad.value = D.start; save(); render(); NDT.say('입사일을 바꿔 날짜를 다시 계산했어요');
  });
  el.ad.addEventListener('input', addHint); el.ad.addEventListener('change', addHint);

  el.list.addEventListener('change', function(e){
    var cb = e.target.closest('.oc-cb'); if (!cb) return;
    var li = cb.closest('.oc-it'), i = find(li.getAttribute('data-id')); if (i < 0) return;
    D.items[i].done = cb.checked; save(); render();
    var s = stats(); NDT.say((cb.checked ? '끝냄' : '되돌림') + ' · 진행 ' + s.pct + '%');
    var again = el.list.querySelector('.oc-it[data-id="' + D.items[i].id + '"] .oc-cb'); if (again) again.focus();
  });
  el.list.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    var li = b.closest('.oc-it'), id = li && li.getAttribute('data-id'), i = find(id); if (i < 0) return;
    if (b.classList.contains('oc-up') || b.classList.contains('oc-dn')){
      var g = groupOf(D.items[i].off), dir = b.classList.contains('oc-up') ? -1 : 1, j = i + dir;
      while (j >= 0 && j < D.items.length && groupOf(D.items[j].off) !== g) j += dir;
      if (j < 0 || j >= D.items.length) return;
      var tmp = D.items[i]; D.items[i] = D.items[j]; D.items[j] = tmp;
      save(); render();
      var nb = el.list.querySelector('.oc-it[data-id="' + id + '"] ' + (dir < 0 ? '.oc-up' : '.oc-dn'));
      if (nb && nb.disabled) nb = el.list.querySelector('.oc-it[data-id="' + id + '"] ' + (dir < 0 ? '.oc-dn' : '.oc-up'));
      if (nb) nb.focus();
      NDT.say(dir < 0 ? '위로 옮겼어요' : '아래로 옮겼어요');
    } else if (b.classList.contains('oc-ed1')){
      editId = id; render(); var t = el.list.querySelector('.oc-et'); if (t) t.focus();
    } else if (b.classList.contains('oc-ecancel')){
      editId = null; render(); focusItem(id);
    } else if (b.classList.contains('oc-esave')){
      saveEdit(li, i);
    } else if (b.classList.contains('oc-del')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ var t = D.items[i].t; D.items.splice(i, 1); editId = null; save(); render(); NDT.say(t + ' 지웠어요'); });
    }
  });
  el.list.addEventListener('keydown', function(e){
    if (!e.target.closest('.oc-edit')) return;
    if (e.key === 'Escape'){ var id = editId; editId = null; render(); focusItem(id); }
    else if (e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); var li = e.target.closest('.oc-it'); saveEdit(li, find(li.getAttribute('data-id'))); }
  });
  function focusItem(id){ var b = el.list.querySelector('.oc-it[data-id="' + id + '"] .oc-ed1'); if (b) b.focus(); }
  function saveEdit(li, i){
    if (i < 0) return;
    var t = str(li.querySelector('.oc-et').value, 80);
    if (!t){ li.querySelector('.oc-et').focus(); NDT.say('할 일 이름을 적어 주세요'); return; }
    var ev = li.querySelector('.oc-ed').value;
    if (okKey(ev) && NDT.diffDays(D.start, ev) > MAXOFF){ li.querySelector('.oc-emsg').textContent = '입사 ' + (MAXOFF + 1) + '일째(' + NDT.dateKo(NDT.addDays(D.start, MAXOFF)) + ')까지만 넣을 수 있어요.'; li.querySelector('.oc-ed').focus(); return; }
    var it = D.items[i]; it.t = t; it.off = offFrom(li.querySelector('.oc-ed').value) || (okKey(li.querySelector('.oc-ed').value) ? 0 : it.off);
    it.who = WHO.indexOf(li.querySelector('.oc-ew').value) >= 0 ? li.querySelector('.oc-ew').value : it.who; it.memo = memoStr(li.querySelector('.oc-em').value);
    var id = it.id; editId = null; save(); render(); focusItem(id); NDT.say('고쳤어요');
  }

  el.addb.addEventListener('click', addItem);
  [el.at, el.am].forEach(function(x){ x.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); addItem(); } }); });
  function addItem(){
    var t = str(el.at.value, 80);
    if (!t){ el.amsg.textContent = '할 일 이름을 적어 주세요.'; el.at.focus(); return; }
    if (D.items.length >= MAXN){ el.amsg.textContent = '할 일은 ' + MAXN + '개까지 넣을 수 있어요.'; return; }
    if (okKey(el.ad.value) && NDT.diffDays(D.start, el.ad.value) > MAXOFF){ el.amsg.textContent = '입사 ' + (MAXOFF + 1) + '일째(' + NDT.dateKo(NDT.addDays(D.start, MAXOFF)) + ')까지만 넣을 수 있어요. 날짜를 앞으로 당겨 주세요.'; el.ad.focus(); return; }
    var off = offFrom(el.ad.value);
    D.items.push({ id: NDT.uid(), off: off, t: t, who: el.aw.value, memo: memoStr(el.am.value), done: false });
    save(); el.at.value = ''; el.am.value = ''; render();
    el.amsg.textContent = '「' + t + '」' + ' — ' + GROUPS[groupOf(off)].name + ' 묶음에 더했어요.'; el.at.focus();
  }

  el.tsave.addEventListener('click', function(){
    if (!D.items.length){ el.tmsg.textContent = '틀로 저장할 할 일이 없어요.'; return; }
    D.tpl = { at: NDT.now(), items: D.items.map(function(it){ return { id: NDT.uid(), off: it.off, t: it.t, who: it.who, memo: it.memo, done: false }; }) };
    save(); render(); el.tmsg.textContent = '할 일 ' + D.tpl.items.length + '개를 우리 회사 틀로 저장했어요(체크는 빼고).';
  });
  el.tnew.addEventListener('click', function(){
    var nm = str(el.nn.value, 40), st = el.ns.value;
    if (!nm){ el.tmsg.textContent = '다음 신입 이름을 적어 주세요.'; el.nn.focus(); return; }
    if (!okKey(st)){ el.tmsg.textContent = '입사일을 골라 주세요.'; el.ns.focus(); return; }
    NDT.confirm2(el.tnew, '한 번 더 누르면 새로 시작', function(){
      var src = D.tpl ? D.tpl.items : D.items;
      if (!D.tpl) D.tpl = { at: NDT.now(), items: D.items.map(function(it){ return { id: NDT.uid(), off: it.off, t: it.t, who: it.who, memo: it.memo, done: false }; }) };
      D.items = src.map(function(it){ return { id: NDT.uid(), off: it.off, t: it.t, who: it.who, memo: it.memo, done: false }; });
      D.name = nm; D.start = st; D.ex = 0; editId = null; el.nn.value = ''; el.ns.value = ''; el.ad.value = st;
      save(); render(); el.tmsg.textContent = nm + ' 님 체크리스트를 틀로 새로 만들었어요.'; NDT.say(el.tmsg.textContent);
    });
  });

  function progressText(){
    var s = stats(), lines = [];
    lines.push('[신입 적응 진행] ' + (D.name || '신입') + ' · 입사 ' + NDT.dateKo(D.start) + ' · 오늘 ' + NDT.dateKo(today()));
    lines.push('진행 ' + s.d + '/' + s.n + ' (' + s.pct + '%) · 늦은 항목 ' + s.late.length + '개');
    GROUPS.forEach(function(g){
      var its = D.items.filter(function(it){ return groupOf(it.off) === g.k; }); if (!its.length) return;
      lines.push(''); lines.push('■ ' + g.name + ' ' + its.filter(function(it){ return it.done; }).length + '/' + its.length);
      its.forEach(function(it){
        lines.push((it.done ? '✓ ' : isLate(it) ? '! ' : '□ ') + it.t + ' (' + NDT.dateKo(dateOf(it)) + ' · ' + it.who + (isLate(it) ? ' · 늦음 ' + NDT.diffDays(dateOf(it), today()) + '일' : '') + ')' + (it.memo ? ' — ' + it.memo.replace(/\n+/g, ' ') : ''));
      });
    });
    return lines.join('\n');
  }
  el.copy.addEventListener('click', function(){ NDT.copy(progressText(), { btn: el.copy, fallbackParent: root }); });
  el.print.addEventListener('click', function(){
    var t = '신입 적응 체크리스트 — ' + (D.name || '신입') + ' (입사 ' + NDT.dateKo(D.start) + ')';
    NDT.print(root, t, { fileName: '신입적응_' + (D.name || '신입').replace(/[\\/:*?"<>|()]/g, '').replace(/\s+/g, '') + '_' + D.start });
  });
  el.sample.addEventListener('click', function(){
    NDT.confirm2(el.sample, '한 번 더 누르면 되돌려요', function(){ var tp = D.tpl; D = sample(); D.tpl = tp; editId = null; el.ad.value = ''; save(); render(); NDT.say('예시로 되돌렸어요(저장한 틀은 그대로)'); });
  });

  store.onChange(function(){ if (editId) return; D = load(); render(); });
  NDT.onNewDay(render);
  render();
});
