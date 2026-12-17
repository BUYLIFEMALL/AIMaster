// W-066 분할 배송 잔여 수량 관리 — 품목 A 10개 주문 · S1 4개 + S2 3개 = 누적 7 → 잔여 3개를 잔여 출고표로, 원주문은 부분 출고(배송 완료 0건)
// 설계
// (가) 작업물: 출고 기록 카드 S1·S2·S3(상자 칩 b-S1-1…) · 열 칸짜리 주문 막대 · 빈칸 칩 rem-8~rem-10 · 잔여 출고표 · 원주문 카드(상태 칩) · 보류 칸(초과분) · 확인 관문
// (나) ① S1 상자 b-S1-1~4 가 출고 기록에서 주문 막대 1~4칸으로 이동
//      ② S2 상자 b-S2-1~3 이 5~7칸으로 이동, 남은 8~10칸이 점선 빈칸 칩 rem-8~10 으로 드러남
//      ③ rem-8~10 이 잔여 출고표로 이동, 원주문 칩은 “부분 출고” 그대로
// (다) 직접 바꿔 보기: s3=3 → 누적 10·잔여 0·출고 완료 / 고유 예외 s3=4 → 초과 1 표시하고 S3 반영 보류(잔여 3), again(S2 중복 입력) → 잔여 3
// (라) 기본 start·approve → 누적 7·잔여 3·배송 완료 0·부분 출고 / missing(S2 수량 빈칸) → 잔여 미정 / reject(일정 보류) → 잔여 3·완료 0
//      fail(잔여표 갱신 실패)·start → 누적 7·잔여표 “갱신 실패” → retry 고유 출고 번호로 다시 계산해 표만 갱신 → 3
import * as K from '../kit.js';

const ORDER = 10;
const shipsOf = (s, c) => [{ no: 'S1', qty: 4 }, { no: 'S2', qty: s.noS2 ? null : 3 }].concat(c.s3 ? [{ no: 'S3', qty: c.s3 }] : []);
const calc = (s, c) => {            // 고유 출고 번호만 차례로 더한다. 넘치는 출고는 반영하지 않고 보류
  let cum = 0, over = 0, hold = null; const ok = [];
  for (const x of shipsOf(s, c)) {
    if (x.qty == null) return null;
    if (cum + x.qty > ORDER) { over = cum + x.qty - ORDER; hold = x; continue; }
    cum += x.qty; ok.push(x.no);
  }
  return { cum, rem: ORDER - cum, over, hold, ok };
};

