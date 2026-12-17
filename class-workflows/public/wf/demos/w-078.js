// W-078 출력 실패분 재작업 관리 — 주문 10 · 합격 7 · 이미 재작업 대기 2 → 추가 1개만 보충 작업표(중단 지점부터 이어 하기)
// (가) 작업물: 출력 결과 표찰(합격 ok-1~7 · 실패 3) · 재작업 대기표 rw-1·rw-2 · 주문판 10칸(빈칸 slot-N) · 보충 작업표 sup(초안 → 등록) · 이어 하기 표식(조회한 지점) · 작업자 관문
// (나) ① 합격 표찰 ok-1~7 이 출력 결과 통 → 주문판 7칸으로 이동 ② 대기표 rw-1·rw-2 가 재작업 대기함 → 남은 칸에 겹쳐지고 마지막 1칸 slot-10 만 빈칸 ③ 빈칸 slot-10 에서 수량 1개 보충 작업표 sup 가 생성(초안)
// (다) conds.waiting: 대기량 3개 → 빈칸 0, 추가 요청 0개 · edge: 보충표 등록 뒤 같은 실패 기록 다시 넣기 → 추가 0개
// (라) 기본 start → 합격 7·대기 2·추가 1 · 조건 3 → 추가 0 · 중복 again → 합격 7·추가 1 · 누락(합격 수량 빈칸) → 보완 대기 · 반려 → 등록 0 · 실패 unknown→approve 발행 미상 → lookup 미완료 작업표 먼저 조회(이미 발행됨) → 등록 1·남은 0 · 예외 approve→edge → 추가 0
import * as K from '../kit.js';

const ORDER = 10, PASSED = 7, FAILED = 3;
// 순수 계산: 주문량 − 합격 − 기존 재작업 대기 − 이미 등록한 보충량 = 아직 아무도 안 맡은 수량
function calc(s, c) {
  const passed = s.noPassed ? null : PASSED, covered = s.sups.filter((x) => x.st === 'registered').reduce((t, x) => t + x.qty, 0);
  return { passed, waiting: c.waiting, covered, gap: passed == null ? null : Math.max(0, ORDER - passed - c.waiting - covered) };
}
const draft = (s) => s.sups.find((x) => x.st === 'draft');
const regd = (s) => s.sups.filter((x) => x.st === 'registered');
const status = (s, c) => !s.started ? '-' : s.noPassed ? '보완 대기' : s.sups.some((x) => x.st === 'unknown') ? '발행 미상' : s.decision === 'no' ? '보충표 보류' : regd(s).length ? '보충표 등록' : draft(s) ? '작업자 확인 대기' : s.drafted ? '추가 필요 없음' : '대조 중';
const open = (s) => s.drafted && !!draft(s) && !s.noPassed && !s.decision;

