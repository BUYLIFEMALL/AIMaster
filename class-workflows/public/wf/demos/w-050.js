// W-050 미수주 사유와 개선 과제 정리 — 종료 상담 5건 → 고객이 직접 밝힌 문장만 밑줄 → AI가 시간대 3 · 미확인 2로 분류 → “시간대 선택지 확대” 초안에 원문 번호 3개
// 설계
// (가) 작업물: 상담 카드 L1~L5(fid l-Ln · 상담 더미 → 시간대/가격/미확인 칸으로 이동, 고객 문장 밑줄) · 직원 메모 줄
//      · AI 분류 칸 세 개 · 개선 과제 초안(원문 번호 표찰 ref-Ln) · 출처 빠진 카드 L6(보완 대기)
// (나) 장면 ① 다섯 장 카드에서 고객이 직접 한 말만 밑줄(L1~L3 시간 이야기, L4·L5 밑줄 없음)
//      장면 ② AI가 밑줄 근거가 있는 L1~L3 를 “시간대” 칸으로, L4·L5 를 “미확인” 칸으로 옮김(가격 칸은 0)
//      장면 ③ 개선 과제 초안 “시간대 선택지 확대”에 원문 번호 표찰 L1·L2·L3 이 붙음(time → draft 선) → 사람이 검토해 채택
// (다) conds.budget 켜기 → L4 에 고객 답변 “예산을 넘어서요” 추가 → 가격 1, 미확인 1
// (라) 기본 → 일정 3, 미확인 2, 가격 0, 원문 3, 채택 1 · 조건 → 가격 1·미확인 1 · 중복 → 그대로 · 누락(L6 원문 번호 없음) → 출처 없음 1
//      반려 → 채택 0 · 실패 fail→start(L2 다음에 중단) → 일정 2, 미처리 3 → retry(미처리만 재분류) → 일정 3, 분류 호출 5 · 예외 직원 메모 “가격 때문인 듯” → 미확인 2 그대로
import * as K from '../kit.js';

const SAID = { L1: '평일 오전밖에 시간이 안 돼서요.', L2: '원하는 날짜에 일정이 안 맞았어요.', L3: '저녁 시간대가 없어서 어려워요.', L6: '일정이 안 맞아서요.' };
const card = (id) => ({ id, said: SAID[id] || '', memo: '', src: true, cls: '' });
const said = (q, c) => q.id === 'L4' && c.budget ? '이번엔 예산을 넘어서요.' : q.said;
function classify(q, c) { const t = said(q, c); if (!q.src) return 'nosrc'; if (/시간|일정|날짜|오전|저녁/.test(t)) return 'time'; if (/예산|가격|비싸/.test(t)) return 'price'; return 'unknown'; }
const of = (s, cls) => s.cards.filter((q) => q.cls === cls);
const phase = (s) => !s.started ? 'ready' : s.rej ? 'rejected' : of(s, 'pend').length ? 'failed' : s.adopted ? 'done' : s.drafted ? 'review' : 'sorting';
const BOX = { time: ['시간대(일정)', 'wait'], price: ['가격', 'info'], unknown: ['미확인', 'dim'] };

