// W-097 판매처별 정산 차이 확인 — 매출 10만 · 환불 0 · 수수료 5천 → 예상 95,000 vs 실제 입금 90,000 → 미확인 부족액 5,000
/* 설계
 (가) 작업물과 통: 판매처 정산서 행 st-O1(정산서 통 → 대조표) · 입금 내역 행 pay-O1(입금 통 → 대조표) · 금액 막대(시간선 꼴 0~10만: 매출·공제·예상·실제)
     · 차액 조각 gap(막대 사이 → 원인 확인 칸) · 대조표 · 담당자 관문 · 비용 처리 통(항상 0)
 (나) ① st-O1·pay-O1 이 각자 통 → 대조표로 이동해 주문번호 O1 로 나란히(연결선)
     ② 매출 막대에서 수수료 5천 막대가 빠지고 예상 95,000 막대가 생김
     (②뒤) 실제 입금 90,000 막대와 그 사이 5천 간격 막대 gap 이 나타남
     ③ gap 이 막대 → 원인 확인 칸으로 이동, 칩 “원인 미확인 5,000원”
 (다) conds refund: 확인된 환불 5천 → 예상 90,000, 차액 0원(원인 확인 칸 비어 있음)
 (라) 기본 start → 예상 95,000·실제 90,000·차액 5,000 / refund 5천 → 예상 90,000·차액 0 / again(같은 정산서) → 대조 행 1 / missing(수수료 빈칸) → 예상·차액 계산 대기
     / reject → 채택 취소·비용 처리 0 / fail(구간 2 조회 실패)+start → 계산 대기 → retry(구간 2만 재조회) → 95,000·5,000 / edge(입금액 빈칸) → 실제 미확인·차액 대기
     원고 밖 숫자: 정산 구간 1(12/1~15, 매출·환불)·구간 2(12/16~31, 수수료)
*/
import * as K from '../kit.js';

const SALE = 100000, FEE = 5000, PAID = 90000;
function calc(s, c) {
  const fee = s.noFee || !s.p2 ? null : FEE, expected = fee == null ? null : SALE - c.refund - fee, actual = s.noPay ? null : PAID;
  const gap = expected == null || actual == null ? null : expected - actual;
  return { fee, expected, actual, gap };
}
const wonOr = (n, w) => n == null ? w : K.won(n);

