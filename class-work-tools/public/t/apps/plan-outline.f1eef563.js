/* 계획서 뼈대 다섯 칸 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   제목·기간·대상 + ① 필요성 ② 목표(여러 줄) ③ 내용(회차·일정·하는 일) ④ 예산(항목·단가·수량 → 합계 자동) ⑤ 평가(목표 짝·지표·방법·시기)
   목표 문장 점검: 숫자·기한·대상이 들어갔는지 칸마다 ✓/노란 표시 + 고쳐 쓰기 예시 한 줄 · 목표마다 평가 짝이 있는지 연결 표시
   빈 칸 알림 · A4 한 장 인쇄(NDT.print — 화면에서 숨긴 .po-sheet) · 글로 복사 · 예산표 엑셀(CSV) 내보내기 · 엑셀 표 붙여 넣기
   쓰던 내용은 이 브라우저에 자동 저장(다른 탭과 맞춤) · 새로 쓰기 · 예시로 되돌리기(여는 날 기준 날짜) */
NDT.register('plan-outline', function(root, NDT){
  var store = NDT.store('plan-outline');
  var MAX = { goals: 8, content: 20, budget: 20, evals: 10 };
  var NAME = { goals: '목표', content: '내용', budget: '예산 항목', evals: '평가' };
  var F = {
    goals: [{ k: 't', label: '목표 문장', type: 'area', max: 200, ph: '예: 참여자 80% 이상이 교육이 끝나는 날까지 ○○를 혼자 할 수 있다', cls: 'full' }],
    content: [
      { k: 'no', label: '회차', max: 20, ph: '1회' },
      { k: 'when', label: '일정', max: 40, ph: '예: 3/4(수) 10시' },
      { k: 'what', label: '하는 일', max: 120, ph: '이 회차에 무엇을 하나요', cls: 'full' }],
    budget: [
      { k: 'item', label: '항목', max: 60, ph: '예: 강사료 (엑셀 표를 여기에 붙여 넣어도 돼요)', cls: 'full' },
      { k: 'price', label: '단가(원)', max: 15, num: 1, ph: '0' },
      { k: 'qty', label: '수량', max: 8, num: 1, ph: '1' }],
    evals: [
      { k: 'g', label: '짝이 되는 목표', type: 'goal', cls: 'full' },
      { k: 'ind', label: '지표(무엇을 재나요)', max: 80, ph: '예: 혼자 결재를 올린 사람 비율', cls: 'full' },
      { k: 'how', label: '방법', max: 60, ph: '예: 실습 확인표' },
      { k: 'when', label: '시기', max: 40, ph: '예: 마지막 주' }]
  };
  var SECS = ['goals', 'content', 'budget', 'evals'];

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function multi(s, n){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').slice(0, n); }
  function num(s){ var t = String(s == null ? '' : s).replace(/[^\d.]/g, ''); return t && /^\d+(\.\d+)?$/.test(t) ? +t : NaN; }
  function won(n){ return NDT.won(n) + '원'; }
  // 쉼표 넣기 — 소수(수량 0.5 등)는 그대로 살림(NDT.won 은 반올림해서 0.5 → 1 이 됨)
  function fmtN(n){ var p = String(n).split('.'); return NDT.won(+p[0]) + (p[1] ? '.' + p[1].slice(0, 2) : ''); }
  function okId(x){ return typeof x === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x) ? x : NDT.uid(); }
  function mk(sec, x){
    x = x && typeof x === 'object' ? x : {};
    var o = { id: okId(x.id) };
    F[sec].forEach(function(f){ o[f.k] = f.type === 'goal' ? (typeof x[f.k] === 'string' ? x[f.k].slice(0, 40) : '') : f.type === 'area' ? one(x[f.k], f.max) : one(x[f.k], f.max); });
    return o;
  }
  function day(n){ return NDT.addDays(NDT.dayKey(NDT.now()), n); }
  function ko(key){ var p = key.split('-'); return +p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일'; }

  // 예시: 사내 신입 사원 입문 교육 — 날짜는 여는 날 기준(2주 뒤 시작 · 4주)
  function sample(){
    var s = day(14), e = day(39);
    var g = [
      '참여자 90% 이상이 교육이 끝나는 날까지 업무 시스템으로 결재를 혼자 올릴 수 있다',
      '신입 사원이 회사 규정을 잘 이해한다',
      '참여자 만족도를 마지막 날 설문에서 5점 만점 평균 4.2점 이상으로 한다'
    ].map(function(t){ return mk('goals', { t: t }); });
    return {
      ex: true,
      title: '신입 사원 입문 교육 과정 계획',
      period: ko(s) + ' ~ ' + ko(e) + ' (4주)',
      target: '올해 입사한 신입 사원 12명',
      need: '입사 첫 달에 결재·보고 방법을 몰라 같은 질문이 반복되고, 부서마다 가르치는 내용이 달라 적응 기간이 길어지고 있어요. 공통으로 알아야 할 것을 한 번에 익히는 과정이 필요해요.',
      goals: g,
      content: [
        { no: '1주', when: NDT.dateKo(s), what: '회사 소개 · 조직도 · 규정 읽기' },
        { no: '2주', when: NDT.dateKo(day(21)), what: '업무 시스템 실습(결재·보고·자료 찾기)' },
        { no: '3주', when: NDT.dateKo(day(28)), what: '부서 돌아보기 · 선배와 점심 대화' },
        { no: '4주', when: NDT.dateKo(day(35)), what: '배운 것 발표 · 수료' }
      ].map(function(x){ return mk('content', x); }),
      budget: [
        { item: '외부 강사료', price: '300,000', qty: '4' },
        { item: '교재 인쇄', price: '15,000', qty: '12' },
        { item: '다과', price: '8,000', qty: '48' },
        { item: '수료 기념품', price: '20,000', qty: '12' }
      ].map(function(x){ return mk('budget', x); }),
      evals: [
        { g: g[0].id, ind: '결재를 혼자 올린 사람 비율', how: '실습 확인표', when: '2주 차 끝' },
        { g: g[2].id, ind: '만족도 평균 점수', how: '마지막 날 설문(5점)', when: '4주 차 수료일' }
      ].map(function(x){ return mk('evals', x); })
    };
  }
  function blank(){ var o = { ex: false, title: '', period: '', target: '', need: '' }; SECS.forEach(function(s){ o[s] = [mk(s)]; }); return o; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.goals)) return sample();
    var o = { ex: !!s.ex, title: one(s.title, 80), period: one(s.period, 80), target: one(s.target, 100), need: multi(s.need, 600) };
    SECS.forEach(function(sec){ o[sec] = (Array.isArray(s[sec]) ? s[sec] : []).slice(0, MAX[sec]).map(function(x){ return mk(sec, x); }); if (!o[sec].length) o[sec].push(mk(sec)); });
    return o;
  }
  function plain(){ var o = { v: 1, ex: st.ex, title: st.title, period: st.period, target: st.target, need: st.need }; SECS.forEach(function(s){ o[s] = st[s].map(function(x){ return Object.assign({}, x); }); }); return o; }

  // ── 점검 ──
  function has(x, sec){ return F[sec].some(function(f){ return f.type !== 'goal' && String(x[f.k] || '').trim(); }); }
  function filled(sec){ return st[sec].filter(function(x){ return has(x, sec); }); }
  function amt(x){ var p = num(x.price), q = String(x.qty).trim() === '' ? 1 : num(x.qty); return isNaN(p) || isNaN(q) ? 0 : Math.round(p * q); }
  function total(){ return filled('budget').reduce(function(a, x){ return a + amt(x); }, 0); }
  var RE_NUM = /\d|한 ?명|두 ?명|모두|전원|절반/;
  var RE_DUE = /(\d+\s*(월|주|일|개월|년|분기|차|회차|시)|까지|이내|안에|말에|월말|연말|첫날|마지막|끝나|끝난|종료|수료|상반기|하반기|이번 ?달|다음 ?달|올해|내년|매월|매주)/;
  var RE_WHO = /(참여자|참가자|수강생|신입|직원|사원|팀원|구성원|고객|회원|학생|학습자|교육생|담당자|관리자|전원|모두|\d+\s*명|팀장|부서|매장|가게|손님)/;
  function check(t){ return { num: RE_NUM.test(t), due: RE_DUE.test(t), who: RE_WHO.test(t) }; }
  function rewrite(t, c){
    var base = t.trim().replace(/[.。]\s*$/, '');
    return (c.who ? '' : '참여자 ') + (c.num ? '' : '80% 이상이 ') + (c.due ? '' : '과정이 끝난 뒤 1개월 안에 ') + base;
  }
  function goalNo(id){ var k = 0, n = 0; st.goals.forEach(function(g){ if (has(g, 'goals')){ k++; if (g.id === id) n = k; } }); return n; }
  function pairsOf(id){ var r = []; st.evals.forEach(function(e, i){ if (e.g === id && has(e, 'evals')) r.push(i + 1); }); return r; }
  function gaps(){
    var g = [];
    if (!st.title.trim()) g.push('제목'); if (!st.period.trim()) g.push('기간'); if (!st.target.trim()) g.push('대상');
    if (!st.need.trim()) g.push('① 필요성');
    if (!filled('goals').length) g.push('② 목표'); if (!filled('content').length) g.push('③ 내용');
    if (!filled('budget').length) g.push('④ 예산'); if (!filled('evals').length) g.push('⑤ 평가');
    filled('goals').forEach(function(x){ if (!pairsOf(x.id).length) g.push('목표 ' + goalNo(x.id) + '의 평가 짝'); });
    filled('budget').forEach(function(x){ if (isNaN(num(x.price))) g.push('예산 「' + (x.item.trim() || '이름 없는 항목') + '」 단가'); });
    filled('evals').forEach(function(x, i){ if (!x.g || !goalNo(x.g)) g.push('평가 ' + (st.evals.indexOf(x) + 1) + '의 짝 목표'); });
    return g;
  }

  // ── 글 · 인쇄본 · 엑셀 ──
  function evalLine(x){ var n = goalNo(x.g); return (n ? '[목표 ' + n + '] ' : '') + [x.ind, x.how && '방법 ' + x.how, x.when && '시기 ' + x.when].filter(function(s){ return s && s.trim(); }).join(' / '); }
  function text(){
    var L = ['[계획서]' + (st.title.trim() ? ' ' + st.title.trim() : '')];
    if (st.period.trim()) L.push('· 기간: ' + st.period.trim());
    if (st.target.trim()) L.push('· 대상: ' + st.target.trim());
    L.push('', '① 필요성(왜 하나)', st.need.trim() || '(비어 있음)');
    L.push('', '② 목표'); var g = filled('goals'); if (g.length) g.forEach(function(x, i){ L.push((i + 1) + '. ' + x.t.trim()); }); else L.push('(비어 있음)');
    L.push('', '③ 내용'); var c = filled('content'); if (c.length) c.forEach(function(x){ L.push('- ' + [x.no, x.when].filter(function(s){ return s.trim(); }).join(' · ') + (x.what.trim() ? ' — ' + x.what.trim() : '')); }); else L.push('(비어 있음)');
    var b = filled('budget');
    L.push('', '④ 예산' + (b.length ? ' (합계 ' + won(total()) + ')' : ''));
    if (b.length) b.forEach(function(x){ L.push('- ' + (x.item.trim() || '항목') + ': ' + (isNaN(num(x.price)) ? '단가 없음' : won(num(x.price))) + ' × ' + (x.qty.trim() || '1') + ' = ' + won(amt(x))); }); else L.push('(비어 있음)');
    L.push('', '⑤ 평가'); var e = filled('evals'); if (e.length) e.forEach(function(x){ L.push('- ' + evalLine(x)); }); else L.push('(비어 있음)');
    return L.join('\n');
  }
  function sheet(){
    var E = NDT.esc, g = filled('goals'), c = filled('content'), b = filled('budget'), e = filled('evals');
    var none = '<p class="po-s-none">(비어 있음)</p>';
    return (st.ex ? '<p class="po-s-warn">※ 예시 내용이 남아 있어요. 내 계획으로 바꾼 뒤 인쇄하세요.</p>' : '') +
      '<table class="po-s-info"><tbody><tr><th>기간</th><td>' + E(st.period) + '</td></tr><tr><th>대상</th><td>' + E(st.target) + '</td></tr></tbody></table>' +
      '<p class="po-s-h">① 필요성</p>' + (st.need.trim() ? '<p class="po-s-p">' + E(st.need.trim()) + '</p>' : none) +
      '<p class="po-s-h">② 목표</p>' + (g.length ? '<ol class="po-s-ol">' + g.map(function(x){ return '<li>' + E(x.t) + '</li>'; }).join('') + '</ol>' : none) +
      '<p class="po-s-h">③ 내용</p>' + (c.length ? '<table class="po-s-t"><thead><tr><th>회차</th><th>일정</th><th>하는 일</th></tr></thead><tbody>' +
        c.map(function(x){ return '<tr><td class="c">' + E(x.no) + '</td><td class="c">' + E(x.when) + '</td><td>' + E(x.what) + '</td></tr>'; }).join('') + '</tbody></table>' : none) +
      '<p class="po-s-h">④ 예산</p>' + (b.length ? '<table class="po-s-t"><thead><tr><th>항목</th><th>단가</th><th>수량</th><th>금액</th></tr></thead><tbody>' +
        b.map(function(x){ return '<tr><td>' + E(x.item) + '</td><td class="r">' + (isNaN(num(x.price)) ? '' : NDT.won(num(x.price))) + '</td><td class="c">' + E(x.qty || '1') + '</td><td class="r">' + NDT.won(amt(x)) + '</td></tr>'; }).join('') +
        '<tr class="tot"><th colspan="3">합계</th><td class="r">' + won(total()) + '</td></tr></tbody></table>' : none) +
      '<p class="po-s-h">⑤ 평가</p>' + (e.length ? '<table class="po-s-t"><thead><tr><th>목표</th><th>지표</th><th>방법</th><th>시기</th></tr></thead><tbody>' +
        e.map(function(x){ var n = goalNo(x.g); return '<tr><td class="c">' + (n ? '목표 ' + n : '') + '</td><td>' + E(x.ind) + '</td><td>' + E(x.how) + '</td><td class="c">' + E(x.when) + '</td></tr>'; }).join('') + '</tbody></table>' : none);
  }
  function safeName(s){ return (s || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40); }

  // ── 화면 ──
  var st = load();
  var SECHEAD = {
    goals: ['② 목표', '무엇을 위해 하나요 — 숫자·기한·대상을 넣어 한 줄씩'],
    content: ['③ 내용', '회차·일정·하는 일'],
    budget: ['④ 예산', '항목·단가·수량 → 금액·합계는 저절로'],
    evals: ['⑤ 평가', '어떻게 확인하나요 — 목표마다 짝 하나씩']
  };
  function secHtml(sec){
    return '<section class="po-sec" data-sec="' + sec + '"><p class="po-h">' + SECHEAD[sec][0] + ' <span class="po-sub">' + SECHEAD[sec][1] + '</span></p>' +
      '<ol class="po-list" data-list="' + sec + '" aria-label="' + SECHEAD[sec][0] + '"></ol>' +
      (sec === 'budget' ? '<p class="po-total" aria-live="polite"></p>' : '') +
      '<div class="po-addrow"><button type="button" class="ndt-btn sm po-add" data-add="' + sec + '">+ ' + NAME[sec] + ' 추가</button>' +
      (sec === 'budget' ? '<button type="button" class="ndt-btn sm po-csv">예산표 엑셀(CSV)</button>' : '') + '</div></section>';
  }
  root.innerHTML =
    '<div class="po-edit ndt-noprint">' +
      '<p class="po-note"><b>예시</b><span>신입 교육 계획 예시가 들어 있어요. 고쳐 쓰거나 「새로 쓰기」로 비우고 시작하세요.</span></p>' +
      '<div class="po-gaps" aria-live="polite"></div>' +
      '<div class="po-headf">' +
        '<label class="po-f full"><span class="ndt-k">제목</span><input class="ndt-in po-top" data-top="title" maxlength="80" autocomplete="off" placeholder="예: 신입 사원 입문 교육 과정 계획"></label>' +
        '<label class="po-f"><span class="ndt-k">기간</span><input class="ndt-in po-top" data-top="period" maxlength="80" autocomplete="off" placeholder="예: 3월 2일 ~ 3월 27일"></label>' +
        '<label class="po-f"><span class="ndt-k">대상</span><input class="ndt-in po-top" data-top="target" maxlength="100" autocomplete="off" placeholder="예: 신입 사원 12명"></label>' +
      '</div>' +
      '<section class="po-sec"><p class="po-h">① 필요성 <span class="po-sub">왜 하나요 — 지금 무엇이 문제인지</span></p>' +
        '<textarea class="ndt-in po-top po-need" data-top="need" rows="3" maxlength="600" aria-label="① 필요성" placeholder="예: 입사 첫 달에 같은 질문이 반복되고 부서마다 가르치는 내용이 달라요"></textarea></section>' +
      SECS.map(secHtml).join('') +
      '<div class="po-btns">' +
        '<button type="button" class="ndt-btn pri po-copy">글로 복사</button>' +
        '<button type="button" class="ndt-btn po-print">A4 인쇄</button>' +
        '<button type="button" class="ndt-btn po-new">새로 쓰기</button>' +
        '<button type="button" class="ndt-btn ghost po-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<div class="po-fbp"></div>' +
      '<p class="po-msg" aria-live="polite"><span class="po-msgt"></span><button type="button" class="ndt-btn sm po-undo" hidden>되돌리기</button></p>' +
      '<details class="po-pv"><summary>복사될 글 미리 보기</summary><pre class="po-pre"></pre></details>' +
      '<p class="ndt-muted po-foot"></p>' +
    '</div>' +
    '<div class="po-sheet" aria-hidden="true"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.po-note'), gaps: $('.po-gaps'), total: $('.po-total'), copy: $('.po-copy'), fbp: $('.po-fbp'), msgt: $('.po-msgt'), undo: $('.po-undo'), pre: $('.po-pre'), sheet: $('.po-sheet'), foot: $('.po-foot') };
  var FOOT = '쓰던 계획은 이 브라우저에만 자동 저장돼요. 엑셀에서 복사한 예산 표(항목 | 단가 | 수량)는 예산 「항목」 칸에 붙여 넣으면 줄마다 나눠 들어가요.';
  el.foot.textContent = FOOT;
  var saveOk = true;
  function save(){
    var ok = store.set(plain());
    if (ok !== saveOk){ saveOk = ok; el.foot.textContent = ok ? FOOT : '이 창에서는 저장이 막혀 있어요(사생활 보호 창 등). 창을 닫기 전에 「글로 복사」로 옮겨 두세요.'; el.foot.classList.toggle('bad', !ok); }
  }

  function goalOpts(cur){
    var o = '<option value="">목표 고르기</option>';
    st.goals.forEach(function(g){ if (!has(g, 'goals')) return; var n = goalNo(g.id), t = g.t.trim(); o += '<option value="' + g.id + '"' + (g.id === cur ? ' selected' : '') + '>목표 ' + n + ' · ' + NDT.esc(t.length > 16 ? t.slice(0, 16) + '…' : t) + '</option>'; });
    return o;
  }
  function fieldHtml(sec, f, x, no){
    var lab = NAME[sec] + ' ' + no + ' ' + f.label, v = x[f.k] || '';
    var inner = f.type === 'goal' ? '<select class="ndt-in po-in po-g" data-k="g" aria-label="' + lab + '">' + goalOpts(v) + '</select>'
      : f.type === 'area' ? '<textarea class="ndt-in po-in" data-k="' + f.k + '" rows="2" maxlength="' + f.max + '" aria-label="' + lab + '" placeholder="' + f.ph + '">' + NDT.esc(v) + '</textarea>'
      : '<input class="ndt-in po-in' + (f.num ? ' po-num' : '') + '" data-k="' + f.k + '" maxlength="' + f.max + '" autocomplete="off"' + (f.num ? ' inputmode="numeric"' : '') + ' aria-label="' + lab + '" placeholder="' + f.ph + '" value="' + NDT.esc(v) + '">';
    return '<label class="po-f' + (f.cls ? ' ' + f.cls : '') + '"><span class="ndt-k">' + f.label + '</span>' + inner + '</label>';
  }
  function rowHtml(sec, x, k){
    var no = k + 1;
    return '<li class="po-row" data-id="' + x.id + '"><span class="po-no" aria-hidden="true">' + no + '</span>' +
      '<div class="po-fs">' + F[sec].map(function(f){ return fieldHtml(sec, f, x, no); }).join('') + '</div>' +
      '<button type="button" class="ndt-btn sm ghost po-del" aria-label="' + NAME[sec] + ' ' + no + ' 지우기">✕</button>' +
      (sec === 'goals' ? '<div class="po-chk"></div>' : sec === 'budget' ? '<p class="po-amt"></p>' : '') + '</li>';
  }
  function renderSec(sec){ $('[data-list="' + sec + '"]').innerHTML = st[sec].map(function(x, k){ return rowHtml(sec, x, k); }).join(''); }
  function renderAll(){
    root.querySelectorAll('.po-top').forEach(function(i){ i.value = st[i.getAttribute('data-top')]; });
    SECS.forEach(renderSec); side(true); fitAll();
  }
  // 글이 길면 칸이 저절로 늘어남(목표·필요성)
  function fit(ta){ if (!ta.offsetParent) return; ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; }
  function fitAll(){ root.querySelectorAll('textarea.ndt-in').forEach(fit); }
  var goalSig = '';
  function side(force){
    el.note.hidden = !st.ex;
    // 목표 점검 · 평가 짝
    root.querySelectorAll('[data-list="goals"] .po-row').forEach(function(li){
      var x = st.goals.filter(function(g){ return g.id === li.getAttribute('data-id'); })[0], box = li.querySelector('.po-chk'); if (!x) return;
      if (!x.t.trim()){ box.innerHTML = '<span class="po-hint">숫자·기한·대상을 넣어 한 문장으로 적어 보세요.</span>'; box.className = 'po-chk'; return; }
      var c = check(x.t), all = c.num && c.due && c.who, p = pairsOf(x.id);
      box.className = 'po-chk ' + (all ? 'ok' : 'warn');
      box.innerHTML = '<span class="po-tags">' + [['num', '숫자'], ['due', '기한'], ['who', '대상']].map(function(a){ return '<span class="po-tag ' + (c[a[0]] ? 'y' : 'n') + '">' + (c[a[0]] ? '✓ ' : '! ') + a[1] + '</span>'; }).join('') + '</span>' +
        (all ? '' : '<span class="po-fix">고쳐 쓰기 예: 「' + NDT.esc(rewrite(x.t, c)) + '」</span>') +
        '<span class="po-pair ' + (p.length ? 'y' : 'n') + '">' + (p.length ? '🔗 평가 ' + p.join('·') + '번과 짝' : '⚠ 평가 칸에 이 목표의 짝이 없어요') + '</span>';
    });
    // 평가: 목표 고르는 칸 다시 채움(목표가 바뀌었을 때만)
    var sig = st.goals.map(function(g){ return g.id + ':' + g.t; }).join('|');
    if (force || sig !== goalSig){ goalSig = sig; root.querySelectorAll('.po-g').forEach(function(s){ var x = st.evals.filter(function(e){ return e.id === s.closest('li').getAttribute('data-id'); })[0]; if (x) s.innerHTML = goalOpts(x.g); }); }
    root.querySelectorAll('[data-list="evals"] .po-row').forEach(function(li){
      var x = st.evals.filter(function(e){ return e.id === li.getAttribute('data-id'); })[0]; if (!x) return;
      li.classList.toggle('po-nopair', has(x, 'evals') && !goalNo(x.g));
    });
    // 예산
    root.querySelectorAll('[data-list="budget"] .po-row').forEach(function(li){
      var x = st.budget.filter(function(b){ return b.id === li.getAttribute('data-id'); })[0], a = li.querySelector('.po-amt'); if (!x) return;
      var bad = has(x, 'budget') && isNaN(num(x.price));
      a.textContent = !has(x, 'budget') ? '' : bad ? '단가를 숫자로 적어 주세요' : '금액 ' + won(amt(x));
      a.classList.toggle('bad', bad);
    });
    el.total.textContent = '합계 ' + won(total());
    // 빈 칸 알림
    var g = gaps(), gl = filled('goals'), good = gl.filter(function(x){ var c = check(x.t); return c.num && c.due && c.who; }).length;
    el.gaps.className = 'po-gaps ' + (g.length ? 'warn' : 'ok');
    el.gaps.innerHTML = (g.length ? '<b>빈 칸 ' + g.length + '곳</b><span>' + NDT.esc(g.join(' · ')) + '</span>' : '<b>다섯 칸이 모두 채워졌어요</b>') +
      (gl.length ? '<span class="po-gq">목표 문장 점검: ' + gl.length + '개 중 ' + good + '개 ✓</span>' : '');
    el.pre.textContent = text();
    el.sheet.innerHTML = sheet();
  }
  function changed(){ st.ex = false; save(); side(); }

  var undoSnap = null, msgTimer = 0;
  function say(t, snap){
    el.msgt.textContent = t; undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer); msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  el.undo.addEventListener('click', function(){ if (!undoSnap) return; var s = undoSnap; undoSnap = null; st = s; save(); renderAll(); say('되돌렸어요.'); });
  function snap(){ return JSON.parse(JSON.stringify(st)); }
  function find(sec, li){ var id = li.getAttribute('data-id'); for (var k = 0; k < st[sec].length; k++) if (st[sec][k].id === id) return k; return -1; }

  // ── 입력 ──
  function onInput(e){
    if (e.target.tagName === 'TEXTAREA') fit(e.target);
    var t = e.target, top = t.getAttribute && t.getAttribute('data-top');
    if (top){ st[top] = top === 'need' ? multi(t.value, 600) : one(t.value, top === 'target' ? 100 : 80); changed(); return; }
    if (!t.classList || !t.classList.contains('po-in')) return;
    var sec = t.closest('[data-sec]').getAttribute('data-sec'), k = find(sec, t.closest('li')); if (k < 0) return;
    var key = t.getAttribute('data-k'), f = F[sec].filter(function(f){ return f.k === key; })[0];
    st[sec][k][key] = f.type === 'goal' ? t.value : one(t.value, f.max);
    changed();
  }
  root.addEventListener('input', onInput);
  root.addEventListener('change', function(e){ if (e.target.classList && e.target.classList.contains('po-g')) onInput(e); });
  // 숫자 칸: 칸을 떠날 때 「300000」 → 「300,000」
  root.addEventListener('focusout', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('po-num')) return;
    var n = num(t.value); if (isNaN(n) || !t.value.trim()) return;
    var f = fmtN(n); if (f !== t.value){ t.value = f; onInput({ target: t }); }
  });
  root.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('.po-add') : null;
    if (a){
      var sec = a.getAttribute('data-add');
      if (st[sec].length >= MAX[sec]){ say(NAME[sec] + '은(는) ' + MAX[sec] + '개까지 적을 수 있어요.'); return; }
      st[sec].push(mk(sec)); changed(); renderSec(sec); side(true); fitAll();
      var li = $('[data-list="' + sec + '"]').lastElementChild, f = li && li.querySelector('.po-in'); if (f) f.focus();
      return;
    }
    var d = e.target.closest ? e.target.closest('.po-del') : null;
    if (d){
      var s2 = d.closest('[data-sec]').getAttribute('data-sec'), k = find(s2, d.closest('li')); if (k < 0) return;
      var before = snap();
      if (st[s2].length > 1) st[s2].splice(k, 1); else st[s2][0] = mk(s2);
      changed(); renderSec(s2); side(true); fitAll();
      say(NAME[s2] + ' ' + (k + 1) + '번을 지웠어요.', before);
    }
  });

  // 엑셀·시트에서 복사한 예산 표 → 예산 줄로 (제목 줄·합계 줄은 건너뜀)
  var HEAD = { item: /^(항목|품목|내용|구분|세목|비목|이름|예산 ?항목|산출 ?내역)$/, price: /^(단가|가격|금액\(단가\)|단가\s*\(원\)|비용)$/, qty: /^(수량|개수|인원|횟수|회|수|명|건수|수량\s*\(.+\))$/,
    amt: /^(금액|금액\s*\(원\)|예산|예산액|소요 ?예산|소요액|계획 ?금액)$/ };
  // 엑셀 통화 서식(₩300,000 · \300,000 · 300,000 원)도 숫자 칸으로
  var RE_NCELL = /^[₩\\]?\s*[\d,.\s]+\s*(원|개|명|회|건|식|부|권|장|대|인|세트|시간|일|박)?$/;
  function isHead(r){ return r.every(function(c){ c = c.trim(); return !c || HEAD.item.test(c) || HEAD.price.test(c) || HEAD.qty.test(c) || HEAD.amt.test(c) || /^(합계|소계|비고|번호|순번|no\.?)$/i.test(c); }); }
  root.addEventListener('paste', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('po-in') || t.getAttribute('data-k') !== 'item') return;
    var raw = String((e.clipboardData && e.clipboardData.getData('text/plain')) || '');
    if (!/[\n\t]/.test(raw.replace(/\s+$/, ''))) return;
    e.preventDefault();
    var rows = NDT.parseTable(raw); if (!rows.length) return;
    var map = null;
    if (isHead(rows[0])){
      var h = rows.shift().map(function(c){ return c.trim(); }), fi = function(re){ for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
      map = { item: fi(HEAD.item), price: fi(HEAD.price), qty: fi(HEAD.qty) };
      if (map.item < 0) map.item = 0;
      if (map.price < 0){ map.price = fi(HEAD.amt); if (map.price >= 0) map.qty = -1; }   // 「항목 | 금액」만 있는 표 → 금액을 단가로 · 수량 1
    }
    var items = rows.map(function(r){
      r = r.map(function(c){ return c.trim(); });
      if (map) return { item: r[map.item] || '', price: map.price >= 0 ? r[map.price] || '' : '', qty: map.qty >= 0 ? r[map.qty] || '' : '' };
      var item = '', ns = [];
      r.forEach(function(c){ if (!c) return; if (!isNaN(num(c)) && RE_NCELL.test(c)) ns.push(c); else if (!item) item = c; else item += ' ' + c; });
      return { item: item, price: ns[0] || '', qty: ns.length > 2 ? ns[1] : ns.length === 2 ? ns[1] : '' };
    }).filter(function(x){ return x.item && !/^(합계|소계|총계|계)$/.test(x.item.replace(/\s/g, '')); });
    // 숫자가 3개(단가·수량·금액)일 때 둘째가 수량 · 2개면 [단가, 수량] — 금액만 있는 줄은 수량 1
    if (!items.length){ say('붙여 넣은 표에서 예산 줄을 못 찾았어요.'); return; }
    var before = snap(), k = find('budget', t.closest('li')), put = 0, drop = 0;
    if (k >= 0 && !has(st.budget[k], 'budget')){ st.budget.splice(k, 1); } else k = k + 1;
    items.forEach(function(x){ if (st.budget.length >= MAX.budget){ drop++; return; } st.budget.splice(k + put, 0, mk('budget', { item: x.item, price: isNaN(num(x.price)) ? x.price : NDT.won(num(x.price)), qty: x.qty.replace(/[^\d.]/g, '') })); put++; });
    if (!st.budget.length) st.budget.push(mk('budget'));
    changed(); renderSec('budget'); side(true); fitAll();
    say('붙여 넣은 표에서 예산 ' + put + '줄을 넣었어요.' + (drop ? ' 나머지 ' + drop + '줄은 못 넣었어요(' + MAX.budget + '줄까지).' : ''), before);
  });

  // ── 단추 ──
  el.copy.addEventListener('click', function(){
    side(); el.copy.textContent = '글로 복사'; el.copy.classList.remove('ndt-ok');
    NDT.copy(text(), { btn: el.copy, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbp });
    var g = gaps(); if (g.length) say('복사했어요. 아직 빈 칸 ' + g.length + '곳이 있어요.');
  });
  $('.po-print').addEventListener('click', function(){
    side(); var g = gaps();
    if (st.ex) say('예시 내용이 남아 있어요 — 인쇄본 맨 위에 표시돼요.'); else if (g.length) say('빈 칸 ' + g.length + '곳이 있는 채로 인쇄해요.');
    var t = st.title.trim() || '계획서';
    NDT.print(root, t, { fileName: '계획서_' + safeName(t) });
  });
  $('.po-csv').addEventListener('click', function(){
    var b = filled('budget'); if (!b.length){ say('내보낼 예산 줄이 없어요.'); return; }
    var rows = [['항목', '단가', '수량', '금액']].concat(b.map(function(x){ return [x.item, isNaN(num(x.price)) ? '' : num(x.price), x.qty.trim() || '1', amt(x)]; }), [['합계', '', '', total()]]);
    NDT.csv('예산표_' + (safeName(st.title) || '계획서') + '.csv', rows, { text: [0] });
    say('예산표를 엑셀에서 열 수 있는 파일(CSV)로 내려받았어요.');
  });
  $('.po-new').addEventListener('click', function(){ var b = this; NDT.confirm2(b, '한 번 더 누르면 비워요', function(){ var before = snap(); st = blank(); save(); renderAll(); say('새 계획서를 시작해요.', before); }); });
  $('.po-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); renderAll(); say('예시로 되돌렸어요.'); }); });

  // 다른 탭에서 고치면 여기도 따라 바꿈(여기서는 저장하지 않음)
  store.onChange(function(){ st = load(); renderAll(); say('다른 창에서 고친 내용으로 맞췄어요.'); });

  renderAll();
});
