/* 집중 타이머 — 실제로 쓰는 최소 기능판
   25분 집중·5분 휴식(분 바꾸기) · 시작·멈춤·건너뛰기·처음부터 · 끝나면 화면 알림(+소리를 켜 두면 소리)
   오늘 집중 횟수·집중한 시간은 내 브라우저에 저장(날짜가 바뀌면 새로) · 새로고침해도 돌던 타이머는 이어서
   시간은 늘 실제 시각 차이(NDT.now)로 셈 · 끝 소리는 시작할 때 미리 예약해 두어, 다른 창을 보고 있어도 제시간에 울림
   (브라우저는 숨은 탭의 타이머를 최대 1분까지 늦추지만, 미리 예약한 소리는 늦지 않음)
   새로고침 뒤엔 브라우저 규칙상 한 번 눌러야 소리가 다시 켜짐 → 그동안은 상태 줄에 「카드를 한 번 눌러 주세요」
   탭을 켜 둔 채 자정을 넘기면 아무것도 안 눌러도 「오늘 집중」이 새 날짜로 바뀜 */
NDT.register('focus-timer', function(root, NDT){
  var store = NDT.store('focus-timer');
  var DEF = { f: 25, b: 5, snd: true }, NAME = { f: '집중', b: '휴식' }, MAXM = { f: 180, b: 60 };

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function dayKey(t){ var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayStart(t){ var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function clock(t){ var d = new Date(t), h = d.getHours(); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + pad(d.getMinutes()); }
  function int(v, lo, hi, def){ v = Math.round(Number(v)); return v >= lo && v <= hi ? v : def; }
  function pos(v){ v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function hm(ms){ var m = Math.floor(ms / 60000), h = Math.floor(m / 60); return h ? h + '시간' + (m % 60 ? ' ' + m % 60 + '분' : '') : m + '분'; }

  // 저장 모양: { set:{f,b,snd}, day:{d,n,ms}, run:{ph,used,at,note,end} }
  //   run.used = 이번 단계에서 이미 흐른 시간(돌고 있는 구간 제외) · run.at = 지금 구간 시작 시각(멈춤이면 0)
  //   run.note = 방금 끝난 단계('f'|'b') — 화면 알림을 띄움 · run.end = 그 단계가 끝난 시각
  function load(){
    var s = store.get(null) || {}, st = s.set || {}, dy = s.day || {}, r = s.run || {}, now = NDT.now();
    var o = {
      set: { f: int(st.f, 1, MAXM.f, DEF.f), b: int(st.b, 1, MAXM.b, DEF.b), snd: st.snd !== false },
      day: { d: typeof dy.d === 'string' ? dy.d : '', n: Math.min(999, Math.floor(pos(dy.n))), ms: Math.min(864e5, pos(dy.ms)) },
      run: { ph: r.ph === 'b' ? 'b' : 'f', used: pos(r.used), at: Math.min(pos(r.at), now), note: r.note === 'f' || r.note === 'b' ? r.note : '', end: pos(r.end) }
    };
    if (o.run.note && dayKey(o.run.end) !== dayKey(now)) o.run.note = '';
    return o;
  }
  var S = load(), msg = '', stopLoop = null;
  var lastJson = '';
  function save(){ store.set(S); lastJson = JSON.stringify(S); }

  root.classList.add('ndt-dark');
  root.innerHTML =
    '<div class="ft-top"><span class="ft-ph"></span>' +
      '<label class="ft-sndl"><input type="checkbox" class="ft-snd"> 소리 알림</label></div>' +
    '<div class="ft-alert" role="alert"></div>' +
    '<div class="ft-time" role="timer" aria-live="off">25:00</div>' +
    '<div class="ft-state" aria-live="polite"></div>' +
    '<div class="ft-bar" aria-hidden="true"><div class="ft-fill"></div></div>' +
    '<div class="ft-btns">' +
      '<button type="button" class="ndt-btn pri ft-go">집중 시작</button>' +
      '<button type="button" class="ndt-btn ft-skip" title="지금 단계를 끝내고 다음 단계(집중·휴식)로 넘어가요">건너뛰기</button>' +
      '<button type="button" class="ndt-btn ft-reset" title="지금 단계를 처음 시간으로 되돌려요">처음부터</button>' +
    '</div>' +
    '<div class="ft-foot">' +
      '<p class="ft-today"><span class="ft-tk">오늘 집중</span> <b class="ft-n">0번</b><span class="ft-sep" aria-hidden="true">·</span><b class="ft-ms">0분</b><span class="ft-dots" aria-hidden="true"></span></p>' +
      '<div class="ft-set">' +
        '<label class="ft-lab">집중 <input class="ndt-in ft-f" type="number" inputmode="numeric" min="1" max="180" aria-label="집중 시간(분)"> 분</label>' +
        '<label class="ft-lab">휴식 <input class="ndt-in ft-b" type="number" inputmode="numeric" min="1" max="60" aria-label="휴식 시간(분)"> 분</label>' +
      '</div>' +
      '<div class="ndt-row ft-erow ndt-noprint"><button type="button" class="ndt-btn sm ghost ft-sample">예시로 되돌리기</button><button type="button" class="ndt-btn sm ghost ft-clear">오늘 기록 지우기</button></div>' +
      '<p class="ndt-muted">횟수는 끝까지 마친 집중만 셉니다(건너뛰면 시간만 더해요). 설정과 기록은 이 브라우저에만 저장되고, 날짜가 바뀌면 새로 시작해요.</p>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ph: $('.ft-ph'), snd: $('.ft-snd'), alert: $('.ft-alert'), time: $('.ft-time'), state: $('.ft-state'), fill: $('.ft-fill'),
    go: $('.ft-go'), skip: $('.ft-skip'), reset: $('.ft-reset'), n: $('.ft-n'), ms: $('.ft-ms'), dots: $('.ft-dots'), f: $('.ft-f'), b: $('.ft-b') };

  // ── 소리: 끝나는 순간에 맞춰 미리 예약(다른 창을 보고 있어도 제시간에) ──
  var au = { ctx: null, nodes: [], at: 0, na: false }, NOTES = [[880, 0, .18], [660, .22, .18], [880, .44, .3]];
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
  function chime(delayMs){ // delayMs 뒤에 끝 알림음 두 번
    auCancel();
    var c = au.ctx; if (!c) return false;
    try {
      var t0 = c.currentTime + Math.max(0, delayMs) / 1000 + 0.05;
      [0, 1.2].forEach(function(off){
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
  function arm(now){ if (S.run.at && S.set.snd && au.ctx) chime(plan(S.run.ph) - elapsed(now)); else auCancel(); }
  function ring(){ // 단계가 끝났을 때: 예약한 소리가 이미 울렸으면 그대로, 아니면 지금 울림
    if (!S.set.snd) return;
    var c = au.ctx;
    if (c && au.at && c.state === 'running' && c.currentTime >= au.at - 0.3){ au.at = 0; return; }
    if (!(c && c.state === 'running' && chime(0))) NDT.beep('end');
  }

  // ── 시간 ──
  function plan(ph){ return (ph === 'b' ? S.set.b : S.set.f) * 60000; }
  function elapsed(now){ return S.run.used + (S.run.at ? now - S.run.at : 0); }
  function today(now){ var k = dayKey(now); if (S.day.d !== k){ S.day = { d: k, n: 0, ms: 0 }; save(); } }
  function credit(from, to){ // 집중한 시간을 오늘 기록에 더함(자정 전 부분은 빼고)
    if (dayKey(to) !== S.day.d) return;
    var a = Math.max(from, dayStart(to)); if (to > a) S.day.ms = Math.min(864e5, S.day.ms + (to - a));
  }
  function closeSeg(now){ // 돌던 구간을 닫음(집중이면 시간을 기록)
    if (!S.run.at) return;
    if (S.run.ph === 'f') credit(S.run.at, now);
    S.run.used += now - S.run.at; S.run.at = 0;
  }
  function loop(on){
    if (on && !stopLoop) stopLoop = NDT.every(250, function(){ tick(false); });
    if (!on && stopLoop){ stopLoop(); stopLoop = null; }
  }
  function finish(endAt, quiet){ // 단계가 endAt 에 끝남 → 다음 단계를 준비해 두고 알림
    var ph = S.run.ph, same = dayKey(endAt) === dayKey(NDT.now());
    if (ph === 'f'){ credit(S.run.at, endAt); if (same) S.day.n = Math.min(999, S.day.n + 1); }
    S.run = { ph: ph === 'f' ? 'b' : 'f', used: 0, at: 0, note: same ? ph : '', end: endAt };
    msg = ''; loop(false); save();
    if (!quiet) ring();
  }
  function tick(quiet){
    var now = NDT.now(); today(now);
    if (S.run.at){ var endAt = S.run.at + plan(S.run.ph) - S.run.used; if (now >= endAt) finish(endAt, quiet); }
    paint(now);
  }

  // ── 화면 ──
  var lastAlert = null;
  function txt(node, t){ if (node.textContent !== t) node.textContent = t; }
  function paint(now){
    now = now || NDT.now();
    var ph = S.run.ph, p = plan(ph), e = elapsed(now), rem = Math.max(0, p - e), run = !!S.run.at;
    root.classList.toggle('ft-brk', ph === 'b');
    root.classList.toggle('ft-run', run);
    txt(el.ph, ph === 'b' ? '휴식 시간' : '집중 시간');
    txt(el.time, NDT.fmtCeil(rem));
    el.fill.style.width = Math.min(100, e / p * 100) + '%';
    var st = run ? (ph === 'f' ? '집중하는 중' : '쉬는 중') + ' · ' + clock(now + rem) + '에 끝나요' + (!S.set.snd ? ' (소리 꺼짐)' : !au.at && !au.na ? ' · 끝 소리를 켜려면 카드를 한 번 눌러 주세요' : '')
      : e > 0 ? '멈춤 · 「이어서」를 누르면 계속해요'
      : msg || '「' + NAME[ph] + ' 시작」을 누르면 ' + (ph === 'f' ? S.set.f + '분 집중해요' : S.set.b + '분 쉬어요');
    txt(el.state, st);
    txt(el.go, run ? '멈춤' : e > 0 ? '이어서' : NAME[ph] + ' 시작');
    el.reset.disabled = !(run || e > 0);
    var a = S.run.note === 'f' ? '<b>집중 끝!</b><span>' + S.set.f + '분 집중을 마쳤어요(' + clock(S.run.end) + ').</span> <span>이제 ' + S.set.b + '분 쉬세요.</span>'
      : S.run.note === 'b' ? '<b>휴식 끝!</b><span>다시 ' + S.set.f + '분 집중해 볼까요?</span> <span>(' + clock(S.run.end) + '에 끝남)</span>' : '';
    if (a !== lastAlert){ lastAlert = a; el.alert.innerHTML = a; root.classList.toggle('ft-ring', !!a); }
    var ms = S.day.ms + (run && ph === 'f' ? Math.max(0, now - Math.max(S.run.at, dayStart(now))) : 0);
    txt(el.n, S.day.n + '번'); txt(el.ms, hm(ms));
    var k = Math.min(S.day.n, 12), dots = new Array(k + 1).join('<i></i>') + (S.day.n > 12 ? '<span>+' + (S.day.n - 12) + '</span>' : '');
    if (el.dots.innerHTML !== dots) el.dots.innerHTML = dots;
  }
  // keep = 다른 탭을 따라갈 때: 지금 고치고 있는(초점이 있는) 분 칸은 덮어쓰지 않음
  function fill(keep){
    var a = keep ? document.activeElement : null;
    if (a !== el.f) el.f.value = S.set.f;
    if (a !== el.b) el.b.value = S.set.b;
    el.snd.checked = S.set.snd;
  }

  // ── 버튼 ──
  el.go.addEventListener('click', function(){
    var now = NDT.now(); today(now); unlock(); msg = '';
    if (S.run.at){ closeSeg(now); loop(false); auCancel(); }
    else { S.run.at = now; S.run.note = ''; loop(true); arm(now); }
    save(); tick(false);
  });
  el.skip.addEventListener('click', function(){
    var now = NDT.now(); today(now); closeSeg(now); loop(false); auCancel();
    var to = S.run.ph === 'f' ? 'b' : 'f';
    S.run = { ph: to, used: 0, at: 0, note: '', end: 0 };
    msg = NAME[to] + '으로 넘어왔어요 · 「' + NAME[to] + ' 시작」을 누르세요';
    save(); paint(now);
  });
  el.reset.addEventListener('click', function(){
    var now = NDT.now(); today(now); closeSeg(now); loop(false); auCancel();
    S.run.used = 0; S.run.note = ''; msg = '';
    save(); paint(now);
  });
  // 분 고치기: 칸에 치는 동안은 바로 반영하되, 돌고 있는 단계가 그 숫자 때문에 «바로 끝나는» 경우엔
  // 칸을 벗어날 때(change)까지 기다림 — 예: 25→50 으로 고치려고 「5」만 친 순간 끝나 버리지 않게
  function onMin(e, commit){
    var k = e.target === el.f ? 'f' : 'b', v = Math.round(Number(e.target.value)), now = NDT.now();
    if (!(v >= 1 && v <= MAXM[k])){ if (commit) fill(); return; }
    if (!commit && S.run.at && S.run.ph === k && v * 60000 <= elapsed(now) + 1000) return;
    if (S.set[k] !== v){ S.set[k] = v; save(); arm(now); tick(false); }
    if (commit) fill();
  }
  [el.f, el.b].forEach(function(inp){
    inp.addEventListener('input', function(e){ onMin(e, false); });
    inp.addEventListener('change', function(e){ onMin(e, true); });
  });
  el.snd.addEventListener('change', function(){
    S.set.snd = el.snd.checked; save();
    if (S.set.snd){ unlock(); NDT.beep('tick'); }
    arm(NDT.now()); paint();
  });
  $('.ft-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 25분·5분으로', function(){
      var now = NDT.now(); today(now); closeSeg(now); loop(false); auCancel();
      S.set = { f: DEF.f, b: DEF.b, snd: DEF.snd }; S.run = { ph: 'f', used: 0, at: 0, note: '', end: 0 }; msg = '';
      save(); fill(); paint(now);
    });
  });
  $('.ft-clear').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 지워요', function(){
      var now = NDT.now();
      S.day = { d: dayKey(now), n: 0, ms: 0 };
      if (S.run.at){ S.run.used += now - S.run.at; S.run.at = now; }   // 돌고 있는 집중은 지금부터 다시 셈
      save(); paint(now);
    });
  });
  // 새로고침 뒤 돌던 타이머: 카드를 한 번 누르면 소리 예약을 다시 걸어 둠
  function rearm(){ if (S.set.snd && S.run.at && !au.at && elapsed(NDT.now()) < plan(S.run.ph)){ unlock(); arm(NDT.now()); if (!au.ctx) au.na = true; paint(); } }
  root.addEventListener('click', rearm);
  root.addEventListener('keydown', rearm);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) tick(false); });
  // 같은 도구를 다른 탭에도 열어 둔 경우: 그 탭에서 바꾼 내용(시작·멈춤·설정·기록)을 따라감 — 저장된 글이 내가 마지막에 쓴 것과 다를 때만
  window.addEventListener('storage', function(){
    var j = JSON.stringify(store.get(null)); if (j === lastJson) return;
    lastJson = j; S = load(); msg = ''; loop(!!S.run.at); arm(NDT.now()); fill(true); tick(true);
  });

  // 켜 둔 채 자정을 넘기면: 오늘 기록을 새 날짜로 + 어제 끝난 알림은 접음(새로고침했을 때와 같게)
  NDT.onNewDay(function(){ if (S.run.note && dayKey(S.run.end) !== dayKey(NDT.now())){ S.run.note = ''; save(); } tick(true); });

  lastJson = JSON.stringify(store.get(null));
  fill(); tick(true); if (S.run.at) loop(true);
  // 색 바뀜 효과는 처음 그린 뒤부터 — 페이지를 열 때 카드가 흰색→어두운색으로 번지듯 바뀌지 않게
  void root.offsetWidth; root.classList.add('ft-anim');
});