export const def = {
  id: 'W-097',
  ask: '매출은 10만 원인데 9만 원만 들어왔다면, 모자란 돈은 어디로 간 걸까요?',
  hint: '“판매처 정산서 등록”을 누르면 정산서와 입금 내역이 주문번호로 맞춰집니다.',
  cond0: { refund: 0 },
  conds: [{ key: 'refund', type: 'range', label: '확인된 환불', min: 0, max: 10000, step: 5000, unit: '원' }],
  metrics: [['expectedTxt', '예상 정산액', ''], ['actualTxt', '실제 입금', ''], ['gapTxt', '차액', ''], ['unexplained', '원인 미확인', '원'], ['expenseBooked', '비용 처리', '건'], ['adopt', '대조표', '']],
  actions: [
    { key: 'start', role: 'event', label: '판매처 정산서 등록' },
    { key: 'approve', role: 'human', label: '공제 내역·증빙 확인 — 차액은 미확인으로 두고 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '대조표 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '증빙 다시 붙여 검토 올리기' },
    { key: 'fill', role: 'fix', label: '정산서 원본에서 빈 칸 입력' },
    { key: 'retry', role: 'fix', label: '빠진 정산 구간 2만 다시 조회' },
    { key: 'again', role: 'test', label: '같은 정산서 다시 등록' },
    { key: 'missing', role: 'test', label: '수수료 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 등록에서 구간 2 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '입금액 칸 비우기' },
  ],
  script: ['start'],
  init() { return { reg: false, bars: false, real: false, moved: false, p2: true, failNext: false, noFee: false, noPay: false, dup: 0, refetched: 0, adopt: 'none', log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const k = calc(s, c);
    return ({ start: !s.reg, approve: s.moved && s.adopt === 'review' && k.gap != null, reject: s.moved && s.adopt === 'review', revise: s.adopt === 'rejected', fill: s.noFee || s.noPay, retry: s.moved && !s.p2,
      again: s.reg, missing: s.moved && !s.noFee && s.p2, fail: !s.reg && !s.failNext, edge: s.moved && !s.noPay })[key];
  },
  apply(s, key, c) {
    const note = (n) => { const k = calc(n, c); K.log(n, '프로그램', k.gap == null ? `차액 계산 대기 (${k.expected == null ? '예상액' : '실제액'} 미확인)` : `예상 ${K.won(k.expected)} − 실제 ${K.won(k.actual)} = 차액 ${K.won(k.gap)}${k.gap ? ' → 원인 미확인' : ''}`, k.gap == null ? '대기' : '계산', 'O1'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.reg = true; if (n.failNext) { n.failNext = false; n.p2 = false; } K.log(n, '프로그램', `정산서 등록 · 구간 1${n.p2 ? '·2' : ''} 읽음 · 주문 O1 정산 행 ↔ 입금 행 맞춤`, '대조', 'O1'); if (!n.p2) K.log(n, '프로그램', '구간 2(12/16~31) 조회 실패 — 빈 구간으로 남김', '실패', '구간 2'); });
      const b = K.step(a, (n) => { n.bars = true; const k = calc(n, c); K.log(n, '프로그램', k.expected == null ? '수수료를 모름 → 예상액 계산 대기' : `매출 ${K.won(SALE)} − 환불 ${K.won(c.refund)} − 수수료 ${K.won(FEE)} = 예상 ${K.won(k.expected)}`, k.expected == null ? '대기' : '계산', 'O1'); });
      const z = K.step(b, (n) => { n.real = true; K.log(n, '프로그램', `실제 입금 ${K.won(PAID)} 막대 표시`, '대조', 'O1'); });
      const w = K.step(z, (n) => { n.moved = true; n.adopt = 'review'; note(n); });
      const k = calc(w, c);
      return [
        K.frame(a, '① 정산서와 입금 내역이 주문번호 O1로 겹쳤어요', a.p2 ? '판매처가 보낸 정산 행과 통장에 들어온 입금 행을 같은 주문번호로 맞춥니다.' : '구간 2를 읽지 못했습니다. 빠진 구간은 0원이 아니라 “모름”입니다.', [['st-O1', 'pay-O1', '주문 O1', 'info']]),
        K.frame(b, k.expected == null ? '② 수수료를 몰라 예상액을 멈췄어요' : `② 매출 막대에서 공제가 빠져 예상액 ${K.won(k.expected)}`, k.expected == null ? '수수료가 있는 구간을 아직 못 읽었습니다. 10만 원을 예상액으로 쓰지 않습니다.' : `수수료 ${K.won(FEE)}${c.refund ? `와 확인된 환불 ${K.won(c.refund)}` : ''}만 뺍니다.`),
        K.frame(z, k.gap > 0 ? `실제 입금 ${K.won(PAID)} — ${K.won(k.gap)} 간격이 보여요` : `실제 입금 ${K.won(PAID)} 막대가 붙었어요`, k.gap == null ? '예상액이 없어 간격을 잴 수 없습니다.' : k.gap > 0 ? '예상 막대와 실제 막대 사이에 빈 부분이 남습니다.' : k.gap < 0 ? '실제가 예상보다 많습니다. 이것도 확인 대상입니다.' : '예상과 실제가 같습니다.', k.gap > 0 ? [['gap', 'bar-real', '간격', 'bad']] : []),
        K.frame(w, k.gap == null ? '③ 차액 계산 대기' : k.gap > 0 ? `③ 간격 ${K.won(k.gap)}이 원인 확인 칸으로 옮겨졌어요` : (k.gap < 0 ? `③ 실제가 ${K.won(-k.gap)} 많아요` : '③ 차액 0원 — 원인 확인 칸이 비었어요'), k.gap > 0 ? '모르는 차액을 수수료나 비용으로 처리하지 않습니다. “원인 미확인”으로 담당자에게 넘깁니다.' : k.gap == null ? '값이 빠져 다시 읽어야 계산합니다.' : k.gap < 0 ? `실제가 ${K.won(-k.gap)} 더 들어왔습니다. 담당자 확인 대상입니다.` : '확인된 공제로 차이가 모두 설명됐습니다.', k.gap > 0 ? [['gap', 'gate', '증빙 확인', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `공제 내역·판매처 증빙 확인 → 차액 ${K.won(calc(n, c).gap)} 원인 미확인 유지 · 대조표 채택`, '채택', 'O1'); }), '담당자가 대조표를 채택했어요', '차액은 비용으로 넘기지 않고 “원인 미확인”으로 남겨 판매처에 확인할 일로 둡니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '대조표 채택 취소 — 숫자 보존 · 비용 처리 0', '반려', 'O1'); }), '채택 취소 — 대조표는 남아 있어요', '차액도 그대로 남고, 비용으로 처리한 것은 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', '증빙 다시 첨부 → 검토 대기', '대기', 'O1'); }), '다시 검토를 기다려요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 정산서(주문 O1) 다시 등록 → 기존 행 갱신 · 행 추가 0', '제외', 'O1'); }), '같은 정산서가 또 등록됐어요', `주문 O1 대조 행은 1줄입니다. 예상 ${wonOr(calc(s, c).expected, '계산 대기')} 그대로.`, [['dupSt', 'st-O1', '같은 주문', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noFee = true; n.adopt = 'review'; K.log(n, '프로그램', '수수료 칸 빈칸 → 예상액 계산 대기', '보류', 'O1'); }), '수수료 칸이 비었어요', '빈 수수료를 0원으로 보면 예상액이 10만 원이 됩니다. 그러지 않고 계산을 멈춥니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.noPay = true; n.adopt = 'review'; K.log(n, '프로그램', '입금액 빈칸 → 실제액 미확인 · 차액 계산 대기', '보류', 'O1'); }), '입금액이 비었어요', '실제액을 모르면 차액도 내지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { K.log(n, '사람', `정산서 원본 확인 → ${n.noFee ? `수수료 ${K.won(FEE)}` : `입금 ${K.won(PAID)}`} 입력`, '보완', 'O1'); n.noFee = false; n.noPay = false; note(n); }), '빈 칸을 채워 차이를 다시 냈어요', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 등록에서 구간 2 조회가 실패합니다', '수수료가 들어 있는 뒤쪽 구간을 못 읽게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.p2 = true; n.refetched++; K.log(n, '프로그램', '구간 2(12/16~31)만 다시 조회 → 수수료 5,000원 · 구간 1은 그대로', '복구', '구간 2'); note(n); });
      return [K.frame(a, '빠진 구간 2만 다시 읽어 차이를 냈어요', `주문 O1 최신 내역으로 예상 ${wonOr(calc(a, c).expected, '계산 대기')}, 차액 ${wonOr(calc(a, c).gap, '계산 대기')}.`, calc(a, c).gap > 0 ? [['gap', 'gate', '증빙 확인', 'wait']] : [])]; }
    return [];
  },
  facts(s, c) {
    const k = calc(s, c), on = s.moved;
    return { expected: !s.bars ? '-' : k.expected == null ? '계산 대기' : k.expected, actual: !s.real ? '-' : k.actual == null ? '미확인' : k.actual, gap: !on ? '-' : k.gap == null ? '계산 대기' : k.gap,
      expectedTxt: !s.bars ? '-' : wonOr(k.expected, '계산 대기'), actualTxt: !s.real ? '-' : wonOr(k.actual, '미확인'), gapTxt: !on ? '-' : wonOr(k.gap, '계산 대기'),
      unexplained: on && k.gap > 0 ? k.gap : 0, rows: s.reg ? 1 : 0, expenseBooked: 0, refetched: s.refetched, adopt: { none: '-', review: '검토 대기', adopted: '채택', rejected: '채택 취소' }[s.adopt] };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.reg ? '정산서 등록 전입니다.' : `예상 ${f.expectedTxt}, 실제 ${f.actualTxt}, 차액 ${f.gapTxt}. 비용 처리 0건.`; },
  render(s, c) {
    const k = calc(s, c);
    const stRow = K.doc({ fid: 'st-O1', title: '정산 행 O1', small: true, tag: '판매처', lines: [['매출', K.won(SALE)], ['환불', K.won(c.refund)], ['수수료', !s.reg ? K.won(FEE) : k.fee == null ? '' : K.won(FEE), s.reg && k.fee == null ? 'miss' : '']], foot: s.reg && !s.p2 ? '구간 2 못 읽음' : '' });
    const payRow = K.doc({ fid: 'pay-O1', title: '입금 행 O1', small: true, tag: '통장', lines: [['입금', s.noPay ? '' : K.won(PAID), s.noPay ? 'miss' : '']] });
    const src = K.rowsOf(K.tray('판매처 정산서', !s.reg ? stRow : (s.dup ? K.tag({ fid: 'dupSt', text: '같은 정산서', sub: `${s.dup}번 더 · 제외`, tone: 'dim' }) : ''), { empty: '대조표로 옮김' }), K.tray('입금 내역', !s.reg ? payRow : '', { empty: '대조표로 옮김' }));
    const pair = K.tray('대조표 · 주문 O1', s.reg ? stRow + payRow : '', { grid: true, count: s.reg ? 1 : 0, unit: '줄', empty: '등록 전' });
    const rows = [{ label: '매출', bars: s.bars ? [{ fid: 'bar-sale', from: 0, to: SALE, text: '매출 10만' }] : [] }];
    if (s.bars) rows.push({ label: '공제', bars: [...(c.refund ? [{ fid: 'bar-ref', from: SALE - c.refund, to: SALE, text: '환불', tone: 'wait' }] : []), k.fee == null ? { fid: 'bar-fee', from: SALE - c.refund - FEE, to: SALE - c.refund, text: '수수료 ?', tone: 'stop', dashed: true } : { fid: 'bar-fee', from: SALE - c.refund - FEE, to: SALE - c.refund, text: '수수료', tone: 'bad' }] },
      { label: '예상', bars: k.expected == null ? [] : [{ fid: 'bar-exp', from: 0, to: k.expected, text: K.won(k.expected), tone: 'info' }] });
    if (s.real) rows.push({ label: '실제', bars: [...(k.actual == null ? [] : [{ fid: 'bar-real', from: 0, to: PAID, text: K.won(PAID), tone: 'ok' }]), ...(k.gap > 0 && !s.moved ? [{ fid: 'gap', from: PAID, to: k.expected, text: K.num(k.gap), tone: 'bad' }] : [])] });
    const bars = K.timeline({ start: 0, end: SALE, tick: 25000, fmt: (m) => K.num(m / 10000) + '만', cap: '주문 O1 금액 막대', rows });
    const cause = K.tray('원인 확인 칸', s.moved && k.gap > 0 ? K.tag({ fid: 'gap', text: K.won(k.gap), sub: '원인 미확인', tone: 'bad', big: true }) : '', { tone: s.moved && k.gap > 0 ? 'bad' : '', empty: !s.moved ? '아직 없음' : k.gap == null ? '차액 계산 대기' : k.gap < 0 ? `초과 입금 ${K.won(-k.gap)} — 확인 필요` : '설명 안 된 차액 없음' });
    const g = K.gate({ who: '담당자', state: s.adopt === 'review' ? 'wait' : s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'off', label: s.moved && k.gap == null ? '값이 빠져 판정 보류' : s.adopt === 'review' ? '공제 내역과 판매처 증빙으로 원인 판정' : s.adopt === 'adopted' ? '채택 · 차액은 원인 미확인으로 유지' : undefined });
    const book = K.tray('비용 처리', '', { count: 0, empty: '0건 — 미확인 차액은 비용으로 넘기지 않음' });
    return K.cols(K.rowsOf(src, pair), K.rowsOf(bars, s.failNext ? K.note('시험 중: 다음 등록에서 구간 2 조회 실패', 'stop') : ''), K.rowsOf(cause, g, book));
  },
  manual() { return { before: [{ n: 1, what: '판매처 정산서를 내려받아 열기' }, { n: 1, what: '통장 입금 내역에서 같은 주문 찾기' }, { n: 1, what: '매출에서 수수료·환불을 계산기로 빼기' }, { n: 1, what: '차액 이유를 추측해 적기' }], after: [{ n: 1, what: '공제 내역·증빙 보고 원인 판정' }], note: '교육용 가정: 주문번호 맞추기와 예상액·차액 계산은 프로그램이 하고, 사람은 차이 원인만 판정합니다.' }; },
};
