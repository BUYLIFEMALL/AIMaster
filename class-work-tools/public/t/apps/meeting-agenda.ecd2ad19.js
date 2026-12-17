/* 회의 안건표 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   회의 이름·날짜·시작 시각·회의 길이(분)·장소·참석자 · 목적 한 줄(「이 회의가 끝나면 무엇이 정해져 있어야 하나요?」)
   안건 줄(제목·종류 결정/의논/공유·담당·분·미리 볼 것) 추가·고치기·지우기·▲▼ → 시작 시각부터 안건마다 「10:00~10:05」 자동
   안건 분 합계 vs 회의 길이 → 「n분 넘쳐요」(빨강) / 「n분 여유」 · 결정 안건이 없으면 안내(막지 않음) · 공유가 많고 길면 안내
   메신저 공지 글 복사 · 인쇄 한 장(NDT.print) · 이 브라우저에 자동 저장 · 새 안건표 · 예시로 되돌리기 · 다른 탭과 맞춤
   안건 제목 칸에 여러 줄을 붙여 넣으면 줄마다 안건 하나(「[결정]」「10분」「10:00~10:10」「— 담당」 읽음 — 이 도구가 복사한 글도 그대로)
   날짜는 달력 날짜 기준(공휴일 계산 없음) · 예시 날짜는 여는 날의 다음 평일 */
