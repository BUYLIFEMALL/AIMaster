// W-090 영상별 초기 반응 비교 — 게시 후 A 30일·B 7일·C 3일 → 게시일 기준 왼쪽 정렬 → 첫 7일 창 → A 100회·B 80회 비교, C는 4일 더 필요(점수 미부여)
// (가) 작업물과 통: 영상 막대 v-A·v-B·v-C(오늘 기준 달력 → 게시일 기준 정렬) · 첫 N일 창 win · 영상별 날짜 칸 통 3개 · 비교표 행 r-A·r-B·r-C · 운영자 관문
// (나) 장면 ① 오늘 기준으로 오른쪽에 붙어 있던 영상 막대 3개가 게시일 기준 왼쪽 0일로 이동 ② 첫 7일 창(win)을 씌워 A·B는 7칸, C는 3칸만 채움(빈 4칸 “아직”)
//      ③ 비교표에 A 100회·B 80회가 오르고 C 행은 “4일 더 필요” — 0점이 아니라 점수 칸 비움
// (다) 조건 win = 비교 기간(7일 / 3일) → 3일이면 세 편 모두 60·40·50회로 비교(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 비교 2 · 기간 미달 1 · C 미부여 · A 100 · B 80 · 0점 처리 0 / 중복 → 그대로 / 누락 C 게시 시각 빈칸 → C 정렬 보류 · 보완 대기 / 반려 → 채택 0
//      실패 fail(B 6일째 자료 불러오기 실패 — 원고에 없는 날짜, 가상 값)·start → 비교 1 · 누락 날짜 1 → retry 그 날짜만 → 비교 2 / 개별 예외 edge B 4일째 자료 삭제 → A만 비교 · B 자료 누락 · C 기간 부족
import * as K from '../kit.js';

