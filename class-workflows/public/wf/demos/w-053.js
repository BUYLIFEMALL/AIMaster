// W-053 답변 대기 시간 점검 — 평일 09~18시만 센다: A(금 17:50 접수) 10분+30분=40분 · B(월 09:15) 15분 → 월 09:30 점검, 목표 30분 → A 맨 위·10분 초과
// 설계 (규칙 사례 · AI 없음)
// (가) 작업물: 접수 핀 qa/qb(주간 시간표 → 영업 시간만 접은 시간선 → 지연 순서표 행) · 영업 시간 막대 · 목표 초과 칩 · 담당자 근무 상태 표찰
// (나) ① 주간 시간표(금~월)에 qa(금 17:50)·qb(월 09:15) 핀이 꽂힘
//      ② 영업 외 구간(금 18시~월 09시)을 접은 시간선으로 qa·qb 가 옮겨 가 A=10+30분, B=15분만 남음
//      ③ qa·qb 가 지연 순서표로 이동, A 40분이 맨 위·“10분 초과” 칩
// (다) conds: target(답변 목표 분) — 45분이면 초과 0건. 대기 시간은 biz() 가 영업 시간 겹침을 실제로 더해 계산
// (라) 기본 start→approve: A 40·B 15·순서 A·B·초과 1 / 목표 45: 초과 0 / 고유 예외 edge: A 답변 완료 → 미답변 B 1건 / 실패: 달력 못 읽음 → retry 달력 복구 뒤 답변 여부 조회 1회 → 판정 2건
import * as K from '../kit.js';

const DAY = 1440, OPEN = 9 * 60, CLOSE = 18 * 60, WORK = [0, 3];      // 0=금 1=토 2=일 3=월 (휴일 없음, 주말은 영업일 아님)
const DN = ['금', '토', '일', '월'], CHECK = 3 * DAY + 570, A_AT = 17 * 60 + 50, B_AT = 3 * DAY + 555;
const when = (m) => `${DN[Math.floor(m / DAY)]} ${K.hm(m % DAY)}`;
function biz(from, to) { let t = 0; for (const d of WORK) { const a = Math.max(from, d * DAY + OPEN), b = Math.min(to, d * DAY + CLOSE); if (b > a) t += b - a; } return t; }
const FOLD0 = 17 * 60, fold = (m) => biz(FOLD0, m);                 // 접은 시간선 좌표 = 금 17:00부터 센 영업 분
function rows(s) {
  const list = [{ id: 'A', at: A_AT, done: s.aDone }, { id: 'B', at: s.noB ? null : B_AT, done: false }].filter((r) => !r.done);
  return list.map((r) => ({ ...r, wait: r.at == null ? null : biz(r.at, CHECK) }));
}
function calc(s, c) {
  const r = s.judged ? rows(s) : [], known = r.filter((x) => x.wait != null).sort((a, b) => b.wait - a.wait), over = known.filter((x) => x.wait > c.target);
  return { r, known, over, hold: r.filter((x) => x.wait == null) };
}
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · adopted · rejected · calfail

