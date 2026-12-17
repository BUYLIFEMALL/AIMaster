// W-056 고장 신고에 필요한 자료 요청 — 신고 문장에서 기기·증상은 점검표로, 비어 있는 “발생 순서”만 질문 카드 1장으로
// 설계
// (가) 작업물: 신고 말풍선(원문 · 강조) · 점검표 칸 조각 f-dev/f-sym/f-seq(점검표 → 빈칸이면 질문 초안 통) · 차단 문구 카드 pw(차단함) · 상담원 관문
// (나) ① AI가 원문 “가습기 H-200”·“갑자기 멈춰요”를 강조, f-dev·f-sym 이 점검표 칸에 꽂힘(선으로 연결)
//      ② f-seq 칸만 “① ② ③ 빈 단계”로 남음(빨간 칩)
//      ③ f-seq 가 점검표에서 질문 초안 통으로 옮겨 가 “어떤 순서로 조작하셨나요?” 카드가 됨
// (다) conds: seq(신고에 발생 순서가 적혀 있음) — 켜면 원문 문장이 바뀌고 세 칸이 다 차서 질문 0개
// (라) 기본 start→approve: 기재 2·미기재 1·질문 1·전송 0 / missing: 기기 이름 빠짐 → 질문 2 / edge: 비밀번호 질문 후보 → 차단 1·질문 1 / 실패: 기기만 확인 뒤 중단 → retry 미확인 2칸만 재검사
import * as K from '../kit.js';

const ITEMS = [
  { k: 'dev', label: '기기', val: '가습기 H-200', q: '어떤 기기(모델 이름)인가요?' },
  { k: 'sym', label: '증상', val: '갑자기 멈춰요', q: '어떤 증상이 나타나나요?' },
  { k: 'seq', label: '발생 순서', val: '전원 → 강 모드 → 멈춤', q: '어떤 순서로 조작하셨나요?' },
];
const textOf = (s, c) => `어제부터 ${s.noDev ? '집에 있는 기계가' : '가습기 H-200이'} ${c.seq ? '전원을 켜고 강 모드로 바꾸면 ' : '쓰다가 '}갑자기 멈춰요.`;
const found = (s, c, k) => k === 'dev' ? !s.noDev : k === 'seq' ? !!c.seq : true;
const HIT = { dev: '가습기 H-200', sym: '갑자기 멈춰요', seq: '전원을 켜고 강 모드로 바꾸면' };
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · clean · adopted · rejected · halt
const calc = (s, c) => { const ch = ITEMS.filter((x) => s.checked.includes(x.k)); const f = ch.filter((x) => found(s, c, x.k)), u = ch.filter((x) => !found(s, c, x.k));
  return { f, u, qs: s.stage >= 3 && s.st !== 'halt' ? u : [] }; };

