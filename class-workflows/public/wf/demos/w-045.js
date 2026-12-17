// W-045 견적 유효기간 만료 전 재확인 — 만료 3일 전 견적 5장 → 계약 완료 2장 제외 → 미계약 3장에 현재 단가 → 검토표(만료일 그대로) → 확인 뒤 갱신 검토 3 · 자동 연장 0
// 설계
// (가) 작업물: 견적서 Q1~Q5(fid q-Qn · 보관함 → 점검 범위 → 제외함/검토표 행) · 기한 달력(점검 범위 막대 · 만료 막대) · 제외함(계약 도장 칩)
//      · 검토표(기존→현재 단가 · 만료일 · 새 단가 확인란) · 만료 보류함(Q6) · 보완 대기함(Q7)
// (나) 장면 ① 달력의 3일 범위 막대가 생기고 보관함의 견적 5장이 “점검 범위”로 옮겨짐
//      장면 ② 계약 도장 Q2·Q4가 제외함으로 빠지고 Q1·Q3·Q5에 현재 단가 줄이 붙음
//      장면 ③ 세 장이 검토표 행으로 옮겨 “새 단가 확인” 칩 · 만료일 +3일 그대로 → 확인하면 “목록 확정”(자동 연장 0)
// (다) conds.window 2 → 만료 +3일 견적은 범위 밖 → 오늘 대상 0건
// (라) 기본 → 범위 5, 제외 2, 대상 3, 목록 3, 자동 연장 0 · 조건 2일 → 0 · 중복 → 3 그대로 · 누락(Q7 만료일 빈칸) → 보완 1
//      반려 → 목록 0 · 실패 fail→start → Q2 계약 조회 실패 1(확인 대기), 제외 1 → retry → 제외 2 · 예외 Q6(하루 전 만료·미승인) → 만료 보류 1, 유효 갱신 0
import * as K from '../kit.js';

const Q = { Q1: ['강의', 200000, 220000, false], Q2: ['교재', 150000, 150000, true], Q3: ['교구', 15000, 15000, false], Q4: ['대관', 90000, 90000, true], Q5: ['출장', 100000, 120000, false], Q6: ['촬영', 50000, 55000, false], Q7: ['인쇄', 30000, 30000, false] };
const mk = (id, left) => ({ id, item: Q[id][0], old: Q[id][1], now: Q[id][2], contract: Q[id][3], left, st: 'archive', priced: false });
const n_ = (s, st) => s.qs.filter((q) => q.st === st).length;
const phase = (s) => !s.started ? 'ready' : s.rej ? 'rejected' : n_(s, 'pending') ? 'failed' : n_(s, 'review') ? 'review' : n_(s, 'listed') ? 'done' : n_(s, 'range') ? 'sorting' : 'empty';
const dd = (d) => d == null ? '빈칸' : d === 0 ? '오늘' : d > 0 ? `+${d}일` : `${d}일`;

