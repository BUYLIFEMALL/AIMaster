// W-075 맞춤 제작 원가 예상표 — 재료 100g×30원 3천 + 장비 2시간×1천 원 2천 + 후처리 1회×4천 원 = 예상 원가 9천 원(내부용 · 고객 전달 0)
// (가) 작업물: 견적 준비 카드(무게·시간·횟수 표찰 q-mat·q-mach·q-post) · 단가표 행(비목·수량×단가·금액) · 원가 쌓기 막대(b-mat·b-mach·b-post) · 예상 원가표(산식 인쇄 cost) · 고객 견적함(별도 · 전달 0) · 담당자 확인 관문
// (나) ① 표찰 q-mat·q-mach·q-post 가 준비 카드 → 단가표 행으로 이동 ② 막대 b-mat 3천·b-mach 2천 위로 b-post 4천이 쌓임 ③ 막대가 펼쳐져 원가표 cost 에 항목별 산식과 합계 9천 원 인쇄
// (다) conds.hours: 장비 3시간 → 장비비 3천, 합계 1만 원 · conds.matRate: 단가 기준표 판이 바뀌면 전체 재계산(무대가 채택 무효) · edge: 후처리 단가를 비우면 확인된 소계 5천 원, 총원가 미확정
// (라) 기본 start → 3천·2천·4천·9천·누락 0 · 조건 3시간 → 1만 · 중복 again → 원가표 1장 · 누락(재료 무게 빈칸) → 소계 6천·미확정 · 반려 → 채택 취소·전달 0 · 실패 fail→start 장비 단가 조회 실패 → retry 그 항목만 재조회 9천 · 예외 edge → 5천·미확정
import * as K from '../kit.js';

// 순수 계산: 비목별 수량 × 단가, 빈 단가는 0원으로 넣지 않음
function lines(s, c) {
  const L = [{ k: 'mat', name: '재료', q: s.noWeight ? null : 100, unit: 'g', rate: c.matRate, ru: 'g당' }, { k: 'mach', name: '장비', q: c.hours, unit: '시간', rate: s.failMach ? null : 1000, ru: '시간당', fail: s.failMach },
    { k: 'post', name: '후처리', q: 1, unit: '회', rate: s.noPost ? null : 4000, ru: '회당' }];
  return L.map((l) => ({ ...l, amt: l.q == null || l.rate == null ? null : l.q * l.rate }));
}
function calc(s, c) { const L = lines(s, c), ok = L.filter((l) => l.amt != null); return { L, subtotal: ok.reduce((t, l) => t + l.amt, 0), total: ok.length === L.length ? ok.reduce((t, l) => t + l.amt, 0) : null, missingRates: L.filter((l) => l.rate == null).length }; }
const man = (n) => !n ? '0원' : n >= 10000 ? `${n / 10000}만${n % 10000 ? ' ' + n % 10000 / 1000 + '천' : ''} 원` : `${n / 1000}천 원`;
const open = (s, c) => s.printed && calc(s, c).total != null && !s.decision;

