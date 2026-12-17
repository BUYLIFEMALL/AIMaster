/* 회의 타이머 — 실제로 쓰는 최소 기능판 (견본 앱: 다른 도구도 이 모양을 따른다)
   안건 고치기·더하기·지우기·순서 · 실제 시간 · 1분 전 노랑 · 넘기면 빨강+넘긴 시간 · 크게 보기
   안건과 진행 상황(지금 안건·안건별 걸린 시간·돌고 있는지)은 내 브라우저에 저장 — 새로고침하거나 창을 닫았다 열어도 회의 시계는 이어서 흐름
   끝난 안건은 칩에 걸린 시간을 남김(넘겼으면 빨강 +넘긴 시간) · 날짜가 바뀌면 진행 상황만 처음으로(안건은 그대로)
   같은 도구를 다른 탭에도 열어 두면 시작·멈춤·안건 고치기를 따라감 · 시간은 언제나 NDT.now() 차이로 계산
   화면 읽기: 안건 칩은 목록(지금 안건 = aria-current) · 「다음 안건」을 누르면 새 안건 이름을 읽어 줌(.mt-sr) */
NDT.register('meeting-timer', function(root, NDT){
  var store = NDT.store('meeting-timer');
  var SAMPLE = [{ t: '지난주 결과 공유', m: 5 }, { t: '이번 주 일정', m: 10 }, { t: '막힌 일 함께 풀기', m: 10 }, { t: '정리·담당 정하기', m: 5 }];
  var MAXI = 30;
  function clampMin(v){ v = Math.round(Number(v)); return v >= 1 && v <= 240 ? v : 5; }
  function pos(v){ v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function mk(x){ return { id: NDT.uid(), t: x.t, m: x.m, used: 0 }; }
  function plan(x){ return x.m * 60000; }
  function txt(node, t){ if (node.textContent !== t) node.textContent = t; }
  function mss(ms){ return NDT.fmt(ms).replace(/^0(\d:)/, '$1'); }   // 칩은 짧게: 05:11 → 5:11

  var ag = [], cur = 0, running = false, last = 0, stop = null, lastChips = null;
  root.classList.add('ndt-dark');
  root.innerHTML =
    '<div class="mt-top"><span class="mt-idx"></span><span class="mt-total"></span></div>' +
    '<p class="mt-title"></p>' +
    '<div class="mt-time" role="timer" aria-live="off">00:00</div>' +
    '<div class="mt-state" aria-live="polite"></div>' +
    '<div class="mt-bar" aria-hidden="true"><div class="mt-fill"></div></div>' +
    '<ol class="mt-list" aria-label="안건 목록"></ol>' +
    '<p class="mt-sr" aria-live="polite"></p>' +
    '<div class="mt-btns">' +
      '<button type="button" class="ndt-btn pri mt-go">시작</button>' +
      '<button type="button" class="ndt-btn mt-next">다음 안건</button>' +
      '<button type="button" class="ndt-btn mt-reset" title="진행한 시간을 모두 지우고 첫 안건으로 돌아가요">처음으로</button>' +
      '<button type="button" class="ndt-btn mt-big">크게 보기</button>' +
    '</div>' +
    '<details class="mt-edit ndt-noprint"><summary>안건 고치기 <span class="mt-sum"></span></summary>' +
      '<ol class="mt-rows"></ol>' +
      '<div class="ndt-row mt-erow"><button type="button" class="ndt-btn sm mt-add">+ 안건 추가</button><button type="button" class="ndt-btn sm ghost mt-sample">예시로 되돌리기</button><span class="ndt-muted mt-lim" hidden>안건은 ' + MAXI + '개까지 넣을 수 있어요</span></div>' +
      '<p class="ndt-muted">고친 안건과 진행 상황은 이 브라우저에만 저장돼요. 새로고침해도 회의 시계는 이어서 흐르고, 다음 날 열면 첫 안건부터 시작해요.</p>' +
    '</details>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { idx: $('.mt-idx'), total: $('.mt-total'), title: $('.mt-title'), time: $('.mt-time'), state: $('.mt-state'), fill: $('.mt-fill'), list: $('.mt-list'), sr: $('.mt-sr'),
    go: $('.mt-go'), next: $('.mt-next'), reset: $('.mt-reset'), big: $('.mt-big'), rows: $('.mt-rows'), sum: $('.mt-sum'), add: $('.mt-add'), sample: $('.mt-sample'), lim: $('.mt-lim') };

  // ── 저장 모양: { items:[{t,m}], run:{ cur, used:[ms…], at, ts } }
  //   used = 안건별 걸린 시간 · at = 돌고 있으면 저장한 시각(멈춤이면 0) · ts = 저장한 시각(날짜가 바뀌면 진행 상황은 버림)
  function load(s){
    var now = NDT.now(), r = s && s.run, at = 0;
    ag = s && Array.isArray(s.items) && s.items.length
      ? s.items.slice(0, MAXI).map(function(x){ x = x || {}; return mk({ t: String(x.t || '안건').slice(0, 60), m: clampMin(x.m) }); })
      : SAMPLE.map(mk);
    cur = 0;
    if (r && typeof r === 'object' && pos(r.ts) && NDT.dayKey(pos(r.ts)) === NDT.dayKey(now)){
      cur = Math.min(Math.floor(pos(r.cur)), ag.length);
      if (Array.isArray(r.used)) ag.forEach(function(x, k){ x.used = Math.min(pos(r.used[k]), 864e5); });
      if (cur < ag.length) at = Math.min(pos(r.at), now);
      if (at) ag[cur].used = Math.min(ag[cur].used + (now - at), 864e5);   // 닫혀 있던 동안에도 회의 시계는 흘렀음
    }
    running = !!at; last = now; loopOn(running);
  }
  function save(){
    bank();
    var now = NDT.now();
    store.set({ items: ag.map(function(x){ return { t: x.t, m: x.m }; }),
      run: { cur: cur, used: ag.map(function(x){ return Math.round(x.used); }), at: running && cur < ag.length ? now : 0, ts: now } });
  }

  // ── 시간
  function bank(){ var now = NDT.now(); if (running && cur < ag.length) ag[cur].used += now - last; last = now; }   // 지금까지 흐른 시간을 지금 안건에 넣음
  function tick(){ bank(); paint(); }
  function loopOn(on){ if (on && !stop) stop = NDT.every(250, tick); if (!on && stop){ stop(); stop = null; } }
  function setRunning(v){ if (v === running) return; bank(); running = v; loopOn(v); }

  // ── 화면
  function paint(){
    var total = ag.reduce(function(a, x){ return a + plan(x); }, 0), spent = ag.reduce(function(a, x){ return a + x.used; }, 0);
    var done = cur >= ag.length, x = done ? null : ag[cur], rem = done ? 0 : plan(x) - x.used;
    var state = done ? 'done' : rem <= 0 ? 'over' : rem <= 60000 ? 'warn' : 'ok';
    root.classList.toggle('mt-warn', state === 'warn'); root.classList.toggle('mt-over', state === 'over');
    txt(el.idx, done ? '회의 끝' : '안건 ' + (cur + 1) + ' / ' + ag.length);
    var ds = Math.floor(spent / 1000) - Math.floor(total / 1000);
    txt(el.total, done ? (ds > 0 ? '계획보다 ' + NDT.fmt(ds * 1000) + ' 넘김' : ds < 0 ? '계획보다 ' + NDT.fmt(-ds * 1000) + ' 일찍 끝남' : '계획과 딱 맞음')
      : '전체 남은 ' + (total - spent >= 0 ? NDT.fmtCeil(total - spent) : '+' + NDT.fmt(spent - total)));
    txt(el.title, done ? '수고하셨습니다' : x.t);
    var tt = done ? NDT.fmt(spent) : (rem <= 0 ? '+' + NDT.fmt(-rem) : NDT.fmtCeil(rem));
    txt(el.time, tt); el.time.classList.toggle('mt-long', tt.length > 6);
    var paused = !done && !running && x.used > 0;
    // 확인 문구는 폰(320~360px)에서도 한 줄 — 두 줄로 늘면 아래 단추가 밀려 「같은 곳 두 번」이 빗나감
    txt(el.state, el.reset.dataset.ndtArm === '1' ? '한 번 더 누르면 진행 기록을 지우고 처음으로'
      : done ? '실제 걸린 시간 (계획 ' + NDT.fmt(total) + ')'
      : (paused ? '일시정지 · ' : '') + (state === 'over' ? '시간 초과 — 넘긴 시간' : state === 'warn' ? '1분 남았어요' : running ? '진행 중' : paused ? '「이어서」를 누르면 계속해요' : '시작을 누르세요'));
    el.fill.style.width = done ? '100%' : Math.min(100, x.used / plan(x) * 100) + '%';
    txt(el.go, done ? '처음부터 다시' : running ? '일시정지' : (x.used ? '이어서' : '시작'));
    txt(el.next, !done && cur === ag.length - 1 ? '회의 끝내기' : '다음 안건');
    el.next.setAttribute('aria-disabled', done ? 'true' : 'false');   // 끝나도 초점은 그 자리(Enter를 더 눌러도 아무 일 없음 — 「처음부터 다시」로 넘어가 기록이 지워지지 않게)
    el.reset.disabled = !running && cur === 0 && !spent;
    var chips = ag.map(function(a, k){
      var dn = k < cur, ov = dn && Math.floor(a.used / 1000) > a.m * 60;
      var cls = 'mt-c' + (dn ? ' done' : k === cur ? ' cur' : '') + (ov ? ' over' : '');
      var right = dn ? mss(a.used) + (ov ? ' (+' + mss(a.used - plan(a)) + ')' : '') : a.m + '분';
      var tip = a.t + ' · 계획 ' + a.m + '분' + (dn ? ' · 걸린 시간 ' + mss(a.used) : '');
      return '<li class="' + cls + '" title="' + NDT.esc(tip) + '"' + (k === cur ? ' aria-current="step"' : '') + '><span class="mt-cn">' + (dn ? '✓ ' : '') + NDT.esc(a.t) + '</span><span class="mt-cm">' + right + '</span></li>';
    }).join('');
    if (chips !== lastChips){ lastChips = chips; el.list.innerHTML = chips; }   // 바뀔 때만 다시 그림(따옴표 든 이름도 0.25초마다 새로 그리지 않게)
    txt(el.sum, '· ' + ag.length + '개 · 합계 ' + NDT.dur(Math.round(total / 60000)));
    el.add.disabled = ag.length >= MAXI; el.lim.hidden = ag.length < MAXI;   // 꺼진 「+ 안건 추가」 옆에 왜 꺼졌는지
  }
  // 화면 읽기 프로그램에만 들리는 안내(안건이 바뀔 때) — 같은 글이 이어져도 다시 읽게 끝에 보이지 않는 글자를 번갈아 붙임
  function sr(t){ el.sr.textContent = t + (el.sr.textContent.slice(-1) === '\u200B' ? '' : '\u200B'); }
  function rowsHtml(){
    var one = ag.length <= 1;
    return ag.map(function(a, k){
      var n = k + 1;
      return '<li data-id="' + a.id + '"><input class="ndt-in mt-t" value="' + NDT.esc(a.t) + '" aria-label="안건 ' + n + ' 이름" maxlength="60">' +
        '<input class="ndt-in mt-m" type="number" inputmode="numeric" min="1" max="240" value="' + a.m + '" aria-label="안건 ' + n + ' 시간(분)"><span class="ndt-muted">분</span>' +
        '<button type="button" class="ndt-btn sm mt-up" aria-label="안건 ' + n + ' 위로"' + (k === 0 ? ' disabled' : '') + '>▲</button>' +
        '<button type="button" class="ndt-btn sm mt-dn" aria-label="안건 ' + n + ' 아래로"' + (k === ag.length - 1 ? ' disabled' : '') + '>▼</button>' +
        '<button type="button" class="ndt-btn sm mt-del" aria-label="안건 ' + n + ' 지우기"' + (one ? ' disabled' : '') + '>✕</button></li>';
    }).join('');
  }
  // 줄을 다시 그린 뒤 키보드 초점을 같은 줄의 같은 단추로(없으면 옆 단추 → 「안건 추가」)
  function renderRows(focusId, prefer){
    el.rows.innerHTML = rowsHtml();
    if (!focusId) return;
    var li = el.rows.querySelector('li[data-id="' + focusId + '"]'), cands = [];
    if (li) (prefer || []).forEach(function(c){ var b = li.querySelector(c); if (b) cands.push(b); });
    cands.push(el.add);
    for (var i = 0; i < cands.length; i++) if (!cands[i].disabled){ cands[i].focus(); break; }
  }
  function idxOf(id){ for (var k = 0; k < ag.length; k++) if (ag[k].id === id) return k; return -1; }

  // ── 단추
  el.go.addEventListener('click', function(){
    if (cur >= ag.length){   // 회의 끝 → 「처음부터 다시」는 두 번 눌러 확인(한 번 실수로 회의 결과가 지워지지 않게 — 대표 결정 G3)
      NDT.confirm2(el.go, '한 번 더 누르면 처음부터', function(){ cur = 0; ag.forEach(function(a){ a.used = 0; }); setRunning(true); save(); paint(); });
      return;
    }
    setRunning(!running);
    save(); paint();
  });
  el.next.addEventListener('click', function(){
    if (cur >= ag.length) return;
    bank(); cur++;
    if (cur >= ag.length){ running = false; loopOn(false); }
    save(); paint();
    sr(cur >= ag.length ? '회의 끝 · ' + el.total.textContent : el.idx.textContent + ' · ' + ag[cur].t + ' · ' + ag[cur].m + '분');
  });
  el.reset.addEventListener('click', function(){
    NDT.confirm2(el.reset, '한 번 더', function(){ setRunning(false); cur = 0; ag.forEach(function(a){ a.used = 0; }); save(); paint(); el.go.focus(); });
    paint(); if (el.reset.dataset.ndtArm === '1') setTimeout(paint, 3100);   // 3초 안에 안 누르면 확인이 풀림 → 안내 글도 원래대로
  });
  el.big.addEventListener('click', function(){ NDT.big(root, function(on){ el.big.textContent = on ? '작게 보기' : '크게 보기'; }); });
  el.rows.addEventListener('input', function(e){
    var li = e.target.closest('li'); if (!li) return; var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    if (e.target.classList.contains('mt-t')) ag[k].t = e.target.value.trim().slice(0, 60) || '안건';
    if (e.target.classList.contains('mt-m')){ var v = Math.round(Number(e.target.value)); if (e.target.value !== '' && v >= 1 && v <= 240) ag[k].m = v; }
    save(); paint();
  });
  // 칸을 벗어날 때: 비었거나 맞지 않는 값은 저장된 값으로 되돌려 보여 줌(빈 이름 = 「안건」, 분 = 1~240)
  el.rows.addEventListener('change', function(e){
    var li = e.target.closest('li'); if (!li) return; var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    if (e.target.classList.contains('mt-t') && e.target.value !== ag[k].t) e.target.value = ag[k].t;
    if (e.target.classList.contains('mt-m') && e.target.value !== String(ag[k].m)) e.target.value = ag[k].m;
  });
  el.rows.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b || b.disabled) return; var li = b.closest('li'); var k = idxOf(li.getAttribute('data-id')); if (k < 0) return;
    var id = ag[k].id, curId = cur < ag.length ? ag[cur].id : null;
    if (b.classList.contains('mt-del')){
      NDT.confirm2(b, '한 번 더', function(){
        var j = idxOf(id); if (j < 0 || ag.length <= 1) return;
        bank();
        ag.splice(j, 1); if (j < cur) cur--;
        if (cur >= ag.length){ cur = ag.length; running = false; loopOn(false); }
        save(); var nb = ag[Math.min(j, ag.length - 1)]; renderRows(nb.id, ['.mt-del', '.mt-t']); paint();
      });
      // 화면 읽기: 「한 번 더」만으로는 무엇을 지우는지 모름 → 확인 중엔 이름까지(풀리면 공통 런타임이 원래 이름표로 되돌림)
      if (b.dataset.ndtArm === '1') b.setAttribute('aria-label', '한 번 더 누르면 안건 ' + (k + 1) + ' 「' + ag[k].t + '」' + NDT.josa(ag[k].t, '을/를').slice(-1) + ' 지워요');
      return;
    }
    if (b.classList.contains('mt-up') && k > 0){ var t = ag[k - 1]; ag[k - 1] = ag[k]; ag[k] = t; }
    else if (b.classList.contains('mt-dn') && k < ag.length - 1){ var u = ag[k + 1]; ag[k + 1] = ag[k]; ag[k] = u; }
    else return;
    bank(); if (curId){ var n = idxOf(curId); if (n >= 0) cur = n; }
    save(); renderRows(id, b.classList.contains('mt-up') ? ['.mt-up', '.mt-dn'] : ['.mt-dn', '.mt-up']); paint();
  });
  el.add.addEventListener('click', function(){
    if (ag.length >= MAXI) return;
    bank(); ag.push(mk({ t: '새 안건', m: 5 })); save(); renderRows(); paint();
    var ins = el.rows.querySelectorAll('.mt-t'); if (ins.length){ ins[ins.length - 1].focus(); ins[ins.length - 1].select(); }
  });
  el.sample.addEventListener('click', function(){
    NDT.confirm2(el.sample, '한 번 더 누르면 예시로', function(){ running = false; loopOn(false); store.clear(); load(null); renderRows(); paint(); });
  });
  document.addEventListener('visibilitychange', function(){ if (running) tick(); });
  // 같은 도구를 연 다른 탭에서 바꾼 내용(시작·멈춤·다음 안건·안건 고치기)을 따라감
  store.onChange(function(v){ load(v); renderRows(); paint(); });

  load(store.get(null)); renderRows(); paint();
  // 색 바뀜 효과는 처음 그린 뒤부터 — 페이지를 열 때 카드가 흰색→어두운색으로 번지듯 바뀌지 않게
  void root.offsetWidth; root.classList.add('mt-anim');
});
