// W-063 재고 부족과 발주 준비 — 현재 10 − 예약 7 = 가용 3 → + 승인 입고 P-1 2개 = 예상 5 → 목표 8까지 3개 → 발주 요청 초안 3개(실제 주문 0)
// 설계
// (가) 작업물: 선반 10칸(u-1~u-10, 예약 잠금 칩) · 예약 목록 · 승인 입고 예정표(P-1) · 들어올 칸 in-1~in-N(점선 대기 칩)
//      · 예상 수량 통 + 목표선 막대 · 목표까지 빈칸 g-1~g-k · 발주 요청 초안 통 · 검토 관문
// (나) ① 선반 10칸 중 u-1~u-7 이 “예약 잠금”으로 바뀌고 가용 3
//      ② in-1·in-2 가 입고 예정표 옆 “들어올 칸”에서 “예상 수량” 통으로 이동 → 예상 5, 목표까지 빈칸 g-1~g-3 이 생김
//      ③ g-1~g-3 이 발주 요청 초안 통으로 이동 → 초안 3개, 검토 대기(실제 주문 0)
// (다) 직접 바꿔 보기: reserved 4 → 가용 6, 예상 8, 초안 0 / inbound 범위도 바꿀 수 있음
// (라) 기본 start·approve → 가용 3·예상 5·초안 3·주문 0 / again → 초안 1건 유지 / missing(예약 수량 빈칸) → 미정·보류
//      reject → 초안 보존·주문 0 / fail(예약 조회 실패)·start → 보류 → retry 같은 기준 시각 재대조 → 3·5·3
//      edge(같은 입고 번호 P-1 다시 넣기) → 예상 5·초안 3 그대로
import * as K from '../kit.js';

const STOCK = 10, TARGET = 8, BASE = '09:00';
const calc = (s, c) => {
  if (!s.resOk || s.noRes) return null;
  const avail = Math.max(0, STOCK - c.reserved), expected = avail + c.inbound;     // 입고는 번호 P-1 하나로만 센다
  return { avail, expected, draft: Math.max(0, TARGET - expected) };
};

