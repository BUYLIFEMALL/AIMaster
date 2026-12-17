// W-023 접수 문서 회신 기한 관리 — 공문 4건(10·12·15일·미기재) → AI가 회신 문구·날짜 표시 → 담당자 대조 → 달력 3건 + 확인함 1건 → 알림 깃발(기한 2일 전)
import * as K from '../kit.js';

const D0 = 6, D1 = 17, day = (d) => d + '일';
// 문서 원문. 넷째 문서는 조건에 따라 “기한 없음” 또는 “회신 여부도 불명확”.
function docs(s, c) {
  return [{ no: 'R-01', due: 10, ask: '회신 바랍니다', text: '검토 의견을 10일까지 회신 바랍니다.' }, { no: 'R-02', due: 12, ask: '제출해 주시기 바랍니다', text: '참석 명단을 12일까지 제출해 주시기 바랍니다.' },
    s.noDate3 && !s.filled3 ? { no: 'R-03', due: null, ask: '회신 바랍니다', text: '수요 조사 결과를 회신 바랍니다.' } : { no: 'R-03', due: 15, ask: '회신 바랍니다', text: s.noDate3 ? '수요 조사 결과를 회신 바랍니다.' : '수요 조사 결과를 15일까지 회신 바랍니다.', byHand: s.noDate3 },
    c.d4 === 'unclear' ? { no: 'R-04', due: null, ask: null, text: '관련 자료를 보내 드리니 업무에 참고하시기 바랍니다.' } : { no: 'R-04', due: null, ask: '회신하여 주시기 바랍니다', text: '협조 가능 여부를 회신하여 주시기 바랍니다.' }]
    .map((d) => ({ ...d, kind: d.ask == null ? 'askReply' : d.due == null ? 'askDue' : 'due' }));
}
const dueDocs = (s, c) => docs(s, c).filter((d) => d.kind === 'due');
const savedOf = (s, c) => dueDocs(s, c).filter((d) => s.saved.includes(d.no));
function phase(s, c) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; if (s.rejected) return 'rejected'; if (s.stopped) return s.looked ? 'found' : 'stopped'; return s.approved ? 'done' : 'review'; }

