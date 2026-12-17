/* 회의록 양식기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   회의명·날짜·참석자 · 결정 사항 · 할 일(담당·기한) 줄 추가·지우기
   「회의록 복사」 = 메일·메신저에 바로 붙는 글 · 인쇄 · 쓰던 내용은 이 브라우저에 자동 저장 · 새 회의록 · 예시로 되돌리기
   여러 줄을 결정 사항·할 일 칸에 붙여 넣으면 줄마다 한 칸씩 나눠 넣음 · Enter = 다음 줄
   엑셀에서 복사한 할 일 표(할 일 | 담당 | 기한)를 붙이면 담당·기한 칸까지 나눠 넣음(제목 줄은 건너뜀) · CSV 글도(첫 줄이 「할 일,담당,기한」 같은 제목일 때)
   같은 도구를 다른 탭에도 열어 두면 서로 따라 바뀜(받는 쪽은 저장하지 않음) · 저장이 막힌 창이면 아래 안내 줄이 경고로
   인쇄: 화면에서 숨긴 .mm-sheet(입력칸 없이 글자만)를 NDT.print(root, 제목)로 — 제목 = 「PDF로 저장」 파일 이름 · 입력칸은 모두 .ndt-noprint 안에 둘 것 */
NDT.register('meeting-minutes', function(root, NDT){
  var store = NDT.store('meeting-minutes');
  var MAXD = 30, MAXT = 30, DAY = '일월화수목금토', EX = '(예시)';

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function day(add){ var d = new Date(NDT.now()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (add || 0)); return ymd(d); }
  // 오늘부터 n 평일 뒤(토·일 건너뜀) — 예시 할 일 기한용
  function workday(n){ var d = new Date(NDT.now()); d.setHours(12, 0, 0, 0); while (n > 0){ d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return ymd(d); }
  function toDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], 12); return d.getMonth() === +m[2] - 1 ? d : null;
  }
  function okDate(s){ return toDate(s) ? s : ''; }
  function longDate(s){ var d = toDate(s); return d ? d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DAY[d.getDay()] + ')' : ''; }
  // 기한: 「10월 5일(월)」 — 회의 날짜와 해가 다르면 해도 붙임
  function shortDate(s){
    var d = toDate(s), b = toDate(st.date); if (!d) return '';
    return (b && b.getFullYear() !== d.getFullYear() ? d.getFullYear() + '년 ' : '') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + DAY[d.getDay()] + ')';
  }
  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }

  // ── 상태 ──
  function mkD(t){ return { id: NDT.uid(), t: one(t, 300) }; }
  function mkT(x){ x = x && typeof x === 'object' ? x : {}; return { id: NDT.uid(), t: one(x.t, 200), who: one(x.who, 40), due: okDate(x.due) }; }
  function sample(){
    return { title: EX + ' 영업팀 주간 회의', date: day(0), people: EX + ' 최 팀장, 김 대리, 이 주임, 박 사원',
      dec: [EX + ' 신제품 안내 메일은 다음 주 화요일 오전에 보낸다', EX + ' 거래처 방문은 두 명씩 짝지어 간다'].map(mkD),
      todo: [{ t: EX + ' 안내 메일 초안 쓰기', who: '김 대리', due: workday(3) }, { t: EX + ' 방문할 거래처 목록 정리', who: '이 주임', due: workday(2) },
        { t: EX + ' 지난달 실적 표 공유', who: '박 사원', due: workday(1) }].map(mkT) };
  }
  function blank(){ return { title: '', date: day(0), people: '', dec: [mkD('')], todo: [mkT()] }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.dec) || !Array.isArray(s.todo)) return sample();
    var o = { title: one(s.title, 80), date: okDate(s.date), people: one(s.people, 200),
      dec: s.dec.slice(0, MAXD).map(function(x){ return mkD(x && typeof x === 'object' ? x.t : x); }), todo: s.todo.slice(0, MAXT).map(mkT) };
    if (!o.dec.length) o.dec.push(mkD(''));
    if (!o.todo.length) o.todo.push(mkT());
    return o;
  }
  function plain(){ return { title: st.title, date: st.date, people: st.people, dec: st.dec.map(function(x){ return x.t; }), todo: st.todo.map(function(x){ return { t: x.t, who: x.who, due: x.due }; }) }; }
  // 저장이 막힌 창(사생활 보호 창 등)이면 아래 안내 줄을 경고로 — 「자동 저장돼요」를 믿고 창을 닫아 회의록을 잃지 않게
  var saveOk = true;
  function save(){
    var o = plain(); o.v = 1; var ok = store.set(o);
    if (ok !== saveOk){ saveOk = ok; el.foot.textContent = ok ? FOOT : '이 창에서는 저장이 막혀 있어요(사생활 보호 창 등). 창을 닫기 전에 「회의록 복사」로 옮겨 두세요.'; el.foot.classList.toggle('bad', !ok); }
  }
  function filled(list){ return list.filter(function(x){ return x.t.trim(); }); }
  function hasEx(){ return [st.title, st.people].concat(st.dec.map(function(x){ return x.t; }), st.todo.map(function(x){ return x.t; })).some(function(s){ return s.indexOf(EX) >= 0; }); }
  function idxOf(list, id){ for (var k = 0; k < list.length; k++) if (list[k].id === id) return k; return -1; }

  // 메일·메신저에 바로 붙는 글
  function text(){
    var L = [], d = filled(st.dec), t = filled(st.todo);
    L.push('[회의록]' + (st.title.trim() ? ' ' + st.title.trim() : ''));
    if (st.date) L.push('· 날짜: ' + longDate(st.date));
    if (st.people.trim()) L.push('· 참석: ' + st.people.trim());
    L.push('', '■ 결정 사항');
    if (d.length) d.forEach(function(x, i){ L.push((i + 1) + '. ' + x.t.trim()); }); else L.push('(없음)');
    L.push('', '■ 할 일');
    if (t.length) t.forEach(function(x, i){
      var tail = [x.who.trim() ? '담당 ' + x.who.trim() : '', x.due ? shortDate(x.due) + '까지' : ''].filter(Boolean).join(' · ');
      L.push((i + 1) + '. ' + x.t.trim() + (tail ? ' — ' + tail : ''));
    }); else L.push('(없음)');
    return L.join('\n');
  }
  // 인쇄용 한 장
  function sheet(){
    var d = filled(st.dec), t = filled(st.todo);
    var info = [['회의명', st.title], ['날짜', longDate(st.date)], ['참석자', st.people]].map(function(r){ return '<tr><th>' + r[0] + '</th><td>' + NDT.esc(r[1]) + '</td></tr>'; }).join('');
    return '<table class="mm-s-info"><tbody>' + info + '</tbody></table>' +
      '<p class="mm-s-h">결정 사항</p>' + (d.length ? '<ol class="mm-s-dec">' + d.map(function(x){ return '<li>' + NDT.esc(x.t) + '</li>'; }).join('') + '</ol>' : '<p class="mm-s-none">(없음)</p>') +
      '<p class="mm-s-h">할 일</p>' + (t.length ? '<table class="mm-s-todo"><thead><tr><th>번호</th><th>할 일</th><th>담당</th><th>기한</th></tr></thead><tbody>' +
        t.map(function(x, i){ return '<tr><td class="c">' + (i + 1) + '</td><td>' + NDT.esc(x.t) + '</td><td class="c">' + NDT.esc(x.who) + '</td><td class="c">' + NDT.esc(shortDate(x.due)) + '</td></tr>'; }).join('') +
        '</tbody></table>' : '<p class="mm-s-none">(없음)</p>');
  }

  // ── 화면 ──
  var st = load();
  root.innerHTML =
    '<div class="mm-edit ndt-noprint">' +
      '<p class="mm-note"><b>예시</b><span>「(예시)」가 붙은 칸은 연습용이에요. 내 회의로 바꾸거나 「새 회의록」으로 비우고 시작하세요.</span></p>' +
      '<div class="mm-head">' +
        '<label class="mm-f mm-tf"><span class="ndt-k">회의명</span><input class="ndt-in mm-title" maxlength="80" autocomplete="off" placeholder="예: 영업팀 주간 회의"></label>' +
        '<label class="mm-f mm-df"><span class="ndt-k">날짜</span><input class="ndt-in mm-date" type="date"></label>' +
        '<label class="mm-f mm-pf"><span class="ndt-k">참석자</span><input class="ndt-in mm-people" maxlength="200" autocomplete="off" placeholder="예: 최 팀장, 김 대리, 이 주임"></label>' +
      '</div>' +
      '<div class="mm-sec"><p class="mm-h">결정 사항 <span class="mm-cnt mm-dc"></span></p><ol class="mm-list mm-dec" aria-label="결정 사항"></ol>' +
        '<div><button type="button" class="ndt-btn sm mm-dadd">+ 결정 추가</button></div></div>' +
      '<div class="mm-sec"><p class="mm-h">할 일 <span class="mm-cnt mm-tc"></span></p><ol class="mm-list mm-todo" aria-label="할 일"></ol>' +
        '<div><button type="button" class="ndt-btn sm mm-tadd">+ 할 일 추가</button></div></div>' +
      '<div class="mm-btns ndt-row">' +
        '<button type="button" class="ndt-btn pri mm-copy">회의록 복사</button>' +
        '<button type="button" class="ndt-btn mm-print">인쇄</button>' +
        '<button type="button" class="ndt-btn mm-new">새 회의록</button>' +
        '<button type="button" class="ndt-btn ghost mm-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<div class="mm-fbp"></div>' +
      '<p class="mm-msg" aria-live="polite"><span class="mm-msgt"></span><button type="button" class="ndt-btn sm mm-undo" hidden>되돌리기</button></p>' +
      '<details class="mm-pv"><summary>복사될 글 미리 보기</summary><pre class="mm-pre"></pre></details>' +
      '<p class="ndt-muted mm-foot"></p>' +
    '</div>' +
    '<div class="mm-sheet" aria-hidden="true"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.mm-note'), title: $('.mm-title'), date: $('.mm-date'), people: $('.mm-people'), dec: $('.mm-dec'), todo: $('.mm-todo'),
    dc: $('.mm-dc'), tc: $('.mm-tc'), copy: $('.mm-copy'), fbp: $('.mm-fbp'), msgt: $('.mm-msgt'), undo: $('.mm-undo'), pre: $('.mm-pre'), sheet: $('.mm-sheet'), foot: $('.mm-foot') };
  var FOOT = '쓰던 내용은 이 브라우저에만 자동 저장돼요. 복사한 글은 메일·메신저에 그대로 붙여 넣으면 돼요.';
  el.foot.textContent = FOOT;

  function decHtml(x, k){
    var no = k + 1;
    return '<li data-id="' + x.id + '"><span class="mm-no" aria-hidden="true">' + no + '</span>' +
      '<div class="mm-grow" data-v="' + NDT.esc(x.t) + '"><textarea class="ndt-in mm-dt" rows="1" maxlength="300" aria-label="결정 사항 ' + no + '" placeholder="정한 것을 한 줄로">' + NDT.esc(x.t) + '</textarea></div>' +
      '<button type="button" class="ndt-btn sm ghost mm-del" aria-label="결정 사항 ' + no + ' 지우기">✕</button></li>';
  }
  function todoHtml(x, k){
    var no = k + 1;
    return '<li data-id="' + x.id + '"><span class="mm-no" aria-hidden="true">' + no + '</span>' +
      '<div class="mm-grow" data-v="' + NDT.esc(x.t) + '"><textarea class="ndt-in mm-tt" rows="1" maxlength="200" aria-label="할 일 ' + no + '" placeholder="할 일">' + NDT.esc(x.t) + '</textarea></div>' +
      '<button type="button" class="ndt-btn sm ghost mm-del" aria-label="할 일 ' + no + ' 지우기">✕</button>' +
      '<div class="mm-meta">' +
        '<input class="ndt-in mm-who" maxlength="40" autocomplete="off" aria-label="할 일 ' + no + ' 담당" placeholder="담당" value="' + NDT.esc(x.who) + '">' +
        '<input class="ndt-in mm-due" type="date" aria-label="할 일 ' + no + ' 기한" title="기한" value="' + NDT.esc(x.due) + '">' +
      '</div></li>';
  }
  // 글이 길면 칸이 저절로 늘어남: 감싼 .mm-grow 의 보이지 않는 글자 복사본(data-v)이 높이를 정함(CSS) — 글꼴·폭이 바뀌어도 그대로 맞음
  function grow(ta){ ta.parentNode.setAttribute('data-v', ta.value); }
  function renderDec(){ el.dec.innerHTML = st.dec.map(decHtml).join(''); }
  function renderTodo(){ el.todo.innerHTML = st.todo.map(todoHtml).join(''); }
  function side(){
    el.note.hidden = !hasEx();
    el.dc.textContent = filled(st.dec).length + '개';
    el.tc.textContent = filled(st.todo).length + '개 · 담당·기한';
    el.pre.textContent = text();
    el.sheet.innerHTML = sheet();
  }
  function changed(){ save(); side(); }
  function all(){ el.title.value = st.title; el.date.value = st.date; el.people.value = st.people; renderDec(); renderTodo(); side(); }
  function focusAt(list, k, c){ var li = list.children[k], i = li && li.querySelector(c); if (i) i.focus(); }

  // 알림 한 줄 + 「되돌리기」(지우기·여러 줄 붙여넣기 직후 12초)
  var undoSnap = null, msgTimer = 0;
  function say(t, snap){
    el.msgt.textContent = t; undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  el.undo.addEventListener('click', function(){
    if (!undoSnap) return;
    var s = undoSnap; st.dec = s.dec.map(mkD); st.todo = s.todo.map(mkT); undoSnap = null;
    changed(); renderDec(); renderTodo(); say('되돌렸어요.');
  });

  // ── 입력 ──
  el.title.addEventListener('input', function(){ st.title = one(el.title.value, 80); changed(); });
  el.people.addEventListener('input', function(){ st.people = one(el.people.value, 200); changed(); });
  function onDate(){ st.date = okDate(el.date.value); changed(); }
  el.date.addEventListener('input', onDate); el.date.addEventListener('change', onDate);
  root.addEventListener('input', function(e){
    var t = e.target, c = t.classList; if (!c) return;
    var isD = c.contains('mm-dt'), isT = c.contains('mm-tt') || c.contains('mm-who') || c.contains('mm-due');
    if (!isD && !isT) return;
    var list = isD ? st.dec : st.todo, k = idxOf(list, t.closest('li').getAttribute('data-id')); if (k < 0) return;
    if (c.contains('mm-dt') || c.contains('mm-tt')){
      if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[\r\n]+/g, ' ');
      list[k].t = one(t.value, isD ? 300 : 200); grow(t);
    } else if (c.contains('mm-who')) list[k].who = one(t.value, 40);
    else list[k].due = okDate(t.value);
    changed();
  });
  root.addEventListener('change', function(e){ var t = e.target; if (t.classList && t.classList.contains('mm-due')){ var k = idxOf(st.todo, t.closest('li').getAttribute('data-id')); if (k >= 0){ st.todo[k].due = okDate(t.value); changed(); } } });

  function addDec(at, focus){
    if (st.dec.length >= MAXD){ say('결정 사항은 ' + MAXD + '개까지 적을 수 있어요.'); return; }
    st.dec.splice(at, 0, mkD('')); changed(); renderDec(); if (focus) focusAt(el.dec, at, '.mm-dt');
  }
  function addTodo(at, focus){
    if (st.todo.length >= MAXT){ say('할 일은 ' + MAXT + '개까지 적을 수 있어요.'); return; }
    st.todo.splice(at, 0, mkT()); changed(); renderTodo(); if (focus) focusAt(el.todo, at, '.mm-tt');
  }
  $('.mm-dadd').addEventListener('click', function(){ addDec(st.dec.length, true); });
  $('.mm-tadd').addEventListener('click', function(){ addTodo(st.todo.length, true); });

  // Enter: 결정 사항 → 아래에 새 줄 · 할 일 → 담당 → 다음 할 일(마지막이면 새 줄)
  root.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, c = t.classList; if (!c) return;
    if (c.contains('mm-dt')){
      e.preventDefault(); if (!t.value.trim()) return;
      addDec(idxOf(st.dec, t.closest('li').getAttribute('data-id')) + 1, true);
    } else if (c.contains('mm-tt')){
      e.preventDefault(); t.closest('li').querySelector('.mm-who').focus();
    } else if (c.contains('mm-who')){
      e.preventDefault();
      var k = idxOf(st.todo, t.closest('li').getAttribute('data-id'));
      if (k === st.todo.length - 1) addTodo(k + 1, true); else focusAt(el.todo, k + 1, '.mm-tt');
    }
  });

  // 지우기(줄이 하나뿐이면 비우기만)
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.mm-del') : null; if (!b) return;
    var isD = !!b.closest('.mm-dec'), list = isD ? st.dec : st.todo, k = idxOf(list, b.closest('li').getAttribute('data-id')); if (k < 0) return;
    var before = plain();
    if (list.length > 1) list.splice(k, 1); else list[0] = isD ? mkD('') : mkT();
    changed(); if (isD) renderDec(); else renderTodo();
    if (e.detail === 0){ var box = isD ? el.dec : el.todo, dels = box.querySelectorAll('.mm-del'); (dels[Math.min(k, dels.length - 1)] || $(isD ? '.mm-dadd' : '.mm-tadd')).focus(); }
    say((isD ? '결정 사항 ' : '할 일 ') + (k + 1) + '번을 지웠어요.', before);
  });

  // 여러 줄 붙여넣기 → 줄마다 한 칸 (앞의 「-」「•」「1.」 같은 표시는 뗌)
  //   엑셀에서 복사한 할 일 표(할 일 | 담당 | 기한, 탭으로 나뉨)는 담당·기한 칸까지 나눠 넣고, 제목 줄(할 일·담당·기한·안건…)은 건너뜀
  var BUL = /^\s*(?:[-*•·▪■□○●▶]+|\d+[.)])\s*/;
  var TH = { t: /^(할\s?일|할 일 내용|업무|업무 ?내용|내용|과제|실행 ?과제|항목|액션|액션 ?아이템|action( item)?|todo|to-?do)$/i, who: /^(담당|담당자|담당자명|담당 ?부서|책임자|누가|owner)$/i,
    due: /^(기한|마감|마감일|마감 ?기한|기일|날짜|일자|언제까지|완료일|완료 ?기한|완료 ?예정일?|due)$/i,
    other: /^(번호|순번|no\.?|#|안건|결정|결정 ?사항|논의|논의 ?내용|비고|메모|상태|진행|구분)$/i };
  function headCell(x){ x = x.trim(); return !x || TH.t.test(x) || TH.who.test(x) || TH.due.test(x) || TH.other.test(x); }
  function dueOf(s){   // 「2026-10-07」「2026. 10. 7.」「10/7」「10월 7일(수)까지」「2026-10-07 0:00」「2026년 10월 7일 수요일」 → YYYY-MM-DD (못 읽으면 '')
    s = String(s || '').trim().replace(/\s*까지$/, '').replace(/\s+(오전|오후)?\s*\d{1,2}:\d{2}(:\d{2})?$/, '').replace(/\s*\(?[일월화수목금토](요일)?\)?$/, '').trim();
    var m, y, mo, d, b = toDate(st.date) || new Date(NDT.now());
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/.exec(s))){ y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/.exec(s))){
      y = b.getFullYear(); mo = +m[1]; d = +m[2];
      if (new Date(y, mo - 1, d, 12) < new Date(y, b.getMonth(), b.getDate() - 60, 12)) y++;   // 회의보다 두 달 넘게 앞이면 다음 해(12월 회의에 「1/5」)
    } else return '';
    return okDate(y + '-' + pad(mo) + '-' + pad(d));
  }
  function todoOf(cells, map){   // 표 한 줄 → { t, who, due } (못 읽은 칸은 할 일 글 뒤에 괄호로 남김 — 버리지 않음)
    cells = cells.map(function(x){ return x.trim(); });
    var t, who = '', due = '', extra = [];
    if (map){
      t = cells[map.t] || ''; if (map.who >= 0) who = cells[map.who] || '';
      if (map.due >= 0 && cells[map.due]){ due = dueOf(cells[map.due]); if (!due) extra.push(cells[map.due]); }
    } else {
      var rest = cells.filter(Boolean); if (rest.length > 1 && /^\d+[.)]?$/.test(rest[0])) rest.shift();   // 맨 앞 번호 칸
      t = rest.shift() || '';
      rest.forEach(function(x){ var d = dueOf(x); if (d && !due) due = d; else if (!who && x.length <= 20) who = x; else extra.push(x); });
    }
    t = t.replace(BUL, '').trim(); if (extra.length) t = (t ? t + ' ' : '') + '(' + extra.join(', ') + ')';
    return { t: t, who: who, due: due };
  }
  root.addEventListener('paste', function(e){
    var t = e.target, c = t.classList; if (!c || !(c.contains('mm-dt') || c.contains('mm-tt'))) return;
    var cd = e.clipboardData; if (!cd) return;
    var raw = String(cd.getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
    var isD = c.contains('mm-dt'), tab = raw.indexOf('\t') >= 0;
    if (raw.indexOf('\n') < 0 && !(tab && !isD)) return;   // 한 줄은 보통대로(할 일 칸에 엑셀 한 줄을 붙이면 담당·기한까지 나눔)
    e.preventDefault();
    var lines = raw.split('\n').filter(function(l){ return l.trim(); });
    // CSV(메모장으로 연 .csv 등)도 엑셀 표처럼: 첫 줄이 「할 일,담당,기한」처럼 제목 낱말로만 된 쉼표 줄일 때만(보통 문장의 쉼표는 그대로 둠)
    var csvHead = !tab && lines.length > 1 && lines[0].indexOf(',') >= 0 ? (NDT.parseTable(lines[0])[0] || []) : [];
    var csv = csvHead.length > 1 && csvHead.every(headCell) && (isD || csvHead.some(function(x){ return TH.t.test(x) || TH.who.test(x) || TH.due.test(x); }));
    if (csv) tab = true;   // 아래는 엑셀 표와 똑같이(칸 나눔·제목 줄 건너뜀·담당·기한)
    var rows = csv ? NDT.parseTable(lines.join('\n')) : lines.map(function(l){ return l.split('\t'); });
    var map = null, h = rows.length > 1 || tab ? rows[0].map(function(x){ return x.replace(BUL, '').trim(); }) : null;
    if (h && h.every(headCell) && h.some(Boolean)){   // 제목 줄(「할 일 | 담당 | 기한」·「■ 결정 사항」 …)은 건너뜀 — 제목 줄만 붙이면 아무것도 안 넣음
      rows.shift();
      var find = function(re){ for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
      map = { t: find(TH.t), who: find(TH.who), due: find(TH.due) };
      if (map.t < 0) for (var i = 0; i < h.length; i++) if (i !== map.who && i !== map.due && !/^(번호|순번|no\.?|#)$/i.test(h[i])){ map.t = i; break; }
      if (isD || !tab || map.t < 0) map = null;
    }
    var items = rows.map(function(r){
      if (!isD && tab) return todoOf(r, map);
      var x = r.map(function(s){ return s.trim(); }).filter(Boolean).join(' ').replace(BUL, '').trim();
      return isD ? x : { t: x, who: '', due: '' };
    }).filter(function(x){ return isD ? x : (x.t || x.who || x.due); });
    if (!items.length) return;
    var list = isD ? st.dec : st.todo, max = isD ? MAXD : MAXT, k = idxOf(list, t.closest('li').getAttribute('data-id')); if (k < 0) return;
    var before = plain(), at = k, put = 0, cur = list[k];
    if (!cur.t.trim()){   // 지금 칸이 비어 있으면 첫 줄은 이 칸에
      var f = items.shift();
      if (isD) cur.t = one(f, 300); else { cur.t = one(f.t, 200); if (!cur.who.trim()) cur.who = one(f.who, 40); if (!cur.due) cur.due = f.due; }
      put++;
    }
    var drop = 0;
    items.forEach(function(x){ if (list.length >= max){ drop++; return; } at++; list.splice(at, 0, isD ? mkD(x) : mkT(x)); put++; });
    if (!put){ say((isD ? '결정 사항은 ' : '할 일은 ') + max + '개까지 적을 수 있어요.'); return; }
    changed(); if (isD) renderDec(); else renderTodo();
    focusAt(isD ? el.dec : el.todo, Math.max(k, at), isD ? '.mm-dt' : '.mm-tt');
    say('붙여 넣은 ' + put + '줄을 ' + (isD ? '결정 사항으로' : '할 일로') + ' 나눠 넣었어요.' + (!isD && tab ? ' 담당·기한 칸도 채웠어요.' : '') +
      (drop ? ' 나머지 ' + drop + '줄은 못 넣었어요(' + (isD ? '결정 사항은 ' : '할 일은 ') + max + '개까지).' : ''), before);   // 넘친 줄이 말없이 사라지지 않게
  });

  // ── 복사 · 인쇄 · 새 회의록 · 예시로 되돌리기 ──
  // NDT.copy 는 누른 순간의 버튼 글을 원래 글로 기억함 → 「복사됨」이 떠 있는 동안 또 누르면 그 글이 굳지 않게 먼저 되돌림
  el.copy.addEventListener('click', function(){
    side(); el.copy.textContent = '회의록 복사'; el.copy.classList.remove('ndt-ok');
    NDT.copy(text(), { btn: el.copy, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbp });
  });
  // 인쇄 제목 = 「PDF로 저장」 파일 이름(회의록 — 회의명 (날짜))
  $('.mm-print').addEventListener('click', function(){ side(); NDT.print(root, '회의록' + (st.title.trim() ? ' — ' + st.title.trim() : '') + (st.date ? ' (' + st.date + ')' : '')); });
  $('.mm-new').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st = blank(); save(); all(); say('새 회의록을 시작해요.'); });
  });
  $('.mm-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); all(); say('예시로 되돌렸어요.'); });
  });

  // 같은 도구를 다른 탭(창)에도 열어 두었을 때: 저쪽에서 고치면 여기도 따라 바꿈 — 여기서는 저장하지 않음(오래된 화면이 새로 쓴 회의록을 덮어쓰지 않게)
  //   이 탭에서 쓰던 칸(같은 자리)에 초점을 다시 둠 · 「되돌리기」는 지움(옛 내용으로 덮어쓰지 않게)
  var KEEP = ['mm-title', 'mm-date', 'mm-people', 'mm-dt', 'mm-tt', 'mm-who', 'mm-due'];
  store.onChange(function(){
    var a = document.activeElement, keep = null;
    if (a && a !== document.body && root.contains(a) && a.classList){
      var li = a.closest('li'), box = li ? li.parentNode : null;
      keep = { cls: KEEP.filter(function(c){ return a.classList.contains(c); })[0], box: box, k: li && box ? Array.prototype.indexOf.call(box.children, li) : -1 };
    }
    st = load(); all();
    if (keep && keep.cls){
      var host = keep.box ? keep.box.children[keep.k] : root, f = host && host.querySelector('.' + keep.cls);
      if (f && f !== document.activeElement) try { f.focus({ preventScroll: true }); } catch(e){}
    }
    say('다른 창에서 고친 내용으로 맞췄어요.');
  });

  all();
});
