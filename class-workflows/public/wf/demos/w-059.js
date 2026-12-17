// W-059 대기 중인 고객에게 재안내 — 15시 경과 안내 약속 · 14:50 점검(10분 전 알림) → A 상담 일지 열림 → 다음 확인(내일 11시)은 채움·부품 도착일은 미정 → 상담원 확인 뒤 AI 초안 1건
// 설계
// (가) 작업물: 약속 시계 · 상담 일지 logA(일지 보관함 → 열린 일지) · 근거 조각 f-next/f-part(일지 → 안내 근거 칸) · 초안 말풍선 draft(입력창) · 상담원 관문
// (나) ① 시계가 14:50 을 가리키고 logA 가 보관함에서 열린 일지로 이동
//      ② f-next(내일 11:00 · 채워짐)·f-part(부품 도착일 · 미정)가 안내 근거 칸으로 이동
//      ③ 상담원 확인 대기 → approve: AI가 “내일 11시 재확인 예정” 초안 draft 를 입력창에 만듦(도착일·완료일 확정 0)
// (다) conds: check(점검 시각) — 14:40 이면 알림 시각(14:50) 전이라 대상 0
// (라) 기본 start→approve: 대상 1·초안 1·확정 날짜 0 / edge: 다음 확인 시각 삭제 → 일정 확인 대기 / 실패: 초안 만들 때 일지 조회 실패 → 보류 → retry 최신 약속·상태 확인 뒤 초안
import * as K from '../kit.js';

const PROMISE = 15 * 60, ALERT = 10;
const due = (c) => c.check >= PROMISE - ALERT;
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · idle · review · drafted · rejected · need · sched · failed
const DRAFT = '고객 C-12님, 수리 진행 상황을 알려 드립니다. 부품 도착일은 아직 확인 중입니다. 내일 11시에 다시 확인해 알려 드릴게요.';

