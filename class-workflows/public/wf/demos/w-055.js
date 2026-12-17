// W-055 반품 접수와 회수 준비 — 주문 3개 중 2개 반품 완료 → 추가 요청 2개 → 남은 칸 1개에 1개만 들어가고 1개 초과 → 확인 필요 · 회수 요청서 발행 멈춤
// 설계 (규칙 사례 · AI 없음)
// (가) 작업물: 상품 i1~i3(주문 칸 → 반품 완료 선반) · 이번 요청 r1~rN(요청 접수함 → 남은 칸 / 바깥 초과 칸) · 확인 필요 목록 행 · 가상 회수 요청서 pick(RT-1)
// (나) ① i1·i2 가 주문 칸에서 반품 완료 선반으로 이동(i3 만 남음)
//      ② r1 은 남은 칸으로, r2 는 남은 칸 밖 “초과” 칸으로 이동
//      ③ 확인 필요 목록에 “요청 2 > 가능 1” 행이 생기고 회수 요청서 자리는 “발행 멈춤”
// (다) conds: req(이번 추가 요청 수 1~3) — 1이면 초과 0, 담당자 확인 뒤 요청서 1장 · hist(이전 반품 이력 있음) — 끄면 가능 수량 보류(3으로 두지 않음)
// (라) 기본 start: 가능 1·초과 1·회수 0 / req 1 → approve: 요청서 1 / 실패: 저장 결과 미상 → lookup(번호·잔량 대조) → retry 미생성분만 1장
import * as K from '../kit.js';

const ORDER = 3, PREV = 2;
const availOf = (c) => c.hist ? ORDER - PREV : null;
const reqOf = (s, c) => s.noQty ? null : s.fixReq != null ? s.fixReq : c.req;
const overOf = (s, c) => { const a = availOf(c), r = reqOf(s, c); return a == null || r == null ? 0 : Math.max(0, r - a); };
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · over · review · done · rejected · need · hold · unknown · failed

