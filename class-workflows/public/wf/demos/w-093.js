// W-093 출장 경비 정리 — 6월 3일 오전 A기관·오후 B기관, 목적지 없는 택시비 18,000원 1건 → 미배정 1 · 두 출장 합계 0원
/* 설계
 (가) 작업물과 통: 하루 달력(시간선 막대 trip A·trip B) · 택시비 전표 v1(교통 내역 → 일정 사이 → 미배정 → 출장 B) · 출장 A·B 합계 칸 · 확인 관문
 (나) ① 달력 6월 3일 칸에 A(09~12)·B(14~17) 막대가 상하로 나타남, 전표는 아직 교통 내역에
     ② 전표 v1 이 “일정 사이” 칸으로 이동해 멈춤, v1 → 출장 A·출장 B 로 “?” 선 두 줄
     ③ v1 이 “미배정” 칸으로, 칩 “미배정 18,000원”, A·B 합계 0원
 (다) conds evidence: 출장자가 B 방문 영수증을 확인한 상태 → approve(출장자 선택) → B 18,000원·A 0원
 (라) 기본 start → 미배정 1·합계 0 / evidence B+approve → B 18,000·A 0 / again → 전표 1건 그대로 / missing(전표 날짜 빈칸) → 미배정 유지·보완
     / reject → 미배정 1 / fail+approve → 연결 기록 1·B 합계 0(연결 확인 필요) → retry(전표 번호로 조회해 빠진 반영만) → B 18,000
     / edge(양쪽 전액 배정 시도) → 저장 차단·미배정 1
     원고 밖 숫자: 방문 시각 09~12시·14~17시 · 근거 선택지에 “A 방문 영수증”도 둠
*/
import * as K from '../kit.js';

const FARE = 18000;
const TRIPS = [{ id: 'A', org: 'A기관', from: 9 * 60, to: 12 * 60 }, { id: 'B', org: 'B기관', from: 14 * 60, to: 17 * 60 }];
const phase = (s, c) => !s.ended ? 'ready' : !s.parked ? 'work' : s.partial ? 'partial' : s.link ? 'done' : s.noDate ? 'blank' : s.dec === 'rejected' ? 'rejected' : c.evidence === 'none' ? 'hold' : 'review';

