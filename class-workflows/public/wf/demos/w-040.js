// W-040 주민 안내문 쉬운 말로 바꾸기 — 가상 공문 1건(5월 2일 홈페이지 신청 · 5월 9일 교육 · 지역 주민 대상 · 비용 미기재) → AI 추출·초안 → 원문 대조 → 검토용 안내문 1건, 날짜 2개 구분, 비용은 내부 확인
import * as K from '../kit.js';

const ROUTE = { web: ['센터 홈페이지', '센터 홈페이지에서 신청해 주세요'], visit: ['센터 1층 안내 데스크 방문 접수', '센터 1층 안내 데스크에 오셔서 신청해 주세요'] };
const memo = (s, c) => `[공문] 주민 교육 운영 안내. 신청 기간은 5월 2일까지이며 ${ROUTE[c.route][0]}으로 받습니다. ${s.noEdu ? '교육은 센터 강의실에서 실시합니다.' : '교육은 5월 9일 센터 강의실에서 실시합니다.'} 대상은 지역 주민입니다.`;
// 항목(AI 추출 → 프로그램이 원문에 그 글자가 있는지 대조). 원문에 없으면 빈칸으로 남기고 지어내지 않는다.
function fields(s, c) {
  const m = memo(s, c);
  return [
    { k: 'apply', name: '접수일', val: '5월 2일', src: '5월 2일까지' },
    { k: 'edu', name: '교육일', val: s.noEdu ? null : '5월 9일', src: '5월 9일' },
    { k: 'who', name: '대상', val: '지역 주민', src: '지역 주민' },
    { k: 'route', name: '신청 경로', val: ROUTE[c.route][0], src: ROUTE[c.route][0] },
  ].map((f) => ({ ...f, ok: f.val != null && m.includes(f.src) }));
}
// 초안 문장(AI) + 근거 대조(프로그램): 근거 원문이 없는 문장은 공개용 초안에서 뺀다.
function draft(s, c) {
  const f = Object.fromEntries(fields(s, c).map((x) => [x.k, x]));
  const lines = [
    { id: 'l1', text: `신청은 5월 2일까지 ${ROUTE[c.route][1]}.`, basis: f.apply.ok && f.route.ok ? `${f.apply.src} · ${f.route.src}` : null },
    { id: 'l2', text: f.edu.ok ? '교육은 5월 9일에 열려요.' : '교육 날짜는 확인 중이에요.', basis: f.edu.ok ? f.edu.src : null, hold: !f.edu.ok },
    { id: 'l3', text: '대상은 지역 주민이에요.', basis: f.who.src },
  ];
  if (c.free) lines.push({ id: 'l4', text: '참가비는 무료예요.', basis: null, ai: true });
  return lines.map((l) => ({ ...l, cut: l.basis == null && !l.hold }));
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : s.draftFail ? 'fail' : s.noEdu ? 'need' : s.adopt);

