// W-094 사업비 예산 잔액 확인 — 예산 100만 · 확정 A 40만 · 예정 B 20만 → 현재 잔액 60만 · 예상 잔액 40만 (B 확정돼도 40만 유지)
/* 설계
 (가) 작업물과 통: 지출 카드 x-A·x-B(지출 계획함 → 확정 칸 / 예정 칸) · 예산 막대(시간선 꼴, 0~100만 위에 bar-A 실선·bar-B 빗금)
     · 잔액 계산서(현재 잔액·예상 잔액 + 산식) · 결제 확정 내역 pay-B(edge) · 담당자 확인 관문
 (나) ① x-A 가 계획함 → 확정 칸, 막대에서 40만 실선이 빠짐(현재 잔액 칸 60만)
     ② x-B 가 계획함 → 예정 칸, 막대에 20만 빗금(dashed), 현재 잔액 60만과 따로 표시
     ③ 계산서에 “예상 잔액 = 60만 − 20만 = 40만” 칸이 새로 열림
 (다) conds bAmt(예정 B 금액) 30만 → 예상 잔액 30만
 (라) 기본 start → 확정 40만·예정 20만·현재 60만·예상 40만 / bAmt 30만 → 예상 30만 / again(B 다시 등록) → 예정 20만 그대로
     / missing(B 금액 빈칸) → 예상 “확인 필요” / reject → 채택 취소(숫자 보존) / fail+edge → 두 목록 겹침·예상 확인 필요 → retry → 확정 60만·예정 0·잔액 40만
     / edge(B 결제 확정) → 확정 60만·예정 0·잔액 40만 유지
     원고 밖 숫자: 결제 확정 내역 번호 P-B
*/
import * as K from '../kit.js';

const BUDGET = 1000000;
const amtOf = (s, c, id) => id === 'A' ? 400000 : s.noAmt ? null : c.bAmt;
const man = (n) => n == null ? '확인 필요' : `${K.num(n / 10000)}만 원`;
function calc(s, c) {
  const overlap = s.conf.filter((id) => s.plan.includes(id)).length > 0;
  const sum = (ids) => ids.reduce((t, id) => (t == null || amtOf(s, c, id) == null ? null : t + amtOf(s, c, id)), 0);
  const confirmed = sum(s.conf), planned = sum(s.plan);
  const current = overlap || confirmed == null ? null : BUDGET - confirmed, projected = current == null || planned == null ? null : current - planned;
  return { overlap, confirmed, planned, current, projected };
}

