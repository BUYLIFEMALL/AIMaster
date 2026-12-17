/* 오늘 할 일 3개 보드 — 카드 안에서 실제로 쓰는 최소 기능판
   오늘 꼭 끝낼 일 3칸(눌러서 적기) · 왼쪽 동그라미로 줄 긋기(끝낸 시각) · 3개 다 끝내면 축하 한 줄
   날짜가 바뀌면 새 판 + 「어제 못 한 일 가져오기」 · 내 브라우저에 저장 · 예시로 되돌리기
   날짜는 이 컴퓨터 시각(NDT.now) 기준. 판을 열어 둔 채 자정을 넘겨도 15초 안에 새 판으로 바뀐다.
   예시 글(ex)은 「예시 지우고 내 일 적기」·「판 비우기」로 함께 지워지고, 다음 날 「어제 못 한 일」로 넘어가지 않는다(10/2).
   칸의 글을 통째로 바꿔 쓰면(전체 선택 뒤 입력·붙여넣기) 새 일로 보고 줄·넘어온 표시를 푼다 — 일부만 고치면 그대로(오타 고치기). */
NDT.register('today-three', function(root, NDT){
  var store = NDT.store('today-three');
  var N = 3, MAXLEN = 80, DAYS = ['일', '월', '화', '수', '목', '금', '토'], UID = NDT.uid();

  // ── 날짜 ('YYYY-MM-DD', 내 컴퓨터 시각) ──
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function keyOf(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today(){ return keyOf(new Date(NDT.now())); }
  function parse(k){ var a = String(k).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function addDays(k, n){ var d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); }
  function isKey(k){ return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k); }
  function longDate(k){ var d = parse(k); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일'; }
  function shortDate(k){ var d = parse(k); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DAYS[d.getDay()] + ')'; }
  function hm(ms){ var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  // ── 자료: { day, items[3]: {t, done, at, c(넘어온 횟수), from(넘어온 판 날짜), ex(예시 글)}, prev: {day, items[]: {…, moved}} } ──
  function blank(){ return { t: '', done: false, at: 0, c: 0, from: '', ex: 0 }; }
  function clean(x){
    x = x || {};
    var t = String(x.t == null ? '' : x.t).replace(/[\r\n]+/g, ' ').slice(0, MAXLEN);
    return { t: t, done: !!x.done && !!t.trim(), at: Number(x.at) > 0 ? Number(x.at) : 0,
      c: Math.max(0, Math.min(99, Math.round(Number(x.c) || 0))), from: isKey(x.from) ? x.from : '', moved: !!x.moved, ex: x.ex && t.trim() ? 1 : 0 };
  }
  function sample(){
    var d = today(), sod = parse(d).getTime();
    return {
      day: d,
      items: [
        { t: '거래처에 견적서 보내기', done: true, at: Math.max(sod, NDT.now() - 25 * 60000), c: 0, from: '', ex: 1 },
        { t: '주간 보고서 초안 쓰기', done: false, at: 0, c: 0, from: '', ex: 1 },
        blank()
      ],
      prev: { day: addDays(d, -1), items: [
        { t: '다음 주 회의실 예약 확인', done: false, at: 0, c: 0, from: '', moved: false, ex: 1 },
        { t: '출장비 영수증 정리', done: true, at: 0, c: 0, from: '', moved: false, ex: 1 },
        { t: '교육 신청서 내기', done: true, at: 0, c: 0, from: '', moved: false, ex: 1 }
      ] }
    };
  }
  function load(){
    var s = store.get(null);
    if (!s || !isKey(s.day) || !Array.isArray(s.items)) return sample();
    var items = []; for (var i = 0; i < N; i++){ var x = clean(s.items[i]); delete x.moved; items.push(x); }
    var prev = s.prev && isKey(s.prev.day) && Array.isArray(s.prev.items) ? { day: s.prev.day, items: s.prev.items.slice(0, 10).map(clean) } : null;
    return { day: s.day, items: items, prev: prev };
  }
  function save(){ store.set({ v: 1, day: st.day, items: st.items, prev: st.prev }); }

  var st = load();
  // 예시로 들어 있던 「어제 못 한 일」은 지움(내가 적은 지난 일만 남김)
  function dropExPrev(){
    if (!st.prev) return;
    st.prev.items = st.prev.items.filter(function(x){ return !x.ex; });
    if (!st.prev.items.some(function(x){ return x.t.trim(); })) st.prev = null;
  }
  // 날짜가 바뀌었으면 새 판 — 지난 판에 내가 적은 것이 있으면 「지난 판」으로 남겨 두고 가져올 수 있게(예시 글은 넘기지 않음)
  function roll(noSave){
    var d = today(); if (st.day === d) return false;
    var own = st.items.filter(function(x){ return x.t.trim() && !x.ex; });
    if (own.length) st.prev = { day: st.day, items: own.map(function(x){ var y = clean(x); y.moved = false; return y; }) };
    else dropExPrev();
    st.day = d; st.items = [blank(), blank(), blank()];
    if (!noSave) save(); return true;
  }
  var rolledAtOpen = roll();
  function pending(){ return st.prev ? st.prev.items.filter(function(x){ return x.t.trim() && !x.done && !x.moved; }) : []; }
  function prevName(){ return st.prev.day === addDays(st.day, -1) ? '어제' : '지난번 ' + shortDate(st.prev.day) + '에'; }

  // ── 화면 ──
  root.innerHTML =
    '<div class="tt-top"><p class="tt-date"></p><p class="tt-count" aria-live="polite"></p></div>' +
    '<p class="tt-exnote" hidden><span class="tt-exk"></span><button type="button" class="ndt-btn sm tt-exdel"></button></p>' +
    '<p class="tt-ask">오늘 꼭 끝낼 일 3가지</p>' +
    '<ol class="tt-list">' + [0, 1, 2].map(function(i){
      return '<li class="tt-slot" data-i="' + i + '">' +
        '<button type="button" class="tt-chk" aria-pressed="false" aria-label="' + (i + 1) + '번 일 끝냄 표시" aria-describedby="tt-t-' + UID + '-' + i + '">' + (i + 1) + '</button>' +
        '<div class="tt-body"><textarea class="tt-t" id="tt-t-' + UID + '-' + i + '" rows="1" maxlength="' + MAXLEN + '" enterkeyhint="next" placeholder="눌러서 적기" aria-label="오늘 꼭 끝낼 일 ' + (i + 1) + '" aria-describedby="tt-m-' + UID + '-' + i + '"></textarea>' +
        '<p class="tt-meta" id="tt-m-' + UID + '-' + i + '"></p></div></li>';
    }).join('') + '</ol>' +
    '<p class="tt-win" role="status" hidden></p>' +
    '<div class="tt-carry" hidden><button type="button" class="ndt-btn acc tt-pull"></button><p class="tt-carry-list"></p></div>' +
    '<p class="tt-msg" aria-live="polite"></p>' +
    '<div class="ndt-row tt-foot ndt-noprint"><button type="button" class="ndt-btn sm ghost tt-clear">판 비우기</button><button type="button" class="ndt-btn sm ghost tt-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted tt-help">왼쪽 동그라미를 누르면 줄이 그어져요. 적은 내용은 이 브라우저에만 저장되고, 날짜가 바뀌면 새 판이 열려요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var list = $('.tt-list');
  var slots = Array.prototype.slice.call(root.querySelectorAll('.tt-slot'));
  var tas = slots.map(function(li){ return li.querySelector('.tt-t'); });
  var el = { date: $('.tt-date'), count: $('.tt-count'), win: $('.tt-win'), carry: $('.tt-carry'), pull: $('.tt-pull'), clist: $('.tt-carry-list'), msg: $('.tt-msg'),
    exnote: $('.tt-exnote'), exk: $('.tt-exk'), exdel: $('.tt-exdel') };
  var msgTimer = 0, sticky = false;
  function txt(e, s){ if (e.textContent !== s) e.textContent = s; }
  // 안내 한 줄: 보통은 5초 뒤 사라지고, 새 판 안내(keep)는 다음에 적거나 누를 때까지 남김(자정에 바뀐 걸 아침에 보도록)
  function say(s, keep){ el.msg.textContent = s; sticky = !!keep; clearTimeout(msgTimer); if (s && !keep) msgTimer = setTimeout(function(){ el.msg.textContent = ''; }, 5000); }
  function unstick(){ if (sticky) say(''); }
  // 글이 길면 칸이 저절로 늘어남 (숨겨진 카드에서는 높이를 건드리지 않음)
  //   높이를 재려고 잠깐 접을 때 페이지 맨 아래에 있으면 화면이 위로 튈 수 있어 스크롤 위치를 지켜 줌
  function fit(ta){ var y = window.pageYOffset; ta.style.height = 'auto'; if (ta.scrollHeight > 0) ta.style.height = ta.scrollHeight + 'px'; if (window.pageYOffset !== y) window.scrollTo(window.pageXOffset, y); }
  function fill(){ tas.forEach(function(ta, i){ if (ta.value !== st.items[i].t) ta.value = st.items[i].t; fit(ta); }); }
  // 카드가 숨겨진 채 채워졌다가 다시 보이면 칸 높이가 모자랄 수 있음 → 보일 때 다시 맞춤(15초 점검: 모자랄 때만)
  function refit(){ tas.forEach(function(ta){ if (ta.offsetParent && Math.abs(ta.scrollHeight - ta.clientHeight) > 1) fit(ta); }); }
  // 글꼴이 늦게 도착하면(처음엔 다른 글꼴로 잼) 칸이 2줄 넘게 남을 수 있음 → 글꼴이 오면 남는 높이까지 다시 맞춤(10/2 시험)
  function refitAll(){ tas.forEach(function(ta){ if (ta.offsetParent) fit(ta); }); }
  try { if (document.fonts){ if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refitAll); if (document.fonts.ready) document.fonts.ready.then(refitAll); } } catch(e){}

  function paint(){
    txt(el.date, longDate(st.day));
    var written = 0, done = 0, yest = addDays(st.day, -1);
    st.items.forEach(function(x, i){
      var has = !!x.t.trim(); if (has) written++; if (x.done) done++;
      var li = slots[i], b = li.querySelector('.tt-chk'), bits = [];
      li.classList.toggle('done', x.done); li.classList.toggle('empty', !has); li.classList.toggle('stale', x.c >= 3 && !x.done);
      b.setAttribute('aria-pressed', x.done ? 'true' : 'false');
      txt(b, x.done ? '✓' : String(i + 1));
      b.setAttribute('aria-label', (i + 1) + '번 일 ' + (x.done ? '끝냄 취소' : '끝냄 표시'));
      if (x.c) bits.push((x.from === yest ? '어제' : x.from ? shortDate(x.from) : '지난번') + '에서 넘어옴' + (x.c > 1 ? ' · ' + x.c + '번째' : ''));
      if (x.done) bits.push('✓ ' + (x.at ? hm(x.at) + '에 ' : '') + '끝냄');
      txt(li.querySelector('.tt-meta'), bits.join(' · '));
    });
    txt(el.count, done + ' / ' + N + ' 끝');
    var all = written === N && done === N;
    el.win.hidden = !all;
    txt(el.win, all ? '오늘 꼭 끝낼 일 3개를 모두 끝냈어요. 수고 많으셨어요!' : '');
    var p = pending(), empty = N - written;
    // 예시 안내: 칸에 예시 글이 있으면 「지금 보이는 할 일은 예시예요」, 내 일만 적혀 있고 가져올 일이 예시면 그 말만
    var exSlots = st.items.filter(function(x){ return x.ex && x.t.trim(); }).length, exPrev = p.filter(function(x){ return x.ex; }).length;
    el.exnote.hidden = !(exSlots || exPrev);
    if (exSlots || exPrev){
      txt(el.exk, exSlots ? '지금 보이는 할 일은 예시예요.' : '「' + prevName() + ' 못 한 일」은 예시예요.');
      txt(el.exdel, exSlots ? '예시 지우고 내 일 적기' : '예시 지우기');
    }
    el.carry.hidden = !p.length;
    if (p.length){
      txt(el.pull, prevName() + ' 못 한 일 ' + p.length + '개 가져오기');
      el.pull.disabled = !empty;
      txt(el.clist, (empty ? '가져올 일: ' : '빈 칸이 생기면 가져올 수 있어요 · ') + p.map(function(x){ return x.t.trim(); }).join(', '));
    }
  }

  // ── 동작 ──
  // 글 전체를 골라 놓고 입력·붙여넣기 = 다른 일로 바꿔 쓰기 → 줄 그음·넘어온 표시를 풂(일부만 고치면 그대로)
  var replacing = -1;
  list.addEventListener('beforeinput', function(e){
    var i = tas.indexOf(e.target); if (i < 0) return;
    var ta = tas[i], v = ta.value;
    if (replacing === i && e.inputType === 'insertCompositionText') return;   // 한글 조합 중: 첫 글자에서 이미 정함
    replacing = (v.trim() && ta.selectionStart === 0 && ta.selectionEnd >= v.length && !/^history/.test(e.inputType || '')) ? i : -1;
  });
  list.addEventListener('input', function(e){
    var i = tas.indexOf(e.target); if (i < 0) return;
    var ta = tas[i], v = ta.value;
    if (/[\r\n]/.test(v)){ v = v.replace(/[\r\n]+/g, ' '); ta.value = v; }   // 여러 줄을 붙여 넣으면 한 줄로
    var x = st.items[i]; x.t = v.slice(0, MAXLEN); x.ex = 0;   // 내가 고친 글은 더 이상 예시가 아님
    if (replacing === i || !x.t.trim()){ x.done = false; x.at = 0; x.c = 0; x.from = ''; }
    if (!e.isComposing) replacing = -1;
    fit(ta); save(); paint(); unstick();
  });
  list.addEventListener('compositionend', function(){ replacing = -1; });
  list.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;   // 한글 조합 중 Enter는 그대로
    var i = tas.indexOf(e.target); if (i < 0) return;
    e.preventDefault();
    if (i < N - 1) tas[i + 1].focus(); else e.target.blur();
  });
  list.addEventListener('focusin', function(e){ if (tas.indexOf(e.target) >= 0) fit(e.target); });
  list.addEventListener('focusout', function(e){
    var i = tas.indexOf(e.target); if (i < 0) return;
    var x = st.items[i], t = x.t.trim();
    if (t !== x.t){ x.t = t; e.target.value = t; fit(e.target); save(); paint(); }
  });
  list.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.tt-chk') : null; if (!b) return;
    var i = slots.indexOf(b.closest('.tt-slot')); if (i < 0) return;
    var x = st.items[i];
    if (!x.t.trim()){ tas[i].focus(); say('먼저 이 칸에 할 일을 적어 주세요.'); return; }
    x.done = !x.done; x.at = x.done ? NDT.now() : 0;
    save(); paint(); say('');
  });
  el.pull.addEventListener('click', function(){
    var p = pending(), n = 0, dup = 0;
    p.forEach(function(x){
      var t = x.t.trim();
      if (st.items.some(function(y){ return y.t.trim() === t; })){ x.moved = true; dup++; return; }
      for (var i = 0; i < N; i++){
        if (!st.items[i].t.trim()){ st.items[i] = { t: t, done: false, at: 0, c: x.c + 1, from: st.prev.day, ex: x.ex ? 1 : 0 }; x.moved = true; n++; return; }
      }
    });
    save(); fill(); paint();
    var left = pending().length;
    say(n + '개를 가져왔어요.' + (left ? ' 빈 칸이 모자라 ' + left + '개는 남겨 뒀어요.' : '') + (dup ? ' 이미 적혀 있는 ' + dup + '개는 건너뛰었어요.' : ''));
  });
  $('.tt-clear').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st.items = [blank(), blank(), blank()]; dropExPrev(); save(); fill(); paint(); say('판을 비웠어요. 오늘 꼭 끝낼 일을 적어 보세요.'); });
  });
  // 예시만 지우고 바로 내 일 적기(내가 적은 칸은 그대로)
  el.exdel.addEventListener('click', function(){
    st.items = st.items.map(function(x){ return x.ex ? blank() : x; }); dropExPrev();
    save(); fill(); paint();
    say('예시를 지웠어요. 오늘 꼭 끝낼 일을 적어 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)');
    for (var i = 0; i < N; i++) if (!st.items[i].t.trim()){ tas[i].focus(); break; }
  });
  $('.tt-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 지금 판이 예시로 바뀌어요', function(){ st = sample(); store.clear(); fill(); paint(); say('예시로 되돌렸어요.'); });
  });
  // 같은 판을 다른 탭에서도 열어 두고 적으면 이 탭도 따라감 — 한쪽 저장이 다른 쪽에 적은 일을 덮어 지우지 않게
  //   (날짜 넘김은 여기서 저장하지 않음: 두 탭이 서로 저장을 주고받으며 끝없이 도는 일 방지)
  store.onChange(function(){ st = load(); roll(true); fill(); paint(); say('다른 탭에서 바꾼 내용을 불러왔어요.'); });
  // 날짜가 바뀌면(자정·다음 날 다시 열기) 새 판
  function check(){ if (roll()){ fill(); paint(); say('날짜가 바뀌어 새 판을 열었어요. 오늘 꼭 끝낼 일 3가지를 적어 보세요.', true); } else refit(); }
  NDT.every(15000, check);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) check(); });
  window.addEventListener('resize', function(){ tas.forEach(fit); });

  fill(); paint();
  setTimeout(function(){ root.classList.add('tt-anim'); }, 60);
  if (rolledAtOpen) say('새 날이에요. 오늘 꼭 끝낼 일 3가지를 적어 보세요.', true);
});
