/* 메일 문구 조립기 — 실제로 쓰는 최소 기능판
   · 상황 7가지(요청·사과·독촉·감사·안내·거절·일정 확인) × 정중함 3단계(편하게·정중하게·아주 정중하게)
   · 받는 사람(이름·직함) · 용건(짧게) · 핵심 내용 1~3줄 · 기한(선택) → 제목 + 본문(인사 → 용건 → 부탁·기한 → 맺음 → 서명)을 규칙으로 조립
     (인공지능 호출 없음 · 조사는 NDT.josa · 독촉도 무례하지 않게 「이미 보내셨다면 넘기셔도 돼요」를 함께)
   · 제목 복사 · 본문 복사 · 전체 복사 · 내 서명(이름·소속·연락처) 저장
   · 적은 내용은 이 브라우저에만 저장(다른 탭과 맞춤) · 새로 쓰기(서명은 남김, 되돌리기) · 예시로 되돌리기 */
NDT.register('email-composer', function(root, NDT){
  var store = NDT.store('email-composer');
  var MAXT = 40, MAXL = 200, MAXN = 30, MAXS = 60;
  var SITS = [
    { k: 'req', t: '요청' }, { k: 'sorry', t: '사과' }, { k: 'remind', t: '독촉(다시 부탁)' }, { k: 'thanks', t: '감사' },
    { k: 'notice', t: '안내' }, { k: 'decline', t: '거절' }, { k: 'sched', t: '일정 확인' }
  ];
  var LEVELS = [
    { t: '편하게', d: '자주 연락하는 동료·오래 거래한 담당자' },
    { t: '정중하게', d: '거래처·다른 부서 — 가장 흔한 업무 메일' },
    { t: '아주 정중하게', d: '윗분·처음 연락하는 곳·큰 실수 사과' }
  ];
  var NODUE = { thanks: 1, decline: 1 };
  var PH = {
    req:     { tp: '예: 10월 교육 견적서', l: ['예: 교육 인원은 20명, 2시간 과정입니다.', '예: 강사료와 교재비를 나눠 적어 주세요.'] },
    sorry:   { tp: '예: 견적서 단가 오류', l: ['예: 보내 드린 견적서의 단가가 잘못 적혀 있었습니다.', '예: 바로잡은 견적서를 붙여 보내 드립니다.'] },
    remind:  { tp: '예: 10월 교육 견적서', l: ['예: 지난 9월 25일에 견적서를 부탁드렸습니다.', '예: 내부 결재 일정이 있어 다시 여쭙습니다.'] },
    thanks:  { tp: '예: 자료 지원', l: ['예: 급한 일정에도 자료를 하루 만에 보내 주셨습니다.', '예: 덕분에 보고를 잘 마쳤습니다.'] },
    notice:  { tp: '예: 사무실 이전', l: ['예: 이전 날짜: 10월 19일(월)', '예: 새 주소: 한빛시 중앙로 12, 5층'] },
    decline: { tp: '예: 광고 제휴 제안', l: ['예: 올해 예산이 이미 모두 정해졌습니다.', '예: 내년 계획을 세울 때 다시 연락드리겠습니다.'] },
    sched:   { tp: '예: 10월 15일 방문 미팅', l: ['예: 일시: 10월 15일(목) 오후 2시', '예: 장소: 귀사 2층 회의실'] }
  };

  // ── 내용 ──
  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function sitOk(k){ return SITS.some(function(s){ return s.k === k; }) ? k : 'req'; }
  function blankDraft(){ return { sit: 'req', toName: '', toTitle: '', topic: '', lines: ['', '', ''], due: '', level: 1 }; }
  function sample(){
    return {
      d: { sit: 'req', toName: '김민수', toTitle: '과장', topic: '10월 교육 견적서', lines: ['교육 인원은 20명, 2시간 과정입니다.', '강사료와 교재비를 나눠 적어 주세요.', ''], due: NDT.addDays(NDT.dayKey(NDT.now()), 5), level: 1 },
      sign: { name: 'BUYLIFE', org: '한빛상사 총무팀', contact: '02-123-4567' },
      ex: true
    };
  }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.d || typeof s.d !== 'object') return null;
    var d = s.d, g = s.sign || {}, lines = Array.isArray(d.lines) ? d.lines.slice(0, 3).map(function(x){ return cl(x, MAXL); }) : [];
    while (lines.length < 3) lines.push('');
    var lv = Number(d.level);
    return {
      d: { sit: sitOk(d.sit), toName: cl(d.toName, MAXN), toTitle: cl(d.toTitle, MAXN), topic: cl(d.topic, MAXT), lines: lines,
           due: /^\d{4}-\d{2}-\d{2}$/.test(d.due || '') ? d.due : '', level: lv === 0 || lv === 2 ? lv : 1 },
      sign: { name: cl(g.name, MAXN), org: cl(g.org, MAXS), contact: cl(g.contact, MAXS) },
      ex: !!s.ex
    };
  }
  var st = fromSaved(store.get(null)) || sample(), undo = null;

  // ── 조립 규칙 ──
  function T(s){ return String(s || '').trim(); }
  function title0(t){ return T(t).replace(/\s*님$/, ''); }
  function callName(d){
    var n = title0(d.toName), t = title0(d.toTitle);   // 「김민수님」처럼 님을 붙여 써도 님이 두 번 붙지 않게
    if (n && t) return n + ' ' + t + '님';
    if (n) return n + ' 님';
    if (t) return t + '님';
    return '담당자님';
  }
  function dueKo(key){ var p = key.split('-'); return (+p[1]) + '월 ' + (+p[2]) + '일' + NDT.dateKo(key).replace(/^[^(]*/, ''); }   // 10월 7일(수)
  function dueShort(key){ var p = key.split('-'); return (+p[1]) + '/' + (+p[2]); }
  function pick(a, lv){ return a[lv] != null ? a[lv] : a[a.length - 1]; }
  function compose(){
    var d = st.d, g = st.sign, lv = d.level, sit = d.sit, t = T(d.topic);
    var lines = d.lines.map(T).filter(Boolean), hasDue = !!d.due && !NODUE[sit], dk = hasDue ? dueKo(d.due) : '';
    var name = T(g.name), org = T(g.org), contact = T(g.contact), who = org && name ? org + ' ' + name : (name || org);
    var P = [];
    // 1) 인사
    var hi = callName(d) + ', ' + (lv === 2 ? '안녕하십니까.' : '안녕하세요.');
    if (who) hi += lv === 0 ? ' ' + NDT.josa(who, '이에요/예요') + '.' : '\n' + who + '입니다.';
    if (lv === 2 && /^(req|remind|notice|sched)$/.test(sit)) hi += '\n늘 신경 써 주셔서 감사합니다.';
    P.push(hi);
    // 2) 용건 첫 문장
    var open = {
      req: t ? [t + ' 관련해서 부탁드릴 일이 있어 연락드려요.', t + ' 관련하여 부탁드릴 일이 있어 메일 드립니다.', '다름이 아니오라, ' + t + ' 관련하여 부탁 말씀을 드리고자 메일 드립니다.']
             : ['부탁드릴 일이 있어 연락드려요.', '부탁드릴 일이 있어 메일 드립니다.', '다름이 아니오라, 부탁 말씀을 드리고자 메일 드립니다.'],
      sorry: t ? [NDT.josa(t, '로') + ' 불편을 드려 죄송해요.', NDT.josa(t, '로') + ' 불편을 드려 죄송합니다.', NDT.josa(t, '로') + ' 큰 불편을 끼쳐 드려 진심으로 사과드립니다.']
               : ['불편을 드려 죄송해요.', '불편을 드려 죄송합니다.', '큰 불편을 끼쳐 드려 진심으로 사과드립니다.'],
      remind: [
        '지난번에 부탁드린 ' + (t ? t + ' ' : '') + '건으로 다시 연락드려요. 바쁘신데 번거롭게 해 드려 죄송해요.',
        '지난번에 부탁드린 ' + (t ? t + ' ' : '') + '건으로 다시 메일 드립니다. 바쁘신 와중에 번거롭게 해 드려 죄송합니다.',
        '앞서 부탁드린 ' + (t ? t + ' ' : '') + '건과 관련하여 다시 한번 메일 드립니다. 바쁘신 가운데 거듭 연락드려 송구합니다.'],
      thanks: t ? [t + '에 감사 인사드리고 싶어 연락드려요.', t + '에 감사드리고 싶어 메일 드립니다.', t + '에 진심으로 감사드리고자 메일 드립니다.']
                : ['도와주셔서 감사 인사드리고 싶어 연락드려요.', '도와주셔서 감사드리고 싶어 메일 드립니다.', '베풀어 주신 도움에 진심으로 감사드리고자 메일 드립니다.'],
      notice: t ? [NDT.josa(t, '을/를') + ' 알려 드려요.', NDT.josa(t, '을/를') + ' 아래와 같이 안내해 드립니다.', NDT.josa(t, '을/를') + ' 아래와 같이 안내해 드리오니 확인 부탁드립니다.']
                : ['알려 드릴 내용이 있어 연락드려요.', '아래와 같이 안내해 드립니다.', '아래와 같이 안내해 드리오니 확인 부탁드립니다.'],
      decline: [
        (t ? t + ' 건으로 ' : '') + '제안해 주셔서 정말 고마워요. 여러모로 고민했지만, 아쉽게도 이번에는 함께하기 어려울 것 같아요.',
        (t ? t + ' 건으로 ' : '') + '제안해 주셔서 진심으로 감사합니다. 여러모로 검토했으나, 아쉽게도 이번에는 함께하기 어렵게 되었습니다.',
        (t ? t + ' 건으로 ' : '') + '귀한 제안을 주셔서 진심으로 감사드립니다. 내부에서 신중히 검토하였으나, 아쉽게도 이번에는 함께하기 어렵다는 말씀을 드리게 되었습니다.'],
      sched: t ? [t + ' 일정이 맞는지 확인하려고 연락드려요.', t + ' 일정을 확인하고자 메일 드립니다.', t + ' 일정을 확인드리고자 메일 드립니다.']
               : ['일정이 맞는지 확인하려고 연락드려요.', '일정을 확인하고자 메일 드립니다.', '일정을 확인드리고자 메일 드립니다.']
    };
    P.push(pick(open[sit], lv));
    // 3) 핵심 내용 — 한 줄은 그대로, 여러 줄은 앞말 + 번호
    var lead = {
      req: ['부탁드릴 내용은 아래와 같아요.', '부탁드릴 내용은 아래와 같습니다.'],
      sorry: ['경위와 조치는 아래와 같아요.', '경위와 앞으로의 조치는 아래와 같습니다.'],
      remind: ['다시 정리하면 아래와 같아요.', '다시 한번 정리해 드리면 아래와 같습니다.'],
      thanks: ['특히 이런 점이 큰 도움이 됐어요.', '특히 아래 부분에서 큰 도움을 받았습니다.'],
      decline: ['사정은 이래요.', '사정은 아래와 같습니다.'],
      sched: ['아래 내용이 맞는지 봐 주세요.', '아래 내용이 맞는지 확인 부탁드립니다.']
    };
    if (lines.length){
      var ld = lead[sit] ? (lv === 0 ? lead[sit][0] : lead[sit][1]) : '';
      if (lines.length === 1) P.push((sit === 'sched' ? ld + '\n' : '') + lines[0]);
      else P.push((ld ? ld + '\n' : '') + lines.map(function(x, i){ return (i + 1) + '. ' + x; }).join('\n'));
    }
    // 4) 부탁·기한 + 마무리 한마디
    var ask = {
      req: hasDue ? [dk + '까지 부탁드려요.', '번거로우시겠지만 ' + dk + '까지 부탁드립니다.', '바쁘시겠지만 ' + dk + '까지 회신해 주시면 감사하겠습니다.']
                  : ['편하실 때 확인 부탁드려요.', '확인 부탁드립니다.', '검토해 주시면 감사하겠습니다.'],
      sorry: hasDue ? [dk + '까지 바로잡아 다시 연락드릴게요. 다시 한번 죄송해요.', dk + '까지 바로잡아 다시 연락드리겠습니다. 다시 한번 사과드립니다.', dk + '까지 반드시 바로잡아 다시 말씀드리겠습니다. 다시 한번 깊이 사과드립니다.']
                    : ['같은 일이 없도록 더 꼼꼼히 챙길게요. 다시 한번 죄송해요.', '같은 일이 생기지 않도록 더 꼼꼼히 살피겠습니다. 다시 한번 사과드립니다.', '다시는 이런 일이 없도록 각별히 살피겠습니다. 다시 한번 깊이 사과드립니다.'],
      remind: [
        (hasDue ? '일정 때문에 ' + dk + '까지 받을 수 있으면 정말 도움이 될 것 같아요. ' : '') + '혹시 이미 보내 주셨다면 이 메일은 넘기셔도 괜찮아요. 어려운 사정이 있으면 편하게 말씀해 주세요.',
        (hasDue ? '일정상 ' + dk + '까지 받아 볼 수 있으면 큰 도움이 되겠습니다. ' : '') + '혹시 이미 보내 주셨다면 이 메일은 넘기셔도 됩니다. 어려운 사정이 있으시면 편하게 말씀해 주세요.',
        (hasDue ? '일정상 ' + dk + '까지 회신을 주시면 큰 도움이 되겠습니다. ' : '') + '이미 보내 주셨다면 너그러이 양해 부탁드립니다. 어려운 사정이 있으시면 말씀해 주시는 대로 일정을 다시 맞추겠습니다.'],
      thanks: ['덕분에 일이 한결 수월했어요.', '덕분에 일을 잘 마무리할 수 있었습니다.', '보내 주신 도움 덕분에 일을 잘 마무리할 수 있었습니다.'],
      notice: hasDue ? [dk + '까지 확인 부탁드려요. 궁금한 점은 언제든 물어봐 주세요.', dk + '까지 확인 부탁드립니다. 궁금한 점은 언제든 연락 주세요.', dk + '까지 확인해 주시면 감사하겠습니다. 궁금하신 점은 언제든 연락 주십시오.']
                     : ['궁금한 점은 언제든 물어봐 주세요.', '궁금한 점은 언제든 연락 주세요.', '궁금하신 점은 언제든 연락 주십시오.'],
      decline: ['이번에는 함께하지 못하지만, 다음에 좋은 기회로 다시 만나길 바라요.', '이번에는 함께하지 못하지만, 다음에 좋은 기회로 다시 뵙기를 바랍니다.', '이번에는 뜻을 함께하지 못하지만, 다음에 좋은 기회로 다시 뵙기를 고대하겠습니다.'],
      sched: hasDue ? [dk + '까지 알려 주시면 그대로 진행할게요. 바뀐 부분이 있으면 편하게 말씀해 주세요.', dk + '까지 회신 주시면 그대로 진행하겠습니다. 바뀐 부분이 있으면 편하게 알려 주세요.', dk + '까지 회신 주시면 말씀하신 대로 준비하겠습니다. 바뀐 부분이 있으시면 알려 주십시오.']
                    : ['바뀐 부분이 있으면 편하게 말씀해 주세요.', '바뀐 부분이 있으면 편하게 알려 주세요.', '바뀐 부분이 있으시면 알려 주십시오.']
    };
    P.push(pick(ask[sit], lv));
    // 5) 맺음
    var close = sit === 'thanks' ? ['다시 한번 고마워요.', '다시 한번 감사드립니다.', '다시 한번 깊이 감사드립니다.'][lv]
      : ['감사합니다.', '감사합니다.', '감사합니다.\n늘 건강하시고 하시는 일 모두 잘되시길 바랍니다.'][lv];
    P.push(close);
    // 6) 서명
    var sg = [];
    if (name) sg.push(lv === 0 ? name : name + ' 드림');
    var tail = [org, contact].filter(Boolean).join(' · ');
    if (tail) sg.push(tail);
    if (sg.length) P.push(sg.join('\n'));

    // 제목
    var tg = T(d.topic), sub;
    if (sit === 'req') sub = tg ? '[요청] ' + tg + ' 부탁드립니다' : '[요청] 부탁 말씀드립니다';
    else if (sit === 'sorry') sub = tg ? '[사과] ' + tg + ' 관련 사과드립니다' : '[사과] 사과 말씀드립니다';
    else if (sit === 'remind') sub = tg ? '[재요청] ' + tg + ' 확인 부탁드립니다' : '[재요청] 확인 부탁드립니다';
    else if (sit === 'thanks') sub = tg ? '[감사] ' + tg + '에 감사드립니다' : '[감사] 감사 인사드립니다';
    else if (sit === 'notice') sub = tg ? '[안내] ' + tg.replace(/\s*안내$/, '') + ' 안내' : '[안내] 안내드립니다';
    else if (sit === 'decline') sub = tg ? '[회신] ' + tg + ' 관련 회신드립니다' : '[회신] 제안에 대한 회신드립니다';
    else sub = tg ? '[일정 확인] ' + tg : '[일정 확인] 일정 확인 부탁드립니다';
    if (hasDue && /^(req|remind|notice|sched)$/.test(sit)) sub += ' (~' + dueShort(d.due) + ')';
    return { subject: sub, body: P.join('\n\n') };
  }

  // ── 화면 ──
  var IDP = 'ec' + NDT.uid().slice(0, 6);
  root.innerHTML =
    '<p class="ec-ex" hidden>(예시) 들어 있는 내용은 예시예요 — 받는 사람·내용·서명을 내 것으로 바꿔 쓰세요.</p>' +
    '<div class="ec-f"><p class="ndt-k">상황</p><div class="ec-sits" role="radiogroup" aria-label="상황">' +
      SITS.map(function(s){ return '<button type="button" class="ec-sit" role="radio" data-k="' + s.k + '">' + s.t + '</button>'; }).join('') + '</div></div>' +
    '<div class="ec-f"><p class="ndt-k">받는 사람</p><div class="ec-two">' +
      '<input class="ndt-in ec-tn" maxlength="' + MAXN + '" autocomplete="off" placeholder="이름 (예: 김민수)" aria-label="받는 사람 이름">' +
      '<input class="ndt-in ec-tt" maxlength="' + MAXN + '" autocomplete="off" placeholder="직함 (예: 과장)" aria-label="받는 사람 직함"></div></div>' +
    '<label class="ec-f"><span class="ndt-k">용건 (짧게 · 제목에 들어가요)</span><input class="ndt-in ec-tp" maxlength="' + MAXT + '" autocomplete="off"></label>' +
    '<div class="ec-f"><p class="ndt-k">핵심 내용 (1~3줄)</p><ol class="ec-lines">' +
      [0, 1, 2].map(function(i){ return '<li><span class="ec-n" aria-hidden="true">' + (i + 1) + '</span><input class="ndt-in ec-l" data-i="' + i + '" maxlength="' + MAXL + '" autocomplete="off" aria-label="핵심 내용 ' + (i + 1) + '번째 줄"></li>'; }).join('') +
    '</ol></div>' +
    '<div class="ec-f ec-duef"><label class="ec-duel"><span class="ndt-k">기한 (선택)</span><input type="date" class="ndt-in ec-due" aria-label="기한 날짜"></label>' +
      '<button type="button" class="ndt-btn sm ghost ec-dueclr">기한 빼기</button><p class="ec-duei ndt-muted" aria-live="polite"></p></div>' +
    '<div class="ec-f"><p class="ndt-k">정중함</p><div class="ec-lvs" role="radiogroup" aria-label="정중함">' +
      LEVELS.map(function(l, i){ return '<button type="button" class="ec-lv" role="radio" data-lv="' + i + '">' + l.t + '</button>'; }).join('') + '</div>' +
      '<p class="ec-lvd ndt-muted"></p></div>' +
    '<details class="ec-sign"><summary>내 서명 <small class="ec-sgs"></small></summary>' +
      '<div class="ec-sgf"><input class="ndt-in ec-sn" maxlength="' + MAXN + '" autocomplete="off" placeholder="이름 (예: BUYLIFE)" aria-label="내 이름">' +
      '<input class="ndt-in ec-so" maxlength="' + MAXS + '" autocomplete="off" placeholder="소속 (예: 한빛상사 총무팀)" aria-label="내 소속">' +
      '<input class="ndt-in ec-sc" maxlength="' + MAXS + '" autocomplete="off" placeholder="연락처 (예: 02-123-4567)" aria-label="내 연락처"></div>' +
      '<p class="ndt-muted">서명은 이 브라우저에만 저장돼요 · 다음에 열어도 그대로 들어 있어요.</p></details>' +
    '<section class="ec-out" aria-label="완성된 메일">' +
      '<div class="ec-oh"><span class="ndt-k">제목</span><button type="button" class="ndt-btn sm ec-cs" aria-describedby="' + IDP + 's">제목 복사</button></div>' +
      '<p class="ec-sub" id="' + IDP + 's"></p>' +
      '<div class="ec-oh"><span class="ndt-k">본문</span><button type="button" class="ndt-btn sm ec-cb">본문 복사</button></div>' +
      '<pre class="ec-body"></pre>' +
      '<p class="ec-hint ndt-muted"></p>' +
      '<button type="button" class="ndt-btn acc ec-ca">제목 + 본문 전체 복사</button>' +
      '<div class="ec-fbw"></div>' +
    '</section>' +
    '<p class="ec-st" aria-live="polite"></p>' +
    '<div class="ndt-row ec-foot"><button type="button" class="ndt-btn sm ghost ec-new">새로 쓰기</button><button type="button" class="ndt-btn sm ghost ec-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ec-note">적은 내용과 서명은 이 브라우저에만 저장돼요 · 인공지능 없이 정해진 규칙으로 문장을 이어 붙여요. 보내기 전에 한 번 읽고 고쳐 쓰세요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.ec-ex'), tn: $('.ec-tn'), tt: $('.ec-tt'), tp: $('.ec-tp'), due: $('.ec-due'), dueclr: $('.ec-dueclr'), duei: $('.ec-duei'), lvd: $('.ec-lvd'),
    sign: $('.ec-sign'), sgs: $('.ec-sgs'), sn: $('.ec-sn'), so: $('.ec-so'), sc: $('.ec-sc'), sub: $('.ec-sub'), body: $('.ec-body'), hint: $('.ec-hint'), st: $('.ec-st'), fbw: $('.ec-fbw') };
  var lineEls = Array.prototype.slice.call(root.querySelectorAll('.ec-l'));

  function setVal(inp, v){ if (document.activeElement !== inp && inp.value !== v) inp.value = v; }
  function paintChoices(){
    Array.prototype.forEach.call(root.querySelectorAll('.ec-sit'), function(b){ var on = b.getAttribute('data-k') === st.d.sit; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    Array.prototype.forEach.call(root.querySelectorAll('.ec-lv'), function(b){ var on = +b.getAttribute('data-lv') === st.d.level; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    el.lvd.textContent = LEVELS[st.d.level].d;
    var ph = PH[st.d.sit];
    el.tp.placeholder = ph.tp;
    lineEls.forEach(function(inp, i){ inp.placeholder = ph.l[i] || '(선택) 더 적을 내용'; });
  }
  function paintDue(){
    var d = st.d.due;
    el.dueclr.hidden = !d;
    if (!d){ el.duei.textContent = NODUE[st.d.sit] ? '' : '기한이 없으면 「확인 부탁드립니다」로 마무리해요.'; return; }
    if (NODUE[st.d.sit]){ el.duei.textContent = (st.d.sit === 'thanks' ? '감사' : '거절') + ' 메일에는 기한을 넣지 않아요.'; return; }
    var n = NDT.diffDays(NDT.dayKey(NDT.now()), d);
    el.duei.textContent = dueKo(d) + '까지 · ' + (n > 1 ? n + '일 남음' : n === 1 ? '내일' : n === 0 ? '오늘' : (-n) + '일 지난 날짜예요 — 날짜를 확인해 주세요');
    el.duei.classList.toggle('ec-bad', n < 0);
  }
  function paintSign(){
    var g = st.sign, s = [g.name, g.org].map(T).filter(Boolean).join(' · ');
    el.sgs.textContent = s || '비어 있음';
  }
  function hints(){
    var d = st.d, h = [];
    if (!T(d.toName) && !T(d.toTitle)) h.push('받는 사람을 적으면 「담당자님」 대신 이름과 직함으로 불러요.');
    if (!T(d.topic)) h.push('용건을 짧게 적으면 제목이 또렷해져요.');
    if (!d.lines.some(function(x){ return T(x); })) h.push('핵심 내용을 한 줄 이상 적어 주세요.');
    if (!T(st.sign.name)) h.push('「내 서명」에 이름을 적으면 인사와 끝에 들어가요.');
    el.hint.textContent = h.join(' ');
    el.hint.hidden = !h.length;
  }
  function paintOut(){
    var m = compose();
    el.sub.textContent = m.subject; el.body.textContent = m.body;
    hints();
  }
  function renderAll(){
    setVal(el.tn, st.d.toName); setVal(el.tt, st.d.toTitle); setVal(el.tp, st.d.topic);
    lineEls.forEach(function(inp, i){ setVal(inp, st.d.lines[i]); });
    setVal(el.due, st.d.due);
    setVal(el.sn, st.sign.name); setVal(el.so, st.sign.org); setVal(el.sc, st.sign.contact);
    el.ex.hidden = !st.ex;
    paintChoices(); paintDue(); paintSign(); paintOut();
  }
  var lastSay = null;
  function say(msg, withUndo){
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastSay) return; lastSay = key;
    el.st.innerHTML = NDT.esc(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm ec-undo">되돌리기</button>' : '');
  }
  function save(){
    var ok = store.set({ v: 1, d: st.d, sign: st.sign, ex: st.ex || undefined });
    if (!ok) say('이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참) — 창을 닫기 전에 「전체 복사」로 옮겨 두세요.');
    return ok;
  }
  function changed(keepEx){
    if (!keepEx && st.ex){ st.ex = false; el.ex.hidden = true; }
    undo = null; save(); paintOut();
  }

  // ── 입력 ──
  var MAP = [[el.tn, 'd', 'toName', MAXN], [el.tt, 'd', 'toTitle', MAXN], [el.tp, 'd', 'topic', MAXT], [el.sn, 'sign', 'name', MAXN], [el.so, 'sign', 'org', MAXS], [el.sc, 'sign', 'contact', MAXS]];
  root.addEventListener('input', function(e){
    var t = e.target;
    for (var i = 0; i < MAP.length; i++) if (MAP[i][0] === t){ st[MAP[i][1]][MAP[i][2]] = cl(t.value, MAP[i][3]); if (MAP[i][1] === 'sign') paintSign(); changed(); say(''); return; }
    if (t.classList.contains('ec-l')){ st.d.lines[+t.getAttribute('data-i')] = cl(t.value, MAXL); changed(); say(''); return; }
    if (t === el.due){ st.d.due = /^\d{4}-\d{2}-\d{2}$/.test(t.value) ? t.value : ''; paintDue(); changed(); say(''); }
  });
  root.addEventListener('change', function(e){ if (e.target === el.due){ st.d.due = /^\d{4}-\d{2}-\d{2}$/.test(el.due.value) ? el.due.value : ''; paintDue(); changed(); } });
  // 핵심 내용 칸: Enter = 다음 줄로 · 여러 줄 붙여넣기 = 줄마다 나눠 넣기(3줄까지, 넘치면 알려 줌)
  root.addEventListener('keydown', function(e){
    var t = e.target;
    if (e.isComposing || e.keyCode === 229) return;
    if (t.classList && t.classList.contains('ec-l') && e.key === 'Enter'){ e.preventDefault(); var nx = lineEls[+t.getAttribute('data-i') + 1]; if (nx) nx.focus(); return; }
    // 고르기 단추 묶음: ← → 로 옮겨 가며 고르기
    if (t.classList && (t.classList.contains('ec-sit') || t.classList.contains('ec-lv')) && /^Arrow(Left|Right|Up|Down)$/.test(e.key)){
      e.preventDefault();
      var grp = Array.prototype.slice.call(t.parentNode.children), i = grp.indexOf(t), n = grp.length;
      var to = grp[(i + (/Right|Down/.test(e.key) ? 1 : -1) + n) % n]; to.focus(); to.click();
    }
  });
  root.addEventListener('paste', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('ec-l')) return;
    var txt = e.clipboardData ? e.clipboardData.getData('text') : '';
    if (!/[\r\n]/.test(txt)) return;
    e.preventDefault();
    // 엑셀에서 두 칸 이상 복사하면 칸 사이가 탭 → 띄어쓰기로
    var parts = txt.replace(/\r\n?/g, '\n').split('\n').map(function(x){ return x.replace(/\t+/g, ' ').replace(/^\s*(?:[-•·*]\s+|\d{1,2}[.)]\s+)/, '').replace(/\s{2,}/g, ' ').trim(); }).filter(Boolean);
    if (!parts.length) return;
    var i0 = +t.getAttribute('data-i'), room = 3 - i0, put = parts.slice(0, room);
    var head = t.value.slice(0, t.selectionStart), tail = t.value.slice(t.selectionEnd);   // 커서 앞·뒤 글은 남김
    put.forEach(function(x, k){ st.d.lines[i0 + k] = ((k === 0 ? head : '') + x + (k === put.length - 1 ? tail : '')).slice(0, MAXL); });
    renderAllForce(); changed();
    var last = lineEls[i0 + put.length - 1]; if (last) last.focus();
    say(parts.length > room ? '핵심 내용은 3줄까지라 ' + (parts.length - room) + '줄은 넣지 못했어요 — 꼭 필요한 줄만 골라 주세요.' : '붙여 넣은 ' + put.length + '줄을 나눠 넣었어요.');
  });
  function renderAllForce(){ lineEls.forEach(function(inp, i){ inp.value = st.d.lines[i]; }); }

  // ── 단추 ──
  function fullText(){ var m = compose(); return '제목: ' + m.subject + '\n\n' + m.body; }
  function exWarn(){ if (st.ex) say('예시 내용이 그대로 복사됐어요 — 받는 사람·서명을 내 것으로 바꿨는지 확인하세요.'); }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('ec-sit')){ if (st.d.sit === b.getAttribute('data-k')) return; st.d.sit = sitOk(b.getAttribute('data-k')); paintChoices(); paintDue(); changed(true); NDT.say(b.textContent + ' 메일로 바꿨어요'); }
    else if (b.classList.contains('ec-lv')){ var lv = +b.getAttribute('data-lv'); if (st.d.level === lv) return; st.d.level = lv; paintChoices(); changed(true); NDT.say(LEVELS[lv].t + ' 말투로 바꿨어요'); }
    else if (b.classList.contains('ec-dueclr')){ st.d.due = ''; el.due.value = ''; paintDue(); changed(); el.due.focus(); }
    else if (b.classList.contains('ec-cs')){ NDT.copy(compose().subject, { btn: b, fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('ec-cb')){ NDT.copy(compose().body, { btn: b, fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('ec-ca')){ NDT.copy(fullText(), { btn: b, okText: '복사됨 · 메일 창에 붙여 넣으세요', fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('ec-new')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var snap = JSON.stringify(st), keep = st.ex ? { name: '', org: '', contact: '' } : st.sign;
        st = { d: blankDraft(), sign: keep, ex: false }; st.d.sit = JSON.parse(snap).d.sit; st.d.level = JSON.parse(snap).d.level;
        renderAll(); save(); undo = snap; el.tn.focus();
        say('비웠어요 — 상황·정중함' + (keep.name ? '·서명' : '') + '은 그대로 두었어요.', true);
      });
    }
    else if (b.classList.contains('ec-undo')){ if (!undo) return; st = fromSaved(JSON.parse(undo)) || st; undo = null; renderAll(); save(); say('되돌렸어요.'); }
    else if (b.classList.contains('ec-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); undo = null; renderAll(); say('예시로 되돌렸어요.'); });
    }
  });
  // 서명이 비어 있으면 서명 칸을 펼쳐 둠
  el.sign.open = !T(st.sign.name);
  // 다른 창(탭)에서 고치면 이 창도 그 내용으로
  store.onChange(function(v){
    st = fromSaved(v) || sample(); undo = null;
    Array.prototype.forEach.call(root.querySelectorAll('input'), function(i){ i.value = ''; });
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    renderAll(); say(v ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
  });
  // 자정이 지나면 「○일 남음」 다시 계산
  NDT.onNewDay(function(){ paintDue(); });

  renderAll();
  if (st.ex) say('');
});