NDT.register('meeting-agenda', function(root, NDT){
  var store = NDT.store('meeting-agenda');
  var MAXI = 20, EX = '(예시)';
  var KIND = [['dec', '결정'], ['dis', '의논'], ['info', '공유']], KN = { dec: '결정', dis: '의논', info: '공유' };

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && +m[1] >= 1900 && +m[1] <= 2999 ? s : '';
  }
  function okTime(s){ var m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? (m[1].length < 2 ? '0' : '') + m[1] + ':' + m[2] : ''; }
  function toMin(s){ var m = /^(\d{2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(min){ min = ((min % 1440) + 1440) % 1440; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
  function clampN(v, lo, hi, def){ v = Math.round(Number(v)); return isFinite(v) && v >= lo && v <= hi ? v : def; }
  function today(){ return NDT.dayKey(NDT.now()); }
  function nextWork(){ var k = NDT.addDays(today(), 1); while (/[토일]/.test(NDT.dateKo(k))) k = NDT.addDays(k, 1); return k; }
  function dateTxt(k){ return k ? (k.slice(0, 4) !== today().slice(0, 4) ? k.slice(0, 4) + '년 ' : '') + NDT.dateKo(k, true) : ''; }

  // ── 상태 ──
  function mkI(x){ x = x && typeof x === 'object' ? x : {}; return { id: NDT.uid(), t: one(x.t, 80), k: KN[x.k] ? x.k : 'dis', who: one(x.who, 30), m: clampN(x.m, 1, 240, 10), pre: one(x.pre, 120) }; }
  function sample(){
    return { title: EX + ' 영업지원팀 주간 회의', date: nextWork(), start: '10:00', len: 30, place: '3층 소회의실', people: '민지, 준호, 서연, 도윤',
      goal: '11월 거래처 방문 순서와 판촉물 예산 확정',
      items: [
        { t: '지난주 할 일 점검', k: 'info', who: '민지', m: 5, pre: '지난 회의 할 일 목록' },
        { t: '11월 거래처 방문 순서', k: 'dec', who: '준호', m: 10, pre: '방문 후보 거래처 목록(공유 폴더)' },
        { t: '판촉물 예산 나누기', k: 'dec', who: '서연', m: 8, pre: '판촉물 견적서 2곳 비교표' },
        { t: '연말 고객 감사 행사 아이디어', k: 'dis', who: '도윤', m: 5, pre: '' }
      ].map(mkI) };
  }
  function blank(){ return { title: '', date: today(), start: '10:00', len: 30, place: '', people: '', goal: '', items: [mkI({ k: 'dis', m: 10 })] }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return sample();
    var o = { title: one(s.title, 80), date: okDate(s.date), start: okTime(s.start), len: clampN(s.len, 5, 600, 30), place: one(s.place, 60), people: one(s.people, 200),
      goal: one(s.goal, 160), items: s.items.slice(0, MAXI).map(mkI) };
    if (!o.items.length) o.items.push(mkI());
    return o;
  }
  function plain(){
    return { v: 1, title: st.title, date: st.date, start: st.start, len: st.len, place: st.place, people: st.people, goal: st.goal,
      items: st.items.map(function(x){ return { t: x.t, k: x.k, who: x.who, m: x.m, pre: x.pre }; }) };
  }
  var saveOk = true;
  function save(){
    var ok = store.set(plain());
    if (ok !== saveOk){ saveOk = ok; el.foot.textContent = ok ? FOOT : '이 창에서는 저장이 막혀 있어요(사생활 보호 창 등). 창을 닫기 전에 「공지 글 복사」로 옮겨 두세요.'; el.foot.classList.toggle('bad', !ok); }
  }
  function idxOf(id){ for (var k = 0; k < st.items.length; k++) if (st.items[k].id === id) return k; return -1; }
  function hasEx(){ return st.title.indexOf(EX) >= 0; }

  // 시각 계산 — 시작 시각부터 안건 분을 차례로 더함
  //   공지 글·인쇄는 제목을 적은 안건만으로 다시 계산(빈 줄의 분이 시각표에 끼지 않게)
  function calc(list){
    list = list || st.items;
    var s = toMin(st.start), t = s == null ? 0 : s, rows = [], kind = { dec: 0, dis: 0, info: 0 };
    list.forEach(function(x){ rows.push({ a: t, b: t + x.m }); t += x.m; kind[x.k] += x.m; });
    var sum = t - (s == null ? 0 : s);
    return { s: s, rows: rows, sum: sum, left: st.len - sum, end: s == null ? null : s + st.len, kind: kind, nDec: list.filter(function(x){ return x.k === 'dec'; }).length };
  }
  function span(c, k){ return c.s == null ? '' : hm(c.rows[k].a) + '~' + hm(c.rows[k].b); }

  // 메신저에 붙일 공지 글
  function named(){ return st.items.filter(function(x){ return x.t.trim(); }); }
  function text(){
    var N = named(), c = calc(N), L = [];
    L.push('[회의 안내]' + (st.title.trim() ? ' ' + st.title.trim() : ''));
    var when = [dateTxt(st.date), c.s == null ? '' : hm(c.s) + '~' + hm(c.end)].filter(Boolean).join(' ');
    L.push('· 일시: ' + (when ? when + ' ' : '') + '(' + NDT.dur(st.len) + ')');
    if (st.place.trim()) L.push('· 장소: ' + st.place.trim());
    if (st.people.trim()) L.push('· 참석: ' + st.people.trim());
    if (st.goal.trim()) L.push('· 목적: ' + st.goal.trim());
    L.push('', '■ 안건 (합계 ' + NDT.dur(c.sum) + ')');
    var pre = [];
    N.forEach(function(x, k){
      var no = k + 1, tm = span(c, k);
      L.push(no + '. ' + (tm ? tm + ' ' : '') + '[' + KN[x.k] + '] ' + x.t.trim() + (x.who.trim() ? ' — ' + x.who.trim() : '') + (tm ? '' : ' (' + x.m + '분)'));
      if (x.pre.trim()) pre.push('- ' + no + '번 ' + x.pre.trim());
    });
    if (!N.length) L.push('(안건을 적어 주세요)');
    if (pre.length) L.push('', '■ 미리 보고 와 주세요');
    return L.concat(pre).join('\n');
  }
  // 인쇄용 한 장
  function sheet(){
    var N = named(), c = calc(N), info = [['회의 이름', st.title], ['일시', [dateTxt(st.date), c.s == null ? '' : hm(c.s) + '~' + hm(c.end), '(' + NDT.dur(st.len) + ')'].filter(Boolean).join(' ')],
      ['장소', st.place], ['참석', st.people], ['목적', st.goal]];
    var warn = hasEx() ? '<p class="ma-s-warn">⚠ 회의 이름에 「(예시)」가 남아 있어요.</p>' : '';
    return warn + '<table class="ma-s-info"><tbody>' + info.map(function(r){ return '<tr><th>' + r[0] + '</th><td>' + NDT.esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<table class="ma-s-ag"><thead><tr><th>번호</th><th>시각</th><th>안건</th><th>종류</th><th>담당</th><th>분</th><th>미리 볼 것</th></tr></thead><tbody>' +
      N.map(function(x, k){ return '<tr><td class="c">' + (k + 1) + '</td><td class="c">' + span(c, k) + '</td><td>' + NDT.esc(x.t) + '</td><td class="c">' + KN[x.k] + '</td><td class="c">' + NDT.esc(x.who) + '</td><td class="c">' + x.m + '</td><td>' + NDT.esc(x.pre) + '</td></tr>'; }).join('') +
      '</tbody></table><p class="ma-s-sum">안건 합계 ' + NDT.dur(c.sum) + ' / 회의 ' + NDT.dur(st.len) + (c.left < 0 ? ' · ' + (-c.left) + '분 넘침' : c.left > 0 ? ' · ' + c.left + '분 여유' : '') + '</p>';
  }

  // ── 화면 ──
  var st = load();
  root.innerHTML =
    '<div class="ma-edit ndt-noprint">' +
      '<p class="ma-note"><b>예시</b><span>연습용 회의예요. 내 회의로 고치거나 「새 안건표」로 비우고 시작하세요.</span></p>' +
      '<div class="ma-head">' +
        '<label class="ma-f ma-ftitle"><span class="ndt-k">회의 이름</span><input class="ndt-in ma-title" maxlength="80" autocomplete="off" placeholder="예: 영업지원팀 주간 회의"></label>' +
        '<label class="ma-f ma-fdate"><span class="ndt-k">날짜</span><input class="ndt-in ma-date" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="ma-f ma-fstart"><span class="ndt-k">시작 시각</span><input class="ndt-in ma-start" type="time" step="300"></label>' +
        '<label class="ma-f ma-flen"><span class="ndt-k">회의 길이</span><span class="ma-unit"><input class="ndt-in ma-len" type="number" min="5" max="600" step="5" inputmode="numeric"><i>분</i></span></label>' +
        '<label class="ma-f ma-fplace"><span class="ndt-k">장소 <small>(또는 온라인)</small></span><input class="ndt-in ma-place" maxlength="60" autocomplete="off" placeholder="예: 3층 소회의실 · 화상회의"></label>' +
        '<label class="ma-f ma-fpeople"><span class="ndt-k">참석자</span><input class="ndt-in ma-people" maxlength="200" autocomplete="off" placeholder="예: 민지, 준호, 서연"></label>' +
      '</div>' +
      '<label class="ma-goal"><span class="ma-gq">이 회의가 끝나면 무엇이 정해져 있어야 하나요?</span>' +
        '<span class="ma-grow" data-v=""><textarea class="ndt-in ma-goalin" rows="1" maxlength="160" autocomplete="off" placeholder="예: 11월 거래처 방문 순서 확정"></textarea></span></label>' +
      '<div class="ma-sum" aria-live="polite"></div>' +
      '<div class="ma-sec"><p class="ma-h">안건 <span class="ma-cnt"></span></p>' +
        '<ol class="ma-list" aria-label="안건"></ol>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm ma-add">+ 안건 추가</button><span class="ndt-muted ma-lim" hidden>안건은 ' + MAXI + '개까지 넣을 수 있어요</span></div>' +
      '</div>' +
      '<ul class="ma-tips" aria-live="polite"></ul>' +
      '<div class="ma-btns">' +
        '<button type="button" class="ndt-btn pri ma-copy">메신저 공지 글 복사</button>' +
        '<button type="button" class="ndt-btn ma-print">인쇄 · PDF</button>' +
        '<button type="button" class="ndt-btn ma-new">새 안건표</button>' +
        '<button type="button" class="ndt-btn ghost ma-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<div class="ma-fbp"></div>' +
      '<p class="ma-msg" aria-live="polite"><span class="ma-msgt"></span><button type="button" class="ndt-btn sm ma-undo" hidden>되돌리기</button></p>' +
      '<details class="ma-pv"><summary>복사될 글 미리 보기</summary><pre class="ma-pre"></pre></details>' +
      '<p class="ndt-muted ma-foot"></p>' +
    '</div>' +
    '<div class="ma-sheet" aria-hidden="true"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.ma-note'), title: $('.ma-title'), date: $('.ma-date'), start: $('.ma-start'), len: $('.ma-len'), place: $('.ma-place'), people: $('.ma-people'),
    goal: $('.ma-goalin'), sum: $('.ma-sum'), cnt: $('.ma-cnt'), list: $('.ma-list'), add: $('.ma-add'), lim: $('.ma-lim'), tips: $('.ma-tips'), copy: $('.ma-copy'),
    fbp: $('.ma-fbp'), msgt: $('.ma-msgt'), undo: $('.ma-undo'), pre: $('.ma-pre'), sheet: $('.ma-sheet'), foot: $('.ma-foot') };
  var FOOT = '적은 내용은 이 브라우저에만 자동 저장돼요. 공지 글은 메신저·메일에 그대로 붙여 넣으면 돼요.';
  el.foot.textContent = FOOT;

  function itemHtml(x, k, c){
    var no = k + 1, late = c.end != null && c.rows[k].b > c.end;
    return '<li class="ma-it k-' + x.k + '" data-id="' + x.id + '">' +
      '<div class="ma-r1"><span class="ma-no" aria-hidden="true">' + no + '</span>' +
        '<span class="ma-tm' + (late ? ' late' : '') + '"' + (late ? ' title="회의 끝 시각을 넘겨요"' : '') + '>' + (span(c, k) || x.m + '분') + '</span><i class="ma-br" aria-hidden="true"></i>' +
        '<select class="ndt-in ma-k" aria-label="안건 ' + no + ' 종류">' + KIND.map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === x.k ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<span class="ma-mv"><button type="button" class="ndt-btn sm ghost ma-up" aria-label="안건 ' + no + ' 위로"' + (k ? '' : ' disabled') + '>▲</button>' +
        '<button type="button" class="ndt-btn sm ghost ma-dn" aria-label="안건 ' + no + ' 아래로"' + (k < st.items.length - 1 ? '' : ' disabled') + '>▼</button>' +
        '<button type="button" class="ndt-btn sm ghost ma-del" aria-label="안건 ' + no + ' 지우기">✕</button></span></div>' +
      '<input class="ndt-in ma-t" maxlength="80" autocomplete="off" aria-label="안건 ' + no + ' 제목" placeholder="안건 제목" value="' + NDT.esc(x.t) + '">' +
      '<div class="ma-r3">' +
        '<label class="ma-lw"><span>담당</span><input class="ndt-in ma-who" maxlength="30" autocomplete="off" aria-label="안건 ' + no + ' 담당(발표)" placeholder="발표·진행" value="' + NDT.esc(x.who) + '"></label>' +
        '<label class="ma-lm"><input class="ndt-in ma-m" type="number" min="1" max="240" inputmode="numeric" aria-label="안건 ' + no + ' 시간(분)" value="' + x.m + '"><span>분</span></label>' +
      '</div>' +
      '<input class="ndt-in ma-p" maxlength="120" autocomplete="off" aria-label="안건 ' + no + ' 미리 볼 것·준비물" placeholder="미리 볼 것·준비물 (없으면 비워요)" value="' + NDT.esc(x.pre) + '">' +
    '</li>';
  }
  function renderList(){
    var c = calc();
    el.list.innerHTML = st.items.map(function(x, k){ return itemHtml(x, k, c); }).join('');
    el.lim.hidden = st.items.length < MAXI; el.add.disabled = st.items.length >= MAXI;
  }
  // 글자만 바뀔 때: 칸은 그대로 두고 시각·요약만 다시 (적던 칸의 커서가 튀지 않게)
  function side(){
    var c = calc();
    Array.prototype.forEach.call(el.list.children, function(li, k){
      var tm = li.querySelector('.ma-tm'), late = c.end != null && c.rows[k] && c.rows[k].b > c.end; if (!tm || !c.rows[k]) return;
      tm.textContent = span(c, k) || st.items[k].m + '분'; tm.classList.toggle('late', !!late);
      if (late) tm.title = '회의 끝 시각을 넘겨요'; else tm.removeAttribute('title');
    });
    el.note.hidden = !hasEx();
    el.cnt.textContent = st.items.length + '개 · 합계 ' + NDT.dur(c.sum);
    var state = c.left < 0 ? '<b class="ma-st over">' + (-c.left) + '분 넘쳐요</b>' : c.left > 0 ? '<b class="ma-st ok">' + c.left + '분 여유</b>' : '<b class="ma-st ok">딱 맞아요</b>';
    var full = Math.max(st.len, c.sum, 1), bar = st.items.map(function(x){ return '<i class="b-' + x.k + '" style="width:' + (x.m / full * 100).toFixed(2) + '%"></i>'; }).join('') +
      (c.left > 0 ? '<i class="b-left" style="width:' + (c.left / full * 100).toFixed(2) + '%"></i>' : '');
    el.sum.className = 'ma-sum' + (c.left < 0 ? ' over' : '');
    el.sum.innerHTML = '<div class="ma-s1"><span>안건 합계 <b class="ma-sumn">' + NDT.dur(c.sum) + '</b> / 회의 ' + NDT.dur(st.len) + '</span>' + state + '</div>' +
      '<div class="ma-bar" aria-hidden="true">' + bar + (c.left < 0 ? '<s style="left:' + (st.len / full * 100).toFixed(2) + '%"></s>' : '') + '</div>' +
      '<div class="ma-s2"><span class="ma-lg"><i class="b-dec"></i>결정 ' + c.kind.dec + '분</span><span class="ma-lg"><i class="b-dis"></i>의논 ' + c.kind.dis + '분</span><span class="ma-lg"><i class="b-info"></i>공유 ' + c.kind.info + '분</span>' +
      (c.s == null ? '' : '<span class="ma-end">' + hm(c.s) + ' 시작 → ' + hm(c.s + c.sum) + ' 안건 끝 · ' + hm(c.end) + ' 회의 끝</span>') + '</div>';
    // 안내 — 막지는 않음
    var T = [], nNamed = named().length;
    if (c.left < 0) T.push(['over', '안건 합계가 회의 길이보다 ' + (-c.left) + '분 넘쳐요. 안건 시간을 줄이거나 회의 길이를 늘려 주세요.']);
    if (nNamed && !c.nDec) T.push(['info', '「결정」 안건이 없어요. 정할 게 없다면 메일·메신저 공유로 대신할 수 있어요.']);
    if (c.kind.info >= 15 && c.kind.info * 2 > c.sum) T.push(['info', '공유 안건이 ' + c.kind.info + '분(안건 시간의 ' + Math.round(c.kind.info / c.sum * 100) + '%)이에요. 공유는 미리 읽고 오게 하면 줄어요.']);
    if (nNamed && !st.goal.trim()) T.push(['soft', '목적을 한 줄 적어 두면 이야기가 옆길로 새지 않아요.']);
    var tipHtml = T.map(function(t){ return '<li class="' + t[0] + '">' + NDT.esc(t[1]) + '</li>'; }).join('');
    if (el.tips.innerHTML !== tipHtml) el.tips.innerHTML = tipHtml;
    el.tips.hidden = !T.length;
    el.pre.textContent = text();
    el.sheet.innerHTML = sheet();
  }
  function changed(){ save(); side(); }
  function all(){
    el.title.value = st.title; el.date.value = st.date; el.start.value = st.start; el.len.value = st.len; el.place.value = st.place; el.people.value = st.people; el.goal.value = st.goal; grow();
    renderList(); side();
  }
  function focusAt(k, c){ var li = el.list.children[k], i = li && li.querySelector(c); if (i) i.focus(); }

  // 알림 한 줄 + 「되돌리기」(지우기·여러 줄 붙여넣기 직후 12초)
  var undoSnap = null, msgTimer = 0;
  function say(t, snap, warn){
    el.msgt.textContent = t; el.msgt.classList.toggle('warn', !!warn); undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer); msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  el.undo.addEventListener('click', function(){
    if (!undoSnap) return;
    st.items = undoSnap.map(mkI); undoSnap = null; save(); renderList(); side(); say('되돌렸어요.');
  });

  // ── 머리 칸 ──
  var HEAD = { title: [el.title, 80], place: [el.place, 60], people: [el.people, 200], goal: [el.goal, 160] };
  Object.keys(HEAD).forEach(function(k){ HEAD[k][0].addEventListener('input', function(){
    var f = HEAD[k][0]; if (/[\r\n]/.test(f.value)) f.value = f.value.replace(/[\r\n]+/g, ' ');
    st[k] = one(f.value, HEAD[k][1]); if (k === 'goal') grow(); changed();
  }); });
  // 목적 칸은 글이 길면 저절로 두 줄로(감싼 칸의 보이지 않는 글자 복사본이 높이를 정함 — CSS)
  function grow(){ el.goal.parentNode.setAttribute('data-v', el.goal.value); }
  el.goal.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); var t = el.list.querySelector('.ma-t'); if (t) t.focus(); } });
  function onDate(){ st.date = okDate(el.date.value); changed(); }
  el.date.addEventListener('input', onDate); el.date.addEventListener('change', onDate);
  function onStart(){ st.start = okTime(el.start.value); changed(); }
  el.start.addEventListener('input', onStart); el.start.addEventListener('change', onStart);
  el.len.addEventListener('input', function(){ var v = clampN(el.len.value, 5, 600, null); if (v != null){ st.len = v; changed(); } });
  function capN(v, lo, hi, def){ v = Math.round(Number(v)); return String(v) !== 'NaN' && isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : def; }
  el.len.addEventListener('change', function(){ st.len = el.len.value === '' ? st.len : capN(el.len.value, 5, 600, st.len); el.len.value = st.len; changed(); });

  // ── 안건 칸 ──
  root.addEventListener('input', function(e){
    var t = e.target, c = t.classList, li = t.closest ? t.closest('.ma-it') : null; if (!li || !c) return;
    var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    var x = st.items[k];
    if (c.contains('ma-t')) x.t = one(t.value, 80);
    else if (c.contains('ma-who')) x.who = one(t.value, 30);
    else if (c.contains('ma-p')) x.pre = one(t.value, 120);
    else if (c.contains('ma-m')){ var v = clampN(t.value, 1, 240, null); if (v == null) return; x.m = v; }
    else return;
    changed();
  });
  root.addEventListener('change', function(e){
    var t = e.target, c = t.classList, li = t.closest ? t.closest('.ma-it') : null; if (!li || !c) return;
    var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    if (c.contains('ma-k')){ st.items[k].k = KN[t.value] ? t.value : 'dis'; li.className = 'ma-it k-' + st.items[k].k; changed(); }
    else if (c.contains('ma-m')){ st.items[k].m = t.value === '' ? st.items[k].m : capN(t.value, 1, 240, st.items[k].m); t.value = st.items[k].m; changed(); }
  });
  function addAt(at, focus){
    if (st.items.length >= MAXI){ say('안건은 ' + MAXI + '개까지 넣을 수 있어요.', null, true); return; }
    st.items.splice(at, 0, mkI({ k: 'dis', m: 10 })); save(); renderList(); side(); if (focus) focusAt(at, '.ma-t');
  }
  el.add.addEventListener('click', function(){ addAt(st.items.length, true); });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('.ma-it'); if (!li) return;
    var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    if (b.classList.contains('ma-up') || b.classList.contains('ma-dn')){
      var up = b.classList.contains('ma-up'), j = up ? k - 1 : k + 1; if (j < 0 || j >= st.items.length) return;
      var x = st.items.splice(k, 1)[0]; st.items.splice(j, 0, x); save(); renderList(); side();
      var nb = el.list.children[j].querySelector(up ? '.ma-up' : '.ma-dn');
      (nb && !nb.disabled ? nb : el.list.children[j].querySelector('.ma-t')).focus();
      NDT.say('「' + (x.t || '안건') + '」 ' + (j + 1) + '번째로 옮겼어요');
    } else if (b.classList.contains('ma-del')){
      var before = st.items.map(function(y){ return { t: y.t, k: y.k, who: y.who, m: y.m, pre: y.pre }; }), name = st.items[k].t.trim();
      if (st.items.length > 1) st.items.splice(k, 1); else st.items[0] = mkI({ k: 'dis', m: 10 });
      save(); renderList(); side();
      if (e.detail === 0){ var dels = el.list.querySelectorAll('.ma-del'); (dels[Math.min(k, dels.length - 1)] || el.add).focus(); }
      say('안건 ' + (k + 1) + '번' + (name ? '(' + name + ')' : '') + '을 지웠어요.', before);
    }
  });
  // Enter: 제목 → 담당 → 분 → 미리 볼 것 → 다음 안건 제목(마지막이면 새 안건)
  var NEXT = { 'ma-t': '.ma-who', 'ma-who': '.ma-m', 'ma-m': '.ma-p' };
  root.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, li = t.closest ? t.closest('.ma-it') : null; if (!li || t.tagName !== 'INPUT') return;
    e.preventDefault();
    var cls = ['ma-t', 'ma-who', 'ma-m', 'ma-p'].filter(function(c){ return t.classList.contains(c); })[0];
    if (NEXT[cls]){ li.querySelector(NEXT[cls]).focus(); return; }
    var k = idxOf(li.getAttribute('data-id'));
    if (k === st.items.length - 1){ if (st.items[k].t.trim()) addAt(k + 1, true); } else focusAt(k + 1, '.ma-t');
  });

  // 여러 줄 붙여넣기(안건 제목 칸) → 줄마다 안건 하나
  //   「1. 10:00~10:05 [공유] 지난주 할 일 점검 — 민지」(이 도구의 공지 글) · 「- 예산 정하기 10분」 · 「판촉물 예산(결정) 15분」 · 엑셀 표(안건 | 종류 | 담당 | 분)
  var BUL = /^\s*(?:[-*•·▪■□○●▶]+|\d+\s*[.)번])\s*/, KRE = /[\[(【]\s*(결정|의논|논의|공유|보고)\s*[\])】]|^(결정|의논|논의|공유|보고)\s*[:：]\s*/;
  function kindOf(w){ return w === '결정' ? 'dec' : (w === '공유' || w === '보고') ? 'info' : 'dis'; }
  // 엑셀 표의 제목 줄(「번호 | 안건 | 종류 | 담당 | 시간(분)」 등) — 칸마다 무엇인지 읽고 그 줄은 건너뜀
  var HC = { t: /^(안건|안건명|안건 ?제목|회의 ?안건|의제|제목|주제|내용|항목)$/, k: /^(종류|구분|유형|성격|안건 ?종류)$/, who: /^(담당|담당자|발표|발표자|진행|진행자|맡은 ?사람)$/,
    m: /^(분|시간|시간\s*\(분\)|소요 ?시간|예상 ?시간|배정 ?시간|시간 ?배정)$/, pre: /^(미리 ?볼 ?것|미리 ?볼 ?자료|준비물|사전 ?자료|자료|참고 ?자료)$/, skip: /^(번호|순번|no\.?|#|시각|비고|메모)$/i };
  function headMap(line){
    var cells = line.split('\t').map(function(s){ return s.trim(); }), map = {}, okAll = cells.some(Boolean);
    cells.forEach(function(c, i){
      if (!c) return; var hit = false;
      Object.keys(HC).forEach(function(k){ if (!hit && HC[k].test(c)){ hit = true; if (k !== 'skip' && map[k] == null) map[k] = i; } });
      if (!hit) okAll = false;
    });
    return okAll && map.t != null ? map : null;
  }
  function byMap(line, map){
    var c = line.split('\t').map(function(s){ return s.trim(); }), x = { t: c[map.t] || '', k: 'dis', who: '', m: 10, pre: '' };
    if (map.k != null && c[map.k]){ var kw = /(결정|의논|논의|공유|보고)/.exec(c[map.k]); if (kw) x.k = kindOf(kw[1]); }
    if (map.who != null) x.who = c[map.who] || '';
    if (map.m != null){ var mm = /^(\d{1,3})\s*분?$/.exec(c[map.m] || ''); if (mm) x.m = clampN(mm[1], 1, 240, 10); }
    if (map.pre != null) x.pre = c[map.pre] || '';
    x.t = x.t.replace(BUL, '').replace(/\s+/g, ' ').trim();
    return x.t ? x : null;
  }
  function parseLine(line){
    var cells = line.split('\t').map(function(s){ return s.trim(); }).filter(Boolean), x = { t: '', k: 'dis', who: '', m: 10 }, s;
    if (cells.length > 1){
      if (cells.length > 2 && /^\d+[.)]?$/.test(cells[0])) cells.shift();   // 맨 앞 번호 칸
      x.t = cells[0];
      cells.slice(1).forEach(function(cl){
        var mm = /^(\d{1,3})\s*분?$/.exec(cl);
        if (/^(결정|의논|논의|공유|보고)$/.test(cl)) x.k = kindOf(cl);
        else if (mm) x.m = clampN(mm[1], 1, 240, 10);
        else if (!x.who && cl.length <= 20) x.who = cl;
      });
      s = x.t;
    } else s = line.trim();
    s = s.replace(BUL, '');
    var tm = /^(\d{1,2}:\d{2})\s*[~\-–]\s*(\d{1,2}:\d{2})\s*/.exec(s);
    if (tm){ var a = toMin(okTime(tm[1])), b = toMin(okTime(tm[2])); if (a != null && b != null && b > a) x.m = clampN(b - a, 1, 240, 10); s = s.slice(tm[0].length); }
    var km = KRE.exec(s); if (km){ x.k = kindOf(km[1] || km[2]); s = s.replace(km[0], ' '); }
    var mm2 = /[\s(·,-]*\(?(\d{1,3})\s*분\)?\s*$/.exec(s); if (mm2){ x.m = clampN(mm2[1], 1, 240, x.m); s = s.slice(0, mm2.index); }
    var wh = /\s+[—–]\s+([^—–]{1,20})$/.exec(s); if (wh){ x.who = x.who || wh[1].replace(/^담당\s*/, '').trim(); s = s.slice(0, wh.index); }
    x.t = s.replace(/\s+/g, ' ').trim();
    return x.t ? x : null;
  }
  root.addEventListener('paste', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('ma-t')) return;
    var cd = e.clipboardData; if (!cd) return;
    var raw = String(cd.getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
    if (raw.indexOf('\n') < 0 && raw.indexOf('\t') < 0) return;
    var lines = raw.split('\n').filter(function(l){ return l.trim(); });
    // 공지 글을 통째로 붙이면 「■ 안건」 아래 번호 줄만
    var a = -1; lines.forEach(function(l, i){ if (a < 0 && /^■\s*안건/.test(l.trim())) a = i; });
    if (a >= 0){ lines = lines.slice(a + 1); var z = -1; lines.forEach(function(l, i){ if (z < 0 && /^■/.test(l.trim())) z = i; }); if (z >= 0) lines = lines.slice(0, z); }
    var hm0 = lines.length && lines[0].indexOf('\t') >= 0 ? headMap(lines[0]) : null;
    var items = hm0 ? lines.slice(1).map(function(l){ return byMap(l, hm0); }).filter(Boolean)
      : lines.map(parseLine).filter(function(x){ return x && !/^(안건|안건명|제목|주제)$/.test(x.t); });
    if (!items.length) return;
    e.preventDefault();
    var k = idxOf(t.closest('.ma-it').getAttribute('data-id')); if (k < 0) return;
    var before = st.items.map(function(y){ return { t: y.t, k: y.k, who: y.who, m: y.m, pre: y.pre }; }), at = k, put = 0, drop = 0;
    if (!st.items[k].t.trim()){ var f = items.shift(), cur = st.items[k]; cur.t = one(f.t, 80); cur.k = f.k; cur.m = f.m; if (!cur.who) cur.who = one(f.who, 30); if (!cur.pre && f.pre) cur.pre = one(f.pre, 120); put++; }
    items.forEach(function(x){ if (st.items.length >= MAXI){ drop++; return; } at++; st.items.splice(at, 0, mkI(x)); put++; });
    save(); renderList(); side(); focusAt(at, '.ma-t');
    say('붙여 넣은 ' + put + '줄을 안건으로 나눠 넣었어요.' + (drop ? ' 나머지 ' + drop + '줄은 못 넣었어요(' + MAXI + '개까지).' : ''), before);
  });

  // ── 복사 · 인쇄 · 새 안건표 · 예시로 되돌리기 ──
  el.copy.addEventListener('click', function(){
    side(); el.copy.textContent = '메신저 공지 글 복사'; el.copy.classList.remove('ndt-ok');
    NDT.copy(text(), { btn: el.copy, okText: '복사됨 · 메신저에 붙여 넣으세요', fallbackParent: el.fbp });
    if (hasEx()) say('회의 이름에 「(예시)」가 남아 있어요. 지우고 보내세요.', null, true);
  });
  $('.ma-print').addEventListener('click', function(){ side(); NDT.print(root, '회의 안건표' + (st.title.trim() ? ' — ' + st.title.trim() : '') + (st.date ? ' (' + st.date + ')' : '')); });
  $('.ma-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st = blank(); save(); all(); say('새 안건표를 시작해요. 회의 이름부터 적어 주세요.'); el.title.focus(); }); });
  $('.ma-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); saveOk = true; el.foot.textContent = FOOT; el.foot.classList.remove('bad'); all(); say('예시로 되돌렸어요.'); }); });

  // 다른 탭에서 고치면 이 탭도 따라감(여기서는 저장하지 않음) · 쓰던 칸에 초점을 다시 둠
  var KEEP = ['ma-title', 'ma-date', 'ma-start', 'ma-len', 'ma-place', 'ma-people', 'ma-goalin', 'ma-t', 'ma-who', 'ma-m', 'ma-p', 'ma-k'];
  store.onChange(function(){
    var a = document.activeElement, keep = null;
    if (a && root.contains(a) && a.classList){ var li = a.closest('.ma-it'); keep = { cls: KEEP.filter(function(c){ return a.classList.contains(c); })[0], k: li ? Array.prototype.indexOf.call(el.list.children, li) : -1 }; }
    st = load(); all(); undoSnap = null; el.undo.hidden = true;
    if (keep && keep.cls){ var host = keep.k >= 0 ? el.list.children[keep.k] : root, f = host && host.querySelector('.' + keep.cls); if (f) try { f.focus({ preventScroll: true }); } catch(x){} }
    say('다른 창에서 고친 내용으로 맞췄어요.');
  });

  all();
});
