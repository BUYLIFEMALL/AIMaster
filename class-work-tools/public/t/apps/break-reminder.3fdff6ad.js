/* 휴식 알림 — 실제로 쓰는 최소 기능판
   간격(30·45·60분·직접 입력) 고르고 시작 → 남은 시간 · 시간이 되면 화면 알림 + 소리(켜고 끄기) + 할 일 한 가지(차례로)
   「쉬었어요」 → 다음 간격 바로 시작 · 오늘 쉰 횟수는 내 브라우저에 저장(날짜가 바뀌면 새로) · 새로고침해도 돌던 알림은 이어서
   시간은 늘 실제 시각 차이(NDT.now)로 셈 · 알림 소리는 시작할 때 미리 예약해 두어, 다른 창을 보고 있어도 제시간에 울림
   (브라우저는 숨은 탭의 타이머를 최대 1분까지 늦추지만, 미리 예약한 소리는 늦지 않음)
   새로고침 뒤엔 브라우저 규칙상 한 번 눌러야 소리가 다시 켜짐 → 그동안은 상태 줄에 「카드를 한 번 눌러 주세요」
   탭을 켜 둔 채 자정을 넘기면 아무것도 안 눌러도 「오늘 쉰 횟수」가 새 날짜로 바뀜 */
NDT.register('break-reminder', function(root, NDT){
  var store = NDT.store('break-reminder');
  var DEF = { m: 45, snd: true }, CHIPS = [30, 45, 60], MAXM = 240;
  var ACTS = [
    { t: '스트레칭', d: '자리에서 일어나 어깨를 뒤로 크게 다섯 번 돌리고, 목을 양옆으로 천천히 기울여 10초씩 버텨 주세요.' },
    { t: '눈 쉬기', d: '화면에서 눈을 떼고 창밖처럼 먼 곳을 20초 동안 바라보세요. 눈을 천천히 몇 번 깜빡여 주세요.' },
    { t: '물 마시기', d: '일어나서 물 한 컵을 마시고 오세요. 걸어갔다 오는 것도 쉬는 거예요.' }
  ];

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function dayKey(t){ var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function clock(t){ var d = new Date(t), h = d.getHours(); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + pad(d.getMinutes()); }
  function int(v, lo, hi, def){ v = Math.round(Number(v)); return v >= lo && v <= hi ? v : def; }
  function pos(v){ v = Number(v); return isFinite(v) && v > 0 ? v : 0; }

  // 저장 모양: { set:{m,snd}, day:{d,n}, i, run:{used,at,rang} }
  //   i = 다음에 권할 할 일 번호 · run.used = 이번 간격에서 이미 흐른 시간(돌고 있는 구간 제외)
  //   run.at = 지금 구간 시작 시각(멈춤이면 0) · run.rang = 이번 간격의 알림을 이미 울렸는지
  function load(){
    var s = store.get(null) || {}, st = s.set || {}, dy = s.day || {}, r = s.run || {}, now = NDT.now();
    var o = {
      set: { m: int(st.m, 1, MAXM, DEF.m), snd: st.snd !== false },
      day: { d: typeof dy.d === 'string' ? dy.d : '', n: Math.min(999, Math.floor(pos(dy.n))) },
      i: Math.floor(pos(s.i)) % ACTS.length,
      run: { used: pos(r.used), at: Math.min(pos(r.at), now), rang: !!r.rang }
    };
    // 어제 울릴 차례였던 알림은 접고 처음부터
    var dueAt = o.run.at + o.set.m * 60000 - o.run.used;
    if (o.run.at && now >= dueAt && dayKey(dueAt) !== dayKey(now)) o.run = { used: 0, at: 0, rang: false };
    return o;
  }
  var S = load(), stopLoop = null;
  var lastJson = '';
  function save(){ store.set(S); lastJson = JSON.stringify(S); }

  root.classList.add('ndt-dark');
  root.innerHTML =
    '<div class="br-top"><span class="br-k">다음 휴식까지</span>' +
      '<label class="br-sndl"><input type="checkbox" class="br-snd"> 소리 알림</label></div>' +
    '<div class="br-alert" role="alert"></div>' +
    '<div class="br-time" role="timer" aria-live="off">45:00</div>' +
    '<div class="br-state" aria-live="polite"></div>' +
    '<div class="br-bar" aria-hidden="true"><div class="br-fill"></div></div>' +
    '<div class="br-ivl" role="group" aria-label="알림 간격">' +
      CHIPS.map(function(m){ return '<button type="button" class="br-chip" data-m="' + m + '" aria-pressed="false">' + m + '분</button>'; }).join('') +
      '<label class="br-own">직접 <input class="ndt-in br-min" type="number" inputmode="numeric" min="1" max="240" aria-label="알림 간격(분) 직접 입력"> 분</label>' +
    '</div>' +
    '<div class="br-btns">' +
      '<button type="button" class="ndt-btn pri br-go">시작</button>' +
      '<button type="button" class="ndt-btn br-reset" title="알림을 멈추고 처음 간격으로 되돌려요">처음부터</button>' +
    '</div>' +
    '<div class="br-foot">' +
      '<p class="br-today"><span class="br-tk">오늘 쉰 횟수</span> <b class="br-n">0번</b><span class="br-dots" aria-hidden="true"></span></p>' +
      '<div class="br-order"><span class="br-ok">할 일 차례</span><ol class="br-acts"></ol></div>' +
      '<div class="ndt-row br-erow ndt-noprint"><button type="button" class="ndt-btn sm ghost br-sample">예시로 되돌리기</button><button type="button" class="ndt-btn sm ghost br-clear">오늘 기록 지우기</button></div>' +
      '<p class="ndt-muted">「쉬었어요」를 누를 때마다 할 일이 차례로 바뀌어요. 설정과 기록은 이 브라우저에만 저장되고, 날짜가 바뀌면 새로 시작해요.</p>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { k: $('.br-k'), snd: $('.br-snd'), alert: $('.br-alert'), time: $('.br-time'), state: $('.br-state'), fill: $('.br-fill'),
    ivl: $('.br-ivl'), min: $('.br-min'), go: $('.br-go'), reset: $('.br-reset'), n: $('.br-n'), dots: $('.br-dots'), acts: $('.br-acts') };

  // ── 소리: 알림 시각에 맞춰 미리 예약(다른 창을 보고 있어도 제시간에) ──
  var au = { ctx: null, nodes: [], at: 0, na: false }, NOTES = [[660, 0, .2], [880, .26, .2], [990, .52, .34]];
  function unlock(){ // 버튼을 누를 때만 부름(브라우저는 사용자가 누른 뒤에만 소리를 허락함)
    if (!S.set.snd) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!au.ctx) au.ctx = new AC();
      if (au.ctx.state === 'suspended' && au.ctx.resume){ var pr = au.ctx.resume(); if (pr && pr.catch) pr.catch(function(){}); }
    } catch(e){ au.ctx = null; }
  }
  function auCancel(){ // 아직 울리지 않은 예약만 취소(울리는 중인 소리는 끝까지)
    var now = au.ctx ? au.ctx.currentTime : 0;
    au.nodes.forEach(function(x){ if (x.t > now + 0.02){ try { x.o.stop(); } catch(e){} try { x.o.disconnect(); } catch(e){} } });
    au.nodes = []; au.at = 0;
  }
  function chime(delayMs){ // delayMs 뒤에 알림음 두 번
    auCancel();
    var c = au.ctx; if (!c) return false;
    try {
      var t0 = c.currentTime + Math.max(0, delayMs) / 1000 + 0.05;
      [0, 1.3].forEach(function(off){
        NOTES.forEach(function(s){
          var o = c.createOscillator(), g = c.createGain(), t = t0 + off + s[1];
          o.type = 'sine'; o.frequency.value = s[0];
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + s[2]);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + s[2] + 0.05);
          au.nodes.push({ o: o, t: t });
        });
      });
      au.at = t0; return true;
    } catch(e){ return false; }
  }
  function arm(now){ var left = plan() - elapsed(now); if (S.run.at && S.set.snd && au.ctx && left > 0) chime(left); else auCancel(); }
  function ring(){ // 알림 시각: 예약한 소리가 이미 울렸으면 그대로, 아니면 지금 울림
    if (!S.set.snd) return;
    var c = au.ctx;
    if (c && au.at && c.state === 'running' && c.currentTime >= au.at - 0.3){ au.at = 0; return; }
    if (!(c && c.state === 'running' && chime(0))) NDT.beep('end');
  }

  // ── 시간 ──
  function plan(){ return S.set.m * 60000; }
  function elapsed(now){ return S.run.used + (S.run.at ? now - S.run.at : 0); }
  function today(now){ var k = dayKey(now); if (S.day.d !== k){ S.day = { d: k, n: 0 }; save(); } }
  function loop(on){
    if (on && !stopLoop) stopLoop = NDT.every(250, function(){ tick(false); });
    if (!on && stopLoop){ stopLoop(); stopLoop = null; }
  }
  function tick(quiet){
    var now = NDT.now(); today(now);
    if (S.run.at){
      var due = elapsed(now) >= plan();
      if (due && !S.run.rang){ S.run.rang = true; save(); if (!quiet) ring(); }
      else if (!due && S.run.rang){ S.run.rang = false; save(); }        // 간격을 늘려 다시 기다리는 경우
    }
    paint(now);
  }

  // ── 화면 ──
  var lastAlert = null;
  function txt(node, t){ if (node.textContent !== t) node.textContent = t; }
  function paint(now){
    now = now || NDT.now();
    var p = plan(), e = elapsed(now), run = !!S.run.at, due = run && e >= p, a = ACTS[S.i];
    root.classList.toggle('br-due', due); root.classList.toggle('br-run', run && !due);
    txt(el.k, due ? '알림 뒤 지난 시간' : '다음 휴식까지');
    txt(el.time, due ? '+' + NDT.fmt(e - p) : NDT.fmtCeil(p - e));
    el.fill.style.width = (due ? 100 : Math.min(100, e / p * 100)) + '%';
    txt(el.state, due ? '쉬고 나서 「쉬었어요」를 누르면 다음 ' + S.set.m + '분이 바로 시작돼요'
      : run ? '일하는 중 · ' + clock(now + p - e) + '에 알려 드려요' + (!S.set.snd ? ' (소리 꺼짐)' : !au.at && !au.na ? ' · 알림 소리를 켜려면 카드를 한 번 눌러 주세요' : '')
      : e > 0 ? '멈춤 · 「이어서」를 누르면 계속해요'
      : '「시작」을 누르면 ' + S.set.m + '분 뒤에 알려 드려요');
    txt(el.go, due ? '쉬었어요' : run ? '멈춤' : e > 0 ? '이어서' : '시작');
    el.reset.disabled = !(run || e > 0);
    var al = due ? '<p class="br-ak">쉴 시간이에요!</p><p class="br-act"><span>이번 할 일</span><b>' + NDT.esc(a.t) + '</b></p><p class="br-how">' + NDT.esc(a.d) + '</p>' : '';
    if (al !== lastAlert){ lastAlert = al; el.alert.innerHTML = al; }
    Array.prototype.forEach.call(el.ivl.querySelectorAll('.br-chip'), function(b){
      var on = Number(b.getAttribute('data-m')) === S.set.m ? 'true' : 'false';
      if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
    });
    txt(el.n, S.day.n + '번');
    var k = Math.min(S.day.n, 12), dots = new Array(k + 1).join('<i></i>') + (S.day.n > 12 ? '<span>+' + (S.day.n - 12) + '</span>' : '');
    if (el.dots.innerHTML !== dots) el.dots.innerHTML = dots;
    var acts = ACTS.map(function(x, j){ return '<li' + (j === S.i ? ' class="cur" aria-current="step"' : '') + '>' + NDT.esc(x.t) + '</li>'; }).join('');
    if (el.acts.innerHTML !== acts) el.acts.innerHTML = acts;
  }
  // keep = 다른 탭을 따라갈 때: 지금 고치고 있는(초점이 있는) 분 칸은 덮어쓰지 않음
  function fill(keep){ if (!keep || document.activeElement !== el.min) el.min.value = S.set.m; el.snd.checked = S.set.snd; }

  // ── 버튼 ──
  el.go.addEventListener('click', function(){
    var now = NDT.now(); today(now); unlock();
    var e = elapsed(now);
    if (S.run.at && e >= plan()){                                     // 쉬었어요 → 오늘 +1, 다음 할 일, 다음 간격 바로 시작
      S.day.n = Math.min(999, S.day.n + 1); S.i = (S.i + 1) % ACTS.length;
      S.run = { used: 0, at: now, rang: false }; loop(true); arm(now);
    } else if (S.run.at){ S.run.used = e; S.run.at = 0; loop(false); auCancel(); }   // 멈춤
    else { S.run.at = now; S.run.rang = false; loop(true); arm(now); }               // 시작·이어서
    save(); tick(false);
  });
  el.reset.addEventListener('click', function(){
    loop(false); auCancel(); S.run = { used: 0, at: 0, rang: false }; save(); paint();
  });
  // 간격 고르기: 칸에 치는 동안은 바로 반영하되, 돌고 있는 간격이 그 숫자 때문에 «바로 울리는» 경우엔
  // 칸을 벗어날 때(change)까지 기다림 — 예: 45→20 으로 고치려고 「2」만 친 순간 울리지 않게
  function setMin(v, commit){
    var now = NDT.now();
    if (!(v >= 1 && v <= MAXM)){ if (commit) fill(); return; }
    if (!commit && S.run.at && v * 60000 <= elapsed(now) + 1000) return;
    if (S.set.m !== v){ S.set.m = v; save(); arm(now); tick(false); }
    if (commit) fill();
  }
  el.ivl.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.br-chip') : null; if (!b) return;
    setMin(Number(b.getAttribute('data-m')), true);
  });
  el.min.addEventListener('input', function(){ setMin(Math.round(Number(el.min.value)), false); });
  el.min.addEventListener('change', function(){ setMin(Math.round(Number(el.min.value)), true); });
  el.snd.addEventListener('change', function(){
    S.set.snd = el.snd.checked; save();
    if (S.set.snd){ unlock(); NDT.beep('tick'); }
    arm(NDT.now()); paint();
  });
  $('.br-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 45분으로', function(){
      loop(false); auCancel();
      S.set = { m: DEF.m, snd: DEF.snd }; S.i = 0; S.run = { used: 0, at: 0, rang: false };
      save(); fill(); paint();
    });
  });
  $('.br-clear').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 지워요', function(){ S.day = { d: dayKey(NDT.now()), n: 0 }; save(); paint(); });
  });
  // 새로고침 뒤 돌던 알림: 카드를 한 번 누르면 소리 예약을 다시 걸어 둠
  function rearm(){ if (S.set.snd && S.run.at && !au.at && elapsed(NDT.now()) < plan()){ unlock(); arm(NDT.now()); if (!au.ctx) au.na = true; paint(); } }
  root.addEventListener('click', rearm);
  root.addEventListener('keydown', rearm);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) tick(false); });
  // 같은 도구를 다른 탭에도 열어 둔 경우: 그 탭에서 바꾼 내용(시작·멈춤·설정·기록)을 따라감 — 저장된 글이 내가 마지막에 쓴 것과 다를 때만
  window.addEventListener('storage', function(){
    var j = JSON.stringify(store.get(null)); if (j === lastJson) return;
    lastJson = j; S = load(); loop(!!S.run.at); arm(NDT.now()); fill(true); tick(true);
  });

  // 켜 둔 채 자정을 넘기면: 오늘 기록을 새 날짜로 + 어제 울린 채 둔 알림은 접고 처음부터(새로고침했을 때와 같게)
  NDT.onNewDay(function(){
    var now = NDT.now(), dueAt = S.run.at + plan() - S.run.used;
    if (S.run.at && now >= dueAt && dayKey(dueAt) !== dayKey(now)){ loop(false); auCancel(); S.run = { used: 0, at: 0, rang: false }; save(); }
    tick(true);
  });

  lastJson = JSON.stringify(store.get(null));
  fill(); tick(true); if (S.run.at) loop(true);
  // 색 바뀜 효과는 처음 그린 뒤부터 — 페이지를 열 때 카드가 흰색→어두운색으로 번지듯 바뀌지 않게
  void root.offsetWidth; root.classList.add('br-anim');
});