export const def = {
  id: 'W-075',
  ask: '재료비만 보고 값을 정하면, 무엇이 빠질까요?',
  hint: '“견적 준비 시작”을 누르면 재료 무게와 장비 시간이 단가표 행에 붙습니다.',
  cond0: { hours: 2, matRate: 30 },
  conds: [
    { key: 'hours', type: 'range', label: '장비 사용 시간', min: 1, max: 5, step: 1, unit: '시간' },
    { key: 'matRate', type: 'select', label: '재료 단가 기준', options: [[30, 'g당 30원 (기준표 1판)'], [40, 'g당 40원 (기준표 2판)']] },
  ],
  metrics: [['material', '재료비', '원'], ['machine', '장비비', '원'], ['post', '후처리비', '원'], ['total', '예상 원가', ''], ['missingRates', '빈 단가', '건'], ['toCustomer', '고객 전달', '건']],
  actions: [
    { key: 'start', role: 'event', label: '견적 준비 시작 (각인 제품 1개)' },
    { key: 'approve', role: 'human', label: '단가 기준·후처리 범위 확인하고 내부 원가표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '후처리 범위가 달라 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '후처리 범위를 고쳐 다시 검토' },
    { key: 'fill', role: 'fix', label: '재료 무게 100g 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '장비 단가만 다시 조회' },
    { key: 'again', role: 'test', label: '같은 견적 준비 요청 다시 받기' },
    { key: 'missing', role: 'test', label: '재료 무게 칸 비우기' },
    { key: 'fail', role: 'test', label: '장비 단가 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '후처리 단가 지우기' },
  ],
  script: ['start'],
  init() { return { started: false, attached: false, stacked: false, printed: false, noWeight: false, noPost: false, failNext: false, failMach: false, decision: null, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.started, approve: open(s, c), reject: open(s, c), revise: s.decision === 'no', fill: s.printed && s.noWeight, retry: s.printed && s.failMach,
      again: s.started, missing: s.printed && !s.noWeight && !s.decision, fail: !s.started && !s.failNext, edge: s.printed && !s.noPost && !s.decision })[key];
  },
  apply(s, key, c) {
    const sum = (n) => { const r = calc(n, c); K.log(n, '프로그램', r.total != null ? `산식 ${r.L.map((l) => `${l.q}×${l.rate}`).join(' + ')} = ${K.won(r.total)}` : `확인된 소계 ${K.won(r.subtotal)} · ${r.L.filter((l) => l.amt == null).map((l) => l.name).join('·')} 확인 필요 → 총원가 미확정`, r.total != null ? '계산' : '보류', 'C-75'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.attached = true; if (n.failNext) { n.failMach = true; n.failNext = false; } K.log(n, '프로그램', `재료 100g · 장비 ${c.hours}시간 · 후처리 1회를 단가표 행에 연결`, '접수', 'C-75'); if (n.failMach) K.log(n, '프로그램', '장비 단가 조회 실패 → 그 칸만 비움', '실패', '장비'); });
      const b = K.step(a, (n) => { n.stacked = true; calc(n, c).L.forEach((l) => K.log(n, '프로그램', l.amt == null ? `${l.name} 단가 없음 → 막대 안 쌓음` : `${l.name} ${l.q}${l.unit} × ${l.rate}원 = ${K.won(l.amt)}`, l.amt == null ? '보류' : '계산', l.name)); });
      const z = K.step(b, (n) => { n.printed = true; sum(n); K.log(n, '프로그램', '내부 예상 원가표 1장 작성 — 고객 견적과 따로 보관', '대기', 'C-75'); });
      const r = calc(z, c), m = r.L[0], ma = r.L[1], p = r.L[2];
      return [
        K.frame(a, '① 무게와 시간이 단가표 행에 붙었어요', `재료 100g은 g당 ${c.matRate}원, 장비 ${c.hours}시간은 시간당 1천 원 행으로 갑니다.`, [['q-mat', 'q-mach', '같은 표', 'info']]),
        K.frame(b, p.amt == null || ma.amt == null ? '② 쌓을 수 없는 막대가 있어요' : `② ${man(m.amt)}과 ${man(ma.amt)} 위로 후처리 ${man(p.amt)}`, '재료비만 보면 후처리가 빠집니다. 비목을 한 줄에 쌓아 봅니다.', p.amt != null ? [['b-post', 'b-mat', '위로 쌓임', 'info']] : []),
        K.frame(z, r.total != null ? `③ 산식과 합계 ${man(r.total)}을 원가표에 인쇄` : `③ 확인된 소계 ${man(r.subtotal)} · 총원가 미확정`, '내부 원가표입니다. 고객에게 낼 가격은 따로 정하고, 이 표는 승인 없이 내보내지 않습니다.', [['b-mat', 'cost', '산식 인쇄', r.total != null ? 'ok' : 'stop']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'ok'; K.log(n, '사람', `단가 기준(기준표 ${c.matRate === 30 ? 1 : 2}판)·후처리 포함 범위 확인 → 내부 원가표 채택`, '채택', 'C-75'); }), '담당자가 내부 원가표를 채택했어요', '채택은 내부용입니다. 고객 견적함으로 넘어간 원가표는 0건입니다.', [['cost', 'gate', '내부 채택', 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '후처리 포함 범위가 달라 채택 취소 — 원가표 초안 보관', '반려', 'C-75'); }), '채택 취소 — 초안은 남겨 둬요', '원가표는 지우지 않고, 고객 전달도 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '후처리 범위 수정본으로 다시 검토 대기 (이전 채택 없음)', '대기', 'C-75'); }), '고친 범위로 다시 검토 대기', '최신 표만 검토합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 견적 준비 요청 → 기존 원가표 C-75에 묶음', '제외', 'C-75'); }), '같은 요청이 또 왔어요', `원가표는 1장, 합계 ${calc(s, c).total != null ? man(calc(s, c).total) : '미확정'} 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noWeight = true; K.log(n, '프로그램', '재료 무게 빈칸 → 재료비 확인 필요', '보류', '재료'); sum(n); }); return [K.frame(a, '재료 무게가 비었어요', `재료비를 0원으로 넣지 않습니다. 확인된 소계 ${man(calc(a, c).subtotal)}, 총원가 미확정.`, [['q-mat', 'cost', '빈칸', 'stop']])]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noWeight = false; K.log(n, '사람', '재료 무게 100g 확인 입력', '보완', '재료'); sum(n); }); return [K.frame(a, '재료 무게를 넣고 다시 계산했어요', `합계 ${calc(a, c).total != null ? man(calc(a, c).total) : '미확정'}.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 장비 단가 조회가 실패합니다', '견적 준비를 시작하면 장비 단가 칸만 비게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.failMach = false; K.log(n, '프로그램', '장비 단가만 다시 조회 → 시간당 1천 원 (재료·후처리 행은 그대로)', '복구', '장비'); sum(n); });
      return [K.frame(a, '장비 단가만 다시 불러왔어요', `다른 행은 다시 계산하지 않았습니다. 합계 ${calc(a, c).total != null ? man(calc(a, c).total) : '미확정'}.`, [['q-mach', 'b-mach', '다시 조회', 'ok']])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.noPost = true; K.log(n, '프로그램', '후처리 단가 빈칸 → 후처리 확인 필요', '보류', '후처리'); sum(n); });
      return [K.frame(a, `확인된 소계 ${man(calc(a, c).subtotal)} · 총원가 미확정`, '후처리 단가를 0원으로 보지 않습니다. 맨 위 막대가 빠지고 합계 칸은 비웁니다.', [['q-post', 'cost', '단가 빈칸', 'stop']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stacked, amt = (l) => !on ? '-' : l.amt != null ? l.amt : l.fail ? '조회 실패' : '확인 필요';
    return { material: amt(r.L[0]), machine: amt(r.L[1]), post: amt(r.L[2]), subtotal: on ? r.subtotal : 0, total: !s.printed ? '-' : r.total == null ? '미확정' : K.won(r.total), totalNum: s.printed ? r.total : null,
      missingRates: on ? r.missingRates : 0, toCustomer: 0, sheets: s.printed ? 1 : 0, adopt: !s.printed ? '-' : s.decision === 'ok' ? '채택' : s.decision === 'no' ? '반려' : '검토 대기' };
  },
  observe(s, c) {
    if (!s.started) return '견적 준비 전입니다.'; const r = calc(s, c);
    return r.total != null ? `예상 원가 ${man(r.total)}(재료 ${man(r.L[0].amt)} + 장비 ${man(r.L[1].amt)} + 후처리 ${man(r.L[2].amt)}). 고객 전달 0건.` : `확인된 소계 ${man(r.subtotal)}, 총원가 미확정. 고객 전달 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), qv = (l) => l.q == null ? '' : `${l.q}${l.unit}`;
    const card = K.tray('견적 준비 카드 C-75', K.doc({ title: '각인 제품 1개', small: true, lines: r.L.map((l) => [l.name, qv(l), l.q == null ? 'miss' : '']) }) + (s.attached ? '' : r.L.map((l) => K.tag({ fid: 'q-' + l.k, text: `${l.name} ${qv(l)}`, sub: '단가표로' })).join('')), { count: 1, unit: '장' });
    const tbl = K.table({ cap: `단가표 (기준표 ${c.matRate === 30 ? 1 : 2}판)`, cols: ['비목', '수량×단가', '금액'], empty: '아직 연결 전', rows: s.attached ? r.L.map((l) => ({ fid: 'q-' + l.k, tone: l.amt == null ? (l.fail ? 'bad' : 'stop') : '', cells: [l.name, l.q == null ? '무게 빈칸' : l.rate == null ? `${qv(l)} × ?` : `${qv(l)}×${l.rate}`, l.amt == null ? K.h(K.chip(l.fail ? '조회 실패' : '확인 필요', l.fail ? 'bad' : 'stop')) : K.won(l.amt)] })) : [] });
    let x = 0; const bars = r.L.filter((l) => l.amt != null).map((l) => { const b = { fid: 'b-' + l.k, from: x, to: x + l.amt, text: `${l.name} ${man(l.amt)}`, tone: l.k === 'post' ? 'wait' : 'info' }; x += l.amt; return b; });
    const end = Math.max(10000, Math.ceil((r.total || r.subtotal) / 2000) * 2000);
    const stack = s.stacked ? K.timeline({ start: 0, end, tick: 2000, fmt: (m) => m ? m / 1000 + '천' : '0', cap: '원가 쌓기 막대', rows: [{ label: '원가', bars }] }) : K.tray('원가 쌓기 막대', '', { empty: '아직 계산 전' });
    const cost = s.printed ? K.sheet({ fid: 'cost', title: '내부 예상 원가표', tag: s.decision === 'ok' ? '내부 채택' : r.total == null ? '미확정' : '검토 대기', tone: r.total == null ? 'stop' : s.decision === 'ok' ? 'ok' : '', rows: r.L.map((l) => [l.name, l.amt == null ? '확인 필요' : `${l.q}×${l.rate} = ${K.won(l.amt)}`, l.amt == null ? 'hit' : '']), total: r.total == null ? `미확정 (확인된 소계 ${K.won(r.subtotal)})` : K.won(r.total), totalLabel: '예상 원가' }) : '';
    const g = K.gate({ who: '담당자', state: !s.printed || r.total == null ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: r.total == null && s.printed ? '빈 단가가 있어 채택할 수 없음' : s.decision === 'ok' ? '내부 채택 · 고객 전달 0건' : '단가 기준과 후처리 포함 범위 확인' });
    const cust = K.tray('고객 견적함 (별도 업무)', '', { count: 0, unit: '건', tone: 'dim', empty: '원가표는 승인 없이 보내지 않음 — 전달 0건' });
    const dupNote = s.dup ? K.note(`같은 요청 ${s.dup}번 더 → 원가표 1장 유지`) : '';
    const test = s.failNext ? K.note('시험 중: 장비 단가 조회 실패', 'stop') : '';
    return K.cols(K.rowsOf(card, tbl, dupNote, test), K.rowsOf(stack, cost), K.rowsOf(g, cust));
  },
  manual() { return { before: [{ n: 1, what: '단가표 파일 찾아 열기' }, { n: 3, what: '비목마다 곱하기' }, { n: 1, what: '빠진 비목 없는지 떠올리기' }, { n: 1, what: '원가표에 옮겨 적기' }], after: [{ n: 1, what: '단가 기준·후처리 범위 확인하고 채택' }], note: '교육용 가정: 곱셈과 합계, 빈 단가 표시는 프로그램이, 사람은 기준과 범위 확인 한 번만 합니다. 고객 가격은 따로 정합니다.' }; },
};
