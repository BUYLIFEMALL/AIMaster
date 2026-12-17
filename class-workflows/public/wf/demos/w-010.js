// W-010 만족도 조사와 개선 과제 정리 — 5점 18·4점 12 → 평균 4.6 · 후기 30건 중 01~07 “실습 시간” 묶음(AI 제안) → 원문 번호 7개와 연결해 개선 과제표로
import * as K from '../kit.js';

const pad = (n) => String(n).padStart(2, '0'), IDS = Array.from({ length: 30 }, (_, i) => pad(i + 1));
const TEXT = { '01': '실습 시간이 너무 짧았어요.', '02': '따라 하다 보니 실습이 끝나 있었어요.', '03': '실습 시간을 조금 더 주세요.', '04': '설명은 좋은데 실습할 시간이 모자라요.', '05': '실습 20분은 부족합니다.', '06': '직접 해 보는 실습이 더 길면 좋겠어요.',
  '07': '노트북이 느려서 실습을 시간 안에 못 끝냈어요.', '08': '노트북이 자주 멈췄어요.', '09': '빔 화면 글씨가 흐렸어요.', '10': '마이크 소리가 끊겼어요.' };
const textOf = (id) => TEXT[id] || '설명이 쉬워서 좋았어요.';
const aiTheme = (id) => (Number(id) <= 7 ? '실습 시간' : Number(id) <= 10 ? '장비' : '그 밖');
const scoreOf = (s, id) => (s.blank && id === '30' ? null : Number(id) <= 12 ? 4 : 5);
const theme = (s, id) => s.over[id] || s.cls[id] || null;
const inTheme = (s, t) => IDS.filter((id) => theme(s, id) === t);
const span = (ids) => (!ids.length ? '-' : ids.length > 2 && Number(ids[ids.length - 1]) - Number(ids[0]) === ids.length - 1 ? `${ids[0]}~${ids[ids.length - 1]}` : ids.join('·'));
// 순수 계산(프로그램): 점수 집계 · 주제별 건수 · 근거 연결 수
function calc(s) {
  const sc = IDS.map((id) => scoreOf(s, id)).filter((v) => v != null), practice = inTheme(s, '실습 시간'), linked = practice.filter((id) => !s.cut.includes(id));
  return { five: sc.filter((v) => v === 5).length, four: sc.filter((v) => v === 4).length, scored: sc.length, avg: Math.round(sc.reduce((t, v) => t + v, 0) / sc.length * 10) / 10, practice, linked, unclassified: IDS.filter((id) => !theme(s, id)) };
}
const status = (s) => { const v = calc(s); return !s.started ? '시작 전' : s.stage < 3 ? '집계 중' : v.unclassified.length ? '분류 미완' : v.linked.length !== v.practice.length ? '확정 보류' : { review: '검토 대기', adopted: '선택됨', rejected: '반려' }[s.task]; };

