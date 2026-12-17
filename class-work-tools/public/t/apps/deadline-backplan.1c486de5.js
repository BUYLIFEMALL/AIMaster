/* 마감 역산 일정표 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   일 이름·마감일·마감 시각(선택) · 단계 줄(이름·걸리는 날 수·담당·「남이 쥐는 시간」) 더하기·고치기·지우기(직후 되돌리기)·▲▼
   마감에서 거꾸로: 마감 앞 여유 n일(기본 1) → 마지막 단계부터 끝일·시작일 · 「주말 건너뛰기」(기본 켬 — 토·일만, 이 도구만 예외)
   「공휴일 건너뛰기(2026·2027)」(기본 켬 — 아래 HOL 표만, 표에 없는 해는 안내) · 임시공휴일·회사 휴무 → 「쉬는 날 더하기」(날짜·이름 직접)
   0일 단계 = 앞 단계 끝나는 날 그대로(날을 차지하지 않음)
   결과 맨 위: 「늦어도 ○월 ○일(요일)에 시작해야 해요」 + 이미 n일 늦었어요(빨강) / 오늘 시작해야 해요 / 시작까지 n일 남았어요 · 기다리는 시간 합계
   날짜 막대 미리 보기(주말·공휴일·쉬는 날 회색 + 공휴일 이름·오늘·마감, 폰은 세로 목록) · 마감이 주말이면 「금요일로 당길까요?」
   복사: 메신저 공유 글 · 「할 일 추적판에 붙일 표」(할 일 | 담당 | 기한, 탭 구분 — 할 일 추적판 붙여넣기가 그대로 읽음) · 인쇄 한 장
   이 브라우저에만 저장 · 새 일정표 · 예시로 되돌리기(여는 날 기준 다음다음 주 금요일 마감) · 다른 탭과 맞춤 */
