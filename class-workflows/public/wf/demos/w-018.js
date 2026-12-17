// W-018 현장 질문과 후속 답변 정리 — 질문 9건을 주제별로 묶고(AI 요약) → 답변 기록 01~06 연결 → 미답변 07~09가 후속 답변표로 → 강사 확인 뒤 담당·기한
import * as K from '../kit.js';

const Q = { '01': ['설치·환경', '프로그램은 어디서 받나요?'], '02': ['설치·환경', '회사 PC에도 설치되나요?'], '03': ['실습 과제', '과제는 언제까지 내나요?'], '04': ['실습 과제', '예제 파일 다시 받을 수 있나요?'], '05': ['수료·자료', '수료증은 언제 나오나요?'],
  '06': ['수료·자료', '강의 자료는 어디에 올라오나요?'], '07': ['설치·환경', '맥에서는 메뉴 위치가 달라요.'], '08': ['실습 과제', '윈도우에서는 단축키가 달라요.'], '09': ['수료·자료', '다음 과정은 언제 열리나요?'] };
const IDS = Object.keys(Q), TOPICS = ['설치·환경', '실습 과제', '수료·자료'], SUM = { '설치·환경': '설치 방법과 기기별 차이', '실습 과제': '과제 기한과 예제 파일', '수료·자료': '수료증·자료·다음 일정' }, FAILT = '수료·자료';
const topicOf = (id, c) => (c.merge && id === '08' ? Q['07'][0] : Q[id][0]);
// 순수 계산(프로그램): 질문 번호별로 답변 기록이 있는지 대조한다. 같은 묶음이어도 질문은 한 건씩 따로 센다.
function calc(s, c) {
  const answered = IDS.filter((id) => Number(id) <= 6 || (id === '07' && c.a07)), open = IDS.filter((id) => !answered.includes(id));
  return { answered, open, hold: s.noDue && open.includes('09') ? ['09'] : [], inTopic: (t) => IDS.filter((id) => topicOf(id, c) === t) };
}
function phase(s, c) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; const r = calc(s, c); return s.rejected ? 'rejected' : !r.open.length ? 'clean' : s.assigned ? 'done' : r.hold.length ? 'need' : 'review'; }

