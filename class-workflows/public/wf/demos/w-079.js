// W-079 주문별 각인과 포장 대조 — 파란 제품 2개 · 주문 A 봄/B 별 · 제품 A 별/B 봄 → 두 쌍 하나씩 대조 → 불일치 보류 2, 포장 완료 0
// (가) 작업물: 주문 라벨 lab-A·lab-B · 같은 색 제품 pr-A·pr-B · 짝 칸(주문↔제품) · 각인 확대 서류(밑줄 = 다른 글자) · 포장 상자 box-A·box-B(포장대 → 확인 대기 선반 / 포장 완료) · 포장 담당자 관문
// (나) ① 라벨과 제품이 각자 통 → 번호 짝 칸으로 정렬 ② 짝 A 확대 → 짝 B 확대(하나씩, 검사 중 칩·남은 수), “별 ≠ 봄” 밑줄 ③ 상자 box-A·box-B 가 포장대 → 확인 대기 선반으로 돌아감
// (다) conds.recheck: 실물 재검수 결과 A 봄·B 별 → 일치 2 · edge: A만 봄으로 다시 각인 → 일치 1, 보류 1
// (라) 기본 start → 보류 2·포장 0·일치 0 · 조건 ok → 일치 2 · 중복(ok) approve→again → 포장 2·상자 2 · 누락(B 번호 라벨 떨어짐) → 연결 안 됨 1 · 반려(ok) → 포장 보류 · 실패 fail→start B 인식 끊김 1·보류 1 → retry B만 다시 읽기 보류 2 · 예외 edge → 일치 1·보류 1
import * as K from '../kit.js';

const ORD = { A: { text: '봄', color: '파랑' }, B: { text: '별', color: '파랑' } };
const IDS = ['A', 'B'];
const engr = (s, c, id) => c.recheck === 'ok' ? ORD[id].text : id === 'A' ? (s.fixA ? '봄' : '별') : '봄';
// 순수 계산: 제품번호 ↔ 주문번호로 짝을 짓고 각인·색상을 대조
function pairs(s, c) {
  return IDS.map((id) => { const e = engr(s, c, id);
    const st = id === 'B' && s.unreadB ? 'unread' : id === 'B' && s.noLabelB ? 'unlinked' : e === ORD[id].text ? 'match' : 'mismatch';
    return { id, e, st, packed: s.packed.includes(id) }; });
}
const n = (s, c, st) => s.checked >= 2 ? pairs(s, c).filter((p) => p.st === st).length : 0;
const status = (s, c) => !s.started ? '-' : s.checked < 2 ? '대조 중' : s.decision === 'ok' ? '포장 완료' : s.decision === 'no' ? '포장 보류' : n(s, c, 'match') ? '확인 대기' : '불일치 보류';
const open = (s, c) => s.shelved && n(s, c, 'match') > 0 && !s.unreadB && !s.decision;
const WORD = { match: ['일치', 'ok'], mismatch: ['각인 다름', 'bad'], unlinked: ['번호 없음', 'stop'], unread: ['인식 끊김', 'stop'] };