export const def = {
  id: 'W-055',
  ask: '이미 두 개를 돌려받았는데 두 개를 더 돌려 달라면, 회수 기사님을 불러도 될까요?',
  hint: '“반품 요청 받기”를 누르면 주문 칸의 상품 3개부터 대조합니다.',
  cond0: { req: 2, hist: true },
  conds: [
    { key: 'req', type: 'range', label: '이번 추가 반품 요청', min: 1, max: 3, step: 1, unit: '개' },
    { key: 'hist', type: 'toggle', label: '이전 반품 이력(2개 완료) 있음' },
  ],
  metrics: [['req', '이번 요청', '개'], ['avail', '반품 가능', '개'], ['over', '초과', '개'], ['picks', '회수 요청서', '장'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '반품 요청 받기' },
    { key: 'approve', role: 'human', label: '기존 회수와 중복 아님 확인 → 요청서 발행', tone: 'ok' },
    { key: 'reject', role: 'human', label: '요청 반려(고객에게 다시 확인)', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '고객 확인 뒤 가능 수량으로 정정' },
    { key: 'fill', role: 'fix', label: '요청 수량 확인해 넣기' },
    { key: 'lookup', role: 'fix', label: '요청 번호 RT-1 조회·잔량 대조' },
    { key: 'retry', role: 'fix', label: '미생성 요청서만 다시 만들기' },
    { key: 'again', role: 'test', label: '같은 반품 요청 다시 받기' },
    { key: 'missing', role: 'test', label: '요청 수량 칸 비우기' },
    { key: 'unknown', role: 'test', label: '요청서 저장 중 끊기게 하기' },
  ],
  script: ['start'],
  init() { return { started: false, stage: 0, st: 'none', fixReq: null, noQty: false, unkNext: false, picks: 0, dup: 0, log: [], clock: 11 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'over' || p === 'review', revise: (p === 'over' || p === 'rejected') && availOf(c) > 0, fill: p === 'need', lookup: p === 'unknown', retry: p === 'failed',
      again: s.started, missing: (p === 'over' || p === 'review') && !s.noQty, unknown: p === 'review' && !s.unkNext })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { const a = availOf(c), r = reqOf(n, c);
      n.st = a == null ? 'hold' : r == null ? 'need' : overOf(n, c) ? 'over' : 'review';
      K.log(n, '프로그램', a == null ? '이전 반품 이력 없음 → 가능 수량 보류(3개로 두지 않음)' : r == null ? '요청 수량 빈칸 → 보완 대기' : `가능 ${a}개 − 요청 ${r}개 → ${overOf(n, c) ? `초과 ${overOf(n, c)}개 · 요청서 발행 멈춤` : '초과 없음 · 담당자 확인 대기'}`, n.st === 'review' ? '대기' : '보류', 'R-12'); };
    const save = (n) => { if (n.unkNext) { n.unkNext = false; n.st = 'unknown'; K.log(n, '프로그램', '회수 요청서 RT-1 저장 중 끊김 — 결과 미상', '미상', 'RT-1'); } else { n.picks = 1; n.st = 'done'; K.log(n, '프로그램', `가상 회수 요청서 RT-1 · ${reqOf(n, c)}개 저장`, '생성', 'RT-1'); } };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; K.log(n, '프로그램', `고객 C-12 주문 R-12 반품 요청 ${reqOf(n, c)}개 접수`, '접수', 'R-12');
        K.log(n, '프로그램', c.hist ? `주문 ${ORDER}개 중 반품 완료 ${PREV}개 대조` : '이전 반품 이력 비어 있음', c.hist ? '대조' : '확인 필요', 'R-12'); });
      const b = K.step(a, (n) => { n.stage = 2; }), z = K.step(b, (n) => { n.stage = 3; judge(n); });
      return [
        K.frame(a, c.hist ? `① 주문 상품 ${ORDER}개 중 ${PREV}개가 반품 완료 선반으로 가요` : '① 이전 반품 이력이 비어 있어요', c.hist ? '이미 돌려받은 것을 먼저 치웁니다.' : '몇 개를 돌려받았는지 모르는 상태입니다.'),
        K.frame(b, !c.hist ? '② 남은 칸이 몇 개인지 알 수 없어요' : overOf(b, c) ? `② 남은 ${availOf(c)}칸에 ${reqOf(b, c)}개를 올리니 ${overOf(b, c)}개가 바깥에 남아요` : `② 요청 ${reqOf(b, c)}개가 남은 칸에 들어가요`, '주문량에서 이전 반품을 뺀 만큼만 받을 수 있습니다.', overOf(b, c) ? [['slot', 'outside', '초과', 'stop']] : []),
        K.frame(z, z.st === 'over' ? '③ 확인 필요 목록에 초과 사유가 적히고 요청서 발행이 멈춰요' : z.st === 'hold' ? '③ 가능 수량 보류 — 3개로 짐작하지 않아요' : '③ 담당자 확인을 기다려요', z.st === 'over' ? '회수 확정 0건. 담당자가 수량 정정 여부를 정합니다.' : z.st === 'hold' ? '이력을 확인하기 전에는 요청서를 만들지 않습니다.' : '기존 회수와 겹치지 않는지 확인하면 요청서 1장을 만듭니다.', [['check', 'pick', '발행 전', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { K.log(n, '사람', '기존 회수와 중복 아님 확인 → 발행', '확인', 'R-12'); save(n); }), s.unkNext ? '요청서를 저장하다 끊겼어요 — 결과 미상' : '가상 회수 요청서 1장이 열렸어요', s.unkNext ? '다시 만들기 전에 요청 번호부터 조회합니다.' : '바깥 회수 업체로 보낸 요청은 0건(가상)입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '요청 반려 — 고객에게 수량 다시 확인', '반려', 'R-12'); }), '요청을 반려했어요', '회수 요청서 0장. 접수 기록은 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.fixReq = availOf(c); n.noQty = false; K.log(n, '사람', `고객 확인 → 요청 ${availOf(c)}개로 정정`, '정정', 'R-12'); judge(n); }), `요청을 ${availOf(c)}개로 정정했어요`, '정정한 수량으로 다시 확인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 반품 요청 재전달 → 접수 번호가 같아 새 요청 0건', '제외', 'R-12'); }), '같은 반품 요청이 또 들어왔어요', `요청서는 ${s.picks}장 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noQty = true; judge(n); }), '요청 수량이 비어 있어요', '0개나 전체로 짐작하지 않고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noQty = false; K.log(n, '사람', `요청 수량 ${reqOf({ ...n, noQty: false }, c)}개 확인해 입력`, '보완', 'R-12'); judge(n); }), '요청 수량을 넣고 다시 대조했어요', '사람이 넣은 값이라는 기록이 남습니다.')];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 요청서 저장이 끊깁니다', '확인하면 결과가 “미상”이 됩니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { n.st = 'failed'; K.log(n, '프로그램', `요청 번호 RT-1 조회 → 저장 안 됨 · 최신 잔량 ${availOf(c)}개 대조`, '실패 확정', 'RT-1'); }), 'RT-1은 만들어지지 않았어요', '잔량도 다시 맞춰 봤습니다. 이제 빠진 것만 만들 수 있습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.unkNext = false; save(n); }), '미생성 요청서만 다시 만들었어요', '요청서는 모두 합쳐 1장입니다.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s), a = availOf(c), on = s.stage >= 2;
    return { req: reqOf(s, c) == null ? '-' : reqOf(s, c), avail: !on ? '-' : a == null ? '보류' : a, over: on ? overOf(s, c) : 0, picks: s.picks, phase: p,
      status: { ready: '-', prep: '대조 중', over: '확인 필요', review: '확인 대기', done: '요청서 발행', rejected: '반려', need: '보완 대기', hold: '보류', unknown: '결과 미상', failed: '미생성 확인' }[p] };
  },
  observe(s, c) { const f = def.facts(s, c); return f.phase === 'ready' ? '반품 요청 전입니다.' : `요청 ${f.req}개, 가능 ${f.avail}, 초과 ${f.over}개, 회수 요청서 ${f.picks}장. ${f.status}.`; },
  render(s, c) {
    const p = phase(s), a = availOf(c), r = reqOf(s, c), st = s.stage, done = st >= 1 && c.hist;
    const item = (i) => K.tag({ fid: 'i' + i, text: `상품 ${i}`, sub: done && i <= PREV ? '반품 완료' : '주문분', tone: done && i <= PREV ? 'dim' : '' });
    const reqs = Array.from({ length: r == null ? 0 : r }, (_, i) => i), fit = st >= 2 && a != null ? Math.min(a, reqs.length) : 0;
    const rt = (i) => K.tag({ fid: 'r' + (i + 1), text: `요청 ${i + 1}`, sub: st >= 2 ? (a == null ? '판정 보류' : i < fit ? '들어감' : '초과') : '대기', tone: st >= 2 ? (a == null ? 'wait' : i < fit ? 'ok' : 'stop') : 'wait' });
    const orderT = K.tray(done ? '남은 칸' : '주문 칸 · R-12', [1, 2, 3].filter((i) => !(done && i <= PREV)).map(item).join('') + reqs.slice(0, fit).map(rt).join(''), { id: 'slot', row: true, count: done ? a : ORDER, unit: '칸' });
    const shelf = K.tray('반품 완료 선반', done ? [1, 2].map(item).join('') : '', { row: true, tone: 'dim', empty: c.hist ? '아직 대조 전' : '이력 없음 — 비어 있음' });
    const inbox = K.tray('이번 요청', s.started && (st < 2 || a == null) ? reqs.map(rt).join('') : '', { row: true, count: s.started ? (r == null ? '?' : r) : 0, unit: '개', empty: s.noQty ? '수량 빈칸' : st >= 2 ? '대조 칸으로 옮김' : '아직 없음' });
    const out = K.tray('바깥 · 초과', st >= 2 ? (a == null ? [] : reqs.slice(fit)).map(rt).join('') : '', { id: 'outside', row: true, tone: st >= 2 && overOf(s, c) ? 'stop' : '', empty: '없음' });
    const check = K.table({ cap: '확인 필요 목록', id: 'check', cols: ['주문', '사유', '상태'], empty: st >= 3 ? '확인 필요 없음' : '아직 없음', rows: st >= 3 && ['over', 'hold', 'need', 'rejected'].includes(p) ? [{ tone: 'stop', cells: ['R-12', p === 'hold' ? '이전 반품 이력 없음' : p === 'need' ? '요청 수량 빈칸' : `요청 ${r} > 가능 ${a}`, K.h(K.chip(p === 'rejected' ? '반려' : '발행 멈춤', p === 'rejected' ? 'bad' : 'stop'))] }] : [] });
    const pick = s.picks || ['unknown', 'failed'].includes(p) ? K.doc({ fid: 'pick', title: '가상 회수 요청서 RT-1', tag: s.picks ? '생성' : p === 'unknown' ? '결과 미상' : '미생성 확인', tone: s.picks ? 'ok' : 'stop', lines: [['주문', 'R-12'], ['회수 수량', `${r}개`], ['바깥 전송', '0건(가상)']] }) : K.tray('회수 요청서', '', { id: 'pick', empty: st >= 3 && p !== 'review' ? '발행 멈춤' : '발행 전' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : ['done', 'unknown', 'failed'].includes(p) ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '기존 회수와 중복인지 검토' : p === 'over' ? '초과분 정정 여부 결정' : undefined });
    return K.cols(K.rowsOf(orderT, shelf), K.rowsOf(inbox, out), K.rowsOf(check, g, pick, s.dup ? K.note(`같은 요청 ${s.dup}번 더 → 요청서 ${s.picks}장 유지`) : '', s.unkNext ? K.note('시험 중: 다음 저장 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '주문 내역 열어 수량 확인' }, { n: 1, what: '이전 반품 기록 찾아 빼기' }, { n: 1, what: '회수 요청서 직접 쓰기' }, { n: 1, what: '초과분 고객에게 따로 연락' }], after: [{ n: 1, what: '중복 여부 보고 발행 또는 정정 결정' }], note: '교육용 가정: 잔량 대조와 초과 판정은 프로그램이 규칙으로 합니다. 사람은 발행·정정만 한 번 정합니다.' }; },
};
