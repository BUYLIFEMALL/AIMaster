// W-033 후원 물품 입고와 배분 준비 — 승인 배분표 A 30·B 20(요청 50) · 입고 IN-1 30 + IN-2 15 = 45 → 부족 5 · 포장 상한 45 · 배분 조정 대기
import * as K from '../kit.js';

const PLAN = { A: 30, B: 20 }, REQ = PLAN.A + PLAN.B, IN1 = 30, PACK = 5;
// 순수 계산(프로그램): 입고 번호별 반영 수량을 더하고 승인 배분표와 비교한다. 반영 안 된 입고가 있으면 부족을 셈하지 않는다(보류).
function calc(s, c) {
  const in2 = c.got - IN1, in2ok = s.in2Saved && !s.noQty, received = IN1 + (in2ok ? in2 : 0);
  const short = in2ok ? Math.max(0, REQ - received) : null, extra = in2ok ? Math.max(0, received - REQ) : 0;
  const plan = short ? (c.cut === 'A' ? { A: PLAN.A - short, B: PLAN.B } : { A: PLAN.A, B: PLAN.B - short }) : { ...PLAN };
  return { in2, in2ok, received, short, extra, plan, cap: Math.min(received, REQ) };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : !s.in2Saved ? 'fail' : s.noQty ? 'need' : s.adopt);

