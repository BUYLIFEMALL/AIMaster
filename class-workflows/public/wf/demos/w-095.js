// W-095 강의료 입금 대조 — 강의 L1 청구 50만 · 확인된 입금 P1 30만 → 눈금 5칸 중 3칸 · 남은 2칸 20만이 미정산표로 (부분 입금 1건)
/* 설계
 (가) 작업물과 통: 청구서 bill-L1(50만)·L2(40만, 이미 완료) · 입금표 pay-P1(30만)·pay-P2(20만, 조건) · 10만 원 동전 p1-1~3·p2-1~2(입금함 → L1 눈금)
     · 빈 눈금 gap-4·gap-5(L1 눈금 → 미정산표) · 미정산표(강의별 청구·입금·미수) · 담당자 관문
 (나) ① 청구서가 펼쳐지고 pay-P1 → bill-L1 연결선(입금자 “가상교육원 회계” ↔ 청구처 “가상 교육원”, 참조번호 L1)
     ② p1-1~3 이 입금함 → L1 눈금 5칸 중 3칸으로 이동, 나머지 gap-4·gap-5 는 빈 칸
     ③ gap-4·gap-5 가 미정산표 칸으로 이동, bill-L1 → 미정산표 “차이 20만 원” 선(맞지 않는 두 칸 연결)
 (다) conds p2: 추가 입금 P2 20만 도착(입금자명 다름) → 담당자가 참조번호 대조(approve) → 잔액 0·정산 완료
 (라) 기본 start → 반영 30만·미수 20만·부분 입금 1 / p2+approve → 미수 0·정산 완료 / again(P1 다시) → 30만·20만 / missing(P1 금액 빈칸) → 반영 0·미수 확인 필요
     / p2+reject → P2 미확인 입금, 미수 20만 / unknown+start → 결과 미상 → lookup(P1 반영 내역 먼저 읽기) → 30만·20만 / edge = 같은 P1 두 번 → 30만·20만
     원고 밖 숫자: 이미 끝난 강의 L2 40만(“해당 강의만 다시 계산”을 보이려고) · 입금자명 꼴
*/
import * as K from '../kit.js';

const BILL = 500000, UNIT = 100000;
const DEP = { P1: { amt: 300000, who: '가상교육원 회계', ref: 'L1' }, P2: { amt: 200000, who: '가상 교육원(2차)', ref: '' } };
const reflected = (s) => s.linked.reduce((t, id) => t + (id === 'P1' && s.noAmt ? 0 : DEP[id].amt), 0);
const outOf = (s) => s.unknown || s.noAmt ? null : BILL - reflected(s);
const man = (n) => n == null ? '확인 필요' : `${K.num(n / 10000)}만 원`;

