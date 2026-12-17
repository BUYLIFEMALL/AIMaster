// W-068 배송 지연 고객 안내 준비 (AI 초안) — 어제 도착 예정 A~D 중 A 는 완료 → 이동 중 B·C·D 3건만 안내 초안(새 도착일 미정, 실제 발송 0)
// 설계
// (가) 작업물: 모의 달력(가상 시계) · 배송 카드 cd-A~cd-D(송장·최신 상태 칩) · 점검대 · 완료함 · 반송함 · 조회 대기 칸 · 보류(송장 빈칸)
//      · 작성대 · AI 가상 분석 상자(조회 기록 원문 → 편지 초안 lt-B…) · 담당자 검토 관문
// (나) ① 달력이 예정일 다음 날로 넘어가며 cd-A~D 가 “어제 도착 예정” 칸에서 점검대로 이동
//      ② 송장별 최신 상태를 읽어 cd-A 는 완료함으로, 이동 중 cd-B~D 는 작성대로 분리
//      ③ AI 상자에 조회 시각과 확인된 상태만 담은 편지 lt-B·lt-C·lt-D 가 펼쳐짐(도착일 문구 없음 칩) → 검토 대기
// (다) 직접 바꿔 보기: bState=return → B 는 반송함, 초안 C·D 2건 / 고유 예외 edge(C 조회 끊기) → 초안 2·조회 대기 1·완료 1
//      실패와 재개: retry 는 C 만 재조회 — cState(재조회 때 C 상태)가 이동 중이면 초안 추가, 도착이면 제외
// (라) 기본 start·approve → 초안 3·완료 제외 1·발송 0 / again → 초안 3 / missing(D 송장 번호 빈칸) → 초안 2·보류 1 / reject → 발송 0·초안 3
//      cState=done 에서 edge·start → 초안 2·대기 1 → retry → 초안 2·완료 제외 2·대기 0
import * as K from '../kit.js';

const IDS = ['A', 'B', 'C', 'D'], QT = '09:00';
const stateOf = (s, c, id) => {
  if (id === 'A') return 'done';
  if (id === 'B') return c.bState;
  if (id === 'C') return s.cWait ? 'wait' : s.cFinal || 'moving';
  return s.noD ? 'held' : 'moving';
};
const WORD = { done: '도착 완료', moving: '이동 중', return: '반송', wait: '조회 대기', held: '송장 번호 빈칸' };
const sortOf = (s, c) => { const r = { done: [], moving: [], return: [], wait: [], held: [] }; for (const id of IDS) r[stateOf(s, c, id)].push(id); return r; };
const letter = (id, v) => `${id} 고객님, ${QT} 조회 기준 배송이 아직 이동 중입니다. 늦어져 죄송합니다. 새 도착일은 확인되는 대로 다시 알려 드리겠습니다.${v > 1 ? ' (고친 판)' : ''}`;

