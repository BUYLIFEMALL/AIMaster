/* 발표 리허설 타이머 — 실제로 쓰는 최소 기능판
   목표 시간·장(슬라이드) 수 → 「리허설 시작」 → 「다음 장」(버튼·스페이스·→·PageDown = 발표 클리커)마다 장별 걸린 시간 기록 · 전체 남은 시간
   끝나면 장별 막대(목표 시간 ÷ 장 수보다 긴 장 = 빨강) + 최근 리허설 3회 비교 · 설정과 기록은 내 브라우저에 저장 · 처음엔 예시 기록 2회
   하던 리허설(지금 장·장별 시간·멈춤)도 저장 — 새로고침하거나 폰이 탭을 다시 열어도 그 자리에서 이어짐(시계는 계속 흐름, 날짜가 바뀌면 버림)
   같은 도구를 다른 탭에도 열어 두면 그 탭에서 바꾼 내용을 따라감
   키는 이 판 안에 초점이 있을 때만 받는다(다른 카드·페이지 스크롤과 섞이지 않게). 시간은 언제나 NDT.now() 차이로 계산. */
NDT.register('presentation-timer', function(root, NDT){
  var store = NDT.store('presentation-timer');
  var MAXR = 3, WD = ['일', '월', '화', '수', '목', '금', '토'];
  var NEXT = { ' ': 1, Spacebar: 1, ArrowRight: 1, Right: 1, ArrowDown: 1, Down: 1, PageDown: 1 };
  var PREV = { ArrowLeft: 1, Left: 1, ArrowUp: 1, Up: 1, PageUp: 1 };

  function int(v, lo, hi, def){ v = Math.round(Number(v)); return isFinite(v) && v >= lo && v <= hi ? v : def; }
  function sec(ms){ return Math.floor(Math.max(0, ms) / 1000); }
  function mss(ms){ return NDT.fmt(ms).replace(/^0(\d:)/, '$1'); }            // 01:18 → 1:18
  function pad(n){ return String(n).padStart(2, '0'); }
  function sum(a){ var s = 0; a.forEach(function(v){ if (v) s += v; }); return s; }
  function dkey(d){ return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); }
  function when(t){
    var d = new Date(t), now = new Date(NDT.now()), y = new Date(NDT.now()), hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    y.setDate(y.getDate() - 1);
    if (dkey(d) === dkey(now)) return '오늘 ' + hm;
    if (dkey(d) === dkey(y)) return '어제 ' + hm;
    return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ') ' + hm;
  }
  // 예시: 10분 · 8장(장당 1:15) — 이틀 전 10:44(넘친 장 4) → 어제 9:14(넘친 장 2)
  function sample(){
    var now = NDT.now();
    function run(ago, s){ var d = new Date(now); d.setDate(d.getDate() - ago); d.setSeconds(0, 0); return { id: NDT.uid(), at: d.getTime(), min: 10, t: s.map(function(x){ return x * 1000; }), end: 'done', ex: 1 }; }
    return { min: 10, n: 8, runs: [run(1, [78, 62, 74, 88, 60, 68, 72, 52]), run(2, [95, 70, 88, 102, 66, 75, 90, 58])] };
  }
  function cleanRun(r){
    if (!r || !Array.isArray(r.t) || !r.t.length) return null;
    var t = r.t.slice(0, 60).map(function(v){ return v == null ? null : Math.min(Math.max(Number(v) || 0, 0), 36e6); });
    return { id: String(r.id || NDT.uid()).slice(0, 24), at: Number(r.at) || 0, min: int(r.min, 1, 180, 10), t: t, end: r.end === 'stop' ? 'stop' : 'done', ex: r.ex ? 1 : 0 };
  }
  // 하던 리허설: { cur, reached, t:[장별 ms], at(돌고 있으면 저장한 시각 · 멈춤이면 0), ts(저장한 시각) }
  function cleanLive(l, n){
    if (!l || typeof l !== 'object' || !Array.isArray(l.t) || l.t.length !== n) return null;
    var now = NDT.now(), ts = Number(l.ts) || 0;
    if (!ts || NDT.dayKey(ts) !== NDT.dayKey(now)) return null;                       // 다른 날 하던 리허설은 버림
    var c = int(l.cur, 0, n - 1, 0);
    return { cur: c, reached: Math.max(c, int(l.reached, 0, n - 1, 0)), t: l.t.map(function(v){ return Math.min(Math.max(Number(v) || 0, 0), 36e6); }),
      at: Math.min(Math.max(Number(l.at) || 0, 0), now) };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object') return sample();
    var runs = Array.isArray(s.runs) ? s.runs.map(cleanRun).filter(Boolean).slice(0, MAXR) : [];
    var n = int(s.n, 1, 60, 8);
    return { min: int(s.min, 1, 180, 10), n: n, runs: runs, live: cleanLive(s.live, n) };
  }
  function save(){
    var v = { min: D.min, n: D.n, runs: D.runs };
    if (phase !== 'ready'){
      var now = NDT.now(); if (phase === 'run'){ times[cur] += now - last; last = now; }
      v.live = { cur: cur, reached: reached, t: times.map(function(x){ return Math.round(x); }), at: phase === 'run' ? now : 0, ts: now };
    }
    store.set(v);
  }
  function stat(r){
    var n = r.t.length, goal = r.min * 60000, tgt = goal / n, tot = sum(r.t), over = 0, done = 0;
    r.t.forEach(function(v){ if (v != null){ done++; if (sec(v) > sec(tgt)) over++; } });
    return { n: n, goal: goal, tgt: tgt, tot: tot, over: over, done: done, diff: sec(tot) - sec(goal) };
  }
  function diffTxt(s){ return s.diff > 0 ? '목표보다 ' + mss(s.diff * 1000) + ' 넘음' : s.diff < 0 ? '목표보다 ' + mss(-s.diff * 1000) + ' 짧음' : '목표와 딱 맞음'; }
  function summary(r){ var s = stat(r); return '전체 ' + mss(s.tot) + ' · ' + diffTxt(s) + ' · 넘친 장 ' + s.over + '개'; }

  var D = load(), phase = 'ready', cur = 0, reached = 0, times = [], last = 0, stopTick = null, fresh = null, spaceGuard = false, keyOn = false, cmpOpen = false;
  root.classList.add('ndt-dark');
  root.innerHTML =
    '<div class="pt-wrap" tabindex="-1">' +
      '<div class="pt-top"><span class="pt-idx"></span><span class="pt-goal"></span></div>' +
      '<div class="pt-time" role="timer" aria-live="off">00:00</div>' +
      '<p class="pt-cap"></p>' +
      '<p class="pt-now" hidden><span>이 장</span> <b class="pt-nv">0:00</b> <span class="pt-nt"></span></p>' +
      '<div class="pt-cells" aria-hidden="true" hidden></div>' +
      '<p class="pt-state" aria-live="polite"></p>' +
      '<div class="pt-setup">' +
        '<label class="pt-f"><span class="ndt-k">목표 시간</span><span class="pt-fi"><input class="ndt-in pt-min" type="number" inputmode="numeric" min="1" max="180" step="1" aria-label="목표 시간(분)"><span>분</span></span></label>' +
        '<label class="pt-f"><span class="ndt-k">장(슬라이드) 수</span><span class="pt-fi"><input class="ndt-in pt-n" type="number" inputmode="numeric" min="1" max="60" step="1" aria-label="장(슬라이드) 수"><span>장</span></span></label>' +
      '</div>' +
      '<div class="pt-main">' +
        '<button type="button" class="ndt-btn pri pt-start">리허설 시작</button>' +
        '<button type="button" class="ndt-btn pri pt-next" aria-keyshortcuts="Space ArrowRight PageDown" hidden>다음 장 →</button>' +
        '<button type="button" class="ndt-btn pt-big">크게 보기</button>' +
      '</div>' +
      '<div class="pt-sub" hidden>' +
        '<button type="button" class="ndt-btn pt-prev" aria-keyshortcuts="ArrowLeft PageUp">← 이전 장</button>' +
        '<button type="button" class="ndt-btn pt-pause">잠깐 멈춤</button>' +
        '<button type="button" class="ndt-btn pt-end">끝내기</button>' +
      '</div>' +
      '<p class="pt-keys"></p>' +
      '<section class="pt-res" aria-label="장별 시간"></section>' +
      '<section class="pt-hist" aria-label="최근 리허설 비교"></section>' +
      '<div class="ndt-row pt-foot"><button type="button" class="ndt-btn sm ghost pt-sample">예시로 되돌리기</button></div>' +
      '<p class="ndt-muted pt-note">목표 시간과 리허설 기록(최근 ' + MAXR + '회)은 이 브라우저에만 저장돼요. 다음에 열어도 그대로입니다.</p>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { wrap: $('.pt-wrap'), idx: $('.pt-idx'), goal: $('.pt-goal'), time: $('.pt-time'), cap: $('.pt-cap'), now: $('.pt-now'), nv: $('.pt-nv'), nt: $('.pt-nt'),
    cells: $('.pt-cells'), state: $('.pt-state'), setup: $('.pt-setup'), min: $('.pt-min'), n: $('.pt-n'), start: $('.pt-start'), next: $('.pt-next'),
    sub: $('.pt-sub'), pause: $('.pt-pause'), end: $('.pt-end'), keys: $('.pt-keys'), res: $('.pt-res'), hist: $('.pt-hist'), foot: $('.pt-foot'), note: $('.pt-note') };

  function say(t){ el.state.textContent = t; }
  function focusWrap(){ try { el.wrap.focus({ preventScroll: true }); } catch(e){ el.wrap.focus(); } }
  // 「한 번 더」 확인을 미리 풀기 — 공통 런타임(confirm2)이 확인 중에 고정한 폭·바꾼 이름표도 함께 되돌림
  //   (안 되돌리면 다른 탭을 따라간 뒤 「끝내기」 단추 폭이 그 자리에서 굳어 크게 보기·화면 돌리기에서 어긋남)
  function disarm(b){
    if (b.dataset.ndtArm !== '1') return;
    b.dataset.ndtArm = ''; b.textContent = b.dataset.ndtLabel; b.classList.remove('ndt-arm');
    if (b.dataset.ndtW != null){ b.style.width = b.dataset.ndtW; delete b.dataset.ndtW; }
    if (b.dataset.ndtAria != null){ b.setAttribute('aria-label', b.dataset.ndtAria); delete b.dataset.ndtAria; }
  }
  function tick(){ var now = NDT.now(); if (phase === 'run') times[cur] += now - last; last = now; paint(); }
  function stopTicking(){ if (stopTick){ stopTick(); stopTick = null; } }

  function start(){
    times = []; for (var k = 0; k < D.n; k++) times.push(0);
    cur = 0; reached = 0; fresh = null; phase = 'run'; last = NDT.now();
    if (!stopTick) stopTick = NDT.every(200, tick);
    disarm(el.end); el.pause.textContent = '잠깐 멈춤';
    cellsHtml(); save();
    show(); say('1장 시작 — 「다음 장」 단추나 → 키로 넘겨요'); paint(); focusWrap();   // 리허설 중 안내 글은 폰(320px)에서도 한 줄 — 줄 수가 바뀌면 「다음 장」 단추가 위아래로 움직여 연달아 누를 때 빗나감
  }
  function next(){
    if (phase === 'ready') return;
    tick();
    if (phase === 'pause'){ phase = 'run'; last = NDT.now(); el.pause.textContent = '잠깐 멈춤'; }
    if (cur >= D.n - 1){ finish('done'); return; }
    cur++; if (cur > reached) reached = cur; save();
    say((cur + 1) + '장' + (cur === D.n - 1 ? ' · 마지막 장이에요' : '')); paint();
  }
  function prev(){
    if (phase === 'ready' || cur === 0) return;
    tick(); cur--; save(); say((cur + 1) + '장으로 돌아감 — 시간은 이 장에 더해져요'); paint();
  }
  function pause(){
    if (phase === 'ready') return;
    tick(); phase = phase === 'run' ? 'pause' : 'run'; last = NDT.now(); save();
    el.pause.textContent = phase === 'pause' ? '이어서' : '잠깐 멈춤';
    say(phase === 'pause' ? '잠깐 멈춤 — 시간이 흐르지 않아요' : '이어서 진행'); paint();
  }
  function finish(how){
    tick(); stopTicking(); phase = 'ready'; el.pause.textContent = '잠깐 멈춤';
    if (sum(times) < 3000){ fresh = null; save(); show(); say('3초도 안 돼서 기록하지 않았어요.'); paint(); focusWrap(); return; }
    var r = { id: NDT.uid(), at: NDT.now(), min: D.min, t: times.map(function(v, k){ return k <= reached ? Math.round(v) : null; }), end: how, ex: 0 };
    D.runs = D.runs.filter(function(x){ return !x.ex; }); D.runs.unshift(r); D.runs = D.runs.slice(0, MAXR);
    fresh = r.id; save(); show(); say('리허설 끝 — ' + summary(r)); paint(); focusWrap();
  }

  function cellsHtml(){ el.cells.innerHTML = times.map(function(v, k){ return '<i title="' + (k + 1) + '장"></i>'; }).join(''); }
  // 저장된 상태(D + 하던 리허설)를 화면에 — 처음 열 때 · 다른 탭에서 바뀌었을 때
  function restore(){
    var L = D.live; delete D.live;
    stopTicking(); phase = 'ready'; fresh = null; disarm(el.end);
    if (L){
      var now = NDT.now();
      times = L.t.slice(); cur = L.cur; reached = L.reached; phase = L.at ? 'run' : 'pause';
      if (L.at) times[cur] += now - L.at;   // 닫혀 있던 동안에도 리허설 시계는 흘렀음
      last = now; stopTick = NDT.every(200, tick); cellsHtml();
    }
    el.pause.textContent = phase === 'pause' ? '이어서' : '잠깐 멈춤';
    show(); paint();
    return !!L;
  }
  function show(){
    var live = phase !== 'ready';
    el.setup.hidden = live; el.start.hidden = live; el.next.hidden = !live; el.sub.hidden = !live; el.now.hidden = !live; el.cells.hidden = !live;
    el.res.hidden = live; el.hist.hidden = live; el.foot.hidden = live; el.note.hidden = live;
    el.start.textContent = fresh ? '다시 리허설' : '리허설 시작';
    root.classList.toggle('pt-live', live);
    if (!live){ el.min.value = D.min; el.n.value = D.n; renderRes(); renderHist(); }
    keysHint();
  }
  function keysHint(){
    var off = phase !== 'ready' && !keyOn;
    el.keys.textContent = phase === 'ready' ? '리허설 중에는 스페이스·→·PageDown 키(발표 클리커)로도 넘겨요.'
      : off ? '타이머 화면을 한 번 누르면 키보드·클리커로 넘길 수 있어요.' : '스페이스·→·PageDown = 다음\u00A0장 · ←·PageUp = 이전\u00A0장';
    el.keys.classList.toggle('pt-koff', off);
  }
  function paint(){
    var goal = D.min * 60000;
    if (phase === 'ready'){
      root.classList.remove('pt-over');
      var fr = fresh && D.runs[0] && D.runs[0].id === fresh ? D.runs[0] : null;
      el.idx.textContent = fr ? '리허설 끝' : '리허설 준비';
      el.goal.textContent = D.n + '장 · 장당 약 ' + mss(goal / D.n);
      el.time.textContent = fr ? NDT.fmt(sum(fr.t)) : NDT.fmt(goal);
      el.cap.textContent = fr ? '이번 리허설 전체 시간 (목표 ' + mss(fr.min * 60000) + ')' : '목표 시간';
      return;
    }
    var spent = sum(times), rem = goal - spent, tgt = goal / D.n, ct = times[cur];
    root.classList.toggle('pt-over', rem <= 0);
    el.idx.textContent = (cur + 1) + ' / ' + D.n + '장' + (phase === 'pause' ? ' · 멈춤' : '');
    el.goal.textContent = '목표 ' + mss(goal) + ' · 지난 ' + mss(spent);
    el.time.textContent = rem > 0 ? NDT.fmtCeil(rem) : '+' + NDT.fmt(-rem);
    el.cap.textContent = rem > 0 ? '전체 남은 시간' : '목표 시간을 넘겼어요 — 넘긴 시간';
    el.nv.textContent = mss(ct); el.nt.textContent = '/ 장당 목표 ' + mss(tgt);
    el.now.classList.toggle('over', sec(ct) > sec(tgt));
    var lastOne = cur >= D.n - 1, nl = lastOne ? '발표 끝 ■' : '다음 장 →';
    if (el.next.textContent !== nl) el.next.textContent = nl;
    var cs = el.cells.children;
    for (var k = 0; k < cs.length; k++){
      var c = (k === cur ? 'c' : k <= reached ? 'v' : '') + (k <= reached && sec(times[k]) > sec(tgt) ? ' o' : '');
      if (cs[k].className !== c) cs[k].className = c;
    }
  }

  function renderRes(){
    var r = D.runs[0];
    if (!r){ el.res.innerHTML = '<p class="pt-h">장별 시간</p><p class="ndt-muted">리허설을 한 번 끝까지 하면 장마다 걸린 시간이 막대로 나와요.</p>'; return; }
    var s = stat(r), mx = s.tgt;
    r.t.forEach(function(v){ if (v != null && v > mx) mx = v; });
    var sc = mx * 1.1, tl = (s.tgt / sc * 100).toFixed(1);
    var rows = r.t.map(function(v, k){
      var o = v != null && sec(v) > sec(s.tgt);
      return '<li class="' + (v == null ? 'skip' : o ? 'over' : '') + '"><span class="pt-rk">' + (k + 1) + '장</span>' +
        '<span class="pt-rb"><i style="width:' + (v == null ? 0 : Math.max(1, v / sc * 100)).toFixed(1) + '%"></i><b style="left:' + tl + '%"></b></span>' +
        '<span class="pt-rv">' + (v == null ? '안 함' : mss(v)) + (o ? ' <em>+' + mss((sec(v) - sec(s.tgt)) * 1000) + '</em>' : '') + '</span></li>';
    }).join('');
    el.res.innerHTML = '<p class="pt-h">장별 시간 <span>' + NDT.esc(when(r.at)) + ' 리허설' + (r.ex ? ' · 예시' : '') + '</span></p>' +
      '<p class="pt-sum"><b>' + mss(s.tot) + '</b> <span class="' + (s.diff > 0 ? 'over' : 'ok') + '">' + diffTxt(s) + '</span> · 목표보다 긴 장 <b class="' + (s.over ? 'over' : 'ok') + '">' + s.over + '개</b>' + (r.end === 'stop' ? ' · ' + s.done + '/' + s.n + '장에서 끝냄' : '') + '</p>' +
      '<ol class="pt-rows">' + rows + '</ol>' +
      '<p class="pt-leg"><span><i class="pt-lt"></i>세로선 = 장당 목표 ' + mss(s.tgt) + '</span><span><i class="pt-lo"></i>빨간 막대 = 목표보다 긴 장</span></p>';
  }
  function renderHist(){
    var head = '<p class="pt-h">최근 리허설 비교 <span>최근 ' + MAXR + '회까지 저장</span></p>';
    if (!D.runs.length){ el.hist.innerHTML = head + '<p class="ndt-muted">아직 기록이 없어요. 리허설을 하면 여기에 쌓여요.</p>'; return; }
    var mx = 0; D.runs.forEach(function(r){ mx = Math.max(mx, sum(r.t), r.min * 60000); });
    var sc = mx * 1.1;
    var items = D.runs.map(function(r){
      var s = stat(r), cls = s.diff > 0 ? 'over' : 'ok', w = when(r.at);
      return '<li data-id="' + NDT.esc(r.id) + '"><div class="pt-hl"><span class="pt-hw">' + NDT.esc(w) + (r.ex ? ' <small class="pt-tag">예시</small>' : '') + (r.id === fresh ? ' <small class="pt-tag new">방금</small>' : '') + '</span>' +
        '<button type="button" class="ndt-btn sm ghost pt-hdel" aria-label="' + NDT.esc(w) + ' 리허설 기록 지우기">✕</button></div>' +
        '<div class="pt-hb"><i class="' + cls + '" style="width:' + (s.tot / sc * 100).toFixed(1) + '%"></i><b style="left:' + (s.goal / sc * 100).toFixed(1) + '%"></b></div>' +
        '<p class="pt-hv"><b>' + mss(s.tot) + '</b> <span class="' + cls + '">' + diffTxt(s) + '</span> · 긴 장 ' + s.over + '개 · ' + r.min + '분 ' + s.n + '장' + (r.end === 'stop' ? ' · ' + s.done + '장에서 끝냄' : '') + '</p></li>';
    }).join('');
    el.hist.innerHTML = head + '<ul class="pt-hlist">' + items + '</ul>' + (D.runs.length > 1 ? cmpHtml() : '');
  }
  function cmpHtml(){
    var n = 0; D.runs.forEach(function(r){ n = Math.max(n, r.t.length); });
    var tg = D.runs.map(function(r){ return r.min * 60000 / r.t.length; });
    var th = D.runs.map(function(r){ return '<th scope="col">' + NDT.esc(when(r.at)) + (r.ex ? '<br><small>예시</small>' : '') + '</th>'; }).join('');
    var body = '';
    for (var k = 0; k < n; k++){
      body += '<tr><th scope="row">' + (k + 1) + '장</th>' + D.runs.map(function(r, j){
        var v = r.t[k];
        return v == null ? '<td class="na">–</td>' : '<td class="' + (sec(v) > sec(tg[j]) ? 'over' : '') + '">' + mss(v) + '</td>';
      }).join('') + '</tr>';
    }
    body += '<tr class="pt-tot"><th scope="row">전체</th>' + D.runs.map(function(r){ return '<td>' + mss(sum(r.t)) + '</td>'; }).join('') + '</tr>';
    return '<details class="pt-cmp"' + (cmpOpen ? ' open' : '') + '><summary>장별로 나란히 비교</summary><div class="pt-tw"><table><thead><tr><th scope="col">장</th>' + th + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="ndt-muted">빨간 숫자 = 그 리허설의 장당 목표보다 긴 장</p></details>';
  }

  // 버튼
  el.start.addEventListener('click', start);
  el.next.addEventListener('click', next);
  $('.pt-prev').addEventListener('click', prev);
  el.pause.addEventListener('click', pause);
  el.end.addEventListener('click', function(){
    var b = this;
    if (b.dataset.ndtArm !== '1') say('한 번 더 누르면 여기서 끝내고 기록해요.');
    NDT.confirm2(b, '한 번 더', function(){ finish('stop'); });
  });
  $('.pt-big').addEventListener('click', function(){ var b = this; NDT.big(root, function(on){ b.textContent = on ? '작게 보기' : '크게 보기'; }); });
  // 설정: 고치는 즉시 저장(맞지 않는 값은 무시하고, 칸을 떠날 때 마지막 맞는 값으로 되돌림)
  el.min.addEventListener('input', function(){ var v = int(el.min.value, 1, 180, 0); if (v){ D.min = v; fresh = null; save(); paint(); } });
  el.n.addEventListener('input', function(){ var v = int(el.n.value, 1, 60, 0); if (v){ D.n = v; fresh = null; save(); paint(); } });
  el.min.addEventListener('change', function(){ el.min.value = D.min; });
  el.n.addEventListener('change', function(){ el.n.value = D.n; });
  el.hist.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.pt-hdel') : null; if (!b) return;
    var id = b.closest('li').getAttribute('data-id'), w = b.closest('li').querySelector('.pt-hw');
    NDT.confirm2(b, '한 번 더', function(){
      D.runs = D.runs.filter(function(r){ return r.id !== id; }); if (fresh === id) fresh = null;
      save(); renderRes(); renderHist(); paint(); el.start.textContent = fresh ? '다시 리허설' : '리허설 시작'; say('리허설 기록 하나를 지웠어요.'); focusWrap();
    });
    // 화면 읽기: 확인 중엔 무엇을 지우는지까지(풀리면 공통 런타임이 원래 이름표로 되돌림)
    if (b.dataset.ndtArm === '1') b.setAttribute('aria-label', '한 번 더 누르면 ' + (w ? w.firstChild.textContent.trim() : '이') + ' 리허설 기록을 지워요');
  });
  el.hist.addEventListener('toggle', function(e){ if (e.target.classList && e.target.classList.contains('pt-cmp')) cmpOpen = e.target.open; }, true);
  $('.pt-sample').addEventListener('click', function(){
    var b = this;
    NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ stopTicking(); phase = 'ready'; D = sample(); fresh = null; store.clear(); show(); say('예시로 되돌렸어요.'); paint(); });
  });

  // 키보드·발표 클리커 — 이 판 안에 초점이 있을 때만(입력 칸에서는 무시). 길게 눌러도 한 장씩만.
  root.addEventListener('keydown', function(e){
    if (phase === 'ready' || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (NEXT[e.key]){ e.preventDefault(); if (e.key === ' ' || e.key === 'Spacebar') spaceGuard = true; if (!e.repeat) next(); }
    else if (PREV[e.key]){ e.preventDefault(); if (!e.repeat) prev(); }
  });
  // 스페이스를 뗄 때 초점 있는 버튼이 눌리지 않게(다음 장 + 버튼 눌림이 겹치지 않도록)
  root.addEventListener('keyup', function(e){ if (spaceGuard && (e.key === ' ' || e.key === 'Spacebar')){ e.preventDefault(); spaceGuard = false; } });
  root.addEventListener('focusin', function(){ if (!keyOn){ keyOn = true; keysHint(); } });
  root.addEventListener('focusout', function(e){ if (!e.relatedTarget || !root.contains(e.relatedTarget)){ keyOn = false; keysHint(); } });
  document.addEventListener('visibilitychange', function(){ if (phase === 'run') tick(); });

  // 같은 도구를 연 다른 탭에서 바꾼 내용(설정·리허설·기록)을 따라감
  store.onChange(function(){ D = load(); var lv = restore(); say(lv ? '다른 탭의 리허설을 따라가요 — ' + (cur + 1) + '장' : '다른 탭에서 바꾼 내용을 불러왔어요.'); });

  // (키를 쓰려면 타이머 화면을 한 번 누르라는 안내는 아래 노란 글 .pt-keys 가 맡음)
  if (restore()) say(phase === 'run' ? '하던 리허설을 이어서 재요 — ' + (cur + 1) + '장' : '멈춘 리허설이 있어요 — 「이어서」로 ' + (cur + 1) + '장부터');
  else say('목표 시간과 장 수를 정하고 「리허설 시작」을 누르세요.');
  // 색 바뀜 효과는 처음 그린 뒤부터 — 페이지를 열 때 카드가 흰색→어두운색으로 번지듯 바뀌지 않게
  void root.offsetWidth; root.classList.add('pt-anim');
});
