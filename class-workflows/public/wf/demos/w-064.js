// W-064 묶음 상품 구성품 점검 — 선물 4세트 주문 · 세트당 고리 2·상자 1 · 보유 고리 7·상자 5 → 최대 3세트(고리 1개 부족, 3세트면 고리 1개 남음)
// 설계
// (가) 작업물: 부품 통(고리 r-1~r-7) · 상자 재고(b-1~b-5) · 세트 자리 4개(상자 칸 1 + 고리 자리 2) · 조립표(구성품별 가능 세트) · 결과 계산서 · 포장 결정 관문
// (나) ① 상자 b-1~b-4 가 상자 재고에서 세트 1~4 자리로 이동, 세트마다 빈 고리 자리 2칸이 보임
//      ② 고리 r-1~r-6 이 두 개씩 세트 1~3 으로 이동, r-7 은 세트 4 옆에서 “멈춤” 칩으로 멈춤
//      ③ 세트 4 의 빈 칸이 조립표 고리 줄(bom-ring)과 선으로 이어지고 “고리 1개 부족” 표시 → 부분 포장 결정 대기
// (다) 직접 바꿔 보기: rings 8 → 최대 4세트·주문 부족 0 / 고유 예외 boxes 2 → 고리가 남아도 최대 2세트
// (라) 기본 start·approve → 최대 3·고리 부족 1·남는 고리 1·포장 3 / again → 주문 1건·포장 3 그대로 / missing(구성표 고리 필요량 빈칸) → 미정
//      reject(부분 포장 안 함) → 포장 0 / fail(상자 재고 조회 실패)·start → 미정 → retry 빠진 상자 재고만 확인해 최솟값 다시 → 3
import * as K from '../kit.js';

const ORDER = 4, PER_RING = 2, PER_BOX = 1;
const calc = (s, c) => {
  if (!s.boxOk || s.noNeed) return null;
  const byRing = Math.floor(c.rings / PER_RING), byBox = Math.floor(c.boxes / PER_BOX), max = Math.min(byRing, byBox, ORDER);
  return { byRing, byBox, max, short: ORDER - max, ringShort: Math.max(0, ORDER * PER_RING - c.rings), ringLeft: c.rings - max * PER_RING, low: byRing <= byBox ? '고리' : '상자' };
};