export const def = {
  id: 'W-059',
  ask: '“15시까지 연락드릴게요” 해 놓고, 알려 줄 새 소식이 없으면 어떻게 할까요?',
  hint: '“약속 점검 시각 도래”를 누르면 약속 시계가 움직입니다.',
  cond0: { check: 890 },
  conds: [{ key: 'check', type: 'range', label: '점검 시각', min: 870, max: 900, step: 10, fmt: (v) => K.hm(v) }],
  metrics: [['targets', '재안내 대상', '건'], ['nextCheck', '다음 확인', ''], ['partDate', '부품 도착일', ''], ['drafts', '안내 초안', '건'], ['fixedDates', '확정한 날짜', '개']],
  actions: [
    { key: 'start', role: 'event', label: '약속 점검 시각 도래' },
    { key: 'approve', role: 'human', label: '진행 사실·다음 약속 시각 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '확인 보류(사실 부족)', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '일지를 다시 보고 확인 올리기' },
    { key: 'fill', role: 'fix', label: '약속 시각 15:00 기록에서 넣기' },
    { key: 'retry', role: 'fix', label: '최신 약속·처리 상태 확인 뒤 다시 생성' },
    { key: 'again', role: 'test', label: '같은 알림 다시 울리기' },
    { key: 'missing', role: 'test', label: '약속 시각 칸 지우기' },
    { key: 'fail', role: 'test', label: '초안 만들 때 일지 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '다음 확인 시각까지 지우기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', noPromise: false, noNext: false, failNext: false, drafts: 0, aiCalls: 0, rings: 0, log: [], clock: 14 * 60 + 29 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'failed',
      again: s.started, missing: p === 'review' && !s.noPromise, fail: p === 'review' && !s.failNext, edge: p === 'review' && !s.noNext })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { n.st = n.noPromise ? 'need' : n.noNext ? 'sched' : 'review'; };
    const write = (n) => { if (n.failNext) { n.failNext = false; n.st = 'failed'; K.log(n, '프로그램', '일지 재조회 실패 → 작성 중 문구 보류', '실패', 'A'); return; }
      n.aiCalls++; n.drafts = 1; n.st = 'drafted'; K.log(n, 'AI', '확인된 사실로 경과 안내 초안 — 도착일 “확인 중”, 다음 확인 내일 11:00', '제안', 'A'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; n.rings = 1; n.clock = c.check - 1;
        if (due(c)) K.log(n, '프로그램', `${K.hm(c.check)} 점검 — A 약속 ${K.hm(PROMISE)} ${ALERT}분 전 → 상담 일지 열기`, '알림', 'A'); else { n.st = 'idle'; K.log(n, '프로그램', `${K.hm(c.check)} 점검 — 알림 시각 ${K.hm(PROMISE - ALERT)} 전 · 대상 0`, '대기', 'A'); } });
      if (!due(c)) return [K.frame(a, `① 시계가 ${K.hm(c.check)}, 아직 알림 시각 전이에요`, `약속 ${K.hm(PROMISE)}의 ${ALERT}분 전부터 대상이 됩니다.`), K.frame(K.step(a, (n) => { n.stage = 1; }), '② 일지는 닫힌 채 그대로예요', '때가 안 된 문의는 건드리지 않습니다.'), K.frame(K.step(a, (n) => { K.log(n, '프로그램', '재안내 대상 0건', '완료'); }), '③ 재안내 대상 0건', '다음 점검에서 다시 봅니다.')];
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', '처리 이력 조회: 다음 확인 내일 11:00 · 부품 도착일 빈칸', '조회', 'A'); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); K.log(n, '프로그램', '상담원 확인 대기 — 초안은 확인 뒤', '대기', 'A'); });
      return [
        K.frame(a, `① 약속 시계 ${K.hm(c.check)} — A의 상담 일지가 열려요`, `${K.hm(PROMISE)}까지 경과를 알려 주기로 했습니다.`, [['clock', 'logA', '', 'wait']]),
        K.frame(b, '② 다음 확인 시각은 채워지고, 도착일은 “미정”으로 남아요', '모르는 날짜를 짐작해 채우지 않습니다.', [['f-part', 'basis', '미정', 'stop']]),
        K.frame(z, '③ 상담원이 사실과 다음 약속을 확인할 차례예요', '확인하면 AI가 초안을 씁니다. 보내지는 않습니다.'),
      ];
    }
    if (key === 'approve') {
      const z = K.step(s, (n) => { K.log(n, '사람', '진행 사실(부품 대기)·다음 약속(내일 11:00) 확인', '확인', 'A'); write(n); });
      return [K.frame(z, z.st === 'drafted' ? 'AI가 “내일 11시 재확인 예정” 초안을 만들었어요' : '일지 조회 실패 — 문구를 보류했어요', z.st === 'drafted' ? '도착일·수리 완료일은 약속하지 않습니다. 전송 0건.' : '최신 약속과 처리 상태를 확인한 뒤 다시 만듭니다.', z.st === 'drafted' ? [['basis', 'draft', '근거 → 초안', 'ai']] : [])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '확인 보류 — 초안 만들지 않음', '반려', 'A'); }), '상담원이 확인을 보류했어요', '초안 0건. 일지는 그대로입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { settle(n); K.log(n, '프로그램', '일지 다시 조회해 확인 요청', '대기', 'A'); }), '다시 확인을 기다려요', '이전 확인은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.rings++; K.log(n, '프로그램', '같은 약속 알림 다시 울림 → 같은 문의라 새 초안 0', '제외', 'A'); }), '같은 알림이 또 울렸어요', `초안은 ${s.drafts}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPromise = true; settle(n); K.log(n, '프로그램', '약속 시각 빈칸 → 대상 판정 불가 · 보완 대기', '보류', 'A'); }), '약속 시각이 비어 있어요', '언제까지 알리기로 했는지 모르면 판정하지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPromise = false; settle(n); K.log(n, '사람', `상담 기록에서 약속 ${K.hm(PROMISE)} 확인해 입력`, '보완', 'A'); }), '약속 시각을 넣었어요', '다시 상담원 확인을 기다립니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 초안 만들 때 일지 조회가 실패합니다', '확인하면 문구가 보류됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '최신 약속(15:00)·처리 상태(부품 대기) 다시 확인', '조회', 'A'); write(n); }), '최신 상태를 확인하고 초안을 다시 만들었어요', '보류했던 문구는 버리고 새로 씁니다.', [['basis', 'draft', '', 'ai']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.noNext = true; settle(n); K.log(n, '프로그램', '다음 확인 시각 빈칸 → 일정 확인 대기(날짜 만들지 않음)', '보류', 'A'); }), '다음 확인 시각까지 비었어요 — 일정 확인 대기', '새 날짜를 지어내지 않습니다. 초안 0건.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { targets: s.started && due(c) && !s.noPromise ? 1 : 0, nextCheck: s.stage >= 2 ? (s.noNext ? '빈칸' : '내일 11:00') : '-', partDate: s.stage >= 2 ? '미정' : '-', drafts: s.drafts, fixedDates: 0, aiCalls: s.aiCalls, phase: p };
  },
  observe(s, c) {
    const p = phase(s);
    return ({ ready: '점검 시각 전입니다.', prep: '일지를 여는 중입니다.', idle: '알림 시각 전 — 재안내 대상 0건.', review: '상담원 확인을 기다립니다. 도착일은 미정.', drafted: '안내 초안 1건. 도착일·완료일 확정 0개, 전송 0건.',
      rejected: '확인 보류. 초안 0건.', need: '약속 시각 빈칸 — 보완 대기.', sched: '다음 확인 시각 없음 — 일정 확인 대기.', failed: '일지 조회 실패로 문구 보류.' })[p];
  },
  render(s, c) {
    const p = phase(s), open = s.stage >= 1 && due(c), st = s.stage;
    const next = K.tag({ fid: 'f-next', text: '다음 확인', sub: s.noNext ? '빈칸' : '내일 11:00', tone: s.noNext ? 'stop' : 'ok' }), part = K.tag({ fid: 'f-part', text: '부품 도착일', sub: '미정', tone: 'stop' });
    const log = K.doc({ fid: 'logA', title: 'A 수리 문의 · 고객 C-12', tag: open ? '열림' : '보관', tone: open ? 'wait' : '', lines: [['약속', s.noPromise ? '' : `오늘 ${K.hm(PROMISE)}까지 경과 안내`, s.noPromise ? 'miss' : ''], ['처리 상태', '부품 주문함 · 도착 대기'], ['수리 완료일', '', 'miss']] });
    const left = K.rowsOf(K.clock(K.hm(s.started ? c.check : c.check - 20), `약속 ${K.hm(PROMISE)} · 알림 ${ALERT}분 전`), K.tray('상담 일지 보관함', open ? '' : log, { empty: '열린 일지로 옮김' }), s.rings > 1 ? K.note(`같은 알림 ${s.rings}번 → 초안 ${s.drafts}건 유지`) : '');
    const mid = K.rowsOf(K.tray('열린 일지', open ? log + (st === 1 ? next + part : '') : '', { empty: p === 'idle' ? '알림 시각 전 — 열지 않음' : '닫힘' }),
      K.tray('안내 근거 칸', st >= 2 && open ? next + part : '', { id: 'basis', row: true, empty: '아직 없음' }));
    const draft = s.drafts ? K.aiBox('경과 안내 초안', K.bubble({ fid: 'draft', who: 'ai', name: '초안 · 전송 0건', text: DRAFT, tone: 'ok' })) : K.tray('입력창', '', { empty: { failed: '일지 조회 실패 — 문구 보류', sched: '일정 확인 대기 — 초안 없음', rejected: '확인 보류 — 초안 없음' }[p] || '비어 있음', tone: ['failed', 'sched'].includes(p) ? 'stop' : '' });
    const g = K.gate({ who: '상담원', state: p === 'review' ? 'wait' : ['drafted', 'failed'].includes(p) ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '확인 가능한 진행 사실과 다음 약속 시각' : p === 'sched' ? '다음 확인 시각이 정해질 때까지 대기' : undefined });
    return K.cols(left, mid, K.rowsOf(g, draft, s.failNext ? K.note('시험 중: 일지 조회 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '약속 시각 기억해 두기(놓치기 쉬움)' }, { n: 1, what: '처리 이력 찾아 읽기' }, { n: 1, what: '경과 안내 문장 새로 쓰기' }], after: [{ n: 1, what: '진행 사실·다음 약속 시각 확인' }], note: '교육용 가정: 약속 시각 비교와 일지 조회는 프로그램, 문장은 AI 제안입니다. 사람은 사실을 한 번 확인합니다.' }; },
};