export const def = {
  id: 'W-094',
  ask: '결제 예정인 돈을 빼먹으면, 남은 예산은 얼마로 보일까요?',
  hint: '“이번 달 지출 계획 등록”을 누르면 확정 지출과 예정 지출이 나뉘어 들어옵니다.',
  cond0: { bAmt: 200000 },
  conds: [{ key: 'bAmt', type: 'range', label: '예정 지출 B 금액', min: 100000, max: 500000, step: 50000, unit: '원' }],
  metrics: [['confirmed', '확정 지출', '원'], ['planned', '예정 지출', '원'], ['current', '현재 잔액', '원'], ['projected', '예상 잔액', '원'], ['adopt', '잔액표', '']],
  actions: [
    { key: 'start', role: 'event', label: '이번 달 지출 계획 등록' },
    { key: 'approve', role: 'human', label: (s) => s.paid ? 'B 결제 내역과 예정 B 연결 근거 확인' : '잔액표 검토 확인(채택)', tone: 'ok' },
    { key: 'reject', role: 'human', label: '잔액표 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 계산해 검토 올리기' },
    { key: 'fill', role: 'fix', label: 'B 금액을 계획서에서 확인해 입력' },
    { key: 'retry', role: 'fix', label: '지출 번호별 최신 상태 읽고 다시 계산' },
    { key: 'again', role: 'test', label: '예정 지출 B 다시 등록하기' },
    { key: 'missing', role: 'test', label: 'B 금액 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 상태 전환 도중 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'B 결제 확정 내역 도착' },
  ],
  script: ['start'],
  init() { return { started: false, inbox: ['A', 'B'], conf: [], plan: [], shown: false, adopt: 'none', noAmt: false, paid: false, cutNext: false, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const k = calc(s, c);
    return ({ start: !s.started, approve: s.shown && s.adopt === 'review' && !k.overlap && k.projected != null, reject: s.shown && s.adopt === 'review', revise: s.adopt === 'rejected', fill: s.shown && s.noAmt, retry: s.shown && k.overlap,
      again: s.shown && s.plan.includes('B'), missing: s.shown && !s.noAmt && !k.overlap && s.plan.includes('B'), fail: s.shown && s.plan.includes('B') && !s.cutNext && !k.overlap, edge: s.shown && s.plan.includes('B') && !s.conf.includes('B') && !s.noAmt })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.inbox = ['B']; n.conf = ['A']; K.log(n, '프로그램', `지출 A ${man(400000)} 상태 확정 → 확정 목록`, '분류', 'A'); });
      const b = K.step(a, (n) => { n.inbox = []; n.plan = ['B']; K.log(n, '프로그램', `지출 B ${man(c.bAmt)} 상태 예정 → 예정 목록(따로 표시)`, '분류', 'B'); });
      const z = K.step(b, (n) => { n.shown = true; n.adopt = 'review'; const k = calc(n, c); K.log(n, '프로그램', `현재 잔액 ${man(k.current)} · 예상 잔액 ${man(k.current)} − ${man(k.planned)} = ${man(k.projected)}`, '계산', '사업비'); });
      const k = calc(z, c);
      return [
        K.frame(a, '① 100만 원 막대에서 확정 40만 원이 먼저 빠졌어요', '이미 결제된 지출 A만 먼저 뺍니다. 현재 잔액 60만 원.', [['x-A', 'bar-A', '확정 차감', 'ok']]),
        K.frame(b, `② 예정 ${man(c.bAmt)}은 빗금으로 따로 표시돼요`, '아직 결제 전인 B는 현재 잔액에서 빼지 않고 빗금으로 구분합니다.', [['x-B', 'bar-B', '예정', 'wait']]),
        K.frame(z, `③ 예상 잔액 ${man(k.projected)}이 별도 칸에 나타났어요`, `산식: 현재 ${man(k.current)} − 예정 ${man(k.planned)}. 두 잔액을 따로 보여 줍니다.`, [['bar-B', 'proj', '예정 반영', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', s.paid ? '결제 내역 P-B = 예정 B 연결 근거 확인 → 잔액표 채택' : '확정·예정 구분과 산식 확인 → 잔액표 채택', '채택', '사업비'); }), '담당자가 잔액표를 채택했어요', '실제 결제나 예산 변경은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '잔액표 채택 취소 — 숫자는 그대로 보존', '반려', '사업비'); }), '채택 취소 — 계산표는 남아 있어요', '지출 목록과 잔액 숫자는 지우지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', '지출 목록 다시 읽고 잔액 재계산 → 검토 대기', '대기', '사업비'); }), '다시 계산해 검토에 올렸어요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '지출 번호 B 다시 등록 → 이미 있는 번호 · 추가 0', '제외', 'B'); }), '같은 예정 지출 B가 또 등록됐어요', `번호로 확인해 하나만 둡니다. 예상 잔액 ${man(calc(s, c).projected)} 그대로.`, [['dupB', 'x-B', '같은 번호', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noAmt = true; n.adopt = 'review'; K.log(n, '프로그램', '예정 B 금액 빈칸 → 예상 잔액 계산 대기', '보류', 'B'); }), 'B 금액이 비었어요', '빈 금액을 0원으로 보지 않습니다. 현재 잔액만 보이고 예상 잔액은 “확인 필요”.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noAmt = false; n.adopt = 'review'; K.log(n, '사람', `계획서 확인 → B ${man(c.bAmt)} 입력`, '보완', 'B'); }), 'B 금액을 채워 다시 계산했어요', `예상 잔액 ${man(calc({ ...s, noAmt: false }, c).projected)}.`)];
    if (key === 'edge') { const a = K.step(s, (n) => { n.paid = true; n.adopt = 'review'; K.log(n, '프로그램', `결제 확정 내역 P-B ${man(c.bAmt)} 도착 → 지출 번호 B와 같은 건`, '대조', 'B'); n.conf.push('B');
        if (n.cutNext) { n.cutNext = false; K.log(n, '프로그램', '확정 목록에 B 추가 뒤 예정 목록에서 빼다 끊김', '실패', 'B'); } else { n.plan = n.plan.filter((x) => x !== 'B'); K.log(n, '프로그램', 'B 상태 예정 → 확정(한 목록에만)', '전환', 'B'); } });
      const k = calc(a, c);
      return [K.frame(a, k.overlap ? 'B가 두 목록에 동시에 있어요 — 계산 멈춤' : 'B가 예정에서 확정으로 옮겨졌어요', k.overlap ? `그대로 빼면 ${man(c.bAmt)}이 두 번 빠집니다. 지출 번호별 최신 상태부터 읽어야 합니다.` : `확정 ${man(k.confirmed)}, 예정 ${man(k.planned)}, 잔액 ${man(k.current)} — 예상 잔액과 같습니다. 두 번 빼지 않았습니다.`, [['pay-B', 'x-B', '같은 번호 B', k.overlap ? 'bad' : 'ok']])]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.cutNext = true; }), '시험: 다음 상태 전환이 도중에 끊깁니다', '확정 목록에 넣은 뒤 예정 목록에서 빼기 전에 멈춥니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { K.log(n, '프로그램', '지출 번호별 최신 상태 조회 → A 확정 · B 확정(P-B)', '조회', '사업비'); n.plan = n.plan.filter((x) => !n.conf.includes(x)); const k = calc(n, c); K.log(n, '프로그램', `단일 목록으로 재계산 → 잔액 ${man(k.current)}`, '복구', '사업비'); });
      return [K.frame(a, '번호별 최신 상태로 다시 계산했어요', `B는 확정 목록에만 남습니다. 잔액 ${man(calc(a, c).current)}.`, [['pay-B', 'x-B', '최신 상태 확정', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const k = calc(s, c), v = (x) => !s.started ? 0 : x == null ? '확인 필요' : x;
    return { confirmed: v(k.confirmed), planned: v(k.planned), current: s.started ? v(k.current) : BUDGET, projected: !s.shown ? (s.started ? '-' : BUDGET) : v(k.projected), items: s.started ? 2 : 0, dup: s.dup,
      adopt: { none: '-', review: '검토 대기', adopted: '채택', rejected: '채택 취소' }[s.adopt], status: k.overlap ? '두 목록 겹침' : s.noAmt ? '보완 대기' : s.shown ? '계산 완료' : '-' };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.started ? '지출 계획 등록 전입니다. 예산 100만 원.' : `확정 ${K.won(f.confirmed)}, 예정 ${K.won(f.planned)}, 현재 잔액 ${K.won(f.current)}, 예상 잔액 ${K.won(f.projected)}${f.status === '두 목록 겹침' ? ' — B가 두 목록에 겹침' : ''}.`; },
  render(s, c) {
    const k = calc(s, c), card = (id) => K.doc({ fid: 'x-' + id, title: `지출 ${id}`, tag: s.conf.includes(id) ? '확정' : s.plan.includes(id) ? '예정' : '등록 전', tone: s.conf.includes(id) && s.plan.includes(id) ? 'bad' : s.conf.includes(id) ? 'ok' : s.plan.includes(id) ? 'wait' : '', small: true, lines: [['금액', amtOf(s, c, id) == null ? '' : man(amtOf(s, c, id)), amtOf(s, c, id) == null ? 'miss' : '']] });
    const inbox = K.tray('지출 계획함', s.inbox.map(card).join('') + (s.dup ? K.tag({ fid: 'dupB', text: 'B 다시 등록', sub: '같은 번호 · 제외', tone: 'dim' }) : ''), { count: s.inbox.length, empty: '등록 끝' }) + (s.paid ? K.tray('결제 내역', K.tag({ fid: 'pay-B', text: 'P-B', sub: `B 결제 ${man(c.bAmt)}`, tone: 'ok' }), { row: true }) : '');
    const bA = 400000, bB = amtOf(s, c, 'B') || 0, onlyConf = s.conf.includes('B') && !s.plan.includes('B');
    const bars = [s.conf.includes('A') && { fid: 'bar-A', from: 0, to: bA, text: 'A 확정', tone: 'ok' }, s.started && !s.inbox.includes('B') && (s.conf.includes('B') || s.plan.includes('B')) && { fid: 'bar-B', from: bA, to: bA + bB, text: `B ${onlyConf ? '확정' : '예정'}`, tone: k.overlap ? 'bad' : onlyConf ? 'ok' : 'wait', dashed: !onlyConf }].filter(Boolean);
    const bar = K.timeline({ start: 0, end: BUDGET, tick: 250000, fmt: (m) => K.num(m / 10000) + '만', cap: '사업 예산 100만 원 막대', rows: [{ label: '예산', bars }] });
    const lists = K.cols(K.tray('확정 칸', s.conf.map((id) => s.plan.includes(id) ? K.tag({ fid: 'ov-' + id, text: id, sub: '겹침', tone: 'bad' }) : card(id)).join(''), { tone: 'ok', empty: '없음' }), K.tray('예정 칸 (빗금)', s.plan.map(card).join(''), { tone: s.plan.length ? 'wait' : '', empty: '없음' }));
    const sheet = K.sheet({ title: '잔액 계산서', tag: k.overlap ? '계산 멈춤' : '', tone: k.overlap ? 'bad' : '', rows: [['예산', man(BUDGET)], ['확정 지출', s.started ? man(k.confirmed) : '0원'], ['현재 잔액', s.started ? man(k.current) : man(BUDGET), 'hit']] });
    const proj = s.shown ? K.sheet({ fid: 'proj-sheet', ln: 'proj', title: '예상 잔액(예정 반영)', tone: k.projected == null ? 'stop' : 'wait', rows: [['산식', k.projected == null ? '현재 − 예정' : `${man(k.current)} − ${man(k.planned)}`]], total: man(k.projected), totalLabel: '예상 잔액' }) : K.tray('예상 잔액', '', { id: 'proj', empty: '예정 지출 분류 뒤 계산' });
    const g = K.gate({ who: '사업 담당자', state: s.adopt === 'review' ? 'wait' : s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'off', label: k.overlap ? '겹침 해소 전 — 확인할 수 없음' : s.adopt === 'adopted' ? '잔액표 채택 · 실제 결제 0건' : s.adopt === 'rejected' ? '채택 취소 — 숫자는 보존' : s.adopt === 'review' ? '확정·예정 구분과 연결 근거 확인' : undefined });
    return K.cols(inbox, K.rowsOf(bar, lists, s.cutNext ? K.note('시험 중: 다음 상태 전환이 끊김', 'stop') : ''), K.rowsOf(sheet, proj, g));
  },
  manual() { return { before: [{ n: 2, what: '지출 내역을 보며 확정·예정 구분' }, { n: 1, what: '예산에서 확정액 빼기' }, { n: 1, what: '예정액을 따로 적고 다시 빼기' }, { n: 1, what: '결제되면 두 표를 손으로 옮기기' }], after: [{ n: 1, what: '확정·예정 구분과 산식 확인' }], note: '교육용 가정: 상태 구분과 두 잔액 계산, 결제 뒤 옮기기는 프로그램이 하고, 사람은 잔액표를 한 번 확인합니다.' }; },
};
