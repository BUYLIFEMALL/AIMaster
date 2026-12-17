// W-081 영상 기획 질문 묶음 만들기 — 익명 질문 40장(Q01~Q40) → AI가 복사 오류 8장을 묶음 → 기획 카드 ‘복사가 안 될 때’ 근거 8건 · 원문 40건 유지
// (가) 작업물과 통: 질문 카드 Q01~Q40(fid q01~q40) · 댓글 벽(원문) → 다른 주제 통 3개(붙여넣기 형식·설치·로그인·기타) / AI 묶음 통(grp) → 기획 카드 통(plan) · 기획자 관문
// (나) 장면 ① 카드 40장이 번호를 단 채 댓글 벽에 펼쳐짐(칩 없음) ② AI가 Q01~Q08 8장을 “복사 오류 묶음” 통으로 옮김, 나머지 32장은 주제 통 3개로(칩 AI 제안)
//      ③ 8장이 기획 카드 ‘복사가 안 될 때’ 통으로 옮겨지고 근거 8건 집계, 관문은 “기획자 확인 대기”
// (다) 조건 q08 = “Q08을 붙여넣기 형식 문제로 옮기기” → 복사 오류 7건 · 그 외 33건 · 근거 7건(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 원문 40 · 복사 오류 8 · 그 외 32 · 후보 1 · 근거 8 · 채택 1 / 중복 again → 40·8 그대로 / 누락 Q05 본문 빈칸 → 근거 7 · 보완 대기
//      반려 → 채택 0, 카드 보존 / 실패 fail(Q24에서 멈춤 — 원고에 없는 지점, 가상 값)·start → 분류 24 · 미분류 16 · 후보 0 → retry 16건만 → 후보 1 · 근거 8 / 개별 예외 edge(Q01 다시) → 고유 40 · 복사 오류 8
import * as K from '../kit.js';