export const def = {
  id: 'W-068',
  ask: '도착 예정일이 지났다면, 네 명 모두에게 “늦어진다”고 알리면 될까요?',
  hint: '“예정일 다음 날 점검”을 누르면 달력이 넘어가고 배송 카드 네 장을 봅니다.',
  cond0: { bState: 'moving', cState: 'moving' },
  conds: [
    { key: 'bState', type: 'select', label: 'B의 최신 배송 상태', options: [['moving', '이동 중'], ['return', '반송']] },
    { key: 'cState', type: 'select', label: 'C를 다시 조회했을 때 상태', options: [['moving', '이동 중'], ['done', '도착 완료']] },
  ],
  metrics: [['drafts', '안내 초안', '건'], ['doneEx', '완료 제외', '건'], ['returned', '반송 분리', '건'], ['waiting', '조회 대기', '건'], ['sent', '실제 발송', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '예정일 다음 날 점검' },
    { key: 'approve', role: 'human', label: '조회 상태·날짜 표현 검토 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '초안 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '표현을 고쳐 새 판으로 올리기' },
    { key: 'fill', role: 'fix', label: 'D 송장 번호 확인해 넣기' },
    { key: 'retry', role: 'fix', label: 'C만 다시 조회' },
    { key: 'again', role: 'test', label: '같은 지연 점검 다시 실행' },
    { key: 'missing', role: 'test', label: 'D 송장 번호 빼기' },
    { key: 'edge', role: 'test', label: 'C 배송 조회가 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, cut: false, cWait: false, cFinal: '', noD: false, decide: 'none', ver: 1, again: 0, log: [], clock: 539 }; },
  can(s, key, c) {
    const done = s.stage === 3, has = sortOf(s, c).moving.length > 0;
    return ({ start: s.stage === 0, approve: done && has && s.decide === 'wait', reject: done && has && s.decide === 'wait', revise: s.decide === 'no', fill: s.noD,
      retry: s.cWait && done, again: done, missing: done && !s.noD && s.decide !== 'ok', edge: s.stage === 0 && !s.cut })[key];
  },
  apply(s, key, c) {
    const draft = (n, why) => { const r = sortOf(n, c); n.decide = r.moving.length ? 'wait' : 'none';
      if (r.moving.length) K.log(n, 'AI', `조회 기록(${r.moving.join('·')} 이동 중) → 안내 초안 ${r.moving.length}통 제안 · 도착일 문구 없음`, '제안', why); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; K.log(n, '프로그램', '예정일 다음 날 09:00 — 어제 도착 예정 4건 점검대로', '시작', 'A~D'); });
      const b = K.step(a, (n) => { n.stage = 2; n.cWait = n.cut; for (const id of IDS) K.log(n, '프로그램', `${id} 송장 최신 상태 → ${WORD[stateOf(n, c, id)]}`, stateOf(n, c, id) === 'moving' ? '작성대' : '분리', id); });
      const z = K.step(b, (n) => { n.stage = 3; draft(n, '초안'); });
      const r = sortOf(z, c);
      return [
        K.frame(a, '① 달력이 하루 넘어가 배송 카드 4장이 점검대로', '예정일이 지난 건만 모읍니다. 아직 아무에게도 알리지 않았습니다.', [['clock', 'desk', '예정일 지남', 'info']]),
        K.frame(b, `② A는 완료함, 이동 중 ${r.moving.length}건은 작성대로`, [r.return.length ? `반송 ${r.return.join('·')}는 일반 지연 안내에서 뺍니다.` : '', r.wait.length ? `${r.wait.join('·')}는 조회가 끊겨 대기합니다.` : '', r.held.length ? `${r.held.join('·')}는 송장 번호가 없어 조회 못 했습니다.` : ''].filter(Boolean).join(' ') || '이미 도착한 고객에게 지연 안내를 보내지 않습니다.', [['desk', 'donebox', '도착 완료', 'ok']]),
        K.frame(z, `③ AI가 편지 ${r.moving.length}장을 펼쳤어요 — 발송 0`, 'AI는 조회 시각과 확인된 상태만 씁니다. 정해지지 않은 도착일은 넣지 않습니다.', [['write', 'ai', '조회 기록 → 초안', 'ai'], ['ai', 'gate', '검토 대기', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decide = 'ok'; K.log(n, '사람', `${n.ver}판 초안 — 조회 시각·상태·날짜 표현 검토 확인`, '확인', '초안'); }), '검토를 마쳤어요 — 실제 발송 0건', '보내는 일은 담당자가 따로 합니다. 여기서 나간 안내는 없습니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '초안 반려 — 날짜 표현 다시', '반려', '초안'); }), '초안을 반려했어요', '초안은 남고 발송은 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.ver++; K.log(n, '사람', '사과 문장 고침 요청', '수정', '초안'); draft(n, `${n.ver}판`); }), `AI가 ${s.ver + 1}판 초안을 다시 냈어요`, '이전 판 검토는 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '같은 날 같은 점검 재실행 → 기존 초안에 묶음', '제외', 'A~D'); }), '같은 점검이 한 번 더 돌았어요', `초안 ${sortOf(s, c).moving.length}건 그대로입니다. 같은 고객에게 두 통 만들지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noD = true; K.log(n, '프로그램', 'D 송장 번호 빈칸 → 조회 못 함 · 보류', '보류', 'D'); draft(n, '초안'); }), 'D 송장 번호가 비었어요', '조회를 못 했으니 “이동 중”이라고 쓰지 않습니다. 보류로 따로 둡니다.', [['held', 'write', '조회 불가', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noD = false; K.log(n, '사람', 'D 송장 번호 확인해 입력 → 조회 이동 중', '보완', 'D'); draft(n, '초안'); }), 'D 번호를 넣어 다시 조회했어요', '확인된 상태로만 초안을 만듭니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.cut = true; }), '시험: C 배송 조회가 끊깁니다', '점검 때 C만 상태를 모르게 됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.cWait = false; n.cFinal = c.cState; K.log(n, '프로그램', `C만 다시 조회 → ${WORD[c.cState]}`, '조회', 'C'); if (c.cState === 'moving') draft(n, 'C 추가'); else { K.log(n, '프로그램', 'C 도착 확인 → 지연 안내에서 제외', '제외', 'C'); n.decide = sortOf(n, c).moving.length ? 'wait' : 'none'; } }), c.cState === 'moving' ? 'C를 다시 조회해 초안을 더했어요' : 'C는 그새 도착해서 뺐어요', 'A·B·D는 다시 조회하지 않았습니다.', [['waitbox', c.cState === 'moving' ? 'write' : 'donebox', '최신 상태로', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = sortOf(s, c), on = s.stage >= 2;
    return { drafts: s.stage === 3 ? r.moving.length : 0, doneEx: on ? r.done.length : 0, returned: on ? r.return.length : 0, waiting: on ? r.wait.length : 0, held: on ? r.held.length : 0, sent: 0,
      status: !s.stage ? '-' : s.stage < 3 ? '조회 중' : { wait: '검토 대기', ok: '검토 확인', no: '반려', none: '초안 없음' }[s.decide] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.stage) return '도착 예정일 당일입니다. 아직 점검 전.';
    return `안내 초안 ${f.drafts}건, 완료 제외 ${f.doneEx}건${f.waiting ? `, 조회 대기 ${f.waiting}건` : ''}. 실제 발송 0건.`;
  },
  render(s, c) {
    const st = s.stage, r = sortOf(s, c);
    const card = (id) => { const k = st >= 2 ? stateOf(s, c, id) : ''; return K.doc({ fid: 'cd-' + id, small: true, title: `배송 ${id}`, tag: k ? WORD[k] : '예정 어제', tone: { done: 'ok', moving: 'wait', return: 'bad', wait: 'stop', held: 'stop' }[k] || '', lines: [['송장', id === 'D' && s.noD ? '' : `가상-${id}1`, id === 'D' && s.noD ? 'miss' : ''], k === 'done' ? ['도착', '어제 완료'] : ['새 도착일', st >= 2 ? '미정' : '-']] }); };
    const cal = K.clock(st ? '예정일 다음 날 09:00' : '도착 예정일 당일', st ? '하루 지남' : '아직 안 지남');
    const due = K.tray('어제 도착 예정', !st ? IDS.map(card).join('') : '', { count: st ? 0 : 4, empty: '점검대로 옮김' });
    const desk = K.tray('점검대', st === 1 ? IDS.map(card).join('') : '', { id: 'desk', count: st === 1 ? 4 : 0, empty: st > 1 ? '상태별로 나눔' : '비어 있음' });
    const bin = (t, k, id, tone) => K.tray(t, st >= 2 ? r[k].map(card).join('') : '', { id, count: st >= 2 ? r[k].length : 0, tone: st >= 2 && r[k].length ? tone : '', empty: '없음' });
    const write = bin('작성대 · 이동 중', 'moving', 'write', 'wait');
    const side = bin('완료함', 'done', 'donebox', 'ok') + bin('반송함 · 따로 처리', 'return', 'retbox', 'bad') + bin('조회 대기', 'wait', 'waitbox', 'stop') + bin('보류 · 송장 번호 빈칸', 'held', 'held', 'stop');
    const ai = st === 3 && r.moving.length ? K.aiBox('지연 안내 초안', K.table({ cap: '원문 · 조회 기록', cols: ['송장', '상태', '조회'], rows: r.moving.map((id) => ({ cells: [id, '이동 중', QT] })) })
      + r.moving.map((id) => K.bubble({ fid: 'lt-' + id, who: 'ai', name: `초안 ${id} · ${s.ver}판`, html: K.mark(letter(id, s.ver), [{ text: QT + ' 조회 기준', fid: 'q-' + id, tone: 'ai' }]) })).join('')
      + K.note('도착일 문구 없음 — 정해진 날짜만 쓰도록 사람 확인', 'ai')) : K.tray('AI 초안', '', { empty: st === 3 ? '보낼 대상 없음' : '조회가 끝난 뒤 작성' });
    const g = K.gate({ who: '배송 담당자', state: st < 3 || !r.moving.length ? 'off' : { wait: 'wait', ok: 'ok', no: 'no', none: 'off' }[s.decide], label: s.decide === 'wait' ? '마지막 조회 상태와 날짜 표현 검토' : s.decide === 'ok' ? '검토 확인 — 발송은 따로, 0건' : undefined });
    return K.cols(K.rowsOf(cal, due, desk), K.rowsOf(write, side), K.rowsOf(ai, g, s.cut && !st ? K.note('시험 중: C 조회가 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 4, what: '송장마다 택배 화면 열어 상태 보기' }, { n: 1, what: '도착·반송 건 골라내기' }, { n: 3, what: '고객마다 안내 문장 쓰기' }], after: [{ n: 1, what: '조회 상태와 날짜 표현 검토' }], note: '교육용 가정: 4건 기준입니다. 상태 조회·분리는 프로그램이, 문장 초안은 AI가, 검토는 사람이 한 번 합니다.' }; },
};