export const def = {
  id: 'W-056',
  ask: '이미 적어 준 것까지 다시 물으면, 고객은 어떤 기분일까요?',
  hint: '“고장 신고 받기”를 누르면 고객 C-12의 신고 문장이 들어옵니다.',
  cond0: { seq: false },
  conds: [{ key: 'seq', type: 'toggle', label: '신고에 발생 순서가 적혀 있음' }],
  metrics: [['filled', '기재', '개'], ['unfilled', '미기재', '개'], ['questions', '질문 초안', '개'], ['blocked', '차단한 문구', '개'], ['sent', '실제 전송', '건']],
  actions: [
    { key: 'start', role: 'event', label: '고장 신고 받기' },
    { key: 'approve', role: 'human', label: '필요한 것만 묻는지·민감 정보 없는지 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '질문 초안 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '질문을 고쳐 다시 확인 올리기' },
    { key: 'fill', role: 'fix', label: '고객 답에서 기기 이름 넣기' },
    { key: 'retry', role: 'fix', label: '미확인 칸만 다시 검사' },
    { key: 'again', role: 'test', label: '같은 신고 다시 받기' },
    { key: 'missing', role: 'test', label: '신고에서 기기 이름 빼기' },
    { key: 'fail', role: 'test', label: '추출 도중 멈추게 하기' },
    { key: 'edge', role: 'test', label: '질문 후보에 비밀번호 요청 넣기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', checked: [], noDev: false, failNext: false, pw: false, rechecked: 0, dup: 0, log: [], clock: 13 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.noDev && s.stage >= 3 && p !== 'halt', retry: p === 'halt',
      again: s.started, missing: (p === 'review' || p === 'clean') && !s.noDev, fail: p === 'ready' && !s.failNext, edge: p === 'review' && !s.pw })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { n.stage = 3; const k = calc(n, c); n.st = k.u.length ? 'review' : 'clean';
      K.log(n, '프로그램', k.u.length ? `빈칸 ${k.u.map((x) => x.label).join('·')}만 질문 초안 ${k.u.length}개로` : '빈칸 0 → 추가 질문 없음', k.u.length ? '대기' : '완료', 'F-7'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; K.log(n, '프로그램', '고장 신고 F-7 접수 · 원문 보관', '접수', 'F-7');
        n.checked = n.failNext ? ['dev'] : ITEMS.map((x) => x.k);
        K.log(n, 'AI', `재현 정보 추출: ${ITEMS.filter((x) => n.checked.includes(x.k) && found(n, c, x.k)).map((x) => x.label).join('·') || '없음'}`, '제안', 'F-7');
        if (n.failNext) { n.failNext = false; n.st = 'halt'; K.log(n, 'AI', '기기 확인 뒤 추출 중단 — 증상·순서 미확인', '중단', 'F-7'); } });
      if (a.st === 'halt') return [K.frame(a, '① 기기 이름만 꽂히고 추출이 멈췄어요', '확인된 기기 칸은 지키고, 증상·순서는 “미확인”으로 둡니다.', [['mk-dev', 'f-dev', '', 'ai']]), K.frame(K.step(a, (n) => { n.stage = 2; }), '② 미확인 칸은 빈칸과 달라요', '미확인을 “없음”으로 보고 질문을 만들지 않습니다.'), K.frame(K.step(a, (n) => { n.stage = 3; K.log(n, '프로그램', '질문 초안 만들기 보류 — 재검사 대기', '보류', 'F-7'); }), '③ 질문 초안은 보류해요', '미확인 칸만 다시 검사하면 됩니다.')];
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', `필수 3칸 대조 → 빈칸 ${calc(n, c).u.length}개`, '대조', 'F-7'); }), z = K.step(b, settle), u = calc(b, c).u;
      return [
        K.frame(a, '① 신고 문장에서 기기 이름과 증상이 점검표에 꽂혀요', 'AI가 찾은 낱말은 원문에서 강조됩니다. 사람이 대조할 수 있습니다.', ITEMS.filter((x) => found(a, c, x.k)).map((x) => ['mk-' + x.k, 'f-' + x.k, '', 'ai'])),
        K.frame(b, u.length ? `② ${u.map((x) => x.label).join('·')} 칸만 빈 단계로 남아요` : '② 세 칸이 모두 찼어요', u.length ? 'AI가 찾지 못한 칸은 짐작으로 채우지 않습니다.' : '더 물을 것이 없습니다.'),
        K.frame(z, u.length ? `③ 빈칸이 “${u[0].q}” 질문 카드로 바뀌어요` : '③ 질문 카드 0장', u.length ? '이미 적힌 기기·증상은 묻지 않습니다. 보내기 전에 상담원이 확인합니다.' : '추가 질문 없이 접수만 남습니다.', u.length ? [['f-' + u[0].k, 'gate', '확인 대기', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'adopted'; K.log(n, '사람', `질문 ${calc(n, c).qs.length}개 범위·민감 정보 확인`, '검토 확인', 'F-7'); }), '상담원이 질문 범위를 확인했어요', '필요한 재현 정보만 묻습니다. 실제 전송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '질문 초안 채택 취소 — 초안 보관', '반려', 'F-7'); }), '질문 초안 채택 취소', '보낸 질문 0건. 초안은 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.st = 'review'; K.log(n, '프로그램', '고친 질문으로 다시 확인 요청', '대기', 'F-7'); }), '고친 질문이 확인을 기다려요', '이전 확인은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 신고 F-7 재전달 → 기존 접수에 묶음', '제외', 'F-7'); }), '같은 신고가 또 들어왔어요', `질문 초안은 ${calc(s, c).qs.length}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDev = true; K.log(n, 'AI', '기기 이름 못 찾음 → 빈칸', '제안', 'F-7'); settle(n); }), '신고에 기기 이름이 없어요', '“기계”를 짐작해 채우지 않습니다. 기기 질문이 하나 더 생깁니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noDev = false; K.log(n, '사람', '고객 답에서 기기 “가습기 H-200” 입력', '보완', 'F-7'); settle(n); }), '기기 이름을 받아 질문이 줄었어요', '받은 칸의 질문은 지웁니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 추출이 도중에 멈춥니다', '신고를 받으면 기기 칸만 확인되고 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { const todo = ITEMS.filter((x) => !n.checked.includes(x.k)); n.rechecked += todo.length; n.checked = ITEMS.map((x) => x.k);
      K.log(n, 'AI', `미확인 ${todo.map((x) => x.label).join('·')}만 다시 검사 · 기기 칸은 그대로`, '제안', 'F-7'); settle(n); }), '미확인 칸만 다시 검사했어요', '이미 확인한 기기 칸은 건드리지 않았습니다.', [['f-sym', 'checklist', '재검사', 'ai']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.pw = true; K.log(n, '프로그램', '질문 후보 “기기 비밀번호를 알려 주세요” → 민감 정보라 차단', '차단', 'F-7'); }), '비밀번호 요청은 막았어요', '질문은 순서 질문만 남습니다.', [['pw', 'blocked', '차단', 'bad']])];
    return [];
  },
  facts(s, c) {
    const k = calc(s, c), p = phase(s);
    return { filled: k.f.length, unfilled: k.u.length, questions: k.qs.length, blocked: s.pw ? 1 : 0, sent: 0, reports: s.started ? 1 : 0, adopted: p === 'adopted' ? 1 : 0, rechecked: s.rechecked, phase: p };
  },
  observe(s, c) { const f = def.facts(s, c); return f.phase === 'ready' ? '신고가 오기 전입니다.' : f.phase === 'halt' ? '추출이 멈춤. 기기만 확인, 나머지는 미확인.' : `기재 ${f.filled}, 미기재 ${f.unfilled}, 질문 초안 ${f.questions}개, 전송 0건.`; },
  render(s, c) {
    const p = phase(s), k = calc(s, c), qk = k.qs.map((x) => x.k);
    const bub = s.started ? K.bubble({ fid: 'rep', name: '고객 C-12 · 신고 F-7', html: K.mark(textOf(s, c), s.stage >= 1 ? ITEMS.filter((x) => s.checked.includes(x.k) && found(s, c, x.k)).map((x) => ({ text: HIT[x.k], fid: 'mk-' + x.k })) : []) }) : '';
    const piece = (x) => { const ck = s.checked.includes(x.k), ok = ck && found(s, c, x.k);
      return K.tag({ fid: 'f-' + x.k, text: x.label, sub: !ck ? '미확인' : ok ? x.val : s.stage >= 2 ? '빈 단계 ① ② ③' : '찾는 중', tone: !ck ? 'wait' : ok ? 'ok' : s.stage >= 2 ? 'stop' : 'wait' }); };
    const sheet = s.stage >= 1 ? K.aiBox('재현 정보 점검표', K.tray('필수 세 칸', ITEMS.map((x) => (qk.includes(x.k) ? K.tag({ text: x.label, sub: '빈칸 → 질문 카드로', tone: 'stop' }) : piece(x))).join(''), { id: 'checklist', row: true })) : K.tray('재현 정보 점검표', '', { empty: '신고 전' });
    const cards = k.qs.map((x) => K.doc({ fid: 'f-' + x.k, title: '질문 카드', tag: p === 'adopted' ? '검토 확인' : '초안', tone: p === 'adopted' ? 'ok' : 'wait', lines: [['묻는 칸', x.label], ['문장', x.q]] })).join('');
    const qT = K.tray('질문 초안', cards, { count: k.qs.length, unit: '개', empty: p === 'clean' ? '물을 것 없음' : p === 'halt' ? '재검사 전 — 보류' : '아직 없음' });
    const blocked = K.tray('차단함', s.pw ? K.tag({ fid: 'pw', text: '비밀번호 요청', sub: '민감 정보 — 차단', tone: 'bad' }) : '', { id: 'blocked', row: true, tone: s.pw ? 'bad' : 'dim', empty: '없음' });
    const g = K.gate({ who: '상담원', state: p === 'review' ? 'wait' : p === 'adopted' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '필요한 것만 묻는지·민감 정보 없는지' : p === 'adopted' ? '검토 확인 · 실제 전송 0건' : undefined });
    return K.cols(K.rowsOf(K.tray('신고 접수함', bub, { count: s.started ? 1 : 0, empty: '아직 신고 없음' }), s.dup ? K.note(`같은 신고 ${s.dup}번 더 → 접수 1건`) : ''), sheet, K.rowsOf(qT, g, blocked, s.failNext ? K.note('시험 중: 추출 도중 멈춤', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '신고 글 읽고 빠진 정보 찾기' }, { n: 3, what: '기기·증상·순서를 하나씩 되묻기' }, { n: 1, what: '답을 기다렸다 다시 정리' }], after: [{ n: 1, what: '질문 범위·민감 정보 확인' }], note: '교육용 가정: 추출은 AI 제안, 빈칸 대조와 차단은 프로그램이 합니다. 사람은 질문을 한 번 확인합니다.' }; },
};