export const def = {
  id: 'W-033',
  ask: '요청은 50개인데 45개만 들어왔어요. 배분표대로 포장해도 될까요?',
  hint: '“후원 물품 입고”를 누르면 상자가 5개씩 묶여 입고함에 들어옵니다.',
  cond0: { got: 45, cut: 'B' },
  conds: [
    { key: 'got', type: 'range', label: '실제 입고 수량', min: 40, max: 55, step: 5, unit: '개' },
    { key: 'cut', type: 'select', label: '부족분을 줄일 곳(담당자 결정)', options: [['B', 'B 지역에서 줄이기'], ['A', 'A 지역에서 줄이기']] },
  ],
  metrics: [['request', '요청', '개'], ['received', '입고', '개'], ['short', '부족', '개'], ['packed', '확정 포장', '개'], ['blocked', '차단', '건'], ['status', '배분', '']],
  actions: [
    { key: 'start', role: 'event', label: (s, c) => `후원 물품 입고 (IN-1 ${IN1}개 · IN-2 ${c.got - IN1}개)` },
    { key: 'approve', role: 'human', label: (s, c) => (calc(s, c).short ? `부족 ${calc(s, c).short}개를 ${c.cut}에서 줄인 변경 배분 승인` : '배분표대로 포장 확정'), tone: 'ok' },
    { key: 'reject', role: 'human', label: '변경 배분 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '배분 조정안을 다시 올리기' },
    { key: 'fill', role: 'fix', label: 'IN-2 수량을 확인해 넣기' },
    { key: 'retry', role: 'fix', label: 'IN-2 입고 번호 조회해 미반영 수량만 복구' },
    { key: 'again', role: 'test', label: '같은 입고 IN-2를 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: 'IN-2 입고 기록의 수량 칸 비우기' },
    { key: 'fail', role: 'test', label: 'IN-2 입고 기록 저장을 실패시키기' },
    { key: 'edge', role: 'test', label: '배분표 50개를 그대로 확정해 보기' },
  ],
  script: ['start'],
  init() { return { started: false, stage: 0, adopt: 'review', in2Saved: true, noQty: false, failNext: false, blocked: 0, packed: 0, lookups: 0, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c), r = calc(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review' && r.short > 0, revise: p === 'rejected', fill: p === 'need', retry: p === 'fail',
      again: s.stage >= 3 && s.in2Saved, missing: p === 'review' && !s.noQty, fail: p === 'ready' && !s.failNext, edge: p === 'review' && r.short > 0 && !s.blocked })[key];
  },
  apply(s, key, c) {
    const cmp = (n) => { const r = calc(n, c); K.log(n, '프로그램', r.in2ok ? `배분표 ${REQ}개와 입고 ${r.received}개 대조 → ${r.short ? `부족 ${r.short}개` : r.extra ? `여분 ${r.extra}개` : '차이 0개'}` : `입고 ${r.received}개만 반영됨 · IN-2 ${n.noQty ? '수량 빈칸' : '미반영'} → 부족 계산 보류`, r.in2ok ? '대조' : '보류'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `입고 IN-1 ${IN1}개 반영`, '반영', 'IN-1');
        if (n.failNext) { n.failNext = false; n.in2Saved = false; K.log(n, '프로그램', `입고 IN-2 ${c.got - IN1}개 저장 실패 → 미반영`, '실패', 'IN-2'); } else K.log(n, '프로그램', `입고 IN-2 ${c.got - IN1}개 반영 · ${PACK}개씩 묶음`, '반영', 'IN-2'); });
      const b = K.step(a, (n) => { n.stage = 2; cmp(n); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', r.short ? `포장 명세 초안: 상한 ${r.cap}개 · 부족 ${r.short}개 → 배분 확정 멈춤` : r.in2ok ? `포장 명세 초안: A ${PLAN.A} · B ${PLAN.B} → 확정 대기` : '포장 명세 초안 보류 — 입고 수량 확인 전', '대기'); });
      const r = calc(z, c);
      return [
        K.frame(a, `① 입고함의 물품 ${calc(a, c).received}개가 ${PACK}개씩 ${calc(a, c).received / PACK}칸으로 정렬됐어요`, a.in2Saved ? '입고 번호 두 개(IN-1, IN-2)를 합친 수량입니다.' : 'IN-2 입고 기록이 저장되지 않아 IN-1만 들어왔습니다.'),
        K.frame(b, r.short ? `② 배분표 ${REQ / PACK}칸 중 ${r.short / PACK}칸이 비어 부족 ${r.short}개` : r.in2ok ? '② 배분표 칸이 모두 찼어요' : '② 입고가 다 반영되지 않아 부족은 아직 셈하지 않아요', r.short ? `A ${PLAN.A}개를 먼저 채우고 남은 칸이 B에서 비었습니다. 어디를 줄일지는 정하지 않았습니다.` : r.in2ok ? (r.extra ? `여분 ${r.extra}개는 입고함에 남깁니다.` : '요청과 입고가 같습니다.') : '빈 칸을 “부족”이라고 단정하지 않습니다.', r.short ? [['slot-B-' + (PLAN.B / PACK - 1), 'pack', `부족 ${r.short}개`, 'stop']] : []),
        K.frame(z, r.short ? `③ 포장 명세 초안: 상한 ${r.cap}개 · 부족 ${r.short}개 — 확정은 멈춤` : r.in2ok ? `③ 포장 명세 초안: A ${PLAN.A}개 · B ${PLAN.B}개` : '③ 포장 명세는 입고 확인 뒤로', r.short ? '포장 수량은 실제 입고를 넘을 수 없습니다. 부족분을 어디서 줄일지 담당자가 정합니다.' : r.in2ok ? '담당자가 확인하면 포장을 확정합니다.' : '미반영 수량을 조회해 복구해야 합니다.'),
      ];
    }
    if (key === 'approve') { const r = calc(s, c); return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; n.packed = r.plan.A + r.plan.B; K.log(n, '사람', r.short ? `부족 ${r.short}개를 ${c.cut}에서 줄임 → 변경 배분 A ${r.plan.A} · B ${r.plan.B} 승인` : `배분표대로 A ${r.plan.A} · B ${r.plan.B} 포장 확정`, '승인'); }), r.short ? `변경 배분 승인 — A ${r.plan.A}개 · B ${r.plan.B}개` : `포장 확정 — A ${r.plan.A}개 · B ${r.plan.B}개`, `확정 포장 ${r.plan.A + r.plan.B}개, 실제 입고 ${r.received}개를 넘지 않습니다. 실제 출고는 0건입니다.`, [['slots-' + c.cut, 'pack', '변경 반영', 'ok']])]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '변경 배분 반려 — 포장 확정 0개', '반려'); }), '반려 — 확정 포장 0개', '부족 표시와 포장 명세 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; cmp(n); }), '조정안을 다시 올렸어요', '반려 전 승인은 다시 쓰지 않습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.blocked++; K.log(n, '프로그램', `배분 합계 ${REQ}개 확정 시도 → 입고 ${calc(n, c).received}개 초과 · 차단`, '차단'); }), `${REQ}개 그대로 확정하려다 막혔어요`, `상자는 ${calc(s, c).received}개뿐입니다. 없는 ${calc(s, c).short}개를 포장한 것으로 적지 않습니다. 확정 포장 0개.`, [['pack', 'in', '입고 초과', 'bad']])];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '입고 IN-2 재접수 → 이미 반영된 입고 번호 · 추가 0개', '제외', 'IN-2'); }), '같은 입고 IN-2가 또 들어왔어요', `입고는 ${calc(s, c).received}개 그대로입니다. 같은 입고 번호를 두 번 더하지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noQty = true; n.adopt = 'review'; K.log(n, '프로그램', 'IN-2 수량 칸 빈칸 → 보완 대기', '보류', 'IN-2'); cmp(n); }), 'IN-2 입고 기록에 수량이 없어요', '빈 수량을 0개로 보지 않습니다. 부족 계산과 포장 확정을 멈춥니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noQty = false; K.log(n, '사람', `IN-2 수량 ${c.got - IN1}개 확인해 입력`, '보완', 'IN-2'); cmp(n); }), 'IN-2 수량을 받아 다시 대조했어요', '보완한 입고 한 건만 다시 셉니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: IN-2 입고 기록 저장이 실패합니다', '물품은 들어왔는데 기록이 남지 않습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.in2Saved = true; n.lookups++; K.log(n, '프로그램', `입고 번호 IN-2 조회 → ${c.got - IN1}개 미반영 확인 · 그 수량만 복구(IN-1은 그대로)`, '조회', 'IN-2'); cmp(n); }), `IN-2 ${c.got - IN1}개만 복구하고 부족을 다시 셌어요`, `IN-1 ${IN1}개는 다시 넣지 않았습니다. 입고 ${calc(s, c).received + c.got - IN1}개.`, [['in', 'pack', '재계산', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage >= 2, p = phase(s, c);
    return { request: REQ, received: s.started ? r.received : 0, short: !on ? 0 : r.short == null ? '보류' : r.short, extra: on ? r.extra : 0, packed: s.packed, planA: p === 'adopted' ? r.plan.A : 0, planB: p === 'adopted' ? r.plan.B : 0, blocked: s.blocked, lookups: s.lookups, phase: p,
      status: { ready: '-', prep: '대조 중', fail: '입고 미반영', need: '보완 대기', review: r.short ? '조정 대기' : '확정 대기', adopted: r.short ? '변경 배분 승인' : '포장 확정', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return `승인 배분표는 A ${PLAN.A}개, B ${PLAN.B}개입니다. 아직 입고 전입니다.`;
    return `요청 ${f.request}개, 입고 ${f.received}개, 부족 ${f.short}${typeof f.short === 'number' ? '개' : ''}, 확정 포장 ${f.packed}개. 배분은 ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), n = r.received / PACK, placed = s.stage >= 2;
    const want = p === 'adopted' ? { A: r.plan.A / PACK, B: r.plan.B / PACK } : { A: Math.min(PLAN.A / PACK, n), B: Math.min(PLAN.B / PACK, Math.max(0, n - PLAN.A / PACK)) };
    const box = (i) => K.tag({ fid: 'b' + i, text: `${PACK}개`, sub: i <= IN1 / PACK ? 'IN-1' : 'IN-2', tone: p === 'adopted' ? 'ok' : '' });
    const ids = Array.from({ length: n }, (_, i) => i + 1), inA = placed ? ids.slice(0, want.A) : [], inB = placed ? ids.slice(want.A, want.A + want.B) : [], loose = ids.filter((i) => !inA.includes(i) && !inB.includes(i));
    const inTray = K.tray('입고함', loose.map(box).join('') + (s.started && !s.in2Saved ? K.tag({ text: 'IN-2', sub: '저장 실패', tone: 'bad' }) : ''), { id: 'in', count: s.started ? r.received : 0, unit: '개', row: true, tone: !s.in2Saved ? 'bad' : '', empty: s.started ? (placed ? '모두 배분표로' : '비어 있음') : '입고 전' });
    const slots = (k) => { const cnt = PLAN[k] / PACK, got = k === 'A' ? inA : inB;
      return K.tray(`배분표 ${k} 지역 · 승인 ${PLAN[k]}개`, Array.from({ length: cnt }, (_, i) => (got[i] ? box(got[i]) : K.tag({ ln: `slot-${k}-${i}`, text: '빈 칸', sub: !placed ? '' : !r.in2ok ? '확인 중' : p === 'adopted' ? '줄임' : '부족', tone: placed && r.in2ok ? 'stop' : 'dim' }))).join(''),
        { id: 'slots-' + k, count: `${got.length * PACK} / ${PLAN[k]}`, unit: '개', row: true, tone: placed && got.length < cnt && r.in2ok ? 'stop' : '' }); };
    const pack = K.sheet({ fid: 'packsheet', ln: 'pack', title: '포장 명세', tag: p === 'adopted' ? '확정' : s.stage >= 3 ? '초안' : '작성 전', tone: p === 'adopted' ? 'ok' : r.short ? 'stop' : '',
      rows: [['입고 상한', s.stage >= 3 ? `${r.received}개` : '-'], ['부족', s.stage >= 3 ? (r.short == null ? '보류' : `${r.short}개`) : '-', r.short ? 'hit' : ''], ['A 지역', p === 'adopted' ? `${r.plan.A}개` : '확정 전'], ['B 지역', p === 'adopted' ? `${r.plan.B}개` : '확정 전']], total: `${s.packed}개`, totalLabel: '확정 포장' });
    const g = K.gate({ who: '배분 담당자', state: { ready: 'off', prep: 'off', fail: 'off', need: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { fail: '입고 기록 복구 뒤 검토', need: '입고 수량을 채운 뒤 검토', review: r.short ? `부족 ${r.short}개를 어디서 줄일지 결정` : '배분표대로 포장할지 확인', adopted: `포장 ${s.packed}개 확정 · 실제 출고 0건`, rejected: '반려 — 확정 포장 0개' }[p] });
    return K.cols(K.rowsOf(inTray, K.meter({ label: '입고 / 요청', value: r.received * (s.started ? 1 : 0), max: REQ, unit: '개', mark: REQ, markText: '요청' })), K.rowsOf(slots('A'), slots('B')),
      K.rowsOf(pack, g, s.blocked ? K.note(`${REQ}개 확정 시도 ${s.blocked}번 → 입고 초과로 차단`, 'bad') : '', s.failNext ? K.note('시험 중: IN-2 저장 실패', 'stop') : s.dup ? K.note(`같은 입고 ${s.dup}번 더 → 수량 그대로`) : ''));
  },
  manual() { return { before: [{ n: 2, what: '입고 전표마다 수량 세어 적기' }, { n: 2, what: '배분표와 지역별로 비교' }, { n: 1, what: '부족 수량 계산' }, { n: 2, what: '포장 명세에 지역별로 다시 적기' }], after: [{ n: 1, what: '부족분 반영 곳 정하고 변경 배분 승인' }],
    note: '교육용 가정: 입고 합산·배분표 대조·부족 계산은 프로그램이 합니다. 사람은 부족분을 어디서 줄일지 한 번 정합니다.' }; },
};
