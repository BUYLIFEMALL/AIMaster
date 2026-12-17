// W-049 반복 이용 고객 갱신 준비 — 종료 30일 전 계약 4건 → 해지 확정 C4 제외 → 3건에 직전 협의 메모 → 가상 상담 일정 3(점선) · 원계약 기간 고정
// 설계(W-045 견적 만료와 다른 점: 대상이 “계약”, 결과물이 “상담 일정 제안”, 바뀌면 안 되는 것이 “원계약 기간”)
// (가) 작업물: 계약 카드 C1~C4(fid k-Cn · 계약 보관함 → 갱신 대상 → 제외함) · 갱신 달력(종료일 30일 전 선 · 원계약 막대 · 상담 점선 막대)
//      · 직전 협의 메모 줄 · 상담 제안표 · 관문
// (나) 장면 ① 달력에 “종료 30일 전” 선이 생기고 계약 카드 4장이 보관함에서 갱신 대상으로 잡힘(line → targets 선)
//      장면 ② 해지 확정 C4 카드가 제외함으로 빠지고 C1~C3 카드에 직전 협의 메모 줄이 붙음
//      장면 ③ 달력 각 계약 줄에 가상 상담 점선 막대 3개 · 원계약 막대는 그대로(고정 칩) → 사람이 제안 결정
// (다) conds.prep 20 → 종료(+30일)가 준비 기간 밖 → 오늘 상담 대상 0건
// (라) 기본 → 잡힘 4, 제외 1, 제안 3, 확정 3, 기간 변경 0 · 조건 20일 → 0 · 중복 → 3 그대로 · 누락(C2 협의 내역 빈칸) → 보류 1, 제안 2
//      반려 → 확정 0 · 실패 fail→start(이력 조회 C3에서 끊김) → 제안 2, 미확인 2 → retry(마지막 해지 상태부터) → 제안 3, 제외 1 · 예외 C2 추가 해지 → 제안 2
import * as K from '../kit.js';

const IDS = ['C1', 'C2', 'C3', 'C4'], END = 30;
const MEMO = { C1: '단가 유지 원함', C2: '인원 늘릴 예정', C3: '담당자 바뀜', C4: '해지 통보 받음' };
function stOf(s, c, id) {
  if (!s.caught || END > c.prep) return 'out';
  if (s.cut && IDS.indexOf(id) >= 2) return 'unverified';
  if (!s.filtered) return 'caught';
  if (id === 'C4' || (id === 'C2' && s.extra)) return 'excluded';
  if (id === 'C2' && s.noMemo) return 'hold';
  return s.conf.includes(id) ? 'confirmed' : 'prop';
}
const of = (s, c, ...st) => IDS.filter((id) => st.includes(stOf(s, c, id)));
const phase = (s, c) => !s.started ? 'ready' : s.rej ? 'rejected' : of(s, c, 'unverified').length ? 'failed' : of(s, c, 'prop').length ? 'review' : of(s, c, 'confirmed').length ? 'done' : of(s, c, 'caught').length ? 'sorting' : 'empty';
const dd = (m) => m === 0 ? '오늘' : m > 0 ? `+${m}일` : `${m}일`;

