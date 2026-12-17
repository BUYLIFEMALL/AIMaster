/* 순서·당번 뽑기 — 실제로 쓰는 최소 기능판
   이름 붙여넣기(한 줄에 한 명 · 엑셀 칸 · 쉼표) · 「순서 섞기」 · 「한 명 뽑기」(뽑힌 사람은 빼고 다음)
   · 「요일별 당번표」(요일·하루 인원·몇 주치·시작 날짜 → 날짜가 붙은 표) · 결과 복사
   · 이름 목록과 마지막 결과는 내 브라우저에 저장 · 예시로 되돌리기
   · 다른 화면에서 「순서 섞기」·「한 명 뽑기」로 넘어오면 지난 결과를 보여 주기만(한 번 더 누르면 새로 섞기·다음 사람) — 발표한 결과가 실수로 바뀌지 않게
   · 섞은·뽑은 시각 표시 · 지난 날짜 당번표면 안내 + 「다음 월요일부터로」 · 다른 탭에도 열어 두면 서로 따라 바뀜(받는 쪽은 저장하지 않음) */
NDT.register('turn-picker', function(root, NDT){
  'use strict';
  var store = NDT.store('turn-picker');
  var SAMPLE = ['김가온', '이나봄', '박다인', '최도하', '정마음', '강보람', '윤새벽', '한소망'];
  var WD = ['일', '월', '화', '수', '목', '금', '토'], WEEK = [1, 2, 3, 4, 5, 6, 0];   // 화면 순서: 월요일부터
  var MAXN = 300, MAXTEXT = 20000;

  /* ── 무작위: 가능하면 crypto(치우침 없는 정수), 안 되면 Math.random ── */
  function rnd(n){
    if (n <= 1) return 0;
    try {
      var c = window.crypto;
      if (c && c.getRandomValues){
        var lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
        do { c.getRandomValues(a); } while (a[0] >= lim);
        return a[0] % n;
      }
    } catch(e){}
    return Math.floor(Math.random() * n);
  }
  function shuffle(arr){ var a = arr.slice(); for (var i = a.length - 1; i > 0; i--){ var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ── 날짜 ── */
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null; var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d : null; }
  function addDays(d, n){ return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function md(d){ return (d.getMonth() + 1) + '/' + d.getDate(); }
  function today(){ var d = new Date(NDT.now()); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function nextMonday(){ var d = today(); return addDays(d, (8 - d.getDay()) % 7); }   // 오늘이 월요일이면 오늘
  function when(t){ if (!t) return ''; var d = new Date(t), hm = pad(d.getHours()) + ':' + pad(d.getMinutes()); return ymd(d) === ymd(today()) ? hm : md(d) + ' ' + hm; }

  /* ── 이름 읽기: 한 줄에 한 명 · 쉼표로 여러 명 · 엑셀(탭)·CSV 표를 통째로 붙여도 이름 칸만
        표의 이름 칸 = 제목 줄의 「이름·성명…」 칸, 제목이 없으면 번호·전화 칸을 빼고 값이 가장 여러 가지인 칸
        (부서·성별처럼 같은 값이 되풀이되는 칸은 이름이 아님) · CSV 따옴표("김가온","영업")는 벗김 ── */
  var HEADW = /^(이름|성명|성함|name|full ?name|직원|직원명|사원|사원명|학생|학생명|참가자|참가자명|참석자|참석자명|수강생|수강생명|교육생|교육생명|팀원|팀원명|구성원|명단)$/i;
  var COLW = /^(번호|순번|no\.?|#|연락처|전화|전화번호|휴대폰|핸드폰|이메일|메일|e-?mail|주소|사번|학번|비고|메모|부서|부서명|팀|팀명|소속|성별|직급|직위|직책|연차|기수|반|학년|학과|지역|구분|조)$/i;
  function isHead(c){ c = String(c || '').trim(); return c.length <= 14 && (HEADW.test(c) || /(^|\s|\()(이름|성명)(\s|\)|$)/.test(c)); }
  function clean(c){ return String(c || '').replace(/^\s*\d+\s*[.)]\s*/, '').replace(/^\s*[-•·*]\s*/, '').trim().slice(0, 30); }
  function unq(c){ c = String(c == null ? '' : c).trim(); var m = /^"([\s\S]*)"$/.exec(c); return m ? m[1].replace(/""/g, '"').trim() : c; }
  function cellsOf(line, tab){   // 한 줄 → 칸 (탭 / 쉼표 — 따옴표 안의 쉼표는 그대로)
    if (tab) return line.split('\t').map(unq);
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++){
      var ch = line[i];
      if (q){ if (ch === '"'){ if (line[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && !cur.trim()){ q = true; cur = ''; }
      else if (ch === ',' || ch === '，'){ out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim()); return out;
  }
  function numLike(v){ return /^[\d\s\-+().,/:#]+$/.test(v) || v.indexOf('@') >= 0; }   // 번호·전화·날짜·이메일
  function distinct(a){ var m = {}, n = 0; a.forEach(function(v){ if (!m[v]){ m[v] = 1; n++; } }); return n; }
  function nameCol(rows, head){
    var i, w = 0, best = 0, bd = -1; rows.forEach(function(r){ w = Math.max(w, r.length); });
    if (head) for (i = 0; i < head.length; i++) if (isHead(head[i])) return i;
    for (i = 0; i < w; i++){
      var col = rows.map(function(r){ return r[i] || ''; }).filter(Boolean);
      if (!col.length || col.every(numLike)) continue;
      var d = distinct(col); if (d > bd){ bd = d; best = i; }
    }
    return best;
  }
  function looksTable(rows){   // 쉼표 글이 「표」인지(아니면 쉼표로 이름 여러 개)
    if (rows.length < 2 || rows[0].length < 2) return false;
    var n = rows[0].length; if (!rows.every(function(r){ return r.length === n; })) return false;
    if (rows[0].some(isHead) || rows[0].some(function(c){ return COLW.test(c); })) return true;
    for (var c = 0; c < n; c++){
      var col = rows.map(function(r){ return r[c]; });
      if (col.every(function(v){ return /^\d+$/.test(v); })) return true;           // 번호 칸
      if (col.every(Boolean) && distinct(col) < col.length) return true;            // 부서·성별처럼 되풀이되는 칸
    }
    return false;
  }
  var COLNAME = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째'];
  function parseNames(text){
    var out = [], lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function(l){ return l.trim(); });
    function push(c){ c = clean(c); if (c && out.length < MAXN) out.push(c); }
    out.from = '';
    if (!lines.length) return out;
    var tab = lines.some(function(l){ return l.indexOf('\t') >= 0; }), comma = !tab && lines.some(function(l){ return /[,，]/.test(l); });
    if (tab || comma){
      var rows = lines.map(function(l){ return cellsOf(l, tab); });
      if (tab || looksTable(rows)){
        var head = rows.length > 1 && (rows[0].some(isHead) || rows[0].some(function(c){ return COLW.test(c); })) ? rows[0] : null;
        var body = head ? rows.slice(1) : rows, c = nameCol(body, head);
        body.forEach(function(r){ push(r.length > c ? r[c] : (r.filter(function(x){ return x && !numLike(x); })[0] || '')); });
        out.from = head && head[c] ? '표의 「' + String(head[c]).slice(0, 10) + '」 칸' : '표의 ' + (COLNAME[c] || (c + 1) + '번째') + ' 칸';
        return out;
      }
      lines.forEach(function(l){ cellsOf(l, false).forEach(function(x){ String(x).split(/[、;]/).forEach(push); }); });
      return out;
    }
    lines.forEach(function(l, i){ if (!(i === 0 && isHead(l))) l.split(/[、;]/).forEach(push); });
    return out;
  }
  function counts(list){ var m = {}; list.forEach(function(n){ m[n] = (m[n] || 0) + 1; }); return m; }
  function sig(list){ return list.slice().sort().join('\n'); }

  /* ── 상태(내 브라우저에 저장) ── */
  function defDuty(){ return { days: [1, 2, 3, 4, 5], per: 1, weeks: 2, start: ymd(nextMonday()) }; }
  function fresh(){ return { text: SAMPLE.join('\n'), mode: '', order: null, pick: null, duty: defDuty(), seq: null }; }
  function strArr(a){ return Array.isArray(a) ? a.filter(function(x){ return typeof x === 'string' && x; }).map(function(x){ return x.slice(0, 30); }).slice(0, MAXN) : []; }
  function clampInt(v, lo, hi, def){ v = Math.round(Number(v)); return v >= lo && v <= hi ? v : def; }
  function load(){
    var s = store.get(null), d = fresh();
    if (!s || typeof s !== 'object') return d;
    if (typeof s.text === 'string') d.text = s.text.slice(0, MAXTEXT);
    if (['order', 'pick', 'duty'].indexOf(s.mode) >= 0) d.mode = s.mode;
    if (s.order && Array.isArray(s.order.list)) d.order = { list: strArr(s.order.list), at: +s.order.at || 0 };
    if (s.pick && Array.isArray(s.pick.picked)) d.pick = { picked: strArr(s.pick.picked), at: +s.pick.at || 0 };
    if (s.duty && typeof s.duty === 'object'){
      var days = Array.isArray(s.duty.days) ? s.duty.days.filter(function(x, i, a){ return x === Math.floor(x) && x >= 0 && x <= 6 && a.indexOf(x) === i; }) : d.duty.days;
      d.duty = { days: days, per: clampInt(s.duty.per, 1, 5, 1), weeks: clampInt(s.duty.weeks, 1, 8, 2), start: parseYmd(s.duty.start) ? s.duty.start : d.duty.start };
    }
    if (Array.isArray(s.seq)) d.seq = strArr(s.seq);
    return d;
  }
  var hadSaved = !!store.get(null), S = load();
  function save(){ var ok = store.set(S); el.saved.textContent = ok ? '· ✓ 이 브라우저에 저장됨' : '· 저장이 막혀 있어요(사생활 보호 창 등)'; el.saved.classList.toggle('bad', !ok); }

  /* ── 화면 ── */
  var fid = 'tp-n-' + NDT.uid();
  var dayBtns = WEEK.map(function(d){ return '<button type="button" class="tp-day" data-d="' + d + '" aria-pressed="false">' + WD[d] + '</button>'; }).join('');
  var perOpts = [1, 2, 3, 4, 5].map(function(n){ return '<option value="' + n + '">' + n + '명</option>'; }).join('');
  var wkOpts = [1, 2, 3, 4, 5, 6, 7, 8].map(function(n){ return '<option value="' + n + '">' + n + '주치</option>'; }).join('');
  root.innerHTML =
    '<div class="tp-in">' +
      '<div class="tp-inhead"><label class="ndt-k" for="' + fid + '">이름 목록 <span class="tp-count"></span><span class="tp-from"></span></label>' +
        '<button type="button" class="ndt-btn sm ghost tp-sample">예시로 되돌리기</button></div>' +
      '<textarea class="ndt-in tp-names" id="' + fid + '" rows="4" spellcheck="false" autocomplete="off" placeholder="한 줄에 한 명씩 적어 주세요"></textarea>' +
      '<p class="ndt-muted tp-hint">한 줄에 한 명(쉼표로 여러 명도) · 엑셀·CSV 표를 통째로 붙여 넣어도 이름 칸만 읽어요 <span class="tp-saved"></span></p>' +
      '<p class="tp-warn" hidden></p>' +
    '</div>' +
    '<div class="tp-acts" role="group" aria-label="무엇을 할까요">' +
      '<button type="button" class="ndt-btn tp-act" data-act="order" aria-pressed="false">순서 섞기</button>' +
      '<button type="button" class="ndt-btn tp-act" data-act="pick" aria-pressed="false">한 명 뽑기</button>' +
      '<button type="button" class="ndt-btn tp-act" data-act="duty" aria-pressed="false">요일별 당번표</button>' +
    '</div>' +
    '<div class="tp-dset" hidden>' +
      '<div class="tp-days" role="group" aria-label="당번 요일">' + dayBtns + '</div>' +
      '<div class="tp-dopts">' +
        '<label>하루 <select class="ndt-in tp-per" aria-label="하루 몇 명">' + perOpts + '</select></label>' +
        '<label><select class="ndt-in tp-weeks" aria-label="몇 주치">' + wkOpts + '</select></label>' +
        '<label>시작 <input type="date" class="ndt-in tp-start" aria-label="시작 날짜" required></label>' +
      '</div>' +
    '</div>' +
    '<div class="tp-res"></div>' +
    '<div class="ndt-row tp-foot">' +
      '<button type="button" class="ndt-btn pri tp-copy">결과 복사</button>' +
      '<button type="button" class="ndt-btn tp-reset" hidden>처음부터 다시 뽑기</button>' +
      '<button type="button" class="ndt-btn tp-reshuf" hidden>당번 다시 섞기</button>' +
    '</div>' +
    '<p class="tp-msg" aria-live="polite"></p>' +
    '<div class="tp-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ta: $('.tp-names'), count: $('.tp-count'), from: $('.tp-from'), saved: $('.tp-saved'), warn: $('.tp-warn'), dset: $('.tp-dset'), res: $('.tp-res'),
    per: $('.tp-per'), weeks: $('.tp-weeks'), start: $('.tp-start'), copy: $('.tp-copy'), reset: $('.tp-reset'), reshuf: $('.tp-reshuf'), msg: $('.tp-msg'), fbw: $('.tp-fbw'), foot: $('.tp-foot') };
  var acts = Array.prototype.slice.call(root.querySelectorAll('.tp-act')), days = Array.prototype.slice.call(root.querySelectorAll('.tp-day'));

  function say(t, bad){ el.msg.textContent = t || ''; el.msg.classList.toggle('bad', !!bad); }

  /* 한 명 뽑기: 남은 사람 = 명단 − 뽑힌 사람(같은 이름은 개수만큼) */
  function pool(names){ var left = names.slice(); picks(names).forEach(function(n){ var k = left.indexOf(n); if (k >= 0) left.splice(k, 1); }); return left; }
  // 지금 명단의 뽑기 기록 — 뽑힌 사람이 지금 명단에 한 명도 없으면(명단을 통째로 바꿈) 지난 명단의 기록이라 보지 않음(지우지는 않음: 명단을 실수로 지웠다 되살려도 기록이 남게)
  function picks(names){ var a = S.pick ? S.pick.picked : []; return a.some(function(n){ return names.indexOf(n) >= 0; }) ? a : []; }

  /* 당번 돌리는 순서(섞인 순서) — 명단이 바뀌면 빠진 이름은 빼고, 새 이름은 무작위로 뒤에 붙임 */
  function syncSeq(names){
    var need = counts(names), have = {}, seq = [], add = [];
    (S.seq || []).forEach(function(n){ if ((have[n] || 0) < (need[n] || 0)){ seq.push(n); have[n] = (have[n] || 0) + 1; } });
    names.forEach(function(n){ if ((have[n] || 0) < need[n]){ add.push(n); have[n] = (have[n] || 0) + 1; } });
    return add.length ? seq.concat(shuffle(add)) : seq;
  }
  function dutyPlan(names){
    var set = S.duty, seq = S.seq || [], per = Math.min(set.per, Math.max(1, names.length));
    var sel = WEEK.filter(function(d){ return set.days.indexOf(d) >= 0; });
    var start = parseYmd(set.start) || nextMonday(), first = start;
    for (var i = 0; i < 7 && sel.indexOf(first.getDay()) < 0; i++) first = addDays(first, 1);   // 시작일 이후 첫 당번 날
    var mon = addDays(first, -((first.getDay() + 6) % 7)), k = 0, weeks = [], times = counts([]);
    for (var w = 0; w < set.weeks; w++){
      weeks.push(sel.map(function(dow){
        var d = addDays(mon, w * 7 + (dow + 6) % 7);
        if (d < start || !seq.length) return { d: d, dow: dow, who: null };
        var who = []; for (var p = 0; p < per; p++){ var n = seq[k % seq.length]; who.push(n); times[n] = (times[n] || 0) + 1; k++; }
        return { d: d, dow: dow, who: who };
      }));
    }
    var all = [].concat.apply([], weeks).filter(function(c){ return c.who; });
    var tv = Object.keys(counts(seq)).map(function(n){ return times[n] || 0; });
    return { weeks: weeks, days: sel, per: per, cells: all, lo: Math.min.apply(null, tv), hi: Math.max.apply(null, tv) };
  }
  function monLabel(d){ return (ymd(d) === ymd(today()) ? '오늘' : '다음 월요일') + '(' + md(d) + ')'; }   // 오늘이 월요일이면 「오늘(10/5)」
  function weekRange(cells){ if (!cells.length) return ''; var a = cells[0].d, b = cells[cells.length - 1].d; return a.getMonth() === b.getMonth() ? md(a) + (a - b ? '~' + b.getDate() : '') : md(a) + '~' + md(b); }

  function emptyHtml(t){ return '<p class="tp-empty">' + t + '</p>'; }
  function orderHtml(names){
    var o = S.order;
    if (!o || !o.list.length) return emptyHtml('「순서 섞기」를 누르면 ' + names.length + '명의 순서가 나와요.');
    return '<p class="tp-rh"><b>순서</b><span class="ndt-muted">' + o.list.length + '명 · ' + when(o.at) + '에 섞음</span></p>' +
      (sig(o.list) !== sig(names) ? '<p class="tp-stale">명단이 바뀌었어요 · 「순서 섞기」를 다시 누르면 새 명단으로 섞어요</p>' : '') +
      '<ol class="tp-ol' + (o.list.length > 5 ? ' two' : '') + '">' + o.list.map(function(n, i){ return '<li><b>' + (i + 1) + '</b><span>' + NDT.esc(n) + '</span></li>'; }).join('') + '</ol>';
  }
  function pickHtml(names, flash){
    var picked = picks(names), left = pool(names);
    if (!picked.length) return emptyHtml('「한 명 뽑기」를 누를 때마다 한 명씩 뽑아요. 뽑힌 사람은 빠져요.');
    return '<p class="tp-rh"><b>' + picked.length + '번째로 뽑힌 사람</b><span class="ndt-muted">남은 ' + left.length + '명' + (S.pick.at ? ' · ' + when(S.pick.at) + ' 뽑음' : '') + '</span></p>' +
      '<p class="tp-big' + (flash ? ' tp-pop' : '') + '">' + NDT.esc(picked[picked.length - 1]) + '</p>' +
      (left.length ? '' : '<p class="tp-done">모두 뽑았어요 · 다시 하려면 「처음부터 다시 뽑기」</p>') +
      '<p class="tp-k">뽑힌 순서</p><ol class="tp-hist">' + picked.map(function(n, i){ return '<li' + (i === picked.length - 1 ? ' class="cur"' : '') + '><b>' + (i + 1) + '</b>' + NDT.esc(n) + '</li>'; }).join('') + '</ol>' +
      (left.length ? '<p class="tp-left ndt-muted">아직 안 뽑힘: ' + left.map(function(n){ return NDT.esc(n); }).join(' · ') + '</p>' : '');
  }
  function dutyHtml(names){
    if (!names.length) return emptyHtml('이름을 먼저 넣어 주세요.');
    if (!S.duty.days.length) return emptyHtml('당번 요일을 하나 이상 골라 주세요.');
    var P = dutyPlan(names);
    if (!P.cells.length) return emptyHtml('이 기간에는 당번 날이 없어요. 시작 날짜나 주 수를 바꿔 보세요.');
    var head = '<tr><th scope="col">요일</th>' + P.weeks.map(function(c, w){ return '<th scope="col">' + (w + 1) + '주<small>' + weekRange(c) + '</small></th>'; }).join('') + '</tr>';
    var body = P.days.map(function(dow, r){
      return '<tr' + (dow === 0 ? ' class="sun"' : dow === 6 ? ' class="sat"' : '') + '><th scope="row">' + WD[dow] + '</th>' + P.weeks.map(function(c){
        var x = c[r]; return x.who ? '<td>' + x.who.map(function(n){ return NDT.esc(n); }).join('<br>') + '</td>' : '<td class="off" title="시작 전">—</td>';
      }).join('') + '</tr>';
    }).join('');
    var last = P.cells[P.cells.length - 1].d, nm = nextMonday();
    return '<p class="tp-rh"><b>요일별 당번표</b><span class="ndt-muted">' + md(P.cells[0].d) + '~' + md(last) + ' · 하루 ' + P.per + '명</span></p>' +
      // 예전에 만든 표를 다시 열었을 때(마지막 당번 날이 오늘보다 앞) — 지난 표를 이번 표로 착각하지 않게
      (last < today() ? '<div class="tp-stale tp-past"><span>이 당번표는 이미 지난 날짜예요(' + md(last) + '에 끝남)</span><button type="button" class="ndt-btn sm tp-tonext">' + monLabel(nm) + '부터로</button></div>' : '') +
      (P.per < S.duty.per ? '<p class="tp-stale">이름이 ' + names.length + '명뿐이라 하루 ' + P.per + '명으로 맞췄어요</p>' : '') +
      '<div class="tp-tblwrap"><table class="tp-tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="tp-note ndt-muted">이 표에서 한 사람당 ' + (P.lo === P.hi ? P.lo : P.lo + '~' + P.hi) + '번 · 당번 날 ' + P.cells.length + '일</p>';
  }

  /* 복사할 글 */
  function resultText(names){
    if (S.mode === 'order' && S.order && S.order.list.length)
      return ['순서 · ' + S.order.list.length + '명 (' + when(S.order.at) + ' 섞음)'].concat(S.order.list.map(function(n, i){ return (i + 1) + '. ' + n; })).join('\n');
    if (S.mode === 'pick' && picks(names).length){
      var left = pool(names);
      return ['뽑힌 순서 · ' + S.pick.picked.length + '명 / 전체 ' + names.length + '명' + (S.pick.at ? ' (' + when(S.pick.at) + ' 뽑음)' : '')].concat(S.pick.picked.map(function(n, i){ return (i + 1) + '. ' + n; }))
        .concat(left.length ? ['아직 안 뽑힘: ' + left.join(', ')] : []).join('\n');
    }
    if (S.mode === 'duty' && names.length && S.duty.days.length){
      var P = dutyPlan(names); if (!P.cells.length) return '';
      var L = ['요일별 당번표 · 하루 ' + P.per + '명 · ' + md(P.cells[0].d) + '~' + md(P.cells[P.cells.length - 1].d)];
      P.weeks.forEach(function(c){
        var lines = c.filter(function(x){ return x.who; }).map(function(x){ return md(x.d) + '(' + WD[x.dow] + ') ' + x.who.join(', '); });
        if (lines.length){ L.push(''); L = L.concat(lines); }
      });
      return L.join('\n');
    }
    return '';
  }

  function paintInput(names){
    el.count.textContent = '· ' + names.length + '명';
    el.from.textContent = names.from ? ' · ' + names.from : '';   // 표를 붙였으면 어느 칸을 읽었는지
    var w = [], c = counts(names), dup = Object.keys(c).filter(function(n){ return c[n] > 1; });
    if (dup.length) w.push('같은 이름이 두 번 이상 있어요: ' + dup.slice(0, 5).join(', ') + ' — 다른 사람이면 「' + dup[0] + 'A」·「' + dup[0] + 'B」처럼 구분해 주세요.');
    // 「김가온 이나봄」(세 글자 2개 이상) · 「가람 누리 다온」(두 글자 3개 이상) → 한 줄에 여러 명으로 봄. 「남궁 민수」는 그대로
    var multi = names.filter(function(n){ var t = n.split(/\s+/); return (t.length >= 2 && t.every(function(x){ return /^[가-힣]{3,4}$/.test(x); })) || (t.length >= 3 && t.every(function(x){ return /^[가-힣]{2,4}$/.test(x); })); });
    if (multi.length) w.push('한 줄에 여러 이름이 있는 것 같아요(' + multi[0] + ') — 줄을 바꾸거나 쉼표로 나눠 주세요.');
    if (names.length >= MAXN) w.push(MAXN + '명까지만 읽어요.');
    el.warn.hidden = !w.length; el.warn.textContent = w.join(' ');
  }
  function paintDutySet(){
    days.forEach(function(b){ b.setAttribute('aria-pressed', S.duty.days.indexOf(+b.getAttribute('data-d')) >= 0 ? 'true' : 'false'); });
    el.per.value = String(S.duty.per); el.weeks.value = String(S.duty.weeks);
    if (el.start.value !== S.duty.start) el.start.value = S.duty.start;
  }
  // nowrite = 저장하지 않고 그리기만(다른 탭에서 바뀐 내용을 그릴 때 — 두 탭이 서로 덮어쓰며 핑퐁하지 않게 · 이름 칸 입력은 그린 뒤 한 번만 저장)
  function render(flash, nowrite){
    var names = parseNames(S.text);
    paintInput(names);
    acts.forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-act') === S.mode ? 'true' : 'false'); });
    el.dset.hidden = S.mode !== 'duty'; el.reset.hidden = S.mode !== 'pick' || !picks(names).length; el.reshuf.hidden = S.mode !== 'duty';
    el.foot.classList.toggle('solo', el.reset.hidden && el.reshuf.hidden);   // 「결과 복사」 혼자면 한 줄 전체
    if (S.mode === 'duty'){
      var seq = syncSeq(names);
      if ((S.seq || []).join('\n') !== seq.join('\n')){ S.seq = seq; if (!nowrite) store.set(S); }
      paintDutySet();
    }
    el.res.innerHTML = S.mode === 'order' ? orderHtml(names) : S.mode === 'pick' ? pickHtml(names, flash) : S.mode === 'duty' ? dutyHtml(names)
      : emptyHtml('위 버튼을 누르면 결과가 여기에 나와요.<br><small>순서 섞기 = 전체 순서 · 한 명 뽑기 = 한 명씩(뽑힌 사람은 빼고) · 요일별 당번표 = 날짜별 당번</small>');
    var tw = el.res.querySelector('.tp-tblwrap'), note = el.res.querySelector('.tp-note');   // 폰에서 표가 넘치면 옆으로 밀 수 있다고 알려 줌
    if (tw && note && tw.scrollWidth > tw.clientWidth + 2) note.textContent += ' · 표를 옆으로 밀면 더 보여요 →';
  }

  /* ── 동작 ── */
  el.ta.value = S.text;
  el.saved.textContent = hadSaved ? '· ✓ 이 브라우저에 저장됨' : '· 지금은 예시 명단이에요';
  el.ta.addEventListener('input', function(){ S.text = el.ta.value.slice(0, MAXTEXT); render(false, true); save(); });   // 당번 순서까지 맞춘 뒤 한 번만 저장(다른 탭이 반쯤 바뀐 내용을 읽지 않게)
  acts.forEach(function(b){
    b.addEventListener('click', function(){
      var act = b.getAttribute('data-act'), names = parseNames(S.text), from = S.mode;
      S.mode = act;
      if (!names.length){ save(); render(false); say('이름을 먼저 넣어 주세요.', true); el.ta.focus(); return; }
      // 다른 화면(뽑기·당번표)에서 넘어올 때는 지난 결과를 보여 주기만 함 — 모두 앞에서 발표한 순서·뽑힌 사람이 실수로 바뀌지 않게
      //   (지금 화면에서 한 번 더 누르면 새로 섞고·다음 사람을 뽑음)
      if (act === 'order' && from !== 'order' && S.order && S.order.list.length && sig(S.order.list) === sig(names)){
        save(); render(false); say('지난 순서예요(' + when(S.order.at) + ' 섞음) · 새로 섞으려면 「순서 섞기」를 한 번 더 누르세요'); return;
      }
      if (act === 'order'){
        S.order = { list: shuffle(names), at: NDT.now() };
        say('✓ ' + names.length + '명 순서를 섞었어요 (' + when(S.order.at) + ')');
      } else if (act === 'pick'){
        var left = pool(names);
        if (!left.length){ save(); render(false); say('모두 뽑았어요. 다시 하려면 「처음부터 다시 뽑기」를 누르세요.', true); return; }
        if (from !== 'pick' && picks(names).length){
          save(); render(false); say('지금까지 ' + S.pick.picked.length + '명 뽑았어요 · 다음 사람은 「한 명 뽑기」를 한 번 더 누르세요'); return;
        }
        var who = left[rnd(left.length)];
        if (!picks(names).length) S.pick = { picked: [], at: 0 };   // 처음 뽑기 · 명단을 통째로 바꾼 뒤 첫 뽑기는 새 기록으로
        S.pick.picked.push(who); S.pick.at = NDT.now();
        save(); render(true); say('✓ ' + S.pick.picked.length + '번째: ' + who + ' · 남은 ' + (left.length - 1) + '명'); return;
      } else {
        if (!S.seq || !S.seq.length) S.seq = shuffle(names);
        say('✓ 요일별 당번표 — 요일·하루 인원·몇 주치·시작 날짜를 바꿀 수 있어요');
      }
      save(); render(false);
    });
  });
  days.forEach(function(b){
    b.addEventListener('click', function(){
      var d = +b.getAttribute('data-d'), k = S.duty.days.indexOf(d);
      if (k >= 0) S.duty.days.splice(k, 1); else S.duty.days.push(d);
      save(); render(false);
    });
  });
  el.per.addEventListener('change', function(){ S.duty.per = clampInt(el.per.value, 1, 5, 1); save(); render(false); });
  el.weeks.addEventListener('change', function(){ S.duty.weeks = clampInt(el.weeks.value, 1, 8, 2); save(); render(false); });
  el.start.addEventListener('change', function(){
    if (parseYmd(el.start.value)){ S.duty.start = el.start.value; save(); render(false); }
    else { el.start.value = S.duty.start; say('시작 날짜를 골라 주세요.', true); }
  });
  el.res.addEventListener('click', function(e){
    if (!(e.target.closest && e.target.closest('.tp-tonext'))) return;
    S.duty.start = ymd(nextMonday()); save(); render(false);
    say('✓ 시작 날짜를 ' + monLabel(nextMonday()) + '로 바꿨어요');
    el.start.focus();
  });
  el.reset.addEventListener('click', function(){
    NDT.confirm2(el.reset, '한 번 더 누르면 모두 다시 넣어요', function(){ S.pick = null; save(); render(false); say('✓ 모두 다시 넣었어요. 「한 명 뽑기」로 처음부터 뽑으세요.'); });
  });
  el.reshuf.addEventListener('click', function(){
    var names = parseNames(S.text); if (!names.length){ say('이름을 먼저 넣어 주세요.', true); return; }
    S.seq = shuffle(names); save(); render(false); say('✓ 당번 순서를 다시 섞었어요');
  });
  el.copy.addEventListener('click', function(){
    var t = resultText(parseNames(S.text));
    if (!t){ say('먼저 위 버튼(순서 섞기 · 한 명 뽑기 · 요일별 당번표)을 눌러 결과를 만들어 주세요.', true); return; }
    say('');
    el.copy.textContent = '결과 복사'; el.copy.classList.remove('ndt-ok');   // NDT.copy 는 「지금 글자」를 기억했다 되돌리므로, 빨리 두 번 눌러도 「결과 복사」로 돌아오게
    NDT.copy(t, { btn: el.copy, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbw }).then(function(ok){
      say(ok ? '✓ 결과를 복사했어요 · 단톡방에 붙여 넣으세요' : '복사가 막혔어요 · 아래 글상자에서 복사하세요', !ok);   // 알림 줄(aria-live, 단추 아래) — 화면 읽기에도 들리게
    });
  });
  $('.tp-sample').addEventListener('click', function(){
    var b = this;
    NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){
      S = fresh(); store.clear(); el.ta.value = S.text; render(false);
      el.saved.textContent = '· 예시 명단으로 되돌렸어요'; el.saved.classList.remove('bad'); say('');
      var fb = el.fbw.querySelector('textarea'); if (fb) fb.hidden = true;
    });
  });
  // 같은 도구를 다른 탭(창)에도 열어 두었을 때: 저쪽에서 바꾸면 여기도 따라 바꿈 — 여기서는 저장하지 않음(오래된 화면이 새 명단을 덮어쓰지 않게)
  store.onChange(function(v){
    S = load();
    if (el.ta.value !== S.text) el.ta.value = S.text;
    el.saved.textContent = v ? '· ✓ 이 브라우저에 저장됨' : '· 예시 명단으로 되돌렸어요'; el.saved.classList.remove('bad');
    render(false, true);
    say('다른 창에서 바꾼 내용으로 맞췄어요.');
  });

  render(false);
});
