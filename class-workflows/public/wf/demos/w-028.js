// W-028 업무 인수인계 자료 정리 — 과제 7건 → 완료 1 · 진행 6 → 진행 과제에 문서 연결 + AI 최근 경과 요약 → 다음 조치 빈 05·06번이 확인 목록 맨 위로
import * as K from '../kit.js';

const T = { '01': ['교재 인쇄 발주', '견적 2곳 받음', '견본 확인 후 발주'], '02': ['강의실 예약', '가예약 상태', '확정 전화하기'], '03': ['강사 섭외', '후보 2명 연락함', '일정 회신 받기'], '04': ['수강생 안내', '안내문 초안 있음', '안내문 검토 요청'],
  '05': ['설문 정리', '응답 수집 끝남', '응답 30건 표로 정리'], '06': ['결과 보고', '양식만 받아 둠', null], '07': ['장비 점검', '점검 끝남', '없음(완료)'] };
const IDS = Object.keys(T), DONE = '07', FAILID = '04';
// 순수 계산(프로그램): 완료 과제는 따로 두고, 진행 과제만 다음 조치가 적혔는지 본다. 완료 과제의 빈칸은 확인 목록에 넣지 않는다.
function tasks(s, c) {
  return IDS.map((id) => { const done = id === DONE, next = done ? (c.doneBlank ? null : T[id][2]) : id === '05' ? (c.next05 ? T[id][2] : null) : id === '03' && s.no03 ? null : T[id][2];
    return { id, name: T[id][0], done, next, ask: !done && !next, sum: done ? null : s.sums[id] || null }; });
}
const active = (s, c) => tasks(s, c).filter((t) => !t.done);
const asks = (s, c) => active(s, c).filter((t) => t.ask);
function phase(s) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; return s.adopt; }

