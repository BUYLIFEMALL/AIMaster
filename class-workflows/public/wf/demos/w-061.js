// W-061 주문 확인부터 출고까지 — 재고 5 · 결제 확인된 O1 2개 → 검수 통과 → 가상 출고 2 · 장부 3 (재처리해도 3)
import * as K from '../kit.js';

const TOTAL = 5;
const qtyOf = (s, c) => s.noQty ? null : c.qty;
const shortOf = (s, c) => { const q = qtyOf(s, c); return q == null ? 0 : Math.max(0, q - TOTAL); };
const phase = (s) => !s.started ? 'ready' : s.st;     // hold(결제·수량·재고 문제) · inspect(검수 대기) · rejected · shipped · partial(이력만 기록)

export const def = {
  id: 'W-061',
  ask: '같은 주문이 두 번 처리되면, 재고는 몇 개가 남을까요?',
  hint: '“주문 O1 받기”를 누르면 주문 카드가 들어옵니다.',
  cond0: { qty: 2, paid: true },
  conds: [
    { key: 'qty', type: 'range', label: '주문 수량', min: 1, max: 6, step: 1, unit: '개' },
    { key: 'paid', type: 'toggle', label: '결제가 확인된 주문' },
  ],
  metrics: [['ledger', '장부 재고', '개'], ['picked', '검수 대기', '개'], ['shipped', '가상 출고', '개'], ['history', '출고 이력', '건'], ['short', '부족', '개'], ['status', '주문 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '주문 O1 받기' },
    { key: 'approve', role: 'human', label: '품목·수량 대조하고 검수 통과', tone: 'ok' },
    { key: 'reject', role: 'human', label: '검수 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 포장해 검수 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 수량 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '이력과 장부를 대조해 빠진 것만 반영' },
    { key: 'again', role: 'test', label: '같은 주문 O1 다시 처리하기' },
    { key: 'missing', role: 'test', label: '수량 칸이 빈 주문으로 바꾸기' },
    { key: 'fail', role: 'test', label: '다음 저장 도중 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, st: 'none', checked: false, picked: 0, shipped: 0, ledger: TOTAL, history: [], noQty: false, failNext: false, again: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'inspect', reject: p === 'inspect', revise: p === 'rejected', fill: s.started && s.noQty, retry: p === 'partial',
      again: s.started, missing: (p === 'inspect' || p === 'hold') && !s.noQty, fail: p === 'inspect' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const assess = (n) => {         // 결제·수량·가용 재고 대조 → 검수 대기 또는 보류
      const q = qtyOf(n, c); n.checked = true;
      if (q == null) { n.st = 'hold'; n.why = '수량 빈칸'; n.picked = 0; K.log(n, '프로그램', '주문 수량 빈칸 → 보완 대기', '보류', 'O1'); return; }
      if (!c.paid) { n.st = 'hold'; n.why = '결제 미확인'; n.picked = 0; K.log(n, '프로그램', '결제 미확인 → 출고 보류', '보류', 'O1'); return; }
      if (q > n.ledger) { n.st = 'hold'; n.why = `재고 ${q - n.ledger}개 부족`; n.picked = 0; K.log(n, '프로그램', `주문 ${q}개 > 가용 ${n.ledger}개 → ${q - n.ledger}개 부족 · 출고 0`, '보류', 'O1'); return; }
      n.st = 'inspect'; n.why = ''; n.picked = q; K.log(n, '프로그램', `결제 확인 · 가용 ${n.ledger}개 중 ${q}개 선택`, '대조', 'O1');
    };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.st = 'new'; K.log(n, '프로그램', '주문 O1 접수', '접수', 'O1'); });
      const b = K.step(a, assess);
      const z = K.step(b, (n) => { if (n.st === 'inspect') K.log(n, '프로그램', `검수 대기 ${n.picked}개 — 장부는 아직 ${n.ledger}개`, '대기', 'O1'); });
      if (b.st === 'hold') return [K.frame(a, '① 주문 카드 O1이 들어왔어요', '결제 상태와 수량, 선반 재고를 차례로 봅니다.'), K.frame(b, `② ${b.why} — 출고하지 않아요`, b.why.includes('부족') ? `주문 ${c.qty}개에 재고 ${TOTAL}개. 일부만 보내지 않고 통째로 멈춥니다.` : '확인되지 않은 것을 “됐다”고 넘기지 않습니다.'), K.frame(z, `③ 재고 ${z.ledger}개 그대로, 출고 0개`, '장부와 선반은 건드리지 않았습니다.')];
      return [
        K.frame(a, '① 주문 카드 O1이 들어왔어요', '결제 상태와 수량, 선반 재고를 차례로 봅니다.'),
        K.frame(b, `② 결제 확인, 선반 ${TOTAL}칸 중 ${b.picked}칸 선택`, '선택만 했을 뿐 아직 재고에서 빼지 않았습니다.', [['order', 'u-1', '주문 → 선반', 'ok']]),
        K.frame(z, `③ 검수 대기 상자 ${z.picked}개 — 장부는 아직 ${z.ledger}개`, '포장 담당자가 품목과 수량을 대조하기 전에는 출고도 차감도 없습니다.', [['box', 'gate', '검수 전 출고 0', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `품목 A · ${n.picked}개 대조 → 검수 통과`, '승인', 'O1'); n.st = 'passing'; });
      const b = K.step(a, (n) => { n.shipped += n.picked; n.history.push({ no: 'S-O1', qty: n.picked }); K.log(n, '프로그램', `출고 이력 S-O1 기록 (${n.picked}개)`, '기록', 'O1');
        if (n.failNext) { n.failNext = false; n.st = 'partial'; K.log(n, '프로그램', '재고 반영 중 저장 끊김 — 장부 미반영', '미상', 'O1'); }
        else { n.ledger -= n.picked; n.st = 'shipped'; K.log(n, '프로그램', `장부 재고 ${n.ledger + n.picked} → ${n.ledger}`, '반영', 'O1'); } n.picked = 0; });
      return [K.frame(a, '검수 통과 — 출고선이 열렸어요', '검수한 수량만 내보냅니다.'), K.frame(b, b.st === 'shipped' ? `가상 출고 ${b.shipped}개, 장부 ${b.ledger}개` : '출고 이력은 남았는데 장부가 안 바뀌었어요', b.st === 'shipped' ? '출고표와 장부가 같은 주문번호로 함께 바뀌었습니다.' : `이력 1건, 장부는 아직 ${b.ledger}개. 다시 차감하지 말고 먼저 두 기록을 대조해야 합니다.`, b.st === 'shipped' ? [['hist', 'ledger', '같은 주문 O1', 'ok']] : [['hist', 'ledger', '서로 안 맞음', 'bad']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '검수 반려 — 출고하지 않음', '반려', 'O1'); }), `검수 반려 — 재고 ${s.ledger}개 그대로`, '상자는 검수대에 남고, 장부와 출고표는 바뀌지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.st = 'inspect'; K.log(n, '프로그램', '다시 포장 → 검수 재요청 (이전 통과 기록 없음)', '대기', 'O1'); }), '다시 포장해 검수 대기', '새로 포장한 상자만 다시 검수합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', n.history.length ? '주문 O1 재처리 요청 → 출고 이력 S-O1 있음 · 추가 출고 0' : '주문 O1 재처리 요청 → 처리 중인 같은 주문에 묶음', '제외', 'O1'); }), '같은 주문 O1이 또 들어왔어요', `출고 이력을 먼저 봅니다. 추가 출고 0개, 장부 ${s.ledger}개 그대로.`, s.history.length ? [['order', 'hist', '이미 출고한 주문', 'stop']] : [])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noQty = true; assess(n); }), '주문에 수량이 안 적혀 있어요', '빈 수량을 0개나 1개로 짐작하지 않습니다. 보완 대기, 출고 0.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noQty = false; K.log(n, '사람', `주문 수량 ${c.qty}개 확인해 입력`, '보완', 'O1'); assess(n); }), '수량을 받아 다시 대조했어요', '보완된 주문만 다시 봅니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 저장이 도중에 끊깁니다', '검수 통과 뒤 이력만 기록되고 장부 반영이 빠집니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { const q = n.history[0].qty; K.log(n, '프로그램', `이력 S-O1(${q}개)과 장부 대조 → 재고 반영만 빠짐`, '조회', 'O1'); n.ledger = TOTAL - q; n.st = 'shipped'; K.log(n, '프로그램', `빠진 반영만 복구: 장부 ${TOTAL} → ${n.ledger} (출고는 다시 하지 않음)`, '복구', 'O1'); }), '빠진 장부 반영만 복구했어요', '출고를 한 번 더 하지 않았습니다. 이력 1건, 차감도 한 번.', [['hist', 'ledger', '이제 일치', 'ok']])];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { ledger: s.ledger, picked: s.picked, shipped: s.shipped, history: s.history.length, short: s.checked ? shortOf(s, c) : 0,
      status: { ready: '-', new: '접수', hold: '보류', inspect: '검수 대기', rejected: '검수 반려', passing: '검수 통과', shipped: '출고 완료', partial: '기록 불일치' }[p], phase: p, again: s.again };
  },
  observe(s) {
    const p = phase(s);
    if (p === 'ready') return `주문이 오기 전입니다. 장부 재고 ${s.ledger}개.`;
    if (p === 'hold') return `${s.why}. 출고 0개, 장부 재고 ${s.ledger}개 유지.`;
    if (p === 'inspect') return `검수 대기 ${s.picked}개. 장부 재고는 아직 ${s.ledger}개입니다.`;
    if (p === 'rejected') return `검수 반려. 장부 재고 ${s.ledger}개 유지.`;
    if (p === 'partial') return `출고 이력 ${s.history.length}건이 있는데 장부는 ${s.ledger}개입니다. 대조가 필요합니다.`;
    return `가상 출고 ${s.shipped}개, 이력 ${s.history.length}건, 장부 재고 ${s.ledger}개.`;
  },
  render(s, c) {
    const p = phase(s), q = qtyOf(s, c), gone = s.shipped, sel = s.picked;
    const order = !s.started ? K.tray('주문함', '', { empty: '아직 주문 없음' }) : K.tray('주문함', K.doc({ fid: 'order', title: '주문 O1', tag: p === 'hold' ? s.why : c.paid ? '결제 확인' : '결제 미확인', tone: p === 'hold' ? 'stop' : c.paid ? 'ok' : 'stop', lines: [['품목', 'A'], ['수량', q == null ? '' : q + '개', q == null ? 'miss' : ''], ['결제', c.paid ? '확인됨' : '', c.paid ? '' : 'miss']] }) + (s.again ? K.note(`같은 주문 ${s.again}번 더 들어옴 → 한 건으로 유지`) : ''), { count: 1 });
    const units = Array.from({ length: TOTAL }, (_, i) => i + 1);
    const onShelf = units.filter((u) => u > gone + sel), picked = units.filter((u) => u > gone && u <= gone + sel), out = units.filter((u) => u <= gone);
    const unit = (u, tone, sub) => K.tag({ fid: 'u-' + u, text: 'A', sub: sub || '선반 ' + u, tone, big: true });
    const shelf = K.tray('선반 · 품목 A', onShelf.map((u) => unit(u)).join(''), { count: onShelf.length, unit: '개', row: true, empty: '선반 비어 있음' });
    const box = K.tray('검수 대기 상자', picked.map((u) => unit(u, p === 'rejected' ? 'bad' : 'wait', p === 'rejected' ? '반려' : '검수 전')).join(''), { count: picked.length, unit: '개', row: true, id: 'box', tone: picked.length ? (p === 'rejected' ? 'bad' : 'wait') : '', empty: '없음' });
    const g = K.gate({ who: '포장 담당자', state: p === 'inspect' ? 'wait' : p === 'rejected' ? 'no' : ['shipped', 'partial', 'passing'].includes(p) ? 'ok' : 'off', label: p === 'inspect' ? '품목과 포장 수량을 대조' : p === 'hold' ? s.why + ' — 검수할 것이 없음' : undefined });
    const outTray = K.tray('가상 출고선', out.map((u) => unit(u, 'ok', '출고')).join(''), { count: out.length, unit: '개', row: true, tone: out.length ? 'ok' : '', empty: '나간 것 없음' });
    const hist = K.table({ cap: '출고표(이력)', id: 'hist', cols: ['출고번호', '주문', '수량'], empty: '출고 이력 없음', rows: s.history.map((r) => ({ tone: 'ok', cells: [r.no, 'O1', r.qty + '개'] })) });
    const ledger = K.meter({ id: 'ledger', label: '재고 장부 · 품목 A', value: s.ledger, max: TOTAL, unit: '개', tone: p === 'partial' ? 'bad' : '' });
    return K.cols(K.rowsOf(order, shelf), K.rowsOf(box, g, outTray), K.rowsOf(ledger, hist, p === 'partial' ? K.note('이력 1건인데 장부가 5개 — 기록이 서로 안 맞습니다', 'bad') : s.failNext ? K.note('시험 중: 다음 저장이 도중에 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '주문 장부에 주문 적기' }, { n: 1, what: '결제 내역 열어 확인' }, { n: 1, what: '재고 장부에서 수량 확인' }, { n: 1, what: '출고표에 다시 적기' }, { n: 1, what: '재고 장부에서 직접 빼기' }], after: [{ n: 1, what: '품목·포장 수량 대조하고 검수 통과' }], note: '교육용 가정: 같은 내용을 장부마다 다시 적는 일은 프로그램이 한 번에 하고, 사람은 포장 검수 한 번만 합니다.' }; },
};
