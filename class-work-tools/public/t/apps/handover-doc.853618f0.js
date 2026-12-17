/* 인수인계서 작성기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   넘기는 사람·받는 사람·날짜 / 맡은 일(일 이름·주기·마감·어디서 하나·참고 파일 위치) / 진행 중인 일(상태·다음 할 일·기한)
   / 연락처(사람·역할·연락 방법) / 주의할 점·자주 묻는 것 / 계정·권한 넘길 것(⛔ 비밀번호 칸 없음 — 직접 전달 안내 · 비밀번호처럼 보이는 글은 경고)
   빠진 칸 점검(주기 없는 일·기한 없는 진행 중 일·기한 지난 일) · 받는 사람 «확인함» 체크(항목마다) · A4 인쇄 · 글 복사
   쓰던 내용은 이 브라우저에 자동 저장(다른 탭과 맞춤) · 새로 쓰기 · 예시로 되돌리기(여는 날 기준 날짜) */
NDT.register('handover-doc', function(root, NDT){
  var store = NDT.store('handover-doc');
  var CYCLES = ['매일', '매주', '매월', '분기·매년', '수시'];
  var STATUS = ['진행 중', '시작 전', '멈춤·대기', '거의 끝'];
  var F = {
    tasks: [
      { k: 'name', label: '일 이름', max: 80, ph: '예: 비품 주문', cls: 'full' },
      { k: 'cycle', label: '주기', type: 'sel', opts: CYCLES, empty: '주기 고르기' },
      { k: 'due', label: '마감·때', max: 40, ph: '예: 매주 화 오전' },
      { k: 'where', label: '어디서 하나', max: 60, ph: '예: 사내 전자결재' },
      { k: 'file', label: '참고 파일 위치', max: 100, ph: '예: 공유 드라이브 > 총무 > 비품' }],
    doing: [
      { k: 'name', label: '진행 중인 일', max: 80, ph: '예: 복합기 교체 견적 비교', cls: 'full' },
      { k: 'status', label: '상태', type: 'sel', opts: STATUS },
      { k: 'due', label: '기한', type: 'date' },
      { k: 'next', label: '다음 할 일', max: 120, ph: '받는 사람이 바로 이어서 할 일', cls: 'full' }],
    people: [
      { k: 'name', label: '사람·곳', max: 40, ph: '예: 박지훈 과장' },
      { k: 'role', label: '역할', max: 40, ph: '예: 복합기 수리 접수' },
      { k: 'how', label: '연락 방법', max: 60, ph: '예: 010-0000-0000 · 사내 메신저', cls: 'full' }],
    notes: [
      { k: 'kind', label: '구분', type: 'sel', opts: ['주의할 점', '자주 묻는 것'] },
      { k: 't', label: '내용', type: 'area', max: 300, ph: '예: 영수증은 매월 5일 전에 올려야 정산돼요', cls: 'full' }],
    accts: [
      { k: 'name', label: '계정·권한', max: 60, ph: '예: 비품 주문 사이트 관리자 계정', cls: 'full' },
      { k: 'how', label: '넘기는 방법', max: 100, ph: '예: 담당자 변경 신청 → 팀장 승인', cls: 'full' }]
  };
  var SECS = ['tasks', 'doing', 'people', 'notes', 'accts'];
  var MAX = { tasks: 30, doing: 20, people: 20, notes: 20, accts: 15 };
  var NAME = { tasks: '맡은 일', doing: '진행 중인 일', people: '연락처', notes: '주의·질문', accts: '계정·권한' };
  var HEAD = {
    tasks: ['맡은 일 목록', '늘 하는 일 — 주기와 어디서 하는지'],
    doing: ['진행 중인 일', '지금 하다 만 일 — 다음 할 일과 기한'],
    people: ['연락처', '누구에게 물으면 되나요'],
    notes: ['주의할 점 · 자주 묻는 것', '실수하기 쉬운 것, 자주 받는 질문'],
    accts: ['계정·권한 넘길 것', '무엇을 어떻게 넘기나요']
  };
  // 「비밀번호: …」 꼴 + 「비번은 abcd1234」「PW 1234!」처럼 쌍점 없이 영문·숫자 4자 이상이 붙은 꼴(「비밀번호 변경 신청」 같은 우리말은 통과)
  var PW = /(비밀번호|비번|패스워드|암호|password|passwd|\bpw\b)\s*[:=：]\s*\S|(비밀번호|비번|패스워드|암호|password|passwd|\bpw\b)\s*(는|은|가|이)?\s*[A-Za-z0-9!@#$%^&*._-]{4,}/i;
  function pwRow(sec, x){ return F[sec].some(function(f){ return f.type !== 'sel' && f.type !== 'date' && PW.test(x[f.k] || ''); }); }

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function multi(s, n){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').slice(0, n); }
  function okDate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : ''; }
  function today(){ return NDT.dayKey(NDT.now()); }
  function mk(sec, x){
    x = x && typeof x === 'object' ? x : {};
    var o = { id: NDT.uid(), ok: !!x.ok };
    F[sec].forEach(function(f){
      var v = x[f.k];
      o[f.k] = f.type === 'sel' ? (f.opts.indexOf(v) >= 0 ? v : (f.empty ? '' : f.opts[0])) : f.type === 'date' ? okDate(v) : f.type === 'area' ? multi(v, f.max) : one(v, f.max);
    });
    return o;
  }
  function sample(){
    var t = today();
    return {
      ex: true, from: '총무팀 김민준', to: '총무팀 이서연', date: t,
      tasks: [
        { name: '사무용품·비품 주문', cycle: '매주', due: '매주 화요일 오전', where: '비품 주문 사이트', file: '공유 드라이브 > 총무 > 비품 주문표' },
        { name: '법인카드 사용 내역 정리', cycle: '매월', due: '매월 5일까지', where: '회계 프로그램', file: '공유 드라이브 > 총무 > 카드 내역' },
        { name: '회의실 예약 관리', cycle: '수시', due: '요청 올 때', where: '사내 메신저 회의실 메뉴', file: '' },
        { name: '택배 접수·발송', cycle: '', due: '오후 3시 전', where: '1층 안내 데스크', file: '' }
      ].map(function(x){ return mk('tasks', x); }),
      doing: [
        { name: '복합기 교체 견적 비교', status: '진행 중', due: NDT.addDays(t, 5), next: '받은 견적 3곳을 표로 정리해 팀장님께 보고' },
        { name: '연말 사내 행사 장소 예약', status: '시작 전', due: '', next: '후보 장소 두 곳에 날짜 문의' }
      ].map(function(x){ return mk('doing', x); }),
      people: [
        { name: '최유진 팀장', role: '결재·최종 확인', how: '사내 메신저' },
        { name: '박지훈 과장(복합기 업체)', role: '고장·수리 접수', how: '010-0000-0000' },
        { name: '건물 관리실', role: '주차·출입 카드', how: '내선 0000' }
      ].map(function(x){ return mk('people', x); }),
      notes: [
        { kind: '주의할 점', t: '법인카드 영수증은 매월 5일을 넘기면 정산이 다음 달로 밀려요.' },
        { kind: '자주 묻는 것', t: '「회의실 예약은 어디서 해요?」 → 사내 메신저의 회의실 메뉴에서 해요. 큰 회의실은 팀장 승인이 필요해요.' }
      ].map(function(x){ return mk('notes', x); }),
      accts: [
        { name: '비품 주문 사이트 관리자 계정', how: '회사 대표 메일로 담당자 변경 신청 → 새 계정 받기' },
        { name: '공유 드라이브 총무 폴더 편집 권한', how: '팀장님께 권한 추가 요청' }
      ].map(function(x){ return mk('accts', x); })
    };
  }
  function blank(keep){ var o = { ex: false, from: keep ? st.from : '', to: keep ? st.to : '', date: today() }; SECS.forEach(function(s){ o[s] = [mk(s)]; }); return o; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.tasks)) return sample();
    var o = { ex: !!s.ex, from: one(s.from, 60), to: one(s.to, 60), date: okDate(s.date) };
    SECS.forEach(function(sec){ o[sec] = (Array.isArray(s[sec]) ? s[sec] : []).slice(0, MAX[sec]).map(function(x){ return mk(sec, x); }); if (!o[sec].length) o[sec].push(mk(sec)); });
    return o;
  }
  function plain(){ var o = { v: 1, ex: st.ex, from: st.from, to: st.to, date: st.date }; SECS.forEach(function(s){ o[s] = st[s].map(function(x){ var y = Object.assign({}, x); delete y.id; return y; }); }); return o; }

  // ── 점검 ──
  function has(x, sec){ return F[sec].some(function(f){ return f.type !== 'sel' && f.type !== 'date' && String(x[f.k] || '').trim(); }); }
  function filled(sec){ return st[sec].filter(function(x){ return has(x, sec); }); }
  function rowWarn(sec, x){
    if (!has(x, sec)) return [];
    var w = [];
    if (sec === 'tasks'){ if (!x.cycle) w.push('주기가 없어요'); if (!x.where.trim()) w.push('어디서 하는지 적어 주세요'); }
    if (sec === 'doing'){ if (!x.due) w.push('기한이 없어요'); else if (NDT.diffDays(today(), x.due) < 0) w.push('기한이 지났어요'); if (!x.next.trim()) w.push('다음 할 일을 적어 주세요'); }
    if (sec === 'people' && !x.how.trim()) w.push('연락 방법이 없어요');
    if (pwRow(sec, x)) w.push('⛔ 비밀번호처럼 보이는 글이 있어요 — 지우고 직접 전달하세요');
    return w;
  }
  function gaps(){
    var g = [];
    if (!st.from.trim()) g.push('넘기는 사람'); if (!st.to.trim()) g.push('받는 사람'); if (!st.date) g.push('날짜');
    if (!filled('tasks').length) g.push('맡은 일');
    var nc = filled('tasks').filter(function(x){ return !x.cycle; }).length; if (nc) g.push('주기 없는 일 ' + nc + '개');
    var nd = filled('doing').filter(function(x){ return !x.due; }).length; if (nd) g.push('기한 없는 진행 중 일 ' + nd + '개');
    var od = filled('doing').filter(function(x){ return x.due && NDT.diffDays(today(), x.due) < 0; }).length; if (od) g.push('기한 지난 일 ' + od + '개');
    if (!filled('people').length) g.push('연락처');
    var pw = 0; SECS.forEach(function(s){ pw += filled(s).filter(function(x){ return pwRow(s, x); }).length; }); if (pw) g.push('비밀번호처럼 보이는 글 ' + pw + '곳');
    return g;
  }
  function okCount(){ var n = 0, a = 0; SECS.forEach(function(s){ filled(s).forEach(function(x){ a++; if (x.ok) n++; }); }); return { n: n, a: a }; }
  function dueKo(k){ return k ? NDT.dateKo(k) : ''; }

  // ── 글 · 인쇄본 ──
  function text(){
    var L = ['[인수인계서]', '· 넘기는 사람: ' + (st.from.trim() || '-') + ' → 받는 사람: ' + (st.to.trim() || '-'), '· 날짜: ' + (st.date ? NDT.dateKo(st.date, true) : '-')];
    function mark(x){ return x.ok ? ' [확인함]' : ''; }
    function sec(title, list, fn){ L.push('', '■ ' + title); if (list.length) list.forEach(function(x, i){ L.push((i + 1) + '. ' + fn(x) + mark(x)); }); else L.push('(없음)'); }
    sec('맡은 일', filled('tasks'), function(x){ return x.name.trim() + ' — ' + [x.cycle || '주기 미정', x.due, x.where && '어디서: ' + x.where, x.file && '파일: ' + x.file].filter(function(s){ return s && s.trim(); }).join(' · '); });
    sec('진행 중인 일', filled('doing'), function(x){ return x.name.trim() + ' (' + x.status + (x.due ? ' · ' + dueKo(x.due) + '까지' : ' · 기한 미정') + ')' + (x.next.trim() ? ' → 다음: ' + x.next.trim() : ''); });
    sec('연락처', filled('people'), function(x){ return [x.name, x.role, x.how].filter(function(s){ return s.trim(); }).join(' · '); });
    sec('주의할 점 · 자주 묻는 것', filled('notes'), function(x){ return '[' + x.kind + '] ' + x.t.trim(); });
    sec('계정·권한 넘길 것', filled('accts'), function(x){ return x.name.trim() + (x.how.trim() ? ' — ' + x.how.trim() : ''); });
    L.push('※ 비밀번호는 문서에 적지 않고 직접 전달합니다.');
    var c = okCount(); L.push('', '받는 사람 확인: ' + c.n + ' / ' + c.a + '개');
    return L.join('\n');
  }
  function sheet(){
    var E = NDT.esc, none = '<p class="hd-s-none">(없음)</p>';
    function box(x){ return '<td class="c">' + (x.ok ? '☑' : '☐') + '</td>'; }
    function tbl(h, list, cells){ return list.length ? '<table class="hd-s-t"><thead><tr>' + h.map(function(t){ return '<th>' + t + '</th>'; }).join('') + '<th>확인</th></tr></thead><tbody>' +
      list.map(function(x){ return '<tr>' + cells(x).map(function(c){ return '<td>' + E(c) + '</td>'; }).join('') + box(x) + '</tr>'; }).join('') + '</tbody></table>' : none; }
    return (st.ex ? '<p class="hd-s-warn">※ 예시 내용이 남아 있어요. 내 업무로 바꾼 뒤 인쇄하세요.</p>' : '') +
      '<table class="hd-s-info"><tbody><tr><th>넘기는 사람</th><td>' + E(st.from) + '</td><th>받는 사람</th><td>' + E(st.to) + '</td></tr><tr><th>날짜</th><td colspan="3">' + E(st.date ? NDT.dateKo(st.date, true) : '') + '</td></tr></tbody></table>' +
      '<p class="hd-s-h">맡은 일</p>' + tbl(['일', '주기', '마감·때', '어디서', '참고 파일'], filled('tasks'), function(x){ return [x.name, x.cycle || '미정', x.due, x.where, x.file]; }) +
      '<p class="hd-s-h">진행 중인 일</p>' + tbl(['일', '상태', '기한', '다음 할 일'], filled('doing'), function(x){ return [x.name, x.status, x.due ? dueKo(x.due) : '미정', x.next]; }) +
      '<p class="hd-s-h">연락처</p>' + tbl(['사람·곳', '역할', '연락 방법'], filled('people'), function(x){ return [x.name, x.role, x.how]; }) +
      '<p class="hd-s-h">주의할 점 · 자주 묻는 것</p>' + tbl(['구분', '내용'], filled('notes'), function(x){ return [x.kind, x.t]; }) +
      '<p class="hd-s-h">계정·권한 넘길 것</p>' + tbl(['계정·권한', '넘기는 방법'], filled('accts'), function(x){ return [x.name, x.how]; }) +
      '<p class="hd-s-pw">※ 비밀번호는 문서에 적지 않고 직접 전달합니다.</p>' +
      '<table class="hd-s-sign"><tbody><tr><th>넘기는 사람</th><td></td><th>받는 사람 확인</th><td></td></tr></tbody></table>';
  }

  // ── 화면 ──
  var st = load();
  function secHtml(sec){
    return '<section class="hd-sec" data-sec="' + sec + '"><p class="hd-h">' + HEAD[sec][0] + ' <span class="hd-sub">' + HEAD[sec][1] + '</span><span class="hd-cnt"></span></p>' +
      (sec === 'accts' ? '<p class="hd-pwnote"><b>⛔ 비밀번호 칸은 없어요</b><span>비밀번호는 문서에 적지 말고 직접 전달하세요. 문서에는 무엇을 어떻게 넘길지만 적어요.</span></p>' : '') +
      '<ol class="hd-list" data-list="' + sec + '" aria-label="' + HEAD[sec][0] + '"></ol>' +
      '<div><button type="button" class="ndt-btn sm hd-add" data-add="' + sec + '">+ ' + NAME[sec] + ' 추가</button></div></section>';
  }
  root.innerHTML =
    '<div class="hd-edit ndt-noprint">' +
      '<p class="hd-note"><b>예시</b><span>총무 업무 인수인계 예시가 들어 있어요. 고쳐 쓰거나 「새로 쓰기」로 비우고 시작하세요.</span></p>' +
      '<div class="hd-gaps" aria-live="polite"></div>' +
      '<div class="hd-headf">' +
        '<label class="hd-f"><span class="ndt-k">넘기는 사람</span><input class="ndt-in hd-top" data-top="from" maxlength="60" autocomplete="off" placeholder="예: 총무팀 김민준"></label>' +
        '<label class="hd-f"><span class="ndt-k">받는 사람</span><input class="ndt-in hd-top" data-top="to" maxlength="60" autocomplete="off" placeholder="예: 총무팀 이서연"></label>' +
        '<label class="hd-f"><span class="ndt-k">날짜</span><input class="ndt-in hd-top" data-top="date" type="date"></label>' +
      '</div>' +
      '<div class="hd-okbar"><span class="hd-okt" aria-live="polite"></span><span class="ndt-muted">받는 사람이 항목마다 「확인함」을 눌러요</span></div>' +
      SECS.map(secHtml).join('') +
      '<div class="hd-btns">' +
        '<button type="button" class="ndt-btn pri hd-copy">글로 복사</button>' +
        '<button type="button" class="ndt-btn hd-print">A4 인쇄</button>' +
        '<button type="button" class="ndt-btn hd-new">새로 쓰기</button>' +
        '<button type="button" class="ndt-btn ghost hd-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<div class="hd-fbp"></div>' +
      '<p class="hd-msg" aria-live="polite"><span class="hd-msgt"></span><button type="button" class="ndt-btn sm hd-undo" hidden>되돌리기</button></p>' +
      '<details class="hd-pv"><summary>복사될 글 미리 보기</summary><pre class="hd-pre"></pre></details>' +
      '<p class="ndt-muted hd-foot"></p>' +
    '</div>' +
    '<div class="hd-sheet" aria-hidden="true"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.hd-note'), gaps: $('.hd-gaps'), okt: $('.hd-okt'), copy: $('.hd-copy'), fbp: $('.hd-fbp'), msgt: $('.hd-msgt'), undo: $('.hd-undo'), pre: $('.hd-pre'), sheet: $('.hd-sheet'), foot: $('.hd-foot') };
  var FOOT = '쓰던 인수인계서는 이 브라우저에만 자동 저장돼요. 받는 사람이 같은 컴퓨터에서 「확인함」을 누르거나, 인쇄본의 확인 칸에 표시하면 돼요.';
  el.foot.textContent = FOOT;
  var saveOk = true;
  function save(){
    var ok = store.set(plain());
    if (ok !== saveOk){ saveOk = ok; el.foot.textContent = ok ? FOOT : '이 창에서는 저장이 막혀 있어요(사생활 보호 창 등). 창을 닫기 전에 「글로 복사」로 옮겨 두세요.'; el.foot.classList.toggle('bad', !ok); }
  }

  function fieldHtml(sec, f, x, no){
    var lab = NAME[sec] + ' ' + no + ' ' + f.label, v = x[f.k] || '', inner;
    if (f.type === 'sel') inner = '<select class="ndt-in hd-in" data-k="' + f.k + '" aria-label="' + lab + '">' + (f.empty ? '<option value="">' + f.empty + '</option>' : '') +
      f.opts.map(function(o){ return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>';
    else if (f.type === 'date') inner = '<input class="ndt-in hd-in" data-k="' + f.k + '" type="date" aria-label="' + lab + '" value="' + NDT.esc(v) + '">';
    else if (f.type === 'area') inner = '<textarea class="ndt-in hd-in" data-k="' + f.k + '" rows="2" maxlength="' + f.max + '" aria-label="' + lab + '" placeholder="' + f.ph + '">' + NDT.esc(v) + '</textarea>';
    else inner = '<input class="ndt-in hd-in" data-k="' + f.k + '" maxlength="' + f.max + '" autocomplete="off" aria-label="' + lab + '" placeholder="' + f.ph + '" value="' + NDT.esc(v) + '">';
    return '<label class="hd-f' + (f.cls ? ' ' + f.cls : '') + '"><span class="ndt-k">' + f.label + '</span>' + inner + '</label>';
  }
  function rowHtml(sec, x, k){
    var no = k + 1;
    return '<li class="hd-row" data-id="' + x.id + '"><span class="hd-no" aria-hidden="true">' + no + '</span>' +
      '<div class="hd-fs">' + F[sec].map(function(f){ return fieldHtml(sec, f, x, no); }).join('') + '</div>' +
      '<button type="button" class="ndt-btn sm ghost hd-del" aria-label="' + NAME[sec] + ' ' + no + ' 지우기">✕</button>' +
      '<div class="hd-foot2"><p class="hd-warn"></p><label class="hd-ok"><input type="checkbox" class="hd-okc"' + (x.ok ? ' checked' : '') + '><span>확인함</span></label></div></li>';
  }
  function renderSec(sec){ $('[data-list="' + sec + '"]').innerHTML = st[sec].map(function(x, k){ return rowHtml(sec, x, k); }).join(''); }
  function fit(ta){ if (!ta.offsetParent) return; ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; }
  function renderAll(){
    root.querySelectorAll('.hd-top').forEach(function(i){ i.value = st[i.getAttribute('data-top')]; });
    SECS.forEach(renderSec); side(); root.querySelectorAll('textarea.ndt-in').forEach(fit);
  }
  function side(){
    el.note.hidden = !st.ex;
    SECS.forEach(function(sec){
      root.querySelectorAll('[data-list="' + sec + '"] .hd-row').forEach(function(li){
        var k = find(sec, li); if (k < 0) return; var x = st[sec][k], w = rowWarn(sec, x), wb = li.querySelector('.hd-warn');
        wb.textContent = w.join(' · '); li.classList.toggle('hd-bad', w.length > 0); li.classList.toggle('hd-done', !!x.ok && has(x, sec));
        li.querySelector('.hd-ok').hidden = !has(x, sec);
        if (sec === 'tasks') li.querySelector('[data-k="cycle"]').classList.toggle('hd-miss', !x.cycle && has(x, sec));
        if (sec === 'doing') li.querySelector('[data-k="due"]').classList.toggle('hd-miss', !x.due && has(x, sec));
      });
      var f = filled(sec), n = f.filter(function(x){ return x.ok; }).length;
      $('[data-sec="' + sec + '"] .hd-cnt').textContent = f.length ? f.length + '개 · 확인 ' + n : '';
    });
    var g = gaps(), c = okCount();
    el.gaps.className = 'hd-gaps ' + (g.length ? 'warn' : 'ok');
    el.gaps.innerHTML = g.length ? '<b>빠진 칸 ' + g.length + '곳</b><span>' + NDT.esc(g.join(' · ')) + '</span>' : '<b>빠진 칸이 없어요</b><span>받는 사람과 함께 하나씩 「확인함」을 눌러 보세요.</span>';
    el.okt.textContent = '받는 사람 확인 ' + c.n + ' / ' + c.a;
    el.okt.classList.toggle('all', c.a > 0 && c.n === c.a);
    el.pre.textContent = text();
    el.sheet.innerHTML = sheet();
  }
  function find(sec, li){ var id = li.getAttribute('data-id'); for (var k = 0; k < st[sec].length; k++) if (st[sec][k].id === id) return k; return -1; }
  function changed(){ st.ex = false; save(); side(); }

  var undoSnap = null, msgTimer = 0;
  function say(t, snap){
    el.msgt.textContent = t; undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer); msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  function snap(){ return JSON.parse(JSON.stringify(st)); }
  el.undo.addEventListener('click', function(){ if (!undoSnap) return; st = undoSnap; undoSnap = null; save(); renderAll(); say('되돌렸어요.'); });

  // ── 입력 ──
  function onInput(e){
    var t = e.target; if (t.tagName === 'TEXTAREA') fit(t);
    var top = t.getAttribute && t.getAttribute('data-top');
    if (top){ st[top] = top === 'date' ? okDate(t.value) : one(t.value, 60); changed(); return; }
    var li = t.closest && t.closest('.hd-row'); if (!li) return;
    var sec = t.closest('[data-sec]').getAttribute('data-sec'), k = find(sec, li); if (k < 0) return;
    if (t.classList.contains('hd-okc')){ st[sec][k].ok = t.checked; save(); side(); say(t.checked ? NAME[sec] + ' ' + (k + 1) + '번을 확인했어요.' : NAME[sec] + ' ' + (k + 1) + '번 확인을 풀었어요.'); return; }
    var key = t.getAttribute('data-k'), f = F[sec].filter(function(f){ return f.k === key; })[0]; if (!f) return;
    st[sec][k][key] = f.type === 'date' ? okDate(t.value) : f.type === 'sel' ? t.value : f.type === 'area' ? multi(t.value, f.max) : one(t.value, f.max);
    changed();
  }
  root.addEventListener('input', function(e){ if (e.target.type !== 'checkbox') onInput(e); });
  root.addEventListener('change', function(e){ var t = e.target; if (t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'date') onInput(e); });
  root.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('.hd-add') : null;
    if (a){
      var sec = a.getAttribute('data-add');
      if (st[sec].length >= MAX[sec]){ say(NAME[sec] + '은(는) ' + MAX[sec] + '개까지 적을 수 있어요.'); return; }
      st[sec].push(mk(sec)); changed(); renderSec(sec); side();
      var li = $('[data-list="' + sec + '"]').lastElementChild, f = li && li.querySelector('input.hd-in:not([type=date]), textarea.hd-in'); if (f) f.focus();
      return;
    }
    var d = e.target.closest ? e.target.closest('.hd-del') : null;
    if (d){
      var s2 = d.closest('[data-sec]').getAttribute('data-sec'), k = find(s2, d.closest('li')); if (k < 0) return;
      var before = snap();
      if (st[s2].length > 1) st[s2].splice(k, 1); else st[s2][0] = mk(s2);
      changed(); renderSec(s2); side();
      say(NAME[s2] + ' ' + (k + 1) + '번을 지웠어요.', before);
    }
  });

  // ── 단추 ──
  el.copy.addEventListener('click', function(){
    side(); el.copy.textContent = '글로 복사'; el.copy.classList.remove('ndt-ok');
    NDT.copy(text(), { btn: el.copy, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbp });
    var g = gaps(); if (g.length) say('복사했어요. 빠진 칸 ' + g.length + '곳이 있어요.');
  });
  $('.hd-print').addEventListener('click', function(){
    side(); var g = gaps();
    if (st.ex) say('예시 내용이 남아 있어요 — 인쇄본 맨 위에 표시돼요.'); else if (g.length) say('빠진 칸 ' + g.length + '곳이 있는 채로 인쇄해요.');
    var who = (st.from.trim() ? st.from.trim() + ' → ' : '') + (st.to.trim() || '');
    NDT.print(root, '인수인계서' + (who ? ' — ' + who : ''), { fileName: '인수인계서_' + (st.to.trim() || '').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 30) + '_' + (st.date || today()) });
  });
  $('.hd-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ var before = snap(); st = blank(true); save(); renderAll(); say('새 인수인계서를 시작해요(이름은 남겼어요).', before); }); });
  $('.hd-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); renderAll(); say('예시로 되돌렸어요.'); }); });

  store.onChange(function(){ st = load(); renderAll(); say('다른 창에서 고친 내용으로 맞췄어요.'); });
  NDT.onNewDay && NDT.onNewDay(function(){ side(); });

  renderAll();
});