export const def = {
  id: 'W-023',
  ask: '회신 기한이 안 적힌 공문은 어떻게 처리될까요?',
  hint: '“공문 4건 접수하기”를 누르면 접수함에 문서가 들어옵니다.',
  cond0: { lead: 2, d4: 'nodate' },
  conds: [
    { key: 'lead', type: 'range', label: '기한 며칠 전에 알릴까요', min: 1, max: 3, step: 1, unit: '일 전' },
    { key: 'd4', type: 'select', label: '넷째 문서(R-04)', options: [['nodate', '회신 요청 있음 · 기한 없음'], ['unclear', '회신 여부도 불명확']] },
  ],
  metrics: [['docs', '접수 문서', '건'], ['schedule', '회신 일정', '건'], ['askDue', '기한 확인', '건'], ['askReply', '회신 여부 확인', '건'], ['alerts', '가상 알림 계획', '건'], ['alertDays', '알림일', '']],
  actions: [
    { key: 'start', role: 'event', label: '공문 4건 접수하기' },
    { key: 'approve', role: 'human', label: '근거 문구 대조하고 기한 등록', tone: 'ok' },
    { key: 'reject', role: 'human', label: '표시한 문구가 기한이 아니라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원문 문구를 다시 표시해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '발신처에 물은 R-03 기한 넣기' },
    { key: 'lookup', role: 'fix', label: '문서번호별 저장 목록 조회' },
    { key: 'retry', role: 'fix', label: '빠진 기한만 추가 저장' },
    { key: 'again', role: 'test', label: '같은 공문 4건 다시 접수하기' },
    { key: 'missing', role: 'test', label: 'R-03 원문에서 날짜 빼기' },
    { key: 'fail', role: 'test', label: '1건 저장 뒤 저장 오류 내기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, approved: false, rejected: false, saved: [], writes: 0, stopped: false, looked: false, failNext: false, noDate3: false, filled3: false, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noDate3 && !s.filled3 && !s.stopped, lookup: p === 'stopped', retry: p === 'found',
      again: s.stage >= 3, missing: p === 'review' && !s.noDate3, fail: p === 'review' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const save = (n) => { for (const d of dueDocs(n, c)) { if (n.saved.includes(d.no)) continue; if (n.failNext && n.writes >= 1) { n.failNext = false; n.stopped = true; n.looked = false; K.log(n, '프로그램', `${d.no} 저장 중 오류 → 등록 멈춤`, '실패', d.no); return; }
      n.saved.push(d.no); n.writes++; K.log(n, '프로그램', `${d.no} 회신일 ${day(d.due)} · 알림 ${day(d.due - c.lead)} 저장`, '저장', d.no); } n.failNext = false; };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', '공문 4건 접수 · 접수번호 R-01~R-04', '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; const ds = docs(n, c); K.log(n, 'AI', `회신 요청 문구 ${ds.filter((d) => d.ask).length}곳 · 날짜 ${ds.filter((d) => d.due).length}곳 표시 제안`, '제안'); });
      const z = K.step(b, (n) => { n.stage = 3; const ds = docs(n, c); K.log(n, '프로그램', `기한 있는 ${ds.filter((d) => d.kind === 'due').length}건은 검토 대기 · 기한 없음 ${ds.filter((d) => d.kind === 'askDue').length}건 · 회신 여부 불명확 ${ds.filter((d) => d.kind === 'askReply').length}건 분리`, '대기'); });
      const ds = docs(b, c);
      return [
        K.frame(a, '공문 4장이 접수함에 들어왔어요', '접수번호가 붙었습니다. 아직 누가 언제까지 답해야 하는지는 모릅니다.'),
        K.frame(b, '① AI가 회신 요청 문구와 날짜에 표시했어요', c.d4 === 'unclear' ? 'R-04에는 회신하라는 문구가 없습니다. AI는 회신 불필요라고 단정하지 않고 표시 없이 둡니다.' : 'R-04는 회신 요청은 있는데 날짜가 없습니다. AI는 날짜를 지어내지 않습니다.', ds.filter((d) => d.due).slice(0, 1).map((d) => ['mk-' + d.no, 'ai', '원문 → 표시', 'ai'])),
        K.frame(z, '담당자 검토 앞에서 멈췄어요', '표시된 문구가 정말 회신 의무인지, 날짜가 회신 기한인지는 담당자가 원문과 대조합니다.', [['d-R-01', 'gate', '등록 전 일정 0건', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.approved = true; K.log(n, '사람', `근거 문구 대조 → 기한 ${dueDocs(n, c).length}건 등록 승인`, '확인'); save(n); const ds = docs(n, c), q = ds.filter((d) => d.kind !== 'due');
        if (q.length && !n.stopped) K.log(n, '프로그램', q.map((d) => `${d.no} ${d.kind === 'askDue' ? '기한 확인함' : '회신 여부 확인함'}`).join(' · ') + ' (자동 종결 안 함)', '보류'); });
      if (a.stopped) return [K.frame(a, `${a.saved.length}건 저장한 뒤 저장 오류 — 등록이 멈췄어요`, '어디까지 저장됐는지 모르는 채로 다시 넣지 않습니다. 문서번호별 저장 목록부터 조회합니다.')];
      const sv = savedOf(a, c), b = K.step(a, (n) => { n.stage = 4; K.log(n, '프로그램', `가상 알림 계획 ${sv.length}건: ${sv.map((d) => day(d.due - c.lead)).join('·')} (실제 발송 0건)`, '계획'); });
      const ds = docs(a, c), q = ds.filter((d) => d.kind !== 'due');
      return [K.frame(a, `② 기한 ${sv.length}개가 달력에 꽂히고, ${q.length ? `${q.map((d) => d.no).join('·')}는 확인함으로` : '확인함은 비었어요'}`, q.some((d) => d.kind === 'askReply') ? '회신 여부가 불명확한 문서를 “회신 불필요”로 끝내지 않습니다. 종결 0건, 사람에게 확인을 맡깁니다.' : q.length ? '날짜가 없는 문서는 달력에 올리지 않고 기한 확인함에 둡니다.' : '네 건 모두 기한이 확인되었습니다.', sv.slice(0, 1).map((d) => ['gate', 'd-' + d.no, '대조한 기한만', 'ok'])),
        K.frame(b, `③ 기한 앞 ${sv.map((d) => day(d.due - c.lead)).join('·')}에 알림 깃발`, `알림일 = 회신일 − ${c.lead}일. 프로그램이 접수번호별로 계산합니다. 실제 알림 발송은 0건입니다.`, sv.slice(0, 1).map((d) => ['d-' + d.no, 'f-' + d.no, `${c.lead}일 전`, 'ok']))];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '표시한 문구가 회신 기한이 아니라고 판단 → 반려', '반려'); }), '반려 — 등록된 일정 0건', '공문 원문과 AI 표시는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, 'AI', '회신 문구·날짜 위치를 원문에서 다시 표시', '제안'); K.log(n, '프로그램', '담당자 검토 재요청', '대기'); }), '다시 담당자 검토 대기', '반려 전 검토는 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 접수번호 R-01~R-04 다시 접수 → 새 문서 0건 · 일정 추가 0건', '제외'); }), '같은 공문이 또 들어왔어요', `접수번호가 같아 한 건으로 봅니다. 회신 일정은 ${savedOf(s, c).length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDate3 = true; K.log(n, 'AI', 'R-03에서 날짜 못 찾음 → 빈칸으로 둠', '제안', 'R-03'); K.log(n, '프로그램', 'R-03 기한 미확인으로 분리', '보류', 'R-03'); }), 'R-03 원문에 날짜가 없어요', '회신 요청은 있지만 기한을 알 수 없습니다. 짐작해 달력에 넣지 않고 기한 확인함으로 보냅니다.')];
    if (key === 'fill') { const a = K.step(s, (n) => { n.filled3 = true; K.log(n, '사람', '발신처에 확인한 R-03 기한 “15일” 입력', '보완', 'R-03'); if (n.approved) save(n); });
      return [K.frame(a, 'R-03 기한을 확인해 넣었어요', a.approved ? '사람이 확인한 기한이라 바로 달력에 추가했습니다.' : '사람이 확인한 값이라는 표시가 남습니다. 등록은 담당자 검토 뒤에 합니다.')]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 1건을 저장한 뒤 저장 오류가 납니다', '담당자가 등록을 승인하면 저장이 중간에 멈춥니다.')];
    if (key === 'lookup') { const a = K.step(s, (n) => { n.looked = true; K.log(n, '프로그램', `문서번호별 저장 목록 조회 → 저장됨 ${n.saved.join('·') || '없음'} · 빠짐 ${dueDocs(n, c).filter((d) => !n.saved.includes(d.no)).map((d) => d.no).join('·')}`, '조회'); });
      return [K.frame(a, `저장 목록을 조회했어요 — ${a.saved.length}건만 저장됨`, `빠진 문서는 ${dueDocs(a, c).filter((d) => !a.saved.includes(d.no)).map((d) => d.no).join('·')}. 이미 저장된 기한은 다시 쓰지 않습니다.`)]; }
    if (key === 'retry') { const a = K.step(s, (n) => { n.stopped = false; n.looked = false; save(n); n.stage = 4; K.log(n, '프로그램', `빠진 기한만 추가 · 가상 알림 계획 ${savedOf(n, c).length}건`, '복구'); });
      return [K.frame(a, `빠진 기한만 추가했어요 — 모두 ${a.saved.length}건`, `저장은 문서마다 한 번씩, 모두 ${a.writes}번입니다. 같은 기한이 두 줄 생기지 않았습니다.`)]; }
    return [];
  },
  facts(s, c) {
    const ds = docs(s, c), sv = savedOf(s, c), on = s.stage >= 3, p = phase(s, c);
    return { docs: s.started ? ds.length : 0, schedule: sv.length, askDue: on ? ds.filter((d) => d.kind === 'askDue').length : 0, askReply: on ? ds.filter((d) => d.kind === 'askReply').length : 0, alerts: s.stage >= 4 ? sv.length : 0,
      alertDays: s.stage >= 4 && sv.length ? sv.map((d) => d.due - c.lead).join('·') : '-', closed: 0, writes: s.writes, phase: p };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '공문이 접수되기 전입니다.';
    return `접수 ${f.docs}건 중 회신 일정 ${f.schedule}건, 기한 확인 ${f.askDue}건, 회신 여부 확인 ${f.askReply}건, 가상 알림 계획 ${f.alerts}건. ${{ prep: '정리 중입니다.', review: '담당자 검토를 기다립니다.', rejected: '반려되었습니다.', stopped: '저장 오류로 멈췄습니다. 저장 목록 조회가 먼저입니다.', found: '빠진 기한만 추가하면 됩니다.', done: '자동 종결은 0건입니다.' }[f.phase]}`;
  },
  render(s, c) {
    const p = phase(s, c), ds = docs(s, c), placed = (d) => s.approved && !s.stopped && d.kind !== 'due';
    const paper = (d) => K.bubble({ fid: 'd-' + d.no, who: 'cust', name: `${d.no}${d.byHand ? ' · 기한은 사람이 확인(15일)' : ''}`, tone: d.kind !== 'due' && s.stage >= 3 ? 'stop' : '',
      html: K.mark(d.text, s.stage >= 2 ? [...(d.due && !d.byHand ? [{ text: day(d.due) + '까지', fid: 'mk-' + d.no, tone: 'ai' }] : []), ...(d.ask ? [{ text: d.ask, tone: 'ai' }] : [])] : []) });
    const inbox = ds.filter((d) => !s.saved.includes(d.no) && !placed(d));
    const inTray = K.tray('접수함', inbox.map(paper).join('') + (s.dup ? K.note(`같은 공문 ${s.dup}번 더 접수 → 새 문서 0건`) : ''), { count: inbox.length, empty: s.started ? '모두 분류됨' : '아직 접수 전' });
    const left = s.stage >= 2 ? K.aiBox('회신 요구·기한 문구 표시', inTray) : inTray;
    const sv = savedOf(s, c), bar = (d, flag) => flag ? { fid: 'f-' + d.no, from: d.due - c.lead - 0.4, to: d.due - c.lead + 0.4, text: '⚑', tone: 'wait' } : { fid: 'd-' + d.no, from: d.due - 0.45, to: d.due + 0.45, text: d.no.slice(2), tone: 'ok' };
    const cal = K.timeline({ cap: '이번 달 회신 달력', start: D0, end: D1, tick: 2, fmt: day, rows: [{ label: '회신 기한', bars: sv.map((d) => bar(d)) }, { label: '가상 알림', bars: s.stage >= 4 ? sv.map((d) => bar(d, true)) : [] }] });
    const list = K.table({ cap: '기한별 목록', cols: ['문서', '회신일', '알림일'], empty: '등록된 기한 없음', rows: sv.map((d) => ({ cells: [d.no, day(d.due) + (d.byHand ? ' (사람)' : ''), s.stage >= 4 ? day(d.due - c.lead) : '계산 전'] })) });
    const hold = (kind, title) => { const q = ds.filter((d) => d.kind === kind && placed(d)); return kind === 'askReply' && c.d4 !== 'unclear' ? '' : K.tray(title, q.map(paper).join(''), { count: q.length, tone: q.length ? 'stop' : '', empty: '없음' }); };
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', review: 'wait', rejected: 'no', stopped: 'ok', found: 'ok', done: 'ok' }[p], label: { review: '회신 의무와 기한의 근거 문구를 원문과 대조', rejected: '반려 — 등록된 일정 0건', stopped: '승인됨 — 저장 오류로 멈춤 · 조회 먼저', found: '승인됨 — 빠진 기한만 추가 가능', done: '등록됨 · 실제 알림 발송 0건(가상)' }[p] });
    return K.cols(left, K.rowsOf(cal, list), K.rowsOf(g, hold('askDue', '기한 확인함'), hold('askReply', '회신 여부 확인함 (종결 안 함)'), s.failNext ? K.note('시험 중: 1건 저장 뒤 저장 오류', 'stop') : ''));
  },
  manual() { return { before: [{ n: 4, what: '공문을 하나씩 열어 회신 요청 찾기' }, { n: 3, what: '기한을 달력에 옮겨 적기' }, { n: 3, what: '알림 날짜를 거꾸로 세어 적기' }], after: [{ n: 1, what: '표시된 근거 문구를 원문과 대조하고 등록' }, { n: 1, what: '기한 없는 문서를 발신처에 확인' }],
    note: '교육용 가정: 문구·날짜 표시는 AI가 제안하고, 회신일·알림일 계산과 분리는 프로그램이 합니다. 사람은 근거 대조 한 번과 모호한 문서 확인 한 번을 합니다.' }; },
};
