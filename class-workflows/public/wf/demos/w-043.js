// W-043 상담 후 약속 관리 — 통화록 1건 → 화자별 분리 → AI가 담당자가 수락한 소개서 발송만 금요일 달력에 → 확인 뒤 일정 1 · 가격표 요청은 확인함 1
// 설계
// (가) 작업물: 통화록 말풍선(고객 cs-1 · 담당자 st-1, 강조 mk-a 가격표 · mk-b 소개서) · AI 추출표(약속 P-1 · 요청 R-1)
//      · 주간 달력 막대 p1(점선 제안 → 확인 대기 → 고정) · 확인함 카드 p2(가격표 요청 · 미수락) · 가상 달력 등록함 봉투 cal
// (나) 장면 ① 통화록이 고객·담당자 말풍선 두 개로 나뉘고 “가격표”“소개서”가 각각 강조됨
//      장면 ② AI 추출표에 P-1(수락)·R-1(요청)이 생기고 P-1만 금요일 칸 위에 점선 막대 p1 로 뜸(mk-b → p1 선)
//      장면 ③ R-1 카드 p2 가 추출표에서 확인함으로 옮겨지고 p1 은 “확인 대기” → 승인하면 p1 고정 + 등록함에 봉투 1
// (다) conds.due = 금(기본) · 목(담당자 수정 → 막대가 하루 앞 칸으로) · 나중에(날짜 미정 → 막대 없음, 등록 0)
// (라) 기본 → 일정 1, 미수락 1, 금 · 조건 목 → 일정 1, 목 · 중복 → 약속 1, 달력 호출 1 · 누락(담당자 빈칸) → 보류
//      반려 → 일정 0 · 실패 unknown→approve → 결과 미상 → lookup(약속 번호 조회, 이미 있음 → 재사용) → 일정 1, 호출 1 · 예외 나중에 → 미정, 0
import * as K from '../kit.js';

const DAY = { fri: 4, thu: 3, later: null }, WD = ['월', '화', '수', '목', '금', '토'];
const dayOf = (c) => DAY[c.due];
const phase = (s) => !s.started ? 'ready' : s.p1;      // float · review · hold · rej · unknown · done
const holdWhy = (s, c) => s.noOwner ? '담당자 빈칸' : dayOf(c) == null ? '날짜 미정' : '';

