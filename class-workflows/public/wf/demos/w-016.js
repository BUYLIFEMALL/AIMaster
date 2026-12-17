// W-016 교재 인쇄 수량 산출 — 명단 24명 → 수강생용 24 + 강사용 1 + 여분 2 = 27부 → 최신 3판 대조 → 인쇄 요청서 1장(산식 포함), 확정은 사람이
import * as K from '../kit.js';

const STU = 24, LATEST = 3, BOOK = '기초 교재';
// 순수 계산: 용도별 부수를 더하고, 요청 파일의 판이 최신판과 같은지 본다. 부수가 빈 칸이 있으면 합계를 내지 않는다.
function calc(s, c) {
  const tch = s.noTeacher ? null : 1, total = tch == null ? null : STU + tch + c.spare;
  const kind = total == null ? 'need' : s.verFail ? 'verfail' : Number(c.fileVer) !== LATEST ? 'old' : 'ok';
  return { tch, spare: c.spare, total, kind, fileVer: Number(c.fileVer), formula: `${STU}+${tch == null ? '?' : tch}+${c.spare}` };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.decision || 'review';
const STATUS = { ok: '확정 대기', old: '확정 보류', verfail: '판 확인 대기', need: '보완 대기' };

export const def = {
  id: 'W-016',
  ask: '수강생이 24명이면 교재는 24부만 찍으면 될까요?',
  hint: '“명단 확정하기”를 누르면 명단이 교재 묶음으로 바뀝니다.',
  cond0: { spare: 2, fileVer: 3 },
  conds: [
    { key: 'spare', type: 'range', label: '여분 부수', min: 0, max: 6, step: 1, unit: '부' },
    { key: 'fileVer', type: 'select', label: '인쇄 요청에 붙인 파일', options: [[3, '3판 (최신)'], [2, '2판 (지난 판)']] },
  ],
  metrics: [['total', '총 부수', '부'], ['ver', '요청 파일 판', ''], ['sheets', '인쇄 요청서', '장'], ['status', '요청 상태', ''], ['printed', '실제 인쇄 의뢰', '건']],
  actions: [
    { key: 'start', role: 'event', label: '명단 확정하기 (수강생 24명)' },
    { key: 'approve', role: 'human', label: '최신 파일·여분 수량 확인하고 요청 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '여분 수량이 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '수량을 다시 계산해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 강사용 부수 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '수량표는 두고 판번호 대조부터 재개' },
    { key: 'again', role: 'test', label: '같은 명단 한 번 더 확정하기' },
    { key: 'missing', role: 'test', label: '강사용 부수 칸 비우기' },
    { key: 'fail', role: 'test', label: '판번호 조회를 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noTeacher: false, verFail: false, failNext: false, decision: null, dup: 0, qtyRuns: 0, verChecks: 0, log: [], clock: 13 * 60 }; },
  can(s, key, c) {
    const p = phase(s), k = calc(s, c).kind;
    return ({ start: p === 'ready', approve: p === 'review' && k === 'ok', reject: p === 'review' && (k === 'ok' || k === 'old'), revise: p === 'rejected', fill: s.stage >= 3 && s.noTeacher, retry: s.stage >= 3 && s.verFail,
      again: s.started, missing: p === 'review' && !s.noTeacher && !s.verFail, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const r = calc(s, c);
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `명단 확정 ${STU}행 → 수강생용 ${BOOK} ${STU}부`, '접수', 'P1'); });
      const b = K.step(a, (n) => { n.stage = 2; n.qtyRuns = 1; K.log(n, '프로그램', `강사용 1부 + 여분 ${c.spare}부 합침 → ${r.formula} = ${r.total}부`, '계산', 'P1'); });
      const z = K.step(b, (n) => { n.stage = 3; n.verChecks = 1; n.verFail = n.failNext; n.failNext = false;
        if (n.verFail) K.log(n, '프로그램', `판번호 조회 끊김 → 수량표(${r.total}부) 보관 · 요청서 작성 보류`, '실패', 'P1');
        else K.log(n, '프로그램', r.kind === 'ok' ? `최신 ${LATEST}판 = 요청 파일 ${r.fileVer}판 → 요청서 P1 작성(${r.total}부) · 확정 대기` : `요청 파일 ${r.fileVer}판 ≠ 최신 ${LATEST}판 → 수량 ${r.total}부는 유지, 요청 확정 보류`, r.kind === 'ok' ? '대기' : '보류', 'P1'); });
      const k = calc(z, c).kind;
      return [
        K.frame(a, `① 명단 ${STU}행이 수강생용 ${STU}부로 포개졌어요`, '한 사람에 한 부씩. 아직 강사용과 여분은 더하지 않았습니다.', [['roster', 'stu', `${STU}행 → ${STU}부`, 'ok']]),
        K.frame(b, `② 강사용 1부와 여분 ${c.spare}부가 다른 띠를 달고 합쳐졌어요`, `누구 몫인지 띠로 구분해 둡니다. ${r.formula} = ${r.total}부.`),
        K.frame(z, k === 'ok' ? `③ 요청서에 ${LATEST}판, ${r.formula}=${r.total}부가 찍혔어요` : k === 'old' ? `③ 수량 ${r.total}부는 맞지만 파일이 ${r.fileVer}판이에요 — 확정 보류` : '③ 판번호를 확인하지 못했어요 — 수량표만 보관', k === 'ok' ? '판과 산식이 요청서에 같이 남습니다. 최신 파일인지, 여분이 맞는지는 담당자가 확인합니다.' : k === 'old' ? '지난 판으로 찍으면 전부 다시 찍어야 합니다. 계산은 그대로 두고 요청만 멈춥니다.' : '계산한 수량은 버리지 않습니다. 판번호 대조부터 다시 하면 됩니다.', [['ledger', 'req', k === 'ok' ? '최신판과 같음' : k === 'old' ? '판이 다름' : '판 미확인', k === 'ok' ? 'ok' : 'stop']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'adopted'; K.log(n, '사람', `최신 ${LATEST}판 파일 · 여분 ${c.spare}부 확인 → 요청 확정`, '확정', 'P1'); }), `담당자가 ${LATEST}판 ${r.total}부 요청을 확정했어요`, '요청서 한 장이 가상 인쇄 요청함으로 갑니다. 실제 인쇄 의뢰는 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'rejected'; K.log(n, '사람', '여분 수량 재확인 필요 — 반려', '반려', 'P1'); }), '반려 — 확정된 요청 0건', `요청서 초안과 산식 ${r.formula}=${r.total}은 그대로 남습니다.`)];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; n.qtyRuns++; K.log(n, '프로그램', `수량 다시 계산 ${r.formula} = ${r.total}부 → 확정 재요청(이전 확정 없음)`, '대기', 'P1'); }), '다시 확정 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 명단 확정 다시 도착 → 요청서 P1에 묶음(부수를 두 번 더하지 않음)', '제외', 'P1'); }), '같은 명단이 또 확정됐어요', `요청서는 한 장, 총 부수도 ${r.total == null ? '미정' : r.total + '부'} 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noTeacher = true; n.decision = null; K.log(n, '프로그램', '강사용 부수 빈칸 → 총 부수 미정 · 보완 대기', '보류', 'P1'); }), '강사용 부수가 비어 있어요', '빈칸을 0부로 보고 26부를 찍지 않습니다. 총 부수는 “미정”, 요청은 멈춥니다.')];
    if (key === 'fill') { const a = K.step(s, (n) => { n.noTeacher = false; K.log(n, '사람', '강사용 1부 확인해 입력', '보완', 'P1'); }), v = calc(a, c); return [K.frame(K.step(a, (n) => { n.qtyRuns++; K.log(n, '프로그램', `다시 계산 ${v.formula} = ${v.total}부`, '계산', 'P1'); }), '강사용 부수를 받아 다시 계산했어요', `${v.formula} = ${v.total}부. ${STATUS[v.kind]}.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 판번호 조회가 끊깁니다', '명단을 확정하면 수량 계산 뒤 최신판 대조에서 멈춥니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.verFail = false; n.verChecks++; K.log(n, '프로그램', `보관한 수량표 ${r.total}부 그대로 · 판번호 대조부터 재개`, '복구', 'P1'); }), v = calc(a, c);
      return [K.frame(K.step(a, (n) => { K.log(n, '프로그램', v.kind === 'ok' ? `최신 ${LATEST}판 확인 → 요청서 P1 작성 · 확정 대기` : `요청 파일 ${v.fileVer}판 ≠ 최신 ${LATEST}판 → 확정 보류`, v.kind === 'ok' ? '대기' : '보류', 'P1'); }), '수량은 그대로, 판번호만 다시 대조했어요', `수량 계산은 ${s.qtyRuns}번뿐입니다. ${v.total}부, ${STATUS[v.kind]}.`, [['ledger', 'req', v.kind === 'ok' ? '최신판과 같음' : '판이 다름', v.kind === 'ok' ? 'ok' : 'stop']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s);
    return { total: s.stage === 0 ? '-' : s.stage === 1 ? STU : r.total == null ? '미정' : r.total, ver: s.stage < 3 ? '-' : s.verFail ? '미확인' : r.fileVer + '판', sheets: s.stage >= 3 && (r.kind === 'ok' || r.kind === 'old') ? 1 : 0, confirmed: p === 'adopted' ? 1 : 0, printed: 0,
      formula: r.formula, qtyRuns: s.qtyRuns, verChecks: s.verChecks, phase: p, status: { ready: '-', prep: '계산 중', review: STATUS[r.kind], rejected: '반려', adopted: '확정됨' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '명단이 확정되기 전입니다.';
    return `총 부수 ${f.total}${typeof f.total === 'number' ? '부' : ''}(${f.formula}), 요청 파일 ${f.ver}, 요청서 ${f.sheets}장. ${f.status}. 실제 인쇄 의뢰 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s), T = { stu: ['수강생용', STU + '부', 'ok'], tch: ['강사용', r.tch == null ? '부수 빈칸' : r.tch + '부', r.tch == null ? 'stop' : 'human'], spr: ['여분', c.spare + '부', 'wait'] };
    const tg = (k) => K.tag({ fid: k, text: T[k][0], sub: T[k][1], tone: T[k][2], big: true });
    const inPile = ['stu', 'tch', 'spr'].filter((k) => (k === 'stu' ? s.stage >= 1 : s.stage >= 2 && !(k === 'tch' && r.tch == null)));
    const roster = K.tray('확정 명단', K.meter({ id: 'roster', label: '수강생', value: s.started ? STU : 0, max: STU, unit: '명' }) + (s.stage < 1 ? K.tag({ fid: 'stu', text: `명단 ${STU}행`, sub: '확정 전', big: true }) : ''), { count: s.started ? STU : 0, unit: '명' });
    const extra = K.tray('추가 부수', ['tch', 'spr'].filter((k) => !inPile.includes(k)).map(tg).join(''), { row: true, empty: '모두 합쳤어요' });
    const sum = s.stage === 0 ? 0 : s.stage === 1 ? STU : r.total;
    const pile = K.tray(`교재 묶음 · ${BOOK}`, inPile.map(tg).join(''), { id: 'pile', count: sum == null ? '미정' : sum, unit: sum == null ? '' : '부', row: true, tone: sum == null ? 'stop' : '', empty: '아직 묶음 없음' });
    const ledger = K.table({ cap: '교재 판 대장', id: 'ledger', cols: ['교재', '최신판', '요청 파일'], rows: [{ tone: s.stage >= 3 && r.kind !== 'ok' && r.kind !== 'need' ? 'stop' : '', cells: [BOOK, LATEST + '판', K.h(s.stage < 3 ? K.chip('대조 전', 'dim') : s.verFail ? K.chip('조회 실패', 'bad') : r.fileVer === LATEST ? K.chip(r.fileVer + '판 · 최신', 'ok') : K.chip(r.fileVer + '판 · 지난 판', 'stop'))] }] });
    const sheet = s.stage >= 3 ? K.sheet({ fid: 'req', title: s.verFail ? '수량표 (보관)' : '인쇄 요청서 P1', tag: p === 'adopted' ? '확정' : p === 'rejected' ? '반려' : STATUS[r.kind], tone: p === 'adopted' ? 'ok' : p === 'rejected' ? 'bad' : r.kind === 'ok' ? '' : 'stop',
      rows: [['교재 · 판', `${BOOK} ${s.verFail ? '판 미확인' : r.fileVer + '판'}`, r.kind === 'old' || r.kind === 'verfail' ? 'miss' : ''], ['수강생용', STU + '부'], ['강사용', r.tch == null ? '확인 필요' : r.tch + '부', r.tch == null ? 'miss' : ''], ['여분', c.spare + '부']], totalLabel: `합계 ${r.formula} =`, total: r.total == null ? '미정' : r.total + '부' }) : '';
    const draft = K.tray('요청서 초안', p === 'adopted' ? '' : sheet, { count: s.stage >= 3 && p !== 'adopted' ? 1 : 0, unit: '장', empty: p === 'adopted' ? '요청함으로 보냄' : '아직 없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? (r.kind === 'ok' ? 'wait' : 'off') : p === 'rejected' ? 'no' : p === 'adopted' ? 'ok' : 'off', label: p === 'review' ? { ok: '최신 파일과 반별 여분 수량 확인', old: '지난 판 파일 — 최신 파일로 바꾼 뒤 확정', verfail: '판번호를 확인한 뒤 검토', need: '빈 부수를 채운 뒤 검토' }[r.kind] : p === 'adopted' ? '요청 확정 · 실제 인쇄 의뢰 0건' : p === 'rejected' ? '반려 — 확정된 요청 0건' : undefined });
    const box = K.tray('가상 인쇄 요청함', p === 'adopted' ? sheet : '', { count: p === 'adopted' ? 1 : 0, unit: '장', tone: p === 'adopted' ? 'ok' : '', empty: '확정된 요청 없음' });
    return K.cols(K.rowsOf(roster, extra), K.rowsOf(pile, ledger), K.rowsOf(draft, g, box, s.dup ? K.note(`같은 명단 ${s.dup}번 더 확정 → 요청서 한 장으로 유지`) : '', s.failNext ? K.note('시험 중: 판번호 조회 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '명단을 열어 인원 세기' }, { n: 1, what: '강사용·여분을 더해 손으로 계산' }, { n: 1, what: '교재 폴더에서 최신판 찾기' }, { n: 1, what: '인쇄 요청서에 판과 수량 적기' }, { n: 1, what: '수량 검산하고 요청' }], after: [{ n: 1, what: '최신 파일·여분 수량 확인 뒤 요청 확정' }], note: '교육용 가정: 부수 합산과 판 대조, 요청서 작성은 프로그램이 하고, 사람은 최신 파일과 여분을 한 번 확인해 확정합니다.' }; },
};