export const def = {
  id: 'W-028',
  ask: '후임자가 받은 인수인계서에 “다음에 할 일”이 빈 과제가 섞여 있다면요?',
  hint: '“인계 시작하기”를 누르면 과제 카드 7장이 완료와 진행으로 나뉩니다.',
  cond0: { next05: false, doneBlank: false },
  conds: [
    { key: 'next05', type: 'toggle', label: '05번에 다음 조치가 적혀 있음' },
    { key: 'doneBlank', type: 'toggle', label: '완료 과제(07번)의 다음 조치 칸이 비어 있음' },
  ],
  metrics: [['active', '진행 과제', '건'], ['done', '완료(별도)', '건'], ['withNext', '다음 조치 기재', '건'], ['ask', '확인 필요', '건'], ['sums', 'AI 경과 요약', '개'], ['status', '인수인계서', '']],
  actions: [
    { key: 'start', role: 'event', label: '인계 시작하기 (과제 7건)' },
    { key: 'approve', role: 'human', label: '인계자: 요약이 최신 상황과 맞는지 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '요약이 최신 상황과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '최근 문서로 다시 요약해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '03번 다음 조치 적어 넣기' },
    { key: 'retry', role: 'fix', label: `문서 연결 복구 뒤 ${FAILID}번만 갱신` },
    { key: 'again', role: 'test', label: '같은 과제 목록 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '03번 다음 조치 칸 비우기' },
    { key: 'fail', role: 'test', label: `${FAILID}번 문서 연결을 실패시키기` },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, sums: {}, calls: {}, linkFail: null, failNext: false, adopt: 'review', no03: false, dup: 0, log: [], clock: 16 * 60 }; },
  can(s, key) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.no03, retry: s.stage >= 3 && !!s.linkFail, again: s.stage >= 3, missing: p === 'review' && !s.no03, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const sumUp = (n, only) => { for (const t of active(n, c)) { if (only && t.id !== only) continue; if (n.linkFail === t.id) { delete n.sums[t.id]; continue; } n.sums[t.id] = T[t.id][1]; n.calls[t.id] = (n.calls[t.id] || 0) + 1; } };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `과제 ${IDS.length}건 상태 확인 → 완료 1건(${DONE}) 별도 · 진행 ${active(n, c).length}건 선별`, '선별'); });
      const b = K.step(a, (n) => { n.stage = 2; n.linkFail = n.failNext ? FAILID : null; n.failNext = false; K.log(n, '프로그램', `진행 과제에 관련 문서 연결 ${active(n, c).length - (n.linkFail ? 1 : 0)}건${n.linkFail ? ` · ${n.linkFail}번 연결 실패` : ''}`, n.linkFail ? '일부 실패' : '연결'); sumUp(n);
        K.log(n, 'AI', `연결된 문서 ${Object.keys(n.sums).length}개의 최근 경과 요약 제안`, '제안'); if (n.linkFail) K.log(n, '프로그램', `${n.linkFail}번 요약은 대기 — 문서 없이 지어내지 않음`, '대기', n.linkFail); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `다음 조치 빈칸 ${asks(n, c).map((t) => t.id).join('·') || '없음'} → 확인 목록 맨 위로 · 인계자 확인 대기`, '대기'); });
      const q = asks(z, c);
      return [
        K.frame(a, `① 과제 카드가 완료 1건과 진행 ${active(a, c).length}건으로 나뉘었어요`, '끝난 일은 따로 표시만 합니다. 후임자가 이어받을 것은 진행 중인 일입니다.'),
        K.frame(b, b.linkFail ? `② 문서를 잇고 요약했어요 — ${b.linkFail}번만 연결 실패` : '② 진행 카드마다 문서가 이어지고, AI가 최근 경과를 요약했어요', b.linkFail ? `${b.linkFail}번은 문서를 못 열었습니다. 그 요약만 대기로 두고 나머지 ${Object.keys(b.sums).length}건은 그대로 진행합니다.` : '요약은 문서의 마지막 기록에서 뽑은 제안입니다. 지금 상황과 맞는지는 인계자가 봅니다.', [['row-01', 'ai', '문서 → 요약', 'ai']]),
        K.frame(z, q.length ? `③ 다음 조치가 빈 ${q.map((t) => t.id).join('·')}번이 확인 목록 맨 위로` : '③ 진행 과제 모두 다음 조치가 적혀 있어요', q.length ? '후임자가 무엇부터 해야 할지 모르는 과제입니다. 프로그램이 대신 지어 쓰지 않고, 인계자에게 맨 먼저 묻습니다.' : '확인 목록이 비었습니다. 인계자는 요약만 확인하면 됩니다.', q.slice(0, 1).map((t) => ['k-' + t.id, 'gate', '인계자에게 먼저 물음', 'wait'])),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `인계자가 경과 요약 ${Object.keys(n.sums).length}개를 최신 상황과 대조 → 확인`, '확인'); if (asks(n, c).length) K.log(n, '프로그램', `다음 조치 작성 대기 ${asks(n, c).length}건은 확인 목록에 남김`, '대기'); }), asks(s, c).length ? `인계자가 요약을 확인했어요 — 작성 대기 ${asks(s, c).length}건 남음` : '인계자가 확인해 인수인계서가 완성됐어요', asks(s, c).length ? '다음 조치는 인계자만 적을 수 있습니다. 빈칸인 채로 “인계 완료”가 되지 않습니다. 실제 전달은 0건입니다.' : '진행 과제 모두 다음 조치가 있습니다. 실제 전달은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '요약이 최신 상황과 다르다고 판단 → 반려', '반려'); }), '반려 — 확인된 인수인계서 없음', '과제 카드와 연결된 문서는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { sumUp(n); n.adopt = 'review'; K.log(n, 'AI', '연결된 문서의 최근 기록으로 다시 요약 제안', '제안'); K.log(n, '프로그램', '인계자 확인 재요청', '대기'); }), '다시 인계자 확인 대기', '반려 전 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 과제 번호 01~07 다시 접수 → 새 과제 0건', '제외'); }), '같은 과제 목록이 또 들어왔어요', `과제는 7건, 확인 필요는 ${asks(s, c).length}건 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.no03 = true; n.adopt = 'review'; K.log(n, '프로그램', '03번 다음 조치 빈칸 → 확인 목록으로', '보류', '03'); }); return [K.frame(a, '03번의 다음 조치 칸이 비었어요', `“없음”으로 보지 않습니다. 확인 필요가 ${asks(a, c).length}건으로 늘고 03번이 목록 위쪽으로 올라갑니다.`)]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.no03 = false; n.adopt = 'review'; K.log(n, '사람', `03번 다음 조치 “${T['03'][2]}” 입력`, '보완', '03'); }); return [K.frame(a, '인계자가 03번 다음 조치를 적었어요', `확인 필요는 ${asks(a, c).length}건으로 줄었습니다.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), `시험: ${FAILID}번 과제의 문서 연결이 실패합니다`, '인계를 시작하면 그 과제의 요약만 대기합니다.')];
    if (key === 'retry') { const id = s.linkFail, a = K.step(s, (n) => { n.linkFail = null; sumUp(n, id); n.adopt = 'review'; K.log(n, '프로그램', `${id}번 문서 연결 복구`, '복구', id); K.log(n, 'AI', `${id}번만 최근 경과 요약 제안 · 다른 과제는 다시 요약하지 않음`, '제안', id); });
      return [K.frame(a, `${id}번만 갱신했어요`, `다른 과제의 요약은 그대로입니다(01번은 ${a.calls['01']}번만 요약). 인계자 확인을 다시 받습니다.`, [['row-' + id, 'ai', '문서 → 요약', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const on = s.stage >= 1, ac = active(s, c), p = phase(s), q = asks(s, c).length;
    return { tasks: s.started ? IDS.length : 0, active: on ? ac.length : 0, done: on ? 1 : 0, withNext: s.stage >= 3 ? ac.length - q : 0, ask: s.stage >= 3 ? q : 0, sums: Object.keys(s.sums).length, sumWait: s.linkFail ? 1 : 0, calls01: s.calls['01'] || 0, phase: p,
      status: { ready: '-', prep: '정리 중', review: '인계자 확인 대기', rejected: '반려', adopted: q ? '작성 대기 ' + q + '건' : '완성' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '인계를 시작하기 전입니다.';
    if (s.stage < 3) return `과제 7건 중 완료 ${f.done}건, 진행 ${f.active}건으로 나눴습니다.`;
    return `진행 ${f.active}건 중 다음 조치 기재 ${f.withNext}건, 확인 필요 ${f.ask}건. 완료 ${f.done}건은 따로 표시. 인수인계서는 ${f.status}.`;
  },
  render(s, c) {
    const p = phase(s), ts = tasks(s, c), ac = ts.filter((t) => !t.done), dn = ts.find((t) => t.done);
    const tg = (t, sub, tone) => K.tag({ fid: 'k-' + t.id, text: t.id, sub: sub || t.name, tone, hint: t.name });
    const left = s.stage === 0 ? K.tray('과제 카드', ts.map((t) => tg(t)).join(''), { count: 7, row: true })
      : K.rowsOf(s.stage === 1 ? K.tray('진행 중', ac.map((t) => tg(t, null, 'wait')).join(''), { count: ac.length, row: true }) : '', K.tray('완료 (별도 표시)', tg(dn, c.doneBlank ? '다음 조치 빈칸' : '완료', 'dim'), { count: 1, tone: 'dim', row: true }), c.doneBlank ? K.note(`${DONE}번은 완료 과제 — 빈칸이어도 확인 목록에 넣지 않음`, 'info') : '', s.dup ? K.note(`같은 목록 ${s.dup}번 더 접수 → 새 과제 0건`) : '');
    const ai = s.stage >= 2 ? K.aiBox('문서별 최근 경과 요약', K.table({ cap: '진행 과제 · 연결 문서', cols: ['과제', '문서', '최근 경과'], rows: ac.map((t) => ({ fid: s.stage === 2 ? 'k-' + t.id : null, ln: 'row-' + t.id, tone: s.linkFail === t.id ? 'bad' : '', cells: [`${t.id} ${t.name}`, s.linkFail === t.id ? K.h(K.chip('연결 실패', 'bad')) : `경과_${t.id}.docx`, t.sum || K.h(K.chip('요약 대기', 'stop'))] })) })) : '';
    const order = [...ac.filter((t) => t.ask), ...ac.filter((t) => !t.ask)];
    const hand = s.stage >= 3 ? K.table({ cap: '인수인계서 — 확인 목록이 맨 위', cols: ['과제', '다음 조치', '상태'], rows: order.map((t) => ({ fid: 'k-' + t.id, tone: t.ask ? 'stop' : '', cells: [`${t.id} ${t.name}`, t.next || '', K.h(t.ask ? K.chip('확인', 'stop') : K.chip('기재', 'ok'))] })), foot: ['진행 ' + ac.length + '건', `기재 ${ac.length - asks(s, c).length}`, `확인 ${asks(s, c).length}`] }) : K.tray('인수인계서', '', { empty: '아직 작성 전' });
    const g = K.gate({ who: '인계자', state: { ready: 'off', prep: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { review: '요약이 최신 상황과 맞는지, 후임자가 할 일이 맞는지 확인', adopted: asks(s, c).length ? `요약 확인됨 · 다음 조치 ${asks(s, c).length}건 작성 대기 · 실제 전달 0건` : '인수인계서 완성 · 실제 전달 0건', rejected: '반려 — 확인된 인수인계서 없음' }[p] });
    return K.cols(K.rowsOf(left, s.failNext ? K.note(`시험 중: ${FAILID}번 문서 연결 실패`, 'stop') : ''), ai || K.tray('진행 과제 · 연결 문서', '', { empty: '아직 연결 전' }), K.rowsOf(hand, g));
  },
  manual(c) { const q = c.next05 ? 1 : 2; return { before: [{ n: 7, what: '과제마다 끝났는지 하나씩 확인하기' }, { n: 6, what: '진행 과제의 관련 문서 찾아 열기' }, { n: 6, what: '최근 경과를 인수인계서에 적기' }, { n: 1, what: '다음 조치가 빠진 과제 찾기' }], after: [{ n: 1, what: '경과 요약이 최신 상황과 맞는지 확인' }, { n: q, what: '빈 다음 조치 직접 적기' }],
    note: '교육용 가정: 완료·진행 선별과 문서 연결은 프로그램이, 경과 요약은 AI가 제안합니다. 사람은 요약을 한 번 확인하고, 비어 있던 다음 조치만 직접 적습니다.' }; },
};
