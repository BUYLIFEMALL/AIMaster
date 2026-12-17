// W-037 주민 건의 사항 처리 현황 정리 — 전화 R1·게시판 R2·현장 R3 “동문 문턱” 건의 → AI가 한 과제 후보로 묶음 제안 → 담당자 승인 → 공통 과제 1개 · 원 접수 3건과 각자의 처리 이력 유지
import * as K from '../kit.js';

const ROUTE = { R1: '전화', R2: '게시판', R3: '현장' };
const TEXT = {
  R1: { place: '동문', issue: '문턱', text: '동문 문턱이 높아서 휠체어 바퀴가 걸려요.' },
  R2: { place: '동문', issue: '문턱', text: '동문 입구 문턱 때문에 유모차를 들어 올려야 해요.' },
  R2x: { place: null, issue: '문턱', text: '입구 문턱 때문에 유모차를 들어 올려야 해요.' },
  R3door: { place: '동문', issue: '문턱', text: '동문 문턱에 발이 걸려 넘어질 뻔했어요.' },
  R3light: { place: '서문', issue: '조명', text: '서문 조명이 꺼져 밤에 어두워요.' },
};
const TASK = { '동문:문턱': ['T1', '동문 문턱 낮추기'], '서문:조명': ['T2', '서문 조명 고치기'] };
const IDS = ['R1', 'R2', 'R3'];
const src = (s, c, id) => TEXT[id === 'R2' && s.noPlace ? 'R2x' : id === 'R3' ? 'R3' + c.r3 : id];
// 분류(AI 제안): 장소와 문제 낱말이 같은 건의끼리 한 과제 후보로. 장소가 빠진 건의와 분류가 끊긴 건의는 미분류로 남긴다.
function calc(s, c) {
  const groups = {}, un = [];
  for (const id of IDS) {
    const t = src(s, c, id);
    if (s.stage < 2 || !s.classified.includes(id) || !t.place) { un.push(id); continue; }
    const k = t.place + ':' + t.issue; (groups[k] = groups[k] || []).push(id);
  }
  const tasks = Object.entries(groups).map(([k, ids]) => ({ id: TASK[k][0], name: TASK[k][1], ids }));
  return { tasks, un, inTask: tasks.flatMap((t) => t.ids) };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : calc(s, c).un.length ? 'partial' : s.adopt);

