// W-005 참석 의사 재확인 — 교육 전날 확인 시점 → 확정 12명에게 가상 질문 → 답장 10통(참석 8·불참 2) → 응답별 명단 3개, 미응답 2명은 불참이 아님
import * as K from '../kit.js';

const IDS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const replyOf = (id, c) => (Number(id) <= 8 ? 'yes' : Number(id) <= 10 ? 'no' : id === '11' && c.late11 ? 'yes' : null);
const WORD = { yes: '참석', no: '불참', none: '미응답' };
const by = (s, st) => s.people.filter((p) => p.st === st);
const qn = (s, q) => s.people.filter((p) => p.q === q).length;
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.rejected ? 'rejected' : s.stalled ? 'stalled' : s.stage >= 5 ? 'done' : 'review';
// 답장을 도착 순서대로 명단에 반영한다. limit 를 주면 그만큼만 반영하고 멈춘다(저장 끊김 시험).
function reflect(n, limit) {
  let k = 0;
  while (n.inbox.length && (limit == null || k < limit)) { const r = n.inbox.shift(), p = n.people.find((x) => x.id === r.id); p.st = r.ans; n.applied.push(r.id); k++; K.log(n, '프로그램', `${r.id} 답장 “${WORD[r.ans]}” → ${WORD[r.ans]} 명단`, '반영', r.id); }
  if (n.inbox.length) { n.stalled = true; K.log(n, '프로그램', `응답 저장 멈춤 — 마지막 반영 ${n.applied[n.applied.length - 1]}, 미처리 ${n.inbox.length}통`, '실패'); return; }
  n.stalled = false; n.stage = 5; n.people.forEach((p) => { if (p.q === 'sent' && p.st === 'listed') p.st = 'none'; });
  K.log(n, '프로그램', `응답별 명단 3개 갱신: 참석 ${by(n, 'yes').length} · 불참 ${by(n, 'no').length} · 미응답 ${by(n, 'none').length}(불참으로 넣지 않음)`, '집계');
}