export const def = {
  id: 'W-063',
  ask: '선반에 10개가 있으면, 지금 새로 주문할 필요가 없을까요?',
  hint: '“재고 갱신 받기”를 누르면 선반·예약·입고 예정을 함께 봅니다.',
  cond0: { reserved: 7, inbound: 2 },
  conds: [
    { key: 'reserved', type: 'range', label: '예약 수량', min: 0, max: 10, step: 1, unit: '개' },
    { key: 'inbound', type: 'range', label: '승인 입고 예정 P-1', min: 0, max: 5, step: 1, unit: '개' },
  ],
  metrics: [['avail', '현재 가용', '개'], ['expected', '예상 수량', '개'], ['draft', '발주 초안', '개'], ['drafts', '초안', '건'], ['orders', '실제 주문', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '재고 갱신 받기' },
    { key: 'approve', role: 'human', label: '입고일·예약·필요량 검토 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '초안 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '초안을 고쳐 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: '예약 수량 확인해 넣기' },
    { key: 'retry', role: 'fix', label: `같은 기준 시각(${BASE})으로 다시 대조` },
    { key: 'again', role: 'test', label: '같은 재고 갱신 다시 받기' },
    { key: 'missing', role: 'test', label: '예약 수량 칸 비우기' },
    { key: 'fail', role: 'test', label: '예약 조회가 실패하게 하기' },
    { key: 'edge', role: 'test', label: '같은 입고 번호 P-1 한 번 더 넣기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, failRes: false, resOk: false, noRes: false, dupIn: 0, again: 0, review: 'none', log: [], clock: 539 }; },
  can(s, key, c) {
    const done = s.stage === 3, ok = calc(s, c) != null;
    return ({ start: s.stage === 0, approve: done && ok && s.review === 'wait', reject: done && ok && s.review === 'wait', revise: s.review === 'no', fill: s.noRes,
      retry: done && !s.resOk, again: done, missing: done && s.resOk && !s.noRes, fail: s.stage === 0 && !s.failRes, edge: done && ok })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const r = calc(n, c); n.review = r ? 'wait' : 'none';
      K.log(n, '프로그램', r ? `목표 ${TARGET} − 예상 ${r.expected} = 발주 초안 ${r.draft}개 · 검토 대기` : '예약을 몰라 부족량 결정 보류', r ? '대기' : '보류', '품목 A'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; n.resOk = !n.failRes; K.log(n, '프로그램', `기준 ${BASE} 재고 ${STOCK}개 읽음`, '접수', '품목 A');
        K.log(n, '프로그램', n.resOk ? `예약 ${c.reserved}개 잠금 → 가용 ${calc(n, c).avail}개` : '예약 조회 실패 — 잠글 수 없음', n.resOk ? '대조' : '실패', '예약'); });
      const b = K.step(a, (n) => { n.stage = 2; if (n.resOk) K.log(n, '프로그램', `승인 입고 P-1 ${c.inbound}개 더함 → 예상 ${calc(n, c).expected}개`, '계산', 'P-1'); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); });
      const r = calc(z, c);
      if (!r) return [K.frame(a, `① 선반 ${STOCK}칸을 읽었는데 예약을 못 불러왔어요`, '예약을 0개로 치면 남는 게 많아 보입니다. 짐작하지 않습니다.', [['res', 'shelf', '조회 실패', 'bad']]), K.frame(b, '② 입고 예정은 더하지 않고 멈췄어요', '가용 수량을 모르면 예상 수량도 정할 수 없습니다.'), K.frame(z, '③ 부족량 결정 보류 — 발주 초안 0', `같은 기준 시각(${BASE})의 재고와 예약을 다시 맞춰야 합니다.`)];
      return [
        K.frame(a, `① 선반 ${STOCK}칸 중 예약 ${c.reserved}칸이 잠겼어요`, `예약된 것은 팔 수 없습니다. 가용 ${r.avail}개.`, [['res', 'shelf', '예약 잠금', 'stop']]),
        K.frame(b, `② 입고 예정 ${c.inbound}칸을 점선으로 더해 예상 ${r.expected}개`, '승인된 입고만 셉니다. 아직 도착한 것은 아닙니다.', [['inlist', 'exp', '승인 입고 P-1', 'wait']]),
        K.frame(z, `③ 목표 ${TARGET}까지 빈 ${r.draft}칸이 발주 요청서로`, r.draft ? '요청서는 초안입니다. 실제 주문은 0건입니다.' : '목표를 채워 발주할 것이 없습니다.', [['gap', 'gate', '검토 대기', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.review = 'ok'; K.log(n, '사람', `입고일·예약 유효성 확인 → 초안 ${calc(n, c).draft}개 확인`, '확인', '요청서'); }), '검토 확인 — 발주 요청 초안 준비 끝', '실제 주문은 사람이 따로 넣습니다. 여기서 나간 주문 0건.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.review = 'no'; K.log(n, '사람', '발주 초안 반려 — 초안 보존', '반려', '요청서'); }), '초안을 반려했어요', '초안은 남고 주문은 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '고친 초안 — 이전 검토 쓰지 않음', '대기', '요청서'); settle(n); }), '고친 초안이 다시 검토를 기다려요', '최신 초안만 봅니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '같은 기준 시각 재고 갱신 재전달 → 기존 초안에 묶음', '제외', '품목 A'); }), '같은 재고 갱신이 또 왔어요', '같은 기준 시각이라 초안을 새로 만들지 않습니다. 초안 1건 그대로.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.dupIn++; K.log(n, '프로그램', '입고 예정 P-1 재등록 → 이미 센 번호라 제외', '제외', 'P-1'); }), '같은 입고 번호 P-1이 또 들어왔어요', `번호가 같으면 한 번만 셉니다. 예상 ${calc(s, c).expected}개, 초안 ${calc(s, c).draft}개 그대로.`, [['inlist', 'exp', '이미 센 번호', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noRes = true; K.log(n, '프로그램', '예약 수량 빈칸 → 0개로 보지 않음', '보류', '예약'); settle(n); }), '예약 수량이 비었어요', '빈칸을 0으로 치면 발주가 빠집니다. 부족량 결정 보류.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noRes = false; K.log(n, '사람', `예약 ${c.reserved}개 확인해 입력`, '보완', '예약'); settle(n); }), '예약 수량을 넣어 다시 계산했어요', '확인한 값으로만 계산합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failRes = true; }), '시험: 예약 조회가 실패합니다', '재고는 읽히지만 예약은 못 불러옵니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.resOk = true; n.failRes = false; K.log(n, '프로그램', `기준 ${BASE} 재고 ${STOCK}개·예약 ${c.reserved}개 다시 대조`, '복구', '예약'); settle(n); }), `같은 기준 시각 ${BASE}으로 다시 맞췄어요`, '다른 시각의 재고와 섞지 않습니다.', [['res', 'shelf', '같은 기준 시각', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), st = s.stage;
    return { avail: st < 1 ? '-' : r ? r.avail : '미정', expected: st < 2 ? '-' : r ? r.expected : '미정', draft: st < 3 ? '-' : r ? r.draft : '미정', drafts: st === 3 && r ? 1 : 0, orders: 0,
      status: st === 0 ? '-' : st < 3 ? '계산 중' : !r ? '보류' : { wait: '검토 대기', ok: '검토 확인', no: '반려' }[s.review] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (s.stage === 0) return `재고 갱신 전입니다. 선반 ${STOCK}개.`;
    if (f.status === '보류') return '예약을 확인하지 못해 부족량 결정을 보류했습니다. 발주 초안 0.';
    return `가용 ${f.avail}개, 예상 ${f.expected}개, 발주 초안 ${f.draft}개. 실제 주문 0건.`;
  },
  render(s, c) {
    const st = s.stage, r = calc(s, c), lock = st >= 1 && r;
    const units = Array.from({ length: STOCK }, (_, i) => i + 1).map((u) => K.tag({ fid: 'u-' + u, text: 'A', big: true, tone: !st ? '' : !r ? 'wait' : u <= c.reserved ? 'stop' : 'ok', sub: !st ? '선반 ' + u : !r ? '예약 미확인' : u <= c.reserved ? '예약 잠금' : '가용' })).join('');
    const shelf = K.tray(`선반 · 품목 A (기준 ${BASE})`, units, { count: lock ? r.avail : STOCK, unit: lock ? '개 가용' : '개', row: true, id: 'shelf' });
    const res = K.table({ cap: '예약 목록', id: 'res', cols: ['예약', '수량', '상태'], empty: '아직 조회 전', rows: st ? [{ tone: s.resOk && !s.noRes ? '' : 'bad', cells: ['예약 합계', s.noRes ? '빈칸' : s.resOk ? c.reserved + '개' : '?', s.noRes ? '보완 대기' : s.resOk ? '조회 성공' : '조회 실패'] }] : [] });
    const inl = K.table({ cap: '승인 입고 예정표', id: 'inlist', cols: ['번호', '수량', '상태'], rows: [{ cells: ['P-1', c.inbound + '개', K.h(K.chip('승인', 'ok'))] }].concat(Array.from({ length: s.dupIn }, () => ({ tone: 'dim', cells: ['P-1', c.inbound + '개', '같은 번호 제외'] }))) });
    const ins = Array.from({ length: c.inbound }, (_, i) => K.tag({ fid: 'in-' + (i + 1), text: 'A', sub: 'P-1 입고 예정', tone: 'wait' })).join('');
    const moved = st >= 2 && r;
    const coming = K.tray('들어올 칸', moved ? '' : ins, { count: moved ? 0 : c.inbound, unit: '개', row: true, empty: moved ? '예상 수량에 더함' : '없음' });
    const exp = K.tray('예상 수량', moved ? K.big('가용 + 입고', `${r.avail} + ${c.inbound}`) + ins : '', { count: moved ? r.expected : 0, unit: '개', row: true, id: 'exp', tone: moved ? 'wait' : '', empty: st >= 2 ? '가용을 몰라 계산 안 함' : '아직 계산 전' });
    const meter = K.meter({ id: 'meter', label: '예상 수량과 목표선', value: moved ? r.expected : 0, max: 10, mark: TARGET, markText: '목표 ' + TARGET, unit: '개', text: moved ? `${r.expected}개 / 목표 ${TARGET}개` : `목표 ${TARGET}개` });
    const gaps = moved ? Array.from({ length: r.draft }, (_, i) => K.tag({ fid: 'g-' + (i + 1), text: '빈칸', sub: '목표까지', tone: 'stop' })).join('') : '';
    const gapT = K.tray('목표선까지 빈칸', st === 2 ? gaps : '', { count: st === 2 && r ? r.draft : 0, unit: '칸', row: true, empty: st >= 3 && r ? '요청서로 옮김' : '없음' });
    const req = K.tray(`발주 요청 초안 · 실제 주문 0`, st === 3 && r ? gaps + (r.draft ? K.note(`품목 A ${r.draft}개 요청 (초안)`) : '') : '', { count: st === 3 && r ? r.draft : 0, unit: '개', row: true, id: 'gap', tone: st === 3 ? (r ? (s.review === 'no' ? 'bad' : s.review === 'ok' ? 'ok' : 'wait') : 'stop') : '', empty: st === 3 && !r ? '보류 — 계산 안 함' : st === 3 ? '발주할 것 없음' : '아직 없음' });
    const g = K.gate({ who: '구매 담당자', state: st < 3 || !r ? 'off' : { wait: 'wait', ok: 'ok', no: 'no' }[s.review], label: st === 3 && !r ? '보류 — 검토할 초안 없음' : s.review === 'wait' ? '입고일·예약·필요량 검토' : s.review === 'ok' ? '검토 확인 — 주문은 사람이 따로' : undefined });
    return K.cols(K.rowsOf(shelf, res), K.rowsOf(inl, coming, exp, meter, gapT), K.rowsOf(req, g, s.failRes && !st ? K.note('시험 중: 예약 조회가 실패함', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '선반 세어 재고 적기' }, { n: 1, what: '예약 장부 열어 빼기' }, { n: 1, what: '입고 예정 메일 찾아 더하기' }, { n: 1, what: '목표와 비교해 부족량 계산' }, { n: 1, what: '발주 요청서 새로 쓰기' }], after: [{ n: 1, what: '입고일·예약·필요량 검토 확인' }], note: '교육용 가정: 세 장부를 같은 기준 시각으로 맞추고 빼고 더하는 일은 프로그램이, 검토는 사람이 한 번 합니다.' }; },
};