export const def = {
  id: 'W-078',
  ask: '실패한 3개를 다시 만들어야 할까요, 아니면 1개만?',
  hint: '“출력 결과 등록”을 누르면 합격 제품이 주문판 칸에 올라갑니다.',
  cond0: { waiting: 2 },
  conds: [{ key: 'waiting', type: 'range', label: '이미 재작업 대기 중인 수량', min: 0, max: 3, step: 1, unit: '개' }],
  metrics: [['passed', '합격', '개'], ['waiting', '기존 대기', '개'], ['add', '추가 요청', '개'], ['gap', '맡은 사람 없는 칸', '개'], ['registered', '등록한 보충표', '장'], ['status', '지금 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '출력 결과 등록 (합격 7 · 실패 3)' },
    { key: 'approve', role: 'human', label: '대기·폐기 수량 대조하고 보충표 등록', tone: 'ok' },
    { key: 'reject', role: 'human', label: '수량이 맞지 않아 보충표 보류', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 세어 보충표 검토 올리기' },
    { key: 'fill', role: 'fix', label: '합격 수량 7개 확인해 넣기' },
    { key: 'lookup', role: 'fix', label: '주문별 미완료 작업표 먼저 조회' },
    { key: 'again', role: 'test', label: '같은 작업 결과 다시 등록' },
    { key: 'missing', role: 'test', label: '합격 수량 칸 비우기' },
    { key: 'unknown', role: 'test', label: '다음 발행 응답 끊기' },
    { key: 'edge', role: 'test', label: '같은 실패 기록 다시 넣기' },
  ],
  script: ['start'],
  init() { return { started: false, placed: false, overlaid: false, drafted: false, noPassed: false, sups: [], lastAdd: null, decision: null, unkNext: false, mark: '', dup: 0, dupFail: 0, log: [], clock: 16 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.started, approve: open(s), reject: open(s), revise: s.decision === 'no', fill: s.drafted && s.noPassed, lookup: s.sups.some((x) => x.st === 'unknown'),
      again: s.drafted, missing: s.drafted && !s.noPassed && !regd(s).length && !s.decision && !s.sups.some((x) => x.st === 'unknown'), unknown: open(s) && !s.unkNext, edge: regd(s).length > 0 && s.dupFail < 2 })[key];
  },
  apply(s, key, c) {
    const plan = (n) => { const r = calc(n, c); if (r.gap == null) { n.lastAdd = null; K.log(n, '프로그램', '합격 수량 빈칸 → 추가 필요량 계산 멈춤', '보류', 'O-78'); return; }
      n.lastAdd = r.gap; const d = draft(n);
      if (r.gap && !d) { n.sups.push({ no: 'RW-' + (c.waiting + n.sups.length + 1), qty: r.gap, st: 'draft' }); K.log(n, '프로그램', `${ORDER} − 합격 ${r.passed} − 대기 ${r.waiting}${r.covered ? ` − 등록 ${r.covered}` : ''} = ${r.gap} → 보충표 초안 1장`, '계산', 'O-78'); }
      else K.log(n, '프로그램', `${ORDER} − 합격 ${r.passed} − 대기 ${r.waiting}${r.covered ? ` − 등록 ${r.covered}` : ''} = ${r.gap} → 추가 요청 없음`, '계산', 'O-78'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.placed = true; K.log(n, '프로그램', `출력 결과 등록: 합격 ${PASSED} · 실패 ${FAILED} → 합격품 주문판에`, '접수', 'O-78'); });
      const b = K.step(a, (n) => { n.overlaid = true; K.log(n, '프로그램', `미완료 재작업표 ${c.waiting}장 조회 → 남은 칸에 겹침`, '조회', 'O-78'); });
      const z = K.step(b, (n) => { n.drafted = true; plan(n); });
      const r = calc(z, c), empty = ORDER - PASSED - c.waiting;
      return [
        K.frame(a, `① 주문판 ${ORDER}칸 중 ${PASSED}칸에 합격품을 올렸어요`, `실패한 ${FAILED}개는 폐기 대기로 갑니다. 남은 칸은 ${ORDER - PASSED}칸.`, [['ok-7', 'slot-8', '다음 칸', 'info']]),
        K.frame(b, empty > 0 ? `② 대기표 ${c.waiting}장을 겹치니 ${empty}칸만 비었어요` : `② 대기표 ${c.waiting}장으로 남은 칸이 다 찼어요`, '이미 누가 다시 만들고 있는 칸은 새로 세지 않습니다.', c.waiting ? [['rw-1', 'ok-7', '이미 재작업 중', 'stop']] : []),
        K.frame(z, r.gap ? `③ 빈칸에서 수량 ${r.gap}개 보충 작업표가 나왔어요` : '③ 빈칸이 없어 추가 요청 0개', r.gap ? `합격 ${PASSED}, 기존 대기 ${c.waiting}, 추가 필요 ${r.gap}. 작업자가 대조한 뒤 등록합니다.` : '새 보충표를 만들지 않습니다.', r.gap ? [['slot-10', 'sup', '빈칸 → 보충표', 'wait']] : []),
      ];
    }
    if (key === 'approve') { const a = K.step(s, (n) => { const d = draft(n); n.decision = 'ok'; K.log(n, '사람', `작업자: 대기 ${c.waiting} · 폐기 ${FAILED} 대조 → ${d.no} 등록`, '확인', d.no);
        if (n.unkNext) { n.unkNext = false; d.st = 'unknown'; K.log(n, '프로그램', `${d.no} 발행 — 응답 끊김`, '미상', d.no); } else { d.st = 'registered'; K.log(n, '프로그램', `${d.no} 등록 (수량 ${d.qty})`, '등록', d.no); } });
      const u = a.sups.some((x) => x.st === 'unknown');
      return [K.frame(a, u ? '보충표가 나갔는지 알 수 없어요' : '보충 작업표를 등록했어요', u ? '다시 발행하면 같은 제품을 두 번 만들 수 있습니다. 먼저 미완료 작업표를 조회합니다.' : `맡은 사람 없는 칸 ${calc(a, c).gap}개. 실제 작업 지시는 0건입니다.`, [['sup', 'gate', u ? '결과 미상' : '등록', u ? 'stop' : 'ok']])]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '작업자: 대기 수량이 맞지 않아 보충표 보류', '반려', 'O-78'); }), '보충표 보류 — 등록 0장', '초안은 남깁니다. 다시 세어 올립니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '다시 셈 → 같은 초안으로 검토 대기 (이전 결정 없음)', '대기', 'O-78'); }), '다시 검토 대기로', '앞선 보류는 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 작업 결과 다시 등록 → 기존 결과에 묶음', '제외', 'O-78'); }), '같은 작업 결과가 또 들어왔어요', `합격 ${calc(s, c).passed == null ? '확인 필요' : calc(s, c).passed + '개'}, 보충표 ${s.sups.length}장 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPassed = true; plan(n); }), '합격 수량이 비었어요', '합격을 0개로 보고 10개를 다시 만들지 않습니다. 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPassed = false; K.log(n, '사람', '합격 수량 7개 확인 입력', '보완', 'O-78'); plan(n); }), '합격 수량을 넣고 다시 계산했어요', `추가 필요 ${calc({ ...s, noPassed: false }, c).gap}개.`)];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 발행 응답이 끊깁니다', '등록을 누르면 보충표가 나갔는지 모르게 됩니다.')];
    if (key === 'lookup') { const a = K.step(s, (n) => { const u = n.sups.find((x) => x.st === 'unknown'); K.log(n, '프로그램', `주문 O-78 미완료 작업표 조회 → ${u.no}(${u.qty}개) 이미 발행됨`, '조회', u.no); u.st = 'registered'; n.mark = `${u.no}까지 발행 확인`; plan(n); });
      return [K.frame(a, '조회해 보니 이미 발행돼 있었어요', `그 지점부터 이어 합니다. 남은 수량 ${calc(a, c).gap}개라 새로 만들지 않았습니다.`, [['mark', 'sup', '여기까지 완료', 'ok']])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.dupFail++; K.log(n, '프로그램', '같은 실패 기록(출력 실패 3) 다시 들어옴 → 이미 맡은 칸과 대조', '대조', 'O-78'); plan(n); });
      return [K.frame(a, '같은 실패 기록을 또 넣어도 추가 0개', `대기 ${c.waiting} + 보충 ${calc(a, c).covered}이 이미 칸을 맡고 있습니다.`, [['slot-10', 'sup', '이미 맡음', 'stop']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c);
    return { passed: !s.placed ? 0 : r.passed == null ? '확인 필요' : r.passed, waiting: s.overlaid ? c.waiting : 0, add: !s.drafted || s.lastAdd == null ? '-' : s.lastAdd, gap: !s.drafted || r.gap == null ? '-' : r.gap, registered: regd(s).length, sheets: s.sups.length, status: status(s, c) };
  },
  observe(s, c) {
    if (!s.started) return '출력 결과가 등록되기 전입니다.'; const r = calc(s, c);
    if (s.noPassed) return '합격 수량이 비어 추가 필요량을 내지 않았습니다.';
    return `합격 ${r.passed}, 기존 대기 ${c.waiting}, 등록한 보충 ${r.covered}, 남은 칸 ${r.gap}. ${status(s, c)}.`;
  },
  render(s, c) {
    const r = calc(s, c), fill = Math.min(c.waiting, ORDER - PASSED), cells = [];
    for (let i = 1; i <= ORDER; i++) {
      if (i <= PASSED && s.placed) cells.push(K.tag({ fid: 'ok-' + i, text: '합격', sub: '칸 ' + i, tone: s.noPassed ? 'stop' : 'ok' }));
      else if (i > PASSED && i <= PASSED + fill && s.overlaid) cells.push(K.tag({ fid: 'rw-' + (i - PASSED), text: `RW-${i - PASSED}`, sub: '재작업 중', tone: 'wait' }));
      else { const cov = s.sups.find((x) => x.st !== 'draft'); cells.push(K.tag({ ln: 'slot-' + i, text: cov && i > PASSED + fill ? cov.no : '빈칸', sub: cov && i > PASSED + fill ? (cov.st === 'unknown' ? '발행 미상' : '보충 등록') : '칸 ' + i, tone: cov && i > PASSED + fill ? (cov.st === 'unknown' ? 'stop' : 'info') : 'dim' })); }
    }
    const board = K.tray(`주문판 ${ORDER}칸`, cells.join(''), { grid: true, count: s.placed ? PASSED + (s.overlaid ? fill : 0) : 0, unit: '칸 참', tone: s.noPassed ? 'stop' : '' });
    const res = K.tray('출력 결과', (s.placed ? '' : Array.from({ length: PASSED }, (_, i) => K.tag({ fid: 'ok-' + (i + 1), text: '합격', sub: '제품 ' + (i + 1), tone: 'ok' })).join('')) + Array.from({ length: FAILED }, (_, i) => K.tag({ text: '실패', sub: s.placed ? '폐기 대기' : '제품 ' + (PASSED + i + 1), tone: 'bad' })).join(''), { row: true, count: s.placed ? FAILED : ORDER, unit: '개' });
    const rwBox = K.tray('재작업 대기함', s.overlaid ? '' : Array.from({ length: fill }, (_, i) => K.tag({ fid: 'rw-' + (i + 1), text: `RW-${i + 1}`, sub: '대기표 1개', tone: 'wait' })).join(''), { row: true, count: s.overlaid ? 0 : fill, unit: '장', empty: s.overlaid ? '주문판에 겹침' : '대기표 없음' });
    const d = draft(s), done = s.sups.filter((x) => x.st !== 'draft');
    const supDoc = (x) => K.doc({ fid: 'sup', small: true, title: `보충 작업표 ${x.no}`, tag: { draft: s.decision === 'no' ? '보류' : '초안', registered: '등록됨', unknown: '발행 미상' }[x.st], tone: { draft: s.decision === 'no' ? 'bad' : 'wait', registered: 'ok', unknown: 'stop' }[x.st], lines: [['주문', 'O-78'], ['수량', s.noPassed && x.st === 'draft' ? '' : x.qty + '개', s.noPassed && x.st === 'draft' ? 'miss' : ''], ['근거', `10 − 7 − ${c.waiting}`]] });
    const dTray = K.tray('보충표 초안', d ? supDoc(d) : '', { count: d ? 1 : 0, unit: '장', tone: d ? 'wait' : '', empty: s.drafted ? '만들 것 없음' : '아직 계산 전' });
    const rTray = K.tray('등록한 보충표', done.map(supDoc).join('') + (s.mark ? `<div data-ln="mark">${K.note('이어 하기 표식: ' + s.mark, 'ok')}</div>` : ''), { count: regd(s).length, unit: '장', tone: regd(s).length ? 'ok' : '', empty: '없음' });
    const g = K.gate({ who: '작업자', state: !open(s) && !s.decision ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: s.decision === 'ok' ? '보충표 등록 · 실제 작업 지시 0건' : '대기 중인 수량과 폐기 수량 대조' });
    const extra = [s.dup && K.note(`같은 결과 ${s.dup}번 더 → 한 번만 셈`), s.dupFail && K.note(`같은 실패 기록 ${s.dupFail}번 더 → 추가 0개`, 'stop'), s.unkNext && K.note('시험 중: 다음 발행 응답 끊김', 'stop')].filter(Boolean).join('');
    return K.cols(K.rowsOf(res, rwBox), board, K.rowsOf(dTray, g, rTray, extra));
  },
  manual() { return { before: [{ n: 1, what: '합격·실패 개수 세기' }, { n: 1, what: '재작업 중인 표 찾아 모으기' }, { n: 1, what: '빼기로 모자란 수 계산' }, { n: 1, what: '보충 작업표 새로 쓰기' }], after: [{ n: 1, what: '대기·폐기 수량 대조하고 등록' }], note: '교육용 가정: 이미 맡은 칸 대조와 모자란 수 계산, 작업표 초안은 프로그램이, 사람은 대조와 등록 한 번만 합니다.' }; },
};