export const def = {
  id: 'W-079',
  ask: '색이 같은 두 제품, 이름만 바뀌었다면 포장해도 될까요?',
  hint: '“포장 시작”을 누르면 주문 라벨과 제품이 번호대로 짝을 짓습니다.',
  cond0: { recheck: 'swap' },
  conds: [{ key: 'recheck', type: 'select', label: '실물 재검수 결과', options: [['swap', 'A 별 · B 봄 (서로 바뀜)'], ['ok', 'A 봄 · B 별 (주문과 같음)']] }],
  metrics: [['match', '일치', '건'], ['hold', '불일치 보류', '건'], ['unread', '다시 읽기', '건'], ['packed', '포장 완료', '건'], ['status', '지금 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '포장 시작 (파란 제품 2개)' },
    { key: 'approve', role: 'human', label: '번호·각인·색상 실물 대조하고 일치분 포장', tone: 'ok' },
    { key: 'reject', role: 'human', label: '실물 대조에서 포장 보류', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 대조해 포장 확인 올리기' },
    { key: 'fill', role: 'fix', label: '제품 B에 번호 라벨 다시 붙이기' },
    { key: 'retry', role: 'fix', label: '인식 끊긴 제품 B만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 포장 시작 다시 누르기' },
    { key: 'missing', role: 'test', label: '제품 B의 번호 라벨 떼기' },
    { key: 'fail', role: 'test', label: '제품 B 인식 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'A 제품만 봄으로 다시 각인' },
  ],
  script: ['start'],
  init() { return { started: false, aligned: false, checked: 0, shelved: false, noLabelB: false, failNext: false, unreadB: false, fixA: false, decision: null, packed: [], dup: 0, log: [], clock: 17 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.started, approve: open(s, c), reject: open(s, c), revise: s.decision === 'no', fill: s.shelved && s.noLabelB, retry: s.shelved && s.unreadB,
      again: s.shelved, missing: s.shelved && !s.noLabelB && !s.unreadB && !s.decision, fail: !s.started && !s.failNext, edge: s.shelved && c.recheck === 'swap' && !s.fixA && !s.decision })[key];
  },
  apply(s, key, c) {
    const cmp = (nn, id) => { const p = pairs(nn, c).find((x) => x.id === id);
      K.log(nn, '프로그램', p.st === 'unread' ? `제품 ${id} 인식 끊김 → 이 제품만 다시 읽기 대기` : p.st === 'unlinked' ? `제품 ${id} 번호 라벨 없음 → 어느 주문인지 모름` : `주문 ${id} “${ORD[id].text}” ↔ 제품 ${id} “${p.e}” · 파랑=파랑 → ${p.st === 'match' ? '일치' : '각인 다름 · 보류'}`, p.st === 'match' ? '일치' : '보류', id); };
    const shelve = (nn) => { nn.shelved = true; K.log(nn, '프로그램', `일치 ${n(nn, c, 'match')}건은 포장대, 나머지 ${2 - n(nn, c, 'match')}건은 확인 대기 선반`, '분류', 'O-79'); };
    if (key === 'start') {
      const a = K.step(s, (x) => { x.started = true; x.aligned = true; if (x.failNext) { x.unreadB = true; x.failNext = false; } K.log(x, '프로그램', '주문 라벨 A·B와 제품 번호 A·B 짝 짓기', '연결', 'O-79'); });
      const b1 = K.step(a, (x) => { x.checked = 1; cmp(x, 'A'); });
      const b2 = K.step(b1, (x) => { x.checked = 2; cmp(x, 'B'); });
      const z = K.step(b2, shelve), pa = pairs(b1, c)[0], pb = pairs(b2, c)[1];
      return [
        K.frame(a, '① 라벨과 같은 색 제품이 번호대로 줄 섰어요', '색만 보면 둘이 똑같습니다. 그래서 번호로 짝을 짓습니다.', [['lab-A', 'pr-A', '번호 A', 'info'], ['lab-B', 'pr-B', '번호 B', 'info']]),
        K.frame(b1, `② 짝 A 확대: 주문 “봄” · 제품 “${pa.e}”`, `한 쌍씩 봅니다. 남은 1쌍. ${pa.st === 'match' ? '글자가 같습니다.' : '글자가 달라 밑줄을 그었습니다.'}`, [['zoom-A', 'pr-A', WORD[pa.st][0], WORD[pa.st][1]]]),
        K.frame(b2, pb.st === 'unread' ? '② 짝 B는 읽다가 끊겼어요' : `② 짝 B 확대: 주문 “별” · 제품 “${pb.e}”`, `남은 0쌍. ${pb.st === 'match' ? '글자가 같습니다.' : pb.st === 'unread' ? 'B는 다시 읽어야 합니다.' : '색이 같아도 글자가 다르면 포장하지 않습니다.'}`, [['zoom-B', 'pr-B', WORD[pb.st][0], WORD[pb.st][1]]]),
        K.frame(z, n(z, c, 'match') ? `③ 일치 ${n(z, c, 'match')}건은 포장대, 나머지는 선반으로` : '③ 두 상자 모두 확인 대기 선반으로', `불일치 보류 ${n(z, c, 'mismatch') + n(z, c, 'unlinked')}건, 포장 완료 0건.`, IDS.filter((id) => pairs(z, c).find((p) => p.id === id).st !== 'match').map((id) => ['box-' + id, 'shelf', '보류', 'stop'])),
      ];
    }
    if (key === 'approve') { const a = K.step(s, (x) => { x.decision = 'ok'; x.packed = pairs(x, c).filter((p) => p.st === 'match').map((p) => p.id); K.log(x, '사람', `포장 담당자: 실물 번호·각인·색상 대조 → ${x.packed.join('·')} 포장 완료`, '확인', 'O-79'); });
      return [K.frame(a, `일치한 ${a.packed.length}건만 포장했어요`, `선반의 보류 ${n(a, c, 'mismatch') + n(a, c, 'unlinked')}건은 그대로입니다. 실제 출고 0건.`, a.packed.map((id) => ['box-' + id, 'gate', '포장 완료', 'ok']))]; }
    if (key === 'reject') return [K.frame(K.step(s, (x) => { x.decision = 'no'; K.log(x, '사람', '포장 담당자: 실물 대조에서 포장 보류', '반려', 'O-79'); }), '포장 보류 — 완료 0건', '대조 기록은 남고 상자는 포장대에 둡니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (x) => { x.decision = null; K.log(x, '프로그램', '다시 대조 → 포장 확인 대기 (이전 결정 없음)', '대기', 'O-79'); }), '다시 포장 확인 대기로', '앞선 보류는 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (x) => { x.dup++; K.log(x, '프로그램', '포장 시작 다시 눌림 → 같은 주문 O-79, 상자 2개 유지', '제외', 'O-79'); }), '포장 시작을 또 눌렀어요', `상자는 2개, 포장 완료 ${s.packed.length}건 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (x) => { x.noLabelB = true; cmp(x, 'B'); shelve(x); }); return [K.frame(a, '제품 B의 번호 라벨이 떨어졌어요', '번호가 없으면 어느 주문인지 모릅니다. 색이 같다고 아무 주문에나 넣지 않습니다.', [['box-B', 'shelf', '번호 없음', 'stop']])]; }
    if (key === 'fill') { const a = K.step(s, (x) => { x.noLabelB = false; K.log(x, '사람', '제품 B 번호 라벨 다시 붙임', '보완', 'B'); cmp(x, 'B'); shelve(x); }); return [K.frame(a, '번호를 붙이고 B만 다시 대조했어요', `일치 ${n(a, c, 'match')}건, 보류 ${n(a, c, 'mismatch')}건.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (x) => { x.failNext = true; }), '시험: 제품 B 인식이 끊깁니다', '포장을 시작하면 B만 읽히지 않습니다.')];
    if (key === 'retry') { const a = K.step(s, (x) => { x.unreadB = false; K.log(x, '프로그램', '제품 B만 다시 읽기 · 주문 B에 이미 확인한 물품 없음 확인', '복구', 'B'); cmp(x, 'B'); shelve(x); });
      return [K.frame(a, '제품 B만 다시 읽었어요', `A 대조 결과는 그대로 두었습니다. 보류 ${n(a, c, 'mismatch') + n(a, c, 'unlinked')}건.`, [['zoom-B', 'pr-B', '다시 읽음', 'ok']])]; }
    if (key === 'edge') { const a = K.step(s, (x) => { x.fixA = true; K.log(x, '사람', '제품 A를 “봄”으로 다시 각인', '수정', 'A'); cmp(x, 'A'); shelve(x); });
      return [K.frame(a, 'A만 고치니 일치 1건, 보류 1건', 'B는 여전히 “봄”이라 주문 “별”과 다릅니다. B 상자는 선반에 남습니다.', [['zoom-A', 'box-A', '일치', 'ok'], ['box-B', 'shelf', '보류', 'stop']])]; }
    return [];
  },
  facts(s, c) {
    return { match: n(s, c, 'match'), hold: n(s, c, 'mismatch') + n(s, c, 'unlinked'), unlinked: n(s, c, 'unlinked'), unread: n(s, c, 'unread'), packed: s.packed.length, boxes: 2, status: status(s, c) };
  },
  observe(s, c) {
    if (!s.started) return '포장을 시작하기 전입니다.'; if (s.checked < 2) return `한 쌍씩 대조 중입니다. 남은 ${2 - s.checked}쌍.`;
    return `일치 ${n(s, c, 'match')}건, 불일치 보류 ${n(s, c, 'mismatch') + n(s, c, 'unlinked')}건${n(s, c, 'unread') ? `, 다시 읽기 ${n(s, c, 'unread')}건` : ''}, 포장 완료 ${s.packed.length}건.`;
  },
  render(s, c) {
    const P = pairs(s, c), lab = (id) => K.tag({ fid: 'lab-' + id, text: `주문 ${id}`, sub: `파랑 · ${ORD[id].text}` });
    const pr = (id) => { const p = P.find((x) => x.id === id), seen = s.checked >= IDS.indexOf(id) + 1; return K.tag({ fid: 'pr-' + id, text: id === 'B' && s.noLabelB ? '제품 ?' : `제품 ${id}`, sub: seen ? (p.st === 'unread' ? '인식 끊김' : `파랑 · ${p.e}`) : '파랑 · 각인 ?', tone: seen ? WORD[p.st][1] : '' }); };
    const left = s.aligned ? '' : K.rowsOf(K.tray('주문 라벨', IDS.map(lab).join(''), { row: true, count: 2, unit: '장' }), K.tray('완성 제품 (같은 파랑)', IDS.map(pr).join(''), { row: true, count: 2, unit: '개' }));
    const pairTray = (id, i) => { const p = P[i], seen = s.checked > i, cur = s.started && s.checked === i;
      const zoom = seen ? K.doc({ ln: 'zoom-' + id, small: true, title: '각인 확대', tag: WORD[p.st][0], tone: WORD[p.st][1], lines: [['주문', ORD[id].text], ['제품', p.st === 'unread' ? '' : p.e, p.st === 'match' ? 'hit' : 'miss'], ['색상', '파랑 = 파랑']] }) : '';
      return K.tray(`짝 ${id}${cur ? ' · 검사 중' : ''}`, lab(id) + pr(id) + zoom, { tone: cur ? 'wait' : seen ? WORD[p.st][1] : '', grid: true }); };
    const mid = s.aligned ? K.rowsOf(...IDS.map(pairTray), K.note(`대조한 쌍 ${s.checked} · 남은 ${2 - s.checked}쌍`, s.checked < 2 ? 'wait' : 'info')) : K.tray('번호 짝 칸', '', { empty: '아직 정렬 전' });
    const box = (id) => { const p = P.find((x) => x.id === id); return K.tag({ fid: 'box-' + id, text: `상자 ${id}`, sub: p.packed ? '포장 완료' : s.shelved ? (p.st === 'match' ? '포장 대기' : WORD[p.st][0]) : '열림', tone: p.packed ? 'ok' : s.shelved ? (p.st === 'match' ? 'wait' : 'stop') : '', big: true }); };
    const onDesk = IDS.filter((id) => !s.packed.includes(id) && (!s.shelved || P.find((p) => p.id === id).st === 'match'));
    const onShelf = s.shelved ? IDS.filter((id) => P.find((p) => p.id === id).st !== 'match') : [];
    const desk = K.tray('포장대', onDesk.map(box).join(''), { row: true, count: onDesk.length, unit: '개', empty: '비어 있음' });
    const shelf = K.tray('확인 대기 선반', onShelf.map(box).join(''), { id: 'shelf', row: true, count: onShelf.length, unit: '개', tone: onShelf.length ? 'stop' : '', empty: '없음' });
    const done = K.tray('포장 완료', s.packed.map(box).join(''), { row: true, count: s.packed.length, unit: '개', tone: s.packed.length ? 'ok' : '', empty: '0건' });
    const g = K.gate({ who: '포장 담당자', state: !open(s, c) && !s.decision ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: s.decision === 'ok' ? '일치분만 포장 · 실제 출고 0건' : s.shelved && !n(s, c, 'match') ? '일치한 상자가 없어 포장할 것 없음' : '실물의 번호·각인·색상 모두 대조' });
    const extra = [s.dup && K.note(`포장 시작 ${s.dup}번 더 → 상자 2개 유지`), s.failNext && K.note('시험 중: 제품 B 인식 끊김', 'stop')].filter(Boolean).join('');
    return K.cols(s.aligned ? K.rowsOf(desk, extra) : K.rowsOf(left, desk, extra), mid, K.rowsOf(shelf, g, done));
  },
  manual() { return { before: [{ n: 2, what: '주문서에서 각인 문구 찾기' }, { n: 2, what: '제품 각인을 눈으로 읽기' }, { n: 2, what: '번호·문구 맞춰 보기' }, { n: 1, what: '포장 목록에 적기' }], after: [{ n: 1, what: '실물 번호·각인·색상 대조하고 포장' }], note: '교육용 가정: 번호 짝 짓기와 각인 대조는 프로그램이 하나씩 돌고, 사람은 실물 확인과 포장 한 번만 합니다.' }; },
};