export const def = {
  id: 'W-043',
  ask: '고객이 부탁한 것과 담당자가 하겠다고 한 것, 어느 쪽이 달력에 올라가야 할까요?',
  hint: '“통화록 등록하기”를 누르면 같은 주 통화 기록 1건이 들어옵니다.',
  cond0: { due: 'fri' },
  conds: [{ key: 'due', type: 'select', label: '담당자가 말한 소개서 기한', options: [['fri', '이번 금요일'], ['thu', '목요일로 수정'], ['later', '“나중에”로 바꿈']] }],
  metrics: [['promises', '수락한 약속', '건'], ['dueDay', '기한', ''], ['scheduled', '달력 일정', '건'], ['unaccepted', '미수락 요청', '건'], ['calCalls', '달력 등록 요청', '번']],
  actions: [
    { key: 'start', role: 'event', label: '통화록 등록하기' },
    { key: 'approve', role: 'human', label: '수락 범위·기한 확인하고 일정 고정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '반려 — 수락한 약속 아님', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '범위를 고쳐 다시 확인 올리기' },
    { key: 'fill', role: 'fix', label: '약속 담당자 이름 넣기' },
    { key: 'lookup', role: 'fix', label: '약속 번호 P-1로 달력 조회' },
    { key: 'again', role: 'test', label: '같은 통화록 다시 등록' },
    { key: 'missing', role: 'test', label: '약속 담당자 칸 비우기' },
    { key: 'unknown', role: 'test', label: '다음 등록에서 달력 응답 끊기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, split: false, ai: false, p1: 'none', p2: 'none', noOwner: false, cal: false, calCalls: 0, unkNext: false, dup: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.started && s.noOwner && p !== 'done', lookup: p === 'unknown',
      again: s.started, missing: (p === 'review' || p === 'hold') && !s.noOwner, unknown: p === 'review' && !s.unkNext })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const w = holdWhy(n, c); n.p1 = w ? 'hold' : 'review'; K.log(n, '프로그램', w ? `P-1 ${w} → 일정 연결 멈춤` : `P-1 ${WD[dayOf(c)]}요일 · 담당자 확인 대기`, w ? '보류' : '대기', 'P-1'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.split = true; K.log(n, '프로그램', '통화록 1건 등록 → 고객·담당자 발화로 나눔', '접수', 'CALL-1'); });
      const b = K.step(a, (n) => { n.ai = true; n.p1 = 'float'; n.p2 = 'ai'; K.log(n, 'AI', `담당자 “소개서 ${c.due === 'later' ? '나중에' : '금요일까지'} 보내 드릴게요” → 약속 P-1 제안`, '제안', 'P-1'); K.log(n, 'AI', '고객 “가격표도 주세요” → 요청 R-1(수락 표현 없음)', '제안', 'R-1'); });
      const z = K.step(b, (n) => { n.p2 = 'inbox'; K.log(n, '프로그램', 'R-1 가격표 요청 → 확인함(달력 연결 안 함)', '분리', 'R-1'); settle(n); });
      return [
        K.frame(a, '① 통화록이 고객과 담당자 말로 나뉘었어요', '“가격표”는 고객이 부탁한 말, “소개서”는 담당자가 하겠다고 한 말입니다.', [['mk-a', 'mk-b', '요청 ≠ 약속', 'info']]),
        K.frame(b, dayOf(c) == null ? '② AI가 소개서 약속을 찾았지만 날짜가 없어요' : `② 수락한 소개서 발송만 ${WD[dayOf(c)]}요일 위에 떴어요`, 'AI는 제안만 합니다. 원문 구절이 옆에 남아 사람이 비교할 수 있습니다.', dayOf(c) == null ? [] : [['mk-b', 'p1', '담당자 약속', 'ai']]),
        K.frame(z, z.p1 === 'hold' ? `③ ${holdWhy(z, c)} — 달력 등록 0건` : '③ 가격표 요청은 확인함으로, 일정은 확인 대기', z.p1 === 'hold' ? '날짜를 짐작해 넣지 않습니다. 담당자가 정할 때까지 기다립니다.' : '담당자가 수락 범위와 기한을 확인해야 달력에 고정됩니다.', z.p1 === 'hold' ? [] : [['p1', 'gate', '확인 전 등록 0건', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `P-1 소개서 발송 · ${WD[dayOf(c)]}요일 수락 확인`, '승인', 'P-1'); n.calCalls++; n.cal = true;
        if (n.unkNext) { n.unkNext = false; n.p1 = 'unknown'; K.log(n, '프로그램', 'P-1 가상 달력 등록 요청 — 응답 끊김', '미상', 'P-1'); } else { n.p1 = 'done'; K.log(n, '프로그램', `P-1 가상 달력 ${WD[dayOf(c)]}요일 등록 · 이력 1줄`, '성공', 'P-1'); } });
      return [K.frame(a, a.p1 === 'done' ? '일정 1개가 고정됐어요' : '달력이 대답하지 않아요 — 결과 미상', a.p1 === 'done' ? '가격표 요청은 수락한 약속이 아니라서 확인함에 그대로 남습니다.' : '다시 보내기 전에 약속 번호로 달력부터 조회합니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.p1 = 'rejected'; K.log(n, '사람', 'P-1 반려 — 일정 만들지 않음', '반려', 'P-1'); }), '반려 — 달력 등록 0건', '통화록과 추출 결과는 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', 'P-1 고친 판으로 다시 확인 요청 — 이전 확인은 쓰지 않음', '대기', 'P-1'); settle(n); }), '고친 약속으로 다시 확인 대기', '최신 판만 확인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 통화록 재등록 → 약속 번호 P-1 이미 있음 → 묶음', '제외', 'P-1'); }), '같은 통화록이 또 들어왔어요', `약속은 P-1 하나, 달력 등록 요청은 ${s.calCalls}번 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noOwner = true; settle(n); }), '약속 담당자 칸이 비었어요', '누가 보낼지 모르면 일정을 고정하지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noOwner = false; K.log(n, '사람', 'P-1 담당자 이름 입력', '보완', 'P-1'); settle(n); }), '담당자를 넣어 다시 확인 대기', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 등록에서 달력 응답이 끊겨요', '승인한 뒤 결과가 “미상”이 됩니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { if (n.cal) { n.p1 = 'done'; K.log(n, '프로그램', 'P-1 조회 → 이미 등록된 일정 있음 → 재사용', '확인', 'P-1'); } else { n.calCalls++; n.cal = true; n.p1 = 'done'; K.log(n, '프로그램', 'P-1 조회 → 없음 → 한 번만 추가', '성공', 'P-1'); } }), '조회하니 이미 등록돼 있었어요', '새로 만들지 않고 있는 일정을 씁니다. 등록 요청은 1번 그대로입니다.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { promises: s.ai ? 1 : 0, dueDay: !s.ai ? '-' : dayOf(c) == null ? '미정' : WD[dayOf(c)], scheduled: p === 'done' ? 1 : 0, unaccepted: s.p2 === 'inbox' ? 1 : 0, calCalls: s.calCalls, dup: s.dup, phase: p };
  },
  observe(s, c) {
    const p = phase(s), f = def.facts(s, c);
    if (p === 'ready') return '통화록이 등록되기 전입니다.';
    if (p === 'none') return '통화록을 고객 말과 담당자 말로 나누는 중입니다.';
    if (p === 'hold') return `${holdWhy(s, c)}. 달력 등록 0건, 미수락 요청 ${f.unaccepted}건.`;
    if (p === 'review' || p === 'float') return `소개서 발송 ${f.dueDay}요일이 확인을 기다립니다. 미수락 요청 ${f.unaccepted}건.`;
    if (p === 'rejected') return '반려됨. 달력 등록 0건.';
    if (p === 'unknown') return '달력 등록 결과 미상. 조회 전에는 다시 보내지 않습니다.';
    return `${f.dueDay}요일 일정 1건, 미수락 요청 ${f.unaccepted}건.`;
  },
  render(s, c) {
    const p = phase(s), d = dayOf(c), when = c.due === 'later' ? '나중에' : '이번 금요일까지';
    const call = !s.split ? K.tray('통화록', '', { empty: '아직 등록 전' }) : K.tray('통화록 CALL-1', K.bubble({ fid: 'cs-1', who: 'cust', name: '가상 고객', html: K.mark('제품 설명 잘 들었어요. 가격표도 보내 주실 수 있나요?', [{ text: '가격표', fid: 'mk-a', tone: 'stop' }]) })
      + K.bubble({ fid: 'st-1', who: 'staff', name: s.noOwner ? '담당자(이름 빈칸)' : '영업 담당', html: K.mark(`가격표는 확인해 볼게요. 소개서는 ${when} 보내 드릴게요.`, [{ text: '소개서', fid: 'mk-b', tone: 'ai' }]) }), { count: 2, unit: '마디' });
    const ai = s.ai ? K.aiBox('후속 약속 추출', K.table({ cap: '추출 결과', cols: ['번호', '내용', '구분'], rows: [{ tone: 'ai', cells: ['P-1', `소개서 · ${d == null ? '날짜 빈칸' : WD[d] + (c.due === 'thu' ? '(수정)' : '')}`, K.h(K.chip('담당자 수락', 'ok'))] }].concat(s.p2 === 'ai' ? [{ fid: 'p2', tone: 'stop', cells: ['R-1', '가격표', K.h(K.chip('고객 요청', 'stop'))] }] : []) })) : '';
    const bar = s.ai && d != null && p !== 'rejected' && p !== 'hold' ? [{ fid: 'p1', from: d + 0.05, to: d + 0.95, text: p === 'done' ? '소개서 ✓' : p === 'float' ? '소개서?' : p === 'unknown' ? '소개서 미상' : '소개서', tone: p === 'done' ? 'ok' : p === 'float' ? 'ai' : p === 'unknown' ? 'stop' : 'wait', dashed: p !== 'done' }] : [];
    // 요일 이름은 칸 경계가 아니라 칸 한가운데(0.5 · 1.5 …)에 — 금요일 막대 바로 위에 «금»이 오게
    const cal = K.timeline({ cap: '이번 주 달력', start: 0, end: 5, tick: 0.5, fmt: (m) => (Number.isInteger(m) ? '' : WD[Math.floor(m)]), rows: [{ label: '영업 담당', bars: bar }] });
    const holdT = p === 'hold' ? K.tag({ fid: 'p1', text: 'P-1 소개서', sub: holdWhy(s, c), tone: 'stop' }) : '';
    const inbox = K.tray('확인함 — 미수락', s.p2 === 'inbox' ? K.tag({ fid: 'p2', text: 'R-1 가격표', sub: '고객 요청 · 담당자 확인 필요', tone: 'stop' }) : '', { count: s.p2 === 'inbox' ? 1 : 0, row: true, empty: '없음' });
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : ['done', 'unknown'].includes(p) ? 'ok' : 'off', label: p === 'hold' ? `${holdWhy(s, c)} — 확인할 수 없음` : p === 'review' ? '수락한 범위와 기한 확인' : undefined });
    const out = K.tray('가상 달력 등록', s.cal && p === 'done' ? K.env({ fid: 'cal', to: 'P-1', sub: `${WD[d]}요일 일정`, tone: 'ok' }) : p === 'unknown' ? K.env({ fid: 'cal', to: 'P-1', sub: '응답 없음', tone: 'stop' }) : '', { count: p === 'done' ? 1 : 0, row: true, empty: '등록 0건' });
    return K.cols(K.rowsOf(call, ai), K.rowsOf(cal, holdT ? K.tray('일정 보류', holdT, { count: 1, tone: 'stop' }) : '', inbox), K.rowsOf(g, out, s.dup ? K.note(`같은 통화록 ${s.dup}번 더 → 약속 P-1 하나`) : '', s.unkNext ? K.note('시험 중: 다음 등록에서 응답 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '통화 메모 다시 읽기' }, { n: 2, what: '요청·약속 하나씩 구분' }, { n: 1, what: '기한 계산해 달력 열기' }, { n: 1, what: '일정 손으로 적기' }, { n: 1, what: '가격표 요청 따로 메모' }], after: [{ n: 1, what: '수락 범위·기한 확인' }], note: '교육용 가정: 추출은 AI가 제안하고 달력 연결은 프로그램이 합니다. 사람은 수락한 약속 한 건만 확인합니다.' }; },
};
