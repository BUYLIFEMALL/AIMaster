/* 1:1 면담 기록 카드 — 실제로 쓰는 최소 기능판
   사람별 카드(이름 · 맡은 일) · 다음 면담 날짜(지났으면 빨강 「○일 지남」) · 남은 약속 수
   사람을 열면 → 「새 면담 열기」: 맨 위 「지난번 약속」을 먼저 보여 주고 지킴·진행 중·못 함 체크
     → 날짜 · 잘된 점 · 어려운 점 · 나눈 이야기(대화 질문 보기 8개 눌러 넣기) · 약속(누가·무엇을·언제까지) 여러 줄 · 다음 면담 날짜(2주 뒤·한 달 뒤)
   사람별 지난 면담 목록(최근 순 · 약속 상태 바꾸기 · 글 복사 · 지우기) · 「이 사람 기록 전부 지우기」 두 번 확인
   쓰는 중인 면담은 저장 전에도 이 브라우저에 임시로 남음 · 내 브라우저에만 저장 · 예시(가명 3명) · 예시로 되돌리기
   ⛔ 민감한 내용 — 이 브라우저에만 저장, 공용 PC면 끝나고 지우기 안내 · 날짜는 달력 날짜 기준 */
NDT.register('one-on-one', function(root, NDT){
  var store = NDT.store('one-on-one');
  var MAXP = 100, MAXM = 200, MAXN = 20, MAXR = 30, MAXT = 600, MAXW = 80, MAXPR = 10;
  var ST = [['done', '지킴'], ['doing', '진행 중'], ['miss', '못 함']];
  var QS = ['이번 달 가장 힘들었던 일은 무엇인가요?', '요즘 일에서 가장 보람 있었던 순간은요?', '지금 도움이 필요한 것은 무엇인가요?', '제가 리더로서 더 하거나 덜 했으면 하는 것은요?',
    '일이 너무 많거나 적다고 느끼나요?', '팀에서 함께 일하기 어려운 부분이 있나요?', '앞으로 배우고 싶거나 맡아 보고 싶은 일은요?', '다음 면담까지 꼭 해내고 싶은 한 가지는요?'];

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function line(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).replace(/ $/, ''); }
  function text(s, n){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n); }
  function fd(key){ if (!key) return ''; var y = key.slice(0, 4); return (y !== today().slice(0, 4) ? y + '. ' : '') + NDT.dateKo(key); }
  function addMonths(key, n){
    var p = key.split('-'), y = +p[0], m = +p[1] - 1 + n, d = +p[2];
    var ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12, last = new Date(ty, tm + 1, 0).getDate();
    return NDT.dayKey(new Date(ty, tm, Math.min(d, last)).getTime());
  }
  function stName(s){ for (var i = 0; i < ST.length; i++) if (ST[i][0] === s) return ST[i][1]; return '확인 전'; }
  function okSt(s){ return ST.some(function(p){ return p[0] === s; }) ? s : ''; }
  function sortM(ms){ return ms.sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }); }
  function idOk(v){ return typeof v === 'string' && /^[a-z0-9]{4,24}$/.test(v); }

  function pr(o){ return { id: idOk(o.id) ? String(o.id) : NDT.uid(), who: line(o.who, MAXN) || '나', what: line(o.what, MAXW), by: okDate(o.by) ? o.by : '', st: okSt(o.st) }; }
  function mt(o){
    return { id: idOk(o.id) ? String(o.id) : NDT.uid(), d: o.d, good: text(o.good, MAXT), hard: text(o.hard, MAXT), talk: text(o.talk, MAXT),
      prs: (Array.isArray(o.prs) ? o.prs : []).map(pr).filter(function(p){ return p.what; }).slice(0, MAXPR), next: okDate(o.next) ? o.next : '' };
  }
  function person(o){
    var ms = (Array.isArray(o.ms) ? o.ms : []).filter(function(m){ return m && okDate(m.d); }).map(mt);
    return { id: idOk(o.id) ? String(o.id) : NDT.uid(), n: line(o.n, MAXN), r: line(o.r, MAXR), next: okDate(o.next) ? o.next : '', ms: sortM(ms).slice(0, MAXM), ex: o.ex ? 1 : 0 };
  }
  // 예시(가명) — 열 때마다 오늘 기준
  function sample(){
    var t = today(), D = function(n){ return NDT.addDays(t, n); };
    return [
      person({ n: '김민준', r: '영업 2년차', next: D(-3), ex: 1, ms: [
        { d: D(-17), good: '새 거래처 두 곳과 첫 계약을 했어요.', hard: '견적 요청이 몰리는 주에 야근이 잦아요.', talk: 'Q. 지금 도움이 필요한 것은 무엇인가요?\n견적서 양식을 하나로 정리하면 좋겠다고 함.',
          prs: [{ who: '나', what: '견적서 공통 양식 만들어 공유하기', by: D(-7) }, { who: '김민준', what: '거래처별 견적 요청 목록 정리', by: D(-10), st: 'done' }], next: D(-3) },
        { d: D(-45), good: '고객 응대 칭찬 메일을 받았어요.', hard: '', talk: '', prs: [{ who: '김민준', what: '제품 교육 영상 3편 보기', by: D(-30), st: 'done' }], next: D(-17) }
      ] }),
      person({ n: '이서연', r: '고객지원 신입', next: D(5), ex: 1, ms: [
        { d: D(-9), good: '전화 응대 흐름을 이제 혼자 할 수 있어요.', hard: '불만 전화를 받은 뒤 마음이 오래 무거워요.', talk: 'Q. 이번 달 가장 힘들었던 일은 무엇인가요?\n환불 문의가 길어졌던 날.',
          prs: [{ who: '나', what: '불만 응대 때 넘겨받을 사람 정하기', by: D(-2), st: 'doing' }, { who: '이서연', what: '자주 묻는 질문 답변 10개 정리', by: D(4) }], next: D(5) }
      ] }),
      person({ n: '박지훈', r: '디자인 3년차', next: D(12), ex: 1, ms: [
        { d: D(-16), good: '행사 포스터 시안이 한 번에 통과했어요.', hard: '수정 요청이 여러 사람에게서 따로 와요.', talk: '',
          prs: [{ who: '같이', what: '수정 요청은 한 사람이 모아서 전달하기로 팀에 알리기', by: D(-12), st: 'done' }], next: D(12) }
      ] })
    ];
  }
  function load(){ var s = store.get(null); if (!s || !Array.isArray(s.ps)) return sample(); return s.ps.map(person).filter(function(p){ return p.n; }).slice(0, MAXP); }
  function loadDraft(){ var s = store.get(null); return s && s.dr && s.dr.pid ? s.dr : null; }
  function save(){ var ok = store.set({ ps: P, dr: DR }); el.warn.hidden = ok; }
  function findP(id){ for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }

  function nextInfo(p){
    if (!p.next) return { t: '다음 면담 날짜 없음', c: 'none' };
    var d = NDT.diffDays(today(), p.next);
    return d < 0 ? { t: '다음 면담 ' + fd(p.next) + ' · ' + (-d) + '일 지남', c: 'over', d: d } : d === 0 ? { t: '오늘 면담 · ' + fd(p.next), c: 'today', d: d } : { t: '다음 면담 ' + fd(p.next) + ' · D-' + d, c: '', d: d };
  }
  function openPr(p){ var n = 0; p.ms.forEach(function(m){ m.prs.forEach(function(x){ if (x.st !== 'done' && x.st !== 'miss') n++; }); }); return n; }

  var P = load(), DR = loadDraft(), cur = null, wipe = false, openM = {};
  if (DR && !findP(DR.pid)) DR = null;
  root.innerHTML =
    '<p class="oo-safe" role="note"><b>민감한 내용이에요.</b> 기록은 이 브라우저에만 저장되고 어디에도 보내지 않아요. 공용 PC라면 끝나고 꼭 지워 주세요.</p>' +
    '<p class="oo-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요.</p>' +
    '<p class="oo-msg" aria-live="polite"></p>' +
    '<div class="oo-view"></div>' +
    '<div class="ndt-row oo-foot"><button type="button" class="ndt-btn sm oo-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost oo-sample">예시로 되돌리기</button></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { warn: $('.oo-warn'), msg: $('.oo-msg'), view: $('.oo-view'), exdel: $('.oo-exdel') };
  var msgT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 8000); }

  // ── 사람 목록
  function listHtml(){
    var V = P.slice().sort(function(a, b){
      var x = a.next || '9999', y = b.next || '9999'; return x < y ? -1 : x > y ? 1 : a.n.localeCompare(b.n, 'ko');
    });
    var over = P.filter(function(p){ return nextInfo(p).c === 'over'; }).length;
    return '<p class="oo-cnt"><span>사람 <b>' + P.length + '</b>명</span>' + (over ? ' <span class="o">다음 면담 지남 <b>' + over + '</b></span>' : '') + '</p>' +
      '<ul class="oo-people" aria-label="면담 대상">' + (V.length ? V.map(function(p){
        var ni = nextInfo(p), last = p.ms[0], op = openPr(p);
        return '<li class="oo-pc ' + ni.c + '" data-pid="' + NDT.esc(p.id) + '">' +
          '<button type="button" class="oo-open" aria-label="' + NDT.esc(p.n) + ' 카드 열기"><b class="oo-pn">' + NDT.esc(p.n) + '</b>' + (p.r ? ' <span class="oo-pr">' + NDT.esc(p.r) + '</span>' : '') + (p.ex ? ' <small class="oo-ex">예시</small>' : '') +
          '<span class="oo-pnext">' + NDT.esc(ni.t) + '</span>' +
          '<span class="oo-pmeta">' + (last ? '지난 면담 ' + fd(last.d) + ' · 면담 ' + p.ms.length + '번' : '아직 면담 기록 없음') + (op ? ' · 남은 약속 ' + op + '개' : '') + (DR && DR.pid === p.id ? ' · <em>쓰던 면담 있음</em>' : '') + '</span></button></li>';
      }).join('') : '<li class="oo-empty">아직 사람이 없어요. 아래에서 면담할 사람을 넣어 보세요.</li>') + '</ul>' +
      '<form class="oo-addp" novalidate><span class="ndt-k">면담할 사람 넣기</span><div class="oo-addrow">' +
        '<input class="ndt-in oo-an" maxlength="' + MAXN + '" placeholder="이름(예: 김민준)" aria-label="이름" autocomplete="off">' +
        '<input class="ndt-in oo-ar" maxlength="' + MAXR + '" placeholder="맡은 일(비워도 돼요)" aria-label="맡은 일" autocomplete="off">' +
        '<button type="submit" class="ndt-btn pri oo-addb">+ 넣기</button></div></form>';
  }
  // ── 지난번 약속(가장 최근 면담의 약속)
  function prevPrHtml(p){
    var m = p.ms[0];
    if (!m || !m.prs.length) return '<div class="oo-prev"><h4 class="oo-h">지난번 약속</h4><p class="ndt-muted">' + (m ? fd(m.d) + ' 면담에서 정한 약속이 없어요.' : '첫 면담이에요. 지난 약속이 없어요.') + '</p></div>';
    return '<div class="oo-prev"><h4 class="oo-h">지난번 약속 <small>(' + fd(m.d) + ' 면담) — 지켜졌나요?</small></h4><ul class="oo-prl">' + m.prs.map(function(x){ return prRow(m, x, true); }).join('') + '</ul></div>';
  }
  function prRow(m, x, big){
    var late = x.by && x.st !== 'done' && x.st !== 'miss' && x.by < today();
    return '<li class="oo-pri' + (x.st ? ' ' + x.st : '') + '" data-mid="' + NDT.esc(m.id) + '" data-xid="' + NDT.esc(x.id) + '">' +
      '<p class="oo-prt"><span class="oo-who">' + NDT.esc(x.who) + '</span> ' + NDT.esc(x.what) + (x.by ? ' <span class="oo-by' + (late ? ' late' : '') + '">' + fd(x.by) + '까지' + (late ? ' · 지남' : '') + '</span>' : '') + '</p>' +
      '<div class="oo-sts' + (big ? ' big' : '') + '" role="group" aria-label="약속 상태">' + ST.map(function(s){ return '<button type="button" class="oo-st s-' + s[0] + '" data-st="' + s[0] + '" aria-pressed="' + (x.st === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div></li>';
  }
  function draftPrRow(x, i){
    return '<li class="oo-dpr" data-i="' + i + '">' +
      '<select class="ndt-in oo-dwho" aria-label="누가">' + whoOpts(x.who) + '</select>' +
      '<input class="ndt-in oo-dwhat" maxlength="' + MAXW + '" value="' + NDT.esc(x.what) + '" placeholder="무엇을" aria-label="무엇을" autocomplete="off">' +
      '<input class="ndt-in oo-dby" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.by) + '" aria-label="언제까지">' +
      '<button type="button" class="ndt-btn sm ghost oo-dprdel" aria-label="이 약속 빼기">✕</button></li>';
  }
  var whoName = '';
  function whoOpts(sel){ var o = ['나', whoName || '상대', '같이']; if (sel && o.indexOf(sel) < 0) o.push(sel); return o.map(function(w){ return '<option' + (w === sel ? ' selected' : '') + '>' + NDT.esc(w) + '</option>'; }).join(''); }
  function editorHtml(p){
    whoName = p.n;
    var d = DR;
    return '<form class="oo-ed" novalidate aria-label="새 면담">' + prevPrHtml(p) +
      '<label class="oo-f oo-fd"><span class="ndt-k">면담 날짜</span><input class="ndt-in oo-dd" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(d.d) + '"></label>' +
      '<label class="oo-f"><span class="ndt-k">잘된 점</span><textarea class="ndt-in oo-dt" data-k="good" rows="2" maxlength="' + MAXT + '" placeholder="예: 새 거래처와 첫 계약">' + NDT.esc(d.good) + '</textarea></label>' +
      '<label class="oo-f"><span class="ndt-k">어려운 점</span><textarea class="ndt-in oo-dt" data-k="hard" rows="2" maxlength="' + MAXT + '" placeholder="예: 요청이 몰리는 주에 야근이 잦음">' + NDT.esc(d.hard) + '</textarea></label>' +
      '<div class="oo-qs"><span class="ndt-k">대화 질문 보기 <small>(누르면 커서가 있던 칸에 들어가요)</small></span><div class="oo-qb">' +
        QS.map(function(q, i){ return '<button type="button" class="oo-q" data-q="' + i + '">' + NDT.esc(q) + '</button>'; }).join('') + '</div></div>' +
      '<label class="oo-f"><span class="ndt-k">나눈 이야기</span><textarea class="ndt-in oo-dt" data-k="talk" rows="3" maxlength="' + MAXT + '" placeholder="질문과 답, 그 밖에 나눈 이야기">' + NDT.esc(d.talk) + '</textarea></label>' +
      '<div class="oo-f"><span class="ndt-k">약속 <small>(누가 · 무엇을 · 언제까지)</small></span><ul class="oo-dprs">' + d.prs.map(draftPrRow).join('') + '</ul>' +
        '<button type="button" class="ndt-btn sm oo-dpradd">+ 약속 더하기</button></div>' +
      '<div class="oo-f"><span class="ndt-k">다음 면담 날짜</span><div class="oo-nxrow"><input class="ndt-in oo-dnx" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(d.next) + '" aria-label="다음 면담 날짜">' +
        '<button type="button" class="ndt-btn sm oo-nxq" data-w="14">2주 뒤</button><button type="button" class="ndt-btn sm oo-nxq" data-m="1">한 달 뒤</button></div></div>' +
      '<div class="ndt-row oo-edact"><button type="submit" class="ndt-btn pri oo-dsave">면담 저장</button><button type="button" class="ndt-btn ghost oo-dcancel">쓰던 것 버리기</button></div>' +
      '<p class="ndt-muted oo-dnote">저장하기 전에도 쓰던 내용은 이 브라우저에 임시로 남아요.</p></form>';
  }
  function meetText(p, m){
    var L = ['1:1 면담 기록 — ' + p.n + (p.r ? ' (' + p.r + ')' : '') + ' · ' + NDT.dateKo(m.d, true)];
    if (m.good) L.push('', '[잘된 점]', m.good);
    if (m.hard) L.push('', '[어려운 점]', m.hard);
    if (m.talk) L.push('', '[나눈 이야기]', m.talk);
    if (m.prs.length){ L.push('', '[약속]'); m.prs.forEach(function(x){ L.push('- ' + x.who + ': ' + x.what + (x.by ? ' (' + NDT.dateKo(x.by) + '까지)' : '') + ' — ' + stName(x.st)); }); }
    if (m.next) L.push('', '다음 면담: ' + NDT.dateKo(m.next, true));
    return L.join('\n');
  }
  function meetHtml(p, m){
    var open = !!openM[m.id];
    return '<li class="oo-mt" data-mid="' + NDT.esc(m.id) + '"><div class="oo-mh"><b>' + fd(m.d) + '</b> <span class="ndt-muted">' + (m.prs.length ? '약속 ' + m.prs.length + '개' : '약속 없음') + '</span>' +
      '<button type="button" class="ndt-btn sm ghost oo-mtog" aria-expanded="' + open + '">' + (open ? '접기' : '펼치기') + '</button></div>' +
      (open ? '<div class="oo-mb">' +
        (m.good ? '<p class="oo-mk">잘된 점</p><p class="oo-mv">' + NDT.esc(m.good) + '</p>' : '') +
        (m.hard ? '<p class="oo-mk">어려운 점</p><p class="oo-mv">' + NDT.esc(m.hard) + '</p>' : '') +
        (m.talk ? '<p class="oo-mk">나눈 이야기</p><p class="oo-mv">' + NDT.esc(m.talk) + '</p>' : '') +
        (m.prs.length ? '<p class="oo-mk">약속</p><ul class="oo-prl">' + m.prs.map(function(x){ return prRow(m, x, false); }).join('') + '</ul>' : '') +
        (m.next ? '<p class="oo-mv">다음 면담: ' + fd(m.next) + '</p>' : '') +
        '<div class="ndt-row oo-mact"><button type="button" class="ndt-btn sm oo-mcopy">글 복사</button><button type="button" class="ndt-btn sm ghost oo-mdel">이 면담 지우기</button></div></div>' : '') + '</li>';
  }
  function detailHtml(p){
    var ni = nextInfo(p), writing = DR && DR.pid === p.id;
    return '<div class="oo-dh"><button type="button" class="ndt-btn sm ghost oo-back">← 사람 목록</button></div>' +
      '<div class="oo-pcard ' + ni.c + '"><p class="oo-pt"><b>' + NDT.esc(p.n) + '</b>' + (p.r ? ' <span class="oo-pr">' + NDT.esc(p.r) + '</span>' : '') + '</p><p class="oo-pnext">' + NDT.esc(ni.t) + '</p>' +
        '<details class="oo-ren"><summary>이름·맡은 일 고치기</summary><div class="oo-addrow"><input class="ndt-in oo-rn" maxlength="' + MAXN + '" value="' + NDT.esc(p.n) + '" aria-label="이름"><input class="ndt-in oo-rr" maxlength="' + MAXR + '" value="' + NDT.esc(p.r) + '" aria-label="맡은 일"><button type="button" class="ndt-btn sm pri oo-rsave">저장</button></div></details></div>' +
      (writing ? editorHtml(p) : '<button type="button" class="ndt-btn pri oo-new">+ 새 면담 열기</button>') +
      '<h4 class="oo-h">지난 면담 <small>' + p.ms.length + '번 · 최근 순</small></h4>' +
      (p.ms.length ? '<ol class="oo-mts">' + p.ms.map(function(m){ return meetHtml(p, m); }).join('') + '</ol>' + '<button type="button" class="ndt-btn sm oo-allcopy">모든 면담 글 복사</button>' : '<p class="ndt-muted">아직 저장한 면담이 없어요.</p>') +
      '<div class="oo-wipe">' + (wipe ? '<p class="oo-wq"><b>' + NDT.esc(p.n) + '</b> 님의 면담 ' + p.ms.length + '번과 약속이 모두 지워지고 되돌릴 수 없어요. 정말 지울까요?</p>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm oo-wyes">네, 전부 지우기</button><button type="button" class="ndt-btn sm ghost oo-wno">그만두기</button></div>'
        : '<button type="button" class="ndt-btn sm ghost oo-wipeb">이 사람 기록 전부 지우기</button>') + '</div>';
  }
  function render(){
    var p = cur ? findP(cur) : null; if (!p){ cur = null; wipe = false; }
    el.view.innerHTML = p ? detailHtml(p) : listHtml();
    el.exdel.hidden = !P.some(function(x){ return x.ex; });
  }
  function focus(sel){ var f = root.querySelector(sel); if (f) try { f.focus({ preventScroll: true }); } catch(e){} }

  // 쓰던 면담 → DR 로 옮겨 담기(입력할 때마다)
  function pull(){
    var f = root.querySelector('.oo-ed'); if (!f || !DR) return;
    DR.d = f.querySelector('.oo-dd').value; DR.next = f.querySelector('.oo-dnx').value;
    [].forEach.call(f.querySelectorAll('.oo-dt'), function(t){ DR[t.getAttribute('data-k')] = t.value.slice(0, MAXT); });
    DR.prs = [].map.call(f.querySelectorAll('.oo-dpr'), function(li){ return { who: li.querySelector('.oo-dwho').value, what: li.querySelector('.oo-dwhat').value.slice(0, MAXW), by: li.querySelector('.oo-dby').value }; });
  }
  var lastTa = 'talk', saveT = 0;
  root.addEventListener('focusin', function(e){ if (e.target.classList && e.target.classList.contains('oo-dt')) lastTa = e.target.getAttribute('data-k'); });
  root.addEventListener('input', function(e){ if (e.target.closest && e.target.closest('.oo-ed')){ pull(); clearTimeout(saveT); saveT = setTimeout(save, 300); } });
  root.addEventListener('change', function(e){ if (e.target.closest && e.target.closest('.oo-ed')){ pull(); save(); } });

  root.addEventListener('submit', function(e){
    e.preventDefault();
    if (e.target.classList.contains('oo-addp')){
      var n = line($('.oo-an').value, MAXN);
      if (!n){ msg('이름을 적어 주세요.', true); focus('.oo-an'); return; }
      if (P.length >= MAXP){ msg('사람은 ' + MAXP + '명까지 넣을 수 있어요.', true); return; }
      var np = person({ n: n, r: $('.oo-ar').value }); P.push(np); save(); cur = np.id; render(); msg('넣었어요: ' + n + ' — 「새 면담 열기」로 첫 면담을 적어 보세요.'); focus('.oo-new');
    } else if (e.target.classList.contains('oo-ed')) saveMeet();
  });
  function saveMeet(){
    var p = findP(cur); if (!p || !DR) return; pull();
    if (!okDate(DR.d)){ msg('면담 날짜를 골라 주세요.', true); focus('.oo-dd'); return; }
    if (DR.next && !okDate(DR.next)) DR.next = '';
    if (DR.next && DR.next <= DR.d){ msg('다음 면담 날짜가 이번 면담 날짜보다 뒤여야 해요.', true); focus('.oo-dnx'); return; }
    var m = mt({ d: DR.d, good: DR.good, hard: DR.hard, talk: DR.talk, prs: DR.prs, next: DR.next });
    if (!m.good && !m.hard && !m.talk && !m.prs.length){ msg('잘된 점·어려운 점·나눈 이야기·약속 가운데 하나는 적어 주세요.', true); focus('.oo-dt'); return; }
    if (p.ms.length >= MAXM) p.ms.pop();
    p.ms.push(m); sortM(p.ms); if (p.ms[0] === m) p.next = m.next; p.ex = 0;
    DR = null; openM = {}; openM[m.id] = true; save(); render();
    msg('면담을 저장했어요: ' + p.n + ' · ' + fd(m.d) + (m.next ? ' · 다음 면담 ' + fd(m.next) : '')); focus('.oo-new');
  }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var p = cur ? findP(cur) : null;
    if (b.classList.contains('oo-open')){ cur = b.closest('li').getAttribute('data-pid'); wipe = false; openM = {}; render(); focus(DR && DR.pid === cur ? '.oo-dt' : '.oo-new'); return; }
    if (b.classList.contains('oo-back')){ var was = cur; cur = null; wipe = false; render(); var ob = root.querySelector('.oo-pc[data-pid="' + was + '"] .oo-open'); if (ob) ob.focus(); return; }
    if (!p) return;
    if (b.classList.contains('oo-new')){
      if (DR && DR.pid !== p.id){ var other = findP(DR.pid); if (other && (DR.good || DR.hard || DR.talk || DR.prs.some(function(x){ return x.what; }))){ NDT.confirm2(b, other.n + ' 님 쓰던 면담을 버리고 열까요?', function(){ startDraft(p); }); return; } }
      startDraft(p);
    }
    else if (b.classList.contains('oo-dcancel')){ NDT.confirm2(b, '한 번 더 누르면 버려요', function(){ DR = null; save(); render(); msg('쓰던 면담을 버렸어요.'); focus('.oo-new'); }); }
    else if (b.classList.contains('oo-q')){
      var q = QS[+b.getAttribute('data-q')], ta = root.querySelector('.oo-dt[data-k="' + lastTa + '"]') || root.querySelector('.oo-dt[data-k="talk"]');
      ta.value = (ta.value.replace(/\s+$/, '') ? ta.value.replace(/\s+$/, '') + '\n' : '') + 'Q. ' + q + '\n'; pull(); save();
      try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch(err){}
      NDT.say('질문을 넣었어요');
    }
    else if (b.classList.contains('oo-dpradd')){ pull(); if (DR.prs.length >= MAXPR){ msg('약속은 한 면담에 ' + MAXPR + '개까지예요.', true); return; } DR.prs.push({ who: '나', what: '', by: '' }); save(); render(); var ws = root.querySelectorAll('.oo-dwhat'); if (ws.length) ws[ws.length - 1].focus(); }
    else if (b.classList.contains('oo-dprdel')){ pull(); DR.prs.splice(+b.closest('li').getAttribute('data-i'), 1); save(); render(); focus('.oo-dpradd'); }
    else if (b.classList.contains('oo-nxq')){
      pull(); var base = okDate(DR.d) ? DR.d : today();
      DR.next = b.getAttribute('data-w') ? NDT.addDays(base, +b.getAttribute('data-w')) : addMonths(base, 1); save();
      root.querySelector('.oo-dnx').value = DR.next; msg('다음 면담: ' + fd(DR.next));
    }
    else if (b.classList.contains('oo-st')){
      var li = b.closest('li'), m = p.ms.filter(function(y){ return y.id === li.getAttribute('data-mid'); })[0], x = m && m.prs.filter(function(y){ return y.id === li.getAttribute('data-xid'); })[0];
      if (!x) return; var s = b.getAttribute('data-st'); x.st = x.st === s ? '' : s; p.ex = 0; pull(); save(); render();
      var nb = root.querySelector('.oo-pri[data-xid="' + x.id + '"] .oo-st[data-st="' + s + '"]'); if (nb) nb.focus();
      NDT.say(x.what + ': ' + stName(x.st));
    }
    else if (b.classList.contains('oo-mtog')){ var id = b.closest('li').getAttribute('data-mid'); openM[id] = !openM[id]; pull(); render(); var tb = root.querySelector('.oo-mt[data-mid="' + id + '"] .oo-mtog'); if (tb) tb.focus(); }
    else if (b.classList.contains('oo-mcopy')){ var mm = p.ms.filter(function(y){ return y.id === b.closest('li.oo-mt').getAttribute('data-mid'); })[0]; if (mm) NDT.copy(meetText(p, mm), { btn: b, fallbackParent: b.closest('.oo-mb') }); }
    else if (b.classList.contains('oo-allcopy')){ NDT.copy(p.ms.map(function(m){ return meetText(p, m); }).join('\n\n────────\n\n'), { btn: b, fallbackParent: b.parentNode }); }
    else if (b.classList.contains('oo-mdel')){
      var mid = b.closest('li.oo-mt').getAttribute('data-mid');
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ var dm = p.ms.filter(function(y){ return y.id === mid; })[0], wasLast = p.ms[0] === dm; p.ms = p.ms.filter(function(y){ return y.id !== mid; }); p.ex = 0;
        // 가장 최근 면담을 지우면 다음 면담 날짜도 그 앞 면담 것으로
        if (wasLast) p.next = p.ms[0] ? p.ms[0].next : '';
        pull(); save(); render(); msg('면담 기록을 지웠어요' + (dm ? ': ' + fd(dm.d) : '') + '.'); });
    }
    else if (b.classList.contains('oo-rsave')){
      var n = line($('.oo-rn').value, MAXN); if (!n){ msg('이름을 적어 주세요.', true); focus('.oo-rn'); return; }
      p.n = n; p.r = line($('.oo-rr').value, MAXR); p.ex = 0; pull(); save(); render(); msg('고쳤어요: ' + n);
    }
    else if (b.classList.contains('oo-wipeb')){ wipe = true; pull(); render(); focus('.oo-wno'); }
    else if (b.classList.contains('oo-wno')){ wipe = false; render(); focus('.oo-wipeb'); }
    else if (b.classList.contains('oo-wyes')){
      NDT.confirm2(b, '마지막 확인: 한 번 더', function(){
        var name = p.n; P = P.filter(function(y){ return y.id !== p.id; }); if (DR && DR.pid === p.id) DR = null; cur = null; wipe = false; save(); render();
        msg(name + ' 님 기록을 전부 지웠어요.');
      });
    }
  });
  function startDraft(p){
    var last = p.ms[0];
    DR = { pid: p.id, d: today(), good: '', hard: '', talk: '', prs: [{ who: '나', what: '', by: '' }], next: '' };
    save(); render(); msg(last && last.prs.length ? '맨 위 「지난번 약속」부터 지켜졌는지 눌러 주세요.' : '새 면담을 열었어요.');
    focus(last && last.prs.length ? '.oo-prev .oo-st' : '.oo-dt');
  }
  el.exdel.addEventListener('click', function(){
    var n = P.filter(function(x){ return x.ex; }).length; P = P.filter(function(x){ return !x.ex; });
    if (DR && !findP(DR.pid)) DR = null; if (cur && !findP(cur)) cur = null; save(); render();
    msg('예시 ' + n + '명을 지웠어요. 이제 면담할 사람을 넣어 보세요.'); focus('.oo-an');
  });
  $('.oo-sample').addEventListener('click', function(){
    var b = this, own = P.filter(function(x){ return !x.ex; }).length;
    NDT.confirm2(b, own ? '한 번 더 누르면 내 기록 ' + own + '명도 지워져요' : '한 번 더 누르면 예시로', function(){
      P = sample(); DR = null; cur = null; wipe = false; openM = {}; store.clear(); el.warn.hidden = true; render(); msg('예시로 되돌렸어요.');
    });
  });
  store.onChange(function(){
    if (root.querySelector('.oo-ed') && root.contains(document.activeElement)) return;   // 쓰는 중이면 덮어쓰지 않음
    P = load(); DR = loadDraft(); if (DR && !findP(DR.pid)) DR = null; render(); msg('다른 탭에서 바꾼 내용을 불러왔어요.');
  });
  NDT.onNewDay(function(){ if (!root.querySelector('.oo-ed')) render(); });
  render();
});