export const def = {
  id: 'W-095',
  ask: '50만 원을 청구했는데 30만 원만 들어왔다면, 이 강의는 정산이 끝난 걸까요?',
  hint: '“가상 입금 내역 불러오기”를 누르면 강의별 청구서와 입금표가 맞춰집니다.',
  cond0: { p2: false },
  conds: [{ key: 'p2', type: 'toggle', label: '추가 입금 P2 20만 원 도착(입금자명 다름)' }],
  metrics: [['billed', 'L1 청구', '원'], ['reflected', '반영 입금', '원'], ['outstanding', '미수 잔액', '원'], ['partial', '부분 입금', '건'], ['dupIgnored', '중복 제외', '번'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '가상 입금 내역 불러오기' },
    { key: 'approve', role: 'human', label: (s) => s.pending.length ? '입금자명·참조번호 대조 → P2를 L1에 연결' : '미정산표 검토 확인(채택)', tone: 'ok' },
    { key: 'reject', role: 'human', label: (s) => s.pending.length ? '참조번호가 안 맞아 P2 연결 반려' : '미정산표 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '근거를 다시 붙여 검토 요청' },
    { key: 'fill', role: 'fix', label: '통장 원본 보고 P1 금액 입력' },
    { key: 'lookup', role: 'fix', label: '입금 번호 P1의 반영 내역 먼저 읽기' },
    { key: 'again', role: 'test', label: '같은 입금 P1 다시 넣기' },
    { key: 'missing', role: 'test', label: 'P1 입금 금액 칸 비우기' },
    { key: 'unknown', role: 'test', label: '다음 연결 저장 응답 끊기' },
  ],
  script: ['start'],
  init() { return { reg: false, linked: [], pending: [], rejectedP2: false, moved: false, dec: 'none', noAmt: false, unkNext: false, unknown: false, dupIgnored: 0, log: [], clock: 11 * 60 }; },
  can(s, key) {
    return ({ start: !s.reg, approve: s.moved && !s.unknown && !s.noAmt && (s.pending.length > 0 || s.dec === 'review'), reject: s.moved && !s.unknown && (s.pending.length > 0 || s.dec === 'review'), revise: s.dec === 'rejected', fill: s.noAmt, lookup: s.unknown,
      again: s.reg, missing: s.moved && !s.noAmt && !s.unknown, unknown: !s.reg && !s.unkNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.reg = true; K.log(n, '프로그램', `입금 ${c.p2 ? 2 : 1}건 등록 · P1 입금자 “${DEP.P1.who}” ↔ 청구처 가상 교육원(참조 L1)`, '대조', 'P1'); if (c.p2) { n.pending = ['P2']; K.log(n, '프로그램', 'P2 입금자명 다름 · 참조번호 없음 → 담당자 대조 대기', '보류', 'P2'); } });
      const b = K.step(a, (n) => { if (n.unkNext) { n.unkNext = false; n.unknown = true; K.log(n, '프로그램', 'P1 → L1 연결 저장 응답 없음', '미상', 'P1'); return; } n.linked = ['P1']; K.log(n, '프로그램', `P1 ${man(DEP.P1.amt)} → L1 반영 (눈금 3/5칸)`, '반영', 'P1'); });
      const z = K.step(b, (n) => { n.moved = true; n.dec = n.unknown ? 'none' : 'review'; K.log(n, '프로그램', n.unknown ? 'L1 미수 잔액 계산 대기 — 반영 여부 미상' : `L1 미수 ${man(outOf(n))} → 미정산표`, n.unknown ? '대기' : '갱신', 'L1'); });
      return [
        K.frame(a, '① 청구서가 펼쳐지고 입금자와 청구처가 이어졌어요', '입금자명은 “가상교육원 회계”, 청구처는 “가상 교육원”. 이름이 달라도 참조번호 L1로 맞춥니다.', [['pay-P1', 'bill-L1', '참조번호 L1', 'ok']]),
        K.frame(b, b.unknown ? '② 연결을 저장했는지 알 수 없어요' : '② 30만 원 입금표가 50만 원 눈금 중 세 칸을 채웠어요', b.unknown ? '다시 넣기 전에 입금 번호의 반영 내역부터 읽어야 합니다. 두 번 더하면 미수가 틀립니다.' : '한 칸은 10만 원입니다. 들어온 만큼만 채우고 나머지는 비워 둡니다.'),
        K.frame(z, z.unknown ? '③ 미정산표는 “확인 필요”로 둬요' : `③ 남은 두 칸이 미정산표에 ${man(outOf(z))}으로 옮겨졌어요`, z.unknown ? '반영 여부를 모를 때는 미수를 50만이나 20만으로 정하지 않습니다.' : '일부만 들어온 강의는 정산 완료가 아니라 “부분 입금”입니다.', z.unknown ? [] : [['bill-L1', 'unpaid', `차이 ${man(outOf(z))}`, 'bad']]),
      ];
    }
    if (key === 'approve') { if (s.pending.length) { const a = K.step(s, (n) => { n.pending = []; n.linked.push('P2'); n.dec = 'adopted'; K.log(n, '사람', 'P2 입금자 “가상 교육원(2차)” · 금액 20만 · 강의 L1 청구와 대조 → 연결', '승인', 'P2'); K.log(n, '프로그램', `L1 반영 ${man(reflected(n))} · 미수 ${man(outOf(n))}`, '갱신', 'L1'); });
        return [K.frame(a, 'P2가 L1에 연결돼 정산 완료됐어요', `반영 ${man(reflected(a))}, 미수 ${man(outOf(a))}. 남은 두 칸이 채워졌습니다.`, [['pay-P2', 'bill-L1', '담당자 대조', 'ok']])]; }
      return [K.frame(K.step(s, (n) => { n.dec = 'adopted'; K.log(n, '사람', `미정산표 검토 — L1 부분 입금 · 미수 ${man(outOf(n))} 확인`, '채택', 'L1'); }), '담당자가 미정산표를 채택했어요', `L1은 미수 ${man(outOf(s))}로 남습니다. 정산 완료로 바꾸지 않습니다.`)]; }
    if (key === 'reject') { if (s.pending.length) return [K.frame(K.step(s, (n) => { n.pending = []; n.rejectedP2 = true; n.dec = 'rejected'; K.log(n, '사람', 'P2 참조번호 확인 안 됨 — L1 연결 반려 · 미확인 입금으로', '반려', 'P2'); }), 'P2 연결 반려 — L1은 여전히 부분 입금', `P2는 미확인 입금 칸에 남고, L1 미수 ${man(outOf(s))}는 그대로입니다.`)];
      return [K.frame(K.step(s, (n) => { n.dec = 'rejected'; K.log(n, '사람', '미정산표 채택 취소 — 표는 보존', '반려', 'L1'); }), '채택 취소 — 미정산표는 남아 있어요', '입금 반영과 미수 숫자는 지우지 않습니다.')]; }
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.dec = 'review'; if (n.rejectedP2) { n.rejectedP2 = false; n.pending = ['P2']; } K.log(n, '프로그램', '근거 다시 첨부 → 검토 대기', '대기', 'L1'); }), '다시 검토를 기다려요', '이전 판단은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dupIgnored++; K.log(n, '프로그램', '입금 번호 P1 이미 반영됨 → 다시 더하지 않음', '제외', 'P1'); }), '같은 입금 P1이 또 들어왔어요', `입금 번호로 확인해 한 번만 반영합니다. 반영 ${man(reflected(s))}, 미수 ${man(outOf(s))}.`, [['dupP1', 'pay-P1', '같은 번호', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noAmt = true; n.dec = 'none'; K.log(n, '프로그램', 'P1 금액 빈칸 → 반영 보류 · L1 미수 확인 필요', '보류', 'P1'); }), 'P1 입금 금액이 비었어요', '빈 금액을 0원이나 50만 원으로 보지 않습니다. 미수는 “확인 필요”.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noAmt = false; n.dec = 'review'; K.log(n, '사람', `통장 원본 확인 → P1 ${man(DEP.P1.amt)} 입력`, '보완', 'P1'); }), 'P1 금액을 채워 다시 계산했어요', `L1 미수 ${man(BILL - DEP.P1.amt - (s.linked.includes('P2') ? DEP.P2.amt : 0))}.`)];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 연결 저장 응답이 끊깁니다', 'P1을 L1에 연결하는 순간 결과가 “미상”이 됩니다.')];
    if (key === 'lookup') { const a = K.step(s, (n) => { n.unknown = false; n.linked = ['P1']; n.dec = 'review'; K.log(n, '프로그램', '입금 번호 P1 반영 내역 조회 → L1에 1번 반영돼 있음', '조회', 'P1'); K.log(n, '프로그램', `L1 잔액만 다시 계산 → 미수 ${man(outOf(n))} (L2는 그대로)`, '복구', 'L1'); });
      return [K.frame(a, '반영 내역을 먼저 읽고 L1만 다시 계산했어요', `이미 저장돼 있어 다시 넣지 않았습니다. 반영 ${man(reflected(a))}, 미수 ${man(outOf(a))}.`, [['bill-L1', 'unpaid', `차이 ${man(outOf(a))}`, 'bad']])]; }
    return [];
  },
  facts(s) {
    const r = reflected(s), o = outOf(s);
    return { billed: BILL, reflected: s.unknown ? 0 : r, outstanding: !s.reg ? BILL : o == null ? '확인 필요' : o, partial: o != null && o > 0 && r > 0 ? 1 : 0, dupIgnored: s.dupIgnored,
      status: !s.reg ? '-' : s.unknown ? '결과 미상' : s.noAmt ? '보류' : o === 0 ? '정산 완료' : r > 0 ? '부분 입금' : '미입금' };
  },
  observe(s) { const f = def.facts(s); return !s.reg ? 'L1 50만 원 청구, 입금 내역을 아직 불러오지 않았습니다.' : `L1 반영 ${man(f.reflected)}, 미수 ${typeof f.outstanding === 'number' ? man(f.outstanding) : f.outstanding}. 상태: ${f.status}.`; },
  render(s) {
    const f = def.facts(s), o = outOf(s);
    const coin = (id, k, tone) => K.tag({ fid: `${id.toLowerCase()}-${k}`, text: '10만', sub: id, tone });
    const coins = (id) => Array.from({ length: DEP[id].amt / UNIT }, (_, i) => i + 1);
    const inGauge = (id) => s.linked.includes(id) && !(id === 'P1' && s.noAmt);
    const bills = K.rowsOf(K.sheet({ fid: 'bill-L1', title: '청구서 L1', tag: f.status === '정산 완료' ? '정산 완료' : s.reg ? f.status : '청구', tone: f.status === '정산 완료' ? 'ok' : s.reg ? 'stop' : '', rows: [['청구처', '가상 교육원'], ['참조번호', 'L1']], total: man(BILL), totalLabel: '청구액' }),
      K.doc({ title: '청구서 L2', small: true, tag: '정산 완료', tone: 'ok', lines: [['청구·입금', '40만 원 · 40만 원']], foot: '이번 계산에서 다시 보지 않음' }));
    const dep = (id) => K.doc({ fid: 'pay-' + id, title: `입금 ${id}`, small: true, tag: s.unknown && id === 'P1' ? '저장 미상' : inGauge(id) ? '반영' : s.pending.includes(id) ? '대조 대기' : id === 'P2' && s.rejectedP2 ? '미확인 입금' : '확인됨', tone: s.pending.includes(id) || (s.unknown && id === 'P1') ? 'stop' : id === 'P2' && s.rejectedP2 ? 'dim' : 'ok',
      lines: [['입금자', DEP[id].who], ['금액', id === 'P1' && s.noAmt ? '' : man(DEP[id].amt), id === 'P1' && s.noAmt ? 'miss' : '']] }) + (inGauge(id) || (id === 'P1' && s.noAmt) ? '' : coins(id).map((k) => coin(id, k, s.unknown ? 'stop' : '')).join(''));
    const ids = ['P1', ...(s.pending.includes('P2') || s.linked.includes('P2') || s.rejectedP2 ? ['P2'] : [])];
    const inbox = K.tray('입금함', s.reg ? ids.map(dep).join('') + (s.dupIgnored ? K.tag({ fid: 'dupP1', text: 'P1 다시', sub: `${s.dupIgnored}번 · 제외`, tone: 'dim' }) : '') : '', { count: s.reg ? ids.length : 0, grid: true, empty: '아직 불러오지 않음' });
    const filled = [...(inGauge('P1') ? coins('P1').map((k) => coin('P1', k, 'ok')) : []), ...(inGauge('P2') ? coins('P2').map((k) => coin('P2', k, 'ok')) : [])], gaps = Array.from({ length: 5 - filled.length }, (_, i) => filled.length + i + 1);
    const slot = (k) => K.tag({ fid: 'gap-' + k, text: '빈 칸', sub: `${k}번째 10만`, tone: 'dim' });
    const gauge = K.tray('L1 눈금 (10만 원 × 5칸)', filled.join('') + (s.moved && o != null ? '' : gaps.map(slot).join('')), { row: true, count: filled.length, unit: '칸', tone: o === 0 ? 'ok' : '' });
    const unpaid = K.tray('미정산으로 옮긴 칸', s.moved && o ? gaps.map(slot).join('') : '', { id: 'unpaid', row: true, tone: s.moved && o ? 'bad' : '', count: s.moved && o != null ? o / UNIT : 0, unit: '칸', empty: !s.moved ? '아직 없음' : o == null ? '미수 확인 필요' : '남은 칸 없음' });
    const table = K.table({ cap: '미정산표', cols: ['강의', '청구', '입금', '미수'], rows: [{ tone: o === 0 ? 'ok' : s.moved ? 'stop' : '', cells: ['L1', '50만', s.moved ? (s.unknown ? '?' : man(reflected(s)).replace(' 원', '')) : '-', s.moved ? (o == null ? K.h(K.chip('확인 필요', 'stop')) : o === 0 ? K.h(K.chip('완료', 'ok')) : man(o).replace(' 원', '')) : '-'] }, { tone: 'ok', cells: ['L2', '40만', '40만', K.h(K.chip('완료', 'ok'))] }] });
    const g = K.gate({ who: '담당자', state: s.pending.length || s.dec === 'review' ? 'wait' : s.dec === 'adopted' ? 'ok' : s.dec === 'rejected' ? 'no' : 'off', label: s.pending.length ? 'P2 입금자명과 L1 참조번호 대조' : s.unknown ? '반영 내역 조회 전 — 판단 보류' : s.dec === 'review' ? '부분 입금 확인 후 표 채택' : undefined });
    return K.cols(bills, K.rowsOf(inbox, gauge, s.unkNext ? K.note('시험 중: 다음 저장 응답 끊김', 'stop') : ''), K.rowsOf(unpaid, table, g));
  },
  manual(c) { return { before: [{ n: c.p2 ? 2 : 1, what: '통장 입금 내역을 보고 어느 강의인지 추측' }, { n: 1, what: '청구 목록과 금액 비교' }, { n: 1, what: '미수금을 계산해 표에 적기' }], after: [...(c.p2 ? [{ n: 1, what: '이름이 다른 입금의 참조번호 대조' }] : []), { n: 1, what: '미정산표 확인' }], note: '교육용 가정: 참조번호 맞추기와 잔액 계산은 프로그램이 하고, 사람은 이름이 다른 입금 대조와 표 확인만 합니다.' }; },
};