export const def = {
  id: 'W-093',
  ask: '하루에 두 기관을 다녀온 날의 택시비는, 어느 출장에 넣어야 할까요?',
  hint: '“출장 종료 — 정산 시작”을 누르면 6월 3일 달력이 펼쳐집니다.',
  cond0: { evidence: 'none' },
  conds: [{ key: 'evidence', type: 'select', label: '택시비 경로 근거', options: [['none', '목적지 미기재'], ['B', 'B 방문 영수증 확인됨'], ['A', 'A 방문 영수증 확인됨']] }],
  metrics: [['vouchers', '택시비 전표', '건'], ['unassigned', '미배정', '건'], ['aSum', '출장 A 합계', '원'], ['bSum', '출장 B 합계', '원'], ['blocked', '저장 차단', '번'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '출장 종료 — 정산 시작' },
    { key: 'approve', role: 'human', label: (s, c) => c.evidence === 'none' ? '경로 근거 보고 출장 한 곳에 배정' : `경로 근거 보고 출장 ${c.evidence}에 배정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '근거가 맞지 않아 배정 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '근거를 다시 붙여 확인 요청' },
    { key: 'fill', role: 'fix', label: '전표 원본에서 날짜 입력' },
    { key: 'retry', role: 'fix', label: '전표 번호로 연결 조회 후 빠진 반영만 복구' },
    { key: 'again', role: 'test', label: '같은 택시비 전표 다시 불러오기' },
    { key: 'missing', role: 'test', label: '전표 날짜 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 배정 저장 도중 끊기게 하기' },
    { key: 'edge', role: 'test', label: '전표를 A·B 양쪽에 전액 넣어 보기' },
  ],
  script: ['start'],
  init() { return { ended: false, placed: false, parked: false, link: null, sums: { A: 0, B: 0 }, dec: 'none', noDate: false, blocked: 0, cutNext: false, partial: false, dup: 0, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.parked && s.noDate, retry: p === 'partial',
      again: s.ended, missing: s.parked && !s.link && !s.noDate, fail: p === 'review' && !s.cutNext, edge: s.parked && !s.link && !s.noDate })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.ended = true; K.log(n, '프로그램', '6월 3일 출장 2건 종료 — 일정 A(오전)·B(오후) 불러옴', '접수', '6/3'); });
      const b = K.step(a, (n) => { n.placed = true; K.log(n, '프로그램', `택시비 V1 ${K.won(FARE)} · 6월 3일 → 같은 날 출장 2건과 겹침`, '대조', 'V1'); });
      const z = K.step(b, (n) => { n.parked = true; K.log(n, '프로그램', '목적지 없음 → 어느 출장에도 넣지 않고 미배정', '보류', 'V1'); });
      return [
        K.frame(a, '① 6월 3일 칸에 출장 두 건이 펼쳐졌어요', '오전 A기관, 오후 B기관. 같은 날짜에 일정이 둘입니다.'),
        K.frame(b, '② 택시비 전표가 두 일정 사이에서 멈췄어요', '전표에는 날짜만 있고 목적지가 없습니다. 날짜로는 A인지 B인지 가릴 수 없습니다.', [['v1', 'trip-A', '?', 'wait'], ['v1', 'trip-B', '?', 'wait']]),
        K.frame(z, `③ 미배정 ${K.num(FARE)}원 전표 1장`, `두 출장 합계는 0원으로 두고, 전표는 합계 옆 미배정 칸에 둡니다.${c.evidence === 'none' ? '' : ` 출장자가 확인한 ${c.evidence} 방문 근거가 있어 선택을 기다립니다.`}`, [['v1', 'gate', '출장자 확인', 'wait']]),
      ];
    }
    if (key === 'approve') { const t = c.evidence;
      const a = K.step(s, (n) => { n.dec = 'approved'; n.link = t; K.log(n, '사람', `출장자가 ${t} 방문 영수증 확인 → 출장 ${t} 선택`, '승인', 'V1'); K.log(n, '프로그램', `연결 기록 V1 → 출장 ${t}`, '기록', 'V1');
        if (n.cutNext) { n.cutNext = false; n.partial = true; K.log(n, '프로그램', `출장 ${t} 합계 반영 중 끊김`, '실패', 'V1'); } else { n.sums[t] += FARE; K.log(n, '프로그램', `출장 ${t} 합계 ${K.won(n.sums[t])}`, '반영', 'V1'); } });
      return [K.frame(a, a.partial ? '연결은 남았는데 합계가 안 바뀌었어요' : `전표가 출장 ${t}로 옮겨졌어요`, a.partial ? '다시 배정하지 말고, 전표 번호로 기존 연결부터 조회합니다.' : `출장 ${t} ${K.won(FARE)}, 다른 출장 0원. 한 전표는 한 출장에만 들어갑니다.`, [['v1', 'trip-' + t, a.partial ? '합계 미반영' : '배정', a.partial ? 'bad' : 'ok']])]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.dec = 'rejected'; K.log(n, '사람', '경로 근거 불충분 — 배정하지 않음', '반려', 'V1'); }), '반려 — 전표는 미배정 그대로', '두 출장 합계는 0원으로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.dec = 'none'; K.log(n, '프로그램', '근거 다시 첨부 → 출장자 확인 대기', '대기', 'V1'); }), '근거를 다시 붙여 확인을 기다려요', '이전 판단은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 전표 V1 다시 불러옴 → 기존 전표와 같은 번호 · 추가 0', '제외', 'V1'); }), '같은 택시비 전표가 또 들어왔어요', `전표는 1건, 출장 합계 ${K.won(s.sums.A + s.sums.B)} 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDate = true; K.log(n, '프로그램', '전표 V1 날짜 빈칸 → 일정과 연결 못 함 · 보완 대기', '보류', 'V1'); }), '전표에 날짜가 없어요', '날짜를 출장일로 짐작하지 않습니다. 미배정으로 두고 날짜부터 받습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noDate = false; K.log(n, '사람', '전표 원본 날짜 6월 3일 입력', '보완', 'V1'); }), '날짜를 채워 다시 대조했어요', '여전히 같은 날 출장이 둘이라 미배정입니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.blocked++; K.log(n, '프로그램', `V1을 A·B에 각각 ${K.won(FARE)} 저장 시도 → 같은 전표 두 번 배정 · 저장 차단`, '차단', 'V1'); }), '양쪽에 전액 넣으려 하자 저장이 막혔어요', `한 전표가 두 출장 합계에 동시에 들어가면 ${K.won(FARE * 2)}이 됩니다. 미배정 1건 유지.`, [['v1', 'trip-A', '차단', 'bad'], ['v1', 'trip-B', '차단', 'bad']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.cutNext = true; }), '시험: 다음 배정 저장이 도중에 끊깁니다', '연결 기록만 남고 합계 반영이 빠집니다.')];
    if (key === 'retry') { const t = s.link;
      return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', `전표 V1 연결 조회 → 출장 ${t} 연결 있음 · 합계엔 없음`, '조회', 'V1'); n.sums[t] += FARE; n.partial = false; K.log(n, '프로그램', `빠진 합계 반영만 복구 → 출장 ${t} ${K.won(n.sums[t])}`, '복구', 'V1'); }), '빠진 합계 반영만 복구했어요', '연결을 새로 만들지 않았습니다. 연결 1건, 반영도 1번.', [['v1', 'trip-' + t, '이제 일치', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const p = phase(s, c);
    return { vouchers: s.ended ? 1 : 0, unassigned: s.parked && !s.link ? 1 : 0, aSum: s.sums.A, bSum: s.sums.B, tripTotal: s.sums.A + s.sums.B, links: s.link ? 1 : 0, blocked: s.blocked, blank: s.noDate ? '날짜' : '-',
      status: { ready: '-', work: '대조 중', hold: '근거 대기', blank: '보완 대기', review: '출장자 확인 대기', rejected: '반려', done: '배정 완료', partial: '연결 확인 필요' }[p] };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.ended ? '출장이 끝나기 전입니다.' : `미배정 ${f.unassigned}건, 출장 A ${K.won(f.aSum)}, 출장 B ${K.won(f.bSum)}. 상태: ${f.status}.`; },
  render(s, c) {
    const p = phase(s, c);
    const v = K.tag({ fid: 'v1', text: '택시비 V1', sub: `${s.noDate ? '날짜 없음' : '6/3'} · ${K.num(FARE)}원`, tone: s.noDate ? 'stop' : s.link ? (s.partial ? 'bad' : 'ok') : s.parked ? 'stop' : s.placed ? 'wait' : '', big: true });
    const cal = K.timeline({ start: 8 * 60, end: 18 * 60, tick: 120, cap: '6월 3일 일정', rows: [{ label: '6월 3일', bars: s.ended ? TRIPS.map((t) => ({ fid: 'bar-' + t.id, from: t.from, to: t.to, text: `${t.id} · ${t.org}`, tone: s.link === t.id ? 'ok' : 'info' })) : [] }] });
    const src = K.tray('교통·숙박 내역', !s.placed ? v : '', { count: 1, row: true, empty: s.dup ? `V1 · 같은 전표 ${s.dup}번 더 → 1건 유지` : '대조로 넘어감' });
    const trip = (t) => K.tray(`출장 ${t.id} · ${t.org}`, (s.link === t.id ? v : '') + K.big('합계', K.won(s.sums[t.id]), s.sums[t.id] ? 'ok' : ''), { id: 'trip-' + t.id, tone: s.link === t.id ? (s.partial ? 'bad' : 'ok') : '' });
    const mid = K.rowsOf(K.tray('일정 사이 — 대조 중', s.placed && !s.parked ? v : '', { row: true, tone: s.placed && !s.parked ? 'wait' : '', empty: '없음' }),
      K.tray('미배정', s.parked && !s.link ? v + K.chip(`미배정 ${K.num(FARE)}원`, 'stop') : '', { row: true, count: s.parked && !s.link ? 1 : 0, tone: s.parked && !s.link ? 'stop' : '', empty: '없음' }),
      K.gate({ who: '출장자', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : ['done', 'partial'].includes(p) ? 'ok' : 'off', label: p === 'hold' ? '경로 근거 없음 — 고를 수 없음' : p === 'blank' ? '날짜 보완 전' : p === 'review' ? `${c.evidence} 방문 영수증 확인 후 선택` : undefined }));
    const warn = s.blocked ? K.note(`양쪽 전액 배정 시도 ${s.blocked}번 → 저장 차단(합계 ${K.won(FARE * 2)} 될 뻔)`, 'bad') : p === 'partial' ? K.note('연결 기록은 있는데 합계엔 없음 — 조회부터', 'bad') : s.cutNext ? K.note('시험 중: 다음 저장이 끊김', 'stop') : '';
    return K.rowsOf(cal, src, K.cols(trip(TRIPS[0]), mid, trip(TRIPS[1])), warn);
  },
  manual() { return { before: [{ n: 1, what: '출장 일정표에서 그날 방문지 찾기' }, { n: 1, what: '택시비 날짜를 일정과 맞춰 보기' }, { n: 1, what: '어느 출장인지 기억으로 정하기' }, { n: 2, what: '출장별 정산표 두 장에 옮겨 적기' }], after: [{ n: 1, what: '출장자가 경로 근거를 보고 출장 선택' }], note: '교육용 가정: 날짜 대조와 미배정 보관은 프로그램이 하고, 겹치는 날의 선택만 출장자가 한 번 합니다.' }; },
};
