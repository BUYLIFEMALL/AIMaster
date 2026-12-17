// W-065 합배송 후보와 포장 구분 — 같은 고객 주문 3건(O1·O2 주소 A, O3 주소 B) → 담당자 확인 → 상자 BX-1(O1·O2) · BX-2(O3) = 총 2개
// 설계
// (가) 작업물: 주문 카드 O1~O3(고객·수령인·주소·분리 요청 줄) · 주문 정렬대 · 주소 라벨 칸 A/B · 상자 후보·확정 상자(BX-1…) · 포장 묶음표 · 보류 칸 · 확인 관문
// (나) ① 주문 카드 o-1~o-3 이 정렬대에 고객 C-1·수령인 표식과 함께 나란히
//      ② o-3 이 주소 A 칸에서 빠져 주소 B 칸으로 이동, 카드마다 분리 요청 줄이 펼쳐짐
//      ③ 묶음표 초안: o-1·o-2 는 상자 후보 1, o-3 은 상자 후보 2 로 이동(대기) → approve 뒤 상자 BX-1·BX-2 확정
// (다) 직접 바꿔 보기: o2=split(O2 별도 포장) → 상자 3개 / 고유 예외 o2=recv(O2 수령인만 다름) → 같은 주소여도 합배송 0묶음·상자 3개
// (라) 기본 start·approve → 주문 3·합배송 1·단독 1·상자 2 / again → 상자 2 그대로 / missing(O2 주소 빈칸) → 보류 1·상자 0
//      reject → 상자 0(묶음표 초안 보존) / start·fail·approve → BX-1 만 배정·미배정 1 → lookup 기존 상자 번호 조회 + O3 최신 주소 확인 → 상자 2
import * as K from '../kit.js';

const ordersOf = (s, c) => [
  { id: 'O1', fid: 'o-1', recv: '가', addr: 'A', split: false },
  { id: 'O2', fid: 'o-2', recv: c.o2 === 'recv' ? '나' : '가', addr: s.noAddr ? '' : 'A', split: c.o2 === 'split' },
  { id: 'O3', fid: 'o-3', recv: '가', addr: 'B', split: false },
];
const planOf = (s, c) => {                    // 수령인+주소가 같고 분리 요청이 없을 때만 한 상자
  const groups = [], held = [];
  for (const o of ordersOf(s, c)) {
    if (!o.addr) { held.push(o); continue; }
    const g = !o.split && groups.find((x) => !x.solo && x.recv === o.recv && x.addr === o.addr);
    if (g) g.list.push(o); else groups.push({ recv: o.recv, addr: o.addr, solo: o.split, list: [o] });
  }
  return { groups, held, combos: groups.filter((g) => g.list.length > 1).length, solo: groups.filter((g) => g.list.length === 1).length };
};