const V = { A: { age: 30, d: [25, 20, 15, 12, 10, 10, 8].concat(Array(23).fill(6)) }, B: { age: 7, d: [15, 15, 10, 12, 10, 10, 8] }, C: { age: 3, d: [20, 18, 12] } }, KS = ['A', 'B', 'C'];
// 순수 계산(프로그램, AI 없음): 게시 시각을 0일로 맞추고 같은 N일만 자른다. 날이 모자라면 “기간 부족”, 날짜가 비면 “자료 누락” — 어느 쪽도 0점으로 치지 않는다.
function calc(s, c) {
  const row = (k) => {
    if (k === 'C' && s.noPost) return { k, st: 'hold', cells: [], sum: null };
    const days = V[k].d.slice(0, Math.min(V[k].age, c.win)).map((v, i) => (k === 'B' && ((s.fetchFail && i === 5) || (s.delB && i === 3)) ? null : v));
    const st = V[k].age < c.win ? 'short' : days.some((v) => v == null) ? 'miss' : 'ok';
    return { k, st, cells: days, sum: st === 'ok' ? days.reduce((a, b) => a + b, 0) : null, need: Math.max(0, c.win - V[k].age) };
  };
  const rows = KS.map(row), n = (x) => rows.filter((r) => r.st === x).length;
  return { rows, ok: n('ok'), short: n('short'), miss: n('miss'), hold: n('hold'), missingDays: rows.reduce((t, r) => t + r.cells.filter((v) => v == null).length, 0) };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.noPost ? 'need' : s.fetchFail ? 'failed' : s.rejected ? 'rejected' : s.adopted ? 'done' : 'review';
const STATUS = { ready: '-', prep: '정리 중', need: '보완 대기', failed: '누락 날짜 다시 불러오기', rejected: '비교표 반려', done: '비교표 채택', review: '운영자 확인 대기' };
const WORD = { ok: ['비교', 'ok'], short: ['기간 부족', 'wait'], miss: ['자료 누락', 'stop'], hold: ['게시 시각 빈칸', 'stop'] };

export const def = {
  id: 'W-090',
  ask: '한 달 된 영상과 사흘 된 영상, 조회수를 그대로 비교해도 될까요?',
  hint: '“성과 자료 갱신하기”를 누르면 영상 막대가 게시일 기준으로 정렬됩니다.',
  cond0: { win: 7 },
  conds: [{ key: 'win', type: 'select', label: '비교 기간(게시 후)', options: [[7, '첫 7일'], [3, '첫 3일']] }],
  metrics: [['compared', '비교한 영상', '편'], ['short', '기간 미달', '편'], ['aSum', 'A 조회', '회'], ['bSum', 'B 조회', '회'], ['cScore', 'C 점수', ''], ['zeroed', '0점 처리', '편']],
  actions: [
    { key: 'start', role: 'event', label: '성과 자료 갱신하기' },
    { key: 'approve', role: 'human', label: (s, c) => `기준일·첫 ${c.win}일·단위(회) 확인하고 비교표 채택`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '기준이 맞지 않아 비교표 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '기준 다시 맞춰 비교표 올리기' },
    { key: 'fill', role: 'fix', label: 'C 게시 시각 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '누락 날짜만 다시 불러오기' },
    { key: 'again', role: 'test', label: '같은 성과 자료 다시 갱신하기' },
    { key: 'missing', role: 'test', label: 'C 게시 시각 칸 비우기' },
    { key: 'fail', role: 'test', label: 'B 6일째 자료 불러오기 실패시키기' },
    { key: 'edge', role: 'test', label: 'B 4일째 자료 지우기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, fetchFail: false, failNext: false, delB: false, noPost: false, adopted: false, rejected: false, dup: 0, refetched: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'failed',
      again: s.started, missing: p === 'review', fail: p === 'ready' && !s.failNext, edge: p === 'review' && !s.delB && c.win > 3 })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.fetchFail = n.failNext; n.failNext = false; K.log(n, '프로그램', `성과 자료 갱신 · 영상 3편 게시 시각 기준 0일로 정렬${n.noPost ? ' (C 게시 시각 빈칸)' : ''}`, '정렬'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); K.log(n, '프로그램', `첫 ${c.win}일 창 적용 → ${r.rows.map((x) => `${x.k} ${x.cells.filter((v) => v != null).length}칸`).join(' · ')}${n.fetchFail ? ' · B 6일째 불러오기 실패' : ''}`, n.fetchFail ? '일부 실패' : '추출'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `비교표: 비교 ${r.ok}편 · 기간 부족 ${r.short}편 · 누락 ${r.miss}편 · 0점 처리 0`, '대기'); });
      const r = calc(z, c), cr = r.rows[2];
      return [
        K.frame(a, '① 영상별 달력을 게시일 기준 왼쪽으로 맞췄어요', '오늘을 기준으로 놓으면 한 달 된 영상이 늘 앞서 보입니다. 게시한 날을 모두 0일로 맞춥니다.'),
        K.frame(b, `② 첫 ${c.win}일 창을 씌웠어요`, r.short ? `A·B는 ${c.win}칸, C는 ${V.C.age}칸만 찼습니다.` : `세 편 모두 ${c.win}칸이 찼습니다.`, [['win', 'v-A', '', 'info']]),
        K.frame(z, r.short ? `③ 비교표에 A ${r.rows[0].sum ?? '-'}회·B ${r.rows[1].sum ?? '-'}회, C는 ${cr.need}일 더 필요` : `③ 세 편을 첫 ${c.win}일로 비교`, r.short ? 'C를 0회로 적지 않고 점수 칸을 비워 둡니다.' : '같은 기간이라 바로 비교할 수 있습니다.', r.short ? [['cells-C', 'r-C', `${cr.need}일 더`, 'wait']] : []),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopted = true; K.log(n, '사람', `운영자가 기준일(게시 시각)·첫 ${c.win}일·단위(회) 확인 → 비교표 채택`, '채택'); }), '운영자가 비교표를 채택했어요', `비교 ${r.ok}편만 순위를 매깁니다. 기간이 모자란 영상은 다음 갱신 때 다시 봅니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.adopted = false; K.log(n, '사람', '기준이 맞지 않아 비교표 반려', '반려'); }), '반려 — 채택된 비교표 0', '정렬과 날짜 칸은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '기준 다시 맞춤 → 운영자 확인 재요청', '대기'); }), '다시 운영자 확인 대기', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 성과 자료 다시 갱신 → 같은 날짜라 합계 그대로', '제외'); }), '같은 자료가 또 들어왔어요', `A ${r.rows[0].sum ?? '-'}회 그대로입니다. 두 번 더하지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPost = true; n.adopted = false; K.log(n, '프로그램', 'C 게시 시각 빈칸 → 0일을 못 정해 정렬 보류 · 보완 대기', '보류', 'C'); }), 'C의 게시 시각이 비어 있어요', '게시 시각을 모르면 첫 며칠인지도 모릅니다. 오늘로 짐작하지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPost = false; K.log(n, '사람', 'C 게시 시각 확인해 입력', '보완', 'C'); }), 'C 게시 시각을 받아 다시 정렬했어요', 'C 막대가 다시 0일에 맞춰집니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: B 6일째 자료를 못 불러옵니다', '갱신하면 B 날짜 하나가 비어 들어옵니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.fetchFail = false; n.refetched++; K.log(n, '프로그램', 'B 6일째만 다시 불러옴 → B 7일 모두 갖춰져 재집계', '복구', 'B'); }), '누락 날짜만 다시 불러왔어요', `날짜가 다 갖춰진 B부터 다시 셌습니다. A는 그대로 ${r.rows[0].sum ?? '-'}회.`, [['cells-B', 'r-B', '재집계', 'ok']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.delB = true; n.adopted = false; K.log(n, '프로그램', 'B 4일째 자료 삭제됨 → B 자료 누락 · 비교에서 빼고 표시', '보류', 'B'); }), 'B의 하루가 사라졌어요 — A만 비교', 'B는 자료 누락, C는 기간 부족. 둘 다 0회로 채우지 않습니다.', [['cells-B', 'r-B', '자료 누락', 'stop']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s), on = s.stage >= 3, sum = (i) => (on && r.rows[i].sum != null ? r.rows[i].sum : '-');
    return { compared: on ? r.ok : 0, short: on ? r.short : 0, hold: on ? r.hold : 0, bMissing: on && r.rows[1].st === 'miss' ? 1 : 0, missingDays: s.stage >= 2 ? r.missingDays : 0,
      aSum: sum(0), bSum: sum(1), cSum: sum(2), cScore: !on ? '-' : r.rows[2].sum != null ? r.rows[2].sum : '미부여', zeroed: 0, adopted: s.adopted ? 1 : 0, refetched: s.refetched, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '성과 자료를 갱신하기 전입니다.';
    return `첫 ${c.win}일 기준 비교 ${f.compared}편(A ${f.aSum}·B ${f.bSum}·C ${f.cSum}), 기간 미달 ${f.short}편, C 점수 ${f.cScore}. 0점 처리 0편.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s), on2 = s.stage >= 2, on3 = s.stage >= 3;
    const bars = KS.map((k) => { const a = V[k].age, hold = k === 'C' && s.noPost, aligned = s.started && !hold; return { label: `영상 ${k}`, bars: [{ fid: 'v-' + k, from: aligned ? 0 : 30 - a, to: aligned ? a : 30, text: hold ? '게시 시각 ?' : `게시 ${a}일`, tone: hold ? 'stop' : aligned ? 'ok' : '', dashed: hold }] }; });
    if (on2) bars.unshift({ label: `첫 ${c.win}일 창`, bars: [{ fid: 'win', from: 0, to: c.win, text: `${c.win}일`, tone: 'info', dashed: true }] });
    const tl = K.timeline({ start: 0, end: 30, tick: 5, fmt: (d) => (s.started ? `${d}일` : `${d - 30}일`), cap: s.started ? '게시일 기준(0일 = 게시한 날)' : '오늘 기준 달력', rows: bars });
    const cellsOf = (x) => K.tray(`영상 ${x.k} · ${WORD[x.st][0]}`, x.st === 'hold' ? '' : Array.from({ length: c.win }, (_, i) => i < x.cells.length ? (x.cells[i] == null ? K.tag({ text: `${i + 1}일`, sub: '누락', tone: 'bad' }) : K.tag({ text: `${i + 1}일`, sub: `${x.cells[i]}회`, tone: 'ok' })) : K.tag({ text: `${i + 1}일`, sub: '아직', tone: 'dim' })).join(''),
      { id: 'cells-' + x.k, row: true, tone: x.st === 'ok' ? '' : 'stop', empty: '게시 시각 빈칸 — 정렬 보류' });
    const tbl = K.table({ cap: `첫 ${c.win}일 비교표`, cols: ['영상', '조회', '판정'], empty: '아직 없음', rows: on3 ? r.rows.map((x) => ({ fid: 'r-' + x.k, tone: x.st === 'ok' ? '' : 'stop', cells: [x.k, x.sum != null ? `${x.sum}회` : '', K.h(K.chip(x.st === 'short' ? `${x.need}일 더 필요` : WORD[x.st][0], WORD[x.st][1]))] })) : [] });
    const g = K.gate({ who: '운영자', state: { review: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '기준일·관측 기간·지표 단위(회) 확인', done: `비교표 채택 · 비교 ${r.ok}편`, rejected: '반려 — 채택 0', need: '게시 시각을 채운 뒤 확인', failed: '누락 날짜를 불러온 뒤 확인' }[p] });
    return K.rowsOf(tl, K.cols(on2 ? K.rowsOf(...r.rows.map(cellsOf)) : K.tray('날짜 칸', '', { empty: '창을 씌우기 전' }), K.rowsOf(tbl, on3 ? g : '', s.dup ? K.note(`같은 자료 ${s.dup}번 더 갱신 → 합계 그대로`) : '', s.failNext ? K.note('시험 중: B 6일째 불러오기 실패', 'stop') : '')));
  },
  manual() { return { before: [{ n: 3, what: '영상마다 게시일 찾아 달력에 표시' }, { n: 3, what: '영상마다 첫 7일 조회수 손으로 더하기' }, { n: 1, what: '짧은 영상을 뺄지 고민하며 표 만들기' }], after: [{ n: 1, what: '기준일·기간·단위 확인하고 비교표 채택' }], note: '교육용 가정: 게시일 정렬과 같은 기간 자르기는 규칙으로 합니다(AI 없음). 운영자는 기준만 확인합니다.' }; },
};