export const def = {
  id: 'W-037',
  ask: '같은 문턱 건의가 세 군데서 왔어요. 한 건으로 합쳐 버려도 될까요?',
  hint: '“건의 접수”를 누르면 세 경로의 접수증이 펼쳐집니다.',
  cond0: { r3: 'door' },
  conds: [{ key: 'r3', type: 'select', label: '현장 접수 R3의 내용', options: [['door', '동문 문턱에 걸림'], ['light', '서문 조명이 꺼짐']] }],
  metrics: [['receipts', '원 접수', '건'], ['tasks', '과제 후보', '개'], ['linked', '확정 연결', '건'], ['waiting', '검토 대기', '건'], ['unclassified', '미분류', '건'], ['status', '묶음', '']],
  actions: [
    { key: 'start', role: 'event', label: '건의 접수 (전화·게시판·현장 3건)' },
    { key: 'approve', role: 'human', label: '같은 시설·문제인지 대조하고 묶음 승인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '서로 다른 문제라 묶음 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '접수증마다 다시 대조해 묶음 올리기' },
    { key: 'fill', role: 'fix', label: 'R2 장소(동문) 확인해 넣고 다시 분류' },
    { key: 'retry', role: 'fix', label: '미분류 건만 다시 분류' },
    { key: 'again', role: 'test', label: '전화 건의 R1이 한 번 더 들어오기' },
    { key: 'missing', role: 'test', label: 'R2 원문에서 장소가 빠지게 하기' },
    { key: 'fail', role: 'test', label: '분류가 R2 다음에 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', classified: [], noPlace: false, failNext: false, aiCalls: 0, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noPlace && s.classified.includes('R3'), retry: p === 'partial' && !s.classified.includes('R3'),
      again: s.started, missing: p === 'review' && !s.noPlace && s.started, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const sayAI = (n, ids) => { n.aiCalls++; const r = calc(n, c); K.log(n, 'AI', `${ids.join('·')} 원문의 장소·문제 낱말 비교 → ${r.tasks.map((t) => `${t.id} “${t.name}” 후보 ${t.ids.join('·')}`).join(' / ') || '후보 없음'}${r.un.length ? ` · 미분류 ${r.un.join('·')}` : ''}`, '제안'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; IDS.forEach((id) => K.log(n, '프로그램', `${ROUTE[id]} 접수 ${id} 등록 · 원문 보관`, '접수', id)); });
      const b = K.step(a, (n) => { n.stage = 2; n.classified = n.failNext ? ['R1', 'R2'] : IDS.slice(); n.failNext = false; sayAI(n, n.classified); if (n.classified.length < 3) K.log(n, 'AI', 'R3 분류 중 끊김 → R3 원문 그대로 미분류', '실패', 'R3'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `과제 후보 ${r.tasks.length}개에 원 접수번호 연결(점선) · 담당자 확인 대기`, '대기'); });
      const r = calc(z, c), t = r.tasks[0];
      return [
        K.frame(a, '① 세 접수증이 경로별로 펼쳐졌어요', '전화·게시판·현장으로 들어와 접수번호가 각각 붙었습니다. 장소와 문제 낱말에 밑줄을 칩니다.'),
        K.frame(b, `② AI가 비슷한 건의를 찾아 제안했어요`, b.classified.length < 3 ? 'R3를 분류하다 끊겼습니다. R3 원문은 그대로 두고 미분류로 남깁니다.' : r.tasks.length > 1 ? '장소와 문제가 다른 R3는 다른 후보로 나눴습니다. 아직 제안일 뿐입니다.' : '셋 다 “동문·문턱”입니다. 아직 제안일 뿐 연결하지 않았습니다.', t ? t.ids.map((id) => [id, 'ai', '', 'ai']) : []),
        K.frame(z, `③ 과제 후보 ${r.tasks.length}개 아래 접수번호가 점선으로 이어졌어요`, '원 접수는 합치지 않고 그대로 둡니다. 같은 시설·같은 문제인지는 담당자가 확인합니다.', t ? t.ids.map((id) => ['k-' + id, t.id, '제안', 'ai']) : []),
      ];
    }
    if (key === 'approve') { const r = calc(s, c); return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `같은 시설·문제 대조 → ${r.tasks.map((t) => `${t.id}에 ${t.ids.join('·')}`).join(' / ')} 연결 승인`, '승인'); r.inTask.forEach((id) => K.log(n, '프로그램', `${id} 처리 이력에 “${r.tasks.find((t) => t.ids.includes(id)).id} 연결” 추가 · 원 접수 유지`, '연결', id)); }),
      '승인 — 점선이 실선이 되고 접수증마다 이력이 펼쳐졌어요', `공통 과제 ${r.tasks.length}개, 원 접수 ${IDS.length}건은 각자 처리 이력을 가집니다. 실제 회신 발송은 0건입니다.`, r.tasks[0].ids.map((id) => ['k-' + id, r.tasks[0].id, '연결', 'ok']))]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '서로 다른 문제로 판단 → 묶음 반려 · 연결 0건', '반려'); }), '묶음 반려 — 연결 0건, 세 건 모두 검토 대기', 'AI 제안은 버리고 접수증은 원래 자리로 돌아갑니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', '접수증별 원문 다시 대조 → 묶음 후보 다시 올림', '대기'); }), '묶음 후보를 다시 올렸어요', '반려 전 승인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '전화 접수 R1 재전달 → 같은 접수번호 · 새 접수 0건', '제외', 'R1'); }), '전화 건의 R1이 한 번 더 들어왔어요', '같은 접수번호라 원 접수는 3건 그대로입니다. 다른 사람이 한 같은 건의라면 새 번호로 따로 남습니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPlace = true; n.adopt = 'review'; K.log(n, '프로그램', 'R2 원문에 장소 없음 → R2 미분류 · 보완 대기', '보류', 'R2'); }), 'R2 원문에 장소가 없어요', '“동문이겠지” 하고 묶지 않습니다. R2는 미분류로 두고 장소를 확인합니다.', [['R2', 'un', '장소 없음', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPlace = false; K.log(n, '사람', 'R2 장소 “동문” 확인해 입력', '보완', 'R2'); sayAI(n, ['R2']); }), 'R2 장소를 받아 그 건만 다시 분류했어요', '다른 접수증은 다시 묶지 않았습니다. 연결은 다시 승인받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 분류가 R2 다음에 끊깁니다', '접수하면 R3를 분류하다 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.classified = IDS.slice(); K.log(n, '프로그램', '미분류 R3만 다시 분류 요청 · R1·R2 제안은 그대로', '재시도', 'R3'); sayAI(n, ['R3']); }), '미분류 R3만 다시 분류했어요', '원문은 그대로였고, 끊기기 전 제안도 다시 만들지 않았습니다. 이제 담당자 승인을 받습니다.')];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), done = s.stage >= 3;
    return { receipts: s.started ? IDS.length : 0, tasks: done ? r.tasks.length : 0, linked: p === 'adopted' ? r.inTask.length : 0, waiting: !done ? 0 : p === 'adopted' ? 0 : p === 'rejected' ? IDS.length : r.inTask.length, unclassified: done ? r.un.length : 0,
      histories: p === 'adopted' ? IDS.length : 0, aiCalls: s.aiCalls, phase: p, status: { ready: '-', prep: '분류 중', partial: '미분류 있음', review: '담당자 확인 대기', adopted: '묶음 승인', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '건의가 들어오기 전입니다.';
    return `원 접수 ${f.receipts}건, 과제 후보 ${f.tasks}개, 확정 연결 ${f.linked}건, 검토 대기 ${f.waiting}건, 미분류 ${f.unclassified}건. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), done = s.stage >= 3, ok = p === 'adopted';
    const num = (id, tone, sub) => K.tag({ fid: 'k-' + id, text: id, sub, tone });
    const card = (id) => { const t = src(s, c, id), inT = done && p !== 'rejected' && r.inTask.includes(id);
      return K.rowsOf(K.bubble({ fid: id, name: `${id} · ${ROUTE[id]} 접수`, html: s.stage >= 1 ? K.mark(t.text, [t.place && { text: t.place, fid: 'm-' + id, tone: 'ai' }, { text: t.issue, tone: 'ai' }].filter(Boolean)) : K.esc(t.text), tone: !t.place && s.started ? 'stop' : '' }),
        inT ? '' : num(id, r.un.includes(id) && done ? 'stop' : p === 'rejected' ? 'wait' : '', r.un.includes(id) && done ? '미분류' : p === 'rejected' ? '검토 대기' : '접수'),
        ok ? K.table({ cap: `${id} 처리 이력`, cols: ['순서', '이력'], rows: [{ cells: ['1', `${ROUTE[id]} 접수`] }, { cells: ['2', `${r.tasks.find((x) => x.ids.includes(id)).id} 과제 연결`] }, { cells: ['3', K.h(K.chip('처리 중', 'wait'))] }] }) : ''); };
    const left = !s.started ? K.tray('건의 접수함', '', { empty: '아직 접수 없음' }) : K.tray('경로별 접수증', IDS.map(card).join(''), { count: IDS.length, grid: true });
    const ai = s.stage >= 2 ? K.aiBox('비슷한 건의 묶기 제안', K.rowsOf(K.note(`원문 일부: ${IDS.filter((id) => s.classified.includes(id)).map((id) => `${id} “${src(s, c, id).place || '장소 없음'}·${src(s, c, id).issue}”`).join(' / ')}`, 'ai'),
      K.note(`제안: ${r.tasks.map((t) => `${t.id} ${t.name} ← ${t.ids.join('·')}`).join(' / ') || '없음'}${r.un.length ? ` · 미분류 ${r.un.join('·')}` : ''}`, 'ai'), K.note(ok ? '사람 확인: 승인함' : p === 'rejected' ? '사람 확인: 반려함' : '사람 확인: 기다리는 중', ok ? 'ok' : p === 'rejected' ? 'bad' : 'wait'))) : '';
    const tasks = done && p !== 'rejected' ? r.tasks.map((t) => K.tray(`${t.id} 과제 후보 · ${t.name}`, t.ids.map((id) => num(id, ok ? 'ok' : 'ai', ok ? '연결됨' : '점선 제안')).join(''), { id: t.id, count: t.ids.length, unit: '건 연결', row: true, tone: ok ? 'ok' : 'ai' })).join('') : K.tray('과제 후보', '', { empty: p === 'rejected' ? '반려 — 연결 0건' : '분류 전' });
    const un = r.un.length && done ? K.tray('미분류', r.un.map((id) => K.tag({ text: id, sub: !src(s, c, id).place ? '장소 없음' : '분류 끊김', tone: 'stop' })).join(''), { id: 'un', count: r.un.length, row: true, tone: 'stop' }) : '';
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', partial: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { partial: '미분류 건을 마저 분류한 뒤 확인', review: '같은 시설·같은 문제인지 대조', adopted: `과제 ${r.tasks.length}개 · 원 접수 ${IDS.length}건 이력 유지`, rejected: '반려 — 연결 0건 · 검토 대기 3건' }[p] });
    return K.cols(left, K.rowsOf(ai, s.stage >= 2 ? '' : K.note('원 접수는 합치지 않고 번호대로 남깁니다')), K.rowsOf(tasks, un, g, s.dup ? K.note(`R1 ${s.dup}번 더 들어옴 → 원 접수 3건 유지`) : '', s.failNext ? K.note('시험 중: R3 분류 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 3, what: '경로마다 건의 원문 찾아 읽기' }, { n: 3, what: '부서마다 같은 건의인지 전화로 확인' }, { n: 3, what: '건마다 처리 상태 따로 적기' }], after: [{ n: 1, what: '같은 시설·문제인지 대조해 묶음 승인' }],
    note: '교육용 가정: 비슷한 건의 묶기는 AI가 제안하고 번호 연결·이력은 프로그램이 남깁니다. 사람은 묶을지 나눌지 한 번 정합니다.' }; },
};