export const def = {
  id: 'W-064',
  ask: '고리가 7개 있으면, 고리 2개씩 들어가는 선물 세트를 몇 개 만들 수 있을까요?',
  hint: '“선물 세트 4개 주문 받기”를 누르면 세트 자리가 펼쳐집니다.',
  cond0: { rings: 7, boxes: 5 },
  conds: [
    { key: 'rings', type: 'range', label: '보유 고리', min: 0, max: 10, step: 1, unit: '개' },
    { key: 'boxes', type: 'range', label: '보유 상자', min: 0, max: 6, step: 1, unit: '개' },
  ],
  metrics: [['maxSets', '최대 세트', '세트'], ['short', '주문 부족', '세트'], ['ringShort', '고리 부족', '개'], ['ringLeft', '남는 고리', '개'], ['packed', '포장', '세트'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '선물 세트 4개 주문 받기' },
    { key: 'approve', role: 'human', label: (s, c) => { const r = calc(s, c); return r ? `부분 포장 결정 — ${r.max}세트만 먼저` : '부분 포장 결정'; }, tone: 'ok' },
    { key: 'reject', role: 'human', label: '부분 포장 안 함 — 전부 대기', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 포장 결정 올리기' },
    { key: 'fill', role: 'fix', label: '구성표에 고리 2개 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '빠진 상자 재고만 확인해 다시 계산' },
    { key: 'again', role: 'test', label: '같은 세트 주문 다시 받기' },
    { key: 'missing', role: 'test', label: '구성표 고리 필요량 비우기' },
    { key: 'fail', role: 'test', label: '상자 재고 조회가 실패하게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, failBox: false, boxOk: false, noNeed: false, again: 0, decide: 'none', packed: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const done = s.stage === 3, r = calc(s, c);
    return ({ start: s.stage === 0, approve: done && r && r.max > 0 && s.decide === 'wait', reject: done && r && s.decide === 'wait', revise: s.decide === 'no', fill: s.noNeed,
      retry: done && !s.boxOk, again: done, missing: done && s.boxOk && !s.noNeed && s.decide !== 'ok', fail: s.stage === 0 && !s.failBox })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const r = calc(n, c); n.decide = r ? 'wait' : 'none';
      K.log(n, '프로그램', r ? `고리 ${c.rings}÷${PER_RING}=${r.byRing} · 상자 ${c.boxes}÷${PER_BOX}=${r.byBox} → 최솟값 ${r.max}세트` : '구성품 하나를 몰라 최대 수량 미정', r ? '계산' : '보류', '조립표'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; n.boxOk = !n.failBox; K.log(n, '프로그램', `선물 세트 ${ORDER}개 주문 접수`, '접수', 'G1'); K.log(n, '프로그램', n.boxOk ? `상자 ${Math.min(c.boxes, ORDER)}개를 세트 자리에 놓음` : '상자 재고 조회 실패', n.boxOk ? '배치' : '실패', '상자'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); if (r) K.log(n, '프로그램', `고리 두 개씩 ${r.max}세트에 넣음 · ${r.ringLeft}개 남아 멈춤`, '배치', '고리'); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); });
      const r = calc(z, c);
      if (!r) return [K.frame(a, '① 세트 자리 4개가 펼쳐졌는데 상자 재고를 몰라요', '상자 수를 짐작해 넣지 않습니다.'), K.frame(b, '② 고리도 넣지 않고 멈췄어요', '한 구성품이라도 모르면 최솟값을 정할 수 없습니다.'), K.frame(z, '③ 최대 수량 미정', '빠진 품목을 확인한 뒤 다시 계산합니다.')];
      return [
        K.frame(a, `① 빈 상자 ${Math.min(c.boxes, ORDER)}개가 펼쳐지고 고리 자리가 두 칸씩`, '세트 하나에 상자 1개, 고리 2개가 들어갑니다.', [['stock-b', 'set-1', '상자 꺼냄', 'info']]),
        K.frame(b, `② 고리가 두 개씩 ${r.max}세트에 들어갔어요`, r.ringLeft && r.max < ORDER ? `남은 고리 ${r.ringLeft}개는 다음 자리 옆에서 멈춥니다. 한 개로는 세트가 안 됩니다.` : '모자란 자리 없이 들어갔습니다.', [['stock-r', 'set-1', '두 개씩', 'ok']]),
        K.frame(z, r.short ? `③ 세트 ${r.max + 1}의 빈 칸 — ${r.low} 부족` : `③ ${r.max}세트 모두 가능`, `가장 모자란 구성품(${r.low})이 세트 수를 정합니다. 최대 ${r.max}세트.`, r.short ? [[`set-${r.max + 1}`, r.low === '고리' ? 'bom-ring' : 'bom-box', `${r.low} 부족`, 'bad']] : [['bom-ring', 'gate', '포장 결정', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decide = 'ok'; n.packed = calc(n, c).max; K.log(n, '사람', `부족 부품 확인 → ${n.packed}세트 부분 포장 결정`, '결정', 'G1'); K.log(n, '프로그램', `세트 ${n.packed}개 포장 완료 표시 · 나머지 ${ORDER - n.packed}세트 대기`, '완료', 'G1'); }), `${calc(s, c).max}세트만 먼저 포장했어요`, '나머지는 부품이 들어오면 이어서 만듭니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '부분 포장 안 함 — 4세트 모두 대기', '보류', 'G1'); }), '부분 포장을 하지 않기로 했어요', '포장 0세트. 계산 결과는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '포장 결정 다시 요청 — 이전 결정 쓰지 않음', '대기', 'G1'); settle(n); }), '포장 결정을 다시 기다려요', '최신 계산으로 다시 결정합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '같은 세트 주문 G1 재전달 → 기존 주문에 묶음', '제외', 'G1'); }), '같은 세트 주문이 또 들어왔어요', `주문은 1건 그대로, 포장 ${s.packed}세트 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noNeed = true; K.log(n, '프로그램', '구성표 고리 필요량 빈칸 → 0개로 보지 않음', '보류', '구성표'); settle(n); }), '구성표에 고리 필요량이 비었어요', '빈칸을 0으로 치면 고리 없이 세트가 무한히 됩니다. 최대 수량 미정.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noNeed = false; K.log(n, '사람', `구성표 고리 ${PER_RING}개 확인해 입력`, '보완', '구성표'); settle(n); }), '구성표를 채워 다시 계산했어요', '확인한 필요량으로만 계산합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failBox = true; }), '시험: 상자 재고 조회가 실패합니다', '고리 재고는 보이지만 상자 수는 모릅니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.boxOk = true; n.failBox = false; K.log(n, '프로그램', `빠진 상자 재고만 다시 확인 → ${c.boxes}개`, '복구', '상자'); settle(n); }), '빠진 상자 재고를 확인해 최솟값을 다시 구했어요', '고리 재고는 다시 세지 않았습니다.', [['stock-b', 'bom-box', '확인됨', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage === 3, v = (k) => !on ? '-' : r ? r[k] : '미정';
    return { maxSets: v('max'), short: v('short'), ringShort: v('ringShort'), ringLeft: v('ringLeft'), packed: s.packed, orders: s.stage ? 1 : 0,
      status: !s.stage ? '-' : !on ? '배치 중' : !r ? '미정' : { wait: '결정 대기', ok: '부분 포장', no: '전부 대기' }[s.decide] };
  },
  observe(s, c) {
    const r = calc(s, c);
    if (!s.stage) return `주문 전입니다. 고리 ${c.rings}개, 상자 ${c.boxes}개.`;
    if (!r) return '구성품 하나를 몰라 최대 세트 수를 정하지 않았습니다.';
    return `최대 ${r.max}세트, 주문 부족 ${r.short}세트. 포장 ${s.packed}세트.`;
  },
  render(s, c) {
    const st = s.stage, r = calc(s, c), placeB = st >= 1 && s.boxOk ? Math.min(c.boxes, ORDER) : 0, placeR = st >= 2 && r ? r.max : 0;
    const left = st >= 2 && r && r.max < ORDER ? r.ringLeft : 0, stopAt = r ? r.max + 1 : 0;
    const ring = (k, tone, sub) => K.tag({ fid: 'r-' + k, text: '고리', sub, tone });
    const inPool = []; for (let k = placeR * PER_RING + 1; k <= c.rings; k++) if (!(left && k <= placeR * PER_RING + left)) inPool.push(ring(k, '', '부품 통'));
    const pool = K.tray('부품 통 · 고리', inPool.join(''), { count: inPool.length, unit: '개', row: true, id: 'stock-r', empty: '통 비어 있음' });
    const bx = []; for (let k = placeB + 1; k <= c.boxes; k++) bx.push(K.tag({ fid: 'b-' + k, text: '상자', sub: '재고' }));
    const boxes = K.tray('상자 재고', st >= 1 && !s.boxOk ? K.note('조회 실패 — 수량 모름', 'bad') : bx.join(''), { count: st >= 1 && !s.boxOk ? '?' : bx.length, unit: '개', row: true, id: 'stock-b', tone: st >= 1 && !s.boxOk ? 'bad' : '', empty: '남은 상자 없음' });
    const sets = Array.from({ length: ORDER }, (_, i) => i + 1).map((i) => {
      const box = i <= placeB ? K.tag({ fid: 'b-' + i, text: '상자', tone: s.decide === 'ok' && i <= s.packed ? 'ok' : 'info', sub: s.decide === 'ok' && i <= s.packed ? '포장 완료' : '세트 ' + i }) : K.tag({ text: '상자 칸', sub: st && s.boxOk ? '상자 없음' : '비어 있음', tone: st && s.boxOk ? 'stop' : 'dim' });
      const slots = [1, 2].map((j) => { const k = (i - 1) * PER_RING + j; return i <= placeR ? ring(k, 'ok', '세트 ' + i) : K.tag({ text: '고리 자리', sub: '빈칸', tone: 'dim' }); }).join('');
      const wait = i === stopAt && left ? Array.from({ length: left }, (_, j) => ring(placeR * PER_RING + j + 1, 'stop', '옆에서 멈춤')).join('') : '';
      return K.tray(`세트 ${i}`, st ? box + slots + wait : '', { id: 'set-' + i, row: true, tone: s.decide === 'ok' && i <= s.packed ? 'ok' : i === stopAt && st === 3 && r && r.short ? 'bad' : '', empty: '주문 전' });
    }).join('');
    const bom = K.table({ cap: '조립표', id: 'bom', cols: ['구성품', '세트당', '보유', '가능'], rows: [
      { fid: 'bom-ring', tone: st === 3 && r && r.low === '고리' && r.short ? 'stop' : '', cells: ['고리', s.noNeed ? '빈칸' : PER_RING + '개', c.rings + '개', st === 3 && r ? r.byRing + '세트' : '-'] },
      { fid: 'bom-box', tone: st === 3 && r && r.low === '상자' && r.short ? 'stop' : st >= 1 && !s.boxOk ? 'bad' : '', cells: ['상자', PER_BOX + '개', st >= 1 && !s.boxOk ? '?' : c.boxes + '개', st === 3 && r ? r.byBox + '세트' : '-'] }] });
    const res = K.sheet({ title: '구성 결과', tag: st === 3 ? (r ? `최대 ${r.max}세트` : '미정') : '계산 전', tone: st === 3 ? (r ? (r.short ? 'stop' : 'ok') : 'stop') : '', rows: [['주문', ORDER + '세트'], ['주문 부족', st === 3 && r ? r.short + '세트' : '-', st === 3 && r && r.short ? 'hit' : ''], ['고리 부족', st === 3 && r ? r.ringShort + '개' : '-'], ['만들면 남는 고리', st === 3 && r ? r.ringLeft + '개' : '-']] });
    const g = K.gate({ who: '포장 담당자', state: st < 3 || !r ? 'off' : { wait: 'wait', ok: 'ok', no: 'no' }[s.decide], label: st === 3 && !r ? '최대 수량 미정 — 결정할 수 없음' : s.decide === 'wait' ? '부족 부품 확인, 부분 포장 여부 결정' : s.decide === 'ok' ? `${s.packed}세트 부분 포장` : s.decide === 'no' ? '부분 포장 안 함 — 포장 0' : undefined });
    return K.cols(K.rowsOf(pool, boxes), K.rowsOf(sets), K.rowsOf(bom, res, g, s.failBox && !st ? K.note('시험 중: 상자 재고 조회 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '구성표 보고 세트당 부품 세기' }, { n: 2, what: '부품마다 창고 수량 확인' }, { n: 2, what: '부품마다 나눗셈해 가능 세트 계산' }, { n: 1, what: '가장 적은 값 고르기' }], after: [{ n: 1, what: '부족 부품 보고 부분 포장 결정' }], note: '교육용 가정: 구성품 두 개 기준입니다. 나눗셈과 최솟값은 프로그램이, 부분 포장 결정은 사람이 합니다.' }; },
};
