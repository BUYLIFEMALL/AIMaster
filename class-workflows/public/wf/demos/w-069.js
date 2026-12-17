// W-069 반입 상품 재판매 분류 — 반품 상자 5개(정상 3·흠집 2) → 검수 대기로 분리 → 승인한 정상 3개만 판매 선반(가용 3) · 흠집 2개 보류
// 설계
// (가) 작업물: 반품 상자 R1~R5(fid rb-1~5, 상태 도장 칩) · 반품 전용 선반 · 검수 줄(정상/흠집/미검수) · 판매 반영 대기 칸 · 판매 선반 · 보류 칸
//      · 가용 수량 막대 · 반품 번호별 반영 이력 표 · 판매 반영 관문
// (나) ① rb-1~5 가 “도착한 반품”에서 반품 전용 선반으로 이동, 가용 막대 0 유지
//      ② 검수자 도장 기록을 읽어 칩이 “정상”·“흠집”으로 바뀌며 정상 줄과 흠집 줄로 나뉨
//      ③ 흠집 rb-4·5 는 보류 칸으로, 정상 rb-1~3 은 판매 선반 앞 “판매 반영 대기”에서 멈춤 → approve 뒤 판매 선반으로 이동, 가용 3
// (다) 직접 바꿔 보기: recheck(흠집 R5 재검수 통과) → 판매 4·보류 1 / 고유 예외 uninsp(R3 미검수) → 판매 2·보류 2·미검수 1
// (라) 기본 start·approve → 판매 3·보류 2 / again(같은 반품 입고) → 3·2 그대로 / missing(R2 반품 번호 빈칸) → 판매 0·번호 확인 1
//      reject → 판매 0 / start·fail·approve → 판매 2(선반 이동 하나 빠짐) → retry 반품 번호별 이력 확인 후 빠진 이동만 → 3
import * as K from '../kit.js';

const IDS = [1, 2, 3, 4, 5];
const gradeOf = (s, c, k) => {
  if (k === 2 && s.noNo2) return 'nono';
  if (k === 3 && c.uninsp) return 'none';
  if (k === 4) return 'scr';
  if (k === 5) return c.recheck ? 'ok' : 'scr';
  return 'ok';
};
const STAMP = { ok: '정상', scr: '흠집', none: '미검수', nono: '번호 없음' };
const groups = (s, c) => { const g = { ok: [], scr: [], none: [], nono: [] }; for (const k of IDS) g[gradeOf(s, c, k)].push(k); return g; };