export const def = {
  id: 'W-065',
  ask: '같은 고객이 주문 3건을 했으면, 상자 하나에 다 넣으면 될까요?',
  hint: '“주문 마감”을 누르면 같은 고객의 주문 세 장이 정렬대에 놓입니다.',
  cond0: { o2: 'none' },
  conds: [{ key: 'o2', type: 'select', label: '주문 O2의 사정', options: [['none', '특별한 요청 없음'], ['split', 'O2 별도 포장 요청'], ['recv', 'O2 수령인만 다름']] }],
  metrics: [['orders', '주문', '건'], ['combos', '합배송 묶음', '개'], ['solo', '단독 포장', '개'], ['boxes', '확정 상자', '개'], ['unassigned', '미배정', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '주문 마감' },
    { key: 'approve', role: 'human', label: '수령인·주소·분리 요청 재확인하고 묶음 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '묶음 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '묶음표를 고쳐 다시 확인 올리기' },
    { key: 'fill', role: 'fix', label: 'O2 주소 확인해 넣기' },
    { key: 'lookup', role: 'fix', label: '기존 상자 번호 조회하고 이어서 묶기' },
    { key: 'again', role: 'test', label: '같은 주문 마감 다시 실행' },
    { key: 'missing', role: 'test', label: 'O2 주소 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 포장표 저장 중단시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, noAddr: false, decide: 'none', boxes: [], cut: false, failNext: false, again: 0, log: [], clock: 1080 }; },
  can(s, key, c) {
    const done = s.stage === 3, p = planOf(s, c);
    return ({ start: s.stage === 0, approve: done && s.decide === 'wait' && p.groups.length > 0, reject: done && s.decide === 'wait', revise: s.decide === 'no', fill: s.noAddr,
      lookup: s.cut, again: done, missing: done && !s.noAddr && s.decide !== 'ok', fail: done && s.decide === 'wait' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const p = planOf(n, c); n.decide = 'wait'; K.log(n, '프로그램', `묶음표 초안: 합배송 ${p.combos} · 단독 ${p.solo}${p.held.length ? ` · 보류 ${p.held.length}` : ''}`, '대기', '묶음표'); };
    const assign = (n, upto) => { const p = planOf(n, c); for (const g of p.groups.slice(n.boxes.length, upto)) { const no = 'BX-' + (n.boxes.length + 1); n.boxes.push({ no, ids: g.list.map((o) => o.id) }); K.log(n, '프로그램', `${no} ← ${g.list.map((o) => o.id).join('·')} (주소 ${g.addr})`, '배정', no); } };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; K.log(n, '프로그램', '18:00 마감 · 고객 C-1 주문 3건 정렬', '접수', 'C-1'); });
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', '주소 라벨 대조 → O3 는 주소 B', '대조', 'O3'); if (c.o2 !== 'none') K.log(n, '프로그램', c.o2 === 'split' ? 'O2 별도 포장 요청 있음' : 'O2 수령인이 다름', '대조', 'O2'); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); });
      const p = planOf(z, c);
      return [
        K.frame(a, '① 주문 세 장이 고객·수령인 표식과 나란히', '같은 고객이라도 수령인과 주소를 따로 봅니다. 원주문은 그대로 둡니다.', [['sort', 'o-1', '고객 C-1', 'info']]),
        K.frame(b, '② 주소 B 라벨이 A 묶음에서 빠졌어요', c.o2 === 'none' ? '분리 요청 줄도 펼쳐 봤습니다. 요청 없음.' : c.o2 === 'split' ? 'O2에 별도 포장 요청이 있습니다.' : 'O2는 주소가 같아도 받는 사람이 다릅니다.', [['lab-B', 'lab-A', '주소 다름', 'stop']]),
        K.frame(z, `③ 상자 후보 ${p.groups.length}개 — 담당자 확인 전`, `합배송 ${p.combos}묶음, 단독 ${p.solo}개. 확인 전에는 상자 번호를 붙이지 않습니다.`, [['plan', 'gate', '확인 대기', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.decide = 'ok'; K.log(n, '사람', '수령인·주소·분리 요청 재확인 → 묶음 확정', '확인', '묶음표'); });
      const b = K.step(a, (n) => { if (n.failNext) { n.failNext = false; assign(n, 1); n.cut = true; K.log(n, '프로그램', '포장표 저장 중단 — 나머지 미배정', '중단', '묶음표'); } else assign(n, 99); });
      return [K.frame(a, '확인 — 이제 상자를 배정해요', '확인한 묶음표대로만 상자에 넣습니다.'), K.frame(b, b.cut ? `상자 ${b.boxes.length}개 배정 뒤 멈췄어요` : `상자 ${b.boxes.length}개 확정`, b.cut ? '처음부터 다시 묶지 않습니다. 이미 붙인 상자 번호부터 조회합니다.' : '원주문 3건은 그대로 남고 상자만 정해졌습니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '묶음 반려 — 상자 배정 0', '반려', '묶음표'); }), '묶음을 반려했어요', '상자는 하나도 확정하지 않았습니다. 초안은 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '고친 묶음표 — 이전 확인 쓰지 않음', '대기', '묶음표'); settle(n); }), '고친 묶음표가 다시 확인을 기다려요', '최신 묶음표만 확인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '같은 마감 재실행 → 주문 3건·상자 번호 그대로', '제외', 'C-1'); }), '같은 마감이 한 번 더 돌았어요', `주문 3건, 확정 상자 ${s.boxes.length}개 그대로입니다. 새 상자를 만들지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noAddr = true; K.log(n, '프로그램', 'O2 주소 빈칸 → 보류(주소 A로 짐작 안 함)', '보류', 'O2'); settle(n); }), 'O2 주소가 비었어요', '옆 주문과 같은 주소라고 짐작하지 않습니다. O2는 보류 칸으로.', [['held', 'plan', '주소 확인 대기', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noAddr = false; K.log(n, '사람', 'O2 주소 A 확인해 입력', '보완', 'O2'); settle(n); }), 'O2 주소를 넣어 다시 묶었어요', '다시 확인을 받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 포장표 저장이 도중에 멈춥니다', '확인 뒤 첫 상자만 배정되고 멈춥니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { n.cut = false; K.log(n, '프로그램', `기존 상자 ${n.boxes.map((b) => b.no).join('·')} 조회 → 미배정 주문 최신 주소 확인`, '조회', '묶음표'); assign(n, 99); }), '기존 상자를 두고 남은 주문만 이어서 묶었어요', '이미 배정한 상자를 새로 만들지 않았습니다.', [['plan', 'held', '이어서', 'ok']])];
    return [];
  },
  facts(s, c) {
    const p = planOf(s, c), on = s.stage === 3, inBox = s.boxes.reduce((t, b) => t + b.ids.length, 0);
    return { orders: s.stage ? 3 : 0, combos: on ? p.combos : 0, solo: on ? p.solo : 0, boxes: s.boxes.length, held: on ? p.held.length : 0,
      unassigned: s.cut ? 3 - p.held.length - inBox : 0,
      status: !s.stage ? '-' : !on ? '대조 중' : s.cut ? '배정 중단' : { wait: '확인 대기', ok: '상자 확정', no: '반려', none: '-' }[s.decide] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.stage) return '마감 전입니다.';
    if (s.cut) return `상자 ${f.boxes}개 배정 뒤 중단. 미배정 ${f.unassigned}건.`;
    return `주문 ${f.orders}건, 합배송 ${f.combos}묶음, 단독 ${f.solo}개, 확정 상자 ${f.boxes}개.`;
  },
  render(s, c) {
    const st = s.stage, O = ordersOf(s, c), p = planOf(s, c);
    const card = (o) => K.doc({ fid: o.fid, small: true, title: `주문 ${o.id}`, tag: '고객 C-1', tone: !o.addr ? 'stop' : '', lines: [['수령인', o.recv, c.o2 === 'recv' && o.id === 'O2' ? 'hit' : ''], ['주소', o.addr, o.addr ? '' : 'miss']].concat(st >= 2 ? [['분리 요청', o.split ? '있음' : '없음', o.split ? 'hit' : '']] : []) });
    const sort = K.tray('주문 정렬대', st === 1 ? O.map(card).join('') : '', { count: st === 1 ? 3 : 0, id: 'sort', empty: st ? '라벨별로 나눔' : '아직 마감 전' });
    const lab = (a) => K.tray(`주소 ${a} 라벨`, st === 2 ? O.filter((o) => o.addr === a).map(card).join('') : '', { id: 'lab-' + a, count: st === 2 ? O.filter((o) => o.addr === a).length : 0, empty: st > 2 ? '상자 후보로' : '-' });
    const assigned = new Set(s.boxes.flatMap((b) => b.ids));
    const boxes = st === 3 ? p.groups.map((g, i) => { const b = s.boxes[i];
      return K.tray(b ? `상자 ${b.no}` : `상자 후보 ${i + 1}`, g.list.map(card).join(''), { row: true, tone: b ? 'ok' : s.cut ? 'stop' : s.decide === 'no' ? 'bad' : 'wait', count: g.list.length, empty: '-' }); }).join('') : '';
    const held = K.tray('보류 · 주소 확인', st === 3 ? p.held.map(card).join('') : '', { id: 'held', count: st === 3 ? p.held.length : 0, tone: st === 3 && p.held.length ? 'stop' : '', empty: '없음' });
    const plan = K.table({ cap: '포장 묶음표', id: 'plan', cols: ['상자', '주문', '주소', '상태'], empty: '아직 초안 전', rows: st === 3 ? p.groups.map((g, i) => ({ tone: s.boxes[i] ? 'ok' : '', cells: [s.boxes[i] ? s.boxes[i].no : `후보 ${i + 1}`, g.list.map((o) => o.id).join('·'), g.addr, s.boxes[i] ? '확정' : s.cut && g.list.some((o) => !assigned.has(o.id)) ? '미배정' : s.decide === 'ok' ? '배정 중' : '대기'] })) : [] });
    const g = K.gate({ who: '출고 담당자', state: st < 3 ? 'off' : { wait: 'wait', ok: 'ok', no: 'no', none: 'off' }[s.decide], label: s.decide === 'wait' ? '수령인·주소·분리 요청 재확인' : s.decide === 'ok' ? '확인함 — 묶음표대로 상자 배정' : s.decide === 'no' ? '반려 — 확정 상자 0' : undefined });
    return K.cols(K.rowsOf(sort, lab('A'), lab('B')), K.rowsOf(boxes || K.tray('상자', '', { empty: '확인 전에는 상자 없음' }), held), K.rowsOf(plan, g, s.failNext ? K.note('시험 중: 포장표 저장이 도중에 멈춤', 'stop') : ''));
  },
  manual() { return { before: [{ n: 3, what: '주문마다 고객·수령인 확인' }, { n: 3, what: '주문마다 주소 비교' }, { n: 1, what: '요청사항 메모 다시 읽기' }, { n: 1, what: '포장표에 상자 적기' }], after: [{ n: 1, what: '수령인·주소·분리 요청 재확인' }], note: '교육용 가정: 주문 3건 기준입니다. 비교와 상자 후보는 프로그램이, 최종 확인은 사람이 한 번 합니다.' }; },
};