export const def = {
  id: 'W-053',
  ask: '금요일 저녁에 온 문의, 월요일 아침엔 몇 분 기다린 걸로 쳐야 할까요?',
  hint: '“월요일 09:30 점검 시작”을 누르면 주간 시간표에 접수 핀이 꽂힙니다.',
  cond0: { target: 30 },
  conds: [{ key: 'target', type: 'range', label: '답변 목표 시간', min: 15, max: 60, step: 15, unit: '분' }],
  metrics: [['waitA', 'A 대기', '분'], ['waitB', 'B 대기', '분'], ['over', '목표 초과', '건'], ['open', '미답변', '건'], ['order', '응대 순서', '']],
  actions: [
    { key: 'start', role: 'event', label: '월요일 09:30 점검 시작' },
    { key: 'approve', role: 'human', label: '근무 상태·응대 순서 확인(결과 채택)', tone: 'ok' },
    { key: 'reject', role: 'human', label: '순서 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 계산해 확인 올리기' },
    { key: 'fill', role: 'fix', label: 'B 접수 시각 기록에서 찾아 넣기' },
    { key: 'retry', role: 'fix', label: '달력 복구 뒤 답변 여부부터 조회' },
    { key: 'again', role: 'test', label: '같은 점검 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: 'B 접수 시각 지우기' },
    { key: 'fail', role: 'test', label: '영업 달력 못 읽게 하기' },
    { key: 'edge', role: 'test', label: 'A에 답변 완료 기록 넣기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', judged: false, aDone: false, noB: false, calFail: false, failNext: false, lookups: 0, runs: 0, log: [], clock: CHECK % DAY - 1 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.noB && s.judged, retry: p === 'calfail',
      again: s.started && p !== 'calfail', missing: p === 'review' && !s.noB, fail: p === 'ready' && !s.failNext, edge: p === 'review' && !s.aDone })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { n.judged = true; n.stage = 3; n.st = 'review'; const k = calc(n, c);
      K.log(n, '프로그램', `영업 시간만 누적 → ${k.known.map((x) => `${x.id} ${x.wait}분`).join(' · ') || '계산할 건 없음'}${k.hold.length ? ' · B 보류' : ''}`, '계산');
      K.log(n, '프로그램', `목표 ${c.target}분 초과 ${k.over.length}건 · 순서 ${k.known.map((x) => x.id).join('·') || '-'}`, '정리'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; n.calFail = n.failNext; n.failNext = false; n.runs = 1; K.log(n, '프로그램', `점검 시각 ${when(CHECK)} · 미답변 A(${when(A_AT)})·B(${when(B_AT)})`, '시작'); });
      if (a.calFail) {
        const b = K.step(a, (n) => { n.st = 'calfail'; K.log(n, '프로그램', '영업 달력 읽기 실패 → 대기 시간 판정 미룸', '실패'); });
        return [K.frame(a, '① 시간표에 A·B 핀이 꽂혔어요', '접수 시각은 기록에서 그대로 가져옵니다.'), K.frame(b, '② 영업 달력을 읽지 못했어요', '주말을 빼야 할지 알 수 없어 시간을 계산하지 않습니다.'), K.frame(K.step(b, (n) => { K.log(n, '프로그램', '지연 순서표 비움 — 달력 복구 대기', '보류'); }), '③ 순서표는 비워 둬요', '그냥 센 63시간으로 줄 세우지 않습니다.')];
      }
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', '금 18:00~월 09:00 영업 외 구간 접기', '접기'); });
      const z = K.step(b, judge), k = calc(z, c);
      return [
        K.frame(a, '① 주간 시간표에 금요일 핀과 월요일 핀이 꽂혀요', `그냥 세면 A는 ${Math.floor((CHECK - A_AT) / 60)}시간 ${(CHECK - A_AT) % 60}분을 기다린 셈입니다.`),
        K.frame(b, `② 영업 외 구간을 접으니 A는 ${biz(A_AT, DAY)}분과 ${biz(DAY, CHECK)}분, B는 ${biz(B_AT, CHECK)}분만 남아요`, `평일 09~18시만 셉니다. 금요일 마감 전 ${biz(A_AT, DAY)}분, 월요일 아침 ${biz(DAY, CHECK)}분입니다.`, [['qa', 'qb', '', 'info']]),
        K.frame(z, k.known.length ? `③ ${k.known[0].id}가 ${k.known[0].wait}분으로 맨 위${k.over.length ? `, ${k.over[0].wait - c.target}분 초과` : ', 초과 없음'}` : '③ 줄 세울 문의가 없어요', `목표 ${c.target}분 기준입니다. 담당자가 근무 상태와 순서를 확인합니다.`, [['order', 'gate', '순서 확인', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'adopted'; K.log(n, '사람', `담당자 근무 중 확인 · 순서 ${calc(n, c).known.map((x) => x.id).join('·')} 채택`, '결과 채택'); }), '담당자가 근무 상태와 응대 순서를 확인했어요', '오래 기다린 고객부터 답합니다. 자동 답변은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '순서 채택 취소 — 계산 결과는 보관', '취소'); }), '순서 채택을 취소했어요', '계산한 대기 시간은 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { judge(n); }), '다시 계산해 확인을 기다려요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.runs++; K.log(n, '프로그램', '같은 점검 다시 실행 → 같은 문의 번호라 행 추가 0', '제외'); }), '같은 점검을 한 번 더 돌렸어요', `미답변 행은 ${calc(s, c).r.length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noB = true; K.log(n, '프로그램', 'B 접수 시각 빈칸 → B 대기 시간 판정 보류', '보류', 'B'); }), 'B의 접수 시각이 비어 있어요', '0분으로 치지 않고 “보류”로 둡니다. 순서표에서 빠집니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noB = false; K.log(n, '사람', `상담 기록에서 B 접수 ${when(B_AT)} 확인해 입력`, '보완', 'B'); judge(n); }), 'B의 접수 시각을 넣고 다시 계산했어요', '사람이 넣은 값이라는 기록이 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 영업 달력을 읽지 못합니다', '점검을 시작하면 시간 판정이 미뤄집니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.calFail = false; n.stage = 2; K.log(n, '프로그램', '영업 달력 복구 확인', '복구'); n.lookups++; K.log(n, '프로그램', '마지막 답변 여부 조회 → A·B 모두 아직 미답변', '조회'); judge(n); }), '달력을 복구하고 답변 여부부터 조회했어요', '그사이 답한 건이 있으면 빼고 계산합니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.aDone = true; K.log(n, '프로그램', 'A 답변 완료 기록 → 미답변 목록에서 뺌', '완료', 'A'); }), 'A에 답변 완료가 적용됐어요', '이미 답한 건은 대기 시간에 넣지 않습니다. 미답변은 B 1건입니다.')];
    return [];
  },
  facts(s, c) {
    const k = calc(s, c), w = (id) => { const r = k.known.find((x) => x.id === id); return r ? r.wait : '-'; };
    return { waitA: w('A'), waitB: w('B'), over: k.over.length, overMin: k.over.length ? k.over[0].wait - c.target : 0, open: k.r.length, hold: k.hold.length, judged: k.known.length,
      order: k.known.length ? k.known.map((x) => x.id).join('·') : '-', adopted: s.st === 'adopted' ? 1 : 0, lookups: s.lookups, runs: s.runs, phase: phase(s) };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '점검 시각 전입니다.';
    if (f.phase === 'calfail') return '영업 달력을 못 읽어 대기 시간 판정을 미뤘습니다.';
    if (!s.judged) return '영업 외 구간을 접는 중입니다.';
    return `미답변 ${f.open}건, 순서 ${f.order}, 목표 ${c.target}분 초과 ${f.over}건.${f.adopted ? ' 담당자 확인됨.' : ''}`;
  },
  render(s, c) {
    const p = phase(s), k = calc(s, c), st = s.stage, aOn = !s.aDone;
    const pin = (id, at, fid) => ({ fid, from: at, to: at + 200, text: `${id} ${when(at)}`, tone: 'wait' });
    const week = K.timeline({ cap: '주간 시간표', start: 0, end: 4 * DAY, tick: DAY, fmt: (m) => DN[m / DAY] || '', rows: [
      { label: '영업', bars: WORK.map((d) => ({ from: d * DAY + OPEN, to: d * DAY + CLOSE, text: '09~18', tone: 'ok' })) },
      { label: '접수', bars: s.started ? [aOn ? pin('A', A_AT, st === 1 ? 'qa' : '') : null, !s.noB ? pin('B', B_AT, st === 1 ? 'qb' : '') : null].filter(Boolean) : [] },
      { label: '점검', bars: s.started ? [{ from: CHECK, to: CHECK + 200, text: '점검', tone: 'human' }] : [] }] });
    const fbar = (id, at, fid) => ({ fid, from: fold(at), to: fold(CHECK), text: `${id} ${biz(at, CHECK)}분`, tone: biz(at, CHECK) > c.target ? 'stop' : 'ok' });
    const folded = st >= 2 && !s.calFail ? K.timeline({ cap: '영업 시간만 접은 시간선', start: 0, end: fold(CHECK), tick: 30, fmt: (m) => m < 60 ? `금 ${K.hm(FOLD0 + m)}` : `월 ${K.hm(OPEN + m - 60)}`, rows: [
      { label: 'A', bars: aOn ? [fbar('A', A_AT, st === 2 ? 'qa' : '')] : [] }, { label: 'B', bars: s.noB ? [] : [fbar('B', B_AT, st === 2 ? 'qb' : '')] }] }) : '';
    const order = K.table({ cap: '지연 순서표', id: 'order', cols: ['순서', '대기', '목표'], empty: p === 'calfail' ? '달력 복구 전 — 판정 미룸' : '아직 없음',
      rows: st >= 3 ? k.known.map((x, i) => ({ fid: 'q' + x.id.toLowerCase(), tone: x.wait > c.target ? 'stop' : '', cells: [`${i + 1}. ${x.id}`, `${x.wait}분`, K.h(x.wait > c.target ? K.chip(`${x.wait - c.target}분 초과`, 'stop') : K.chip('목표 안', 'ok'))] }))
        .concat(k.hold.map((x) => ({ fid: 'q' + x.id.toLowerCase(), tone: 'wait', cells: [x.id, '보류', K.h(K.chip('접수 시각 빈칸', 'stop'))] }))) : [] });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : p === 'adopted' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '근무 상태와 우선 응대 순서 확인' : p === 'adopted' ? '순서 채택 · 자동 답변 0건' : p === 'rejected' ? '채택 취소 — 계산은 보관' : undefined });
    const side = K.rowsOf(K.clock(when(CHECK), `목표 ${c.target}분 · 평일 09~18시`), order, g, s.aDone ? K.note('A 답변 완료 → 미답변에서 뺌', 'ok') : '', s.runs > 1 ? K.note(`같은 점검 ${s.runs}번 실행 → 행 ${k.r.length}건 유지`) : '', p === 'calfail' ? K.note('영업 달력 읽기 실패', 'bad') : '', s.failNext ? K.note('시험 중: 달력 못 읽음', 'stop') : '');
    return K.cols(K.rowsOf(K.tray('주간 시간표(그냥 센 시간)', week, { tone: st >= 2 ? 'dim' : '' }), folded ? K.tray('영업 시간만', folded) : ''), side);
  },
  manual() { return { before: [{ n: 2, what: '문의마다 접수 시각 보고 주말 빼며 손으로 셈' }, { n: 1, what: '목표와 비교해 초과 표시' }, { n: 1, what: '순서 다시 정렬' }], after: [{ n: 1, what: '근무 상태·응대 순서 확인' }], note: '교육용 가정: 영업 시간 누적·정렬·초과 판정은 프로그램이 규칙으로 합니다. 사람은 순서를 한 번 확인합니다.' }; },
};