export const def = {
  id: 'W-050',
  ask: '계약이 안 된 이유, 고객이 말하지 않았는데 “가격 때문”이라고 적어도 될까요?',
  hint: '“이번 달 영업 마감하기”를 누르면 종료 상담 카드 다섯 장이 펼쳐집니다.',
  cond0: { budget: false },
  conds: [{ key: 'budget', type: 'toggle', label: 'L4에 고객의 “예산 초과” 답변 추가' }],
  metrics: [['time', '일정', '건'], ['price', '가격', '건'], ['unknown', '미확인', '건'], ['pending', '미처리', '건'], ['refs', '초안 원문 번호', '개']],
  actions: [
    { key: 'start', role: 'event', label: '이번 달 영업 마감하기' },
    { key: 'approve', role: 'human', label: '분류 근거·과제 실현 가능성 검토하고 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '초안을 고쳐 다시 올리기' },
    { key: 'fill', role: 'fix', label: 'L6 원문 번호 연결하기' },
    { key: 'retry', role: 'fix', label: '미처리 상담만 다시 분류해 합산' },
    { key: 'again', role: 'test', label: '같은 마감 다시 돌리기' },
    { key: 'missing', role: 'test', label: '원문 번호 없는 상담 L6 넣기' },
    { key: 'fail', role: 'test', label: '다음 분류를 도중에 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'L4·L5에 직원 메모 “가격 때문인 듯” 넣기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, lined: false, cards: ['L1', 'L2', 'L3', 'L4', 'L5'].map(card), drafted: false, adopted: false, rej: false, failNext: false, calls: 0, dup: 0, log: [], clock: 1080 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review' || p === 'done', revise: p === 'rejected', fill: of(s, 'nosrc').length > 0, retry: p === 'failed',
      again: s.started, missing: s.drafted && !s.cards.some((q) => q.id === 'L6'), fail: p === 'ready' && !s.failNext, edge: s.started && !s.cards.some((q) => q.memo) })[key];
  },
  apply(s, key, c) {
    const run = (n, q) => { n.calls++; q.cls = classify(q, c); K.log(n, 'AI', q.cls === 'unknown' ? `${q.id} 고객이 밝힌 사유 없음 → 미확인` : `${q.id} “${said(q, c)}” → ${BOX[q.cls][0]}`, '제안', q.id); };
    const draft = (n) => { n.drafted = true; K.log(n, 'AI', `개선 과제 초안 “시간대 선택지 확대” · 근거 ${of(n, 'time').map((q) => q.id).join('·')}`, '제안'); K.log(n, '프로그램', `집계: 일정 ${of(n, 'time').length} · 가격 ${of(n, 'price').length} · 미확인 ${of(n, 'unknown').length}`, '집계'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.lined = true; K.log(n, '프로그램', '영업 마감 · 종료 상담 5건 · 고객 발화만 표시', '접수'); });
      const b = K.step(a, (n) => { const stop = n.failNext; n.failNext = false; n.cards.forEach((q, i) => { if (stop && i >= 2) { q.cls = 'pend'; return; } run(n, q); }); if (stop) K.log(n, 'AI', 'L2 다음에 분류 중단 — 확인된 분류와 출처 보존', '실패'); });
      const z = K.step(b, (n) => { if (!of(n, 'pend').length) draft(n); else K.log(n, '프로그램', `미처리 ${of(n, 'pend').length}건 남음 → 초안 보류`, '보류'); });
      return [
        K.frame(a, '① 고객이 직접 밝힌 문장에만 밑줄이 그어졌어요', `밑줄 ${a.cards.filter((q) => said(q, c)).length}장, 나머지는 고객이 이유를 말하지 않았습니다.`),
        K.frame(b, b.cards.some((q) => q.cls === 'pend') ? '② 분류가 두 장 만에 끊겼어요' : `② 근거 있는 ${of(b, 'time').length + of(b, 'price').length}장은 사유 칸으로, ${of(b, 'unknown').length}장은 미확인으로`, '근거 문장이 없으면 짐작해 넣지 않고 미확인에 둡니다.', of(b, 'time').length ? [['l-L1', 'time', '고객 발화 근거', 'ai']] : []),
        K.frame(z, z.drafted ? `③ “시간대 선택지 확대” 초안에 원문 번호 ${of(z, 'time').length}개가 붙었어요` : '③ 미처리가 남아 초안을 미뤘어요', z.drafted ? '과제마다 어느 상담에서 나왔는지 따라갈 수 있습니다.' : '분류된 카드와 출처는 그대로 둡니다.', z.drafted ? [['time', 'draft', '근거 번호', 'ai']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopted = true; K.log(n, '사람', '분류 근거·과제 실현 가능성 검토 → 초안 채택', '채택'); }), '개선 과제 초안을 채택했어요', '미확인 칸은 그대로 미확인입니다. 가격으로 바꾸지 않았습니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopted = false; n.rej = true; K.log(n, '사람', '초안 채택 취소', '반려'); }), '채택 취소 — 분류와 초안은 보존', '다시 검토할 수 있게 남깁니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rej = false; K.log(n, 'AI', '초안 문장 다시 다듬기 — 근거 번호 그대로', '제안'); }), '고친 초안으로 다시 검토 대기', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 달 마감 재실행 → 상담 번호 같음 → 집계 그대로', '제외'); }), '같은 마감이 또 돌았어요', `일정 ${of(s, 'time').length}건, 미확인 ${of(s, 'unknown').length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { const q = card('L6'); q.src = false; q.cls = 'nosrc'; n.cards.push(q); K.log(n, '프로그램', 'L6 원문 번호 없음 → 집계 제외 · 보완 대기', '보류', 'L6'); }), '출처 없는 상담 L6', '어느 상담 기록인지 모르면 세지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { const q = n.cards.find((x) => x.cls === 'nosrc'); q.src = true; K.log(n, '사람', `${q.id} 원문 번호 연결`, '보완', q.id); run(n, q); n.adopted = false; draft(n); }), 'L6를 이어 붙여 다시 합산했어요', '근거가 늘었으니 초안은 다시 검토받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 분류가 도중에 끊겨요', '두 장까지만 분류됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.cards.forEach((q) => { if (q.cls === 'pend') run(n, q); }); draft(n); }), '미처리 상담만 다시 분류했어요', `이미 분류한 카드는 다시 보내지 않았습니다. 분류 요청 모두 ${s.calls + of(s, 'pend').length}번.`)];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.cards.forEach((q) => { if (q.id === 'L4' || q.id === 'L5') q.memo = '가격 때문인 듯'; }); K.log(n, '프로그램', 'L4·L5 직원 메모 추가 — 고객 발화 아님 → 분류 그대로', '제외'); }), '직원 메모가 붙어도 미확인이에요', '직원의 짐작은 근거가 아닙니다. 고객이 말한 사유만 셉니다.')];
    return [];
  },
  facts(s) {
    return { time: of(s, 'time').length, price: of(s, 'price').length, unknown: of(s, 'unknown').length, pending: of(s, 'pend').length, noSource: of(s, 'nosrc').length,
      refs: s.drafted ? of(s, 'time').length : 0, calls: s.calls, adopted: s.adopted ? 1 : 0, dup: s.dup, phase: phase(s) };
  },
  observe(s) {
    const p = phase(s), f = def.facts(s);
    if (p === 'ready') return '영업 마감 전입니다.';
    if (p === 'sorting' && !f.time && !f.unknown) return '고객이 직접 밝힌 문장을 표시하는 중입니다.';
    if (p === 'failed') return `분류 중단. 일정 ${f.time}건은 보존, 미처리 ${f.pending}건.`;
    if (p === 'rejected') return '채택 취소. 분류와 초안은 남아 있습니다.';
    return `일정 ${f.time}건, 가격 ${f.price}건, 미확인 ${f.unknown}건${f.noSource ? `, 출처 없음 ${f.noSource}건` : ''}${f.adopted ? ' · 초안 채택' : ''}.`;
  },
  render(s, c) {
    const p = phase(s);
    const bub = (q) => K.bubble({ fid: 'l-' + q.id, who: 'cust', tone: q.cls === 'nosrc' ? 'stop' : '', name: `${q.id} · ${q.src ? '종료 상담' : '원문 번호 없음'}${q.memo ? ` · 직원 메모: ${q.memo}` : ''}`, html: said(q, c) ? (s.lined ? `<u>${K.esc(said(q, c))}</u>` : K.esc(said(q, c))) : '<i>고객이 이유를 말하지 않음</i>' });
    const pile = s.cards.filter((q) => ['', 'pend', 'nosrc'].includes(q.cls));
    const left = K.tray(p === 'failed' ? '미처리 상담' : '종료 상담 카드', pile.map(bub).join(''), { count: pile.length, unit: '장', tone: p === 'failed' ? 'bad' : '', empty: s.started ? '모두 분류됨' : '마감 전' });
    const sorted = s.cards.some((q) => BOX[q.cls]);
    const boxes = ['time', 'price', 'unknown'].map((k) => K.tray(BOX[k][0], of(s, k).map(bub).join(''), { id: k, count: of(s, k).length, tone: BOX[k][1], empty: '0건' })).join('');
    const mid = sorted ? K.aiBox('미수주 사유 분류', boxes + K.note('고객이 직접 밝힌 문장만 근거로 씁니다. 직원 메모는 세지 않습니다.')) : K.tray('사유 칸', '', { empty: '분류 전' });
    const d = s.drafted ? K.doc({ fid: 'draft', small: true, tone: s.adopted ? 'ok' : 'ai', title: '개선 과제 초안', tag: s.adopted ? '채택' : p === 'rejected' ? '채택 취소' : 'AI 초안', lines: [['과제', '상담 시간대 선택지 확대'], ['근거', `일정 ${of(s, 'time').length}건`], ['제외', `미확인 ${of(s, 'unknown').length}건은 추정하지 않음`]] }) : '';
    const refs = s.drafted ? K.tray('원문 번호', of(s, 'time').map((q) => K.tag({ fid: 'ref-' + q.id, text: q.id, sub: '고객 발화', tone: 'ai' })).join(''), { count: of(s, 'time').length, unit: '개', row: true }) : K.tray('개선 과제 초안', '', { empty: p === 'failed' ? '미처리가 남아 보류' : '아직 없음' });
    const g = K.gate({ who: '영업 책임자', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: p === 'review' ? '분류 근거와 과제 실현 가능성 검토' : undefined });
    return K.cols(left, mid, K.rowsOf(d, refs, g, s.dup ? K.note(`같은 마감 ${s.dup}번 더 → 집계 그대로`) : '', s.failNext ? K.note('시험 중: 다음 분류 도중 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 5, what: '상담 기록 다시 읽기' }, { n: 5, what: '사유를 짐작해 표에 적기' }, { n: 1, what: '사유별로 세기' }, { n: 1, what: '개선 과제 쓰기' }], after: [{ n: 1, what: '분류 근거와 초안 검토' }], note: '교육용 가정: 분류 제안과 초안은 AI가, 집계는 프로그램이 합니다. 사람은 근거를 보고 한 번 채택합니다.' }; },
};
