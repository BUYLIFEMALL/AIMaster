/* 민원·이슈 접수 대장 — 실제로 쓰는 최소 기능판
   접수(접수일·경로·이름·연락처·내용·분류·담당·처리 기한 = 접수일 + N일) → 단계 접수 → 처리 중 → 답변 완료 → 닫힘
   기한 판단은 아직 답하지 않은 건(접수·처리 중)만: 넘김 빨강 · 오늘 마감 노랑 · 맨 위 요약(열린 건·기한 넘김·오늘 마감·이번 달 접수)
   건마다 처리 기록(날짜·한 줄) 쌓기·지우기 · 답변 첫 문장 틀 3가지(사과·안내·감사) 복사 · 분류별 이번 달 건수
   연락처는 화면·CSV 모두 끝 4자리만 보이게 가림(고치기 칸에서만 전체) · 내 브라우저 저장 · 예시로 되돌리기 · 다른 탭과 맞춤
   ⛔ 달력 날짜 기준(주말 포함) */
NDT.register('issue-log', function(root, NDT){
  var store = NDT.store('issue-log');
  var MAX = 300, MAXC = 200, MAXN = 20, MAXP = 40, MAXK = 16, MAXL = 80, MAXLOG = 30;
  var ST = ['접수', '처리 중', '답변 완료', '닫힘'];
  var CH = ['전화', '방문', '메일', '게시판', '직접 입력'];
  var CATS = ['문의', '불만', '고장·수리', '배송·환불', '요청', '칭찬', '기타'];
  var NS = [[0, '당일'], [1, '1일'], [2, '2일'], [3, '3일'], [5, '5일'], [7, '7일'], [14, '14일']];
  var VIEWS = [['open', '열린 건(닫힘 빼고)'], ['over', '기한 넘김·오늘 마감'], ['0', '접수'], ['1', '처리 중'], ['2', '답변 완료'], ['3', '닫힘'], ['all', '전체']];
  var SORTS = [['due', '기한 가까운 순'], ['new', '최근 접수 순']];

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).trim(); }
  function dk(key){ return key ? (key.slice(0, 4) !== today().slice(0, 4) ? key.slice(0, 4) + '년 ' : '') + NDT.dateKo(key) : ''; }
  // 연락처 가림 — 숫자가 4개 넘는 번호는 마지막 숫자 4개만 남기고 *, 그 밖(메일 등)은 끝 4글자만
  function mask(p){
    p = String(p || ''); if (!p) return '';
    var nd = (p.match(/\d/g) || []).length;
    if (nd > 4 && p.indexOf('@') < 0){ var k = 0; return p.replace(/\d/g, function(d){ k++; return k > nd - 4 ? d : '*'; }); }
    return p.length <= 4 ? '****' : '****' + p.slice(-4);
  }
  function lastCh(x){ return x.h.length ? x.h[x.h.length - 1][1] : x.d; }

  function sample(){
    var t = today(), A = function(n){ return NDT.addDays(t, n); };
    function ex(d, ch, nm, ph, c, cat, who, due, hist, logs){
      return { id: NDT.uid(), d: A(d), ch: ch, nm: nm, ph: ph, c: c, cat: cat, who: who, due: A(due), st: hist[hist.length - 1][0],
        h: hist.map(function(s){ return [s[0], A(s[1])]; }), log: logs.map(function(l){ return { id: NDT.uid(), d: A(l[0]), t: l[1] }; }), ex: 1 };
    }
    return { n: 3, v: 'open', s: 'due', items: [
      ex(-5, '전화', '김민준', '010-0000-1234', '주문한 상품이 일주일째 안 와요. 배송 조회도 멈춰 있어요.', '배송·환불', '이서연', -2, [[0, -5], [1, -4]], [[-4, '택배사에 위치 확인 요청']]),
      ex(-3, '방문', '박지훈', '010-0000-5678', '3층 화장실 세면대 물이 안 내려가요.', '고장·수리', '최우진', 0, [[0, -3], [1, -3]], [[-3, '관리 업체에 수리 요청'], [-1, '부품 주문 · 내일 오전 방문 예정']]),
      ex(-1, '메일', '정하은', 'haeun@example.com', '다음 달 수업 일정을 바꿀 수 있는지 궁금해요.', '문의', '이서연', 2, [[0, -1]], []),
      ex(0, '게시판', '한유진', '', '환불 신청을 했는데 처리까지 며칠 걸리나요?', '배송·환불', '', 3, [[0, 0]], []),
      ex(-8, '전화', '오세훈', '010-0000-9753', '예약 안내 문자가 같은 내용으로 두 번 왔어요.', '불만', '최우진', -5, [[0, -8], [1, -7], [2, -6]], [[-7, '문자 발송 설정 확인 — 중복 예약 걸려 있었음'], [-6, '사과 전화 드림']]),
      ex(-20, '직접 입력', '', '', '지하 주차장 출입 카드가 자꾸 인식이 안 돼요.', '고장·수리', '박서준', -17, [[0, -20], [1, -19], [2, -18], [3, -15]], [[-19, '카드 단말기 점검'], [-18, '단말기 교체 완료 안내']])
    ] };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    var items = s.items.filter(function(x){ return x && clean(x.c, MAXC) && okDate(x.d); }).slice(0, MAX).map(function(x){
      var st = [0, 1, 2, 3].indexOf(Number(x.st)) >= 0 ? Number(x.st) : 0;
      var h = (Array.isArray(x.h) ? x.h : []).filter(function(e){ return Array.isArray(e) && [0, 1, 2, 3].indexOf(Number(e[0])) >= 0 && okDate(e[1]); }).slice(-20).map(function(e){ return [Number(e[0]), e[1]]; });
      if (!h.length || h[h.length - 1][0] !== st) h.push([st, h.length ? h[h.length - 1][1] : x.d]);
      var log = (Array.isArray(x.log) ? x.log : []).filter(function(l){ return l && okDate(l.d) && clean(l.t, MAXL); }).slice(-MAXLOG).map(function(l){ return { id: /^[a-z0-9]{4,24}$/.test(String(l.id)) ? String(l.id) : NDT.uid(), d: l.d, t: clean(l.t, MAXL) }; });
      return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), d: x.d, ch: CH.indexOf(x.ch) >= 0 ? x.ch : '직접 입력', nm: clean(x.nm, MAXN), ph: clean(x.ph, MAXP),
        c: clean(x.c, MAXC), cat: clean(x.cat, MAXK) || '기타', who: clean(x.who, MAXN), due: okDate(x.due) ? x.due : '', st: st, h: h, log: log, ex: x.ex ? 1 : 0 };
    });
    return { n: NS.some(function(o){ return o[0] === s.n; }) ? s.n : 3, v: VIEWS.some(function(o){ return o[0] === s.v; }) ? s.v : 'open', s: s.s === 'new' ? 'new' : 'due', items: items };
  }
  var S = load(), saveOk = true, open = {}, editing = null, dueTouched = false;
  function save(){ saveOk = store.set(S); el.warn.hidden = saveOk; }
  function find(id){ for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function info(x){
    var t = today(), dd = x.due ? NDT.diffDays(t, x.due) : null, live = x.st < 2;
    var cls = x.st === 3 ? 'closed' : x.st === 2 ? 'answered' : dd == null ? '' : dd < 0 ? 'over' : dd === 0 ? 'today' : '';
    var due = !x.due ? '기한 없음' : !live ? '기한 ' + dk(x.due) : dd < 0 ? '기한 ' + (-dd) + '일 넘김 · ' + dk(x.due) : dd === 0 ? '오늘 마감' : '기한 ' + dk(x.due) + ' · D-' + dd;
    return { cls: cls, due: due, dd: dd };
  }
  function who(x){ return x.nm ? x.nm + '님' : '고객님'; }
  function gist(x){ var c = x.c.replace(/[.!?。]+$/, ''); var first = c.split(/[.!?。]\s/)[0]; return first.length > 24 ? first.slice(0, 24).trim() + '…' : first; }
  function replies(x){
    var g = '「' + gist(x) + '」';
    return [
      ['사과', who(x) + ', 안녕하세요. 말씀하신 ' + g + ' 건으로 불편을 드려 정말 죄송합니다.'],
      ['안내', who(x) + ', 안녕하세요. 문의하신 ' + g + ' 건에 대해 안내해 드립니다.'],
      ['감사', who(x) + ', 안녕하세요. ' + g + ' 건을 알려 주셔서 감사합니다.']
    ];
  }

  root.innerHTML =
    '<p class="il-sum" aria-live="polite"></p>' +
    '<p class="il-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요.</p>' +
    '<p class="il-cats" aria-label="분류별 이번 달 건수"></p>' +
    '<details class="il-addw" open><summary>＋ 새로 접수</summary><form class="il-add" novalidate>' +
      '<div class="il-grid">' +
        '<label class="il-f"><span class="ndt-k">접수일</span><input class="ndt-in il-d" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="il-f"><span class="ndt-k">접수 경로</span><select class="ndt-in il-ch">' + CH.map(function(c){ return '<option>' + c + '</option>'; }).join('') + '</select></label>' +
        '<label class="il-f il-w2"><span class="ndt-k">내용</span><textarea class="ndt-in il-c" maxlength="' + MAXC + '" rows="2" placeholder="예: 주문한 상품이 일주일째 안 와요"></textarea></label>' +
        '<label class="il-f"><span class="ndt-k">이름 <small>(비워도 돼요)</small></span><input class="ndt-in il-nm" maxlength="' + MAXN + '" placeholder="예: 김민준" autocomplete="off"></label>' +
        '<label class="il-f"><span class="ndt-k">연락처 <small>(끝 4자리만 보여요)</small></span><input class="ndt-in il-ph" maxlength="' + MAXP + '" inputmode="tel" placeholder="010-0000-0000" autocomplete="off"></label>' +
        '<label class="il-f"><span class="ndt-k">분류</span><input class="ndt-in il-cat" maxlength="' + MAXK + '" value="문의" autocomplete="off"></label>' +
        '<label class="il-f"><span class="ndt-k">담당 <small>(비워도 돼요)</small></span><input class="ndt-in il-who" maxlength="' + MAXN + '" placeholder="예: 이서연" autocomplete="off"></label>' +
        '<label class="il-f"><span class="ndt-k">처리 기한</span><input class="ndt-in il-due" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="il-f"><span class="ndt-k">기본 기한</span><select class="ndt-in il-n">' + NS.map(function(o){ return '<option value="' + o[0] + '">접수일 + ' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<button type="submit" class="ndt-btn pri il-go">접수하기</button></form></details>' +
    '<p class="il-msg" aria-live="polite"></p>' +
    '<div class="il-filter"><label><span class="ndt-k">보기</span><select class="ndt-in il-v">' + VIEWS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label><span class="ndt-k">정렬</span><select class="ndt-in il-s">' + SORTS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
    '<p class="il-count ndt-muted"></p>' +
    '<ul class="il-list" aria-label="접수 건"></ul>' +
    '<div class="ndt-row il-foot"><button type="button" class="ndt-btn sm il-csv">CSV 내보내기</button><button type="button" class="ndt-btn sm il-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost il-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted il-note">기한 색은 아직 답하지 않은 건(접수·처리 중)에만 붙어요. 연락처는 화면과 CSV에서 끝 4자리만 보이고, 전체 번호는 「고치기」 칸에서만 보여요. 내용은 이 브라우저에만 저장돼요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.il-sum'), warn: $('.il-warn'), cats: $('.il-cats'), form: $('.il-add'), d: $('.il-d'), ch: $('.il-ch'), c: $('.il-c'), nm: $('.il-nm'), ph: $('.il-ph'), cat: $('.il-cat'), who: $('.il-who'), due: $('.il-due'), n: $('.il-n'),
    msg: $('.il-msg'), v: $('.il-v'), s: $('.il-s'), count: $('.il-count'), list: $('.il-list'), exdel: $('.il-exdel') };
  var u = NDT.uid(), dlCat = document.createElement('datalist'), dlWho = document.createElement('datalist');
  dlCat.id = 'il-cat-' + u; dlWho.id = 'il-who-' + u; root.appendChild(dlCat); root.appendChild(dlWho);
  el.cat.setAttribute('list', dlCat.id); el.who.setAttribute('list', dlWho.id);
  function resetForm(){ el.d.value = today(); el.due.value = NDT.addDays(el.d.value, S.n); dueTouched = false; }

  var msgT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 8000); }

  function stepsHtml(x){
    return '<div class="il-steps" role="group" aria-label="단계 옮기기">' + ST.map(function(n, s){
      return '<button type="button" class="il-st' + (s === x.st ? ' cur' : '') + (s < x.st ? ' past' : '') + '" data-s="' + s + '" aria-pressed="' + (s === x.st) + '">' + n + '</button>';
    }).join('') + '</div>';
  }
  function panelHtml(x){
    return '<div class="il-panel">' +
      '<p class="ndt-k">처리 기록</p>' +
      '<ul class="il-logs">' + (x.log.length ? x.log.map(function(l){
        return '<li data-l="' + NDT.esc(l.id) + '"><span class="il-ld">' + dk(l.d) + '</span><span class="il-lt">' + NDT.esc(l.t) + '</span><button type="button" class="ndt-btn sm ghost il-ldel" aria-label="' + NDT.esc(dk(l.d) + ' 기록 지우기') + '">지우기</button></li>';
      }).join('') : '<li class="il-lnone ndt-muted">아직 처리 기록이 없어요.</li>') + '</ul>' +
      '<div class="il-ladd"><input class="ndt-in il-lt-in" maxlength="' + MAXL + '" placeholder="예: 업체에 수리 요청함" aria-label="처리 기록 한 줄" autocomplete="off"><button type="button" class="ndt-btn sm il-lgo">기록 넣기</button></div>' +
      '<p class="ndt-k">답변 첫 문장</p>' +
      '<ul class="il-reps">' + replies(x).map(function(r, i){
        return '<li><span class="il-rk">' + r[0] + '</span><span class="il-rt">' + NDT.esc(r[1]) + '</span><button type="button" class="ndt-btn sm il-rcopy" data-r="' + i + '">복사</button></li>';
      }).join('') + '</ul></div>';
  }
  function editHtml(x){
    return '<li class="il-item editing" data-id="' + NDT.esc(x.id) + '"><div class="il-grid">' +
      '<label class="il-f"><span class="ndt-k">접수일</span><input class="ndt-in il-ed" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.d) + '"></label>' +
      '<label class="il-f"><span class="ndt-k">접수 경로</span><select class="ndt-in il-ech">' + CH.map(function(c){ return '<option' + (c === x.ch ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
      '<label class="il-f il-w2"><span class="ndt-k">내용</span><textarea class="ndt-in il-ec" maxlength="' + MAXC + '" rows="2">' + NDT.esc(x.c) + '</textarea></label>' +
      '<label class="il-f"><span class="ndt-k">이름</span><input class="ndt-in il-enm" maxlength="' + MAXN + '" value="' + NDT.esc(x.nm) + '"></label>' +
      '<label class="il-f"><span class="ndt-k">연락처</span><input class="ndt-in il-eph" maxlength="' + MAXP + '" value="' + NDT.esc(x.ph) + '"></label>' +
      '<label class="il-f"><span class="ndt-k">분류</span><input class="ndt-in il-ecat" maxlength="' + MAXK + '" value="' + NDT.esc(x.cat) + '" list="' + dlCat.id + '"></label>' +
      '<label class="il-f"><span class="ndt-k">담당</span><input class="ndt-in il-ewho" maxlength="' + MAXN + '" value="' + NDT.esc(x.who) + '" list="' + dlWho.id + '"></label>' +
      '<label class="il-f"><span class="ndt-k">처리 기한</span><input class="ndt-in il-edue" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.due) + '"></label>' +
      '</div><div class="ndt-row"><button type="button" class="ndt-btn sm pri il-esave">저장</button><button type="button" class="ndt-btn sm il-ecancel">취소</button><button type="button" class="ndt-btn sm ghost il-edel">이 건 지우기</button></div></li>';
  }
  function rowHtml(x){
    if (x.id === editing) return editHtml(x);
    var i = info(x), op = !!open[x.id];
    return '<li class="il-item' + (i.cls ? ' ' + i.cls : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<div class="il-top"><span class="il-ch">' + NDT.esc(x.ch) + '</span><span class="il-cat">' + NDT.esc(x.cat) + '</span><span class="il-dd">접수 ' + dk(x.d) + '</span>' + (x.ex ? '<small class="il-ex">예시</small>' : '') + '</div>' +
      '<p class="il-c">' + NDT.esc(x.c) + '</p>' +
      '<p class="il-meta"><span class="il-due">' + NDT.esc(i.due) + '</span><span>담당 <b>' + NDT.esc(x.who || '(안 정함)') + '</b></span>' +
        (x.nm || x.ph ? '<span>' + NDT.esc(x.nm) + (x.ph ? ' <span class="il-ph">' + NDT.esc(mask(x.ph)) + '</span>' : '') + '</span>' : '') + '</p>' +
      stepsHtml(x) +
      '<div class="il-acts"><button type="button" class="ndt-btn sm il-tog" aria-expanded="' + op + '">' + (op ? '접기' : '처리 기록 ' + x.log.length + ' · 답변 첫 문장') + '</button><button type="button" class="ndt-btn sm ghost il-edit">고치기</button></div>' +
      (op ? panelHtml(x) : '') + '</li>';
  }
  function visible(){
    var t = today();
    return S.items.filter(function(x){
      if (S.v === 'open') return x.st !== 3;
      if (S.v === 'over'){ var c = info(x).cls; return c === 'over' || c === 'today'; }
      if (S.v === 'all') return true;
      return String(x.st) === S.v;
    }).sort(function(a, b){
      var ca = a.st === 3 ? 1 : 0, cb = b.st === 3 ? 1 : 0; if (ca !== cb) return ca - cb;
      if (S.s === 'new') return a.d < b.d ? 1 : a.d > b.d ? -1 : 0;
      var la = a.st < 2 ? 0 : 1, lb = b.st < 2 ? 0 : 1; if (la !== lb) return la - lb;   // 아직 답 안 한 건 먼저
      var da = a.due || '9999-12-31', db = b.due || '9999-12-31';
      return da < db ? -1 : da > db ? 1 : (a.d < b.d ? -1 : 1);
    });
  }
  function render(){
    var t = today(), mon = t.slice(0, 7), nOpen = 0, nOver = 0, nToday = 0, nMon = 0, cats = {};
    S.items.forEach(function(x){
      var c = info(x).cls; if (x.st !== 3) nOpen++; if (c === 'over') nOver++; if (c === 'today') nToday++;
      if (x.d.slice(0, 7) === mon){ nMon++; cats[x.cat] = (cats[x.cat] || 0) + 1; }
    });
    el.sum.innerHTML = '<span>열린 건 <b>' + nOpen + '</b></span> <span class="o">기한 넘김 <b>' + nOver + '</b></span> <span class="t">오늘 마감 <b>' + nToday + '</b></span> <span class="m">이번 달 접수 <b>' + nMon + '</b></span>';
    var ck = Object.keys(cats).sort(function(a, b){ return cats[b] - cats[a]; });
    el.cats.innerHTML = '<span class="il-ck">' + (+mon.slice(5)) + '월 분류별</span>' + (ck.length ? ck.map(function(k){ return '<span class="il-cc">' + NDT.esc(k) + ' <b>' + cats[k] + '</b></span>'; }).join('') : '<span class="ndt-muted">이번 달 접수가 아직 없어요</span>');
    el.v.value = S.v; el.s.value = S.s; el.n.value = String(S.n);
    var V = visible();
    el.count.textContent = '보이는 건 ' + V.length + '건 / 전체 ' + S.items.length + '건';
    el.list.innerHTML = V.length ? V.map(rowHtml).join('') : '<li class="il-empty">' + (S.items.length ? '고른 보기에 맞는 건이 없어요. 「보기」를 바꿔 보세요.' : '아직 접수한 건이 없어요. 위에서 새로 접수해 보세요.') + '</li>';
    var cs = {}, ws = {}; CATS.forEach(function(c){ cs[c] = 1; }); S.items.forEach(function(x){ cs[x.cat] = 1; if (x.who) ws[x.who] = 1; });
    dlCat.innerHTML = Object.keys(cs).map(function(c){ return '<option value="' + NDT.esc(c) + '"></option>'; }).join('');
    dlWho.innerHTML = Object.keys(ws).map(function(c){ return '<option value="' + NDT.esc(c) + '"></option>'; }).join('');
    el.exdel.hidden = !S.items.some(function(x){ return x.ex; });
  }
  function focusIn(id, sel){ var li = root.querySelector('.il-item[data-id="' + id + '"]'), f = li && li.querySelector(sel); if (f) try { f.focus({ preventScroll: true }); } catch(e){} }

  // 접수
  el.d.addEventListener('change', function(){ if (!dueTouched && okDate(el.d.value)) el.due.value = NDT.addDays(el.d.value, S.n); });
  el.due.addEventListener('input', function(){ dueTouched = true; });
  el.n.addEventListener('change', function(){ S.n = +el.n.value; save(); if (okDate(el.d.value)){ el.due.value = NDT.addDays(el.d.value, S.n); dueTouched = false; } msg('기본 처리 기한: 접수일 + ' + el.n.options[el.n.selectedIndex].text.replace('접수일 + ', '')); });
  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var d = el.d.value, c = clean(el.c.value, MAXC), due = el.due.value;
    if (!c){ msg('내용을 적어 주세요.', true); el.c.focus(); return; }
    if (!okDate(d)){ msg('접수일을 골라 주세요.', true); el.d.focus(); return; }
    if (due && !okDate(due)) due = '';
    if (due && due < d){ msg('처리 기한이 접수일보다 앞이에요.', true); el.due.focus(); return; }
    if (S.items.length >= MAX){ msg('건은 ' + MAX + '개까지예요. 닫힌 건을 CSV로 내보낸 뒤 지워 주세요.', true); return; }
    var x = { id: NDT.uid(), d: d, ch: el.ch.value, nm: clean(el.nm.value, MAXN), ph: clean(el.ph.value, MAXP), c: c, cat: clean(el.cat.value, MAXK) || '기타', who: clean(el.who.value, MAXN), due: due, st: 0, h: [[0, d]], log: [], ex: 0 };
    S.items.push(x); save(); render();
    el.c.value = ''; el.nm.value = ''; el.ph.value = ''; resetForm();
    msg('접수했어요: ' + gist(x) + (due ? ' (기한 ' + dk(due) + ')' : ''));
    el.c.focus();
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('li.il-item'), id = li ? li.getAttribute('data-id') : '', x = id ? find(id) : null;
    if (!x) return;
    if (b.classList.contains('il-st')){
      var s = Number(b.getAttribute('data-s')), t = today(), n = x.h.length;
      if (s === x.st){ msg('이미 「' + ST[s] + '」 단계예요.'); return; }
      if (n >= 2 && x.h[n - 1][1] === t && x.h[n - 2][0] === s) x.h.pop();   // 같은 날 바로 앞 단계로 = 잘못 누른 것 → 기록 지움
      else { x.h.push([s, t]); if (x.h.length > 20) x.h = x.h.slice(-20); }
      x.st = s; save(); render();
      msg(gist(x) + ' → 「' + ST[s] + '」' + (s === 3 && S.v === 'open' ? ' (열린 건 보기라 목록에서 숨겼어요)' : ''));
      focusIn(id, '.il-st[data-s="' + s + '"]');
    } else if (b.classList.contains('il-tog')){
      open[id] = !open[id]; render(); focusIn(id, open[id] ? '.il-lt-in' : '.il-tog');
    } else if (b.classList.contains('il-lgo')){
      var inp = li.querySelector('.il-lt-in'), tx = clean(inp.value, MAXL);
      if (!tx){ msg('처리 기록을 한 줄 적어 주세요.', true); inp.focus(); return; }
      x.log.push({ id: NDT.uid(), d: today(), t: tx }); if (x.log.length > MAXLOG) x.log = x.log.slice(-MAXLOG);
      save(); render(); msg('처리 기록을 넣었어요.'); focusIn(id, '.il-lt-in');
    } else if (b.classList.contains('il-ldel')){
      var lid = b.closest('li').getAttribute('data-l');
      NDT.confirm2(b, '한 번 더', function(){ x.log = x.log.filter(function(l){ return l.id !== lid; }); save(); render(); msg('처리 기록 한 줄을 지웠어요.'); });
    } else if (b.classList.contains('il-rcopy')){
      NDT.copy(replies(x)[+b.getAttribute('data-r')][1], { btn: b, fallbackParent: b.closest('li') });
    } else if (b.classList.contains('il-edit')){
      editing = id; render(); var f = root.querySelector('.il-item.editing .il-ec'); if (f) f.focus();
    } else if (b.classList.contains('il-ecancel')){ editing = null; render(); focusIn(id, '.il-edit'); }
    else if (b.classList.contains('il-esave')){ saveEdit(li, x); }
    else if (b.classList.contains('il-edel')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ S.items = S.items.filter(function(y){ return y.id !== id; }); editing = null; save(); render(); msg('지웠어요: ' + gist(x)); });
    }
  });
  function saveEdit(li, x){
    var q = function(c){ return li.querySelector(c); };
    var d = q('.il-ed').value, c = clean(q('.il-ec').value, MAXC), due = q('.il-edue').value;
    if (!c){ msg('내용을 적어 주세요.', true); q('.il-ec').focus(); return; }
    if (!okDate(d)){ msg('접수일을 골라 주세요.', true); q('.il-ed').focus(); return; }
    if (due && !okDate(due)) due = '';
    if (due && due < d){ msg('처리 기한이 접수일보다 앞이에요.', true); q('.il-edue').focus(); return; }
    if (x.h.length && x.h[0][1] === x.d) x.h[0][1] = d;
    x.d = d; x.c = c; x.ch = CH.indexOf(q('.il-ech').value) >= 0 ? q('.il-ech').value : '직접 입력'; x.nm = clean(q('.il-enm').value, MAXN); x.ph = clean(q('.il-eph').value, MAXP);
    x.cat = clean(q('.il-ecat').value, MAXK) || '기타'; x.who = clean(q('.il-ewho').value, MAXN); x.due = due; x.ex = 0;
    editing = null; save(); render(); msg('고쳤어요: ' + gist(x)); focusIn(x.id, '.il-edit');
  }
  root.addEventListener('keydown', function(e){
    if (e.isComposing || e.key !== 'Enter' && e.key !== 'Escape') return;
    var t = e.target;
    if (t.classList && t.classList.contains('il-lt-in') && e.key === 'Enter'){ e.preventDefault(); var g = t.parentNode.querySelector('.il-lgo'); if (g) g.click(); return; }
    var li = t.closest ? t.closest('li.editing') : null; if (!li) return;
    if (e.key === 'Enter' && t.tagName === 'INPUT'){ e.preventDefault(); saveEdit(li, find(li.getAttribute('data-id'))); }
    else if (e.key === 'Escape'){ e.preventDefault(); var id = editing; editing = null; render(); focusIn(id, '.il-edit'); }
  });
  el.v.addEventListener('change', function(){ S.v = el.v.value; save(); render(); });
  el.s.addEventListener('change', function(){ S.s = el.s.value; save(); render(); });
  $('.il-csv').addEventListener('click', function(){
    var rows = [['접수일', '접수 경로', '이름', '연락처(가림)', '내용', '분류', '담당', '처리 기한', '단계', '단계 바뀐 날', '처리 기록']];
    S.items.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).forEach(function(x){
      rows.push([x.d, x.ch, x.nm, mask(x.ph), x.c, x.cat, x.who, x.due, ST[x.st], lastCh(x), x.log.map(function(l){ return l.d + ' ' + l.t; }).join(' / ')]);
    });
    NDT.csv('접수대장_' + today() + '.csv', rows, { text: [2, 3, 4, 5, 6, 10] }); msg('CSV를 내려받았어요(연락처는 끝 4자리만).');
  });
  el.exdel.addEventListener('click', function(){
    var n = S.items.filter(function(x){ return x.ex; }).length; S.items = S.items.filter(function(x){ return !x.ex; }); editing = null; open = {}; save(); render();
    msg('예시 ' + n + '건을 지웠어요. 이제 내 건을 접수해 보세요.'); el.c.focus();
  });
  $('.il-sample').addEventListener('click', function(){
    var b = this, own = S.items.filter(function(x){ return !x.ex; }).length;
    NDT.confirm2(b, own ? '내 건 ' + own + '개도 지워져요 · 한 번 더' : '한 번 더 누르면 예시로', function(){
      S = sample(); editing = null; open = {}; store.clear(); el.warn.hidden = true; resetForm(); render(); msg('예시로 되돌렸어요.');
    });
  });
  store.onChange(function(){ S = load(); if (editing && !find(editing)) editing = null; if (!editing) render(); msg('다른 탭에서 바꾼 내용을 불러왔어요.'); });
  NDT.onNewDay(function(k, old){ if (el.d.value === old){ el.d.value = k; if (!dueTouched) el.due.value = NDT.addDays(k, S.n); } if (!editing) render(); });
  resetForm();
  render();
});