export const def = {
  id: 'W-040',
  ask: '공문에 비용이 안 적혀 있으면, 안내문에 “무료”라고 써도 될까요?',
  hint: '“공문 넣기”를 누르면 공문에서 날짜·대상·경로에 밑줄이 그어집니다.',
  cond0: { route: 'web', free: false },
  conds: [
    { key: 'route', type: 'select', label: '공문의 신청 경로', options: [['web', '센터 홈페이지'], ['visit', '방문 접수']] },
    { key: 'free', type: 'toggle', label: 'AI 초안에 “무료” 문구가 끼어듦' },
  ],
  metrics: [['drafts', '검토용 안내문', '건'], ['dates', '구분한 날짜', '개'], ['costCheck', '내부 확인 항목', '개'], ['unsupported', '근거 없는 문장', '개'], ['aiCalls', 'AI 실행', '번'], ['status', '안내문', '']],
  actions: [
    { key: 'start', role: 'event', label: '공문 넣기 (주민 교육 안내 1건)' },
    { key: 'approve', role: 'human', label: '날짜·자격·비용을 원문과 대조하고 문구 승인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '문구가 원문과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원문 대조를 다시 해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '교육일(5월 9일) 원문 확인해 보완' },
    { key: 'retry', role: 'fix', label: '확인한 항목은 두고 문장 생성만 다시' },
    { key: 'again', role: 'test', label: '같은 공문을 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '공문에서 교육일이 빠지게 하기' },
    { key: 'fail', role: 'test', label: '초안 생성을 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noEdu: false, draftFail: false, failNext: false, aiCalls: 0, ver: 0, dup: 0, log: [], clock: 14 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'fail',
      again: s.started, missing: p === 'review' && !s.noEdu, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const write = (n) => { n.aiCalls++; n.ver++; K.log(n, 'AI', `확인한 항목으로 안내문 ${n.ver}판 제안 — 첫 문단은 신청 방법`, '제안', `${n.ver}판`);
      const d = draft(n, c); d.filter((l) => l.cut).forEach((l) => K.log(n, '프로그램', `“${l.text}” 근거 원문 없음 → 공개용 초안에서 뺌`, '제외', l.id)); K.log(n, '프로그램', `문장 ${d.filter((l) => !l.cut).length}개 원문 대조 · 비용은 내부 확인 항목`, '대조', `${n.ver}판`); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', '공문 1건 접수 · 원문 보관', '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; n.aiCalls++; const f = fields(n, c); K.log(n, 'AI', `원문에서 ${f.map((x) => `${x.name} “${x.val || '못 찾음'}”`).join(' · ')} 추출 제안`, '제안'); K.log(n, '프로그램', `날짜 ${f.filter((x) => ['apply', 'edu'].includes(x.k) && x.ok).length}개를 접수일·교육일 칸에 구분 · 비용 “원문에 없음”`, '대조'); });
      const z = K.step(b, (n) => { n.stage = 3; if (n.failNext) { n.failNext = false; n.draftFail = true; n.aiCalls++; K.log(n, 'AI', '안내문 문장 생성 실패 — 확인한 네 항목은 그대로 보관', '실패'); } else write(n); });
      return [
        K.frame(a, '① 공문에 날짜 두 개와 대상·경로가 서로 다른 밑줄로', '접수일과 교육일은 다른 색입니다. 한 문장에 날짜가 섞여 있어도 나눠서 봅니다.'),
        K.frame(b, '② AI가 두 날짜를 접수일·교육일 달력 칸에 각각 연결했어요', `AI 추출은 제안입니다. 원문 글자와 하나씩 맞춰 봤고, 비용은 원문에 없어 비워 둡니다.`, [['m-apply', 'dt-apply', '접수일', 'ai'], ...(b.noEdu ? [] : [['m-edu', 'dt-edu', '교육일', 'ai']])]),
        z.draftFail ? K.frame(z, '③ 문장 생성이 실패했어요 — 항목 네 개는 남아 있어요', '확인한 항목을 버리지 않고, 문장만 다시 만들면 됩니다.') : K.frame(z, '③ 첫 문단에 신청 방법, 문장마다 근거 줄', c.free ? '“무료”는 공문 어디에도 없습니다. 근거 없음으로 표시하고 공개용 초안에서 뺐습니다.' : '비용은 지어내지 않고 내부 확인 항목으로 남겼습니다. 담당자가 원문과 대조해 승인합니다.', [['m-route', 'route', '첫 문단', 'ok'], ...(c.free ? [['l4', 'gate', '근거 없음', 'bad']] : [])]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `날짜 2개·대상·비용(내부 확인) 원문 대조 → 안내문 ${n.ver}판 문구 승인`, '승인', `${n.ver}판`); }), `담당자가 안내문 ${s.ver}판을 승인했어요`, '원문에 없는 비용·자격은 하나도 들어가지 않았습니다. 실제 게시는 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '문구가 원문과 다르다고 판단 → 반려', '반려', `${n.ver}판`); }), '반려 — 승인된 안내문 없음', '초안과 근거 줄은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; write(n); }), `안내문 ${s.ver + 1}판을 다시 올렸어요`, '이전 판의 승인은 쓰지 않습니다. 최신 판만 검토합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 공문 재입력 → 문서 번호가 같아 새 초안 0건', '제외'); }), '같은 공문이 또 들어왔어요', `검토용 안내문은 1건, ${s.ver}판 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noEdu = true; n.adopt = 'review'; K.log(n, '프로그램', '공문에 교육일 없음 → 교육일 빈칸 · 보완 대기', '보류', 'edu'); write(n); }), '공문에 교육일이 없어요', '접수일을 교육일로 옮겨 쓰지 않습니다. “확인 중”으로 두고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noEdu = false; K.log(n, '사람', '원본 공문 다시 확인 → 교육일 5월 9일', '보완', 'edu'); write(n); }), '교육일을 받아 다시 대조했어요', '새 판으로 다시 검토받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 안내문 문장 생성이 실패합니다', '항목 추출 뒤 문장을 쓰다가 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.draftFail = false; K.log(n, '프로그램', '확인한 네 항목 유지 · 문장 생성만 다시 요청', '재시도'); write(n); }), '문장만 다시 만들고 원문과 대조했어요', '날짜·대상·경로는 다시 뽑지 않았습니다.')];
    return [];
  },
  facts(s, c) {
    const f = fields(s, c), d = draft(s, c), on = s.stage >= 2, done = s.stage >= 3 && !s.draftFail, p = phase(s, c);
    return { drafts: done ? 1 : 0, dates: on ? f.filter((x) => ['apply', 'edu'].includes(x.k) && x.ok).length : 0, fieldsKept: on ? f.filter((x) => x.ok).length : 0, costCheck: on ? 1 : 0, unsupported: done ? d.filter((l) => l.cut).length : 0,
      freeInPublic: done && d.some((l) => l.ai && !l.cut), firstPara: done ? ROUTE[c.route][0] : '-', aiCalls: s.aiCalls, ver: s.ver, phase: p,
      status: { ready: '-', prep: '추출 중', fail: '초안 실패', need: '보완 대기', review: '검토 대기', adopted: '승인', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '공문을 넣기 전입니다.';
    return `검토용 안내문 ${f.drafts}건, 구분한 날짜 ${f.dates}개, 내부 확인 항목 ${f.costCheck}개, 근거 없는 문장 ${f.unsupported}개. 안내문은 ${f.status}.`;
  },
  render(s, c) {
    const f = fields(s, c), d = draft(s, c), p = phase(s, c), on = s.stage >= 2, done = s.stage >= 3 && !s.draftFail;
    const marks = s.started ? [{ text: '5월 2일까지', fid: 'm-apply', tone: 'wait' }, ...(s.noEdu ? [] : [{ text: '5월 9일', fid: 'm-edu', tone: 'ok' }]), { text: ROUTE[c.route][0], fid: 'm-route', tone: 'human' }, { text: '지역 주민', fid: 'm-who', tone: 'ai' }] : [];
    const src = K.tray('원문 공문 (가상)', K.bubble({ fid: 'memo', name: '공문 1건 · 원문 보관', html: K.mark(memo(s, c), marks) }) + (s.dup ? K.note(`같은 공문 ${s.dup}번 더 → 초안 1건 유지`) : ''), { count: s.started ? 1 : 0 });
    const day = (k, label, tone) => { const x = f.find((y) => y.k === k); return x.ok ? (done ? K.tag({ text: label, sub: x.val, tone }) : K.tag({ fid: 'dt-' + k, text: label, sub: x.val, tone })) : K.tag({ ln: 'dt-' + k, text: label, sub: '원문에 없음', tone: 'stop' }); };
    const ai = on ? K.aiBox('항목 추출 · 초안 제안', K.rowsOf(K.cols(day('apply', '접수일', 'wait'), day('edu', '교육일', 'ok')),
      K.table({ cap: '찾은 항목', cols: ['항목', '값', '근거'], rows: f.filter((x) => !['apply', 'edu'].includes(x.k)).map((x) => ({ cells: [x.name, x.val || '-', K.h(K.chip(x.ok ? '원문 있음' : '없음', x.ok ? 'ok' : 'stop'))] })).concat([{ tone: 'stop', cells: ['비용', '-', K.h(K.chip('내부 확인', 'stop'))] }]) }),
      K.note(s.draftFail ? '문장 생성 실패 — 항목은 보관' : done ? `사람 확인: ${p === 'adopted' ? '승인함' : p === 'rejected' ? '반려함' : '기다리는 중'}` : '문장은 아직', s.draftFail ? 'bad' : 'ai'))) : '';
    const rows = done ? d.map((l) => ({ fid: l.id === 'l1' ? 'dt-apply' : l.id === 'l2' && !l.hold ? 'dt-edu' : l.id, ln: l.id === 'l1' ? 'route' : l.id, tone: l.cut ? 'bad' : l.hold ? 'stop' : '', cells: [l.cut ? `(뺌) ${l.text}` : l.text, K.h(l.cut ? K.chip('근거 없음', 'bad') : l.hold ? K.chip('확인 중', 'stop') : K.chip(`근거: ${l.basis}`, 'ok'))] })) : [];
    const out = K.table({ cap: `검토용 안내문${s.ver ? ` ${s.ver}판` : ''} — 첫 문단 = 신청 방법`, cols: ['쉬운 말 문장', '근거 줄'], empty: s.draftFail ? '문장 생성 실패 — 다시 만들기 대기' : '아직 초안 없음', rows });
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', fail: 'off', need: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { fail: '문장을 다시 만든 뒤 확인', need: '교육일을 채운 뒤 확인', review: '날짜·자격·비용을 원문과 대조', adopted: `${s.ver}판 승인 · 실제 게시 0건`, rejected: '반려 — 승인된 안내문 없음' }[p] });
    return K.cols(K.rowsOf(src, K.note('비용: 원문에 없음 → 안내문에 넣지 않고 내부 확인', 'stop')), ai || K.tray('AI 상자', '', { empty: '공문을 넣으면 항목을 찾아요' }), K.rowsOf(out, g, s.failNext ? K.note('시험 중: 문장 생성 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '공문 읽고 날짜·대상·경로 골라 적기' }, { n: 1, what: '쉬운 말로 안내문 새로 쓰기' }, { n: 2, what: '접수일·교육일 헷갈리지 않았는지 대조' }, { n: 1, what: '빠진 비용 담당 부서에 물어보기' }], after: [{ n: 1, what: '날짜·자격·비용을 원문과 대조하고 문구 승인' }],
    note: '교육용 가정: 항목 찾기와 문장 초안은 AI가 제안하고, 원문 대조는 프로그램이 합니다. 사람은 대조 결과를 보고 문구를 한 번 승인합니다.' }; },
};