export const def = {
  id: 'W-045',
  ask: '만료가 코앞인 견적, 그대로 연장해도 될까요?',
  hint: '“오늘 아침 만료 점검 돌리기”를 누르면 기한 달력이 견적을 모읍니다.',
  cond0: { window: 3 },
  conds: [{ key: 'window', type: 'range', label: '사전 점검 범위', min: 1, max: 7, step: 1, unit: '일' }],
  metrics: [['inRange', '범위 안', '장'], ['excluded', '계약 제외', '장'], ['targets', '갱신 검토', '건'], ['pending', '확인 대기', '건'], ['autoExtend', '자동 연장', '건']],
  actions: [
    { key: 'start', role: 'event', label: '오늘 아침 만료 점검 돌리기' },
    { key: 'approve', role: 'human', label: '단가 변경 여부 확인하고 갱신 검토 목록 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '목록 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '목록을 고쳐 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: 'Q7 만료일(+3일) 넣기' },
    { key: 'retry', role: 'fix', label: '계약 자료 복구 뒤 확인 대기 건만 다시 걸러내기' },
    { key: 'again', role: 'test', label: '같은 점검 다시 돌리기' },
    { key: 'missing', role: 'test', label: '만료일이 빈 견적 Q7 넣기' },
    { key: 'fail', role: 'test', label: '다음 점검에서 Q2 계약 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '하루 전 만료된 미승인 견적 Q6 넣기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, opened: false, qs: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'].map((id) => mk(id, 3)), rej: false, failNext: false, dup: 0, log: [], clock: 480 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: n_(s, 'miss') > 0, retry: p === 'failed',
      again: s.started, missing: s.started && !s.qs.some((q) => q.id === 'Q7'), fail: p === 'ready' && !s.failNext, edge: s.started && !s.qs.some((q) => q.id === 'Q6') })[key];
  },
  apply(s, key, c) {
    const sort = (n, q, broken) => {                 // 계약 상태 대조 → 제외 / 확인 대기 / 검토
      if (broken) { q.st = 'pending'; K.log(n, '프로그램', `${q.id} 계약 조회 실패 → 확인 대기(제외도 검토도 아님)`, '실패', q.id); return; }
      if (q.contract) { q.st = 'excluded'; K.log(n, '프로그램', `${q.id} 계약 완료 → 제외`, '제외', q.id); return; }
      q.st = 'review'; q.priced = true; K.log(n, '프로그램', `${q.id} 미계약 · 현재 단가 ${K.won(q.now)} 붙임`, '대조', q.id);
    };
    const take = (n, q) => { if (q.left == null) { q.st = 'miss'; K.log(n, '프로그램', `${q.id} 만료일 빈칸 → 보완 대기`, '보류', q.id); return; }
      if (q.left < 0) { q.st = 'hold'; K.log(n, '프로그램', `${q.id} 이미 만료(${dd(q.left)}) · 새 승인 없음 → 만료 보류`, '보류', q.id); return; }
      if (q.left <= c.window) { q.st = 'range'; sort(n, q, false); } };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.qs.forEach((q) => { if (q.left >= 0 && q.left <= c.window) q.st = 'range'; }); K.log(n, '프로그램', `점검 시각 08:00 · 범위 ${c.window}일 → ${n_(n, 'range')}장 모음`, '접수'); });
      const b = K.step(a, (n) => { const broken = n.failNext; n.failNext = false; n.qs.forEach((q) => { if (q.st === 'range') sort(n, q, broken && q.id === 'Q2'); }); });
      const z = K.step(b, (n) => { n.opened = true; K.log(n, '프로그램', `검토표 ${n_(n, 'review')}행 열림 · 만료일 그대로 · 자동 연장 0`, n_(n, 'review') ? '대기' : '없음'); });
      const got = n_(a, 'range');
      return [
        K.frame(a, got ? `① ${c.window}일 범위에 견적서 ${got}장이 모였어요` : `① ${c.window}일 범위에 든 견적이 없어요`, got ? '만료 예정일만 보고 모읍니다. 아직 아무것도 고치지 않습니다.' : `만료가 +3일이라 ${c.window}일 범위 밖입니다. 오늘 대상은 0건입니다.`, got ? [['span', 'inrange', '만료 +3일', 'info']] : []),
        K.frame(b, n_(b, 'pending') ? '② 계약 도장 1장만 빠지고 1장은 조회 실패' : got ? '② 계약 도장 2장이 빠지고 3장에 현재 단가가 붙었어요' : '② 걸러낼 견적이 없어요', n_(b, 'pending') ? '조회에 실패한 견적은 제외하지도, 검토표에 올리지도 않고 확인 대기로 둡니다.' : '이미 계약한 견적은 다시 볼 필요가 없습니다.'),
        K.frame(z, n_(z, 'review') ? `③ 검토표 ${n_(z, 'review')}행 — 새 단가 확인란, 만료일은 그대로` : '③ 오늘 검토할 견적 0건', '만료일을 몰래 늘리지 않습니다. 새 단가 적용은 담당자가 판단합니다.', n_(z, 'review') ? [['review', 'gate', '확인 전 연장 0건', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.qs.forEach((q) => { if (q.st === 'review') q.st = 'listed'; }); K.log(n, '사람', `단가 변경 여부 확인 → 갱신 검토 ${n_(n, 'listed')}건 목록 확정`, '승인'); }), '갱신 검토 목록이 확정됐어요', '목록만 정했습니다. 견적 만료일과 단가는 하나도 자동으로 바뀌지 않았습니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rej = true; K.log(n, '사람', '목록 반려', '반려'); }), '반려 — 확정 목록 0건', '검토표 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rej = false; K.log(n, '프로그램', '고친 목록 다시 검토 요청 — 이전 확인은 쓰지 않음', '대기'); }), '다시 검토 대기', '최신 목록만 확인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 날 같은 점검 재실행 → 견적 번호가 이미 있음 → 그대로', '제외'); }), '같은 점검이 또 돌았어요', `갱신 검토는 ${n_(s, 'review') + n_(s, 'listed')}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { const q = mk('Q7', null); n.qs.push(q); take(n, q); }), '만료일이 빈 견적 Q7', '빈 만료일을 “유효”로 보지 않습니다. 보완 대기에 둡니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { const q = n.qs.find((x) => x.st === 'miss'); q.left = 3; q.st = 'archive'; K.log(n, '사람', `${q.id} 만료일 +3일 입력`, '보완', q.id); take(n, q); }), 'Q7 만료일을 채워 다시 걸렀어요', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 점검에서 Q2 계약 조회가 실패해요', 'Q2는 계약 완료지만 확인할 수 없게 됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '최신 계약 자료 복구', '복구'); n.qs.forEach((q) => { if (q.st === 'pending') sort(n, q, false); }); }), '확인 대기 건만 다시 걸렀어요', '이미 걸러 둔 견적은 다시 보지 않습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { const q = mk('Q6', -1); n.qs.push(q); take(n, q); }), '하루 전 만료된 견적 Q6 — 만료 보류', '새 승인 없이 유효한 견적으로 갱신하지 않습니다. 유효 갱신 0건.')];
    return [];
  },
  facts(s) {
    return { inRange: s.started ? s.qs.filter((q) => q.left != null && q.left >= 0 && q.st !== 'archive' && q.st !== 'miss').length : 0, excluded: n_(s, 'excluded'), targets: n_(s, 'review') + n_(s, 'listed'), listed: n_(s, 'listed'), pending: n_(s, 'pending'),
      missing: n_(s, 'miss'), expiredHold: n_(s, 'hold'), validRenew: 0, autoExtend: 0, dup: s.dup, phase: phase(s) };
  },
  observe(s) {
    const p = phase(s), f = def.facts(s);
    if (p === 'ready') return '오늘 점검이 돌기 전입니다.';
    if (p === 'sorting') return `점검 범위 ${f.inRange}장의 계약 상태를 대조하는 중입니다.`;
    if (p === 'failed') return `계약 조회 실패 ${f.pending}건은 확인 대기. 제외 ${f.excluded}장, 검토 ${f.targets}건.`;
    if (p === 'rejected') return '반려됨. 확정 목록 0건, 검토표는 남아 있습니다.';
    if (p === 'empty') return `오늘 검토할 견적 0건.${f.expiredHold ? ` 만료 보류 ${f.expiredHold}건.` : ''}`;
    return `갱신 검토 ${f.targets}건${p === 'done' ? '(목록 확정)' : ' 확인 대기'}, 계약 제외 ${f.excluded}장, 자동 연장 0건.`;
  },
  render(s, c) {
    const p = phase(s);
    const card = (q, o = {}) => K.doc({ fid: 'q-' + q.id, small: true, title: `견적 ${q.id} · ${q.item}`, tag: o.tag, tone: o.tone, lines: [['만료', dd(q.left), q.left == null ? 'miss' : ''], ['계약', q.st === 'pending' ? '조회 실패' : q.contract && q.st === 'excluded' ? '완료' : q.st === 'archive' ? '' : '미계약', q.st === 'pending' ? 'miss' : '']].concat(q.priced ? [['단가', `${K.won(q.old)} → 현재 ${K.won(q.now)}`, q.now !== q.old ? 'hit' : '']] : []) });
    const of = (st) => s.qs.filter((q) => q.st === st);
    const arch = K.tray('견적 보관함', of('archive').map((q) => card(q)).join(''), { count: of('archive').length, unit: '장', grid: true, empty: '모두 꺼냄' });
    const cal = K.timeline({ cap: '기한 달력', start: -2, end: 7, tick: 1, fmt: (m) => m === 0 ? '오늘' : m > 0 ? '+' + m : String(m), rows: [{ label: '점검 범위', bars: s.started ? [{ ln: 'span', from: 0, to: c.window, text: `${c.window}일`, tone: 'info', dashed: true }] : [] }, { label: '만료 예정', bars: [{ ln: 'exp', from: 2.8, to: 3.2, text: 'Q1~Q5', tone: 'stop' }].concat(s.qs.some((q) => q.id === 'Q6') ? [{ from: -1.2, to: -0.8, text: 'Q6', tone: 'bad' }] : []) }] });
    const range = K.tray('점검 범위', of('range').concat(of('pending')).map((q) => card(q, q.st === 'pending' ? { tag: '확인 대기', tone: 'stop' } : {})).join(''), { id: 'inrange', count: of('range').length + of('pending').length, unit: '장', grid: true, empty: s.started ? '남은 것 없음' : '점검 전' });
    const ex = K.tray('제외함', of('excluded').map((q) => card(q, { tag: '계약 도장', tone: 'dim' })).join(''), { count: of('excluded').length, unit: '장', tone: 'dim', grid: true, empty: '제외 없음' });
    const side = of('hold').concat(of('miss'));
    const hold = side.length ? K.tray('만료 보류 · 보완 대기', side.map((q) => card(q, { tag: q.st === 'hold' ? '만료 보류' : '만료일 빈칸', tone: 'stop' })).join(''), { count: side.length, tone: 'stop', grid: true }) : '';
    const rows = of('review').concat(of('listed'));
    const tbl = s.opened ? K.table({ cap: '갱신 검토표', id: 'review', cols: ['견적', '현재 단가', '만료', '확인'], empty: '검토할 견적 0건', rows: rows.map((q) => ({ fid: 'q-' + q.id, tone: q.st === 'listed' ? '' : 'wait', cells: [`${q.id} ${q.item}`, K.won(q.now), `${dd(q.left)} 그대로`, K.h(K.chip(q.st === 'listed' ? '목록 확정' : q.now !== q.old ? '새 단가 확인' : '단가 같음 확인', q.st === 'listed' ? 'ok' : 'wait'))] })) }) : K.tray('갱신 검토표', '', { empty: '아직 안 열림' });
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: p === 'review' ? '단가 변경 여부와 새 견적 승인 필요성 판단' : undefined });
    return K.cols(K.rowsOf(cal, arch), K.rowsOf(range, ex, hold), K.rowsOf(tbl, g, K.big('자동 연장', '0건', 'ok'), s.failNext ? K.note('시험 중: 다음 점검에서 Q2 계약 조회 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 5, what: '견적 파일을 열어 만료일 확인' }, { n: 5, what: '계약 대장에서 계약 여부 찾기' }, { n: 3, what: '현재 단가표와 대조' }], after: [{ n: 1, what: '검토표 보고 목록 확정' }], note: '교육용 가정: 만료일·계약 대조와 단가 붙이기는 프로그램이 합니다. 사람은 검토표를 한 번 보고 정합니다.' }; },
};
