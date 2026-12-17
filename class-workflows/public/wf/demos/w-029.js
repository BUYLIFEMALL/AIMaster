// W-029 자료 제출 현황 집계 — 두 부서 × (보고서·증빙) 4칸 · 도착 파일 3개 → A 2칸 완료, B 증빙 칸 빔 → A 완료 · B 일부 제출 · 부족 1 (빈 파일·전월 자료는 인정 안 함)
import * as K from '../kit.js';

const MONTH = '11월', DEPTS = ['A', 'B'], KINDS = ['보고서', '증빙'];
const B_EV = { ok: { period: MONTH, size: 120 }, empty: { period: MONTH, size: 0 }, prev: { period: '10월', size: 120 } };
// 도착 파일 목록. 유효 = 이번 달 + 내용 있음 + 열림. 기간 표시가 없으면 사람이 인정 여부를 확인할 때까지 “확인 대기”.
function files(s, c) {
  const f = [{ id: 'A-rep', dept: 'A', kind: '보고서', period: MONTH, size: 200 }, { id: 'A-ev', dept: 'A', kind: '증빙', period: s.noPeriod ? (s.periodOk ? MONTH : null) : MONTH, size: 90, byHand: s.noPeriod && s.periodOk }, { id: 'B-rep', dept: 'B', kind: '보고서', period: MONTH, size: 180 }];
  if (B_EV[c.bEv]) f.push({ id: 'B-ev', dept: 'B', kind: '증빙', ...B_EV[c.bEv] });
  for (let i = 1; i <= s.dup; i++) f.push({ id: 'A-rep-re' + i, dept: 'A', kind: '보고서', period: MONTH, size: 200, copyOf: 'A-rep' });
  return f.map((x) => ({ ...x, st: x.copyOf ? 'dup' : s.openFail === x.id ? 'checking' : x.period == null ? 'hold' : x.size === 0 ? 'empty' : x.period !== MONTH ? 'other' : 'valid' }));
}
const WHY = { dup: '같은 파일 — 한 번만 인정', checking: '열기 실패 — 확인 중', hold: '기간 표시 없음 — 인정 여부 확인', empty: '빈 파일 — 인정 안 함', other: '전월 자료 — 인정 안 함' };
function board(s, c) {
  const fs = files(s, c), cell = (d, k) => fs.find((x) => x.dept === d && x.kind === k && x.st === 'valid') || null, pend = (d, k) => fs.some((x) => x.dept === d && x.kind === k && (x.st === 'checking' || x.st === 'hold'));
  const rows = DEPTS.map((d) => { const got = KINDS.filter((k) => cell(d, k)), waiting = KINDS.filter((k) => !cell(d, k) && pend(d, k)), lack = KINDS.filter((k) => !cell(d, k) && !pend(d, k));
    return { d, got, waiting, lack, st: got.length === 2 ? '완료' : waiting.length ? '확인 중' : got.length ? '일부 제출' : '미제출' }; });
  return { fs, rows, cell };
}
function phase(s) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; return s.adopt; }

