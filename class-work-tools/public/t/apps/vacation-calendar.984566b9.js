/* 휴가 현황 달력 — 실제로 쓰는 최소 기능판
   사람 목록(이름·색) · 휴가 넣기(사람·시작일~끝일·종류·메모) → 한 달 달력에 이름표 · 이전·다음 달·오늘 · 주말 흐리게(공휴일 계산 없음)
   같은 날 빠지는 사람이 정한 수(처음 2명) 이상이면 그날 칸 경고 색 · 사람별 이번 달 휴가 일수(연차 1·반차 0.5, 주말 뺌)와 외근·교육 등 일수
   날짜 칸을 누르면 그날 휴가 목록·그날로 넣기 · 휴가 고치기·지우기 · 이번 달 목록 글 복사 · 내 브라우저에 저장 · 예시로 되돌리기
   ⛔ 연차 발생·남은 일수 계산은 하지 않음(회사 규정마다 다름) */
NDT.register('vacation-calendar', function(root, NDT){
  var store = NDT.store('vacation-calendar');
  var MAXP = 60, MAXI = 1000, MAXSPAN = 92, DRX = /^\d{4}-\d{2}-\d{2}$/, IDRX = /^[a-z0-9]{4,24}$/;
  var COLORS = ['#2F5BD3', '#0D7A43', '#B4500A', '#7A3FC4', '#C2185B', '#00838F', '#6D4C41', '#4A5568'];
  var CNAME = ['파랑', '초록', '주황', '보라', '분홍', '청록', '갈색', '회색'];
  var KINDS = [
    { v: 'al', t: '연차', mk: '', w: 1, leave: true },
    { v: 'am', t: '오전 반차', mk: '오전', w: 0.5, leave: true },
    { v: 'pm', t: '오후 반차', mk: '오후', w: 0.5, leave: true },
    { v: 'out', t: '외근·출장', mk: '외근', w: 1, leave: false },
    { v: 'edu', t: '교육', mk: '교육', w: 1, leave: false },
    { v: 'etc', t: '기타', mk: '기타', w: 1, leave: false }
  ];
  var KIND = {}; KINDS.forEach(function(k){ KIND[k.v] = k; });
  var WD = '일월화수목금토';

  // 예시 — 가상의 팀원(실존 인물 아님) · 날짜는 여는 날 기준 [사람 번호, 시작(오늘+n), 끝(오늘+n), 종류]
  var SP = [['김민준', 0], ['이서연', 1], ['박도윤', 2], ['최하은', 3]];
  var SI = [[3, -1, 0, 'out', '지방 거래처'], [2, 0, 0, 'am', ''], [0, 3, 4, 'al', ''], [1, 3, 3, 'pm', '병원'], [2, 6, 6, 'edu', '안전 교육'], [1, 12, 14, 'al', '가족 여행']];
  // 기준일: 오늘(주말이면 가까운 평일) — 월말이라 예시가 다음 달로 넘어가면 이번 달 안으로 당김 · 주말에 걸린 시작일은 월요일로 밀어 「0일」 예시가 없게
  function sampleBase(t){
    var me = NDT.dayKey(new Date(+t.slice(0, 4), +t.slice(5, 7), 0).getTime()), b = t;
    if (NDT.addDays(b, 15) > me) b = NDT.addDays(me, -15);
    if (b < t.slice(0, 8) + '02') b = t.slice(0, 8) + '02';
    var d = new Date(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)).getDay();
    if (d === 6) b = NDT.addDays(b, b.slice(0, 7) === NDT.addDays(b, 2).slice(0, 7) && NDT.addDays(b, 17) <= me ? 2 : -1);
    else if (d === 0) b = NDT.addDays(b, NDT.addDays(b, 16) <= me ? 1 : -2);
    return b;
  }
  function wkday(k){ var d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)).getDay(); return d === 6 ? NDT.addDays(k, 2) : d === 0 ? NDT.addDays(k, 1) : k; }
  function sample(){
    var t = sampleBase(NDT.dayKey(NDT.now())), people = SP.map(function(x){ return { id: NDT.uid(), n: x[0], c: x[1], x: 1 }; });
    return { people: people, items: SI.map(function(x){
      var s0 = NDT.addDays(t, x[1]), s = x[1] < 0 ? s0 : wkday(s0), e = NDT.addDays(s, x[2] - x[1]);
      return { id: NDT.uid(), p: people[x[0]].id, s: s, e: e, k: x[3], m: x[4], x: 1 };
    }), lim: 2 };
  }
  function clean(s, max){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max); }
  function validDay(d){ if (!DRX.test(String(d))) return false; var p = d.split('-'); var x = new Date(+p[0], +p[1] - 1, +p[2]); return x.getMonth() === +p[1] - 1 && x.getDate() === +p[2]; }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !Array.isArray(s.people) || !Array.isArray(s.items)) return sample();
    var seen = {}, people = [];
    s.people.forEach(function(x){
      if (!x || people.length >= MAXP) return; var n = clean(x.n, 20); if (!n) return;
      var id = typeof x.id === 'string' && IDRX.test(x.id) && !seen[x.id] ? x.id : NDT.uid(); seen[id] = 1;
      people.push({ id: id, n: n, c: (x.c >= 0 && x.c < COLORS.length) ? Math.floor(x.c) : people.length % COLORS.length, x: x.x ? 1 : 0 });
    });
    var pid = {}; people.forEach(function(p){ pid[p.id] = 1; });
    var items = [];
    s.items.forEach(function(x){
      if (!x || items.length >= MAXI || !pid[x.p] || !validDay(x.s) || !validDay(x.e) || x.e < x.s || !KIND[x.k]) return;
      var id = typeof x.id === 'string' && IDRX.test(x.id) && !seen[x.id] ? x.id : NDT.uid(); seen[id] = 1;
      items.push({ id: id, p: x.p, s: x.s, e: x.e, k: x.k, m: clean(x.m, 40), x: x.x ? 1 : 0 });
    });
    var lim = Math.floor(Number(s.lim)); if (!(lim >= 1 && lim <= 30)) lim = 2;
    return { people: people, items: items, lim: lim };
  }
  var st = fromSaved(store.get(null)), saveOk = true;
  var today = NDT.dayKey(NDT.now()), ym = today.slice(0, 7), sel = today, editing = null;
  function save(){ saveOk = store.set(st); paintNote(); }

  // ── 날짜 계산(달력 날짜 기준 — 공휴일·회사 쉬는 날은 넣지 않음) ──
  function dow(key){ var p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getDay(); }
  function weekend(key){ var d = dow(key); return d === 0 || d === 6; }
  function monthStart(m){ return m + '-01'; }
  function monthEnd(m){ var p = m.split('-'); return NDT.dayKey(new Date(+p[0], +p[1], 0).getTime()); }
  function shiftMonth(m, n){ var p = m.split('-'); return NDT.dayKey(new Date(+p[0], +p[1] - 1 + n, 1).getTime()).slice(0, 7); }
  function person(id){ for (var i = 0; i < st.people.length; i++) if (st.people[i].id === id) return st.people[i]; return null; }
  function pIndex(id){ for (var i = 0; i < st.people.length; i++) if (st.people[i].id === id) return i; return 999; }
  function itemById(id){ for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }
  // [from, to] 사이 주말 뺀 날 수 × 종류 무게(반차 0.5)
  function weight(it, from, to){
    var a = it.s > from ? it.s : from, b = it.e < to ? it.e : to, n = 0;
    if (a > b) return 0;
    for (var d = a, g = 0; d <= b && g < 400; d = NDT.addDays(d, 1), g++) if (!weekend(d)) n++;
    return n * KIND[it.k].w;
  }
  function num(x){ x = Math.round(x * 2) / 2; return String(x); }
  function range(it){ return it.s === it.e ? NDT.dateKo(it.s) : NDT.dateKo(it.s) + '~' + NDT.dateKo(it.e); }
  function monthTitle(m){ var p = m.split('-'); return (+p[0]) + '년 ' + (+p[1]) + '월'; }
  function shortName(n){ n = String(n).trim(); return /^[가-힣]{3}$/.test(n) ? n.slice(1) : n.slice(0, 3); }
  function color(p){ return COLORS[p ? p.c : 7]; }

  // 이번 달 정리: 날마다 빠지는 사람 · 사람별 일수 · 목록
  function monthData(){
    var a = monthStart(ym), b = monthEnd(ym), days = {}, per = {}, list = [];
    st.people.forEach(function(p){ per[p.id] = { leave: 0, other: 0 }; });
    st.items.forEach(function(it){
      if (it.e < a || it.s > b) return;
      list.push(it);
      var wgt = weight(it, a, b); if (per[it.p]) per[it.p][KIND[it.k].leave ? 'leave' : 'other'] += wgt;
      var from = it.s > a ? it.s : a, to = it.e < b ? it.e : b;
      for (var d = from, g = 0; d <= to && g < 40; d = NDT.addDays(d, 1), g++) (days[d] = days[d] || []).push(it);
    });
    list.sort(function(x, y){ return x.s < y.s ? -1 : x.s > y.s ? 1 : pIndex(x.p) - pIndex(y.p); });
    Object.keys(days).forEach(function(d){ days[d].sort(function(x, y){ return pIndex(x.p) - pIndex(y.p); }); });
    return { a: a, b: b, days: days, per: per, list: list };
  }
  function heads(list){ var s = {}; list.forEach(function(it){ s[it.p] = 1; }); return Object.keys(s).length; }
  function many(d, list){ return !weekend(d) && list && heads(list) >= st.lim; }

  // ── 화면 ──
  var fid = 'vc' + NDT.uid().slice(0, 6);
  root.innerHTML =
    '<div class="vc-ex" hidden><p>(예시) 가상의 팀원 4명과 휴가가 들어 있어요. 우리 팀 이름으로 바꾸거나 예시만 지우고 시작하세요.</p>' +
      '<button type="button" class="ndt-btn sm vc-exdel">예시만 지우기</button></div>' +
    '<div class="vc-bar">' +
      '<div class="vc-nav"><button type="button" class="ndt-btn vc-prev" aria-label="이전 달">◀ 이전</button>' +
        '<h3 class="vc-title" aria-live="polite"></h3>' +
        '<button type="button" class="ndt-btn vc-next" aria-label="다음 달">다음 ▶</button>' +
        '<button type="button" class="ndt-btn ghost vc-today">오늘</button></div>' +
      '<label class="vc-limw">같은 날 <input type="number" class="ndt-in vc-lim" min="1" max="30" inputmode="numeric" aria-label="경고할 인원"> 명 이상 빠지면 빨간 칸</label>' +
    '</div>' +
    '<div class="vc-main">' +
      '<div class="vc-calw">' +
        '<div class="vc-wd" aria-hidden="true">' + WD.split('').map(function(w, i){ return '<span class="' + (i === 0 || i === 6 ? 'vc-wkd' : '') + '">' + w + '</span>'; }).join('') + '</div>' +
        '<div class="vc-cal" role="grid" aria-label="휴가 달력 — 날짜를 누르면 그날 휴가를 보고 넣을 수 있어요"></div>' +
        '<p class="vc-legend ndt-muted"><span class="vc-lg vc-lg-al"></span>연차 <span class="vc-lg vc-lg-half"></span>반차 <span class="vc-lg vc-lg-out"></span>외근·출장·교육·기타 <span class="vc-lg vc-lg-many"></span><span class="vc-limt"></span></p>' +
      '</div>' +
      '<div class="vc-side">' +
        '<section class="vc-dayp" aria-label="고른 날"><h4 class="vc-dh"></h4><ul class="vc-dl"></ul></section>' +
        '<section class="vc-form" aria-labelledby="' + fid + '-fh"><h4 class="vc-fh" id="' + fid + '-fh">휴가 넣기</h4>' +
          '<label class="vc-f">사람<select class="ndt-in vc-fp"></select></label>' +
          '<div class="vc-f2"><label class="vc-f">시작일<input type="date" class="ndt-in vc-fs"></label><label class="vc-f">끝일<input type="date" class="ndt-in vc-fe"></label></div>' +
          '<div class="vc-f2"><label class="vc-f">종류<select class="ndt-in vc-fk">' + KINDS.map(function(k){ return '<option value="' + k.v + '">' + k.t + '</option>'; }).join('') + '</select></label>' +
            '<label class="vc-f">메모(선택)<input class="ndt-in vc-fm" maxlength="40" placeholder="예: 가족 여행" autocomplete="off"></label></div>' +
          '<div class="ndt-row vc-fb"><button type="button" class="ndt-btn pri vc-save">휴가 넣기</button>' +
            '<button type="button" class="ndt-btn vc-cancel" hidden>그만 고치기</button>' +
            '<button type="button" class="ndt-btn ghost vc-del" hidden>이 휴가 지우기</button></div>' +
          '<p class="vc-msg" aria-live="polite"></p></section>' +
      '</div>' +
    '</div>' +
    '<div class="vc-bottom">' +
      '<section class="vc-pp" aria-labelledby="' + fid + '-ph"><h4 id="' + fid + '-ph">사람별 이번 달 <small class="ndt-muted">주말 뺌 · 반차 0.5일</small></h4>' +
        '<ul class="vc-people"></ul>' +
        '<div class="vc-padd"><input class="ndt-in vc-pnew" maxlength="20" placeholder="이름 적기" aria-label="새 사람 이름" autocomplete="off">' +
          '<button type="button" class="ndt-btn vc-paddb">사람 추가</button></div>' +
        '<p class="vc-pmsg ndt-muted" aria-live="polite"></p></section>' +
      '<section class="vc-ml" aria-labelledby="' + fid + '-mh"><h4 id="' + fid + '-mh" class="vc-mh"></h4><ul class="vc-mlist"></ul>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn pri vc-copy">이번 달 목록 복사</button>' +
          '<button type="button" class="ndt-btn ghost vc-sample">예시로 되돌리기</button></div><div class="vc-fbw"></div></section>' +
    '</div>' +
    '<p class="vc-rule">연차 남은 일수는 회사 규정으로 따로 확인하세요. 이 달력은 넣은 날짜만 세요(공휴일·회사 쉬는 날은 빼지 않아요).</p>' +
    '<p class="ndt-muted vc-note"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var M = null;

  function chip(it, d){
    var p = person(it.p), k = KIND[it.k], cls = it.k === 'al' ? 'vc-al' : k.leave ? 'vc-half' : 'vc-out';
    return '<span class="vc-chip ' + cls + '" style="--c:' + color(p) + '"><span class="vc-full">' + NDT.esc(p ? p.n : '') + '</span>' +
      '<span class="vc-short">' + NDT.esc(shortName(p ? p.n : '')) + '</span>' + (k.mk ? '<i>' + k.mk + '</i>' : '') + '</span>';
  }
  function paintCal(){
    var a = M.a, first = dow(a), last = +M.b.slice(8), html = '';
    for (var i = 0; i < first; i++) html += '<span class="vc-blank" aria-hidden="true"></span>';
    for (var n = 1; n <= last; n++){
      var d = ym + '-' + String(n).padStart(2, '0'), list = M.days[d] || [], we = weekend(d), mny = many(d, list), hc = heads(list);
      var lab = NDT.dateKo(d, true) + (d === today ? '(오늘)' : '') + (list.length ? ', ' + list.map(function(it){ var p = person(it.p); return (p ? p.n : '') + ' ' + KIND[it.k].t; }).join(', ') : ', 휴가 없음') + (mny ? ' — ' + hc + '명 빠짐' : '');
      html += '<button type="button" class="vc-day' + (we ? ' vc-we' : '') + (d === today ? ' vc-now' : '') + (mny ? ' vc-many' : '') + (d === sel ? ' vc-sel' : '') + '" data-d="' + d + '" aria-label="' + NDT.esc(lab) + '" aria-pressed="' + (d === sel) + '">' +
        '<span class="vc-dn">' + n + '</span>' + (mny ? '<span class="vc-mn">' + hc + '명</span>' : '') +
        '<span class="vc-chips">' + list.map(function(it){ return chip(it, d); }).join('') + '</span></button>';
    }
    var tail = (7 - (first + last) % 7) % 7;
    for (i = 0; i < tail; i++) html += '<span class="vc-blank" aria-hidden="true"></span>';
    $('.vc-cal').innerHTML = html;
    $('.vc-title').textContent = monthTitle(ym);
    $('.vc-limt').textContent = '빨간 칸 = 같은 날 ' + st.lim + '명 이상';
  }
  function itemLine(it, withDays, noMemo){   // noMemo: 복사 글엔 메모(병원 같은 사적인 사유)를 넣지 않음 — 대표 결정 D2
    var p = person(it.p), k = KIND[it.k], w = weight(it, it.s, it.e);
    return range(it) + ' ' + (p ? p.n : '') + ' · ' + k.t + (withDays ? ' (' + (k.leave ? '휴가 ' : '') + num(w) + '일)' : '') + (it.m && !noMemo ? ' · ' + it.m : '');
  }
  function itemBtn(it){
    var p = person(it.p), k = KIND[it.k], w = weight(it, it.s, it.e);
    return '<li><button type="button" class="vc-it' + (editing === it.id ? ' vc-editing' : '') + '" data-id="' + it.id + '" aria-label="' + NDT.esc(itemLine(it, true)) + ' — 고치기">' +
      '<span class="vc-dot" style="--c:' + color(p) + '" aria-hidden="true"></span>' +
      '<span class="vc-itx"><b>' + NDT.esc(p ? p.n : '') + '</b> ' + NDT.esc(k.t) + ' <span class="vc-itd">' + NDT.esc(range(it)) + ' · ' + (k.leave ? '휴가 ' : '') + num(w) + '일</span>' +
      (it.m ? '<span class="vc-itm">' + NDT.esc(it.m) + '</span>' : '') + '</span><span class="vc-ite" aria-hidden="true">고치기</span></button></li>';
  }
  function paintDay(){
    var list = st.items.filter(function(it){ return it.s <= sel && it.e >= sel; }).sort(function(x, y){ return pIndex(x.p) - pIndex(y.p); });
    var hc = heads(list), mny = !weekend(sel) && hc >= st.lim;
    $('.vc-dh').textContent = NDT.dateKo(sel, true) + (sel === today ? ' (오늘)' : '') + ' — ' + (list.length ? hc + '명 빠져요' + (mny ? ' · 많아요' : '') : '빠지는 사람 없음') + (weekend(sel) ? ' · 주말' : '');
    $('.vc-dayp').classList.toggle('vc-dmany', mny);
    $('.vc-dl').innerHTML = list.map(itemBtn).join('');
  }
  function paintPeople(){
    var ul = $('.vc-people');
    if (!st.people.length){ ul.innerHTML = '<li class="vc-none">사람을 먼저 넣어 주세요. 아래에 이름을 적고 「사람 추가」를 누르세요.</li>'; return; }
    ul.innerHTML = st.people.map(function(p){
      var d = M.per[p.id] || { leave: 0, other: 0 };
      return '<li data-id="' + p.id + '"><button type="button" class="vc-sw" style="--c:' + color(p) + '" aria-label="' + NDT.esc(p.n) + ' 색 바꾸기(지금 ' + CNAME[p.c] + ')"></button>' +
        '<span class="vc-pnw"><input class="ndt-in vc-pn" maxlength="20" value="' + NDT.esc(p.n) + '" aria-label="이름 고치기">' + (p.x ? '<span class="vc-pex">(예시)</span>' : '') + '</span>' +
        '<span class="vc-pd">' + pdText(d) + '</span>' +
        '<button type="button" class="ndt-btn sm ghost vc-pdel" aria-label="' + NDT.esc(p.n) + ' 지우기">✕</button></li>';
    }).join('');
  }
  function pdText(d){ return '휴가 <b>' + num(d.leave) + '</b>일' + (d.other ? ' · 외근·교육 등 ' + num(d.other) + '일' : ''); }
  function paintPeopleDays(){
    Array.prototype.forEach.call(root.querySelectorAll('.vc-people li[data-id]'), function(li){ var d = M.per[li.getAttribute('data-id')]; if (d) li.querySelector('.vc-pd').innerHTML = pdText(d); });
  }
  function paintList(){
    $('.vc-mh').textContent = monthTitle(ym) + ' 휴가 목록 ' + M.list.length + '건';
    $('.vc-mlist').innerHTML = M.list.length ? M.list.map(itemBtn).join('') : '<li class="vc-none">이번 달에 넣은 휴가가 없어요. 달력 날짜를 누르거나 「휴가 넣기」에서 넣어 보세요.</li>';
  }
  function paintSelect(){
    var s = $('.vc-fp'), v = s.value;
    s.innerHTML = st.people.length ? st.people.map(function(p){ return '<option value="' + p.id + '">' + NDT.esc(p.n) + '</option>'; }).join('') : '<option value="">(사람을 먼저 넣어 주세요)</option>';
    if (v && person(v)) s.value = v;
  }
  function paintEx(){ $('.vc-ex').hidden = !st.people.some(function(p){ return p.x; }); }
  function paintNote(){
    var el = $('.vc-note');
    el.textContent = saveOk ? '이름과 휴가는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫기 전에 「이번 달 목록 복사」로 옮겨 두세요.';
    el.classList.toggle('vc-warn', !saveOk);
  }
  function renderAll(keepPeople){
    M = monthData();
    paintCal(); paintDay(); paintList(); paintSelect(); paintEx(); paintNote();
    if (keepPeople) paintPeopleDays(); else paintPeople();
    $('.vc-lim').value = String(st.lim);
  }

  // ── 휴가 넣기·고치기 ──
  function msg(t, bad){ var el = $('.vc-msg'); el.textContent = t; el.classList.toggle('vc-bad', !!bad); }
  function setForm(it){
    if (it){ $('.vc-fp').value = it.p; $('.vc-fs').value = it.s; $('.vc-fe').value = it.e; $('.vc-fk').value = it.k; $('.vc-fm').value = it.m; }
    $('.vc-fh').textContent = it ? '휴가 고치기' : '휴가 넣기';
    $('.vc-save').textContent = it ? '고친 내용 저장' : '휴가 넣기';
    $('.vc-cancel').hidden = !it; $('.vc-del').hidden = !it;
    $('.vc-form').classList.toggle('vc-fedit', !!it);
    NDT.disarm($('.vc-del'));
  }
  function startEdit(id){
    var it = itemById(id); if (!it) return;
    editing = id; setForm(it); msg('');
    sel = it.s; if (it.s.slice(0, 7) !== ym && it.e.slice(0, 7) !== ym) ym = it.s.slice(0, 7);
    renderAll(true);
    $('.vc-form').scrollIntoView({ block: 'nearest' }); $('.vc-fp').focus();
  }
  function stopEdit(){ editing = null; setForm(null); $('.vc-fs').value = sel; $('.vc-fe').value = sel; $('.vc-fm').value = ''; $('.vc-fk').value = 'al'; }
  function submit(){
    var p = $('.vc-fp').value, s = $('.vc-fs').value, e = $('.vc-fe').value || s, k = $('.vc-fk').value, m = clean($('.vc-fm').value, 40);
    if (!st.people.length || !person(p)){ msg('사람을 먼저 넣어 주세요. 아래 「사람별 이번 달」에서 이름을 추가할 수 있어요.', true); $('.vc-pnew').focus(); return; }
    if (!validDay(s)){ msg('시작일을 골라 주세요.', true); $('.vc-fs').focus(); return; }
    if (!validDay(e)){ msg('끝일을 골라 주세요.', true); $('.vc-fe').focus(); return; }
    if (e < s){ msg('끝일이 시작일보다 앞이에요. 날짜를 다시 골라 주세요.', true); $('.vc-fe').focus(); return; }
    if (NDT.diffDays(s, e) >= MAXSPAN){ msg('한 번에 ' + MAXSPAN + '일까지 넣을 수 있어요. 나눠서 넣어 주세요.', true); return; }
    if (!editing && st.items.length >= MAXI){ msg('휴가는 ' + MAXI + '건까지 넣을 수 있어요. 지난 휴가를 지운 뒤 넣어 주세요.', true); return; }
    var it, verb;
    if (editing && (it = itemById(editing))){ it.p = p; it.s = s; it.e = e; it.k = k; it.m = m; verb = '고쳤어요'; }
    else { it = { id: NDT.uid(), p: p, s: s, e: e, k: k, m: m, x: 0 }; st.items.push(it); verb = '넣었어요'; }
    var clash = st.items.some(function(o){ return o !== it && o.p === p && o.s <= e && o.e >= s; });
    var wd = weight(it, s, e);
    editing = null; setForm(null);
    sel = s; if (s.slice(0, 7) !== ym) ym = s.slice(0, 7);
    $('.vc-fm').value = '';
    save(); renderAll(true);
    msg(verb + ': ' + itemLine(it, true) + (wd === 0 ? ' — 주말만 골라서 일수는 0일이에요.' : '') + (clash ? ' ※ 같은 사람의 다른 휴가와 날짜가 겹쳐요.' : ''));
  }

  // ── 복사 글 ──
  function listText(){
    var L = ['[휴가 현황] ' + monthTitle(ym)];
    if (!M.list.length) L.push('넣은 휴가 없음');
    M.list.forEach(function(it){ L.push('- ' + itemLine(it, true, true) + (it.s < M.a || it.e > M.b ? ' — 이번 달 몫 ' + num(weight(it, M.a, M.b)) + '일' : '')); });   // 달을 넘는 휴가는 이번 달 몫도(사람별 일수와 맞게)
    var per = st.people.filter(function(p){ var d = M.per[p.id]; return d && (d.leave || d.other); }).map(function(p){ var d = M.per[p.id]; return p.n + ' 휴가 ' + num(d.leave) + '일' + (d.other ? '·외근·교육 등 ' + num(d.other) + '일' : ''); });
    if (per.length){ L.push(''); L.push('사람별(주말 뺌, 반차 0.5일): ' + per.join(' / ')); }
    var busy = Object.keys(M.days).sort().filter(function(d){ return many(d, M.days[d]); }).map(function(d){ return NDT.dateKo(d) + ' ' + heads(M.days[d]) + '명'; });
    if (busy.length) L.push('같은 날 ' + st.lim + '명 이상 빠지는 날: ' + busy.join(', '));
    L.push('※ 연차 남은 일수는 회사 규정으로 따로 확인하세요.');
    return L.join('\n');
  }

  // ── 이벤트 ──
  function go(m){ ym = m; renderAll(true); }
  $('.vc-prev').addEventListener('click', function(){ go(shiftMonth(ym, -1)); });
  $('.vc-next').addEventListener('click', function(){ go(shiftMonth(ym, 1)); });
  $('.vc-today').addEventListener('click', function(){ today = NDT.dayKey(NDT.now()); sel = today; if (!editing){ $('.vc-fs').value = sel; $('.vc-fe').value = sel; } go(today.slice(0, 7)); });
  $('.vc-lim').addEventListener('input', function(e){
    var v = Math.floor(Number(e.target.value)); if (!(v >= 1 && v <= 30)) return;
    st.lim = v; save(); M = monthData(); paintCal(); paintDay();
  });
  $('.vc-lim').addEventListener('change', function(e){ var v = Math.floor(Number(e.target.value)); if (!(v >= 1 && v <= 30)) e.target.value = String(st.lim); });
  $('.vc-cal').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.vc-day') : null; if (!b) return;
    sel = b.getAttribute('data-d');
    if (!editing){ $('.vc-fs').value = sel; $('.vc-fe').value = sel; }
    M = monthData(); paintCal(); paintDay();
    var nb = root.querySelector('.vc-day[data-d="' + sel + '"]'); if (nb) nb.focus();
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.vc-it') : null; if (b && root.contains(b)) startEdit(b.getAttribute('data-id'));
  });
  $('.vc-fs').addEventListener('change', function(){ var s = this.value, fe = $('.vc-fe'); if (s && (!fe.value || fe.value < s)) fe.value = s; });
  $('.vc-save').addEventListener('click', submit);
  $('.vc-fm').addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); submit(); } });
  $('.vc-form').addEventListener('keydown', function(e){ if (e.key === 'Escape' && editing){ stopEdit(); renderAll(true); msg('고치기를 그만뒀어요.'); } });
  $('.vc-cancel').addEventListener('click', function(){ stopEdit(); renderAll(true); msg('고치기를 그만뒀어요.'); });
  $('.vc-del').addEventListener('click', function(){
    var id = editing;
    NDT.confirm2(this, '한 번 더 누르면 지워요', function(){
      var it = itemById(id); if (!it) return;
      var line = itemLine(it, false);
      st.items = st.items.filter(function(x){ return x.id !== id; });
      stopEdit(); save(); renderAll(true); msg('지웠어요: ' + line);
    });
  });
  // 사람
  function pmsg(t){ $('.vc-pmsg').textContent = t; }
  function addPerson(){
    var inp = $('.vc-pnew'), n = clean(inp.value, 20);
    if (!n){ pmsg('이름을 적어 주세요.'); inp.focus(); return; }
    if (st.people.some(function(p){ return p.n === n; })){ pmsg('같은 이름이 이미 있어요. 「김민준A」처럼 구분해 적어 주세요.'); inp.focus(); return; }
    if (st.people.length >= MAXP){ pmsg('사람은 ' + MAXP + '명까지 넣을 수 있어요.'); return; }
    var used = st.people.map(function(p){ return p.c; }), c = 0;
    for (var i = 0; i < COLORS.length; i++) if (used.indexOf(i) < 0){ c = i; break; } else c = st.people.length % COLORS.length;
    var p = { id: NDT.uid(), n: n, c: c, x: 0 };
    st.people.push(p); inp.value = ''; save(); renderAll();
    $('.vc-fp').value = p.id; pmsg(NDT.josa(n, '을/를') + ' 넣었어요. 위 「휴가 넣기」에서 사람으로 고를 수 있어요.'); inp.focus();
  }
  $('.vc-paddb').addEventListener('click', addPerson);
  $('.vc-pnew').addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); addPerson(); } });
  $('.vc-people').addEventListener('input', function(e){
    if (!e.target.classList.contains('vc-pn')) return;
    var p = person(e.target.closest('li').getAttribute('data-id')), n = clean(e.target.value, 20); if (!p || !n) return;
    p.n = n; save(); M = monthData(); paintCal(); paintDay(); paintList(); paintSelect();
  });
  $('.vc-people').addEventListener('change', function(e){
    if (!e.target.classList.contains('vc-pn')) return;
    var p = person(e.target.closest('li').getAttribute('data-id')); if (p) e.target.value = p.n;   // 빈 이름은 원래 이름으로
  });
  $('.vc-people').addEventListener('click', function(e){
    var li = e.target.closest ? e.target.closest('li[data-id]') : null; if (!li) return;
    var p = person(li.getAttribute('data-id')); if (!p) return;
    var sw = e.target.closest('.vc-sw'), del = e.target.closest('.vc-pdel');
    if (sw){
      p.c = (p.c + 1) % COLORS.length; save(); renderAll();
      var nb = root.querySelector('.vc-people li[data-id="' + p.id + '"] .vc-sw'); if (nb) nb.focus();
      NDT.say(p.n + ' 색: ' + CNAME[p.c]);
    } else if (del){
      var nItems = st.items.filter(function(x){ return x.p === p.id; }).length;
      NDT.confirm2(del, nItems ? '휴가 ' + nItems + '건도 지워요' : '한 번 더 누르면 지워요', function(){
        st.people = st.people.filter(function(x){ return x.id !== p.id; });
        st.items = st.items.filter(function(x){ return x.p !== p.id; });
        if (editing && !itemById(editing)) stopEdit();
        save(); renderAll(); pmsg(NDT.josa(p.n, '과/와') + ' 휴가 ' + nItems + '건을 지웠어요.');
      });
    }
  });
  $('.vc-copy').addEventListener('click', function(){ NDT.copy(listText(), { btn: this, fallbackParent: $('.vc-fbw') }); });
  $('.vc-exdel').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 지워요', function(){
      var gone = {}; st.people.forEach(function(p){ if (p.x) gone[p.id] = 1; });
      st.people = st.people.filter(function(p){ return !p.x; });
      st.items = st.items.filter(function(it){ return !it.x && !gone[it.p]; });
      if (editing && !itemById(editing)) stopEdit();
      save(); renderAll(); pmsg('예시 사람과 휴가를 지웠어요.' + (st.people.length ? '' : ' 이름을 적고 「사람 추가」부터 해 보세요.'));
    });
  });
  $('.vc-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){
      st = sample(); store.clear(); saveOk = true; today = NDT.dayKey(NDT.now()); ym = today.slice(0, 7); sel = today;
      stopEdit(); renderAll(); msg(''); pmsg('');
    });
  });
  // 다른 창(탭)에서 고치면 이 창도 맞춤 — 보던 달·고른 날은 창마다 따로
  store.onChange(function(v){
    st = v ? fromSaved(v) : sample(); saveOk = true;
    if (editing && !itemById(editing)) stopEdit();
    renderAll();
  });
  NDT.onNewDay(function(k){ today = k; M = monthData(); paintCal(); paintDay(); });

  stopEdit(); renderAll();
});