const IDS = Array.from({ length: 40 }, (_, i) => 'Q' + String(i + 1).padStart(2, '0')), STOP = 24;
const TOP = { copy: '복사 오류', paste: '붙여넣기 형식', login: '설치·로그인', etc: '기타 질문' }, OTHER = ['paste', 'login', 'etc'];
const topicOf = (id, c) => { const n = Number(id.slice(1)); return n <= 8 ? (n === 8 && c.q08 ? 'paste' : 'copy') : n <= 14 ? 'paste' : n <= 26 ? 'login' : 'etc'; };
// 순수 계산(프로그램): 분류가 끝난 번호만으로 주제별 원문 번호와 근거 수를 센다. 빈 댓글은 어느 주제에도 넣지 않는다.
function calc(s, c) {
  const done = s.cut ? IDS.slice(0, STOP) : IDS, pend = IDS.filter((id) => !done.includes(id)), blank = s.blank ? ['Q05'] : [];
  const by = (t) => done.filter((id) => topicOf(id, c) === t && !blank.includes(id));
  return { done, pend, blank, by, copy: by('copy') };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.cut ? 'stopped' : s.blank ? 'need' : s.rejected ? 'rejected' : s.adopted ? 'done' : 'review';
const STATUS = { ready: '-', prep: '분류 중', stopped: '집계 보류', need: '보완 대기', review: '기획자 확인 대기', rejected: '채택 취소', done: '후보 채택' };

export const def = {
  id: 'W-081',
  ask: '댓글 40개 중 같은 고민이 몇 번 나왔는지, 원문 번호로 말할 수 있나요?',
  hint: '“댓글 자료 등록하기”를 누르면 질문 40장이 번호를 단 채 펼쳐집니다.',
  cond0: { q08: false },
  conds: [{ key: 'q08', type: 'toggle', label: 'Q08을 붙여넣기 형식 문제로 옮기기' }],
  metrics: [['originals', '전체 원문', '건'], ['copyErr', '복사 오류', '건'], ['other', '그 외 주제', '건'], ['evidence', '후보 근거', '건'], ['status', '기획 후보', '']],
  actions: [
    { key: 'start', role: 'event', label: '댓글 자료 등록하기 (질문 40건)' },
    { key: 'approve', role: 'human', label: (s, c) => `묶음 댓글 ${calc(s, c).copy.length}장 읽고 후보로 채택`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '원인이 섞였다고 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '묶음을 다시 맞춰 검토 올리기' },
    { key: 'fill', role: 'fix', label: 'Q05 원문 다시 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '미분류 번호만 다시 묶기' },
    { key: 'again', role: 'test', label: '같은 댓글 자료 다시 등록하기' },
    { key: 'missing', role: 'test', label: 'Q05 본문이 빈 자료로 바꾸기' },
    { key: 'fail', role: 'test', label: '분류가 Q24에서 멈추게 하기' },
    { key: 'edge', role: 'test', label: 'Q01 댓글 한 장 다시 넣기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, cut: false, failNext: false, blank: false, adopted: false, rejected: false, dupBatch: 0, dupOne: 0, aiCalls: 0, reclassified: 0, log: [], clock: 600 }; },
  can(s, key) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'stopped',
      again: s.started, missing: p === 'review', fail: p === 'ready' && !s.failNext, edge: s.stage >= 3 })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.cut = n.failNext; n.failNext = false; K.log(n, '프로그램', `익명 질문 ${IDS.length}건 등록 · 원문 번호 Q01~Q40 유지`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; n.aiCalls = 1; const r = calc(n, c);
        K.log(n, 'AI', n.cut ? `주제 분류가 Q${STOP}에서 멈춤 → 끝난 ${r.done.length}건 분류 보존` : `표현이 다른 복사 오류 질문 ${r.copy.length}건을 한 묶음으로 제안`, n.cut ? '중단' : '제안'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c);
        K.log(n, '프로그램', n.cut ? `미분류 ${r.pend.length}건 남음 → 근거 집계 보류` : `기획 후보 “복사가 안 될 때” 근거 ${r.copy.length}건 집계 · 원문 ${IDS.length}건 유지`, n.cut ? '보류' : '대기'); });
      const r = calc(z, c);
      return [
        K.frame(a, `① 댓글 ${IDS.length}장이 번호를 단 채 벽에 펼쳐졌어요`, '원문과 번호는 끝까지 그대로 둡니다. 묶기는 번호표를 옮길 뿐입니다.'),
        K.frame(b, b.cut ? `② 분류가 Q${STOP}에서 멈췄어요` : `② AI가 복사 오류 질문 ${r.copy.length}장을 한 묶음으로 옮겼어요`, b.cut ? `끝난 ${r.done.length}건의 분류는 버리지 않고 남깁니다.` : '“복사 버튼이 안 눌려요”, “글이 안 옮겨져요”처럼 말이 달라도 같은 고민으로 묶었습니다. AI의 제안일 뿐입니다.'),
        K.frame(z, z.cut ? `③ 미분류 ${r.pend.length}장 — 기획 카드는 아직 안 만들어요` : `③ 기획 카드 ‘복사가 안 될 때’ 아래 원문 번호 ${r.copy.length}개`, z.cut ? '덜 묶인 채로 근거 수를 세면 숫자가 틀립니다.' : '프로그램이 번호를 하나씩 세어 근거 수를 냅니다. 같은 원인인지는 기획자가 읽고 정합니다.', z.cut ? [] : [['grp', 'plan', `근거 ${r.copy.length}건`, 'ok']]),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopted = true; K.log(n, '사람', `기획자가 ${r.copy.map((id) => id).join('·')} 읽음 → 같은 원인 확인, 후보 채택`, '채택'); }), '기획자가 후보로 채택했어요', `근거 ${r.copy.length}건과 원문 번호가 카드에 남습니다. 실제 영상 제작은 0건입니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.adopted = false; K.log(n, '사람', '원인이 섞였다고 판단 → 채택 취소', '반려'); }), '채택 취소 — 카드와 묶음은 그대로', '원문 40건과 묶음은 지우지 않습니다. 다시 맞춘 뒤 검토합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', `묶음 다시 맞춤 → 근거 ${r.copy.length}건으로 확인 재요청`, '대기'); }), '다시 기획자 확인 대기', '취소 전의 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dupBatch++; K.log(n, '프로그램', '같은 댓글 자료 다시 등록 → 원문 번호가 같아 새 질문 0건', '제외'); }), '같은 자료가 또 들어왔어요', `원문 ${IDS.length}건, 복사 오류 ${r.copy.length}건 그대로입니다.`)];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.dupOne++; K.log(n, '프로그램', 'Q01 다시 도착 → 이미 있는 번호, 고유 질문 40건 유지', '제외', 'Q01'); }), 'Q01이 한 번 더 들어왔어요', `같은 번호라 근거로 두 번 세지 않습니다. 복사 오류 ${r.copy.length}건 유지.`, [['q01', 'plan', '이미 있음', 'info']].filter(() => !s.cut))];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.blank = true; n.adopted = false; K.log(n, '프로그램', 'Q05 본문 빈칸 → 분류에서 빼고 보완 대기', '보류', 'Q05'); }), 'Q05 본문이 비어 있어요 — 보완 대기', `빈 댓글을 복사 오류로 짐작해 넣지 않습니다. 근거는 ${calc({ ...s, blank: true }, c).copy.length}건으로 셉니다.`)];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.blank = false; K.log(n, '사람', 'Q05 원문 확인 → 복사 오류 질문으로 되돌림', '보완', 'Q05'); }), 'Q05 원문을 받아 다시 셌어요', `근거 ${calc({ ...s, blank: false }, c).copy.length}건. 기획자 확인을 기다립니다.`)];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), `시험: 분류가 Q${STOP}에서 멈춥니다`, '자료를 등록하면 앞 24건만 분류되고 멈춥니다.')];
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.cut = false; n.reclassified = r.pend.length; n.aiCalls++; K.log(n, 'AI', `미분류 ${r.pend[0]}~${r.pend[r.pend.length - 1]} ${r.pend.length}건만 다시 분류`, '제안'); });
      const b = K.step(a, (n) => { const q = calc(n, c); K.log(n, '프로그램', `끝난 ${r.done.length}건 분류 보존 · 근거 ${q.copy.length}건 집계`, '복구'); });
      return [K.frame(a, `미분류 ${r.pend.length}장만 다시 묶었어요`, `앞서 끝난 ${r.done.length}장은 다시 분류하지 않았습니다.`), K.frame(b, `기획 카드 근거 ${calc(b, c).copy.length}건 집계`, '이제 기획자가 읽고 채택할 수 있습니다.', [['grp', 'plan', '집계', 'ok']])];
    }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s), on = s.stage >= 2, cand = s.stage >= 3 && !s.cut ? 1 : 0;
    return { originals: s.started ? IDS.length : 0, unique: s.started ? IDS.length : 0, classified: on ? r.done.length : 0, unclassified: on ? r.pend.length : 0,
      copyErr: on ? r.copy.length : 0, other: on ? r.done.length - r.copy.length - r.blank.length : 0, hold: on ? r.blank.length : 0, candidates: cand, evidence: cand ? r.copy.length : 0,
      adopted: s.adopted ? 1 : 0, dupSeen: s.dupOne, dupBatch: s.dupBatch, reclassified: s.reclassified, aiCalls: s.aiCalls, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '댓글 자료를 등록하기 전입니다.';
    if (f.phase === 'stopped') return `분류 ${f.classified}건에서 멈춤. 미분류 ${f.unclassified}건이 남아 근거 집계를 보류했습니다.`;
    return `원문 ${f.originals}건 중 복사 오류 ${f.copyErr}건, 그 외 ${f.other}건. 기획 후보 ${f.candidates}개 · 근거 ${f.evidence}건. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s), inGrp = s.stage === 2 || (s.stage >= 3 && s.cut), inPlan = s.stage >= 3 && !s.cut, isCopy = (id) => s.stage >= 2 && r.copy.includes(id);
    const qt = (id) => K.tag({ fid: 'q' + id.slice(1), text: id, tone: s.stage < 2 ? '' : r.blank.includes(id) ? 'stop' : r.pend.includes(id) ? 'wait' : isCopy(id) ? (s.adopted ? 'ok' : 'ai') : 'dim' });
    const wall = s.stage < 2 ? K.tray('댓글 벽 · 원문', s.started ? IDS.map(qt).join('') : '', { count: s.started ? IDS.length : 0, row: true, empty: '아직 등록 전' })
      : K.rowsOf(...OTHER.map((t) => K.tray(TOP[t], r.by(t).map(qt).join(''), { count: r.by(t).length, row: true })), r.pend.length || r.blank.length ? K.tray(r.pend.length ? '미분류 · 다시 묶을 번호' : '보완 대기', r.pend.concat(r.blank).map(qt).join(''), { count: r.pend.length + r.blank.length, row: true, tone: 'stop' }) : '');
    const grp = s.stage >= 2 ? K.aiBox('댓글 주제 분류', K.tray('복사 오류 묶음', inGrp ? r.copy.map(qt).join('') : '', { id: 'grp', count: r.copy.length, row: true, empty: '기획 카드로 옮김' }) + K.note(`제안: ${OTHER.map((t) => `${TOP[t]} ${r.by(t).length}`).join(' · ')}`, 'ai')) : '';
    const plan = inPlan ? K.tray('기획 카드 · 복사가 안 될 때', r.copy.map(qt).join(''), { id: 'plan', count: r.copy.length, unit: '건 근거', row: true, tone: s.adopted ? 'ok' : '' }) : s.stage >= 3 ? K.tray('기획 카드', '', { tone: 'stop', empty: '분류 중단 — 근거 집계 보류' }) : '';
    const g = K.gate({ who: '기획자', state: { review: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '같은 원인인지 개별 댓글을 읽고 주제 조정', done: '후보 채택 · 실제 영상 제작 0건', rejected: '채택 취소 — 카드와 원문은 보존', need: '빈 댓글을 보완한 뒤 확인', stopped: '분류가 끝난 뒤 확인' }[p] });
    return K.cols(wall, K.rowsOf(grp, plan, s.stage >= 3 ? g : '', c.q08 && s.stage >= 2 ? K.note('Q08은 붙여넣기 형식 문제로 옮김 → 복사 오류 7건', 'info') : '',
      s.dupBatch ? K.note(`같은 자료 ${s.dupBatch}번 더 등록 → 원문 ${IDS.length}건 유지`) : '', s.dupOne ? K.note(`Q01 ${s.dupOne}번 더 도착 → 고유 질문 ${IDS.length}건`) : '', s.failNext ? K.note('시험 중: 분류가 Q24에서 멈춤', 'stop') : ''));
  },
  manual() { return { before: [{ n: 40, what: '댓글을 하나씩 읽고 주제 메모하기' }, { n: 1, what: '비슷한 질문을 손으로 세어 기획안에 적기' }], after: [{ n: 8, what: '묶음 댓글 8장을 읽고 같은 원인인지 확인' }, { n: 1, what: '기획 후보 채택' }], note: '교육용 가정: 주제 묶기는 AI가 제안하고 번호·건수 집계는 프로그램이 합니다. 사람은 묶음 안의 댓글만 읽고 후보를 정합니다.' }; },
};