export const def = {
  id: 'W-066',
  ask: '10개 중 7개를 보냈다면, 이 주문은 끝난 걸까요?',
  hint: '“출고 기록 받기”를 누르면 S1·S2 상자가 주문 막대를 채웁니다.',
  cond0: { s3: 0 },
  conds: [{ key: 's3', type: 'range', label: '추가 출고 S3', min: 0, max: 4, step: 1, unit: '개' }],
  metrics: [['cum', '누적 출고', '개'], ['remText', '잔여(잔여표)', ''], ['over', '초과 보류', '개'], ['done', '배송 완료 처리', '건'], ['status', '원주문', '']],
  actions: [
    { key: 'start', role: 'event', label: '출고 기록 받기' },
    { key: 'approve', role: 'human', label: (s, c) => { const r = calc(s, c); return r && r.rem === 0 ? '잔량 0 확인 — 배송 완료 처리' : '잔량·후속 출고 일정 확인'; }, tone: 'ok' },
    { key: 'reject', role: 'human', label: '후속 일정 보류', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '일정을 다시 잡아 확인 올리기' },
    { key: 'fill', role: 'fix', label: 'S2 수량 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '출고 번호로 다시 계산해 잔여표만 갱신' },
    { key: 'again', role: 'test', label: 'S2 출고 기록 한 번 더 입력' },
    { key: 'missing', role: 'test', label: 'S2 수량 칸 비우기' },
    { key: 'fail', role: 'test', label: '잔여표 갱신이 실패하게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, noS2: false, failNext: false, tableOk: true, dupS2: 0, decide: 'none', log: [], clock: 840 }; },
  can(s, key, c) {
    const done = s.stage === 3, r = calc(s, c);
    return ({ start: s.stage === 0, approve: done && r && s.tableOk && s.decide === 'wait', reject: done && r && s.tableOk && s.decide === 'wait', revise: s.decide === 'no', fill: s.noS2,
      retry: done && !s.tableOk && !!r, again: done && !s.noS2, missing: done && !s.noS2 && s.decide !== 'ok', fail: s.stage === 0 && !s.failNext })[key];
  },
  apply(s, key, c) {
    const table = (n) => { const r = calc(n, c);
      if (!r) { n.decide = 'none'; K.log(n, '프로그램', 'S2 수량 빈칸 → 잔여 미정', '보류', 'A-10'); return; }
      if (n.failNext) { n.failNext = false; n.tableOk = false; K.log(n, '프로그램', `누적 ${r.cum}개 계산 · 잔여표 갱신 실패`, '실패', '잔여표'); return; }
      n.tableOk = true; n.decide = 'wait'; K.log(n, '프로그램', `잔여표 갱신: ${r.rem}개 · 원주문 ${r.rem ? '부분 출고' : '출고 완료'}`, '갱신', '잔여표'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; K.log(n, '프로그램', '출고 S1 4개 반영', '반영', 'S1'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c);
        if (!r) K.log(n, '프로그램', 'S2 수량 빈칸 → 더하지 않음', '보류', 'S2');
        else { K.log(n, '프로그램', `출고 ${r.ok.slice(1).join('·')} 반영 → 누적 ${r.cum}개`, '반영', r.ok.slice(1).join('·')); if (r.hold) K.log(n, '프로그램', `${r.hold.no} ${r.hold.qty}개 → 주문 초과 ${r.over}개 · 반영 보류`, '보류', r.hold.no); } });
      const z = K.step(b, (n) => { n.stage = 3; table(n); });
      const r = calc(z, c);
      return [
        K.frame(a, '① 열 칸 주문 막대에 S1 상자 네 개', '출고 번호 S1로 한 번만 셉니다.', [['ship-S1', 'bar', 'S1 4개', 'ok']]),
        K.frame(b, !r ? '② S2 수량이 비어 더하지 못했어요' : r.hold ? `② 누적 ${r.cum}개 — ${r.hold.no}는 ${r.over}개 넘쳐 보류` : `② 누적 ${r.cum}개, 남은 ${r.rem}칸이 점선으로`, !r ? '빈 수량을 0으로 치지 않습니다.' : r.hold ? '주문보다 많이 보낼 수는 없습니다. 넘친 출고는 반영하지 않고 확인을 기다립니다.' : '빈칸이 곧 아직 안 보낸 수량입니다.', r && r.hold ? [['ship-' + r.hold.no, 'hold', `초과 ${r.over}개`, 'bad']] : []),
        K.frame(z, !r ? '③ 잔여 미정 — 보완 대기' : !z.tableOk ? '③ 잔여표 갱신이 실패했어요' : r.rem ? `③ 빈 ${r.rem}칸이 잔여 출고표로, 원주문은 부분 출고` : '③ 잔여 0 — 출고 완료', !r ? '수량을 받은 뒤 다시 계산합니다.' : !z.tableOk ? `누적 ${r.cum}개는 계산됐지만 표에 안 적혔습니다. 출고를 다시 하지 않고 표만 고칩니다.` : r.rem ? '배송 완료로 바꾸지 않습니다. 잔량 확인이 남았습니다.' : '모든 수량이 나갔습니다. 담당자 확인 뒤 배송 완료 처리합니다.', r && z.tableOk ? [['bar', 'remt', `잔여 ${r.rem}개`, r.rem ? 'wait' : 'ok']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decide = 'ok'; const r = calc(n, c); K.log(n, '사람', r.rem ? `잔여 ${r.rem}개 후속 출고 일정 확인` : '잔량 0 확인 → 배송 완료 처리', '확인', 'A-10'); }), calc(s, c).rem ? `담당자가 잔여 ${calc(s, c).rem}개를 확인했어요 — 배송 완료는 아직` : '배송 완료로 처리했어요', calc(s, c).rem ? `잔여 ${calc(s, c).rem}개가 0이 되기 전에는 완료로 바꾸지 않습니다.` : '잔여 0을 확인한 뒤에만 완료입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '후속 출고 일정 보류 — 다시 잡기', '보류', 'A-10'); }), '후속 출고 일정을 보류했어요', '잔여표는 그대로 남고 완료 처리는 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decide = 'wait'; K.log(n, '프로그램', '새 일정으로 다시 확인 요청 — 이전 결정 쓰지 않음', '대기', 'A-10'); }), '새 일정으로 다시 확인을 기다려요', '잔여 수량은 그대로입니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dupS2++; K.log(n, '프로그램', '출고 S2 재입력 → 같은 출고 번호라 제외', '제외', 'S2'); }), '같은 출고 S2가 또 입력됐어요', `출고 번호가 같아 한 번만 셉니다. 잔여 ${calc(s, c) ? calc(s, c).rem : '미정'}개 그대로.`, [['dup', 'bar', '이미 센 번호', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noS2 = true; K.log(n, '프로그램', 'S2 수량 빈칸 → 누적·잔여 미정', '보류', 'S2'); table(n); }), 'S2 수량이 비었어요', '빈칸을 0으로 치면 잔여가 6개로 잘못 늘어납니다. 잔여 미정.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noS2 = false; K.log(n, '사람', 'S2 수량 3개 확인해 입력', '보완', 'S2'); table(n); }), 'S2 수량을 넣어 다시 계산했어요', '고유 출고 번호로만 더합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 잔여표 갱신이 실패합니다', '누적 계산은 되지만 표에 적히지 않습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', `출고 번호 ${calc(n, c).ok.join('·')}로 누적 다시 계산 (출고는 그대로)`, '조회', '잔여표'); table(n); }), '출고 번호로 다시 계산해 표만 고쳤어요', '출고를 다시 하거나 두 번 더하지 않았습니다.', [['bar', 'remt', '표만 갱신', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage === 3;
    const remV = !on ? '-' : !r ? '미정' : s.tableOk ? r.rem : '갱신 실패';   // 위 숫자 칸은 «3개»처럼 단위를 붙인 remText 로
    return { cum: !on ? '-' : r ? r.cum : '미정', rem: remV, remText: typeof remV === 'number' ? remV + '개' : remV, over: on && r ? r.over : 0, done: s.decide === 'ok' && r && r.rem === 0 ? 1 : 0,
      status: !s.stage ? '-' : !on ? '반영 중' : !r ? '보류' : r.rem ? '부분 출고' : '출고 완료' };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.stage) return `주문 ${ORDER}개. 출고 기록을 받기 전입니다.`;
    return `누적 ${f.cum}개, 잔여 ${f.rem}${typeof f.rem === 'number' ? '개' : ''}. 원주문 ${f.status}, 배송 완료 처리 ${f.done}건.`;
  },
  render(s, c) {
    const st = s.stage, r = calc(s, c), ships = shipsOf(s, c);
    const placed = (x) => r && r.ok.includes(x.no) && (x.no === 'S1' ? st >= 1 : st >= 2);
    const box = (x, i, tone, sub) => K.tag({ fid: `b-${x.no}-${i}`, text: x.no, sub, tone });
    const shipT = ships.map((x) => K.tray(`출고 ${x.no}`, x.qty == null ? K.note('수량 빈칸', 'stop') : placed(x) || (r && r.hold && r.hold.no === x.no && st >= 2) ? '' : Array.from({ length: x.qty }, (_, i) => box(x, i + 1)).join(''), { id: 'ship-' + x.no, row: true, count: x.qty == null ? '?' : x.qty, unit: '개', tone: x.qty == null ? 'stop' : '', empty: placed(x) ? '막대에 반영' : '보류 칸으로' })).join('');
    const dup = s.dupS2 ? K.tray('같은 번호 재입력', K.note(`S2 ${s.dupS2}번 더 입력 → 제외`), { id: 'dup', tone: 'dim' }) : '';
    const cells = []; for (const x of ships) if (placed(x)) for (let i = 1; i <= x.qty; i++) cells.push(box(x, i, 'ok', '출고'));
    const remN = r && st >= 2 ? r.rem : 0, from = ORDER - remN + 1;
    const remTags = Array.from({ length: remN }, (_, i) => K.tag({ fid: 'rem-' + (from + i), text: `${from + i}번 칸`, sub: '미출고', tone: 'wait' })).join('');
    const inBar = st === 2 || (st === 3 && !s.tableOk);
    const blank = ORDER - cells.length - (inBar ? remN : 0);
    const bar = K.tray(`주문 막대 · 품목 A ${ORDER}개`, cells.join('') + (inBar ? remTags : '') + Array.from({ length: blank }, () => K.tag({ text: '·', sub: '빈 칸', tone: 'dim' })).join(''), { id: 'bar', row: true, count: cells.length, unit: '개 출고' });
    const order = K.doc({ title: '원주문 A-10', tag: def.facts(s, c).status, tone: !st ? '' : !r ? 'stop' : r.rem ? 'wait' : 'ok', lines: [['주문', ORDER + '개'], ['누적 출고', st === 3 && r ? r.cum + '개' : st === 3 ? '' : '-', st === 3 && !r ? 'miss' : ''], ['배송 완료', def.facts(s, c).done ? '처리함' : '아직']] });
    const remt = K.tray('잔여 출고표', st === 3 && r && s.tableOk ? remTags : st === 3 && !s.tableOk ? K.note('갱신 실패 — 이전 표 그대로', 'bad') : '', { id: 'remt', row: true, count: st === 3 && r && s.tableOk ? remN : 0, unit: '개', tone: st === 3 && !s.tableOk ? 'bad' : '', empty: st === 3 && r ? '남은 수량 없음' : '아직 없음' });
    const hold = K.tray('보류 칸 · 초과 출고', r && r.hold && st >= 2 ? Array.from({ length: r.hold.qty }, (_, i) => box(r.hold, i + 1, 'bad', '반영 보류')).join('') + K.note(`주문보다 ${r.over}개 많음`, 'bad') : '', { id: 'hold', row: true, empty: '없음' });
    const g = K.gate({ who: '출고 담당자', state: st < 3 || !r || !s.tableOk ? 'off' : { wait: 'wait', ok: 'ok', no: 'no', none: 'off' }[s.decide], label: s.decide === 'wait' ? (r && r.rem ? '잔량과 다음 출고 일정 확인' : '잔량 0 확인') : s.decide === 'no' ? '일정 보류 — 완료 처리 0' : undefined });
    return K.cols(K.rowsOf(shipT, dup), K.rowsOf(bar, order), K.rowsOf(remt, hold, g, s.failNext && !st ? K.note('시험 중: 잔여표 갱신 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 2, what: '출고 기록마다 수량 찾기' }, { n: 1, what: '중복 입력 눈으로 골라내기' }, { n: 1, what: '주문량에서 빼 잔여 계산' }, { n: 1, what: '잔여 목록에 옮겨 적기' }, { n: 1, what: '잔량 확인하고 일정 잡기' }], after: [{ n: 1, what: '잔량과 후속 출고 일정 확인' }], note: '교육용 가정: 출고 2건 기준입니다. 고유 번호로 더하고 빼는 일은 프로그램이, 일정 확인은 사람이 합니다.' }; },
};