export const def = {
  id: 'W-029',
  ask: '빈 파일이나 지난달 자료를 올려도 “제출 완료”가 될까요?',
  hint: '“부서 자료 도착”을 누르면 파일이 부서와 기간 표시를 달고 올라옵니다.',
  cond0: { bEv: 'none' },
  conds: [{ key: 'bEv', type: 'select', label: 'B 부서의 증빙 파일', options: [['none', '내지 않음'], ['ok', '이번 달 증빙 도착'], ['empty', '빈 파일을 냄'], ['prev', '전월(10월) 증빙을 냄']] }],
  metrics: [['files', '도착 파일', '개'], ['valid', '유효 파일', '개'], ['lack', '부족', '개'], ['done', '완료 부서', '개'], ['partial', '일부 제출', '개'], ['status', '현황표', '']],
  actions: [
    { key: 'start', role: 'event', label: '부서 자료 도착' },
    { key: 'approve', role: 'human', label: '제출 현황표 확인하고 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '인정 기준이 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '기간·종류를 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: 'A 증빙의 기간을 확인해 인정하기' },
    { key: 'retry', role: 'fix', label: '열지 못한 파일만 다시 검사' },
    { key: 'again', role: 'test', label: 'A 보고서 같은 파일 다시 받기' },
    { key: 'missing', role: 'test', label: 'A 증빙 파일의 기간 표시 지우기' },
    { key: 'fail', role: 'test', label: 'A 증빙 첨부 열기를 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', openFail: null, failNext: false, noPeriod: false, periodOk: false, dup: 0, checks: {}, log: [], clock: 17 * 60 }; },
  can(s, key) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noPeriod && !s.periodOk, retry: s.stage >= 3 && !!s.openFail, again: s.stage >= 3, missing: p === 'review' && !s.noPeriod && !s.openFail, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const say = (n) => board(n, c).rows.map((r) => `${r.d} ${r.st}`).join(' · ');
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.openFail = n.failNext ? 'A-ev' : null; n.failNext = false; const fs = files(n, c); for (const f of fs) n.checks[f.id] = 1; K.log(n, '프로그램', `파일 ${fs.length}개 도착 → 부서·기간·종류 표시`, '접수'); if (n.openFail) K.log(n, '프로그램', 'A 증빙 첨부 열기 실패 → 확인 중', '실패', 'A-ev'); });
      const b = K.step(a, (n) => { n.stage = 2; const bd = board(n, c), bad = bd.fs.filter((f) => f.st !== 'valid'); K.log(n, '프로그램', `제출표 4칸 대조 → 채운 칸 ${bd.fs.filter((f) => f.st === 'valid').length}개`, '대조'); for (const f of bad) K.log(n, '프로그램', `${f.dept} ${f.kind}: ${WHY[f.st]}`, '제외', f.id); });
      const z = K.step(b, (n) => { n.stage = 3; const bd = board(n, c), lk = bd.rows.flatMap((r) => r.lack.map((k) => `${r.d} ${k}`)); K.log(n, '프로그램', `부서 상태: ${say(n)}${lk.length ? ` · 보완 목록 ${lk.join(', ')}` : ''}`, '판정'); K.log(n, '프로그램', '제출 현황표 확인 대기', '대기'); });
      const bd = board(z, c), fs = files(a, c), lk = bd.rows.flatMap((r) => r.lack.map((k) => `${r.d} ${k}`)), bad = bd.fs.filter((f) => f.st !== 'valid');
      return [
        K.frame(a, `① 도착 파일 ${fs.length}개가 부서·기간 표시를 달았어요`, '파일 이름이 아니라 부서, 기간, 종류로 봅니다. 그래야 어느 칸에 들어갈지 정할 수 있습니다.'),
        K.frame(b, bad.length ? `② 유효한 파일만 칸을 채웠어요 — ${bad.map((f) => f.dept + ' ' + f.kind).join('·')}은 인정 안 됨` : lk.length ? `② ${lk.join('·')} 칸만 비어 있어요` : '② 네 칸이 모두 채워졌어요', bad.length ? `${WHY[bad[0].st]}. 파일이 왔다는 것과 제출 의무를 다했다는 것은 다릅니다.` : '칸은 부서마다 보고서 1개, 증빙 1개입니다. 한 칸에 파일 하나만 인정합니다.', bd.fs.filter((f) => f.st === 'valid').slice(0, 1).map((f) => ['f-' + f.id, 'slot-' + f.dept + f.kind, '부서·기간·종류 일치', 'ok'])),
        K.frame(z, lk.length ? `③ ${bd.rows.filter((r) => r.st === '일부 제출').map((r) => r.d).join('·') || bd.rows.filter((r) => r.lack.length).map((r) => r.d).join('·')} 행에 표시가 붙고, 보완 목록에 ${lk.length}개` : bd.rows.every((r) => r.st === '완료') ? '③ 두 부서 모두 완료 — 보완 목록 0개' : '③ 확인이 끝나지 않은 칸이 있어요', lk.length ? `부족한 것은 ${lk.join(', ')}. 누구에게 무엇을 받아야 하는지가 표에 남습니다.` : '부족한 자료가 없습니다.'),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `제출 현황표 확인 → 채택 (${say(n)})`, '채택'); }), '담당자가 제출 현황표를 채택했어요', '완료와 일부 제출의 판정 기준을 사람이 확인했습니다. 실제 독촉 발송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '인정 기준이 다르다고 판단 → 반려', '반려'); }), '반려 — 채택된 현황표 없음', '도착 파일과 제출표 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', `부서·기간·종류 다시 대조 → ${say(n)} · 확인 재요청`, '대기'); }), '다시 확인 대기', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') { const a = K.step(s, (n) => { n.dup++; K.log(n, '프로그램', 'A 보고서 같은 파일 다시 도착 → 이미 채운 칸 · 유효 파일 수 그대로', '제외', 'A-rep'); }); return [K.frame(a, 'A 보고서가 한 번 더 왔어요', `같은 칸에 같은 파일입니다. 유효 파일은 ${files(a, c).filter((f) => f.st === 'valid').length}개 그대로, 칸은 하나만 채웁니다.`)]; }
    if (key === 'missing') { const a = K.step(s, (n) => { n.noPeriod = true; n.adopt = 'review'; K.log(n, '프로그램', 'A 증빙에 기간 표시 없음 → 이번 달 자료로 간주하지 않음 · 확인 대기', '보류', 'A-ev'); }); return [K.frame(a, 'A 증빙에 기간 표시가 없어요', `이번 달 것이라고 짐작해 채우지 않습니다. A는 “${board(a, c).rows[0].st}”, 인정 여부는 사람이 확인합니다.`)]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.periodOk = true; n.adopt = 'review'; K.log(n, '사람', `A 증빙 내용 확인 → ${MONTH} 자료로 인정`, '보완', 'A-ev'); K.log(n, '프로그램', `같은 칸 갱신 → ${say(n)}`, '판정'); }); return [K.frame(a, '담당자가 기간을 확인해 인정했어요', '사람이 인정한 자료라는 표시가 칸에 남습니다.')]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: A 증빙 첨부가 열리지 않습니다', '자료가 도착하면 그 칸이 어떻게 되는지 보세요.')];
    if (key === 'retry') { const id = s.openFail, a = K.step(s, (n) => { n.openFail = null; n.checks[id]++; n.adopt = 'review'; K.log(n, '프로그램', `${id} 파일만 다시 검사 → 열림 · 같은 제출표 칸 갱신`, '복구', id); K.log(n, '프로그램', `다른 파일은 다시 검사하지 않음 → ${say(n)}`, '판정'); });
      return [K.frame(a, '열지 못한 파일만 다시 검사했어요', `같은 칸이 채워졌습니다. 다른 파일은 한 번씩만 검사했습니다(A 보고서 ${a.checks['A-rep']}번).`, [['f-' + id, 'slot-A증빙', '같은 칸 갱신', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const bd = board(s, c), on = s.stage >= 2, p = phase(s), row = (d) => (s.stage >= 3 ? bd.rows.find((r) => r.d === d).st : '-');
    return { files: s.started ? bd.fs.length : 0, valid: on ? bd.fs.filter((f) => f.st === 'valid').length : 0, invalid: on ? bd.fs.filter((f) => f.st === 'empty' || f.st === 'other').length : 0, checking: on ? bd.fs.filter((f) => f.st === 'checking').length : 0, hold: on ? bd.fs.filter((f) => f.st === 'hold').length : 0,
      lack: on ? bd.rows.reduce((t, r) => t + r.lack.length, 0) : 0, done: s.stage >= 3 ? bd.rows.filter((r) => r.st === '완료').length : 0, partial: s.stage >= 3 ? bd.rows.filter((r) => r.st === '일부 제출').length : 0, aStatus: row('A'), bStatus: row('B'), checksArep: s.checks['A-rep'] || 0, phase: p,
      status: { ready: '-', prep: '대조 중', review: '확인 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '자료가 도착하기 전입니다.';
    if (s.stage < 3) return `도착 파일 ${f.files}개를 부서·기간·종류로 대조하고 있습니다.`;
    return `A ${f.aStatus}, B ${f.bStatus}. 유효 파일 ${f.valid}개, 부족 ${f.lack}개${f.invalid ? `, 인정 안 된 파일 ${f.invalid}개` : ''}${f.checking + f.hold ? `, 확인 중 ${f.checking + f.hold}개` : ''}. 현황표는 ${f.status}.`;
  },
  render(s, c) {
    const p = phase(s), bd = board(s, c), placed = s.stage >= 2, TONE = { valid: 'ok', dup: 'dim', checking: 'bad', hold: 'stop', empty: 'stop', other: 'stop' }, SHORT = { dup: '중복', checking: '확인 중', hold: '확인 대기', empty: '빈 파일', other: '전월 자료' };
    const fl = (f) => K.file({ fid: 'f-' + f.id, name: `${f.dept}_${f.kind}`, meta: `${f.period || '기간 없음'} · ${f.dept} 부서${f.byHand ? ' · 사람이 인정' : ''}`, tone: placed ? TONE[f.st] : '', tag: placed && f.st !== 'valid' ? SHORT[f.st] : '' });
    const arrived = s.started ? bd.fs.filter((f) => !placed) : [], out = placed ? bd.fs.filter((f) => f.st !== 'valid') : [];
    const colA = K.rowsOf(K.tray('도착 파일', arrived.map(fl).join(''), { count: s.started ? bd.fs.length : 0, unit: '개', empty: s.started ? '모두 대조함' : '아직 도착 전' }), placed ? K.tray('칸에 넣지 않은 파일', out.map(fl).join(''), { count: out.length, unit: '개', tone: out.length ? 'stop' : '', empty: '없음' }) : '', s.failNext ? K.note('시험 중: A 증빙 열기 실패', 'stop') : '');
    const slot = (d, k) => { const f = placed ? bd.cell(d, k) : null, r = bd.rows.find((x) => x.d === d), wait = placed && r.waiting.includes(k); return `<div data-ln="slot-${d}${k}">${K.tray(`${k} 칸`, f ? fl(f) : '', { tone: f ? 'ok' : wait ? 'stop' : placed ? 'bad' : '', empty: !placed ? `${MONTH} ${k} 1개 필요` : wait ? '확인 중' : '비어 있음' })}</div>`; };
    const colB = K.rowsOf(...DEPTS.map((d) => { const r = bd.rows.find((x) => x.d === d); return K.tray(`${d} 부서 — ${MONTH} 제출표`, K.cols(slot(d, '보고서'), slot(d, '증빙')), { count: s.stage >= 3 ? r.st : placed ? `${r.got.length}/2` : '0/2', unit: s.stage >= 3 ? '' : '칸', tone: s.stage >= 3 ? (r.st === '완료' ? 'ok' : 'stop') : '' }); }));
    const lackRows = s.stage >= 3 ? bd.rows.flatMap((r) => [...r.lack.map((k) => ({ tone: 'stop', cells: [r.d + ' 부서', `${MONTH} ${k}`, K.h(K.chip('부족', 'stop'))] })), ...r.waiting.map((k) => ({ tone: 'wait', cells: [r.d + ' 부서', `${MONTH} ${k}`, K.h(K.chip('확인 중', 'wait'))] }))]) : [];
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { review: '기간·종류가 모호한 자료의 인정 여부와 판정 확인', adopted: '현황표 채택 · 실제 독촉 발송 0건', rejected: '반려 — 채택된 현황표 없음' }[p] });
    return K.cols(colA, colB, K.rowsOf(K.table({ cap: '보완 목록', cols: ['부서', '부족한 자료', '상태'], empty: s.stage >= 3 ? '부족한 자료 없음' : '아직 판정 전', rows: lackRows }), g));
  },
  manual() { return { before: [{ n: 3, what: '메일함을 뒤져 부서별 첨부 찾기' }, { n: 3, what: '파일을 열어 기간·종류 확인하기' }, { n: 4, what: '제출표 칸에 하나씩 체크하기' }, { n: 1, what: '안 낸 자료를 따로 적기' }], after: [{ n: 1, what: '판정과 모호한 자료의 인정 여부 확인' }],
    note: '교육용 가정: 부서·기간·종류 대조와 완료·일부 제출 판정은 프로그램이 규칙으로 합니다. 사람은 현황표를 한 번 확인하고, 기간이 모호한 자료만 따로 인정합니다.' }; },
};
