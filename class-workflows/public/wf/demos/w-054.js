// W-054 불만 상담 인계 자료 작성 — 대화 3회(불량 신고·교환 요청·수요일 회신 약속) → 시간순 정렬 → AI가 요청/약속 칸으로 → 새 담당자 확인 → 인계 메모 1장
// 설계
// (가) 작업물: 대화 조각 t1~t3(상담 기록 더미의 번호표 → 시간순 말풍선) · 요청 표찰 req(T2 원문 → 고객 요청 칸 → 인계 메모) · 약속 표찰 prom(T3 원문 → 담당자 약속 칸 → 인계 메모) · 인계 메모 통 · 새 담당자 관문
// (나) ① 섞여 있던 t2·t1·t3 번호표가 시간순 말풍선(고객 왼쪽·담당자 오른쪽)으로 펼쳐짐
//      ② AI가 T2 “교환”을 req 로 고객 요청 칸에, T3 “수요일 회신”을 prom 으로 담당자 약속 칸에 옮김
//      ③ req·prom 이 인계 메모 한 장으로 이동, 각 줄에 “↩ 2회차/3회차” 돌아가기 표시 · 교환 확정 0
// (다) conds: day(회신 약속 요일 수/목) — T3 원문 문장과 메모 날짜·근거가 같이 바뀜
// (라) 기본 start→approve: 요청 1·약속 1·교환 확정 0·메모 1 / 목요일: 약속 목요일 / edge: 약속 문장 삭제 → 예정일 미정 / 실패: 2회차 누락 → retry 3회차 다시
import * as K from '../kit.js';

const T = [
  { id: 't1', no: '1회차', t: '월 10:00', who: 'cust', name: '고객 C-12', text: () => '받은 청소기가 켜지자마자 꺼져요. 불량 같아요.' },
  { id: 't2', no: '2회차', t: '화 14:00', who: 'cust', name: '고객 C-12', text: () => '고치는 것 말고 새 제품으로 교환해 주세요.', hit: '교환해 주세요' },
  { id: 't3', no: '3회차', t: '화 16:00', who: 'staff', name: '담당자 A', text: (s, c) => s.noProm ? '확인해 보겠습니다.' : `확인해서 ${c.day}요일까지 회신드릴게요.`, hit: (c) => `${c.day}요일까지 회신` },
];
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · done · rejected · need · gap
const loaded = (s) => T.filter((x) => !(s.gap && x.id === 't2'));
const hasReq = (s) => s.stage >= 2 && !s.gap, hasProm = (s) => s.stage >= 2 && !s.noProm;