export const def = {
  id: 'W-010',
  ask: '“실습 시간이 부족했다 7건”이라는 요약, 그 7건이 정말 그 말인지 어떻게 확인할까요?',
  hint: '“설문 종료”를 누르면 설문지 30장이 점수표와 의견판으로 나뉘어 펼쳐집니다.',
  cond0: { move07: false },
  conds: [{ key: 'move07', type: 'toggle', label: '검토자가 07번을 “장비” 묶음으로 옮김' }],
  metrics: [['avg', '평균 만족도', '점'], ['practice', '실습 시간 의견', '건'], ['linked', '연결된 근거', '개'], ['equip', '장비 의견', '건'], ['unclassified', '미분류', '건'], ['status', '개선 과제', '']],
  actions: [
    { key: 'start', role: 'event', label: '설문 종료 — 응답 30건 모으기' },
    { key: 'approve', role: 'human', label: (s) => `원문 ${span(calc(s).practice)} 확인하고 개선 과제로 선택`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '묶음이 원문과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원문과 다시 연결해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '30번의 빠진 점수 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '미분류 원문만 다시 분류' },
    { key: 'again', role: 'test', label: '같은 설문 묶음 다시 올리기' },
    { key: 'missing', role: 'test', label: '30번 응답의 점수 칸 비우기' },
    { key: 'fail', role: 'test', label: '의견 분류를 15번 뒤에서 끊기' },
    { key: 'edge', role: 'test', label: '근거 한 건의 원문 연결 끊기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, cls: {}, over: c.move07 ? { '07': '장비' } : {}, cut: [], blank: false, task: 'none', failNext: false, rerun: false, reup: 0, aiCalls: 0, log: [], clock: 15 * 60 }; },
  can(s, key) {
    const on = s.stage >= 3, v = calc(s), ok = on && !v.unclassified.length;
    return ({ start: !s.started, approve: ok && s.task === 'review' && !s.cut.length && !s.blank, reject: ok && s.task === 'review', revise: ok && (s.task === 'rejected' || s.cut.length > 0), fill: on && s.blank, retry: on && v.unclassified.length > 0,
      again: on && !s.rerun, missing: on && !s.blank && s.task !== 'adopted', fail: !s.started && !s.failNext, edge: ok && s.task === 'review' && !s.cut.length })[key];
  },
  apply(s, key, c) {
    const classify = (n, limit) => { const todo = IDS.filter((id) => !n.cls[id]).slice(0, limit); todo.forEach((id) => { n.cls[id] = aiTheme(id); }); n.aiCalls += todo.length;
      K.log(n, 'AI', `후기 ${span(todo)} (${todo.length}건) 주제 분류 제안 — 실습 시간 ${todo.filter((id) => aiTheme(id) === '실습 시간').length} · 장비 ${todo.filter((id) => aiTheme(id) === '장비').length} · 그 밖 ${todo.filter((id) => aiTheme(id) === '그 밖').length}`, '제안'); };
    const open = (n) => { n.stage = 3; const v = calc(n); if (v.unclassified.length) { K.log(n, '프로그램', `미분류 ${span(v.unclassified)} (${v.unclassified.length}건) — 과제표 작성 보류 · 점수 집계는 보관`, '보류'); return; }
      if (n.over['07']) K.log(n, '사람', '07번 원문 확인 → “장비” 묶음으로 옮김', '수정', '07');
      n.task = 'review'; K.log(n, '프로그램', `실습 시간 ${v.practice.length}건 ↔ 원문 번호 ${span(v.linked)} (${v.linked.length}개) 연결 → 검토 대기`, '대조'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', '설문 종료 — 응답 30건을 점수와 의견 두 갈래로 나눔', '수집'); });
      const b = K.step(a, (n) => { n.stage = 2; const v = calc(n); K.log(n, '프로그램', `5점 ${v.five}건 · 4점 ${v.four}건 → 평균 ${v.avg}점`, '계산'); classify(n, n.failNext ? 15 : 30);
        if (n.failNext) { n.failNext = false; K.log(n, 'AI', '16번부터 분류 실패 — 응답 없음', '실패'); } });
      const z = K.step(b, open), v = calc(z);
      return [K.frame(a, '① 설문지 30장이 점수표와 의견판으로 갈라졌어요', '점수 세기와 의견 묶기는 서로 기다리지 않고 따로 진행됩니다.'),
        v.unclassified.length ? K.frame(b, `② 평균 ${v.avg}점 · 분류는 15번 뒤에서 끊겼어요`, '평균은 프로그램이 계산해 이미 나왔습니다. AI 분류만 중간에 멈췄습니다.')
          : K.frame(b, `② 평균 ${v.avg}점, 그리고 “실습 시간” 의견 ${inTheme(b, '실습 시간').length}장 한 묶음`, '평균은 프로그램이 계산합니다. AI는 비슷한 의견을 묶자고 제안할 뿐, 건수는 원문 번호로 다시 셉니다.', [['o-01', 'ai', 'AI 제안', 'ai']]),
        v.unclassified.length ? K.frame(z, `미분류 ${v.unclassified.length}건 — 과제표는 아직 쓰지 않아요`, '절반만 분류한 결과로 “7건”이라고 적지 않습니다. 점수 집계는 그대로 두고 남은 원문만 다시 분류합니다.')
          : K.frame(z, `③ 묶음을 여니 원문 번호 ${span(v.practice)}가 펼쳐졌어요`, `${z.over['07'] ? '검토자가 07번을 장비 묶음으로 옮겼습니다. ' : ''}건수 ${v.practice.length}건과 연결된 원문 ${v.linked.length}개가 같아야 과제로 올릴 수 있습니다.`, [['bundle', 'task', `${v.practice.length}건 = 근거 ${v.linked.length}개`, 'ok']])];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { const v = calc(n); n.task = 'adopted'; K.log(n, '사람', `원문 ${span(v.practice)} 확인 → “실습 시간 늘리기”를 다음 수업 개선 과제로 선택`, '선택'); }), '확인한 주제가 개선 과제표에 올라갔어요', '무엇을 바꿀지는 담당자가 골랐습니다. 과제마다 원문 번호가 붙어 있어 언제든 되짚을 수 있습니다.', [['bundle', 'task', '근거 연결', 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.task = 'rejected'; K.log(n, '사람', '묶음이 원문과 다름 — 과제로 올리지 않음', '반려'); }), '반려 — 개선 과제 0건', '평균과 원문 30건은 그대로 남습니다. 묶음만 다시 봅니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.cut = []; n.task = 'review'; const v = calc(n); K.log(n, '프로그램', `실습 시간 ${v.practice.length}건 ↔ 원문 ${span(v.linked)} 다시 연결 → 검토 대기`, '대조'); }), '원문과 다시 연결해 검토 대기', '앞서 한 검토는 다시 쓰지 않습니다. 건수와 근거 수가 같은지 먼저 봅니다.')];
    if (key === 'retry') { const left = calc(s).unclassified, a = K.step(s, (n) => { classify(n, 30); K.log(n, '프로그램', `점수 집계(평균 ${calc(n).avg}점)와 앞서 분류한 ${30 - left.length}건은 보관`, '복구'); open(n); });
      return [K.frame(a, `미분류 ${span(left)}만 다시 분류했어요`, `이미 분류한 ${30 - left.length}건과 평균은 다시 만들지 않았습니다. AI에 보낸 원문은 모두 ${a.aiCalls}건, 한 건에 한 번씩입니다.`)]; }
    if (key === 'again') {
      const a = K.step(s, (n) => { n.rerun = true; K.log(n, '프로그램', '같은 설문 묶음(응답 01~30) 다시 올라옴', '수집'); });
      const b = K.step(a, (n) => { n.rerun = false; n.reup++; K.log(n, '프로그램', '응답 번호 30개 모두 이미 있음 → 다시 세지 않음', '제외'); });
      return [K.frame(a, '같은 설문 묶음이 또 올라왔어요', '응답 번호가 이미 있는지 먼저 봅니다.'), K.frame(b, '30건 그대로 — 평균도 건수도 그대로', `응답 60건이 되지 않습니다. 평균 ${calc(b).avg}점, 실습 시간 ${calc(b).practice.length}건.`)];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.blank = true; const v = calc(n); K.log(n, '프로그램', `30번 점수 빈칸 → 0점으로 넣지 않고 ${v.scored}건으로 평균 ${v.avg}점 · 확인 필요`, '보류', '30'); }), '30번 응답의 점수가 비었어요', '빈칸을 0점으로 더하면 평균이 뚝 떨어집니다. 점수가 있는 응답만으로 계산하고 “30번 확인 필요”를 표시합니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.blank = false; K.log(n, '사람', '30번 점수 5점 확인', '보완', '30'); }), '30번 점수를 확인했어요', `다시 30건으로 평균 ${calc(K.step(s, (n) => { n.blank = false; })).avg}점입니다.`)];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 의견 분류가 15번 뒤에서 끊깁니다', '설문이 끝나면 점수 집계는 되고 분류만 절반에서 멈춥니다.')];
    if (key === 'edge') { const id = calc(s).practice.slice(-1)[0], a = K.step(s, (n) => { n.cut = [id]; const v = calc(n); K.log(n, '프로그램', `근거 ${id}번 연결 끊김 → ${v.practice.length}건 중 ${v.linked.length}건만 연결 · 과제 확정 보류`, '보류', id); });
      return [K.frame(a, `근거 ${id}번의 연결이 끊겼어요 — 확정 보류`, `“${calc(a).practice.length}건”이라고 쓰려면 원문 ${calc(a).practice.length}개가 붙어 있어야 합니다. ${calc(a).linked.length}개뿐이라 과제로 올리지 않습니다.`, [['o-' + id, 'task', '연결 끊김', 'stop']])]; }
    return [];
  },
  facts(s) {
    const v = calc(s), on = s.stage >= 2;
    return { forms: s.started ? 30 : 0, avg: on ? v.avg : 0, five: v.five, four: v.four, scored: v.scored, blank: s.blank ? 1 : 0, practice: on ? v.practice.length : 0, equip: on ? inTheme(s, '장비').length : 0, linked: s.stage >= 3 && !v.unclassified.length ? v.linked.length : 0,
      unclassified: on ? v.unclassified.length : 0, tasks: s.task === 'adopted' ? 1 : 0, aiCalls: s.aiCalls, reup: s.reup, status: status(s) };
  },
  observe(s) {
    const f = def.facts(s);
    if (!s.started) return '설문 종료 전입니다.';
    if (s.stage < 2) return '응답 30건을 점수표와 의견판으로 나눴습니다.';
    return `평균 ${f.avg}점(${f.scored}건). 실습 시간 의견 ${f.practice}건, 연결된 근거 ${f.linked}개${f.unclassified ? `, 미분류 ${f.unclassified}건` : ''}${f.blank ? ', 30번 점수 확인 필요' : ''}. 개선 과제는 ${f.status}.`;
  },
  render(s) {
    const v = calc(s), ready = s.stage >= 3 && !v.unclassified.length, op = (id, tone, sub) => K.tag({ fid: 'o-' + id, text: id, sub: sub || '의견', tone });
    const scores = !s.started ? K.tray('설문 응답', K.doc({ small: true, title: '설문지 묶음', tag: '30장', lines: [['점수', '5점 만점'], ['의견', '한 줄 후기']] }), { count: 30, unit: '장' })
      : K.table({ cap: '점수표 (프로그램이 계산)', cols: ['점수', '응답', '소계'], rows: [{ cells: ['5점', v.five + '건', v.five * 5 + '점'] }, { cells: ['4점', v.four + '건', v.four * 4 + '점'] }, ...(s.blank ? [{ tone: 'stop', cells: ['빈칸', '1건 (30번)', K.h(K.chip('확인 필요', 'stop'))] }] : [])], foot: ['평균', v.scored + '건', s.stage >= 2 ? v.avg + '점' : '계산 전'] });
    const colA = K.rowsOf(scores, s.stage >= 2 ? K.big('평균 만족도', v.avg + '점', s.blank ? 'stop' : 'ok') : '', s.reup ? K.note(`같은 묶음 ${s.reup}번 더 올라옴 — 응답 번호가 같아 다시 세지 않음`, 'info') : '', s.rerun ? K.note('같은 설문 묶음 도착 — 응답 번호 확인 중', 'wait') : '',
      s.failNext ? K.note('시험 중: 의견 분류가 15번 뒤에서 끊깁니다.', 'stop') : '');
    const practice = v.practice, others = (t) => inTheme(s, t);
    const bundle = !ready ? K.tray('“실습 시간” 묶음', practice.map((id) => op(id, 'ai')).join(''), { id: 'bundle', count: practice.length, tone: 'ai', row: true, empty: '아직 없음' })
      : K.table({ id: 'bundle', cap: `“실습 시간” 묶음 — 원문 ${span(practice)}`, cols: ['번호', '원문 일부', '근거'], rows: practice.map((id) => ({ fid: 'o-' + id, tone: s.cut.includes(id) ? 'stop' : '', cells: [id, K.h(K.mark(textOf(id), [{ text: '실습', fid: 'm-' + id }])), K.h(K.chip(s.cut.includes(id) ? '끊김' : '연결', s.cut.includes(id) ? 'stop' : 'ok'))] })), foot: ['계', practice.length + '건', `근거 ${v.linked.length}개`] });
    const colB = !s.started ? K.tray('의견판', '', { empty: '설문 종료 전' }) : s.stage < 2 ? K.tray('의견판 (원문 30건)', IDS.map((id) => op(id)).join(''), { count: 30, row: true })
      : K.rowsOf(K.aiBox('비슷한 후기 묶기 — 제안일 뿐, 건수는 원문 번호로 다시 셉니다', bundle + K.tray('“장비” 묶음', others('장비').map((id) => op(id, s.over[id] ? 'human' : 'ai', s.over[id] ? '사람이 옮김' : '')).join(''), { count: others('장비').length, tone: 'ai', row: true, empty: '없음' })
        + K.tray('그 밖의 후기', others('그 밖').map((id) => op(id, 'dim')).join(''), { count: others('그 밖').length, tone: 'dim', row: true, empty: '없음' })),
        v.unclassified.length ? K.tray('미분류 원문 (분류 실패)', v.unclassified.map((id) => op(id, 'bad', '미분류')).join(''), { count: v.unclassified.length, tone: 'bad', row: true }) : '');
    const TASK = { review: ['후보', 'wait'], adopted: ['선택됨', 'ok'], rejected: ['반려', 'bad'] }[s.task], held = s.cut.length > 0;
    const colC = K.rowsOf(K.gate({ who: '검토자', state: !ready ? 'off' : s.task === 'adopted' ? 'ok' : s.task === 'rejected' ? 'no' : 'wait', label: !s.started || s.stage < 3 ? '' : !ready ? '분류가 끝나야 검토 가능' : held ? '근거 수가 건수와 달라 확정 보류' : s.task === 'adopted' ? '개선 과제 선택 · 실제 반영 0건(가상)' : s.task === 'rejected' ? '반려 — 개선 과제 0건' : s.blank ? '30번 점수 확인 뒤 선택 가능' : '원문과 건수 확인 뒤 과제 선택' }),
      K.table({ id: 'task', cap: '개선 과제표', cols: ['과제', '건수', '근거 번호'], empty: ready ? '올릴 과제 없음' : '아직 없음', rows: ready && TASK ? [{ tone: held ? 'stop' : TASK[1] === 'ok' ? '' : TASK[1], cells: [K.h('실습 시간 늘리기 ' + K.chip(held ? '확정 보류' : TASK[0], held ? 'stop' : TASK[1])), practice.length + '건', held ? `${span(v.linked)} (${v.linked.length}개)` : span(v.linked)] }] : [] }),
      ready ? K.note(`건수 ${practice.length}건 ${v.linked.length === practice.length ? '=' : '≠'} 연결된 원문 ${v.linked.length}개`, v.linked.length === practice.length ? 'ok' : 'stop') : '');
    return K.cols(colA, colB, colC);
  },
  manual(c) {
    return { before: [{ n: 30, what: '후기를 한 건씩 읽기' }, { n: 1, what: '점수를 옮겨 평균 계산' }, { n: 7, what: '비슷한 의견의 번호를 손으로 모아 적기' }], after: [...(c.move07 ? [{ n: 1, what: '07번을 장비 묶음으로 옮기기' }] : []), { n: 1, what: '묶음의 원문과 건수를 확인하고 개선 과제 선택' }],
      note: '교육용 가정: 평균과 건수는 프로그램이 세고, 묶음은 AI가 제안하며, 사람은 원문을 보고 무엇을 바꿀지 한 번 고릅니다. 묶음을 고치면 그 횟수를 더합니다.' };
  },
};