export const def = {
  id: 'W-069',
  ask: '반품이 돌아오면, 바로 판매 재고에 다시 넣어도 될까요?',
  hint: '“반품 상자 5개 입고”를 누르면 상자가 반품 전용 선반에 놓입니다.',
  cond0: { recheck: false, uninsp: false },
  conds: [
    { key: 'recheck', type: 'toggle', label: '흠집 상자 R5 재검수 통과' },
    { key: 'uninsp', type: 'toggle', label: '정상 상자 R3를 아직 검수 안 함' },
  ],
  metrics: [['sale', '판매 재고', '개'], ['waitSale', '반영 대기', '개'], ['hold', '보류', '개'], ['notInsp', '미검수', '개'], ['unmatched', '번호 확인', '개'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '반품 상자 5개 입고' },
    { key: 'approve', role: 'human', label: (s, c) => `정상 ${groups(s, c).ok.length}개 판매 재고 반영 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '판매 반영 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 검수해 반영 올리기' },
    { key: 'fill', role: 'fix', label: 'R2 반품 번호 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '반품 번호별 이력 보고 빠진 이동만' },
    { key: 'again', role: 'test', label: '같은 반품 입고 다시 받기' },
    { key: 'missing', role: 'test', label: 'R2 반품 번호 빼기' },
    { key: 'fail', role: 'test', label: '다음 선반 이동 도중 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, noNo2: false, decide: 'none', moved: [], skipped: [], failNext: false, again: 0, log: [], clock: 780 }; },
  can(s, key, c) {
    const done = s.stage === 3, wait = done && s.decide === 'wait';
    return ({ start: s.stage === 0, approve: wait && groups(s, c).ok.length > 0, reject: wait, revise: s.decide === 'no', fill: s.noNo2,
      retry: s.skipped.length > 0, again: done, missing: wait && !s.noNo2, fail: wait && !s.failNext })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const g = groups(n, c); n.decide = 'wait'; K.log(n, '프로그램', `정상 ${g.ok.length} 반영 대기 · 흠집 ${g.scr.length} 보류${g.none.length ? ` · 미검수 ${g.none.length}` : ''}${g.nono.length ? ` · 번호 확인 ${g.nono.length}` : ''}`, '대기', '반품'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; K.log(n, '프로그램', '반품 상자 R1~R5 반품 전용 선반에 등록 · 판매 재고 0 유지', '접수', 'R1~R5'); });
      const b = K.step(a, (n) => { n.stage = 2; for (const k of IDS) K.log(n, '프로그램', `R${k} 검수 도장 읽음 → ${STAMP[gradeOf(n, c, k)]}`, '분류', 'R' + k); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); });
      const g = groups(z, c);
      return [
        K.frame(a, '① 상자 5개가 반품 전용 선반에 놓였어요', '반품은 들어오자마자 팔 수 있는 재고가 아닙니다. 판매 수량 0 그대로.', [['back', 'sale', '판매 재고 0', 'stop']]),
        K.frame(b, `② 검수 도장 — 정상 ${g.ok.length}개, 흠집 ${g.scr.length}개`, `검수자가 실물에 찍은 도장대로 나눕니다.${g.none.length ? ' 도장이 없는 상자는 미검수로 남깁니다.' : ''}`, [['insp', 'back', '상태 도장', 'human']]),
        K.frame(z, `③ 흠집은 보류 칸, 정상 ${g.ok.length}개는 판매 선반 앞에서 멈춤`, '판매 재고에 넣는 것은 승인 뒤입니다. 아직 가용 0.', [['ready', 'gate', '반영 승인 대기', 'wait']]),
      ];
    }
    const move = (n, list) => { for (const k of list) { if (n.failNext && k === list[list.length - 1]) { n.failNext = false; n.skipped.push(k); K.log(n, '프로그램', `R${k} 선반 이동 중 끊김 — 이력 없음`, '실패', 'R' + k); continue; } if (n.moved.includes(k)) continue; n.skipped = n.skipped.filter((x) => x !== k); n.moved.push(k); K.log(n, '프로그램', `R${k} → 판매 선반 · 이력 기록`, '반영', 'R' + k); } };
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.decide = 'ok'; K.log(n, '사람', `정상 ${groups(n, c).ok.map((k) => 'R' + k).join('·')} 재판매 가능 확인 → 반영 승인`, '승인', '반품'); });
      const b = K.step(a, (n) => move(n, groups(n, c).ok.filter((k) => !n.moved.includes(k))));
      return [K.frame(a, '승인 — 정상 상자만 판매 선반으로', '흠집·미검수 상자는 승인 대상이 아닙니다.'), K.frame(b, b.skipped.length ? `${b.moved.length}개만 옮겨졌어요` : `판매 재고 ${b.moved.length}개`, b.skipped.length ? `R${b.skipped.join('·R')} 이동 기록이 없습니다. 반품 번호별 이력부터 봅니다.` : '가용 수량이 승인한 상자 수만큼만 늘었습니다.', [['ready', 'sale', '판매 선반으로', b.skipped.length ? 'stop' : 'ok']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '판매 반영 반려 — 선반 이동 0', '반려', '반품'); }), '판매 반영을 반려했어요', '상자는 판매 선반 앞에 남고 판매 재고는 0입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '다시 검수 기록 받음 — 이전 승인 쓰지 않음', '대기', '반품'); settle(n); }), '다시 반영 승인을 기다려요', '최신 검수 기록만 봅니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '같은 반품 R1~R5 재입고 신호 → 반품 번호가 이미 있음', '제외', 'R1~R5'); }), '같은 반품 입고가 또 들어왔어요', `반품 번호로 이미 받은 상자입니다. 판매 ${s.moved.length}개, 보류 ${groups(s, c).scr.length}개 그대로.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noNo2 = true; K.log(n, '프로그램', 'R2 반품 번호 빈칸 → 어느 주문 반품인지 확인 대기', '보류', '상자 2'); settle(n); }), '상자 하나에 반품 번호가 없어요', '번호가 없으면 판매 재고에 넣지 않습니다. 번호 확인 칸으로.', [['nono', 'back', '번호 확인', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noNo2 = false; K.log(n, '사람', '반품 번호 R2 확인해 입력', '보완', 'R2'); settle(n); }), '번호를 넣어 다시 나눴어요', '다시 반영 승인을 받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 선반 이동이 도중에 끊깁니다', '승인 뒤 마지막 상자 이동이 빠집니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', `반품 번호별 이력 확인: ${n.moved.map((k) => 'R' + k).join('·')} 있음 · R${n.skipped.join('·R')} 없음`, '조회', '이력'); const list = n.skipped; n.skipped = []; move(n, list); }), '빠진 선반 이동만 이어서 했어요', '이미 옮긴 상자를 한 번 더 더하지 않았습니다.', [['hist', 'sale', '빠진 것만', 'ok']])];
    return [];
  },
  facts(s, c) {
    const g = groups(s, c), on = s.stage >= 3;
    return { sale: s.moved.length, waitSale: on ? g.ok.filter((k) => !s.moved.includes(k)).length : 0, hold: on ? g.scr.length : 0, notInsp: on ? g.none.length : 0, unmatched: on ? g.nono.length : 0,
      status: !s.stage ? '-' : !on ? '검수 대기' : s.skipped.length ? '이동 누락' : { wait: '반영 대기', ok: '반영 완료', no: '반려' }[s.decide] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.stage) return '반품이 오기 전입니다. 판매 재고 0개.';
    return `판매 재고 ${f.sale}개, 반영 대기 ${f.waitSale}개, 보류 ${f.hold}개${f.notInsp ? `, 미검수 ${f.notInsp}개` : ''}.`;
  },
  render(s, c) {
    const st = s.stage, g = groups(s, c);
    const box = (k) => { const gr = st >= 2 ? gradeOf(s, c, k) : ''; return K.tag({ fid: 'rb-' + k, big: true, text: k === 2 && s.noNo2 ? '번호 ?' : 'R' + k, sub: gr ? STAMP[gr] + (k === 5 && c.recheck ? '(재검수)' : '') : '검수 전', tone: { ok: s.moved.includes(k) ? 'ok' : 'wait', scr: 'bad', none: 'dim', nono: 'stop' }[gr] || '' }); };
    const arrived = K.tray('도착한 반품', !st ? IDS.map(box).join('') : '', { row: true, count: st ? 0 : 5, unit: '개', empty: '선반으로 옮김' });
    const back = K.tray('반품 전용 선반', st === 1 ? IDS.map(box).join('') : st === 3 ? g.none.map(box).join('') : '', { id: 'back', row: true, count: st === 1 ? 5 : st === 3 ? g.none.length : 0, unit: '개', empty: st === 2 ? '검수 줄로' : '비어 있음' });
    const insp = K.table({ cap: '검수 기록 · 검수자 도장', id: 'insp', cols: ['반품', '도장', '다음'], empty: '아직 검수 전', rows: st >= 2 ? IDS.map((k) => { const gr = gradeOf(s, c, k); return { tone: { ok: '', scr: 'bad', none: 'dim', nono: 'stop' }[gr], cells: [k === 2 && s.noNo2 ? '빈칸' : 'R' + k, STAMP[gr], { ok: '판매 반영', scr: '보류', none: '검수 대기', nono: '번호 확인' }[gr]] }; }) : [] });
    const lines = st === 2 ? K.tray('정상 줄', g.ok.map(box).join(''), { row: true, count: g.ok.length, unit: '개' }) + K.tray('흠집 줄', g.scr.map(box).join(''), { row: true, count: g.scr.length, unit: '개', empty: '없음' }) : '';
    const ready = K.tray('판매 반영 대기', st === 3 ? g.ok.filter((k) => !s.moved.includes(k)).map(box).join('') : '', { id: 'ready', row: true, count: st === 3 ? g.ok.filter((k) => !s.moved.includes(k)).length : 0, unit: '개', tone: s.decide === 'no' ? 'bad' : '', empty: s.moved.length ? '판매 선반으로' : '없음' });
    const hold = K.tray('보류 칸', st === 3 ? g.scr.map(box).join('') : '', { row: true, count: st === 3 ? g.scr.length : 0, unit: '개', tone: st === 3 && g.scr.length ? 'bad' : '', empty: '없음' });
    const nono = K.tray('번호 확인', st === 3 ? g.nono.map(box).join('') : '', { id: 'nono', row: true, count: st === 3 ? g.nono.length : 0, unit: '개', empty: '없음' });
    const sale = K.tray('판매 선반', s.moved.map(box).join(''), { id: 'sale', row: true, count: s.moved.length, unit: '개', tone: s.moved.length ? 'ok' : '', empty: '판매 가능 0개' });
    const meter = K.meter({ label: `가용 수량 — 반품 ${IDS.length}개 중 판매 가능`, value: s.moved.length, max: IDS.length, text: `${s.moved.length}개 / ${IDS.length}개` });
    const hist = K.table({ cap: '반품 번호별 반영 이력', id: 'hist', cols: ['반품', '선반', '상태'], empty: '아직 이동 없음', rows: s.moved.map((k) => ({ tone: 'ok', cells: ['R' + k, '판매', '반영'] })).concat(s.skipped.map((k) => ({ tone: 'bad', cells: ['R' + k, '-', '이력 없음'] }))) });
    const gt = K.gate({ who: '검수자', state: st < 3 ? 'off' : { wait: 'wait', ok: 'ok', no: 'no' }[s.decide], label: s.decide === 'wait' ? '실물 상태 보고 재판매 가능 여부 결정' : undefined });
    return K.cols(K.rowsOf(arrived, back, insp), K.rowsOf(lines, ready, gt, hold, nono), K.rowsOf(sale, meter, hist, s.failNext ? K.note('시험 중: 다음 선반 이동이 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 5, what: '상자마다 열어 상태 보고 적기' }, { n: 1, what: '재고 장부에 반품 수량 넣기' }, { n: 1, what: '불량품 찾아 장부에서 다시 빼기' }], after: [{ n: 1, what: '검수 결과 보고 판매 반영 승인' }], note: '교육용 가정: 상자 5개 기준입니다. 실물 검수 도장은 검수자가 찍고, 나누기와 반영은 프로그램이, 반영 승인은 사람이 한 번 합니다.' }; },
};