export const def = {
  id: 'W-054',
  ask: '“수요일까지 연락드릴게요”라는 약속, 새 담당자는 어떻게 알 수 있을까요?',
  hint: '“인계 요청 받기”를 누르면 섞여 있던 대화 3장이 펼쳐집니다.',
  cond0: { day: '수' },
  conds: [{ key: 'day', type: 'select', label: '3회차에 적힌 회신 약속 요일', options: [['수', '수요일'], ['목', '목요일']] }],
  metrics: [['turns', '읽은 대화', '회'], ['requests', '고객 요청', '건'], ['promises', '회신 약속', '건'], ['promiseDay', '약속 날짜', ''], ['exchangeFixed', '교환 확정', '건']],
  actions: [
    { key: 'start', role: 'event', label: '인계 요청 받기' },
    { key: 'approve', role: 'human', label: '새 담당자가 약속·요청 구분 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '메모 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '메모를 고쳐 다시 확인 올리기' },
    { key: 'fill', role: 'fix', label: '인계 받을 담당자 B 지정' },
    { key: 'retry', role: 'fix', label: '빠진 2회차 보완 뒤 시간순 요약 다시' },
    { key: 'again', role: 'test', label: '같은 인계 요청 다시 받기' },
    { key: 'missing', role: 'test', label: '인계 받을 담당자 칸 비우기' },
    { key: 'fail', role: 'test', label: '2회차 대화가 빠진 채 불러오기' },
    { key: 'edge', role: 'test', label: '3회차의 회신 약속 문장 지우기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', gap: false, failNext: false, noProm: false, noTo: false, memos: 0, dup: 0, aiCalls: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'gap',
      again: s.started, missing: p === 'review' && !s.noTo, fail: p === 'ready' && !s.failNext, edge: p === 'review' && !s.noProm })[key];
  },
  apply(s, key, c) {
    const pull = (n) => { n.aiCalls++; n.stage = 2;
      if (!n.gap) K.log(n, 'AI', '2회차 “교환해 주세요” → 고객 요청 칸 제안', '제안', 'T2');
      if (!n.noProm) K.log(n, 'AI', `3회차 “${c.day}요일까지 회신” → 담당자 약속 칸 제안`, '제안', 'T3'); };
    const memo = (n) => { n.stage = 3; n.st = n.gap ? 'gap' : n.noTo ? 'need' : 'review'; K.log(n, '프로그램', n.gap ? '2회차 누락 표시 → 인계 메모 보류' : `인계 메모 초안: 요청 ${hasReq(n) ? 1 : 0} · 약속 ${hasProm(n) ? 1 : 0} · 교환 확정 0`, n.gap ? '보류' : '대기'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; n.gap = n.failNext; n.failNext = false; K.log(n, '프로그램', `상담 대화 ${loaded(n).length}회 불러와 시간순 정렬${n.gap ? ' · 2회차 없음' : ''}`, n.gap ? '누락' : '정렬'); });
      const b = K.step(a, pull), z = K.step(b, memo);
      return [
        K.frame(a, a.gap ? '① 대화가 2장만 펼쳐졌어요 — 2회차가 없어요' : '① 대화 세 장이 시간순으로 펼쳐지고 화자별로 정렬돼요', a.gap ? '빈 자리에 “2회차 누락”을 표시합니다. 두 장만으로 요약하지 않습니다.' : '고객 말은 왼쪽, 담당자 말은 오른쪽입니다. 원문은 고치지 않습니다.'),
        K.frame(b, `② AI가 ${b.gap ? '' : '교환 요청을 고객 칸, '}${c.day}요일 회신을 담당자 약속 칸으로 옮겨요`, '요청(고객이 원한 것)과 약속(우리가 하기로 한 것)은 다른 칸입니다.', [b.gap ? null : ['mk-req', 'req', '고객 요청', 'ai'], ['mk-prom', 'prom', '우리 약속', 'ai']].filter(Boolean)),
        K.frame(z, z.gap ? '③ 인계 메모는 보류 — 누락 회차부터 채워요' : '③ 메모 한 장에 요청과 약속이 나뉘고, 대화로 돌아가는 표시가 붙어요', z.gap ? '보완하면 세 회차로 다시 요약합니다.' : '교환은 요청일 뿐 확정이 아닙니다. 새 담당자가 확인합니다.', z.gap ? [] : [['req', 't2', '↩ 2회차', 'info']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'done'; n.memos = 1; K.log(n, '사람', '담당자 B가 이전 약속·미결 요청 구분 확인 → 인계 메모 확정', '확인'); }), '새 담당자 B가 메모를 확인했어요', `B는 ${hasProm(s) ? c.day + '요일 회신 약속' : '회신 일정 미정'}과 교환 요청을 알고 시작합니다. 교환 확정 0건.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '인계 메모 채택 취소 — 초안 보관', '반려'); }), '메모 채택 취소 — 확정된 인계 0건', '초안과 대화 원문은 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.st = 'review'; K.log(n, '프로그램', '고친 메모로 다시 확인 요청', '대기'); }), '고친 메모가 다시 확인을 기다려요', '이전 확인은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 인계 요청 재전달 → 기존 메모에 묶음', '제외'); }), '같은 인계 요청이 또 들어왔어요', `메모는 ${s.memos || (s.stage >= 3 ? 1 : 0)}장 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noTo = true; n.st = 'need'; K.log(n, '프로그램', '인계 받을 담당자 빈칸 → 보완 대기', '보류'); }), '받을 사람이 비어 있어요', '누가 이어받는지 모르면 약속이 다시 사라집니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noTo = false; n.st = 'review'; K.log(n, '사람', '인계 받을 담당자 B 지정', '보완'); }), '담당자 B를 지정했어요', '이제 B가 확인할 수 있습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 2회차 대화가 빠진 채 불러옵니다', '인계 요청을 받으면 두 장만 펼쳐집니다.')];
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.gap = false; K.log(n, '프로그램', '2회차 대화 보완 → 세 회차 시간순 정렬 다시', '보완', 'T2'); pull(n); memo(n); });
      return [K.frame(a, '2회차를 채우고 세 회차로 다시 요약했어요', '이제 교환 요청이 고객 칸에 들어갑니다.', [['mk-req', 'req', '고객 요청', 'ai']])];
    }
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.noProm = true; K.log(n, '프로그램', '3회차 약속 문장 없음 → 예정일 미정, 약속 칸 비움', '미정', 'T3'); }), '약속 문장이 없어요 — 예정일은 “미정”', '날짜를 지어내지 않습니다. 교환 요청만 남습니다.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { turns: s.started ? loaded(s).length : 0, missingTurn: s.gap ? '2회차' : '-', requests: hasReq(s) ? 1 : 0, promises: hasProm(s) ? 1 : 0,
      promiseDay: !s.started || s.stage < 2 ? '-' : hasProm(s) ? `${c.day}요일` : '미정', exchangeFixed: 0, memos: s.memos, aiCalls: s.aiCalls, phase: p };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    return ({ ready: '인계 요청 전입니다.', prep: '대화를 정리하는 중입니다.', review: `요청 ${f.requests}건, 약속 ${f.promises}건(${f.promiseDay}) 메모가 확인을 기다립니다.`, done: `인계 메모 확정. 교환 확정 ${f.exchangeFixed}건.`,
      rejected: '메모 채택 취소. 초안 보관.', need: '받을 담당자 빈칸 — 보완 대기.', gap: '2회차 누락 — 메모 보류.' })[f.phase];
  },
  render(s, c) {
    const p = phase(s), on = (id) => loaded(s).some((x) => x.id === id);
    const pile = !s.started || s.stage < 1 ? K.tray('상담 기록 더미', ['t2', 't1', 't3'].map((id) => K.tag({ fid: id, text: T.find((x) => x.id === id).no, sub: '순서 섞임' })).join(''), { row: true, count: 3, unit: '장' }) : '';
    const conv = s.stage >= 1 ? K.tray('대화 — 시간순', T.map((x) => on(x.id) ? K.bubble({ fid: x.id, who: x.who, name: `${x.no} · ${x.t} · ${x.name}`, html: K.mark(x.text(s, c), s.stage >= 2 ? [x.id === 't2' ? { text: x.hit, fid: 'mk-req' } : null, x.id === 't3' && !s.noProm ? { text: x.hit(c), fid: 'mk-prom' } : null].filter(Boolean) : []) })
      : K.note(`${x.no} 누락 — 보완 필요`, 'bad')).join(''), { count: loaded(s).length, unit: '회', tone: s.gap ? 'stop' : '' }) : '';
    const reqT = K.tag({ fid: 'req', text: '교환 요청', sub: s.stage >= 3 ? '↩ 2회차 · 미결' : '고객이 원함', tone: 'wait' });
    const promT = K.tag({ fid: 'prom', text: `${c.day}요일 회신`, sub: s.stage >= 3 ? '↩ 3회차 · 우리 약속' : '담당자 A 약속', tone: 'human' });
    const slots = s.stage === 2 ? K.aiBox('요청·약속 나누기', K.cols(K.tray('고객 요청', hasReq(s) ? reqT : '', { empty: '찾지 못함' }), K.tray('담당자 약속', hasProm(s) ? promT : '', { empty: '없음' }))) : s.stage >= 3 ? K.aiBox('요청·약속 나누기', K.note('나눈 결과를 인계 메모로 옮김', 'ai')) : '';
    const memoT = K.tray('인계 메모', s.stage >= 3 && !s.gap ? (hasReq(s) ? reqT : '') + (hasProm(s) ? promT : K.tag({ fid: 'prom-none', text: '회신 예정일', sub: '미정', tone: 'stop' }))
      + K.doc({ title: '확정 상태', small: true, lines: [['교환', '확정 0건 — 요청만'], ['받을 사람', s.noTo ? '' : '담당자 B', s.noTo ? 'miss' : '']] }) : '', { id: 'memo', row: true, tone: p === 'done' ? 'ok' : p === 'gap' ? 'stop' : '', empty: p === 'gap' ? '2회차 누락 — 보류' : '아직 없음' });
    const g = K.gate({ who: '새 담당자 B', state: p === 'review' ? 'wait' : p === 'done' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '이전 약속과 미결 요청을 구분해 확인' : p === 'done' ? '인계 확인 · 교환 확정 0건' : undefined });
    return K.cols(K.rowsOf(pile, conv), slots || K.tray('요청·약속 칸', '', { empty: '대화 정렬 뒤' }), K.rowsOf(memoT, g, s.dup ? K.note(`같은 요청 ${s.dup}번 더 → 메모 1장 유지`) : '', s.failNext ? K.note('시험 중: 2회차 누락', 'stop') : ''));
  },
  manual() { return { before: [{ n: 3, what: '대화 기록을 하나씩 열어 다시 읽기' }, { n: 1, what: '요청과 약속을 메모에 옮겨 적기' }, { n: 1, what: '고객에게 같은 설명 다시 듣기' }], after: [{ n: 1, what: '새 담당자가 메모의 약속·요청 확인' }], note: '교육용 가정: 정렬과 근거 연결은 프로그램, 요청·약속 나누기는 AI 제안입니다. 사람은 메모를 한 번 확인합니다.' }; },
};
