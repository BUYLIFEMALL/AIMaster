/* 일정 조율표 — 실제로 쓰는 최소 기능판
   후보 날짜·시간(줄) × 참석자(칸) 표 · 칸을 누를 때마다 ○ 가능 → △ 애매 → × 불가 → 빈칸
   후보·사람 더하기 / 이름·날짜 고치기 / 지우기(두 번 눌러 확인) · 후보마다 가능 인원 · 「모두 가능」 강조 · 가능 많은 순 추천 1~3위
   결과를 메신저 공지 글로 복사(「10/7(수) 18:30 — 5명 중 5명 가능」)
   ⚠️ 링크로 보내 답을 받는 도구가 아님 — 회의실·전화·단톡방에서 들은 답을 한 화면에 받아 적는 표
   표는 내 브라우저에만 저장 · 다른 탭에 열어 두면 따라 바뀜 · 예시로 되돌리기 · 날짜는 달력 날짜(공휴일 계산 없음) */
NDT.register('schedule-poll', function(root, NDT){
  'use strict';
  var store = NDT.store('schedule-poll');
  var MAXR = 20, MAXP = 30, MAXT = 40, MAXN = 12, MAXM = 12;
  var CYCLE = { '': 'o', o: 'm', m: 'x', x: '' };
  var MARK = { o: '○', m: '△', x: '×', '': '' };
  var WORD = { o: '가능', m: '애매', x: '불가', '': '아직 모름' };
  var UID = NDT.uid();

  /* ── 자료: { v, title, ex, rows:[{id,d,t,m}], people:[{id,n}], marks:{rowId:{pid:'o'|'m'|'x'}} } ── */
  function isKey(k){ return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k); }
  function isTime(t){ return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t); }
  function str(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function weekdaysFrom(key, n){   // 오늘+3일부터 주말을 빼고 n일(예시용)
    var out = [], k = NDT.addDays(key, 3), guard = 0;
    while (out.length < n && guard++ < 30){ var p = k.split('-'), wd = new Date(+p[0], +p[1] - 1, +p[2]).getDay(); if (wd !== 0 && wd !== 6) out.push(k); k = NDT.addDays(k, 1); }
    return out;
  }
  function sample(){
    var d = weekdaysFrom(NDT.dayKey(NDT.now()), 4);
    var people = ['김가온', '이나봄', '박다인', '최도하', '정마음'].map(function(n, i){ return { id: 'p' + i, n: n }; });
    var rows = [
      { id: 'r0', d: d[0], t: '18:30', m: '' },
      { id: 'r1', d: d[1], t: '18:30', m: '' },
      { id: 'r2', d: d[2], t: '12:00', m: '점심' },
      { id: 'r3', d: d[3], t: '18:30', m: '' }
    ];
    var grid = [ 'oxomo', 'ooooo', 'omoxo', 'oox o' ];   // 줄 = 후보, 글자 = 사람(공백 = 아직 모름)
    var marks = {};
    rows.forEach(function(r, i){ marks[r.id] = {}; people.forEach(function(p, j){ var c = grid[i][j]; if (c === 'o' || c === 'm' || c === 'x') marks[r.id][p.id] = c; }); });
    return { v: 1, title: '(예시) 10월 팀 회식 날짜', ex: 1, rows: rows, people: people, marks: marks };
  }
  function blank(){ return { v: 1, title: '', ex: 0, rows: [], people: [], marks: {} }; }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.rows) || !Array.isArray(s.people)) return sample();
    var out = { v: 1, title: str(s.title, MAXT), ex: s.ex ? 1 : 0, rows: [], people: [], marks: {} }, seen = {};
    s.rows.slice(0, MAXR).forEach(function(r){ if (!r || !isKey(r.d) || seen[r.id]) return; var id = str(r.id, 20) || NDT.uid(); seen[id] = 1; out.rows.push({ id: id, d: r.d, t: isTime(r.t) ? r.t : '', m: str(r.m, MAXM) }); });
    s.people.slice(0, MAXP).forEach(function(p){ if (!p || seen[p.id]) return; var id = str(p.id, 20) || NDT.uid(); seen[id] = 1; out.people.push({ id: id, n: str(p.n, MAXN) || '이름 없음' }); });
    var mk = s.marks && typeof s.marks === 'object' ? s.marks : {};
    out.rows.forEach(function(r){ var m = mk[r.id] || {}; out.marks[r.id] = {}; out.people.forEach(function(p){ var v = m[p.id]; if (v === 'o' || v === 'm' || v === 'x') out.marks[r.id][p.id] = v; }); });
    sortRows(out); return out;
  }
  function sortRows(s){ s.rows.sort(function(a, b){ var x = a.d + ' ' + (a.t || '99:99'), y = b.d + ' ' + (b.t || '99:99'); return x < y ? -1 : x > y ? 1 : 0; }); }
  var st = load(), saveOk = true;
  function save(){ saveOk = store.set(st); }

  /* ── 글자 ── */
  function yk(d){ return d.slice(0, 4) !== NDT.dayKey(NDT.now()).slice(0, 4) ? d.slice(0, 4) + '년 ' : ''; }   // 올해가 아니면 연도도 — 대표 결정 D5
  function label(r){ return yk(r.d) + NDT.dateKo(r.d) + (r.t ? ' ' + r.t : '') + (r.m ? ' ' + r.m : ''); }
  function mark(r, p){ return (st.marks[r.id] || {})[p.id] || ''; }
  function tally(r){ var c = { o: 0, m: 0, x: 0, n: 0 }; st.people.forEach(function(p){ var v = mark(r, p); if (v) c[v]++; else c.n++; }); return c; }
  function ranked(){
    var list = st.rows.map(function(r, i){ return { r: r, c: tally(r), i: i }; }).filter(function(x){ return x.c.o + x.c.m > 0; });
    list.sort(function(a, b){ return (b.c.o - a.c.o) || (b.c.m - a.c.m) || (a.c.x - b.c.x) || (a.i - b.i); });
    // 같은 점수(가능·애매·불가 수가 같음)는 같은 순위
    var rank = 0, prev = null;
    list.forEach(function(x, k){ var key = x.c.o + '/' + x.c.m + '/' + x.c.x; if (key !== prev){ rank = k + 1; prev = key; } x.rank = rank; });
    return list.filter(function(x){ return x.rank <= 3; }).slice(0, 5);
  }
  function whoOf(r, v){ return st.people.filter(function(p){ return mark(r, p) === v; }).map(function(p){ return p.n; }); }
  function line(x){
    var n = st.people.length, s = label(x.r) + ' — ' + n + '명 중 ' + x.c.o + '명 가능';
    if (x.c.o === n && n) s += ' (모두 가능)';
    var bits = [];
    if (x.c.m) bits.push('애매 ' + whoOf(x.r, 'm').join('·'));
    if (x.c.x) bits.push('불가 ' + whoOf(x.r, 'x').join('·'));
    if (x.c.n) bits.push('답 없음 ' + x.c.n + '명');
    return s + (bits.length ? ' · ' + bits.join(' · ') : '');
  }
  function noticeText(){
    var title = st.title.trim() || '일정';
    var rk = ranked(), out = ['[' + title + '] 일정 조율 결과 (' + st.people.length + '명)'];
    if (!rk.length){ out.push('아직 가능하다고 답한 사람이 없어요.'); return out.join('\n'); }
    rk.forEach(function(x){ out.push(x.rank + '위 ' + line(x)); });
    var top = rk.filter(function(x){ return x.rank === 1; });
    out.push('');
    out.push(top.length === 1 ? '→ ' + NDT.josa(label(top[0].r), '로') + ' 정하려고 해요. 안 되시는 분은 알려 주세요.' : '→ 1위가 ' + top.length + '개예요. 이 중에서 정할게요.');
    return out.join('\n');
  }

  /* ── 화면 ── */
  root.innerHTML =
    '<div class="sp-head">' +
      '<label class="sp-tl"><span class="ndt-k">모임 이름</span><input class="ndt-in sp-title" maxlength="' + MAXT + '" placeholder="예: 10월 팀 회식 날짜" aria-label="모임 이름"></label>' +
      '<p class="sp-how">회의실·전화·단톡방에서 들은 답을 이 표에 바로 적는 도구예요(링크로 보내 답을 받는 방식이 아니에요). 이름과 표는 <b>이 브라우저에만 저장돼요.</b></p>' +
    '</div>' +
    '<p class="sp-exnote" hidden><span>지금 표는 예시예요. 칸을 눌러 보세요.</span><button type="button" class="ndt-btn sm sp-exdel">예시 지우고 새 표</button></p>' +
    '<p class="sp-legend" aria-hidden="true"><span class="sp-lg o">○ 가능</span><span class="sp-lg m">△ 애매</span><span class="sp-lg x">× 불가</span><span class="sp-lgt">칸을 누를 때마다 ○ → △ → × → 빈칸</span></p>' +
    '<p class="sp-more" hidden aria-hidden="true">표를 옆으로 밀면 다른 참석자가 보여요 →</p>' +
    '<div class="sp-scroll" tabindex="-1"><table class="sp-tbl"><caption class="ndt-sr">후보 날짜별 참석 가능 여부 표</caption><thead></thead><tbody></tbody></table><p class="sp-empty" hidden></p></div>' +
    '<div class="sp-edit" hidden></div>' +
    '<div class="sp-adds ndt-noprint">' +
      '<form class="sp-add sp-addr" autocomplete="off"><span class="ndt-k">후보 날짜 더하기</span>' +
        '<div class="sp-arow"><input type="date" class="ndt-in sp-nd" aria-label="후보 날짜"><input type="time" class="ndt-in sp-nt" aria-label="시각(없어도 돼요)" step="600"><input class="ndt-in sp-nm" maxlength="' + MAXM + '" placeholder="메모(점심·온라인)" aria-label="메모(없어도 돼요)"><button type="submit" class="ndt-btn pri sp-addrb">후보 더하기</button></div></form>' +
      '<form class="sp-add sp-addp" autocomplete="off"><span class="ndt-k">참석자 더하기</span>' +
        '<div class="sp-arow"><input class="ndt-in sp-np" maxlength="400" placeholder="예: 김가온, 이나봄" aria-label="참석자 이름"><button type="submit" class="ndt-btn pri sp-addpb">사람 더하기</button></div></form>' +
    '</div>' +
    '<p class="sp-msg" aria-live="polite"></p>' +
    '<section class="sp-res" aria-label="추천 결과"><h4 class="sp-rh">가능 많은 순 추천</h4><ol class="sp-rank"></ol>' +
      '<div class="ndt-row sp-copyrow"><button type="button" class="ndt-btn acc sp-copy">공지 글 복사</button><span class="ndt-muted sp-copyhint">메신저·메일에 붙여 넣으세요</span></div><div class="sp-fbw"></div></section>' +
    '<div class="ndt-row sp-foot ndt-noprint"><span class="sp-saved" aria-live="polite"></span><button type="button" class="ndt-btn sm ghost sp-clear">표 비우기</button><button type="button" class="ndt-btn sm ghost sp-sample">예시로 되돌리기</button></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { title: $('.sp-title'), exnote: $('.sp-exnote'), thead: $('.sp-tbl thead'), tbody: $('.sp-tbl tbody'), tbl: $('.sp-tbl'), empty: $('.sp-empty'),
    edit: $('.sp-edit'), msg: $('.sp-msg'), rank: $('.sp-rank'), copy: $('.sp-copy'), fbw: $('.sp-fbw'), saved: $('.sp-saved'),
    nd: $('.sp-nd'), nt: $('.sp-nt'), nm: $('.sp-nm'), np: $('.sp-np'), scroll: $('.sp-scroll'), more: $('.sp-more') };
  // 표가 카드보다 넓으면(휴대폰) 「옆으로 밀면 …」 안내 — 끝까지 밀면 숨김
  function moreHint(){ var s = el.scroll, wide = s.scrollWidth > s.clientWidth + 2; el.more.hidden = !wide || s.scrollLeft + s.clientWidth >= s.scrollWidth - 4; }
  var editing = null;   // {kind:'r'|'p', id}
  var msgT = 0;
  function say(s, bad){ el.msg.textContent = s; el.msg.classList.toggle('bad', !!bad); clearTimeout(msgT); if (s) msgT = setTimeout(function(){ el.msg.textContent = ''; }, 6000); if (s) NDT.say(s); }

  function paint(){
    if (document.activeElement !== el.title && el.title.value !== st.title) el.title.value = st.title;
    el.exnote.hidden = !st.ex;
    var n = st.people.length, R = st.rows;
    // 머리 줄: 후보 | 사람들 | 가능
    var h = '<tr><th scope="col" class="sp-c0">후보 \\ 참석자</th>';
    st.people.forEach(function(p){ h += '<th scope="col" class="sp-ph"><button type="button" class="sp-pbtn' + (editing && editing.kind === 'p' && editing.id === p.id ? ' on' : '') + '" data-p="' + NDT.esc(p.id) + '" aria-label="' + NDT.esc(p.n) + ' 이름 고치기·지우기">' + NDT.esc(p.n) + '</button></th>'; });
    h += '<th scope="col" class="sp-ch">가능</th></tr>';
    el.thead.innerHTML = h;
    var best = 0; R.forEach(function(r){ best = Math.max(best, tally(r).o); });
    var b = '';
    R.forEach(function(r){
      var c = tally(r), all = n > 0 && c.o === n, lab = label(r);
      b += '<tr class="' + (all ? 'all' : '') + (best && c.o === best && !all ? ' top' : '') + '">' +
        '<th scope="row" class="sp-rh0"><button type="button" class="sp-rbtn' + (editing && editing.kind === 'r' && editing.id === r.id ? ' on' : '') + '" data-r="' + NDT.esc(r.id) + '" aria-label="' + NDT.esc(lab) + ' 후보 고치기·지우기"><span class="sp-rd">' + NDT.esc(yk(r.d) + NDT.dateKo(r.d)) + '</span><span class="sp-rt">' + NDT.esc((r.t || '') + (r.m ? (r.t ? ' ' : '') + r.m : '') || '시간 미정') + '</span></button></th>';
      st.people.forEach(function(p){
        var v = mark(r, p);
        b += '<td class="sp-cell"><button type="button" class="sp-mk ' + (v || 'e') + '" data-r="' + NDT.esc(r.id) + '" data-p="' + NDT.esc(p.id) + '" aria-label="' + NDT.esc(lab + ' · ' + p.n + ': ' + WORD[v]) + '">' + MARK[v] + '</button></td>';
      });
      b += '<td class="sp-cnt"><b>' + c.o + '</b><span>/' + n + '</span>' + (all ? '<em class="sp-all">모두 가능</em>' : c.m ? '<small>△' + c.m + '</small>' : '') + '</td></tr>';
    });
    el.tbody.innerHTML = b;
    el.tbl.hidden = !R.length && !n;
    var emp = !R.length || !n;
    el.empty.hidden = !emp;
    el.empty.textContent = !R.length && !n ? '아래에서 후보 날짜와 참석자를 더하면 표가 생겨요.' : !R.length ? '아래에서 후보 날짜를 더해 주세요.' : '아래에서 참석자를 더해 주세요.';
    // 추천
    var rk = ranked();
    if (!rk.length){ el.rank.innerHTML = '<li class="sp-none">' + (R.length && n ? '아직 가능(○)이나 애매(△) 표시가 없어요. 칸을 눌러 답을 적어 보세요.' : '후보와 참석자를 넣고 칸을 누르면 추천이 나와요.') + '</li>'; }
    else el.rank.innerHTML = rk.map(function(x){
      var all = x.c.o === n;
      return '<li class="sp-ri' + (x.rank === 1 ? ' first' : '') + '"><span class="sp-rk">' + x.rank + '위</span><span class="sp-rl"><b>' + NDT.esc(label(x.r)) + '</b> — ' + n + '명 중 ' + x.c.o + '명 가능' +
        (all ? ' <em class="sp-all">모두 가능</em>' : '') +
        (x.c.m ? '<span class="sp-who">애매: ' + NDT.esc(whoOf(x.r, 'm').join(', ')) + '</span>' : '') +
        (x.c.x ? '<span class="sp-who x">불가: ' + NDT.esc(whoOf(x.r, 'x').join(', ')) + '</span>' : '') +
        (x.c.n ? '<span class="sp-who n">답 없음 ' + x.c.n + '명</span>' : '') + '</span></li>';
    }).join('');
    el.copy.disabled = !R.length || !n;
    el.saved.textContent = saveOk ? '' : '저장이 막혀 있어요(사생활 보호 창?) — 새로고침하면 사라져요';
    el.saved.classList.toggle('bad', !saveOk);
    paintEdit(); moreHint();
  }
  function paintEdit(){
    var e = editing, r, p;
    if (e && e.kind === 'r') r = st.rows.filter(function(x){ return x.id === e.id; })[0];
    if (e && e.kind === 'p') p = st.people.filter(function(x){ return x.id === e.id; })[0];
    if (!r && !p){ editing = null; el.edit.hidden = true; el.edit.innerHTML = ''; return; }
    if (el.edit.dataset.k === e.kind + e.id && !el.edit.hidden) return;   // 이미 열려 있으면 입력 중인 칸을 건드리지 않음
    el.edit.dataset.k = e.kind + e.id; el.edit.hidden = false;
    if (r) el.edit.innerHTML = '<form class="sp-ef" autocomplete="off"><p class="ndt-k">후보 고치기 — ' + NDT.esc(label(r)) + '</p><div class="sp-arow">' +
      '<input type="date" class="ndt-in sp-ed" value="' + NDT.esc(r.d) + '" aria-label="날짜"><input type="time" class="ndt-in sp-et" value="' + NDT.esc(r.t) + '" step="600" aria-label="시각"><input class="ndt-in sp-em" maxlength="' + MAXM + '" value="' + NDT.esc(r.m) + '" placeholder="메모" aria-label="메모"></div>' +
      '<div class="ndt-row sp-eb"><button type="submit" class="ndt-btn pri sp-esave">고치기</button><button type="button" class="ndt-btn sp-ecancel">닫기</button><button type="button" class="ndt-btn sp-edel">이 후보 지우기</button></div></form>';
    else el.edit.innerHTML = '<form class="sp-ef" autocomplete="off"><p class="ndt-k">참석자 고치기 — ' + NDT.esc(p.n) + '</p><div class="sp-arow">' +
      '<input class="ndt-in sp-en" maxlength="' + MAXN + '" value="' + NDT.esc(p.n) + '" aria-label="이름"></div>' +
      '<div class="ndt-row sp-eb"><button type="button" class="ndt-btn sp-eleft" aria-label="왼쪽으로 옮기기">◀</button><button type="button" class="ndt-btn sp-eright" aria-label="오른쪽으로 옮기기">▶</button><button type="submit" class="ndt-btn pri sp-esave">고치기</button><button type="button" class="ndt-btn sp-ecancel">닫기</button><button type="button" class="ndt-btn sp-edel">이 사람 지우기</button></div></form>';
  }
  function closeEdit(){ editing = null; el.edit.dataset.k = ''; paint(); }
  function touched(){ if (st.ex){ st.ex = 0; if (/^\(예시\)\s*/.test(st.title)) st.title = st.title.replace(/^\(예시\)\s*/, ''); } }
  function commit(){ save(); paint(); }

  /* ── 동작 ── */
  el.title.addEventListener('input', function(){ st.title = str(el.title.value, MAXT); st.ex = st.ex && /^\(예시\)/.test(st.title) ? 1 : 0; save(); el.exnote.hidden = !st.ex; });
  el.title.addEventListener('blur', function(){ var t = st.title.trim(); if (t !== st.title){ st.title = t; save(); } paint(); });
  root.addEventListener('click', function(e){
    var t = e.target.closest ? e.target.closest('button') : null; if (!t || !root.contains(t)) return;
    if (t.classList.contains('sp-mk')){
      var rid = t.getAttribute('data-r'), pid = t.getAttribute('data-p');
      var m = st.marks[rid] || (st.marks[rid] = {}), nv = CYCLE[m[pid] || ''];
      if (nv) m[pid] = nv; else delete m[pid];
      touched(); save();
      // 표 전체를 다시 그리면 휴대폰에서 누른 칸 위치(스크롤)가 흔들려 → 그 칸·그 줄 집계·추천만 고침
      var r = st.rows.filter(function(x){ return x.id === rid; })[0], p = st.people.filter(function(x){ return x.id === pid; })[0];
      var sx = el.scroll.scrollLeft; paint(); el.scroll.scrollLeft = sx;
      var nb = root.querySelector('.sp-mk[data-r="' + rid + '"][data-p="' + pid + '"]'); if (nb) nb.focus({ preventScroll: true });
      NDT.say(p.n + ' ' + label(r) + ' ' + WORD[nv]);
      return;
    }
    if (t.classList.contains('sp-rbtn') || t.classList.contains('sp-pbtn')){
      var kind = t.classList.contains('sp-rbtn') ? 'r' : 'p', id = t.getAttribute('data-' + kind);
      if (editing && editing.kind === kind && editing.id === id){ closeEdit(); return; }
      editing = { kind: kind, id: id }; el.edit.dataset.k = ''; paint();
      var f = el.edit.querySelector('input'); if (f) f.focus({ preventScroll: true });
      el.edit.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (t.classList.contains('sp-ecancel')){ closeEdit(); return; }
    if (t.classList.contains('sp-edel')){
      var ed = editing; if (!ed) return;
      NDT.confirm2(t, '한 번 더 누르면 지워요', function(){
        if (ed.kind === 'r'){ var rr = st.rows.filter(function(x){ return x.id === ed.id; })[0]; st.rows = st.rows.filter(function(x){ return x.id !== ed.id; }); delete st.marks[ed.id]; say('후보 ' + (rr ? NDT.josa(label(rr), '을/를') : '') + ' 지웠어요.'); }
        else { var pp = st.people.filter(function(x){ return x.id === ed.id; })[0]; st.people = st.people.filter(function(x){ return x.id !== ed.id; }); Object.keys(st.marks).forEach(function(k){ delete st.marks[k][ed.id]; }); say((pp ? pp.n : '') + ' 님을 지웠어요.'); }
        touched(); editing = null; el.edit.dataset.k = ''; commit();
      });
      return;
    }
    if (t.classList.contains('sp-eleft') || t.classList.contains('sp-eright')){
      var i = st.people.map(function(x){ return x.id; }).indexOf(editing.id), j = i + (t.classList.contains('sp-eleft') ? -1 : 1);
      if (i < 0 || j < 0 || j >= st.people.length) return;
      var tmp = st.people[i]; st.people[i] = st.people[j]; st.people[j] = tmp; touched(); save();
      var keep = editing; paint(); editing = keep;
      return;
    }
    if (t.classList.contains('sp-copy')){
      NDT.copy(noticeText(), { btn: t, fallbackParent: el.fbw, okText: '복사됨 · 메신저에 붙여 넣기' });
      return;
    }
  });
  el.edit.addEventListener('submit', function(e){
    e.preventDefault(); var ed = editing; if (!ed) return;
    if (ed.kind === 'r'){
      var d = el.edit.querySelector('.sp-ed').value, tm = el.edit.querySelector('.sp-et').value, mm = str(el.edit.querySelector('.sp-em').value, MAXM).trim();
      if (!isKey(d)){ say('날짜를 골라 주세요.', true); return; }
      if (st.rows.some(function(x){ return x.id !== ed.id && x.d === d && x.t === (isTime(tm) ? tm : '') && x.m === mm; })){ say('같은 후보가 이미 있어요.', true); return; }
      st.rows.forEach(function(x){ if (x.id === ed.id){ x.d = d; x.t = isTime(tm) ? tm : ''; x.m = mm; } });
      sortRows(st); touched(); editing = null; el.edit.dataset.k = ''; commit(); say('후보를 고쳤어요.');
    } else {
      var nn = str(el.edit.querySelector('.sp-en').value, MAXN).trim();
      if (!nn){ say('이름을 적어 주세요.', true); return; }
      if (st.people.some(function(x){ return x.id !== ed.id && x.n === nn; })){ say('「' + nn + '」 이름이 이미 있어요. 「' + nn + '2」처럼 구분해 주세요.', true); return; }
      st.people.forEach(function(x){ if (x.id === ed.id) x.n = nn; });
      touched(); editing = null; el.edit.dataset.k = ''; commit(); say('이름을 고쳤어요.');
    }
  });
  el.edit.addEventListener('keydown', function(e){ if (e.key === 'Escape'){ e.preventDefault(); closeEdit(); } });
  $('.sp-addr').addEventListener('submit', function(e){
    e.preventDefault();
    var d = el.nd.value, tm = isTime(el.nt.value) ? el.nt.value : '', mm = str(el.nm.value, MAXM).trim();
    if (!isKey(d)){ say('후보 날짜를 골라 주세요.', true); el.nd.focus(); return; }
    if (st.rows.length >= MAXR){ say('후보는 ' + MAXR + '개까지 넣을 수 있어요.', true); return; }
    if (st.rows.some(function(x){ return x.d === d && x.t === tm && x.m === mm; })){ say('같은 후보가 이미 있어요.', true); return; }
    var r = { id: NDT.uid(), d: d, t: tm, m: mm };
    st.rows.push(r); st.marks[r.id] = {}; sortRows(st); touched(); commit();
    el.nt.value = ''; el.nm.value = '';
    el.nd.value = NDT.addDays(d, 1);   // 다음 날을 미리 골라 둠(연달아 넣기)
    say('후보 ' + NDT.josa(label(r), '을/를') + ' 더했어요.');
  });
  $('.sp-addp').addEventListener('submit', function(e){
    e.preventDefault();
    var names = String(el.np.value).split(/[,，、\t\n]+/).map(function(s){ return str(s, MAXN).trim(); }).filter(Boolean);
    if (!names.length){ say('참석자 이름을 적어 주세요.', true); el.np.focus(); return; }
    var added = [], dup = [];
    names.forEach(function(nm){
      if (st.people.length >= MAXP) return;
      if (st.people.some(function(p){ return p.n === nm; })){ dup.push(nm); return; }
      st.people.push({ id: NDT.uid(), n: nm }); added.push(nm);
    });
    if (added.length){ touched(); commit(); }
    el.np.value = ''; el.np.focus();
    say((added.length ? added.join(', ') + ' 님을 더했어요.' : '') + (dup.length ? ' 이미 있는 이름(' + dup.join(', ') + ')은 건너뛰었어요. 같은 이름이면 「김가온2」처럼 구분해 주세요.' : '') + (st.people.length >= MAXP && added.length < names.length - dup.length ? ' 참석자는 ' + MAXP + '명까지예요.' : ''), !added.length);
  });
  // 엑셀·구글 시트에서 이름 칸을 복사해 붙여 넣으면(세로 줄바꿈·가로 탭) 한 줄 칸이 줄바꿈을 지워 이름이 붙어 버림 → 쉼표로 바꿔 넣기
  el.np.addEventListener('paste', function(e){
    var t = e.clipboardData ? e.clipboardData.getData('text') : '';
    if (!/[\t\r\n]/.test(t)) return;
    e.preventDefault();
    var names = NDT.parseTable(t).reduce(function(a, r){ return a.concat(r); }, []).map(function(x){ return String(x).trim(); }).filter(function(x){ return x && !/^(이름|성명|참석자|성함|name)$/i.test(x); });   // 엑셀 제목 줄(이름·성명)은 빼기
    var cur = el.np.value.slice(0, el.np.selectionStart).replace(/[\s,]+$/, ''), rest = el.np.value.slice(el.np.selectionEnd).replace(/^[\s,]+/, '');
    el.np.value = [cur].concat(names.join(', '), rest).filter(Boolean).join(', ');
    say('붙여 넣은 이름 ' + names.length + '개를 쉼표로 나눠 두었어요. 「사람 더하기」를 누르세요.');
  });
  // 메모 칸에서도 Enter = 더하기 (form submit 기본 동작)
  $('.sp-exdel').addEventListener('click', function(){ st = blank(); editing = null; commit(); say('예시를 지웠어요. 후보 날짜와 참석자를 더해 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)'); el.title.focus(); });
  $('.sp-clear').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ var t = st.title.replace(/^\(예시\)\s*/, ''); st = blank(); st.title = t; editing = null; commit(); say('표를 비웠어요.'); });
  });
  $('.sp-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); editing = null; store.clear(); saveOk = true; paint(); say('예시로 되돌렸어요.'); });
  });
  // 다른 탭에서 고치면 이 탭도 따라감(받는 쪽은 저장하지 않음)
  store.onChange(function(){ st = load(); editing = null; el.edit.dataset.k = ''; paint(); say('다른 탭에서 바꾼 표를 불러왔어요.'); });

  el.scroll.addEventListener('scroll', moreHint, { passive: true });
  window.addEventListener('resize', moreHint);
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(moreHint); } catch(e){}
  el.nd.value = NDT.dayKey(NDT.now());
  paint();
});
