/* 요청·결재 현황판 — 실제로 쓰는 최소 기능판
   건 추가(무엇을 · 누구에게/누가 · 방향: 내가 요청함 / 나에게 온 요청 · 요청일 · 기한 · 메모)
   → 단계 단추(요청함 → 확인 중 → 결재 중 → 완료 / 반려)로 옮기면 그날 날짜를 기록 · 같은 날 잘못 누른 건 바로 앞 단계를 누르면 기록도 지워짐
   「멈춘 지 N일」 = 마지막으로 단계가 바뀐 날부터 오늘까지(달력 날짜) · 기한 지남 빨강 · 오늘·내일 기한 노랑
   방향·단계 거르기 · 오래 멈춘 순 / 기한 가까운 순 / 최근 요청 순 · 완료·반려 숨기기
   건마다 「확인 부탁 글」(내가 요청한 건) / 「진행 알림 글」(나에게 온 건) 복사 — 정중한 한 줄 + 요청일·기한
   내 브라우저에만 저장 · 처음엔 오늘 기준 예시 · 예시만 지우기 · 예시로 되돌리기 · 다른 탭과 맞춤
   ⛔ 달력 날짜 기준만(주말·공휴일 포함) — 영업일 계산 없음(대표 결정 T6) */
NDT.register('request-tracker', function(root, NDT){
  var store = NDT.store('request-tracker');
  var MAX = 150, STALL = 3, MAXW = 60, MAXP = 30, MAXM = 120;
  var ST = ['요청함', '확인 중', '결재 중', '완료', '반려'];
  var DIRS = { out: '내가 요청함', in: '나에게 온 요청' };
  var SORTS = [['stall', '오래 멈춘 순'], ['due', '기한 가까운 순'], ['new', '최근 요청 순']];
  var FST = [['', '모든 단계'], ['act', '진행 중만(완료·반려 빼고)'], ['0', '요청함'], ['1', '확인 중'], ['2', '결재 중'], ['3', '완료'], ['4', '반려']];

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).replace(/ $/, ''); }
  function dk(key){ return key ? (key.slice(0, 4) !== NDT.dayKey(NDT.now()).slice(0, 4) ? key.slice(0, 4) + '년 ' : '') + NDT.dateKo(key) : ''; }   // 올해가 아니면 연도도 — 대표 결정 D5
  function isEnd(x){ return x.st === 3 || x.st === 4; }
  function lastCh(x){ return x.h.length ? x.h[x.h.length - 1][1] : x.rq; }

  // 예시는 열 때마다 「오늘」 기준으로 만든다 — 저장은 내가 무언가 바꿨을 때부터
  function sample(){
    var t = today(), A = function(n){ return NDT.addDays(t, n); };
    function ex(w, p, dir, rq, due, memo, hist){
      return { id: NDT.uid(), w: w, p: p, dir: dir, rq: A(rq), due: due == null ? '' : A(due), memo: memo || '',
        st: hist[hist.length - 1][0], h: hist.map(function(s){ return [s[0], A(s[1])]; }), ex: 1 };
    }
    return [
      ex('출장비 정산서 결재', '김 팀장', 'out', -6, -1, '영수증 원본은 총무팀에 냄', [[0, -6], [1, -5], [2, -4]]),
      ex('거래처 계약서 검토', '영업팀 최 대리', 'in', -5, 1, '', [[0, -5]]),
      ex('10월 교육 참석자 명단 정리', '박 과장', 'in', -1, 0, '부서별로 나눠서', [[0, -1], [1, -1]]),
      ex('노트북 교체 요청', '총무팀', 'out', -3, 7, '배터리가 30분도 못 감', [[0, -3], [1, -2]]),
      ex('법인카드 한도 올리기', '재무팀', 'out', -10, -3, '', [[0, -10], [1, -8], [2, -5], [3, -2]]),
      ex('외부 강사 초청 품의', '본부장', 'out', -8, null, '예산 근거 보강해서 다시 올리기', [[0, -8], [2, -7], [4, -6]])
    ];
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    return s.items.filter(function(x){ return x && clean(x.w, MAXW) && okDate(x.rq); }).slice(0, MAX).map(function(x){
      var st = [0, 1, 2, 3, 4].indexOf(Number(x.st)) >= 0 ? Number(x.st) : 0;
      var h = (Array.isArray(x.h) ? x.h : []).filter(function(e){ return Array.isArray(e) && [0, 1, 2, 3, 4].indexOf(Number(e[0])) >= 0 && okDate(e[1]); })
        .slice(-20).map(function(e){ return [Number(e[0]), e[1]]; });
      if (!h.length || h[h.length - 1][0] !== st) h.push([st, h.length ? h[h.length - 1][1] : x.rq]);
      return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), w: clean(x.w, MAXW), p: clean(x.p, MAXP), dir: x.dir === 'in' ? 'in' : 'out',
        rq: x.rq, due: okDate(x.due) ? x.due : '', memo: clean(x.memo, MAXM), st: st, h: h, ex: x.ex ? 1 : 0 };
    });
  }
  function loadF(){
    var s = store.get(null), f = s && s.f ? s.f : {};
    return { dir: f.dir === 'out' || f.dir === 'in' ? f.dir : '', st: FST.some(function(o){ return o[0] === f.st; }) ? f.st : '',
      sort: SORTS.some(function(o){ return o[0] === f.sort; }) ? f.sort : 'stall', hide: !!f.hide };
  }
  var saveOk = true;
  function save(){ saveOk = store.set({ items: L, f: F }); el.warn.hidden = saveOk; }

  // 날짜 계산 — 달력 날짜 차이
  function info(x){
    var t = today(), stall = Math.max(0, NDT.diffDays(lastCh(x), t)), dd = x.due ? NDT.diffDays(t, x.due) : null, end = isEnd(x);
    var cls = end ? (x.st === 3 ? 'done' : 'rej') : dd == null ? '' : dd < 0 ? 'over' : dd <= 1 ? 'soon' : '';
    var due;
    if (!x.due) due = '기한 없음';
    else if (end) due = '기한 ' + dk(x.due);
    else if (dd < 0) due = '기한 ' + dk(x.due) + ' · ' + (-dd) + '일 지남';
    else if (dd === 0) due = '오늘 기한 · ' + dk(x.due);
    else if (dd === 1) due = '내일 기한 · ' + dk(x.due);
    else due = '기한 ' + dk(x.due) + ' · D-' + dd;
    var stl = end ? ST[x.st] + ' ' + dk(lastCh(x)) : stall === 0 ? '오늘 바뀜' : '멈춘 지 ' + stall + '일';
    return { stall: stall, dd: dd, cls: cls, due: due, stl: stl, long: !end && stall >= STALL };
  }
  function find(id){ for (var k = 0; k < L.length; k++) if (L[k].id === id) return L[k]; return null; }
  function hon(p){ p = clean(p, MAXP); if (!p) return ''; if (/님$/.test(p)) return p; return /(팀|부|과|실|센터|본부|지점|사무소)$/.test(p) ? p + ' 담당자님' : p + '님'; }

  // 확인 부탁 글(내가 요청한 건) · 진행 알림 글(나에게 온 건) — 업무 메신저에 그대로 붙이는 정중한 한 줄 + 요청일·기한
  function nudge(x){
    var i = info(x), who = hon(x.p), hi = (who ? who + ', ' : '') + '안녕하세요. ', w = '「' + x.w + '」 건', a;
    if (x.dir === 'out'){
      if (x.st === 3) a = hi + w + ' 처리해 주셔서 감사합니다.';
      else if (x.st === 4) a = hi + w + ' 검토해 주셔서 감사합니다. 보완해서 다시 요청드리겠습니다.';
      else if (i.dd != null && i.dd < 0) a = hi + w + ' 기한이 지나 조심스럽게 여쭙습니다. 진행 상황 확인 부탁드립니다.';
      else if (i.dd === 0 || i.dd === 1) a = hi + w + ' 기한이 ' + (i.dd ? '내일' : '오늘') + '이라 진행 상황 확인 부탁드립니다.';
      else a = hi + w + ' 진행 상황 확인 부탁드립니다. 바쁘신 중에 번거롭게 해 드려 죄송합니다.';
    } else {
      if (x.st === 3) a = hi + '요청하신 ' + w + ' 처리를 마쳤습니다. 확인 부탁드립니다.';
      else if (x.st === 4) a = hi + '요청하신 ' + w + '은 이번에는 진행이 어렵게 되었습니다. 자세한 내용은 따로 말씀드리겠습니다.';
      else a = hi + '요청하신 ' + w + '은 지금 「' + ST[x.st] + '」 단계입니다. ' + (x.due ? '기한(' + dk(x.due) + ')까지 마무리하겠습니다.' : '마무리되면 바로 알려 드리겠습니다.');
    }
    return a + '\n(요청일 ' + dk(x.rq) + (x.due ? ' · 기한 ' + dk(x.due) : '') + ')';
  }

  var L = load(), F = loadF(), editing = null, addDir = 'out';
  root.innerHTML =
    '<p class="rt-sum" aria-live="polite"></p>' +
    '<p class="rt-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요.</p>' +
    '<form class="rt-add" novalidate>' +
      '<div class="rt-seg rt-adir" role="group" aria-label="방향">' +
        '<button type="button" class="rt-dirb" data-d="out" aria-pressed="true">내가 요청함</button>' +
        '<button type="button" class="rt-dirb" data-d="in" aria-pressed="false">나에게 온 요청</button>' +
      '</div>' +
      '<div class="rt-grid">' +
        '<label class="rt-f rt-fw"><span class="ndt-k">무엇을</span><input class="ndt-in rt-w" maxlength="' + MAXW + '" placeholder="예: 출장비 정산서 결재" autocomplete="off"></label>' +
        '<label class="rt-f rt-fp"><span class="ndt-k rt-plabel">누구에게 (사람·부서)</span><input class="ndt-in rt-p" maxlength="' + MAXP + '" placeholder="예: 김 팀장 · 총무팀" autocomplete="off"></label>' +
        '<label class="rt-f"><span class="ndt-k">요청일</span><input class="ndt-in rt-rq" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="rt-f"><span class="ndt-k">기한 <small>(비워도 돼요)</small></span><input class="ndt-in rt-due" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="rt-f rt-fm"><span class="ndt-k">메모 <small>(비워도 돼요)</small></span><input class="ndt-in rt-memo" maxlength="' + MAXM + '" placeholder="예: 영수증 원본은 총무팀에" autocomplete="off"></label>' +
      '</div>' +
      '<button type="submit" class="ndt-btn pri rt-addb">+ 건 추가</button>' +
    '</form>' +
    '<p class="rt-msg" aria-live="polite"></p>' +
    '<div class="rt-filter">' +
      '<div class="rt-seg rt-fdir" role="group" aria-label="방향 거르기"></div>' +
      '<div class="rt-sel">' +
        '<label><span class="ndt-k">단계</span><select class="ndt-in rt-fst">' + FST.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label><span class="ndt-k">정렬</span><select class="ndt-in rt-sort">' + SORTS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="rt-hide"><input type="checkbox" class="rt-hidek"> 완료·반려 숨기기</label>' +
      '</div>' +
    '</div>' +
    '<p class="rt-count ndt-muted"></p>' +
    '<ul class="rt-list" aria-label="요청·결재 건"></ul>' +
    '<div class="ndt-row rt-foot"><button type="button" class="ndt-btn sm rt-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost rt-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rt-note">「멈춘 지 N일」은 마지막으로 단계가 바뀐 날부터 세요(달력 날짜 · 주말 포함). 같은 날 잘못 옮겼으면 바로 앞 단계를 다시 누르면 기록도 지워져요. 이름·내용은 이 브라우저에만 저장돼요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.rt-sum'), warn: $('.rt-warn'), form: $('.rt-add'), w: $('.rt-w'), p: $('.rt-p'), plabel: $('.rt-plabel'), rq: $('.rt-rq'), due: $('.rt-due'), memo: $('.rt-memo'),
    msg: $('.rt-msg'), fdir: $('.rt-fdir'), fst: $('.rt-fst'), sort: $('.rt-sort'), hide: $('.rt-hidek'), count: $('.rt-count'), list: $('.rt-list'), exdel: $('.rt-exdel') };
  el.rq.value = today();

  var msgT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 8000); }
  function setAddDir(d){
    addDir = d;
    Array.prototype.forEach.call(root.querySelectorAll('.rt-dirb'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-d') === d)); });
    el.plabel.textContent = d === 'out' ? '누구에게 (사람·부서)' : '누가 요청했나요';
    el.p.placeholder = d === 'out' ? '예: 김 팀장 · 총무팀' : '예: 박 과장 · 영업팀';
  }

  function stepsHtml(x){
    return '<div class="rt-steps" role="group" aria-label="' + NDT.esc(x.w) + ' 단계 옮기기">' + ST.map(function(n, s){
      var c = 'rt-st' + (s === x.st ? ' cur' : '') + (s < x.st && x.st !== 4 ? ' past' : '') + (s === 4 ? ' rj' : '');
      return '<button type="button" class="' + c + '" data-s="' + s + '" aria-pressed="' + (s === x.st) + '">' + n + '</button>';
    }).join('') + '</div>';
  }
  function histTxt(x){ return x.h.map(function(e){ return ST[e[0]] + ' ' + dk(e[1]); }).join(' → '); }
  function editHtml(x){
    return '<li class="rt-item editing" data-id="' + NDT.esc(x.id) + '"><div class="rt-ef">' +
      '<label class="rt-f"><span class="ndt-k">무엇을</span><input class="ndt-in rt-ew" maxlength="' + MAXW + '" value="' + NDT.esc(x.w) + '"></label>' +
      '<label class="rt-f"><span class="ndt-k">방향</span><select class="ndt-in rt-edir"><option value="out"' + (x.dir === 'out' ? ' selected' : '') + '>내가 요청함</option><option value="in"' + (x.dir === 'in' ? ' selected' : '') + '>나에게 온 요청</option></select></label>' +
      '<label class="rt-f"><span class="ndt-k">' + (x.dir === 'out' ? '누구에게' : '누가') + '</span><input class="ndt-in rt-ep" maxlength="' + MAXP + '" value="' + NDT.esc(x.p) + '"></label>' +
      '<div class="rt-two"><label class="rt-f"><span class="ndt-k">요청일</span><input class="ndt-in rt-erq" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.rq) + '"></label>' +
      '<label class="rt-f"><span class="ndt-k">기한</span><input class="ndt-in rt-edue" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.due) + '"></label></div>' +
      '<label class="rt-f"><span class="ndt-k">메모</span><input class="ndt-in rt-ememo" maxlength="' + MAXM + '" value="' + NDT.esc(x.memo) + '"></label>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm pri rt-esave">저장</button><button type="button" class="ndt-btn sm rt-ecancel">취소</button><button type="button" class="ndt-btn sm ghost rt-edel">지우기</button></div>' +
      '</div></li>';
  }
  function rowHtml(x){
    if (x.id === editing) return editHtml(x);
    var i = info(x);
    return '<li class="rt-item' + (i.cls ? ' ' + i.cls : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<div class="rt-top"><span class="rt-dir ' + x.dir + '">' + (x.dir === 'out' ? '보냄 · 내가 요청함' : '받음 · 나에게 온 요청') + '</span>' +
        '<span class="rt-stall' + (i.long ? ' long' : '') + '">' + NDT.esc(i.stl) + '</span></div>' +
      '<p class="rt-wt">' + NDT.esc(x.w) + (x.ex ? ' <small class="rt-ex">예시</small>' : '') + '</p>' +
      '<p class="rt-meta"><span>' + (x.dir === 'out' ? '누구에게 ' : '누가 ') + '<b>' + NDT.esc(x.p || '(안 적음)') + '</b></span><span>요청 ' + dk(x.rq) + '</span><span class="rt-due">' + NDT.esc(i.due) + '</span></p>' +
      (x.memo ? '<p class="rt-memot">' + NDT.esc(x.memo) + '</p>' : '') +
      stepsHtml(x) +
      '<p class="rt-hist">' + NDT.esc(histTxt(x)) + '</p>' +
      '<div class="rt-acts"><button type="button" class="ndt-btn sm rt-copy">' + (x.dir === 'out' ? '확인 부탁 글 복사' : '진행 알림 글 복사') + '</button>' +
        '<button type="button" class="ndt-btn sm ghost rt-edit">고치기</button></div>' +
      '</li>';
  }
  function visible(){
    return L.filter(function(x){
      if (F.dir && x.dir !== F.dir) return false;
      if (F.hide && isEnd(x)) return false;
      if (F.st === 'act') return !isEnd(x);
      if (F.st !== '') return String(x.st) === F.st;
      return true;
    }).sort(function(a, b){
      var ea = isEnd(a) ? 1 : 0, eb = isEnd(b) ? 1 : 0; if (ea !== eb) return ea - eb;
      if (ea) return lastCh(b) < lastCh(a) ? -1 : lastCh(b) > lastCh(a) ? 1 : 0;   // 끝난 건은 최근에 끝난 순
      var ia = info(a), ib = info(b), dueA = a.due || '9999-12-31', dueB = b.due || '9999-12-31';
      if (F.sort === 'due') return dueA < dueB ? -1 : dueA > dueB ? 1 : ib.stall - ia.stall;
      if (F.sort === 'new') return a.rq < b.rq ? 1 : a.rq > b.rq ? -1 : (dueA < dueB ? -1 : dueA > dueB ? 1 : 0);
      return ib.stall - ia.stall || (dueA < dueB ? -1 : dueA > dueB ? 1 : 0);
    });
  }
  function render(){
    var act = L.filter(function(x){ return !isEnd(x); }), nOver = 0, nSoon = 0, nLong = 0;
    act.forEach(function(x){ var i = info(x); if (i.cls === 'over') nOver++; else if (i.cls === 'soon') nSoon++; if (i.long) nLong++; });
    el.sum.innerHTML = '<span>진행 중 <b>' + act.length + '</b>건</span> <span class="o">기한 지남 <b>' + nOver + '</b></span> <span class="s">오늘·내일 기한 <b>' + nSoon + '</b></span> <span class="l">' + STALL + '일 넘게 멈춤 <b>' + nLong + '</b></span>';
    var nOut = L.filter(function(x){ return x.dir === 'out'; }).length;
    el.fdir.innerHTML = [['', '전체', L.length], ['out', '내가 요청함', nOut], ['in', '나에게 온 요청', L.length - nOut]].map(function(o){
      return '<button type="button" class="rt-fd" data-d="' + o[0] + '" aria-pressed="' + (F.dir === o[0]) + '">' + o[1] + ' <i>' + o[2] + '</i></button>';
    }).join('');
    el.fst.value = F.st; el.sort.value = F.sort; el.hide.checked = F.hide;
    var V = visible(), nEndHidden = F.hide ? L.filter(function(x){ return isEnd(x) && (!F.dir || x.dir === F.dir); }).length : 0;
    el.count.textContent = '보이는 건 ' + V.length + '건 / 전체 ' + L.length + '건' + (nEndHidden ? ' · 완료·반려 ' + nEndHidden + '건 숨김' : '');
    el.list.innerHTML = V.length ? V.map(rowHtml).join('') : '<li class="rt-empty">' + (L.length ? '고른 조건에 맞는 건이 없어요. 거르기를 바꿔 보세요.' : '아직 건이 없어요. 위에서 요청이나 결재 건을 넣어 보세요.') + '</li>';
    el.exdel.hidden = !L.some(function(x){ return x.ex; });
  }
  function focusIn(id, cls){
    var li = root.querySelector('.rt-item[data-id="' + id + '"]'), f = li && li.querySelector(cls);
    if (f) try { f.focus({ preventScroll: true }); } catch(e){}
  }

  // 추가
  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var w = clean(el.w.value, MAXW), p = clean(el.p.value, MAXP), rq = el.rq.value, due = el.due.value, memo = clean(el.memo.value, MAXM);
    if (!w){ msg('무엇을 요청했는지 적어 주세요.', true); el.w.focus(); return; }
    if (!okDate(rq)){ msg('요청일을 골라 주세요.', true); el.rq.focus(); return; }
    if (due && !okDate(due)) due = '';
    if (due && due < rq){ msg('기한이 요청일보다 앞이에요. 날짜를 확인해 주세요.', true); el.due.focus(); return; }
    if (L.length >= MAX){ msg('건은 ' + MAX + '개까지 넣을 수 있어요. 끝난 건을 지운 뒤 넣어 주세요.', true); return; }
    var x = { id: NDT.uid(), w: w, p: p, dir: addDir, rq: rq, due: due, memo: memo, st: 0, h: [[0, rq]], ex: 0 };
    L.push(x); save(); render();
    el.w.value = ''; el.p.value = ''; el.due.value = ''; el.memo.value = ''; el.rq.value = today();
    msg('넣었어요: ' + w + ' (' + DIRS[addDir] + ' · 요청함)');
    el.w.focus();
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('li.rt-item'), id = li ? li.getAttribute('data-id') : '', x = id ? find(id) : null;
    if (b.classList.contains('rt-dirb')){ setAddDir(b.getAttribute('data-d')); return; }
    if (b.classList.contains('rt-fd')){ F.dir = b.getAttribute('data-d'); save(); render(); var fb = root.querySelector('.rt-fd[data-d="' + F.dir + '"]'); if (fb) fb.focus(); return; }
    if (!x) return;
    if (b.classList.contains('rt-st')){
      var s = Number(b.getAttribute('data-s')), t = today(), n = x.h.length;
      if (s === x.st){ msg('이미 「' + ST[s] + '」 단계예요.'); return; }
      // 같은 날 바로 앞 단계로 되돌리면 잘못 누른 것으로 보고 기록을 지움(멈춘 날짜도 원래대로)
      if (n >= 2 && x.h[n - 1][1] === t && x.h[n - 2][0] === s) x.h.pop();
      else { x.h.push([s, t]); if (x.h.length > 20) x.h = x.h.slice(-20); }
      x.st = s; save(); render();
      msg(x.w + ' → 「' + ST[s] + '」' + (isEnd(x) && F.hide ? ' (완료·반려 숨기기가 켜져 있어 목록에서 숨겼어요)' : ''));
      focusIn(id, '.rt-st[data-s="' + s + '"]');
    } else if (b.classList.contains('rt-copy')){
      NDT.copy(nudge(x), { btn: b, fallbackParent: li });
    } else if (b.classList.contains('rt-edit')){
      editing = id; render(); var ed = root.querySelector('.rt-item.editing .rt-ew'); if (ed){ ed.focus(); ed.select(); }
    } else if (b.classList.contains('rt-esave')){ saveEdit(li); }
    else if (b.classList.contains('rt-ecancel')){ editing = null; render(); msg(''); focusIn(id, '.rt-edit'); }
    else if (b.classList.contains('rt-edel')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ L = L.filter(function(y){ return y.id !== id; }); editing = null; save(); render(); msg('지웠어요: ' + x.w); });
    }
  });
  function saveEdit(li){
    var x = find(li.getAttribute('data-id')); if (!x) return;
    var q = function(c){ return li.querySelector(c); };
    var w = clean(q('.rt-ew').value, MAXW), rq = q('.rt-erq').value, due = q('.rt-edue').value;
    if (!w){ msg('무엇을 요청했는지 적어 주세요.', true); q('.rt-ew').focus(); return; }
    if (!okDate(rq)){ msg('요청일을 골라 주세요.', true); q('.rt-erq').focus(); return; }
    if (due && !okDate(due)) due = '';
    if (due && due < rq){ msg('기한이 요청일보다 앞이에요. 날짜를 확인해 주세요.', true); q('.rt-edue').focus(); return; }
    x.w = w; x.p = clean(q('.rt-ep').value, MAXP); x.dir = q('.rt-edir').value === 'in' ? 'in' : 'out'; x.due = due; x.memo = clean(q('.rt-ememo').value, MAXM);
    if (x.h.length && x.h[0][1] === x.rq) x.h[0][1] = rq;   // 첫 기록(요청함)의 날짜도 요청일을 따라감
    x.rq = rq; x.ex = 0; editing = null; save(); render();
    msg('고쳤어요: ' + x.w); focusIn(x.id, '.rt-edit');
  }
  root.addEventListener('keydown', function(e){
    var li = e.target.closest ? e.target.closest('li.editing') : null; if (!li || e.isComposing) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); saveEdit(li); }
    else if (e.key === 'Escape'){ e.preventDefault(); var id = editing; editing = null; render(); focusIn(id, '.rt-edit'); }
  });
  el.fst.addEventListener('change', function(){ F.st = el.fst.value; save(); render(); });
  el.sort.addEventListener('change', function(){ F.sort = el.sort.value; save(); render(); });
  el.hide.addEventListener('change', function(){ F.hide = el.hide.checked; save(); render(); });
  el.exdel.addEventListener('click', function(){
    var n = L.filter(function(x){ return x.ex; }).length; L = L.filter(function(x){ return !x.ex; }); editing = null; save(); render();
    msg('예시 ' + n + '건을 지웠어요. 이제 내 건을 넣어 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)'); el.w.focus();
  });
  $('.rt-sample').addEventListener('click', function(){
    var b = this, own = L.filter(function(x){ return !x.ex; }).length;
    NDT.confirm2(b, own ? '한 번 더 누르면 내 건 ' + own + '개도 지워져요' : '한 번 더 누르면 예시로 바뀌어요', function(){
      L = sample(); F = { dir: '', st: '', sort: 'stall', hide: false }; editing = null; store.clear(); el.warn.hidden = true; render(); msg('예시로 되돌렸어요.');
    });
  });
  // 다른 탭에서 바꾸면 이 탭도 따라감(한쪽 저장이 다른 쪽에서 넣은 건을 덮어 지우지 않게)
  store.onChange(function(){
    L = load(); F = loadF();
    if (editing && !find(editing)) editing = null;
    if (!editing) render();
    msg('다른 탭에서 바꾼 내용을 불러왔어요.');
  });
  // 자정을 넘기면 「멈춘 지 N일」·기한 색을 다시 계산
  NDT.onNewDay(function(k, old){ if (!editing) render(); if (el.rq.value === old) el.rq.value = k; });
  setAddDir('out');
  render();
});
