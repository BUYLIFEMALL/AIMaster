/* 응대 답변 모음 — 실제로 쓰는 최소 기능판
   질문·답변·분류 추가·고치기·지우기(두 번 눌러 확인) · 낱말로 찾기(찾은 낱말 표시) · 「답변 복사」 · 분류 칩으로 걸러 보기
   처음엔 예시 답변 10개 · 내 브라우저에 저장 · 예시로 되돌리기
   · 답변은 2천 자까지(넘으면 몰래 자르지 않고 글자 수로 알려 줌) · 고치는 칸에서 Esc 닫기 · Ctrl(⌘)+Enter 저장
   · 다른 탭에도 열어 두면 서로 맞춰짐(한쪽 탭이 다른 탭에서 넣은 답변을 덮어써 없애지 않게)
   · 저장이 안 되면 위쪽에 계속 보이는 안내 · 인쇄(Ctrl·⌘+P)는 지금 보이는 답변을 모두 펼친 상담 매뉴얼 */
NDT.register('reply-library', function(root, NDT){
  var store = NDT.store('reply-library');
  var MAXN = 300, MAXC = 12, MAXQ = 100, MAXA = 2000, IDRX = /^[a-z0-9]{4,24}$/;
  // 가상의 가게·쇼핑몰 기준 예시 — 기간·금액·시간은 「고치기」로 우리 기준에 맞게
  var SAMPLE = [
    ['배송', '주문한 상품은 언제 받을 수 있나요?', '안녕하세요, 고객님. 평일 오후 2시 전에 결제하신 주문은 당일 보내 드리며, 보통 1~2일 안에 받으실 수 있습니다(주말·공휴일 제외). 보내 드린 뒤 운송장 번호를 문자로 알려 드리겠습니다.'],
    ['배송', '배송 조회가 안 돼요', '기다리시게 해서 죄송합니다. 운송장 번호는 보낸 날 저녁에 택배사에 등록되어 다음 날 오전부터 조회되는 경우가 많습니다. 내일 오전에도 조회되지 않으면 주문하신 분 성함을 알려 주세요. 바로 확인해 드리겠습니다.'],
    ['교환·환불', '환불은 언제 되나요?', '돌려보내 주신 상품이 도착해 확인되면 영업일 기준 2일 안에 결제를 취소해 드립니다. 카드 결제는 카드사 사정에 따라 취소 확인까지 며칠 더 걸릴 수 있습니다.'],
    ['교환·환불', '다른 사이즈로 바꾸고 싶어요', '상품을 받으신 날부터 7일 안에 교환 신청해 주시면 됩니다. 단순 변심으로 바꾸실 때는 왕복 배송비가 들고, 상품 택을 떼지 않은 상태여야 합니다. 신청 방법을 문자로 보내 드릴까요?'],
    ['교환·환불', '상품이 망가져서 왔어요', '불편을 드려 정말 죄송합니다. 망가진 부분과 상자 사진을 보내 주시면 확인하는 대로 새 상품을 보내 드리거나 환불해 드리겠습니다. 이때 드는 배송비는 모두 저희가 부담합니다.'],
    ['예약', '예약을 바꾸거나 취소하고 싶어요', '방문 하루 전까지 전화나 문자로 알려 주시면 바꾸거나 취소해 드립니다. 당일 취소는 다른 손님을 모시기 어려워 양해 부탁드립니다.'],
    ['예약', '몇 명까지 예약할 수 있나요?', '한 번에 8명까지 예약하실 수 있습니다. 8명이 넘으면 날짜와 인원을 남겨 주세요. 자리를 확인해 따로 연락드리겠습니다.'],
    ['결제', '세금계산서를 받을 수 있나요?', '네, 발행해 드립니다. 사업자등록증 사본과 계산서를 받으실 메일 주소를 보내 주시면 결제를 확인한 뒤 발행해 드리겠습니다.'],
    ['결제', '견적서를 먼저 받을 수 있을까요?', '물론입니다. 필요하신 품목과 수량, 받으실 날짜를 알려 주시면 오늘 안에 견적서를 메일로 보내 드리겠습니다.'],
    ['안내', '영업시간이 어떻게 되나요?', '평일은 오전 10시부터 오후 7시까지, 토요일은 오후 3시까지 문을 엽니다. 일요일과 공휴일은 쉽니다. 점심시간(낮 12시~1시)에는 전화 연결이 늦을 수 있습니다.']
  ];
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function normA(s){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }
  function cleanA(s){ return normA(s).slice(0, MAXA); }
  function mk(c, q, a, ex, id){ return { id: id || NDT.uid(), c: clean(c, MAXC) || '기타', q: clean(q, MAXQ), a: cleanA(a), ex: !!ex }; }
  function sample(){ return SAMPLE.map(function(x){ return mk(x[0], x[1], x[2], true); }); }
  // 답변 번호(id)도 저장 — 다른 탭에서 바뀐 내용을 불러와도 펼친 답변·고치던 답변을 그대로 찾게
  function load(){
    var s = store.get(null), seen = {};
    if (!s || !Array.isArray(s.items)) return sample();
    var out = [];
    s.items.forEach(function(x){
      if (!x || out.length >= MAXN) return;
      var id = typeof x.id === 'string' && IDRX.test(x.id) && !seen[x.id] ? x.id : '', it = mk(x.c, x.q, x.a, x.ex, id);
      if (it.q && it.a){ seen[it.id] = 1; out.push(it); }
    });
    return out;
  }
  // 저장이 안 되면(사이트 데이터 차단·공간 부족) 위쪽에 계속 보이는 안내 — 잠깐 뜨는 알림 글은 다음 알림에 덮여 놓치기 쉬워서
  function save(){
    var ok = store.set({ items: items.map(function(x){ var o = { id: x.id, c: x.c, q: x.q, a: x.a }; if (x.ex) o.ex = true; return o; }) });
    el.warn.hidden = !!ok;
    return ok;
  }

  // edit = 고치는 중인 것 { id: 'new' 또는 답변 id, c, q, a, o: 처음 값 } — 화면을 다시 그려도 적던 글이 남게 여기 둠
  var items = load(), cat = '', query = '', open = {}, edit = null, sayT = 0;
  var IDP = 'rl' + NDT.uid().slice(0, 6) + '-';   // 같은 화면에 이 도구가 둘 있어도 id 가 겹치지 않게

  root.innerHTML =
    '<div class="rl-top"><input type="search" class="ndt-in rl-find" maxlength="40" placeholder="찾기 · 예: 환불, 배송 조회" aria-label="답변 찾기" autocomplete="off">' +
      '<button type="button" class="ndt-btn pri rl-new" aria-expanded="false">+ 새 답변</button></div>' +
    '<div class="rl-chips" role="group" aria-label="분류로 걸러 보기"></div>' +
    '<p class="rl-stat"><span class="rl-info"></span><span class="rl-msg" role="status" aria-live="polite"></span></p>' +
    '<p class="rl-warn" role="alert" hidden>⚠ 이 브라우저에 저장하지 못했어요(저장이 막혔거나 꽉 찼어요) · 창을 닫거나 새로고침하면 넣은 답변이 사라질 수 있어요</p>' +
    '<div class="rl-slot"></div>' +
    '<p class="rl-note" hidden>들어 있는 답변은 예시예요. 「고치기」로 우리 기준(기간·금액·시간)에 맞게 바꿔 쓰세요.</p>' +
    '<ul class="rl-list"></ul>' +
    '<div class="rl-none" hidden></div>' +
    '<div class="rl-tail"><button type="button" class="ndt-btn sm ghost rl-sample">예시로 되돌리기</button>' +
      '<span class="ndt-muted">답변은 이 브라우저에만 저장돼요 · 질문을 누르면 답변 전체가 보여요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { find: $('.rl-find'), newb: $('.rl-new'), chips: $('.rl-chips'), stat: $('.rl-stat'), info: $('.rl-info'), msg: $('.rl-msg'), slot: $('.rl-slot'), note: $('.rl-note'), list: $('.rl-list'), none: $('.rl-none'), warn: $('.rl-warn') };

  // ── 찾기: 띄어쓰기는 무시하고, 낱말을 여러 개 적으면 모두 들어 있는 답변만 ──
  function low(s){ return String(s).replace(/[A-Z]/g, function(ch){ return ch.toLowerCase(); }); }   // 글자 수가 그대로인 소문자화(표시 위치 계산용)
  function toks(){ return low(query).split(/\s+/).filter(Boolean); }
  function hits(x, ts){
    if (!ts.length) return true;
    var h = low(x.c + x.q + x.a).replace(/\s+/g, '');
    return ts.every(function(t){ return h.indexOf(t) >= 0; });
  }
  function matches(x, ts){ return (!cat || x.c === cat) && hits(x, ts); }
  // 고치는 중인 답변은 찾기·분류에 안 걸려도 계속 보이게(적던 글이 화면에서 사라지지 않게)
  function visible(){ var ts = toks(); return items.filter(function(x){ return matches(x, ts) || (edit && edit.id === x.id); }); }
  // 찾은 낱말에 형광펜 — 글자는 모두 NDT.esc 로 감싸고 <mark>만 덧붙임
  //   찾기처럼 띄어쓰기는 무시하고 표시(「배송조회」로 찾아도 「배송 조회」에 형광펜)
  function hl(text, ts){
    text = String(text);
    if (!ts.length) return NDT.esc(text);
    var l = low(text), comp = '', map = [], marks = [];
    for (var k = 0; k < l.length; k++) if (!/\s/.test(l.charAt(k))){ map.push(k); comp += l.charAt(k); }
    ts.forEach(function(t){ var i = 0; while ((i = comp.indexOf(t, i)) >= 0){ marks.push([map[i], map[i + t.length - 1] + 1]); i += t.length; } });
    if (!marks.length) return NDT.esc(text);
    marks.sort(function(a, b){ return a[0] - b[0] || b[1] - a[1]; });
    var out = '', pos = 0;
    marks.forEach(function(m){ if (m[1] <= pos) return; var s = Math.max(m[0], pos); out += NDT.esc(text.slice(pos, s)) + '<mark>' + NDT.esc(text.slice(s, m[1])) + '</mark>'; pos = m[1]; });
    return out + NDT.esc(text.slice(pos));
  }
  function byId(id){ for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function cats(){
    var n = {}, list = [];
    items.forEach(function(x){ if (!(x.c in n)){ n[x.c] = 0; list.push(x.c); } n[x.c]++; });
    return list.map(function(c){ return [c, n[c]]; });
  }
  // 알림 글은 개수 줄 자리에 잠깐 보였다가 돌아감(목록이 아래로 밀리지 않게) · 한 줄이라 중요한 말을 앞에
  //   ms: 보이는 시간(지우기 확인 글은 확인이 풀리는 3초에 맞춰 사라지게)
  function say(t, ms){
    el.msg.textContent = t; el.stat.classList.add('has-msg'); clearTimeout(sayT);
    sayT = setTimeout(function(){ el.msg.textContent = ''; el.stat.classList.remove('has-msg'); }, ms || 5000);
  }
  function focusQuiet(n){ if (!n) return; try { n.focus({ preventScroll: true }); } catch(e){ n.focus(); } }
  // 답변 칸은 글 길이만큼 늘어나게(긴 답변을 고칠 때 안에서 스크롤하지 않게)
  function grow(ta){ ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 4, 360) + 'px'; }
  function growAll(){ Array.prototype.forEach.call(root.querySelectorAll('.rl-fa'), grow); }

  // 답변 글자 수 — 넘으면 빨강 + 얼마나 줄일지(붙여 넣은 긴 답변을 몰래 자르지 않음)
  function countText(v){ var n = normA(v).length; return { n: n, over: n > MAXA, t: NDT.won(n) + ' / ' + NDT.won(MAXA) + '자' + (n > MAXA ? ' · ' + NDT.won(n - MAXA) + '자를 줄여 주세요' : '') }; }
  function paintCount(f){ var o = countText(edit.a), s = f && f.querySelector('.rl-fn'); if (!s) return; s.textContent = o.t; s.classList.toggle('over', o.over); }
  function formHtml(){
    var isNew = edit.id === 'new', cn = countText(edit.a);
    return '<div class="rl-form" role="group" aria-label="' + (isNew ? '새 답변 넣기' : '답변 고치기') + '">' +
      '<p class="rl-fk">' + (isNew ? '새 답변 넣기' : '답변 고치기') + '</p>' +
      '<label class="rl-l"><span>고객 질문</span><input class="ndt-in rl-fq" maxlength="' + MAXQ + '" placeholder="예: 환불은 언제 되나요?" value="' + NDT.esc(edit.q) + '" autocomplete="off"></label>' +
      '<label class="rl-l"><span>보낼 답변</span><textarea class="ndt-in rl-fa" rows="4" placeholder="고객에게 보낼 문장을 그대로 적어 주세요">' + NDT.esc(edit.a) + '</textarea></label>' +
      '<p class="rl-fn' + (cn.over ? ' over' : '') + '">' + cn.t + '</p>' +
      '<label class="rl-l"><span>분류</span><input class="ndt-in rl-fc" maxlength="' + MAXC + '" placeholder="예: 배송 (비우면 기타)" value="' + NDT.esc(edit.c) + '" autocomplete="off"></label>' +
      '<div class="rl-picks" role="group" aria-label="있는 분류에서 고르기">' + cats().map(function(p){
        return '<button type="button" class="rl-pick" data-c="' + NDT.esc(p[0]) + '" aria-pressed="' + (clean(edit.c, MAXC) === p[0]) + '">' + NDT.esc(p[0]) + '</button>';
      }).join('') + '</div>' +
      '<p class="rl-ferr" role="alert"></p>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri rl-save">' + (isNew ? '저장' : '고친 내용 저장') + '</button><button type="button" class="ndt-btn rl-cancel">취소</button>' +
        '<span class="ndt-muted rl-keys">Ctrl(⌘)+Enter 저장 · Esc 닫기</span></div>' +
    '</div>';
  }
  function itemHtml(x, ts){
    if (edit && edit.id === x.id) return '<li class="rl-it rl-editing" data-id="' + x.id + '">' + formHtml() + '</li>';
    var on = !!open[x.id], qid = IDP + x.id, db = ' aria-describedby="' + qid + '"';   // 화면 읽기: 「답변 복사」 등이 어느 질문의 단추인지
    return '<li class="rl-it' + (on ? ' open' : '') + '" data-id="' + x.id + '">' +
      '<div class="rl-row">' +
        '<button type="button" class="rl-qb" aria-expanded="' + on + '">' +
          '<span class="rl-cat">' + hl(x.c, ts) + '</span><span class="rl-qt" id="' + qid + '">' + hl(x.q, ts) + '</span>' +
          '<span class="rl-pv" aria-hidden="true">' + hl(x.a.split('\n')[0], ts) + '</span>' +
        '</button>' +
        '<button type="button" class="ndt-btn sm rl-copy"' + db + '>답변 복사</button>' +
      '</div>' +
      '<div class="rl-body"' + (on ? '' : ' hidden') + '>' +
        '<p class="rl-a">' + hl(x.a, ts) + '</p>' +
        '<div class="rl-acts"><button type="button" class="ndt-btn sm rl-edit"' + db + '>고치기</button><button type="button" class="ndt-btn sm rl-del"' + db + '>지우기</button></div>' +
      '</div></li>';
  }
  function renderChips(){
    var cs = cats();
    if (cat && !cs.some(function(p){ return p[0] === cat; })) cat = '';
    el.chips.innerHTML = '<button type="button" class="rl-chip" data-c="" aria-pressed="' + !cat + '">전체 <i>' + items.length + '</i></button>' +
      cs.map(function(p){ return '<button type="button" class="rl-chip" data-c="' + NDT.esc(p[0]) + '" aria-pressed="' + (cat === p[0]) + '">' + NDT.esc(p[0]) + ' <i>' + p[1] + '</i></button>'; }).join('');
  }
  function renderSlot(){
    var on = !!(edit && edit.id === 'new');
    el.slot.innerHTML = on ? formHtml() : '';
    el.newb.setAttribute('aria-expanded', String(on));
    growAll();
  }
  function renderList(){
    var ts = toks(), vis = visible(), n = vis.filter(function(x){ return matches(x, ts); }).length;
    el.list.innerHTML = vis.map(function(x){ return itemHtml(x, ts); }).join('');
    var where = cat ? '「' + cat + '」에서 ' : '';
    el.info.textContent = query ? where + '‘' + query + '’ 찾은 답변 ' + n + '개'
      : cat ? '「' + cat + '」 답변 ' + n + '개 · 전체 ' + items.length + '개'
      : '답변 ' + items.length + '개';
    if (vis.length){ el.none.hidden = true; el.none.innerHTML = ''; }
    else {
      el.none.hidden = false;
      el.none.innerHTML = !items.length ? '<p>답변이 없어요. 「+ 새 답변」으로 자주 받는 질문과 답변을 넣어 두세요.</p>'
        : '<p>찾는 답변이 없어요.</p>' + (query ? '<button type="button" class="ndt-btn sm rl-fromq">‘' + NDT.esc(query.slice(0, 20)) + (query.length > 20 ? '…' : '') + '’ 질문으로 새 답변 만들기</button>' : '');
    }
    el.note.hidden = !items.some(function(x){ return x.ex; });
    growAll();
  }
  function renderAll(){ renderChips(); renderSlot(); renderList(); }

  function setQuery(v){
    query = String(v || '').trim().slice(0, 40); open = {};
    if (query){ var vis = visible(); if (vis.length <= 5) vis.forEach(function(x){ open[x.id] = true; }); }   // 찾은 답변이 적으면 펼쳐서 보여 주기
    renderList();
  }
  function formOf(id){ return id === 'new' ? el.slot.querySelector('.rl-form') : el.list.querySelector('.rl-it[data-id="' + id + '"] .rl-form'); }
  function openForm(id, d){
    edit = { id: id, c: d.c || '', q: d.q || '', a: d.a || '' };
    edit.o = edit.c + '\u0000' + edit.q + '\u0000' + edit.a;                 // 처음 값(Esc로 닫을 때 바뀐 게 있는지 보려고)
    renderSlot(); renderList();
    var f = formOf(id); if (!f) return;
    var to = f.querySelector(edit.q ? '.rl-fa' : '.rl-fq');
    focusQuiet(to);
    try { to.setSelectionRange(to.value.length, to.value.length); } catch(e){}   // 커서는 글 끝에(이어 쓰기 쉽게)
    if (f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
  }
  function closeForm(){
    var id = edit && edit.id; edit = null; renderSlot(); renderList();
    if (id && id !== 'new'){ var li = el.list.querySelector('.rl-it[data-id="' + id + '"]'); focusQuiet(li && li.querySelector('.rl-qb')); }
    else focusQuiet(el.newb);
  }
  function markPicks(f){
    var v = clean(f.querySelector('.rl-fc').value, MAXC);
    Array.prototype.forEach.call(f.querySelectorAll('.rl-pick'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-c') === v)); });
  }
  function commit(f){
    var q = clean(edit.q, MAXQ), a = normA(edit.a), c = clean(edit.c, MAXC) || '기타', err = f.querySelector('.rl-ferr');
    if (!q || !a){
      err.textContent = !q && !a ? '고객 질문과 보낼 답변을 적어 주세요' : !q ? '고객 질문을 적어 주세요' : '보낼 답변을 적어 주세요';
      focusQuiet(f.querySelector(q ? '.rl-fa' : '.rl-fq')); return;
    }
    if (a.length > MAXA){
      err.textContent = '답변이 너무 길어요 · ' + NDT.won(MAXA) + '자까지 넣을 수 있어요(지금 ' + NDT.won(a.length) + '자)';
      focusQuiet(f.querySelector('.rl-fa')); return;
    }
    var isNew = edit.id === 'new', x = isNew ? null : byId(edit.id), gone = !isNew && !x;
    if (!x){                                                                  // 새 답변 · 또는 다른 탭에서 지운 답변 → 새로 넣어 적던 글을 살림
      if (items.length >= MAXN){ err.textContent = '답변은 ' + MAXN + '개까지 넣을 수 있어요. 안 쓰는 답변을 지운 뒤 넣어 주세요'; return; }
      x = mk(c, q, a, false); items.unshift(x);
    } else { x.c = c; x.q = q; x.a = a; x.ex = false; }
    edit = null; open[x.id] = true;
    if (cat && cat !== x.c) cat = '';                                        // 저장한 답변이 꼭 보이게
    if (query && !hits(x, toks())){ query = ''; el.find.value = ''; }
    var saved = save(); renderAll();
    say(saved ? (isNew ? '새 답변을 저장했어요' : gone ? '다른 탭에서 지운 답변이라 새 답변으로 저장했어요' : '고친 답변을 저장했어요')
      : (isNew || gone ? '새 답변을 넣었어요' : '고친 답변을 넣었어요') + ' · 브라우저에는 저장하지 못했어요');
    var li = el.list.querySelector('.rl-it[data-id="' + x.id + '"]');
    if (li){
      focusQuiet(li.querySelector('.rl-copy'));
      if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
      li.classList.add('rl-flash'); setTimeout(function(){ li.classList.remove('rl-flash'); }, 1200);
    }
  }

  root.addEventListener('input', function(e){
    var t = e.target;
    if (t === el.find){ setQuery(t.value); return; }
    if (!edit || !t.closest || !t.closest('.rl-form')) return;
    if (t.classList.contains('rl-fq')) edit.q = t.value;
    else if (t.classList.contains('rl-fa')){ edit.a = t.value; grow(t); paintCount(t.closest('.rl-form')); }
    else if (t.classList.contains('rl-fc')){ edit.c = t.value; markPicks(t.closest('.rl-form')); }
    var err = t.closest('.rl-form').querySelector('.rl-ferr'); if (err && err.textContent) err.textContent = '';
    edit.esc = 0;
  });
  // 찾기 칸에서 Esc: 찾기 지우기(브라우저가 이미 지웠어도 다시 그림)
  el.find.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !e.isComposing){ el.find.value = ''; setQuery(''); } });
  // 고치는 칸 키보드: 질문 칸 Enter → 답변 칸으로 · 분류 칸 Enter·Ctrl(⌘)+Enter → 저장
  //   Esc → 닫기(적은 게 바뀌었으면 한 번 더 눌러야 닫힘 — 실수로 적던 글을 잃지 않게)
  root.addEventListener('keydown', function(e){
    var t = e.target, f = edit && t.closest ? t.closest('.rl-form') : null;
    if (!f || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)){ e.preventDefault(); commit(f); }
    else if (e.key === 'Enter' && t.classList.contains('rl-fq')){ e.preventDefault(); focusQuiet(f.querySelector('.rl-fa')); }
    else if (e.key === 'Enter' && t.classList.contains('rl-fc')){ e.preventDefault(); commit(f); }
    else if (e.key === 'Escape'){
      e.preventDefault(); e.stopPropagation();
      var changed = edit.c + '\u0000' + edit.q + '\u0000' + edit.a !== edit.o;
      if (!changed || (edit.esc && NDT.now() - edit.esc < 3000)){ closeForm(); return; }
      edit.esc = NDT.now();
      f.querySelector('.rl-ferr').textContent = '적던 내용이 있어요 · 한 번 더 Esc를 누르면 저장하지 않고 닫아요';
    }
  });

  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('rl-chip')){ cat = b.getAttribute('data-c') || ''; renderChips(); renderList(); return; }
    if (b === el.newb){
      if (edit && edit.id === 'new'){ var f0 = formOf('new'); focusQuiet(f0 && f0.querySelector('.rl-fq')); return; }
      openForm('new', { c: cat }); return;
    }
    if (b.classList.contains('rl-fromq')){ openForm('new', { c: cat, q: query }); return; }
    if (b.classList.contains('rl-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){
        items = sample(); store.clear(); cat = ''; query = ''; el.find.value = ''; open = {}; edit = null;
        renderAll(); say('예시 답변 ' + items.length + '개로 되돌렸어요');
      });
      return;
    }
    var f = b.closest('.rl-form');
    if (f && edit){
      if (b.classList.contains('rl-pick')){ var inp = f.querySelector('.rl-fc'); inp.value = b.getAttribute('data-c'); edit.c = inp.value; markPicks(f); }
      else if (b.classList.contains('rl-save')) commit(f);
      else if (b.classList.contains('rl-cancel')) closeForm();
      return;
    }
    var li = b.closest('.rl-it'), x = li ? byId(li.getAttribute('data-id')) : null; if (!x) return;
    if (b.classList.contains('rl-qb')){
      open[x.id] = !open[x.id];
      li.classList.toggle('open', !!open[x.id]); b.setAttribute('aria-expanded', String(!!open[x.id]));
      li.querySelector('.rl-body').hidden = !open[x.id];
    } else if (b.classList.contains('rl-copy')){
      if (b.dataset.busy) return;                       // 「복사됨」 표시 중에 또 누르면 무시(글자가 굳지 않게)
      b.dataset.busy = '1';
      // 단추 글은 짧게(「복사됨」·「아래에서 복사」) — 공통 런타임의 긴 글은 작은 단추를 넓혀 질문 칸을 눌러 버려서 btn 을 넘기지 않음
      NDT.copy(x.a, { fallbackParent: li }).then(function(ok){
        b.textContent = ok ? '복사됨' : '아래에서 복사'; b.classList.toggle('ndt-ok', ok);
        say(ok ? '답변을 복사했어요 · 붙여 넣으세요' : '자동 복사가 막혔어요 · 아래 글상자에서 복사하세요');
        setTimeout(function(){ b.textContent = '답변 복사'; b.classList.remove('ndt-ok'); delete b.dataset.busy; }, 1800);
      });
    } else if (b.classList.contains('rl-edit')){
      openForm(x.id, { c: x.c, q: x.q, a: x.a });
    } else if (b.classList.contains('rl-del')){
      if (b.dataset.ndtArm !== '1') say('한 번 더 누르면 지워요 · ‘' + x.q + '’', 3000);
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){
        var vis = visible(), k = vis.indexOf(x), next = vis[k + 1] || vis[k - 1], had = root.contains(document.activeElement);
        items = items.filter(function(y){ return y.id !== x.id; }); delete open[x.id];
        save(); renderAll(); say('답변을 지웠어요 · ‘' + x.q + '’');
        // 키보드로 지웠으면 옆 답변의 질문(누르면 펼치기 — 지우기 버튼이 아니라 실수로 연달아 지우지 않음)으로 초점
        if (had){ var li2 = next && el.list.querySelector('.rl-it[data-id="' + next.id + '"]'); focusQuiet(li2 ? li2.querySelector('.rl-qb, .rl-fq') : items.length ? el.find : el.newb); }
      });
    }
  });

  // ── 다른 탭에서 바뀐 내용 받아 오기: 펼친 답변·고치던 글·초점 자리는 그대로 ──
  function focusKey(){
    var a = document.activeElement; if (!a || !root.contains(a) || !a.closest || a === el.find || a === el.newb) return null;
    var cls = ['rl-fq', 'rl-fa', 'rl-fc', 'rl-qb', 'rl-copy', 'rl-edit', 'rl-del', 'rl-save', 'rl-cancel', 'rl-chip', 'rl-pick', 'rl-fromq'].filter(function(k){ return a.classList.contains(k); })[0];
    if (!cls) return null;
    var li = a.closest('.rl-it'), f = a.closest('.rl-form');
    return { cls: cls, id: li ? li.getAttribute('data-id') : f ? 'new' : '', c: a.getAttribute('data-c'), s: a.selectionStart, e: a.selectionEnd };
  }
  function restoreFocus(k){
    if (!k) return;
    var scope = k.id === 'new' ? el.slot : k.id ? el.list.querySelector('.rl-it[data-id="' + k.id + '"]') : root;
    if (!scope) return;
    var n = null; Array.prototype.forEach.call(scope.querySelectorAll('.' + k.cls), function(b){ if (!n || (k.c != null && b.getAttribute('data-c') === k.c)) n = b; });
    if (!n) return;
    focusQuiet(n);
    if (typeof k.s === 'number' && n.setSelectionRange) try { n.setSelectionRange(k.s, k.e); } catch(e){}
  }
  store.onChange(function(){
    var fk = focusKey(), lost = false;
    items = load();
    if (edit && edit.id !== 'new' && !byId(edit.id)){ if (fk && fk.id === edit.id) fk.id = 'new'; edit.id = 'new'; lost = true; }
    renderAll(); restoreFocus(fk);
    if (lost) say('다른 탭에서 고치던 답변을 지웠어요 · 적던 글은 새 답변 칸으로 옮겼어요');
  });

  renderAll();
});
