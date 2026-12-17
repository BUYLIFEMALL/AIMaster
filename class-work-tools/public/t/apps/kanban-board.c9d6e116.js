/* 칸반 보드 — 실제로 쓰는 최소 기능판
   할 일 · 하는 중 · 끝남 3칸 · 카드 추가·글 고치기 · 버튼으로 옆 칸에 옮기기(컴퓨터에서는 끌어 놓기도) · 두 번 눌러 지우기
   카드마다 그 칸에 온 날(오늘·어제·n일 전 — 실제 날짜로 계산) · 맨 위 진행률(끝남 비율) · 내 브라우저에 저장 · 예시로 되돌리기
   같은 보드를 다른 탭에도 열어 두면 서로 맞춰짐(한쪽 탭이 다른 탭에서 넣은 카드를 덮어써 없애지 않게)
   · 메모·엑셀에서 복사한 여러 줄 목록을 붙여 넣으면 한 줄에 카드 한 장씩 만들지 먼저 물음 · 키보드로는 Alt(⌥)+↑↓로 같은 칸 안 순서 바꾸기
   · 저장이 안 되면(사이트 데이터 차단·공간 부족) 위쪽에 계속 보이는 안내 · 인쇄(Ctrl·⌘+P)는 보드만 세 칸 */
NDT.register('kanban-board', function(root, NDT){
  var store = NDT.store('kanban-board');
  var DAY = 86400000, MAXT = 120, MAXN = 200, IDRX = /^[a-z0-9]{4,24}$/, ARM = '한 번 더 누르면 지워요';
  var COLS = [
    { name: '할 일', to: '할 일로', verb: '추가' },
    { name: '하는 중', to: '하는 중으로', verb: '시작' },
    { name: '끝남', to: '끝남으로', verb: '끝남' }
  ];
  // [카드 글, 그 칸에 온 지 며칠 전]
  var SAMPLE = [
    [['거래처에 견적서 보내기', 0], ['다음 주 회의 자료 만들기', 1], ['비품 주문 목록 정리', 4]],
    [['월간 보고서 초안 쓰기', 2], ['신입 교육 일정 잡기', 0]],
    [['출장비 정산 올리기', 1], ['고객 문의 메일 답장', 0]]
  ];
  function mk(t, at, made, id){ return { id: id || NDT.uid(), t: t, at: at, made: made }; }
  function sample(){
    var n = NDT.now();
    return SAMPLE.map(function(col, c){ return col.map(function(x){ var at = n - x[1] * DAY; return mk(x[0], at, c ? at - DAY : at); }); });
  }
  function clean(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAXT).replace(/ $/, ''); }   // 자른 끝이 띄어쓰기면 뺌(새로고침 뒤와 같은 글)
  function num(v, d){ v = Number(v); return isFinite(v) && v > 0 ? v : d; }
  // 카드 번호(id)도 저장 — 다른 탭에서 바뀐 내용을 불러와도 고치던 카드·끌던 카드를 그대로 찾게
  function load(){
    var s = store.get(null), now = NDT.now(), left = MAXN, seen = {};
    if (!s || !Array.isArray(s.cols) || s.cols.length !== 3) return sample();
    return s.cols.map(function(col){
      var out = [];
      (Array.isArray(col) ? col : []).forEach(function(x){
        var t = x ? clean(x.t) : ''; if (!t || left <= 0) return; left--;
        var id = typeof x.id === 'string' && IDRX.test(x.id) && !seen[x.id] ? x.id : '';
        var at = num(x.at, now), c = mk(t, at, num(x.made, at), id); seen[c.id] = 1; out.push(c);
      });
      return out;
    });
  }
  // 저장이 안 되면(사이트 데이터 차단·공간 부족) 위쪽에 계속 보이는 안내 — 잠깐 뜨는 알림 글은 다음 알림에 덮여 놓치기 쉬워서
  function save(){
    var ok = store.set({ cols: cols.map(function(col){ return col.map(function(x){ return { id: x.id, t: x.t, at: x.at, made: x.made }; }); }) });
    el.warn.hidden = !!ok;
    return ok;
  }

  var cols = load(), dragId = null, editing = null, sayT = 0, pending = false;
  var PQ = 'kb' + NDT.uid().slice(0, 6) + '-pq';   // 붙여 넣기 물음 글 id(화면 읽기가 물음 전체를 읽게) — 같은 화면에 이 도구가 둘 있어도 안 겹치게

  root.innerHTML =
    '<div class="kb-head"><p class="kb-sum"></p><div class="kb-bar" aria-hidden="true"><div class="kb-fill"></div></div></div>' +
    '<div class="kb-add"><input class="ndt-in kb-in" maxlength="' + MAXT + '" placeholder="새 할 일 적기" aria-label="새 할 일" autocomplete="off">' +
      '<button type="button" class="ndt-btn pri kb-addb">할 일에 추가</button></div>' +
    // 여러 줄을 붙여 넣으면 한 줄씩 카드로 만들지 물어봄(한 칸에 뭉쳐 들어가지 않게)
    '<div class="kb-paste" role="group" aria-labelledby="' + PQ + '" hidden><p class="kb-pq" id="' + PQ + '"></p><p class="kb-pv ndt-muted"></p>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri sm kb-pall"></button><button type="button" class="ndt-btn sm kb-pone">한 줄로 붙여 넣기</button><button type="button" class="ndt-btn sm ghost kb-pno">취소</button></div></div>' +
    '<p class="kb-warn" role="alert" hidden>⚠ 이 브라우저에 저장하지 못했어요(저장이 막혔거나 꽉 찼어요) · 창을 닫거나 새로고침하면 바뀐 카드가 사라질 수 있어요</p>' +
    '<p class="kb-msg" role="status" aria-live="polite"></p>' +
    '<div class="kb-board">' + COLS.map(function(c, i){
      return '<div class="kb-col" data-c="' + i + '" role="group" aria-label="' + c.name + ' 칸">' +
        '<p class="kb-ch"><span class="kb-cn">' + c.name + '</span><b class="kb-n">0</b></p>' +
        '<ul class="kb-list"></ul><p class="kb-empty">비어 있어요</p></div>';
    }).join('') + '</div>' +
    '<div class="kb-tail"><button type="button" class="ndt-btn sm ghost kb-sample">예시로 되돌리기</button>' +
      '<span class="ndt-muted">카드는 이 브라우저에만 저장돼요 · 카드 글을 누르면 고칠 수 있어요 · 여러 줄 목록을 붙여 넣으면 한 줄에 한 장씩 만들어요 · 컴퓨터에서는 끌어서 옮기거나 순서를 바꿀 수 있어요<span class="kb-kbd">(키보드는 카드에서 Alt(⌥)+↑↓)</span></span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.kb-sum'), fill: $('.kb-fill'), input: $('.kb-in'), addb: $('.kb-addb'), msg: $('.kb-msg'), board: $('.kb-board'), warn: $('.kb-warn'),
    paste: $('.kb-paste'), pq: $('.kb-pq'), pv: $('.kb-pv'), pall: $('.kb-pall') };
  var secs = Array.prototype.map.call(root.querySelectorAll('.kb-col'), function(s){ return { el: s, list: s.querySelector('.kb-list'), n: s.querySelector('.kb-n'), empty: s.querySelector('.kb-empty') }; });

  // ── 날짜 계산: 달력 날짜 차이(자정이 지나면 「오늘」→「어제」) ──
  function sod(t){ var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function ago(t){ var d = Math.round((sod(NDT.now()) - sod(t)) / DAY); return d <= 0 ? '오늘' : d === 1 ? '어제' : d + '일 전'; }
  function md(t){ var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function meta(x, c){ var t = c ? x.at : x.made; return { text: ago(t) + ' ' + COLS[c].verb, title: md(t) + ' ' + COLS[c].verb }; }

  function total(){ return cols[0].length + cols[1].length + cols[2].length; }
  function find(id){ for (var c = 0; c < 3; c++) for (var k = 0; k < cols[c].length; k++) if (cols[c][k].id === id) return [c, k]; return null; }
  function q(t){ return '‘' + t + '’'; }

  function cardHtml(x, c){
    var m = meta(x, c), nm = NDT.esc(x.t), lab = NDT.esc(q(x.t));
    return '<li class="kb-card" data-id="' + x.id + '" draggable="true">' +
      '<button type="button" class="kb-txt" title="눌러서 글 고치기 · Alt(⌥)+↑↓ 순서 바꾸기" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown">' + nm + '</button>' +
      '<div class="kb-foot"><span class="kb-meta" title="' + NDT.esc(m.title) + '">' + NDT.esc(m.text) + '</span><span class="kb-act">' +
        (c > 0 ? '<button type="button" class="ndt-btn sm kb-l" aria-label="' + lab + ' 카드를 ' + COLS[c - 1].to + ' 옮기기">← ' + COLS[c - 1].name + '</button>' : '') +
        (c < 2 ? '<button type="button" class="ndt-btn sm kb-r" aria-label="' + lab + ' 카드를 ' + COLS[c + 1].to + ' 옮기기">' + COLS[c + 1].name + ' →</button>' : '') +
        // data-arm: 한 번 누르면 ✕ 자리에서 왼쪽으로 펼쳐지는 빨간 확인 글(CSS) — 작은 ✕ 안에 글을 넣으면 잘려서
        '<button type="button" class="ndt-btn sm kb-del" aria-label="' + lab + ' 카드 지우기" data-arm="' + ARM + '">✕</button>' +
      '</span></div></li>';
  }
  function render(){
    cols.forEach(function(col, c){
      var s = secs[c];
      s.list.innerHTML = col.map(function(x){ return cardHtml(x, c); }).join('');
      s.n.textContent = col.length; s.empty.hidden = col.length > 0;
    });
    var n = total(), d = cols[2].length, pct = n ? Math.round(d / n * 100) : 0;
    el.sum.innerHTML = n ? '<b>진행률 ' + pct + '%</b> · 전체 ' + n + '장 중 ' + d + '장 끝남' : '<b>카드가 없어요</b> · 아래 칸에 할 일을 적어 추가하세요';
    el.fill.style.width = pct + '%';
  }
  // 카드 한 장만 다시 그리기 — 글을 고치다 다른 카드의 버튼을 눌러도 그 버튼이 사라지지 않아 누른 것이 그대로 먹힘
  function redraw(id){
    var p = find(id), li = cardEl(id);
    if (!p || !li){ render(); return; }
    var box = document.createElement('ul'); box.innerHTML = cardHtml(cols[p[0]][p[1]], p[0]);
    li.parentNode.replaceChild(box.firstChild, li);
  }
  // 자정이 지나면 「오늘」 표시만 새로 (화면을 다시 그리지 않아 고치던 글·지우기 확인이 풀리지 않음)
  function refreshMeta(){
    cols.forEach(function(col, c){ col.forEach(function(x){
      var m = root.querySelector('.kb-card[data-id="' + x.id + '"] .kb-meta'); if (!m) return;
      var o = meta(x, c); m.textContent = o.text; m.title = o.title;
    }); });
  }
  // 알림 글은 한 줄(넘치면 끝이 …) — 중요한 말을 앞에, 카드 이름은 뒤에
  //   ms: 보이는 시간(지우기 확인 글은 확인이 풀리는 3초에 맞춰 사라지게)
  function say(t, ms){ el.msg.textContent = t; clearTimeout(sayT); sayT = setTimeout(function(){ el.msg.textContent = ''; }, ms || 5000); }
  function cardEl(id){ return root.querySelector('.kb-card[data-id="' + id + '"]'); }
  function flash(id){ var li = cardEl(id); if (!li) return; li.classList.add('kb-flash'); setTimeout(function(){ li.classList.remove('kb-flash'); }, 1200); }
  function focusQuiet(n){ if (n) try { n.focus({ preventScroll: true }); } catch(e){ n.focus(); } }
  function focusIn(id, sel){
    var li = cardEl(id); if (!li) return;
    focusQuiet(li.querySelector(sel) || li.querySelector('.kb-r, .kb-l') || li.querySelector('.kb-txt'));
  }
  // 카드가 하나도 안 남은 칸은 칸 자체에 초점(키보드로 지운 뒤 자리를 잃지 않게)
  function focusCol(c){ var s = secs[c]; if (!s) return; s.el.setAttribute('tabindex', '-1'); focusQuiet(s.el); }
  // 다시 그리기 전 초점 자리(카드 번호 + 버튼 종류)를 기억했다가 되돌림
  function focusKey(){
    var a = document.activeElement, li = a && root.contains(a) && a.closest ? a.closest('.kb-card') : null; if (!li) return null;
    var cls = ['kb-txt', 'kb-l', 'kb-r', 'kb-del'].filter(function(k){ return a.classList.contains(k); })[0];
    return cls ? [li.getAttribute('data-id'), '.' + cls] : null;
  }
  // 다른 탭에서 바뀐 내용 — 고치는 중·끄는 중이면 끝난 뒤에 받아 옴
  function takeFresh(){ if (!pending) return false; pending = false; cols = load(); return true; }
  store.onChange(function(){
    if (editing || dragId){ pending = true; return; }
    var fk = focusKey(); cols = load(); render(); if (fk) focusIn(fk[0], fk[1]);
  });
  // 카드 옮기기: to = 칸 번호, idx = 그 칸에서의 자리(없으면 맨 위)
  function move(id, to, idx){
    var p = find(id); if (!p) return null;
    var x = cols[p[0]].splice(p[1], 1)[0];
    if (p[0] !== to) x.at = NDT.now();
    idx = Math.max(0, Math.min(idx == null ? 0 : idx, cols[to].length));
    cols[to].splice(idx, 0, x);
    save(); render(); flash(id);
    return { x: x, from: p[0] };
  }

  function add(){
    var t = clean(el.input.value);
    if (!t){ say('할 일을 적은 뒤 「할 일에 추가」를 누르세요'); el.input.focus(); return; }
    if (total() >= MAXN){ say('카드는 ' + MAXN + '장까지 둘 수 있어요. 끝난 카드를 지운 뒤 추가하세요'); return; }
    var n = NDT.now(), x = mk(t, n, n);
    cols[0].unshift(x); el.input.value = '';
    save(); render(); flash(x.id); say('할 일 칸에 추가했어요 · ' + q(t));
    el.input.focus();
  }
  el.addb.addEventListener('click', add);
  el.input.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;   // 한글 입력 중 Enter는 글자 확정용
    e.preventDefault(); add();
  });

  // ── 여러 줄 붙여 넣기: 메모·엑셀에서 복사한 목록 → 한 줄에 카드 한 장 (그냥 두면 한 칸에 뭉쳐 한 장이 됨) ──
  //   글머리(- • □ 1.)는 떼고, 엑셀 표의 칸 나눔(탭)은 「 · 」로 이어 한 장에 · 빈 줄은 건너뜀
  var pasted = null;   // { list: [카드 글…], raw: 붙여 넣은 글, s/e: 붙여 넣던 자리 }
  function pasteLines(t){
    return String(t || '').replace(/\r\n?/g, '\n').split('\n').map(function(l){
      return clean(l.replace(/\t+/g, ' · ').replace(/^\s*(?:[-*+•·▪◦‣○●□■☐☑✓✔]|\d{1,3}[.)])\s+/, '')).replace(/^(?:·\s*)+|(?:\s*·)+$/g, '');
    }).filter(Boolean);
  }
  function showPaste(){
    var list = pasted.list, room = Math.max(0, MAXN - total()), n = Math.min(list.length, room);
    el.pq.textContent = '붙여 넣은 목록 ' + list.length + '줄 — 한 줄에 카드 한 장씩 만들까요?';
    el.pv.textContent = (n < list.length ? '카드는 ' + MAXN + '장까지라 앞의 ' + n + '줄만 추가돼요 · ' : '') +
      '첫 줄 ' + q(list[0]) + ' · 끝 줄 ' + q(list[list.length - 1]);
    el.pall.textContent = n ? '카드 ' + n + '장으로 추가' : '자리가 없어요(' + MAXN + '장)';
    el.pall.disabled = !n;
    el.paste.hidden = false;
    focusQuiet(n ? el.pall : root.querySelector('.kb-pone'));
  }
  function hidePaste(refocus){ pasted = null; el.paste.hidden = true; if (refocus) focusQuiet(el.input); }
  el.input.addEventListener('paste', function(e){
    var t = ''; try { t = e.clipboardData ? (e.clipboardData.getData('text/plain') || e.clipboardData.getData('text')) : ''; } catch(x){}
    var list = /[\r\n]/.test(String(t).replace(/[\r\n\s]+$/, '')) ? pasteLines(t) : [];
    if (list.length < 2) return;                                            // 한 줄이면 보통처럼 붙여 넣기
    e.preventDefault();
    pasted = { list: list, raw: t, s: el.input.selectionStart, e: el.input.selectionEnd };
    showPaste();
  });
  el.input.addEventListener('input', function(){ if (pasted) hidePaste(false); });   // 그냥 이어서 적으면 묻는 칸은 닫음
  el.paste.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !pasted) return;
    if (b.classList.contains('kb-pno')){ hidePaste(true); say('붙여 넣기를 취소했어요'); return; }
    if (b.classList.contains('kb-pone')){                                    // 예전처럼 한 칸에 한 줄로 이어 붙임
      var v = el.input.value, s = pasted.s == null ? v.length : pasted.s, en = pasted.e == null ? s : pasted.e;
      var one = clean(pasted.raw.replace(/\t+/g, ' '));
      v = (v.slice(0, s) + one + v.slice(en)).slice(0, MAXT); el.input.value = v;
      var at = Math.min(s + one.length, v.length); hidePaste(true);
      try { el.input.setSelectionRange(at, at); } catch(x){}
      return;
    }
    if (b.classList.contains('kb-pall')){
      var room = Math.max(0, MAXN - total()), list = pasted.list.slice(0, room), now = NDT.now(), cut = pasted.list.length - list.length;
      if (!list.length){ hidePaste(true); say('카드는 ' + MAXN + '장까지 둘 수 있어요. 끝난 카드를 지운 뒤 추가하세요'); return; }
      var made = list.map(function(t){ return mk(t, now, now); });
      cols[0] = made.concat(cols[0]);                                       // 붙여 넣은 순서 그대로 맨 위에
      hidePaste(true); save(); render();
      made.forEach(function(x){ flash(x.id); });
      say('할 일 칸에 카드 ' + made.length + '장을 추가했어요' + (cut ? ' · ' + MAXN + '장이 넘어 ' + cut + '줄은 넣지 못했어요' : ''));
    }
  });
  el.paste.addEventListener('keydown', function(e){ if (e.key === 'Escape' && pasted){ e.preventDefault(); hidePaste(true); say('붙여 넣기를 취소했어요'); } });

  // ── 키보드로 순서 바꾸기: 카드 글·단추에 초점이 있을 때 Alt+↑↓ (컴퓨터의 끌어 놓기와 같은 일) ──
  el.board.addEventListener('keydown', function(e){
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || editing || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    var a = e.target, li = a && a.closest ? a.closest('.kb-card') : null; if (!li || a.tagName !== 'BUTTON') return;
    var p = find(li.getAttribute('data-id')); if (!p) return;
    e.preventDefault();
    var c = p[0], to = p[1] + (e.key === 'ArrowUp' ? -1 : 1), x = cols[c][p[1]], fk = focusKey();
    if (to < 0 || to >= cols[c].length){ say((to < 0 ? '이미 맨 위예요' : '이미 맨 아래예요') + ' · ' + q(x.t)); return; }
    move(x.id, c, to);
    if (fk) focusIn(fk[0], fk[1]);
    say(COLS[c].name + ' 칸 ' + (to + 1) + '번째로 옮겼어요 · ' + q(x.t));
  });

  // 고치는 칸은 글 길이만큼 늘어나는 칸(긴 카드도 폰에서 글 전체를 보며 고치게) — Enter 는 줄바꿈이 아니라 저장
  function startEdit(li, x){
    if (editing) return;
    var b = li.querySelector('.kb-txt'), inp = document.createElement('textarea'), done = false, id = x.id;
    inp.className = 'ndt-in kb-ed'; inp.value = x.t; inp.maxLength = MAXT; inp.rows = 1;
    inp.setAttribute('enterkeyhint', 'done');
    inp.setAttribute('aria-label', '카드 글 고치기 (Enter 저장 · Esc 취소)');
    function fit(){ inp.style.height = 'auto'; inp.style.height = (inp.scrollHeight + 2) + 'px'; }
    editing = id; li.draggable = false; b.replaceWith(inp);
    fit(); inp.addEventListener('input', fit);
    focusQuiet(inp);
    inp.select();
    // refocus: Enter·Esc로 끝냈을 때만 카드 글로 초점을 돌려줌(다른 곳을 눌러 끝났으면 누른 곳에 초점이 가게 둠)
    function end(keep, refocus){
      if (done) return; done = true; editing = null;
      var t = clean(inp.value), fresh = takeFresh(), p = find(id), y = p ? cols[p[0]][p[1]] : null;
      if (!y){ render(); say('다른 탭에서 이 카드를 지웠어요'); return; }
      if (keep && t && t !== y.t){ y.t = t; save(); say('카드 글을 고쳤어요'); }
      else if (keep && !t) say('빈 글로는 바꿀 수 없어요 · 카드를 지우려면 ✕를 두 번 누르세요');
      if (fresh) render(); else redraw(id);
      if (refocus) focusIn(id, '.kb-txt');
    }
    inp.addEventListener('keydown', function(e){
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter'){ e.preventDefault(); end(true, true); }
      else if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); end(false, true); }
    });
    inp.addEventListener('blur', function(){ end(true, false); });
  }

  el.board.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !el.board.contains(b)) return;
    var li = b.closest('.kb-card'); if (!li) return;
    var p = find(li.getAttribute('data-id')); if (!p) return;
    var c = p[0], x = cols[c][p[1]];
    if (b.classList.contains('kb-l') || b.classList.contains('kb-r')){
      var right = b.classList.contains('kb-r'), to = c + (right ? 1 : -1); if (to < 0 || to > 2) return;
      move(x.id, to, 0); focusIn(x.id, right ? '.kb-r' : '.kb-l');
      say(COLS[to].to + ' 옮겼어요 · ' + q(x.t));
    } else if (b.classList.contains('kb-del')){
      if (b.dataset.ndtArm !== '1') say(ARM + ' · ' + q(x.t), 3000);
      NDT.confirm2(b, ARM, function(){
        var r = find(x.id); if (!r) return;
        var col = cols[r[0]], next = col[r[1] + 1] || col[r[1] - 1], had = root.contains(document.activeElement);
        col.splice(r[1], 1); save(); render(); say('카드를 지웠어요 · ' + q(x.t));
        // 키보드로 지웠으면 옆 카드의 글(누르면 고치기 — 지우기 버튼이 아니라 실수로 연달아 지우지 않음)로 초점
        if (had){ if (next) focusIn(next.id, '.kb-txt'); else focusCol(r[0]); }
      });
    } else if (b.classList.contains('kb-txt')){ startEdit(li, x); }
  });

  // ── 끌어 놓기(컴퓨터): 다른 칸으로 옮기거나 같은 칸에서 순서 바꾸기 ──
  function clearOver(){ secs.forEach(function(s){ s.el.classList.remove('kb-over'); }); }
  function colAt(t){ var c = t && t.closest ? t.closest('.kb-col') : null; return c && el.board.contains(c) ? c : null; }
  el.board.addEventListener('dragstart', function(e){
    var li = e.target && e.target.closest ? e.target.closest('.kb-card') : null;
    if (!li || editing){ return; }
    var p = find(li.getAttribute('data-id')); if (!p) return;
    dragId = li.getAttribute('data-id');
    try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', cols[p[0]][p[1]].t); } catch(err){}
    li.classList.add('kb-dragging');
  });
  el.board.addEventListener('dragover', function(e){
    if (!dragId) return; var col = colAt(e.target); if (!col) return;
    e.preventDefault(); try { e.dataTransfer.dropEffect = 'move'; } catch(err){}
    secs.forEach(function(s){ s.el.classList.toggle('kb-over', s.el === col); });
  });
  el.board.addEventListener('dragleave', function(e){ if (!e.relatedTarget || !el.board.contains(e.relatedTarget)) clearOver(); });
  el.board.addEventListener('drop', function(e){
    if (!dragId) return; var col = colAt(e.target); if (!col) return;
    e.preventDefault();
    var id = dragId, to = +col.getAttribute('data-c'), y = e.clientY, idx = 0;
    var cards = col.querySelectorAll('.kb-card:not(.kb-dragging)');
    for (; idx < cards.length; idx++){ var r = cards[idx].getBoundingClientRect(); if (y < r.top + r.height / 2) break; }
    dragId = null; clearOver(); takeFresh();
    var m = move(id, to, idx);
    if (m) say(m.from === to ? '카드 순서를 바꿨어요' : COLS[to].to + ' 옮겼어요 · ' + q(m.x.t));
    else render();
  });
  el.board.addEventListener('dragend', function(){
    dragId = null; clearOver();
    Array.prototype.forEach.call(root.querySelectorAll('.kb-dragging'), function(n){ n.classList.remove('kb-dragging'); });
    if (takeFresh()) render();
  });

  $('.kb-sample').addEventListener('click', function(){
    var b = this;
    NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ cols = sample(); store.clear(); render(); say('예시 카드로 되돌렸어요'); });
  });

  // 자정이 지나거나 다른 탭에 있다 돌아왔을 때 날짜가 바뀌었으면 「오늘」 표시를 바로 고침
  NDT.onNewDay(refreshMeta);

  render();
});
