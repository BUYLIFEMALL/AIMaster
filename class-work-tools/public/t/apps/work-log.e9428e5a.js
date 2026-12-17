/* 업무 시간 기록기 — 실제로 쓰는 최소 기능판
   업무 버튼을 누르면 그 일로 실제 시간이 쌓임 · 다른 버튼 = 바로 바뀜 · 「멈춤」 = 쉬는 시간은 빼기 · 창을 닫아도 기록 중인 업무는 이어짐
   오늘 업무별 합계 · 이번 주 요일별 표(지난주 보기) · 표 복사(엑셀에 붙여넣기) · 엑셀(CSV) 내보내기 · 오늘 기록 지우기 · 업무 이름 고치기·더하기·지우기
   처음엔 예시 기록(지난주·이번 주)이 들어 있고, 업무 버튼을 처음 누르면 예시는 지워지고 내 기록이 시작됨 · 「예시로 되돌리기」 */
NDT.register('work-log', function(root, NDT){
  var store = NDT.store('work-log');
  var MAXREC = 6000, MAXTASK = 12, NCOL = 12, LONG = 10 * 3600000;
  var DEF = [{ id: 'mail', n: '메일', c: 0 }, { id: 'meet', n: '회의', c: 1 }, { id: 'report', n: '보고서', c: 2 }, { id: 'etc', n: '기타', c: 3 }];
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  // 예시 하루(자정부터 분) — 월~금 조금씩 다르게, 점심(12~13시)은 비움
  var PAT = [
    [['mail', 540, 570], ['meet', 570, 660], ['report', 660, 720], ['mail', 780, 820], ['report', 820, 930], ['etc', 930, 960], ['meet', 960, 1020], ['mail', 1020, 1060]],
    [['mail', 540, 590], ['report', 590, 720], ['mail', 780, 810], ['meet', 810, 870], ['report', 870, 1020], ['etc', 1020, 1060]],
    [['mail', 540, 580], ['meet', 580, 640], ['report', 640, 720], ['etc', 780, 840], ['meet', 840, 930], ['report', 930, 1050], ['mail', 1050, 1080]],
    [['mail', 540, 570], ['report', 570, 720], ['meet', 780, 900], ['mail', 900, 940], ['report', 940, 1070]],
    [['mail', 540, 600], ['meet', 600, 660], ['report', 660, 720], ['etc', 780, 810], ['report', 810, 960], ['meet', 960, 1020], ['mail', 1020, 1050]]
  ];

  // ── 날짜·글자 ──
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function dayStart(t){ var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function addDays(t, n){ var d = new Date(dayStart(t)); d.setDate(d.getDate() + n); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function weekStart(t){ var d = new Date(dayStart(t)); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }
  function at(day, m){ var d = new Date(day); d.setHours(0, m, 0, 0); return d.getTime(); }
  function secs(ms){ return Math.max(0, Math.floor(ms / 1000)); }                          // 기록은 ms 그대로 두고 화면·내보내기는 초 단위(10/3 대표 «5초면 5초가 기록되게»)
  function hms(ms){ var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); }
  function hm(s){ return Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); }   // 초 → 「1:05:03」
  function ko(s){ var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); s %= 60; var a = []; if (h) a.push(h + '시간'); if (m) a.push(m + '분'); if (s || !a.length) a.push(s + '초'); return a.join(' '); }   // 초 → 「1시간 5분 3초」·「5초」
  function clock(t){ var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function clockS(t){ var d = new Date(t); return clock(t) + ':' + pad(d.getSeconds()); }   // 기록 목록·CSV용 「17:47:05」
  function md(t){ var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function ymd(t){ var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayName(t){ var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function cleanName(v){ return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 20); }
  function dtl(t){ return ymd(t) + 'T' + clock(t); }                                      // 「날짜와 시각」 칸 값(2026-10-02T18:00)
  function fromDtl(v){ var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(v || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : 0; }
  // 엑셀에 붙여 넣을 칸: = + - @ 로 시작하면 수식으로 읽히지 않게 ' 를 붙이고, 따옴표가 있으면 감싸서 그대로 보이게
  //   「1:1」「10-3」「3/4」「007」처럼 숫자·날짜·시각으로 읽힐 이름도 ' 를 붙여 쓴 그대로 남김(엑셀이 1:01·10월 3일·7로 바꾸지 않게)
  function tsvCell(v){ v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v) || (/\d/.test(v) && /^[\d\s.,:\/\-]+$/.test(v))) v = "'" + v; return /["\t\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  // ── 저장·불러오기 ──
  function sampleRecs(tasks){
    var now = NDT.now(), today = dayStart(now), out = [];
    var ok = {}; tasks.forEach(function(x){ if (!x.off) ok[x.id] = 1; });
    for (var day = addDays(weekStart(now), -7); day <= today; day = addDays(day, 1)){
      var wd = (new Date(day).getDay() + 6) % 7; if (wd > 4) continue;
      PAT[wd].forEach(function(p){ var s = at(day, p[1]), e = at(day, p[2]); if (ok[p[0]] && e <= now) out.push({ t: p[0], s: s, e: e }); });
    }
    return out;
  }
  function fresh(){ var tasks = DEF.map(function(x){ return { id: x.id, n: x.n, c: x.c, off: false }; }); return { tasks: tasks, recs: sampleRecs(tasks), sample: true }; }
  function load(){
    var d = store.get(null), tasks = [], recs = [], seen = {};
    if (!d || !Array.isArray(d.tasks)) return fresh();
    d.tasks.slice(0, 60).forEach(function(x){
      if (!x || typeof x.id !== 'string' || !/^[\w-]{1,40}$/.test(x.id) || seen[x.id]) return; seen[x.id] = 1;
      tasks.push({ id: x.id, n: cleanName(x.n) || '업무', c: Math.abs(Math.round(Number(x.c) || 0)) % NCOL, off: !!x.off });
    });
    if (!tasks.some(function(x){ return !x.off; })) return fresh();
    if (d.sample) return { tasks: tasks, recs: sampleRecs(tasks), sample: true };
    (Array.isArray(d.recs) ? d.recs : []).forEach(function(r){
      if (!r || !seen[r.t]) return; var s = Number(r.s), e = Number(r.e) || 0;
      if (!(s > 0) || (e && e < s)) return; recs.push({ t: r.t, s: s, e: e });
    });
    recs.sort(function(a, b){ return a.s - b.s; });
    recs.forEach(function(r, i){ if (!r.e && i < recs.length - 1) r.e = Math.max(r.s, recs[i + 1].s); });  // 기록 중은 맨 마지막 하나만
    return { tasks: tasks, recs: recs.slice(-MAXREC), sample: false };
  }
  var trimNoted = false;   // 6,000건을 넘어 오래된 기록을 지울 때 한 번만 알림(소리 없이 사라지지 않게)
  function save(){
    if (!S.sample){
      if (S.recs.length > MAXREC){
        S.recs = S.recs.slice(S.recs.length - MAXREC);
        if (!trimNoted){ trimNoted = true; note = '기록이 ' + NDT.won(MAXREC) + '건을 넘어 가장 오래된 기록부터 지웠어요. 오래 남길 기록은 엑셀(CSV)로 내보내 두세요.'; noteUntil = NDT.now() + 10000; }
      }
      S.tasks = S.tasks.filter(function(x){ return !x.off || S.recs.some(function(r){ return r.t === x.id; }); });
    }
    var ok = store.set({ v: 1, tasks: S.tasks, recs: S.sample ? [] : S.recs, sample: S.sample });
    if (!ok) say('저장하지 못했어요(저장 공간 부족·사생활 보호 창). 엑셀로 내보내 두세요.');
  }

  var S = load(), weekOff = 0, note = '', noteUntil = 0, adding = false, lastRecs = '', lastWeek = '', fixFor = 0;
  function act(){ return S.tasks.filter(function(x){ return !x.off; }); }
  function taskOf(id){ for (var i = 0; i < S.tasks.length; i++) if (S.tasks[i].id === id) return S.tasks[i]; return { id: id, n: '(지운 업무)', c: 8, off: true }; }
  function cur(){ var r = S.recs[S.recs.length - 1]; return r && !r.e ? r : null; }
  function say(t){ note = t; noteUntil = NDT.now() + 6000; paint(); }

  // ── 화면 ──
  root.innerHTML =
    '<div class="wl-now">' +
      '<div class="wl-nowl"><p class="wl-cur"><i class="wl-sw"></i><b class="wl-curn">쉬는 중</b> <span class="wl-since"></span></p>' +
      '<div class="wl-time" role="timer" aria-live="off">0:00:00</div></div>' +
      '<button type="button" class="ndt-btn wl-stop">멈춤</button>' +
    '</div>' +
    '<p class="wl-state" aria-live="polite"></p>' +
    '<div class="wl-fix" hidden><label class="wl-fixl"><span class="ndt-k">실제로 일을 끝낸 때</span><input type="datetime-local" class="ndt-in wl-fixin" aria-label="실제로 일을 끝낸 날짜와 시각"></label>' +
      '<button type="button" class="ndt-btn pri wl-fixok">그때 멈춘 걸로 고치기</button></div>' +
    '<p class="wl-sample">지금 보이는 기록은 <b>예시</b>예요. 업무 버튼을 누르면 예시는 지워지고 내 기록이 시작돼요.</p>' +
    '<div class="wl-tasks" role="group" aria-label="업무 버튼 — 누르면 그 일로 시간이 쌓여요"></div>' +
    '<div class="wl-addrow ndt-row" hidden><input class="ndt-in wl-addin" maxlength="20" placeholder="새 업무 이름 (예: 거래처 전화)" aria-label="새 업무 이름">' +
      '<button type="button" class="ndt-btn sm pri wl-addok">추가</button><button type="button" class="ndt-btn sm ghost wl-addno">취소</button></div>' +
    '<section class="wl-sec wl-today" aria-label="오늘">' +
      '<div class="wl-h"><b>오늘</b><span class="wl-tdate"></span><span class="wl-ttot"></span></div>' +
      '<div class="wl-stack" aria-hidden="true"></div>' +
    '</section>' +
    '<section class="wl-sec wl-week" aria-label="이번 주 표">' +
      '<div class="wl-h"><b class="wl-wname">이번 주</b><span class="wl-wrange"></span>' +
        '<span class="wl-wnav"><button type="button" class="ndt-btn sm wl-prev" aria-label="지난주 보기">◀</button><button type="button" class="ndt-btn sm wl-next" aria-label="다음 주 보기">▶</button></span></div>' +
      '<div class="wl-wkwrap"></div>' +
      '<p class="ndt-muted wl-wnote">시:분:초 · 「멈춤」으로 쉰 시간은 빠져요</p>' +
      '<div class="ndt-row wl-out"><button type="button" class="ndt-btn sm wl-copy">이번 주 표 복사</button><button type="button" class="ndt-btn sm wl-csv">엑셀(CSV)로 내보내기</button></div>' +
    '</section>' +
    '<details class="wl-sec wl-recs"><summary>오늘 기록 보기·지우기 <span class="wl-rn"></span></summary><ol class="wl-rlist"></ol></details>' +
    '<details class="wl-sec wl-edit"><summary>업무 버튼 고치기</summary>' +
      '<ol class="wl-elist"></ol>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm ghost wl-sample-btn">예시로 되돌리기</button></div>' +
    '</details>' +
    '<p class="ndt-muted wl-foot">기록은 이 브라우저에만 자동 저장돼요. 창을 닫아도 기록 중인 업무는 계속 흘러가요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sw: $('.wl-cur .wl-sw'), curn: $('.wl-curn'), since: $('.wl-since'), time: $('.wl-time'), stop: $('.wl-stop'), state: $('.wl-state'), sample: $('.wl-sample'),
    tasks: $('.wl-tasks'), addrow: $('.wl-addrow'), addin: $('.wl-addin'), tdate: $('.wl-tdate'), ttot: $('.wl-ttot'), stack: $('.wl-stack'),
    wname: $('.wl-wname'), wrange: $('.wl-wrange'), prev: $('.wl-prev'), next: $('.wl-next'), wk: $('.wl-wkwrap'), week: $('.wl-week'),
    recs: $('.wl-recs'), rn: $('.wl-rn'), rlist: $('.wl-rlist'), elist: $('.wl-elist'), copy: $('.wl-copy'), fix: $('.wl-fix'), fixin: $('.wl-fixin') };

  // 기간 안 업무별·날짜별 시간(ms) — 자정을 넘는 기록은 날마다 나눔
  function agg(from, nDays, now){
    var edges = [], m = {};
    for (var i = 0; i <= nDays; i++) edges.push(addDays(from, i));
    S.recs.forEach(function(r){
      var s = r.s, e = r.e || now; if (e <= edges[0] || s >= edges[nDays]) return;
      for (var k = 0; k < nDays; k++){
        var a = Math.max(s, edges[k]), b = Math.min(e, edges[k + 1]);
        if (b > a){ if (!m[r.t]){ m[r.t] = []; for (var z = 0; z < nDays; z++) m[r.t].push(0); } m[r.t][k] += b - a; }
      }
    });
    return { m: m, edges: edges };
  }
  function shownTasks(m){   // 버튼 순서대로 + 지운 업무 중 기록 있는 것
    return S.tasks.filter(function(x){ return m[x.id] && m[x.id].some(function(v){ return v >= 1000; }); });
  }

  function renderTasks(){
    var h = act().map(function(x, i){
      return '<button type="button" class="wl-task wl-c' + x.c + '" data-id="' + NDT.esc(x.id) + '" aria-pressed="false">' +
        '<span class="wl-tn"><i class="wl-sw"></i><span>' + NDT.esc(x.n) + '</span></span><span class="wl-tt">0초</span></button>';
    }).join('');
    if (act().length < MAXTASK) h += '<button type="button" class="wl-task wl-plus"' + (adding ? ' hidden' : '') + '>+ 업무 추가</button>';
    el.tasks.innerHTML = h;
  }
  function renderEdit(){
    var a = act();
    el.elist.innerHTML = a.map(function(x, i){
      return '<li data-id="' + NDT.esc(x.id) + '"><i class="wl-sw wl-c' + x.c + '"></i>' +
        '<input class="ndt-in wl-ein" value="' + NDT.esc(x.n) + '" maxlength="20" aria-label="업무 ' + (i + 1) + ' 이름">' +
        '<button type="button" class="ndt-btn sm wl-edel" aria-label="' + NDT.esc(x.n) + ' 지우기"' + (a.length <= 1 ? ' disabled' : '') + '>✕</button></li>';
    }).join('');
  }

  function fixGuess(s, now){
    var d = new Date(s), six = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18, 0).getTime();
    return Math.min(six > s + 60000 ? six : s + 3600000, now);
  }

  var ZERO = '<span class="z" role="img" aria-label="0초">·</span>';   // 빈 칸: 화면 읽기 프로그램이 「가운뎃점」 대신 「0초」로 읽게(보이는 글자는 「·」 그대로)
  function weekData(now){
    var ws = addDays(weekStart(now), weekOff * 7), g = agg(ws, 7, now), today = dayStart(now);
    var cols = [];
    for (var k = 0; k < 7; k++){
      var has = Object.keys(g.m).some(function(id){ return g.m[id][k] >= 1000; });
      if (k < 5 || has || g.edges[k] === today) cols.push(k);
    }
    // 칸마다 ms 를 먼저 더한 뒤 초로(작은 조각의 초가 버려지지 않게)
    var rows = shownTasks(g.m).map(function(x){ var ms = cols.map(function(k){ return g.m[x.id][k]; }); return { x: x, ms: ms, v: ms.map(secs), sum: secs(ms.reduce(function(a, b){ return a + b; }, 0)) }; });
    var totMs = cols.map(function(k, j){ return rows.reduce(function(a, r){ return a + r.ms[j]; }, 0); }), tot = totMs.map(secs);
    return { ws: ws, edges: g.edges, cols: cols, rows: rows, tot: tot, all: secs(totMs.reduce(function(a, b){ return a + b; }, 0)), today: today };
  }

  function paint(){
    var now = NDT.now(), c = cur(), task = c ? taskOf(c.t) : null;
    if (note && now > noteUntil) note = '';
    // 지금 하는 일
    root.classList.toggle('wl-on', !!c);
    el.sw.className = 'wl-sw' + (task ? ' wl-c' + task.c : '');
    el.curn.textContent = c ? task.n + ' 기록 중' : '쉬는 중';
    el.since.textContent = c ? clock(c.s) + '부터' : '기록하지 않아요';
    el.time.textContent = c ? hms(now - c.s) : '0:00:00';
    el.stop.disabled = !c;
    var longOn = !!(c && now - c.s > LONG);
    var msg = note || (c ? (longOn ? '10시간 넘게 이어지고 있어요. 멈춤을 잊으셨다면 아래에서 실제로 일을 끝낸 때를 골라 고쳐 주세요.' : '다른 업무 버튼을 누르면 바로 그 일로 바뀌어요.') : '업무 버튼을 누르면 그 일로 시간이 쌓여요.');
    if (el.state.textContent !== msg) el.state.textContent = msg;
    // 깜빡 켜 둔 기록: 끝낸 때를 고르는 칸(처음 보일 때만 추천값을 넣고, 고르는 동안은 건드리지 않음)
    if (longOn && fixFor !== c.s){ fixFor = c.s; el.fixin.min = dtl(c.s); el.fixin.value = dtl(fixGuess(c.s, now)); }
    if (!longOn) fixFor = 0;
    if (longOn && el.fixin.max !== dtl(now)) el.fixin.max = dtl(now);
    el.fix.hidden = !longOn;
    el.sample.hidden = !S.sample;
    // 오늘
    var today = dayStart(now), tg = agg(today, 1, now).m, list = shownTasks(tg), tsum = 0;
    Array.prototype.forEach.call(el.tasks.querySelectorAll('.wl-task[data-id]'), function(b){
      var id = b.getAttribute('data-id'), on = !!(c && c.t === id), m = tg[id] ? secs(tg[id][0]) : 0;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var tt = b.querySelector('.wl-tt'), txt = '오늘 ' + ko(m);
      if (tt.textContent !== txt) tt.textContent = txt;
    });
    el.tdate.textContent = dayName(now);
    var tms = 0; list.forEach(function(x){ tms += tg[x.id][0]; }); tsum = secs(tms);
    el.ttot.textContent = '합계 ' + ko(tsum);
    var sk = list.map(function(x){ return x.id + ':' + secs(tg[x.id][0]); }).join('|');
    if (el.stack.getAttribute('data-k') !== sk){
      el.stack.setAttribute('data-k', sk);
      el.stack.innerHTML = list.length ? list.map(function(x){ return '<i class="wl-c' + x.c + '" title="' + NDT.esc(x.n) + ' ' + ko(secs(tg[x.id][0])) + '"></i>'; }).join('') : '<span>아직 오늘 기록이 없어요</span>';
      var segs = el.stack.querySelectorAll('i');
      list.forEach(function(x, i){ segs[i].style.width = (tsum ? secs(tg[x.id][0]) / tsum * 100 : 0) + '%'; });
    }
    paintWeek(now);
    if (el.recs.open) paintRecs(now);
    el.rn.textContent = '(' + countToday(now) + '건)';
  }

  function paintWeek(now){
    var w = weekData(now);
    var wn = weekOff === 0 ? '이번 주' : weekOff === -1 ? '지난주' : (-weekOff) + '주 전', cl = wn + ' 표 복사';
    el.wname.textContent = wn;
    if (el.copy.dataset.ndtCopyLabel == null && el.copy.textContent !== cl) el.copy.textContent = cl;   // 「복사됨」 안내 중엔 그대로
    el.wrange.textContent = md(w.ws) + '~' + md(addDays(w.ws, 6));
    el.next.disabled = weekOff >= 0;
    var h;
    if (!w.rows.length){
      h = '<p class="wl-empty">' + (weekOff === 0 ? '이번 주 기록이 아직 없어요. ◀를 누르면 지난주를 볼 수 있어요.' : '이 주에는 기록이 없어요.') + '</p>';
    } else {
      h = '<table class="wl-wk"><thead><tr><th scope="col">업무</th>' +
        w.cols.map(function(k){ var t = w.edges[k]; return '<th scope="col"' + (t === w.today ? ' class="td"' : '') + '>' + WD[new Date(t).getDay()] + '<small>' + md(t) + '</small></th>'; }).join('') +
        '<th scope="col" class="sum">합계</th></tr></thead><tbody>' +
        w.rows.map(function(r){
          return '<tr><th scope="row"><span class="wl-rname"><i class="wl-sw wl-c' + r.x.c + '"></i><span>' + NDT.esc(r.x.n) + '</span></span></th>' +
            r.v.map(function(v, j){ return '<td' + (w.edges[w.cols[j]] === w.today ? ' class="td"' : '') + '>' + (v ? hm(v) : ZERO) + '</td>'; }).join('') +
            '<td class="sum">' + hm(r.sum) + '</td></tr>';
        }).join('') +
        '</tbody><tfoot><tr><th scope="row">하루 합계</th>' +
        w.tot.map(function(v, j){ return '<td' + (w.edges[w.cols[j]] === w.today ? ' class="td"' : '') + '>' + (v ? hm(v) : ZERO) + '</td>'; }).join('') +
        '<td class="sum">' + hm(w.all) + '</td></tr></tfoot></table>';
    }
    if (h !== lastWeek){ lastWeek = h; el.wk.innerHTML = h; }
  }

  function todayRecs(now){
    var a = dayStart(now), b = addDays(a, 1);
    return S.recs.map(function(r, i){ return { r: r, i: i }; }).filter(function(o){ return (o.r.e || now) > a && o.r.s < b; }).reverse();
  }
  function countToday(now){ return todayRecs(now).length; }
  function paintRecs(now){
    if (el.rlist.querySelector('.ndt-arm')) return;   // ✕를 한 번 눌러 「지울까요?」인 동안은 다시 그리지 않음(기록 중 1분마다 바뀌는 글 때문에 확인이 풀리지 않게)
    var list = todayRecs(now), h;
    if (!list.length) h = '<li class="wl-empty">오늘 남긴 기록이 없어요.</li>';
    else h = list.map(function(o){
      var r = o.r, x = taskOf(r.t), e = r.e || now, from = (r.s < dayStart(now) ? md(r.s) + ' ' : '') + clockS(r.s);
      return '<li data-s="' + r.s + '"><span class="wl-rt">' + from + '–' + (r.e ? clockS(e) : '지금') + '</span>' +
        '<span class="wl-rx"><i class="wl-sw wl-c' + x.c + '"></i>' + NDT.esc(x.n) + '</span><span class="wl-rm">' + ko(secs(e - r.s)) + (r.e ? '' : ' · 기록 중') + '</span>' +
        (S.sample ? '' : '<button type="button" class="ndt-btn sm wl-rdel" aria-label="' + from + ' ' + NDT.esc(x.n) + ' 기록 지우기">✕</button>') + '</li>';
    }).join('') + (S.sample ? '<li class="wl-empty">예시 기록은 지울 수 없어요. 업무 버튼을 누르면 예시는 한꺼번에 지워져요.</li>' : '');
    if (h !== lastRecs){ lastRecs = h; el.rlist.innerHTML = h; }
  }

  // ── 동작 ──
  function start(id){
    var now = NDT.now(), c = cur();
    if (S.sample){ S.recs = []; S.sample = false; c = null; note = '예시 기록을 지우고 내 기록을 시작했어요.'; noteUntil = now + 6000; }
    if (c && c.t === id){ say('이미 「' + taskOf(id).n + '」 기록 중이에요. 쉬려면 「멈춤」을 누르세요.'); return; }
    if (c){ c.e = now; if (c.e - c.s < 1000) S.recs.pop(); }       // 1초도 안 된 기록은 버림(잘못 누름)
    S.recs.push({ t: id, s: now, e: 0 });
    save(); paint();
  }
  function stop(){
    var c = cur(); if (!c) return;
    c.e = NDT.now(); if (c.e - c.s < 1000) S.recs.pop();
    save(); say('멈췄어요. 쉬는 시간은 기록에 들어가지 않아요.');
  }
  function addTask(){
    var n = cleanName(el.addin.value);
    if (!n){ el.addin.focus(); say('업무 이름을 적어 주세요.'); return; }
    if (act().some(function(x){ return x.n === n; })){ el.addin.select(); say('「' + n + '」 버튼은 이미 있어요.'); return; }
    if (act().length >= MAXTASK){ say('업무 버튼은 ' + MAXTASK + '개까지예요.'); return; }
    var used = {}; act().forEach(function(x){ used[x.c] = 1; });
    var c = 0; while (used[c] && c < NCOL - 1) c++;
    S.tasks.push({ id: 't' + NDT.uid(), n: n, c: c, off: false });
    el.addin.value = ''; showAdd(false); save(); renderTasks(); renderEdit(); say('「' + n + '」 버튼을 만들었어요. 누르면 기록이 시작돼요.');
  }
  function showAdd(v){ adding = v; el.addrow.hidden = !v; var p = el.tasks.querySelector('.wl-plus'); if (p) p.hidden = v; if (v) el.addin.focus(); }

  el.tasks.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('wl-plus')){ showAdd(true); return; }
    var id = b.getAttribute('data-id'); if (id) start(id);
  });
  el.stop.addEventListener('click', stop);
  $('.wl-addok').addEventListener('click', addTask);
  $('.wl-addno').addEventListener('click', function(){ el.addin.value = ''; showAdd(false); var p = el.tasks.querySelector('.wl-plus'); if (p) p.focus(); });
  el.addin.addEventListener('keydown', function(e){
    if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); addTask(); }
    else if (e.key === 'Escape'){ el.addin.value = ''; showAdd(false); }
  });
  el.prev.addEventListener('click', function(){ if (weekOff > -52){ weekOff--; paint(); } });
  el.next.addEventListener('click', function(){ if (weekOff < 0){ weekOff++; paint(); } });
  $('.wl-copy').addEventListener('click', function(){
    var w = weekData(NDT.now());
    var lines = [['업무'].concat(w.cols.map(function(k){ var t = w.edges[k]; return WD[new Date(t).getDay()] + '(' + md(t) + ')'; }), ['합계']).join('\t')];
    w.rows.forEach(function(r){ lines.push([tsvCell(r.x.n)].concat(r.v.map(hm), [hm(r.sum)]).join('\t')); });
    lines.push(['하루 합계'].concat(w.tot.map(hm), [hm(w.all)]).join('\t'));
    if (!w.rows.length){ say('이 주에는 복사할 기록이 없어요.'); return; }
    NDT.copy(lines.join('\n'), { btn: this, fallbackParent: el.week, okText: '복사됨 · 엑셀에 붙여넣기' });
  });
  $('.wl-csv').addEventListener('click', function(){
    var now = NDT.now(), rows = [['날짜', '요일', '업무', '시작', '끝', '초', '시간(시:분:초)', '비고']];
    S.recs.forEach(function(r){
      var s = r.s, e = r.e || now;
      while (s < e){                                                   // 자정을 넘으면 날마다 한 줄
        var next = addDays(s, 1), b = Math.min(e, next), m = secs(b - s);
        rows.push([ymd(s), WD[new Date(s).getDay()], taskOf(r.t).n, clockS(s), b === next ? '24:00:00' : clockS(b), m, hm(m), !r.e && b === e ? '기록 중' : (S.sample ? '예시' : '')]);
        s = b;
      }
    });
    if (rows.length < 2){ say('내보낼 기록이 아직 없어요.'); return; }
    NDT.csv('업무시간기록_' + ymd(now) + '.csv', rows);
    say('엑셀(CSV) 파일을 내려받았어요 — 기록 ' + (rows.length - 1) + '줄.');
  });
  $('.wl-fixok').addEventListener('click', function(){
    var c = cur(), now = NDT.now(), t = fromDtl(el.fixin.value); if (!c) return;
    if (!t){ el.fixin.focus(); say('끝낸 날짜와 시각을 골라 주세요.'); return; }
    if (t <= c.s){ el.fixin.focus(); say('시작한 때(' + md(c.s) + ' ' + clock(c.s) + ')보다 뒤로 골라 주세요.'); return; }
    if (t > now){ el.fixin.focus(); say('지금보다 앞선 때로 골라 주세요.'); return; }
    c.e = t; save(); lastWeek = ''; lastRecs = ''; el.stack.removeAttribute('data-k');
    say('「' + taskOf(c.t).n + '」 기록을 ' + md(t) + ' ' + clock(t) + '에 멈춘 걸로 고쳤어요.');
  });
  el.recs.addEventListener('toggle', function(){ if (el.recs.open){ lastRecs = ''; paintRecs(NDT.now()); } });
  el.rlist.addEventListener('click', function(e){
    var b = e.target.closest('.wl-rdel'); if (!b) return;
    var s = Number(b.closest('li').getAttribute('data-s'));
    NDT.confirm2(b, '지울까요?', function(){
      for (var i = S.recs.length - 1; i >= 0; i--) if (S.recs[i].s === s){ S.recs.splice(i, 1); break; }
      save(); lastRecs = ''; say('기록 한 건을 지웠어요.');
    });
  });
  el.elist.addEventListener('input', function(e){
    if (!e.target.classList.contains('wl-ein')) return;
    var id = e.target.closest('li').getAttribute('data-id'), x = taskOf(id), n = cleanName(e.target.value);
    if (!n || x.off) return;
    x.n = n; save();
    Array.prototype.forEach.call(el.tasks.querySelectorAll('.wl-task[data-id]'), function(b){ if (b.getAttribute('data-id') === id) b.querySelector('.wl-tn span').textContent = n; });
    lastWeek = ''; lastRecs = ''; el.stack.removeAttribute('data-k'); paint();
  });
  el.elist.addEventListener('change', function(e){   // 비운 칸은 원래 이름으로
    if (!e.target.classList.contains('wl-ein')) return;
    var x = taskOf(e.target.closest('li').getAttribute('data-id')); if (!cleanName(e.target.value)) e.target.value = x.n;
  });
  el.elist.addEventListener('click', function(e){
    var b = e.target.closest('.wl-edel'); if (!b) return;
    var id = b.closest('li').getAttribute('data-id'), x = taskOf(id);
    if (act().length <= 1) return;
    NDT.confirm2(b, '지울까요?', function(){
      var c = cur(); if (c && c.t === id){ c.e = NDT.now(); if (c.e - c.s < 1000) S.recs.pop(); }
      var used = S.sample || S.recs.some(function(r){ return r.t === id; });
      if (used) x.off = true; else S.tasks = S.tasks.filter(function(y){ return y.id !== id; });
      if (S.sample) S.recs = sampleRecs(S.tasks);
      save(); renderTasks(); renderEdit(); lastWeek = ''; el.stack.removeAttribute('data-k');
      say('「' + x.n + '」 버튼을 지웠어요.' + (used && !S.sample ? ' 지난 기록은 표에 그대로 남아요.' : ''));
    });
  });
  $('.wl-sample-btn').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 내 기록이 지워지고 예시로 바뀌어요', function(){
      store.clear(); S = fresh(); weekOff = 0; adding = false; el.addrow.hidden = true; lastWeek = ''; lastRecs = ''; el.stack.removeAttribute('data-k');
      renderTasks(); renderEdit(); say('예시로 되돌렸어요.');
    });
  });
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) paint(); });
  window.addEventListener('storage', function(e){   // 다른 탭에서 기록하면 이 탭도 따라감
    if (e.key && e.key.indexOf('work-log') < 0) return;
    S = load(); lastWeek = ''; lastRecs = ''; el.stack.removeAttribute('data-k'); renderTasks(); renderEdit(); paint();
  });

  renderTasks(); renderEdit(); paint();
  NDT.every(500, paint);
});