export const def = {
  id: 'W-049',
  ask: '계약이 끝나기 전에, 누구와 갱신 상담을 잡아야 할까요?',
  hint: '“갱신 점검일 돌리기”를 누르면 달력이 종료가 가까운 계약을 잡아냅니다.',
  cond0: { prep: 30 },
  conds: [{ key: 'prep', type: 'range', label: '갱신 준비 기간(종료일 전)', min: 10, max: 60, step: 5, unit: '일' }],
  metrics: [['caught', '잡힌 계약', '건'], ['excluded', '해지 제외', '건'], ['proposals', '상담 제안', '건'], ['unverified', '미확인', '건'], ['periodChanged', '기간 변경', '건']],
  actions: [
    { key: 'start', role: 'event', label: '갱신 점검일 돌리기' },
    { key: 'approve', role: 'human', label: '고객 의사·협의 내역 읽고 상담 제안 결정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '제안 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '제안을 고쳐 다시 올리기' },
    { key: 'fill', role: 'fix', label: 'C2 협의 내역 찾아 넣기' },
    { key: 'retry', role: 'fix', label: '마지막 해지 상태부터 다시 확인' },
    { key: 'again', role: 'test', label: '같은 점검 다시 돌리기' },
    { key: 'missing', role: 'test', label: 'C2 직전 협의 내역 비우기' },
    { key: 'fail', role: 'test', label: '다음 점검에서 이력 조회 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'C2도 해지 확정으로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, caught: false, filtered: false, scheduled: false, cut: false, failNext: false, noMemo: false, extra: false, conf: [], rej: false, dup: 0, log: [], clock: 480 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.noMemo && s.scheduled, retry: p === 'failed',
      again: s.started, missing: p === 'review' && !s.noMemo && !s.extra, fail: p === 'ready' && !s.failNext, edge: p === 'review' && !s.extra && !s.noMemo })[key];
  },
  apply(s, key, c) {
    const note = (n) => of(n, c, 'prop', 'hold', 'excluded', 'unverified').forEach((id) => { const st = stOf(n, c, id);
      K.log(n, '프로그램', st === 'excluded' ? `${id} 해지 확정 → 제외` : st === 'unverified' ? `${id} 이력 조회 끊김 → 미확인 보류` : st === 'hold' ? `${id} 협의 내역 빈칸 → 제안 보류` : `${id} 직전 협의 “${MEMO[id]}” 붙임`, st === 'prop' ? '대조' : '보류', id); });
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.caught = true; if (n.failNext) { n.cut = true; n.failNext = false; } K.log(n, '프로그램', `점검일 · 준비 기간 ${c.prep}일 → 종료 +30일 계약 ${of(n, c, 'caught', 'unverified').length}건 잡음`, '접수'); });
      const b = K.step(a, (n) => { n.filtered = true; note(n); });
      const z = K.step(b, (n) => { n.scheduled = true; K.log(n, '프로그램', `가상 상담 일정 ${of(n, c, 'prop').length}개 제안 · 원계약 기간 변경 0`, of(n, c, 'prop').length ? '대기' : '없음'); });
      const got = of(a, c, 'caught', 'unverified').length;
      return [
        K.frame(a, got ? `① 종료 30일 전 선이 계약 카드 ${got}장을 잡았어요` : `① 준비 기간 ${c.prep}일 안에 든 계약이 없어요`, got ? '종료일과 준비 기간만 비교합니다.' : '종료가 +30일이라 오늘 상담 대상은 0건입니다.', got ? [['line', 'targets', '준비 기간 안', 'info']] : []),
        K.frame(b, b.cut ? '② 이력 조회가 C3에서 끊겼어요' : got ? '② 해지 확정 카드가 빠지고 메모가 붙었어요' : '② 걸러낼 계약이 없어요', b.cut ? '확인하지 못한 C3·C4는 제안하지 않고 보류합니다.' : '해지 확정은 제안하지 않습니다. 남은 카드에는 직전 협의 내역을 붙입니다.'),
        K.frame(z, of(z, c, 'prop').length ? `③ 가상 상담 일정 ${of(z, c, 'prop').length}개가 점선으로 떴어요` : '③ 제안할 상담이 없어요', '원계약 막대는 그대로 고정입니다. 일정은 사람이 정하기 전까지 점선입니다.', of(z, c, 'prop').length ? [['offers', 'gate', '결정 전 확정 0건', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.conf = n.conf.concat(of(n, c, 'prop')); K.log(n, '사람', `협의 내역 확인 → 상담 제안 ${n.conf.join('·')} 결정`, '승인'); }), '상담 제안을 결정했어요', '갱신 목록에 올라도 계약 기간은 한 칸도 바뀌지 않았습니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rej = true; K.log(n, '사람', '상담 제안 반려', '반려'); }), '반려 — 확정 0건', '일정 초안과 메모는 남깁니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rej = false; K.log(n, '프로그램', '제안 다시 올림 — 이전 결정은 쓰지 않음', '대기'); }), '다시 결정 대기', '최신 제안만 봅니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 점검일 재실행 → 계약 번호 같음 → 제안 그대로', '제외'); }), '같은 점검이 또 돌았어요', `상담 제안은 ${of(s, c, 'prop', 'confirmed').length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noMemo = true; K.log(n, '프로그램', 'C2 협의 내역 빈칸 → 제안 보류', '보류', 'C2'); }), 'C2의 협의 내역이 비었어요', '고객 의사를 모르면 상담을 제안하지 않고 보류합니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noMemo = false; K.log(n, '사람', `C2 협의 내역 “${MEMO.C2}” 입력`, '보완', 'C2'); }), 'C2 협의 내역을 채웠어요', 'C2가 다시 제안 후보가 됩니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 점검에서 이력 조회가 끊겨요', 'C3부터 확인하지 못하게 됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.cut = false; K.log(n, '프로그램', '마지막 해지 상태 C3부터 다시 조회', '복구', 'C3'); of(n, c, 'prop', 'excluded').filter((id) => IDS.indexOf(id) >= 2).forEach((id) => K.log(n, '프로그램', stOf(n, c, id) === 'excluded' ? `${id} 해지 확정 → 제외` : `${id} 직전 협의 “${MEMO[id]}” 붙임`, '대조', id)); }), 'C3부터 다시 확인했어요', 'C1·C2는 다시 조회하지 않았습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.extra = true; K.log(n, '프로그램', 'C2 해지 확정 → 제외', '제외', 'C2'); }), 'C2도 해지 — 제안 2건', '해지 카드는 제외함으로 옮겨지고 상담 점선도 사라집니다.', [['k-C2', 'out', '해지 확정', 'dim']])];
    return [];
  },
  facts(s, c) {
    return { caught: s.caught ? of(s, c, 'caught', 'prop', 'confirmed', 'hold', 'excluded', 'unverified').length : 0, excluded: of(s, c, 'excluded').length, proposals: s.filtered ? of(s, c, 'prop', 'confirmed').length : 0, confirmed: of(s, c, 'confirmed').length,
      hold: of(s, c, 'hold').length, unverified: of(s, c, 'unverified').length, periodChanged: 0, dup: s.dup, phase: phase(s, c) };
  },
  observe(s, c) {
    const p = phase(s, c), f = def.facts(s, c);
    if (p === 'ready') return '갱신 점검이 돌기 전입니다.';
    if (p === 'sorting') return `계약 ${f.caught}건을 잡았습니다. 해지 여부를 대조하는 중입니다.`;
    if (p === 'failed') return `미확인 ${f.unverified}건 보류. 확인된 제안 ${f.proposals}건.`;
    if (p === 'rejected') return '반려됨. 확정 0건, 일정 초안은 남아 있습니다.';
    return `상담 제안 ${f.proposals}건, 제외 ${f.excluded}건${f.hold ? `, 보류 ${f.hold}건` : ''}, 계약 기간 변경 0건.`;
  },
  render(s, c) {
    const p = phase(s, c), props = of(s, c, 'prop', 'confirmed');
    const card = (id, st) => K.doc({ fid: 'k-' + id, small: true, title: `계약 ${id}`, tag: { excluded: '해지 확정', hold: '협의 빈칸', unverified: '미확인', confirmed: '제안 결정', prop: '제안 후보', caught: '잡힘' }[st], tone: { excluded: 'dim', hold: 'stop', unverified: 'bad', confirmed: 'ok', prop: 'wait' }[st],
      lines: [['종료', `+${END}일`], ['기간', '1년 · 고정']].concat(s.filtered && st !== 'unverified' ? [['협의', id === 'C2' && s.noMemo ? '' : MEMO[id], id === 'C2' && s.noMemo ? 'miss' : 'hit']] : []) });
    const rows = [{ label: '준비 선', bars: s.caught ? [{ ln: 'line', from: END - c.prep, to: END, text: `종료 ${c.prep}일 전부터`, tone: 'info', dashed: true }] : [] }].concat(IDS.map((id, i) => {
      const st = stOf(s, c, id), bars = [{ from: -10, to: END, text: st === 'excluded' ? '원계약 · 해지' : '원계약(고정)', tone: st === 'excluded' ? 'dim' : 'ok' }];
      if (s.scheduled && ['prop', 'confirmed'].includes(st)) bars.push({ from: 4 + i * 3, to: 7 + i * 3, text: st === 'confirmed' ? '상담' : '상담?', tone: st === 'confirmed' ? 'ok' : 'wait', dashed: st !== 'confirmed' });
      return { label: id, bars };
    }));
    const cal = K.timeline({ cap: '갱신 달력', start: -10, end: 40, tick: 10, fmt: dd, rows });
    const box = K.tray('계약 보관함', of(s, c, 'out').map((id) => card(id, 'out')).join(''), { count: of(s, c, 'out').length, grid: true, empty: '모두 꺼냄' });
    const tg = of(s, c, 'caught', 'prop', 'confirmed', 'hold', 'unverified');
    const tgt = K.tray('갱신 대상', tg.map((id) => card(id, stOf(s, c, id))).join(''), { id: 'targets', count: tg.length, grid: true, empty: s.caught ? '대상 0건' : '점검 전' });
    const ex = K.tray('제외함', of(s, c, 'excluded').map((id) => card(id, 'excluded')).join(''), { id: 'out', count: of(s, c, 'excluded').length, tone: 'dim', grid: true, empty: '제외 없음' });
    const tbl = s.scheduled ? K.table({ cap: '상담 제안(가상)', id: 'offers', cols: ['계약', '상담일', '상태'], empty: '제안 0건', rows: props.map((id) => ({ cells: [id, dd(4 + IDS.indexOf(id) * 3), K.h(K.chip(stOf(s, c, id) === 'confirmed' ? '제안 결정' : '결정 대기', stOf(s, c, id) === 'confirmed' ? 'ok' : 'wait'))] })) }) : K.tray('상담 제안(가상)', '', { empty: '아직 없음' });
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: p === 'review' ? '고객 의사·협의 내역 보고 제안 결정' : p === 'failed' ? '미확인 계약 재확인 먼저' : undefined });
    return K.cols(K.rowsOf(cal, box), K.rowsOf(tgt, ex), K.rowsOf(tbl, g, K.big('계약 기간 변경', '0건', 'ok'), s.dup ? K.note(`같은 점검 ${s.dup}번 더 → 제안 그대로`) : '', s.failNext ? K.note('시험 중: 다음 점검에서 이력 조회 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 4, what: '계약서 열어 종료일 확인' }, { n: 4, what: '해지 여부·지난 협의 찾아보기' }, { n: 3, what: '상담 일정 따로 잡기' }], after: [{ n: 1, what: '협의 메모 보고 제안 결정' }], note: '교육용 가정: 종료일 대조·해지 제외·메모 붙이기는 프로그램이 합니다. 사람은 제안 여부를 한 번에 정합니다.' }; },
};