export const def = {
  id: 'W-018',
  ask: '“나중에 답 드릴게요” 했던 질문 3개, 누가 언제까지 답하기로 했나요?',
  hint: '“현장 질문 모으기”를 누르면 질문 9개가 주제별로 모입니다.',
  cond0: { a07: false, merge: false },
  conds: [
    { key: 'a07', type: 'toggle', label: '07번에 답변 기록 연결됨' },
    { key: 'merge', type: 'toggle', label: '07·08번을 비슷한 주제로 한 묶음에' },
  ],
  metrics: [['questions', '질문 원문', '건'], ['answered', '답변 기록', '건'], ['open', '미답변', '건'], ['assigned', '담당·기한 확정', '건'], ['status', '후속 답변표', '']],
  actions: [
    { key: 'start', role: 'event', label: '현장 질문 모으기 (9건)' },
    { key: 'approve', role: 'human', label: (s, c) => `${calc(s, c).open.join('·')}번 따로 답할지 확인하고 담당·기한 확정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '이미 답한 질문이 섞여 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '답변 기록을 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '09번의 빠진 기한 넣기' },
    { key: 'retry', role: 'fix', label: '요약 실패한 묶음만 다시 요약' },
    { key: 'again', role: 'test', label: '같은 질문 묶음 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '09번 답변 기한 칸 비우기' },
    { key: 'fail', role: 'test', label: '한 묶음의 요약을 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, sumFail: false, failNext: false, noDue: false, assigned: false, rejected: false, dup: 0, aiCalls: 0, log: [], clock: 17 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noDue, retry: s.stage >= 3 && s.sumFail,
      again: s.started, missing: p === 'review' && !s.noDue && calc(s, c).open.includes('09'), fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const r = calc(s, c), o = r.open.join('·');
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.sumFail = n.failNext; n.failNext = false; n.aiCalls = TOPICS.length; K.log(n, '프로그램', `질문 ${IDS.length}건 접수 · 원문 번호 01~09 부여`, '접수');
        K.log(n, 'AI', `비슷한 질문끼리 주제 ${TOPICS.length}개로 묶고 요약 제안 (원문은 그대로 보관)`, '제안'); if (n.sumFail) K.log(n, 'AI', `“${FAILT}” 묶음 요약 실패 → 원문 그대로 표시`, '실패', FAILT); });
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', `질문 번호별 답변 기록 대조 → 연결 ${r.answered.length}건 · 기록 없음 ${r.open.length}건${r.open.length ? `(${o})` : ''}`, '대조'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', r.open.length ? `미답변 ${r.open.length}건을 후속 답변표로 · 담당·기한 빈칸 → 강사 확인 대기` : '미답변 0건 · 후속 답변표 비어 있음', '대기'); });
      return [
        K.frame(a, `① 질문 ${IDS.length}개가 번호를 단 채 주제 ${TOPICS.length}개로 모였어요`, a.sumFail ? `AI 요약은 제안입니다. “${FAILT}” 묶음은 요약에 실패해 원문을 그대로 보여 줍니다.` : 'AI 요약은 제안입니다. 묶어도 질문 원문과 번호는 한 건씩 남습니다.'),
        K.frame(b, `② 답변 쪽지 ${r.answered.length}개가 짝을 찾고, ${r.open.length}개가 남았어요`, r.open.length ? `${o}번에는 답변 기록이 없습니다.${c.merge ? ' 07·08번은 한 묶음이지만 따로 셉니다.' : ''}` : '모든 질문에 답변 기록이 있습니다.'),
        K.frame(z, r.open.length ? `③ ${o}번이 후속 답변표로 — 담당·기한은 아직 빈칸` : '③ 후속으로 답할 질문이 없어요', r.open.length ? '따로 답해야 하는지, 누가 언제까지 할지는 강사가 정합니다.' : '후속 답변표는 비어 있습니다.', r.open.map((id) => ['q-' + id, 'gate', '', 'wait']).slice(0, 1)),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.assigned = true; K.log(n, '사람', `${o}번 별도 답변 필요 확인 → 담당 강사 A · 기한 다음 날 확정`, '확정'); }), `강사가 ${o}번의 담당과 기한을 붙였어요`, `담당 강사 A, 기한 다음 날. 답변 기록 ${r.answered.length}건은 그대로입니다. 실제 답변 발송은 0건입니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '이미 답한 질문이 섞였다고 판단 → 반려', '반려'); }), '반려 — 확정된 담당·기한 0건', '질문 원문과 미답변 목록은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', `답변 기록 다시 대조 → 미답변 ${r.open.length}건으로 확인 재요청`, '대기'); }), '다시 강사 확인 대기', '반려 전 확정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 질문 묶음 다시 접수 → 원문 번호가 같아 새 질문 0건', '제외'); }), '같은 질문 묶음이 또 들어왔어요', `질문은 ${IDS.length}건, 미답변은 ${r.open.length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDue = true; K.log(n, '프로그램', '09번 답변 기한 빈칸 → 보완 대기', '보류', '09'); }), '09번의 기한이 비어 있어요', '기한 없는 약속은 또 잊힙니다. “다음 날”로 짐작해 채우지 않고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noDue = false; K.log(n, '사람', '09번 답변 기한 “다음 날” 확인해 입력', '보완', '09'); }), '09번 기한을 받았어요', '이제 강사가 담당과 기한을 확정할 수 있습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), `시험: “${FAILT}” 묶음 요약이 실패합니다`, '질문을 모으면 그 묶음만 요약 없이 원문으로 나옵니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.sumFail = false; n.aiCalls++; K.log(n, 'AI', `“${FAILT}” 묶음만 다시 요약 → “${SUM[FAILT]}”`, '제안', FAILT); K.log(n, '프로그램', `다른 묶음 요약과 담당·기한 배정 ${n.assigned ? r.open.length : 0}건은 그대로`, '복구'); }), '실패한 묶음만 다시 요약했어요', `사람이 붙인 담당·기한 ${s.assigned ? r.open.length : 0}건은 바뀌지 않았습니다.`)];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 2;
    return { questions: s.started ? IDS.length : 0, originals: s.started ? IDS.length : 0, answered: on ? r.answered.length : 0, open: on ? r.open.length : 0, assigned: s.assigned ? r.open.length : 0, hold: s.stage >= 3 ? r.hold.length : 0, groups: TOPICS.length,
      summaries: s.started ? TOPICS.length - (s.sumFail ? 1 : 0) : 0, mergedOpen: on ? r.inTopic(Q['07'][0]).filter((id) => r.open.includes(id)).length : 0, aiCalls: s.aiCalls, sent: 0, phase: p,
      status: { ready: '-', prep: '정리 중', review: '강사 확인 대기', need: '보완 대기', done: '담당·기한 확정', clean: '미답변 없음', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '현장 질문을 모으기 전입니다.';
    return `질문 ${f.questions}건 중 답변 기록 ${f.answered}건, 미답변 ${f.open}건, 담당·기한 확정 ${f.assigned}건. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), moved = (id) => s.stage >= 3 && r.open.includes(id);
    const qt = (id) => K.tag({ fid: 'q-' + id, text: id, sub: s.stage >= 2 ? (r.open.includes(id) ? '답변 없음' : '답변 A-' + id) : '원문 보관', tone: s.stage >= 2 ? (r.open.includes(id) ? 'stop' : 'ok') : '', hint: Q[id][1] });
    const left = !s.started ? K.tray('현장 질문함', IDS.map(qt).join(''), { count: IDS.length, row: true })
      : K.aiBox('질문 주제별 묶기·요약', TOPICS.map((t) => { const ids = r.inTopic(t), bad = s.sumFail && t === FAILT;
        return K.tray(t, ids.map((id) => (moved(id) ? K.tag({ text: id, sub: '후속표로 이동', tone: 'stop', hint: Q[id][1] }) : qt(id))).join('') + (bad ? K.note(`요약 실패 — 원문: ${ids.map((id) => `${id} “${Q[id][1]}”`).join(' ')}`, 'bad') : K.note(`요약 제안: ${SUM[t]}`, 'ai')), { count: ids.length, row: true, tone: bad ? 'bad' : '' }); }).join(''));
    const tbl = K.table({ cap: '후속 답변표', cols: ['질문 원문', '담당', '기한'], empty: s.stage >= 3 ? '후속으로 답할 질문 없음' : '아직 없음', rows: s.stage >= 3 ? r.open.map((id) => { const nd = r.hold.includes(id);
      return { fid: 'q-' + id, tone: nd ? 'stop' : s.assigned ? '' : 'wait', cells: [`${id} ${Q[id][1]}`, s.assigned ? '강사 A' : '확정 전', K.h(nd ? K.chip('빈칸', 'stop') : s.assigned ? K.chip('다음 날', 'ok') : K.chip('확정 전', 'wait'))] }; }) : [] });
    const g = K.gate({ who: '강사', state: { ready: 'off', prep: 'off', review: 'wait', need: 'off', done: 'ok', clean: 'off', rejected: 'no' }[p], label: { review: '따로 답해야 하는지 보고 담당·기한 확정', need: '빈 기한을 채운 뒤 확정', done: `담당·기한 ${r.open.length}건 확정 · 실제 답변 발송 0건`, clean: '미답변 0건 — 확정할 것 없음', rejected: '반려 — 확정된 담당·기한 0건' }[p] });
    return K.cols(left, K.rowsOf(s.stage >= 2 ? K.cols(K.big('답변 기록', r.answered.length + '건', 'ok'), K.big('미답변', r.open.length + '건', r.open.length ? 'stop' : 'ok')) : '', tbl, g,
      c.merge && s.stage >= 2 ? K.note('07·08번은 한 묶음이어도 원문 2개, 답변도 각각 필요', 'stop') : '', s.dup ? K.note(`같은 묶음 ${s.dup}번 더 접수 → 질문 ${IDS.length}건 유지`) : '', s.failNext ? K.note('시험 중: 한 묶음 요약 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 9, what: '메모지와 채팅에서 질문을 하나씩 다시 찾아 읽기' }, { n: 9, what: '질문마다 답했는지 기억 더듬기' }, { n: 3, what: '남은 질문마다 담당·기한 적기' }], after: [{ n: 1, what: '미답변 목록 확인하고 담당·기한 확정' }], note: '교육용 가정: 묶기·요약은 AI가 제안하고 답변 기록 대조는 프로그램이 합니다. 사람은 남은 질문의 담당과 기한을 한 번에 확정합니다.' }; },
};