export const def = {
  id: 'W-005',
  ask: '답장이 없는 두 사람은 불참으로 세어도 될까요?',
  hint: '“교육 전날 확인 시점 되기”를 누르면 확정 명단 12명이 열립니다.',
  cond0: { late11: false, when: 1020 },
  conds: [
    { key: 'late11', type: 'toggle', label: '미응답이던 11번이 “참석”이라고 답함' },
    { key: 'when', type: 'select', label: '확인 시점', options: [[600, '전날 10:00'], [840, '전날 14:00'], [1020, '전날 17:00']] },
  ],
  metrics: [['asked', '가상 질문', '통'], ['replies', '받은 답장', '통'], ['yes', '참석', '명'], ['no', '불참', '명'], ['none', '미응답', '명'], ['lists', '응답별 명단', '개']],
  actions: [
    { key: 'start', role: 'event', label: '교육 전날 확인 시점 되기' },
    { key: 'approve', role: 'human', label: (s) => `대상 ${qn(s, 'ready')}명 · 질문 문구 확인하고 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '문구를 고쳐야 해서 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '문구를 고쳐 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: '12번의 빠진 연락처 보완하기' },
    { key: 'retry', role: 'fix', label: '반영 안 된 답장만 이어서 반영' },
    { key: 'again', role: 'test', label: '03의 “참석” 답장 한 번 더 받기' },
    { key: 'missing', role: 'test', label: '12번의 연락처 비우기' },
    { key: 'fail', role: 'test', label: '답장 6통 반영 뒤 저장 멈추게 하기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, rejected: false, stalled: false, failNext: false, people: IDS.map((id) => ({ id, contact: '가상 수신함 ' + id, q: 'none', st: 'listed' })), inbox: [], applied: [], dups: 0, again: false, log: [], clock: c.when - 2 }; },
  can(s, key) {
    const p = phase(s), p12 = s.people[11];
    return ({ start: p === 'ready', approve: p === 'review' && qn(s, 'ready') > 0, reject: p === 'review', revise: p === 'rejected', fill: p === 'review' && !p12.contact, retry: p === 'stalled', again: p === 'done', missing: p === 'review' && !!p12.contact, fail: p === 'review' && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.clock = c.when - 1; K.log(n, '프로그램', `확인 시점 ${K.hm(c.when)} 도래 → 확정 명단 ${n.people.length}명 조회`, '시작'); });
      const b = K.step(a, (n) => { n.stage = 2; n.people.forEach((p) => { if (p.contact) p.q = 'ready'; }); K.log(n, '프로그램', `참석 확인 질문 ${qn(n, 'ready')}통 준비(선택지: 참석·불참)`, '작성'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `질문 ${qn(n, 'ready')}통 승인 대기 — 발송 멈춤`, '대기'); });
      return [K.frame(a, `① ${K.hm(c.when)}, 확정 명단 12명이 열렸어요`, '사람이 기억해서 여는 것이 아니라 정해 둔 시각에 프로그램이 명단을 엽니다.', [['clock', 'roster', '확인 시점', 'info']]),
        K.frame(b, '질문 봉투 12통을 준비했어요', '명단 한 명에 질문 한 통. 선택지는 “참석”과 “불참” 두 가지입니다.'),
        K.frame(z, '질문이 승인 앞에서 멈췄어요', '담당자가 대상과 문구를 확인하기 전에는 한 통도 나가지 않습니다.', [['q', 'gate', '승인 전 발송 0통', 'wait']])];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `대상 ${qn(n, 'ready')}명 · 문구 확인 → 승인`, '승인'); n.people.forEach((p) => { if (p.q === 'ready') p.q = 'sent'; }); n.stage = 4; K.log(n, '프로그램', `가상 질문 ${qn(n, 'sent')}통 발송`, '성공'); });
      const b = K.step(a, (n) => { n.inbox = n.people.filter((p) => p.q === 'sent' && replyOf(p.id, c)).map((p) => ({ id: p.id, ans: replyOf(p.id, c) })); n.clock += 120; K.log(n, '프로그램', `답장 ${n.inbox.length}통 도착 · ${qn(n, 'sent') - n.inbox.length}통은 아직 없음`, '수신'); });
      const z = K.step(b, (n) => { reflect(n, n.failNext ? 6 : null); n.failNext = false; });
      return [K.frame(a, `② 승인한 가상 질문 ${qn(a, 'sent')}통이 나갔어요`, '실제 전송은 0건, 가상 수신함으로만 갑니다.'),
        K.frame(b, `② 답장 ${b.inbox.length}통이 돌아왔어요`, `${qn(b, 'sent') - b.inbox.length}명은 아직 답이 없습니다. 답이 없다는 것과 불참은 다릅니다.`),
        z.stalled ? K.frame(z, `답장 ${z.applied.length}통 반영 뒤 저장이 멈췄어요`, `마지막으로 반영한 답장은 ${z.applied[z.applied.length - 1]}번. 남은 ${z.inbox.length}통은 답장함에 그대로 있습니다.`)
          : K.frame(z, `③ 참석 ${by(z, 'yes').length}칸 · 불참 ${by(z, 'no').length}칸 · 미응답 ${by(z, 'none').length}칸`, '이름표가 답장 내용대로 옮겨졌습니다. 미응답자는 불참 칸에 넣지 않고, 후속 연락은 담당자가 정합니다.')];
    }
    if (key === 'retry') { const from = s.applied[s.applied.length - 1], a = K.step(s, (n) => { K.log(n, '프로그램', `마지막 반영 ${from}번 이후 ${n.inbox.length}통만 이어서 처리 · 질문 재발송 0통`, '복구'); reflect(n, null); });
      return [K.frame(a, `${from}번 다음 답장부터 이어서 반영했어요`, `이미 반영한 ${s.applied.length}통은 다시 세지 않고, 질문도 다시 보내지 않았습니다. 질문은 ${qn(a, 'sent')}통 그대로.`)]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '질문 문구 반려 — 발송하지 않음', '반려'); }), '반려 — 나간 질문은 0통', '명단과 질문 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '고친 문구로 다시 검토 요청 — 이전 승인은 쓰지 않음', '대기'); }), '고친 문구로 다시 승인 대기', '최신 문구만 검토합니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.again = true; K.log(n, '프로그램', '03 답장 “참석” 다시 도착', '수신', '03'); });
      const b = K.step(a, (n) => { n.again = false; n.dups++; K.log(n, '프로그램', '03은 이미 참석으로 반영됨 → 중복 답장함 · 인원 그대로', '제외', '03'); });
      return [K.frame(a, '03의 “참석” 답장이 또 왔어요', '같은 사람의 같은 답인지 먼저 봅니다.'), K.frame(b, '중복 답장함으로 — 참석은 그대로', `참석 ${by(b, 'yes').length}명, 미응답 ${by(b, 'none').length}명. 한 사람은 한 번만 셉니다.`, [['p-03', 'a-again-' + b.dups, '이미 반영한 답', 'stop']])];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { const p = n.people[11]; p.contact = ''; p.q = 'none'; K.log(n, '프로그램', '12번 연락처 빈칸 → 질문 보류 · 보완 대기', '보류', '12'); }), '12번의 연락처가 비었어요', '보낼 곳이 없는 사람을 “미응답”이나 “불참”으로 미리 넣지 않습니다. 질문은 11통만 준비됩니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { const p = n.people[11]; p.contact = '가상 수신함 12'; p.q = 'ready'; K.log(n, '사람', '12번 연락처 보완', '보완', '12'); }), '12번 연락처를 보완했어요', '질문이 다시 12통이 됩니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 답장 6통을 반영한 뒤 저장이 멈춥니다', '승인하면 답장 반영이 중간에 끊깁니다.')];
    return [];
  },
  facts(s) {
    return { target: s.started ? s.people.length : 0, ready: qn(s, 'ready'), asked: qn(s, 'sent'), replies: s.applied.length + s.inbox.length, applied: s.applied.length, backlog: s.stalled ? s.inbox.length : 0,
      yes: by(s, 'yes').length, no: by(s, 'no').length, none: by(s, 'none').length, lists: s.stage >= 5 ? 3 : 0, hold: s.people.filter((p) => !p.contact).length, dup: s.dups, phase: phase(s) };
  },
  observe(s, c) {
    const p = phase(s), f = def.facts(s, c);
    if (p === 'ready') return `확인 시점 ${K.hm(c.when)} 전입니다.`;
    if (p === 'prep' || p === 'review') return `확정 명단 12명, 질문 ${f.ready}통이 승인을 기다립니다.${f.hold ? ' 12번은 연락처 보완 대기.' : ''}`;
    if (p === 'rejected') return '반려되어 나간 질문은 0통입니다.';
    if (p === 'stalled') return `질문 ${f.asked}통 발송, 답장 ${f.applied}통 반영 뒤 저장이 멈췄습니다. 미처리 ${f.backlog}통.`;
    return `질문 ${f.asked}통, 답장 ${f.replies}통. 참석 ${f.yes}명, 불참 ${f.no}명, 미응답 ${f.none}명.`;
  },
  render(s, c) {
    const p = phase(s), TONE = { yes: 'ok', no: 'dim', none: 'wait' };
    const name = (x, sub, tone) => K.tag({ fid: 'p-' + x.id, text: x.id, sub, tone });
    const listed = by(s, 'listed');
    const colA = K.rowsOf(K.clock(`교육 전날 ${K.hm(s.started ? Math.max(s.clock, c.when) : s.clock)}`, s.started ? `확인 시점 ${K.hm(c.when)} 도래` : `확인 시점 ${K.hm(c.when)} 전`),
      !s.started ? K.tray('확정 명단', K.doc({ small: true, title: '확정 명단', tag: '닫힘', lines: [['교육', '내일'], ['확정', '12명']] }), { id: 'roster', count: 12, unit: '명' })
        : K.tray(s.stage >= 4 ? '답을 기다리는 이름표' : '확정 명단', listed.map((x) => name(x, !x.contact ? '연락처 빈칸' : x.q === 'sent' ? '답 대기' : '확정', !x.contact ? 'stop' : '')).join(''), { id: 'roster', count: listed.length, unit: '명', row: true, empty: '모두 분류함' }));
    const ready = s.people.filter((x) => x.q === 'ready'), sent = s.people.filter((x) => x.q === 'sent');
    const colB = K.rowsOf(K.tray('질문 대기열', ready.map((x) => K.env({ fid: 'q-' + x.id, to: x.id, tone: p === 'rejected' ? 'stop' : 'wait', sub: '참석?' })).join(''), { id: 'q', count: ready.length, unit: '통', row: true, empty: s.stage >= 4 ? '모두 보냄' : '아직 없음' }),
      K.gate({ state: { ready: 'off', prep: 'off', review: 'wait', rejected: 'no', stalled: 'ok', done: 'ok' }[p], label: { review: '대상과 문구 확인 뒤 승인', rejected: '반려 — 나간 질문 0통', stalled: '승인됨 · 질문은 다시 보내지 않음', done: '승인됨 · 실제 전송 0건(가상)' }[p] }),
      K.tray('가상 수신함 (보낸 질문)', sent.map((x) => K.env({ fid: 'q-' + x.id, to: x.id, tone: 'ok', sub: '도착' })).join(''), { count: sent.length, unit: '통', row: true, empty: '보낸 질문 없음' }),
      K.tray('답장함 (반영 전)', s.inbox.map((r) => K.env({ fid: 'a-' + r.id, to: r.id, tone: s.stalled ? 'bad' : 'wait', sub: WORD[r.ans] })).join('') + (s.again ? K.env({ fid: 'a-again-' + (s.dups + 1), to: '03', tone: 'stop', sub: '참석 또 옴' }) : ''), { count: s.inbox.length + (s.again ? 1 : 0), unit: '통', row: true, tone: s.stalled ? 'bad' : '', empty: s.applied.length ? '모두 반영함' : '아직 답장 없음' }),
      s.dups ? K.tray('중복 답장함', K.env({ fid: 'a-again-' + s.dups, to: '03', sub: `중복 ${s.dups}통` }), { count: s.dups, unit: '통', tone: 'dim', row: true }) : '',
      s.failNext ? K.note('시험 중: 답장 6통 반영 뒤 저장이 멈춥니다.', 'stop') : '');
    const list = (st, title, empty) => K.tray(title, by(s, st).map((x) => name(x, WORD[st], TONE[st])).join(''), { count: by(s, st).length, unit: '명', row: true, tone: by(s, st).length ? TONE[st] : '', empty });
    const colC = K.rowsOf(list('yes', '참석 명단', '아직 없음'), list('no', '불참 명단', '아직 없음'), list('none', '미응답 명단 (불참 아님)', s.stage >= 5 ? '미응답 없음' : '답장 반영 뒤 채움'),
      s.stage >= 5 && by(s, 'none').length ? K.note(`미응답 ${by(s, 'none').length}명에게 다시 물을지는 담당자가 정합니다.`, 'wait') : '');
    return K.cols(colA, colB, colC);
  },
  manual(c) {
    const r = c.late11 ? 11 : 10;
    return { before: [{ n: 12, what: '전날 한 명씩 참석 여부 묻기' }, { n: r, what: '답장을 읽고 명단에 표시' }, { n: 3, what: '참석·불참·미응답을 따로 세기' }], after: [{ n: 1, what: '대상 12명과 질문 문구 승인' }, { n: 1, what: `미응답 ${12 - r}명 후속 조치 판단` }],
      note: '교육용 가정: 명단 열기·질문 준비·답장 분류는 프로그램이 하고, 사람은 대상·문구 승인과 미응답자 후속 판단만 합니다.' };
  },
};