NDT.register('deadline-backplan', function(root, NDT){
  var store = NDT.store('deadline-backplan');
  var MAXS = 15, MAXO = 40, MAXD = 365, MAXB = 30, MAXCOL = 120, EX = '(예시)', WK = '일월화수목금토';
  /* 공휴일 표(관공서 공휴일 «빨간 날») — kobec-ops web/holidays.js(2026-09-15 갱신)의 날짜·이름을 그대로 옮김. 새로 지어내거나 고치지 말 것.
     출처: 2026 = 「2026년 월력요항」(우주항공청 2025-06-30) + 「관공서의 공휴일에 관한 규정」 개정(대통령령 제36290호 — 노동절·제헌절)
                 + 6/3 제9회 전국동시지방선거일(임기만료 선거일은 규정상 관공서 공휴일)
           2027 = 「2027년 월력요항」(우주항공청 2026-06-29) — 부처님오신날 5/13은 발표 본문에 날짜가 없어 개수 역산 + 여러 출처 일치로 넣은 값
     임시공휴일은 미리 알 수 없어 없음(「쉬는 날 더하기」로). 2028년 = 2027년 6월 말 「2028년 월력요항」이 나오면 덧붙이기. */
  var HOL = {
    '2026-01-01': '신정',
    '2026-02-16': '설날 전날', '2026-02-17': '설날', '2026-02-18': '설날 다음날',
    '2026-03-01': '3·1절', '2026-03-02': '대체공휴일(3·1절)',
    '2026-05-01': '노동절',
    '2026-05-05': '어린이날',
    '2026-05-24': '부처님오신날', '2026-05-25': '대체공휴일(부처님오신날)',
    '2026-06-03': '전국동시지방선거일',
    '2026-06-06': '현충일',
    '2026-07-17': '제헌절',
    '2026-08-15': '광복절', '2026-08-17': '대체공휴일(광복절)',
    '2026-09-24': '추석 전날', '2026-09-25': '추석', '2026-09-26': '추석 다음날',
    '2026-10-03': '개천절', '2026-10-05': '대체공휴일(개천절)',
    '2026-10-09': '한글날',
    '2026-12-25': '기독탄신일',
    '2027-01-01': '신정',
    '2027-02-06': '설날 전날', '2027-02-07': '설날', '2027-02-08': '설날 다음날', '2027-02-09': '대체공휴일(설날)',
    '2027-03-01': '3·1절',
    '2027-05-01': '노동절', '2027-05-03': '대체공휴일(노동절)',
    '2027-05-05': '어린이날',
    '2027-05-13': '부처님오신날',
    '2027-06-06': '현충일',
    '2027-07-17': '제헌절', '2027-07-19': '대체공휴일(제헌절)',
    '2027-08-15': '광복절', '2027-08-16': '대체공휴일(광복절)',
    '2027-09-14': '추석 전날', '2027-09-15': '추석', '2027-09-16': '추석 다음날',
    '2027-10-03': '개천절', '2027-10-04': '대체공휴일(개천절)',
    '2027-10-09': '한글날', '2027-10-11': '대체공휴일(한글날)',
    '2027-12-25': '기독탄신일', '2027-12-27': '대체공휴일(기독탄신일)'
  }, HOLY = { 2026: 1, 2027: 1 }, HOLK = Object.keys(HOL).sort();
  function holIn(a, b){ return HOLK.filter(function(k){ return k >= a && k <= b; }); }
  function missY(a, b){ var o = []; for (var y = +a.slice(0, 4); y <= +b.slice(0, 4) && o.length < 20; y++) if (!HOLY[y]) o.push(y); return o; }
  function holShort(n){ return String(n).replace(/\(.*\)$/, '').replace(/\s+/g, ''); }   // 막대 세로 글자용: 「대체공휴일(개천절)」 → 「대체공휴일」 · 「추석 전날」 → 「추석전날」

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]); return +m[1] >= 1900 && +m[1] <= 2999 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? s : '';
  }
  function okTime(s){ var m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? (m[1].length < 2 ? '0' : '') + m[1] + ':' + m[2] : ''; }
  function okId(s){ return /^[a-z0-9]{4,24}$/.test(String(s || '')); }
  function wd(k){ var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getDay(); }
  function isWe(k){ var d = wd(k); return d === 0 || d === 6; }
  function yr(k){ return k.slice(0, 4) !== today().slice(0, 4) ? k.slice(0, 4) + '년 ' : ''; }
  function dk(k){ return k ? yr(k) + NDT.dateKo(k) : ''; }                                     // 10/23(금)
  function dl(k){ var p = k.split('-'); return yr(k) + (+p[1]) + '월 ' + (+p[2]) + '일(' + WK[wd(k)] + ')'; }   // 10월 23일(금)
  function span(a, b){ return a === b ? dk(a) : dk(a) + '~' + (a.slice(0, 4) === b.slice(0, 4) ? NDT.dateKo(b) : dk(b)); }
  function tmKo(s){ var m = /^(\d{2}):(\d{2})$/.exec(s || ''); if (!m) return ''; var h = +m[1]; return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + ':' + m[2]; }
  function dayTo(k){ var p = k.split('-'); return WK[wd(k)] + '요일(' + yr(k) + (+p[1]) + '/' + (+p[2]) + ')로'; }   // 금요일(10/23)로
  function dnum(v, def){ var n = Number(v); return isFinite(n) && n >= 0 ? Math.min(MAXD, Math.ceil(n)) : def; }

  // ── 상태 ──
  function mkS(x){ x = x && typeof x === 'object' ? x : {}; return { id: okId(x.id) ? String(x.id) : NDT.uid(), n: one(x.n, 40), d: dnum(x.d, 1), who: one(x.who, 20), w: x.w ? 1 : 0 }; }
  function fixOff(list){
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function(o){ if (!o || typeof o !== 'object') return; var d = okDate(o.d); if (!d || seen[d]) return; seen[d] = 1; out.push({ d: d, n: one(o.n, 20), ex: o.ex ? 1 : 0 }); });
    out.sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    return out.slice(0, MAXO);
  }
  function monday(k){ return NDT.addDays(k, -((wd(k) + 6) % 7)); }
  // 마감이 공휴일·주말이면 앞 평일로(예시·새 일정표의 기본 마감)
  function wkBack(k){ for (var i = 0; i < 10 && (HOL[k] || isWe(k)); i++) k = NDT.addDays(k, -1); return k; }
  // 예시: 여는 날 기준 다음다음 주 금요일 마감(공휴일이면 앞 평일) · 다음 주 수요일 회사 휴무(공휴일이면 목→화→금→월) · 지난 분기 실적 보고
  function sample(){
    var t = today(), mon = monday(t), m = +t.slice(5, 7), q = Math.floor((m - 1) / 3) || 4, due = wkBack(NDT.addDays(mon, 18));
    var offD = [9, 10, 8, 11, 7].map(function(n){ return NDT.addDays(mon, n); }).filter(function(k){ return !HOL[k] && k < due; })[0];
    return { name: EX + ' ' + q + '분기 영업 실적 보고', due: due, time: '18:00', skip: 1, hol: 1, buf: 1,
      off: offD ? [{ d: offD, n: '회사 휴무', ex: 1 }] : [],
      steps: [{ n: '자료 모으기', d: 2, who: '준호' }, { n: '초안 쓰기', d: 2, who: '민지' }, { n: '팀장 검토', d: 2, who: '팀장', w: 1 },
        { n: '고치기', d: 1, who: '민지' }, { n: '결재(본부장)', d: 1, who: '본부장', w: 1 }].map(mkS) };
  }
  function blank(){ return { name: '', due: wkBack(NDT.addDays(monday(today()), 11)), time: '', skip: 1, hol: 1, buf: 1, off: [], steps: [mkS({ n: '', d: 1 })] }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.steps)) return sample();
    var b = Number(s.buf);
    return { name: one(s.name, 60), due: okDate(s.due), time: okTime(s.time), skip: s.skip === 0 ? 0 : 1, hol: s.hol === 0 ? 0 : 1, buf: isFinite(b) && b >= 0 ? Math.min(MAXB, Math.round(b)) : 1,
      off: fixOff(s.off), steps: s.steps.slice(0, MAXS).map(mkS) };
  }
  function plain(){
    return { v: 1, name: st.name, due: st.due, time: st.time, skip: st.skip, hol: st.hol, buf: st.buf, off: st.off,
      steps: st.steps.map(function(x){ return { id: x.id, n: x.n, d: x.d, who: x.who, w: x.w }; }) };
  }
  var saveOk = true;
  function save(){
    var ok = store.set(plain());
    if (ok !== saveOk){ saveOk = ok; el.foot.textContent = ok ? FOOT : '이 창에서는 저장이 막혀 있어요(사생활 보호 창 등). 창을 닫기 전에 「공유 글 복사」로 옮겨 두세요.'; el.foot.classList.toggle('bad', !ok); }
  }
  function hasEx(){ return st.name.indexOf(EX) >= 0 || st.off.some(function(o){ return o.ex; }); }
  function idxOf(id){ for (var k = 0; k < st.steps.length; k++) if (st.steps[k].id === id) return k; return -1; }
  function sname(x, k){ return x.n.trim() || (k + 1) + '단계'; }

  // ── 거꾸로 세기 ──
  function offMap(){ var m = {}; st.off.forEach(function(o){ m[o.d] = o; }); return m; }
  function plan(){
    if (!st.due) return null;
    var OFF = offMap(), bad = false;
    function work(k){ return !(st.skip && isWe(k)) && !OFF[k] && !(st.hol && HOL[k]); }
    function back(k, n){ var c = 0; for (var i = 0; i < 5000; i++){ if (work(k)){ c++; if (c >= n) return k; } k = NDT.addDays(k, -1); } bad = true; return k; }
    function days(a, b){ var o = []; for (var k = a, i = 0; k <= b && i < 2000; k = NDT.addDays(k, 1), i++) if (work(k)) o.push(k); return o; }
    var cur = st.due, buf = [];
    if (st.buf > 0){ var bs = back(st.due, st.buf); buf = days(bs, st.due); cur = NDT.addDays(bs, -1); }
    var rows = new Array(st.steps.length);
    for (var i = st.steps.length - 1; i >= 0; i--){
      var x = st.steps[i];
      if (x.d > 0){ var e = back(cur, 1), a = back(e, x.d); rows[i] = { a: a, b: e, days: days(a, e) }; cur = NDT.addDays(a, -1); }
      else { var z = back(cur, 1); rows[i] = { a: z, b: z, zero: 1, days: [z] }; }
    }
    var start = rows.length ? rows[0].a : null, tot = 0, wait = 0;
    st.steps.forEach(function(x){ tot += x.d; if (x.w) wait += x.d; });
    return { rows: rows, buf: buf, start: start, tot: tot, wait: wait, bad: bad, work: work, OFF: OFF,
      cal: start ? NDT.diffDays(start, st.due) + 1 : 0, nwork: start ? days(start, st.due).length : 0 };
  }
  // 시작일 상태 — 달력 날짜 기준
  function status(P){
    if (!P || !P.start) return null;
    var n = NDT.diffDays(today(), P.start);
    return n < 0 ? { cls: 'late', t: '이미 ' + (-n) + '일 늦었어요 — 단계를 줄이거나 마감을 다시 잡으세요' } : n === 0 ? { cls: 'today', t: '오늘 시작해야 해요' } : { cls: 'ok', t: '시작까지 ' + n + '일 남았어요' };
  }

  // ── 글 만들기 ──
  // 계산 범위 안 평일 공휴일(주말·직접 넣은 쉬는 날과 겹치지 않는 것만 — 실제로 날 수를 바꾼 날)
  function holsIn(P){ return st.hol && P && P.start ? holIn(P.start, st.due).filter(function(k){ return !(st.skip && isWe(k)) && !P.OFF[k]; }) : []; }
  function missOf(P){ return st.hol && P && P.start ? missY(P.start, st.due) : []; }
  function offNote(P){
    if (!P || !P.start) return '';
    var inside = st.off.filter(function(o){ return o.d >= P.start && o.d <= st.due; }).map(function(o){ return dk(o.d) + (o.n ? ' ' + o.n : ''); });
    var hols = holsIn(P).map(function(k){ return dk(k) + ' ' + HOL[k]; });
    var parts = []; if (st.skip) parts.push('주말'); if (hols.length) parts.push('공휴일(' + hols.join(', ') + ')'); if (inside.length) parts.push('쉬는 날(' + inside.join(', ') + ')');
    var t = parts.length ? parts.join('과 ') + '은 빼고 셌어요' : '주말도 일하는 날로 셌어요';
    if (!st.skip && parts.length) t += ' · 주말은 일하는 날로 셌어요';
    if (!st.hol) t += ' · 공휴일은 빼지 않았어요';
    var miss = missOf(P); if (miss.length) t += ' · ' + miss.join('·') + '년은 공휴일 표가 없어 공휴일을 빼지 않았어요';
    return t;
  }
  function shareText(){
    var P = plan(), L = ['[마감 역산 일정] ' + (st.name.trim() || '일 이름 없음')];
    if (!st.due){ L.push('· 마감일을 정해 주세요'); return L.join('\n'); }
    L.push('· 마감: ' + dk(st.due) + (st.time ? ' ' + tmKo(st.time) : ''));
    if (!st.steps.length){ L.push('· (단계를 넣어 주세요)'); return L.join('\n'); }
    L.push('· 늦어도 ' + dk(P.start) + '에 시작해야 해요');
    st.steps.forEach(function(x, k){
      var r = P.rows[k];
      L.push((k + 1) + '. ' + sname(x, k) + (x.who.trim() ? ' — ' + x.who.trim() : '') + ' · ' + span(r.a, r.b) + ' · ' + x.d + '일' + (x.w ? ' (기다리는 시간)' : ''));
    });
    if (P.buf.length) L.push('· 여유: ' + span(P.buf[0], P.buf[P.buf.length - 1]) + ' · ' + st.buf + '일');
    if (P.wait) L.push('· 전체 ' + P.tot + '일 중 기다리는 시간 ' + P.wait + '일 — 검토·결재해 주실 분은 날짜를 미리 비워 주세요');
    L.push('· ' + offNote(P));
    return L.join('\n');
  }
  // 할 일 추적판 「붙여 넣어 한꺼번에 넣기」가 읽는 표: 제목 줄 「할 일 | 담당 | 기한」 + 줄마다 탭 구분(기한 = 단계 끝나는 날, YYYY-MM-DD)
  function trackerText(){
    var P = plan(); if (!P || !st.steps.length) return '';
    var nm = st.name.trim(), L = ['할 일\t담당\t기한'];
    st.steps.forEach(function(x, k){ L.push(one(sname(x, k) + (nm ? ' (' + nm + ')' : ''), 100) + '\t' + x.who.trim() + '\t' + P.rows[k].b); });
    return L.join('\n');
  }

  // ── 화면 ──
  var st = load(), LID = 'db-' + NDT.uid();
  root.innerHTML =
    '<div class="db-edit ndt-noprint">' +
      '<p class="db-note"><b>예시</b><span>연습용 일정이에요. 내 일과 마감일로 고치거나 「새 일정표」로 비우고 시작하세요.</span></p>' +
      '<div class="db-head">' +
        '<label class="db-f db-fname"><span class="ndt-k">일 이름</span><input class="ndt-in db-name" maxlength="60" autocomplete="off" placeholder="예: 4분기 영업 실적 보고"></label>' +
        '<label class="db-f db-fdue"><span class="ndt-k">마감일</span><input class="ndt-in db-due" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="db-f db-ftime"><span class="ndt-k">마감 시각 <small>(선택)</small></span><input class="ndt-in db-time" type="time" step="600"></label>' +
      '</div>' +
      '<p class="db-wkn" hidden><span class="db-wkt"></span><button type="button" class="ndt-btn sm acc db-pull"></button></p>' +
      '<div class="db-res" aria-live="polite"></div>' +
      '<div class="db-sec">' +
        '<p class="db-h">단계 <small>마감에서 거꾸로 셉니다 · 위에서부터 하는 순서대로</small></p>' +
        '<div class="db-th" aria-hidden="true"><span></span><span>단계</span><span>걸리는 날</span><span>담당</span><span>남이 쥐는 시간</span><span>날짜</span><span></span></div>' +
        '<ol class="db-list" aria-label="단계"></ol>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm db-add">+ 단계 추가</button><span class="ndt-muted db-lim" hidden>단계는 ' + MAXS + '개까지 넣을 수 있어요</span></div>' +
      '</div>' +
      '<div class="db-set">' +
        '<p class="db-h">날짜 세는 법</p>' +
        '<div class="db-set1">' +
          '<label class="db-chk"><input type="checkbox" class="db-skip"> 주말(토·일) 건너뛰기</label>' +
          '<label class="db-chk"><input type="checkbox" class="db-hol"> 공휴일 건너뛰기 <small>(2026·2027)</small></label>' +
          '<label class="db-bf"><span>마감 앞 여유</span><input class="ndt-in db-buf" type="number" min="0" max="' + MAXB + '" inputmode="numeric" aria-label="마감 앞 여유(일)"><span>일</span></label>' +
        '</div>' +
        '<div class="db-offadd">' +
          '<span class="ndt-k db-offk">쉬는 날 더하기</span>' +
          '<input class="ndt-in db-od" type="date" min="1900-01-01" max="2999-12-31" aria-label="쉬는 날 날짜">' +
          '<input class="ndt-in db-on" maxlength="20" autocomplete="off" aria-label="쉬는 날 이름" placeholder="예: 회사 휴무">' +
          '<button type="button" class="ndt-btn sm db-oadd">+ 더하기</button>' +
        '</div>' +
        '<p class="ndt-muted db-offh">2026·2027년 공휴일은 저절로 빼요. 임시공휴일·회사 휴무는 직접 더하세요.</p>' +
        '<ul class="db-ol" aria-label="쉬는 날"></ul>' +
      '</div>' +
      '<div class="db-pvw"><p class="db-h">날짜 막대 미리 보기</p><div class="db-gw"></div><ol class="db-vl" aria-label="날짜 순서"></ol><p class="db-lg" aria-hidden="true"><span><i class="own"></i>내가 하는 시간</span><span><i class="wait"></i>남이 쥐는 시간</span><span><i class="buf"></i>여유</span><span><i class="gray"></i>주말·공휴일·쉬는 날</span></p></div>' +
      '<div class="db-btns">' +
        '<button type="button" class="ndt-btn pri db-copy">메신저 공유 글 복사</button>' +
        '<button type="button" class="ndt-btn acc db-tcopy">할 일 추적판에 붙일 표 복사</button>' +
        '<button type="button" class="ndt-btn db-print">인쇄 · PDF</button>' +
        '<button type="button" class="ndt-btn db-new">새 일정표</button>' +
        '<button type="button" class="ndt-btn ghost db-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<div class="db-fbp"></div>' +
      '<p class="db-msg" aria-live="polite"><span class="db-msgt"></span><button type="button" class="ndt-btn sm db-undo" hidden>되돌리기</button></p>' +
      '<details class="db-pv"><summary>복사될 글 미리 보기</summary><p class="db-pk">메신저 공유 글</p><pre class="db-pre"></pre><p class="db-pk">할 일 추적판에 붙일 표 <small>(추적판의 「붙여 넣어 한꺼번에 넣기」에 그대로 붙여요)</small></p><pre class="db-pre2"></pre></details>' +
      '<p class="ndt-muted db-foot"></p>' +
    '</div>' +
    '<div class="db-sheet" aria-hidden="true"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.db-note'), name: $('.db-name'), due: $('.db-due'), time: $('.db-time'), wkn: $('.db-wkn'), wkt: $('.db-wkt'), pull: $('.db-pull'), res: $('.db-res'),
    list: $('.db-list'), add: $('.db-add'), lim: $('.db-lim'), skip: $('.db-skip'), hol: $('.db-hol'), buf: $('.db-buf'), od: $('.db-od'), on: $('.db-on'), oadd: $('.db-oadd'), ol: $('.db-ol'),
    gw: $('.db-gw'), vl: $('.db-vl'), copy: $('.db-copy'), tcopy: $('.db-tcopy'), fbp: $('.db-fbp'), msgt: $('.db-msgt'), undo: $('.db-undo'), pre: $('.db-pre'), pre2: $('.db-pre2'),
    sheet: $('.db-sheet'), foot: $('.db-foot') };
  var FOOT = '적은 내용은 이 브라우저에만 자동 저장돼요. 2026·2027년 공휴일은 표대로 빼고, 임시공휴일·회사 휴무는 「쉬는 날 더하기」로 직접 빼요.';
  el.foot.textContent = FOOT;

  function stepHtml(x, k){
    var no = k + 1, nm = NDT.esc(sname(x, k));
    return '<li class="db-s' + (x.w ? ' w' : '') + '" data-id="' + x.id + '">' +
      '<span class="db-no" aria-hidden="true">' + no + '</span>' +
      '<input class="ndt-in db-n" maxlength="40" autocomplete="off" aria-label="' + no + '단계 이름" placeholder="예: 자료 모으기" value="' + NDT.esc(x.n) + '">' +
      '<label class="db-dw"><input class="ndt-in db-d" type="number" min="0" max="' + MAXD + '" step="1" inputmode="numeric" aria-label="' + nm + ' 걸리는 날 수" value="' + x.d + '"><i>일</i></label>' +
      '<label class="db-ww"><span>담당</span><input class="ndt-in db-who" maxlength="20" autocomplete="off" list="' + LID + '" aria-label="' + nm + ' 담당" placeholder="이름·직함" value="' + NDT.esc(x.who) + '"></label>' +
      '<label class="db-wl"><input type="checkbox" class="db-w"' + (x.w ? ' checked' : '') + ' aria-label="' + nm + ' 남이 쥐는 시간(검토·결재·회신 기다림)"><span class="db-wl1">남이 쥐는 시간 <small>(검토·결재·회신 기다림)</small></span><span class="db-wl2">기다림</span></label>' +
      '<span class="db-dt"></span>' +
      '<span class="db-mv"><button type="button" class="ndt-btn sm ghost db-up" aria-label="' + nm + ' 위로"' + (k ? '' : ' disabled') + '>▲</button>' +
        '<button type="button" class="ndt-btn sm ghost db-dn" aria-label="' + nm + ' 아래로"' + (k < st.steps.length - 1 ? '' : ' disabled') + '>▼</button>' +
        '<button type="button" class="ndt-btn sm ghost db-del" aria-label="' + nm + ' 지우기">✕</button></span>' +
    '</li>';
  }
  function renderList(){
    el.list.innerHTML = st.steps.map(stepHtml).join('');
    var names = {}, dlh = '';
    st.steps.forEach(function(x){ var w = x.who.trim(); if (w && !names[w]){ names[w] = 1; dlh += '<option value="' + NDT.esc(w) + '"></option>'; } });
    var dlEl = root.querySelector('#' + LID); if (!dlEl){ dlEl = document.createElement('datalist'); dlEl.id = LID; root.appendChild(dlEl); } dlEl.innerHTML = dlh;
    el.lim.hidden = st.steps.length < MAXS; el.add.disabled = st.steps.length >= MAXS;
  }
  function renderOff(){
    el.ol.innerHTML = st.off.map(function(o){
      return '<li class="db-oc"><span>' + dk(o.d) + (o.n ? ' ' + NDT.esc(o.n) : '') + (o.ex ? ' <em>(예시)</em>' : '') + '</span>' +
        '<button type="button" class="ndt-btn sm ghost db-odel" data-d="' + o.d + '" aria-label="' + dk(o.d) + ' 쉬는 날 빼기">✕</button></li>';
    }).join('');
    el.ol.hidden = !st.off.length;
  }

  // 결과 · 날짜 막대 · 단계 날짜 — 글자만 바뀔 때는 칸을 그대로 두고 이것만 다시
  function side(){
    var P = plan(), S = status(P);
    el.note.hidden = !hasEx();
    // 마감이 주말·쉬는 날이면 앞 일하는 날로 당길지 묻기
    var pullTo = '', why = '';
    if (st.due && P && !P.work(st.due)){
      pullTo = NDT.addDays(st.due, -1); for (var j = 0; j < 400 && !P.work(pullTo); j++) pullTo = NDT.addDays(pullTo, -1);
      var on = P.OFF[st.due];
      if (on) why = '마감일이 쉬는 날' + (on.n ? '(' + on.n + ')' : '') + '이에요. 앞 일하는 날로 당길까요?';
      else if (st.skip && isWe(st.due)) why = '마감이 ' + WK[wd(st.due)] + '요일이에요. ' + (wd(pullTo) === 5 && NDT.diffDays(pullTo, st.due) <= 2 ? '금요일로' : '앞 일하는 날로') + ' 당길까요?';
      else why = '마감일이 공휴일(' + HOL[st.due] + ')이에요. 앞 일하는 날로 당길까요?';
    }
    el.wkn.hidden = !pullTo;
    if (pullTo){ el.wkt.textContent = why; el.pull.textContent = dayTo(pullTo) + ' 당기기'; el.pull.setAttribute('data-to', pullTo); }
    // 결과
    var h;
    if (!st.due) h = '<p class="db-r1">마감일을 정하면 언제 시작해야 하는지 나와요.</p>';
    else if (!st.steps.length) h = '<p class="db-r1">단계를 하나 이상 넣어 주세요.</p><ul class="db-r2"><li>마감 ' + dk(st.due) + (st.time ? ' ' + tmKo(st.time) : '') + '</li></ul>';
    else {
      h = '<p class="db-r1">늦어도 <b>' + dl(P.start) + '</b>에 시작해야 해요</p>' +
        '<p class="db-st">' + NDT.esc(S.t) + '</p>' +
        '<ul class="db-r2"><li>마감 <b>' + dk(st.due) + (st.time ? ' ' + tmKo(st.time) : '') + '</b></li>' +
          '<li>전체 <b>' + P.tot + '일</b> 중 기다리는 시간 <b>' + P.wait + '일</b></li>' +
          '<li>마감 앞 여유 <b>' + st.buf + '일</b></li>' +
          '<li>시작~마감 달력으로 ' + P.cal + '일' + (P.cal !== P.nwork ? ' (일하는 날 ' + P.nwork + '일)' : '') + '</li></ul>';
      var miss = missOf(P), tips = (st.due < today() ? '<p class="db-tip bad">마감일(' + dk(st.due) + ')이 이미 지났어요. 마감을 다시 잡으세요.</p>'
          : P.wait ? '<p class="db-tip">검토·결재처럼 남이 쥐는 시간은 그 사람 일정에 미리 넣어 두세요.</p>' : '') +
        (miss.length ? '<p class="db-tip warn">' + miss.join('·') + '년 공휴일 표가 없어요 — 쉬는 날을 직접 더하세요.</p>' : '');
      if (tips) h += '<div class="db-tips">' + tips + '</div>';
    }
    el.res.className = 'db-res' + (S ? ' ' + S.cls : '');
    if (el.res.__h !== h){ el.res.innerHTML = h; el.res.__h = h; }
    // 단계마다 날짜
    Array.prototype.forEach.call(el.list.children, function(li, k){
      var r = P && P.rows[k], dt = li.querySelector('.db-dt'), x = st.steps[k]; if (!dt || !x) return;
      var t = !r ? '' : r.zero ? dk(r.a) + ' · 날 안 잡음' : span(r.a, r.b);
      dt.innerHTML = NDT.esc(t) + (r && !r.zero ? skipped(P, r.a, r.b, x.d) : '');
      dt.classList.toggle('late', !!(r && r.a < today() && st.steps.length));
      li.classList.toggle('w', !!x.w);
      var nm = sname(x, k);   // 이름을 고치면 화면 읽기용 이름표도 따라감
      [['.db-d', ' 걸리는 날 수'], ['.db-who', ' 담당'], ['.db-w', ' 남이 쥐는 시간(검토·결재·회신 기다림)'], ['.db-up', ' 위로'], ['.db-dn', ' 아래로'], ['.db-del', ' 지우기']].forEach(function(a){ var f = li.querySelector(a[0]); if (f && f.dataset.ndtArm !== '1') f.setAttribute('aria-label', nm + a[1]); });
    });
    gantt(P);
    el.pre.textContent = shareText();
    el.pre2.textContent = trackerText() || '(단계를 넣으면 표가 만들어져요)';
    el.tcopy.disabled = !(P && st.steps.length);
    el.sheet.innerHTML = sheet(P);
  }

  // 단계 안에 빠진 날(주말·쉬는 날)이 있으면 「주말 빼고 2일」
  function skipped(P, a, b, d){
    var we = false, off = false, hol = false;
    for (var k = a, i = 0; k <= b && i < 2000; k = NDT.addDays(k, 1), i++){ if (P.OFF[k]) off = true; else if (st.skip && isWe(k)) we = true; else if (st.hol && HOL[k]) hol = true; }
    return we || off || hol ? '<small>' + [we ? '주말' : '', hol ? '공휴일' : '', off ? '쉬는 날' : ''].filter(Boolean).join('·') + ' 빼고 ' + d + '일</small>' : '';
  }
  // 날짜 막대(넓은 카드) + 세로 목록(폰)
  function ganttHtml(P){
    if (!P || !P.start) return '';
    var t = today(), rs = P.start, re = st.due;
    if (t < P.start && NDT.diffDays(t, P.start) <= 21) rs = t;
    if (t > re && NDT.diffDays(re, t) <= 21) re = t;
    var n = NDT.diffDays(rs, re) + 1, cut = false;
    if (n > MAXCOL){ n = MAXCOL; re = NDT.addDays(rs, MAXCOL - 1); cut = true; }
    var cols = [];
    for (var i = 0; i < n; i++){ var k = NDT.addDays(rs, i); cols.push({ k: k, gray: !P.work(k), off: P.OFF[k], hol: st.hol && HOL[k] ? HOL[k] : '', we: isWe(k), today: k === t, dl: k === st.due }); }
    function bg(){ return cols.map(function(c, i){ return '<span class="db-gc' + (c.gray ? ' gray' : '') + (c.off ? ' off' : '') + (c.today ? ' today' : '') + (c.dl ? ' dl' : '') + '" style="grid-column:' + (i + 2) + '"></span>'; }).join(''); }
    function segs(dayList, cls){
      var on = {}; dayList.forEach(function(k){ on[k] = 1; });
      return cols.map(function(c, i){
        if (!on[c.k]) return '';
        var prev = i > 0 && on[cols[i - 1].k], next = i < n - 1 && on[cols[i + 1].k];
        return '<i class="db-sg ' + cls + (prev ? '' : ' s') + (next ? '' : ' e') + '" style="grid-column:' + (i + 2) + '"></i>';
      }).join('');
    }
    var head = '<div class="db-gr db-gh"><span class="db-gl"></span>' + cols.map(function(c, i){
      var p = c.k.split('-'), lab = (i === 0 || p[2] === '01') ? (+p[1]) + '/' + (+p[2]) : String(+p[2]);
      return '<span class="db-gd' + (c.gray ? ' gray' : '') + (c.we ? ' we' : '') + (c.hol ? ' hol' : '') + (c.today ? ' today' : '') + (c.dl ? ' dl' : '') + '" style="grid-column:' + (i + 2) + '"' +
        (c.off ? ' title="쉬는 날' + (c.off.n ? ': ' + NDT.esc(c.off.n) : '') + '"' : c.hol ? ' title="공휴일: ' + c.hol + '"' : '') + '>' +
        '<b>' + lab + '</b><i>' + WK[wd(c.k)] + '</i>' + (c.today ? '<em>오늘</em>' : c.dl ? '<em>마감</em>' : c.off ? '<em>쉼</em>' : '') + '</span>';
    }).join('') + '</div>';
    var body = st.steps.map(function(x, k){
      var r = P.rows[k];
      return '<div class="db-gr"><span class="db-gl"><b>' + NDT.esc(sname(x, k)) + '</b><small>' + (x.who.trim() ? NDT.esc(x.who.trim()) + ' · ' : '') + x.d + '일</small></span>' + bg() +
        (r.zero ? segs([r.a], 'zero') : segs(r.days, x.w ? 'wait' : 'own')) + '</div>';
    }).join('');
    if (P.buf.length) body += '<div class="db-gr"><span class="db-gl"><b>여유</b><small>' + st.buf + '일</small></span>' + bg() + segs(P.buf, 'buf') + '</div>';
    // 쉬는 날·공휴일 이름 — 회색 세로 칸 가운데에 세로 글자(달력처럼)
    var names = cols.map(function(c, i){
      if (!c.off && !c.hol) return '';
      var nm = c.off ? (c.off.n || '쉬는 날') : holShort(c.hol);
      return '<span class="db-ghn' + (c.off ? ' off' : ' hol') + '" style="grid-column:' + (i + 2) + '"><b>' + NDT.esc(nm) + '</b></span>';
    }).join('');
    return '<div class="db-g" style="--n:' + n + '">' + head + '<div class="db-gb">' + body + (names ? '<div class="db-gho" aria-hidden="true">' + names + '</div>' : '') + '</div></div>' + (cut ? '<p class="db-gcut">기간이 길어 앞 ' + MAXCOL + '일만 보여요.</p>' : '');
  }
  function gantt(P){
    var h = ganttHtml(P);
    if (el.gw.__h !== h){ el.gw.innerHTML = h || '<p class="db-gempty">마감일과 단계를 넣으면 날짜 막대가 나와요.</p>'; el.gw.__h = h; }
    // 세로 목록
    var items = [];
    if (P && P.start){
      var t = today();
      st.steps.forEach(function(x, k){ var r = P.rows[k]; items.push({ k: r.a, o: 1, cls: r.zero ? 'zero' : x.w ? 'wait' : 'own', d: span(r.a, r.b), b: sname(x, k), s: (x.who.trim() ? x.who.trim() + ' · ' : '') + x.d + '일' + (x.w ? ' · 기다림' : '') }); });
      st.off.forEach(function(o){ if (o.d >= P.start && o.d <= st.due) items.push({ k: o.d, o: 0, cls: 'off', d: dk(o.d), b: '쉬는 날', s: o.n }); });
      holsIn(P).forEach(function(k){ items.push({ k: k, o: 0, cls: 'off hol', d: dk(k), b: '공휴일', s: HOL[k] }); });
      if (P.buf.length) items.push({ k: P.buf[0], o: 2, cls: 'buf', d: span(P.buf[0], P.buf[P.buf.length - 1]), b: '여유 ' + st.buf + '일', s: '' });
      items.push({ k: st.due, o: 3, cls: 'dl', d: dk(st.due) + (st.time ? ' ' + tmKo(st.time) : ''), b: '마감', s: '' });
      items.push({ k: t, o: -1, cls: 'today', d: dk(t), b: '오늘', s: t < P.start ? '시작까지 ' + NDT.diffDays(t, P.start) + '일' : t > st.due ? '마감이 지났어요' : '' });
      items.sort(function(a, b){ return a.k < b.k ? -1 : a.k > b.k ? 1 : a.o - b.o; });
    }
    var vh = items.map(function(it){ return '<li class="' + it.cls + '"><span class="db-vd">' + NDT.esc(it.d) + '</span><b>' + NDT.esc(it.b) + '</b>' + (it.s ? '<small>' + NDT.esc(it.s) + '</small>' : '') + '</li>'; }).join('');
    if (el.vl.__h !== vh){ el.vl.innerHTML = vh; el.vl.__h = vh; }
    el.vl.hidden = !items.length;
  }

  // 인쇄 한 장
  function sheet(P){
    var warn = hasEx() ? '<p class="db-s-warn">⚠ 「(예시)」가 남아 있어요.</p>' : '';
    var info = [['일', st.name], ['마감', st.due ? dk(st.due) + (st.time ? ' ' + tmKo(st.time) : '') : '']];
    if (P && P.start){ info.push(['늦어도 시작', dl(P.start)]); info.push(['기다리는 시간', '전체 ' + P.tot + '일 중 ' + P.wait + '일 · 마감 앞 여유 ' + st.buf + '일']); info.push(['날짜 세는 법', offNote(P)]); }
    var rows = P && P.start ? st.steps.map(function(x, k){ var r = P.rows[k]; return '<tr><td class="c">' + (k + 1) + '</td><td>' + NDT.esc(sname(x, k)) + '</td><td class="c">' + NDT.esc(x.who) + '</td><td class="c">' + x.d + '일</td><td class="c">' + dk(r.a) + '</td><td class="c">' + dk(r.b) + '</td><td class="c">' + (x.w ? '기다림' : '') + '</td></tr>'; }).join('') : '';
    return warn + '<table class="db-s-info"><tbody>' + info.map(function(r){ return '<tr><th>' + r[0] + '</th><td>' + NDT.esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      (rows ? '<table class="db-s-tb"><thead><tr><th>번호</th><th>단계</th><th>담당</th><th>날 수</th><th>시작</th><th>끝</th><th>남이 쥐는 시간</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '<div class="db-s-g">' + ganttHtml(P) + '</div>';
  }

  function all(){
    el.name.value = st.name; el.due.value = st.due; el.time.value = st.time; el.skip.checked = !!st.skip; el.hol.checked = !!st.hol; el.buf.value = st.buf;
    renderList(); renderOff(); side();
  }
  function changed(){ save(); side(); }
  function focusAt(k, c){ var li = el.list.children[k], i = li && li.querySelector(c); if (i) i.focus(); }

  // 알림 한 줄 + 「되돌리기」(지우기 직후 12초)
  var undoSnap = null, msgTimer = 0;
  function say(t, snap, warn){
    el.msgt.textContent = t; el.msgt.classList.toggle('warn', !!warn && warn !== 'note'); el.msgt.classList.toggle('note', warn === 'note'); undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer); msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  el.undo.addEventListener('click', function(){
    if (!undoSnap) return;
    st.steps = undoSnap.steps.map(mkS); st.off = fixOff(undoSnap.off); undoSnap = null; save(); renderList(); renderOff(); side(); say('되돌렸어요.');
  });
  function snap(){ return { steps: st.steps.map(function(x){ return { id: x.id, n: x.n, d: x.d, who: x.who, w: x.w }; }), off: st.off.map(function(o){ return { d: o.d, n: o.n, ex: o.ex }; }) }; }

  // ── 머리 칸 ──
  el.name.addEventListener('input', function(){ st.name = one(el.name.value, 60); changed(); });
  function onDue(){ var v = okDate(el.due.value); if (v || el.due.value === ''){ st.due = v; changed(); } }
  el.due.addEventListener('input', onDue); el.due.addEventListener('change', onDue);
  function onTime(){ st.time = okTime(el.time.value); changed(); }
  el.time.addEventListener('input', onTime); el.time.addEventListener('change', onTime);
  el.pull.addEventListener('click', function(){
    var to = okDate(el.pull.getAttribute('data-to')); if (!to) return;
    st.due = to; el.due.value = to; changed(); say('마감을 ' + dayTo(to) + ' 당겼어요.'); el.due.focus();
  });
  el.skip.addEventListener('change', function(){ st.skip = el.skip.checked ? 1 : 0; changed(); NDT.say(st.skip ? '주말을 건너뛰고 세요' : '주말도 일하는 날로 세요'); });
  el.hol.addEventListener('change', function(){ st.hol = el.hol.checked ? 1 : 0; changed(); NDT.say(st.hol ? '2026·2027년 공휴일을 건너뛰고 세요' : '공휴일도 일하는 날로 세요'); });
  el.buf.addEventListener('input', function(){ var v = Number(el.buf.value); if (el.buf.value !== '' && isFinite(v) && v >= 0){ st.buf = Math.min(MAXB, Math.ceil(v)); changed(); } });
  el.buf.addEventListener('change', function(){ var v = Number(el.buf.value); if (el.buf.value !== '' && (!isFinite(v) || v < 0)) say('여유는 0일 이상으로 적어 주세요.', null, true); el.buf.value = st.buf; });

  // ── 쉬는 날 ──
  function addOff(){
    var d = okDate(el.od.value);
    if (!d){ say('쉬는 날 날짜를 골라 주세요.', null, true); el.od.focus(); return; }
    if (st.off.some(function(o){ return o.d === d; })){ say(NDT.josa(dk(d), '은/는') + ' 이미 쉬는 날이에요.', null, true); return; }
    if (st.off.length >= MAXO){ say('쉬는 날은 ' + MAXO + '개까지 넣을 수 있어요.', null, true); return; }
    st.off = fixOff(st.off.concat([{ d: d, n: one(el.on.value, 20).trim() }]));
    el.od.value = ''; el.on.value = ''; save(); renderOff(); side();
    say(NDT.josa(dk(d), '을/를') + ' 쉬는 날로 뺐어요.' + (st.skip && isWe(d) ? ' (주말이라 원래 빠져 있어요)' : st.hol && HOL[d] ? ' (' + HOL[d] + ' — 공휴일이라 원래 빠져 있어요)' : ''));
  }
  el.oadd.addEventListener('click', addOff);
  el.on.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); addOff(); } });
  el.od.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); el.on.focus(); } });
  el.ol.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.db-odel') : null; if (!b) return;
    var d = b.getAttribute('data-d'), s0 = snap();
    st.off = st.off.filter(function(o){ return o.d !== d; }); save(); renderOff(); side();
    say(dk(d) + ' 쉬는 날을 뺐어요.', s0);
    if (e.detail === 0){ var nb = el.ol.querySelector('.db-odel'); (nb || el.od).focus(); }
  });

  // ── 단계 칸 ──
  root.addEventListener('input', function(e){
    var t = e.target, li = t.closest ? t.closest('.db-s') : null; if (!li) return;
    var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    var x = st.steps[k];
    if (t.classList.contains('db-n')) x.n = one(t.value, 40);
    else if (t.classList.contains('db-who')) x.who = one(t.value, 20);
    else if (t.classList.contains('db-d')){ var v = Number(t.value); if (t.value === '' || !isFinite(v) || v < 0) return; x.d = Math.min(MAXD, Math.ceil(v)); }
    else return;
    changed();
  });
  root.addEventListener('change', function(e){
    var t = e.target, li = t.closest ? t.closest('.db-s') : null; if (!li) return;
    var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    var x = st.steps[k];
    if (t.classList.contains('db-w')){ x.w = t.checked ? 1 : 0; changed(); NDT.say(sname(x, k) + (x.w ? ': 남이 쥐는 시간으로 표시했어요' : ': 내가 하는 시간으로 바꿨어요')); }
    else if (t.classList.contains('db-d')){
      var raw = String(t.value).trim(), v = Number(raw);
      if (raw === '' || !isFinite(v) || v < 0) say('걸리는 날은 0일 이상으로 적어 주세요. (' + x.d + '일 그대로 둘게요)', null, true);
      else if (v > MAXD) say('한 단계는 ' + MAXD + '일까지 적을 수 있어요.', null, true);
      else if (v % 1) say('날 수는 하루 단위로 세요 — ' + v + '일은 ' + x.d + '일로 잡았어요.');
      else if (v === 0) say(NDT.josa('「' + sname(x, k) + '」', '은/는') + ' 0일 — 따로 날을 잡지 않고 앞 단계 끝나는 날에 함께 해요.');
      t.value = x.d; side();
    }
    else if (t.classList.contains('db-who')) renderListKeep(t);
  });
  // 담당 목록(고르기)만 새로 — 쓰던 칸은 그대로
  function renderListKeep(){ var names = {}, dlh = ''; st.steps.forEach(function(x){ var w = x.who.trim(); if (w && !names[w]){ names[w] = 1; dlh += '<option value="' + NDT.esc(w) + '"></option>'; } }); var dlEl = root.querySelector('#' + LID); if (dlEl) dlEl.innerHTML = dlh; }
  function addAt(at, focus){
    if (st.steps.length >= MAXS){ say('단계는 ' + MAXS + '개까지 넣을 수 있어요.', null, true); return; }
    st.steps.splice(at, 0, mkS({ n: '', d: 1 })); save(); renderList(); side(); if (focus) focusAt(at, '.db-n');
  }
  el.add.addEventListener('click', function(){ addAt(st.steps.length, true); });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('.db-s'); if (!li) return;
    var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    if (b.classList.contains('db-up') || b.classList.contains('db-dn')){
      var up = b.classList.contains('db-up'), j = up ? k - 1 : k + 1; if (j < 0 || j >= st.steps.length) return;
      var x = st.steps.splice(k, 1)[0]; st.steps.splice(j, 0, x); save(); renderList(); side();
      var nb = el.list.children[j].querySelector(up ? '.db-up' : '.db-dn');
      (nb && !nb.disabled ? nb : el.list.children[j].querySelector('.db-n')).focus();
      NDT.say('「' + sname(x, j) + '」 ' + (j + 1) + '번째로 옮겼어요');
    } else if (b.classList.contains('db-del')){
      var s0 = snap(), name = sname(st.steps[k], k);
      st.steps.splice(k, 1); save(); renderList(); side();
      if (e.detail === 0){ var dels = el.list.querySelectorAll('.db-del'); (dels[Math.min(k, dels.length - 1)] || el.add).focus(); }
      say('「' + name + '」 단계를 지웠어요.', s0);
    }
  });
  // Enter: 이름 → 날 수 → 담당 → 다음 단계 이름(마지막이면 새 단계)
  root.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, li = t.closest ? t.closest('.db-s') : null; if (!li || t.tagName !== 'INPUT' || t.type === 'checkbox') return;
    e.preventDefault();
    if (t.classList.contains('db-n')){ li.querySelector('.db-d').focus(); return; }
    if (t.classList.contains('db-d')){ t.blur(); li.querySelector('.db-who').focus(); return; }
    var k = idxOf(li.getAttribute('data-id'));
    if (k === st.steps.length - 1){ if (st.steps[k].n.trim()) addAt(k + 1, true); } else focusAt(k + 1, '.db-n');
  });

  // ── 복사 · 인쇄 · 새 일정표 · 예시로 되돌리기 ──
  // 예시가 남은 채 복사해도 막지 않음 — 빨간 경고 대신 부드러운 안내 한 줄
  function exWarn(){ if (hasEx()) say('복사했어요. 다만 「(예시)」가 남아 있어요 — 내 일로 고친 뒤 보내세요.', null, 'note'); else if (el.msgt.classList.contains('note')) say(''); }
  el.copy.addEventListener('click', function(){
    side(); el.copy.textContent = '메신저 공유 글 복사'; el.copy.classList.remove('ndt-ok');
    NDT.copy(shareText(), { btn: el.copy, okText: '복사됨 · 메신저에 붙여 넣으세요', fallbackParent: el.fbp }); exWarn();
  });
  el.tcopy.addEventListener('click', function(){
    side(); var t = trackerText(); if (!t) return;
    el.tcopy.textContent = '할 일 추적판에 붙일 표 복사'; el.tcopy.classList.remove('ndt-ok');
    NDT.copy(t, { btn: el.tcopy, okText: '복사됨 · 추적판 「붙여 넣어 한꺼번에 넣기」에', fallbackParent: el.fbp }); exWarn();
  });
  $('.db-print').addEventListener('click', function(){ side(); NDT.print(root, '마감 역산 일정표' + (st.name.trim() ? ' — ' + st.name.trim() : '') + (st.due ? ' (마감 ' + st.due + ')' : '')); });
  $('.db-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st = blank(); save(); all(); say('새 일정표를 시작해요. 일 이름과 마감일부터 적어 주세요.'); el.name.focus(); }); });
  $('.db-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); saveOk = true; el.foot.textContent = FOOT; el.foot.classList.remove('bad'); all(); say('예시로 되돌렸어요.'); }); });

  // 다른 탭에서 고치면 이 탭도 따라감(여기서는 저장하지 않음) · 날짜가 바뀌면(자정) 상태 다시
  var KEEP = ['db-name', 'db-due', 'db-time', 'db-buf', 'db-n', 'db-d', 'db-who'];
  store.onChange(function(){
    var a = document.activeElement, keep = null;
    if (a && root.contains(a) && a.classList){ var li = a.closest('.db-s'); keep = { cls: KEEP.filter(function(c){ return a.classList.contains(c); })[0], k: li ? Array.prototype.indexOf.call(el.list.children, li) : -1 }; }
    st = load(); all(); undoSnap = null; el.undo.hidden = true;
    if (keep && keep.cls){ var host = keep.k >= 0 ? el.list.children[keep.k] : root, f = host && host.querySelector('.' + keep.cls); if (f) try { f.focus({ preventScroll: true }); } catch(x){} }
    say('다른 창에서 고친 내용으로 맞췄어요.');
  });
  NDT.onNewDay(function(){ side(); });

  all();
});
