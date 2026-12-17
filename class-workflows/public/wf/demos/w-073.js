// W-073 출력 장비별 작업 배정 — 빨강 2시간 작업 J1(09~11) · A 빨강·예약 중 · B 파랑·빔 · C 빨강·빔 → 후보 C 1대 → 작업자 확인 시 예약 1건
// (가) 작업물: 작업 막대 J1(복제본 j-A·j-B·j-C) · 장비 3대 시간표 행(기존 예약 막대 r-J0·r-J9) · 장비 판정표(재료·판정 칩) · 작업자 확인 관문
// (나) ① 새 작업 행의 J1 막대(j-B)가 B 행으로 옮겨지고 A·C 행에 복제본이 나란히 놓임 ② j-A 칩 “예약과 겹침”(연결선 r-J0), j-B 칩 “색 다름”으로 빠짐 ③ j-C 만 점선 후보 → approve 때 실선 “J1 확정”
// (다) conds.bColor: B 재료를 빨강으로 바꾸면 후보 B·C 2대 · edge: 확정 직전 C 에 J9(10:00~12:00) 예약 → 후보 0, 새 예약 0
// (라) 기본 start→approve → 후보 1·C·예약 1·겹침 0 · 조건 → 후보 2 · 중복 again → 작업 1·예약 1 · 누락(색 빈칸) → 후보 0 보완 대기 · 반려 → 예약 0 · 실패 unknown→approve 저장 미상 → lookup 빈 시간 재탐색 예약 1 · 예외 edge → 0
import * as K from '../kit.js';

const JOB = { id: 'J1', from: 540, to: 660, color: '빨강' };
const MACH = (c) => [{ id: 'A', no: '1호', color: '빨강' }, { id: 'B', no: '2호', color: c.bColor }, { id: 'C', no: '3호', color: '빨강' }];
const overlap = (a, b) => a.from < b.to && b.from < a.to;
const resOf = (s, m) => s.res.filter((r) => r.m === m && !(r.job === 'J1' && r.st !== 'saved'));
// 순수 계산: 장비마다 색 일치 · 기존 예약과 겹침 → 후보
function judge(s, c) {
  return MACH(c).map((m) => { const busy = resOf(s, m.id).some((r) => r.job !== 'J1' && overlap(r, JOB));
    const why = s.noColor ? 'unknown' : busy ? 'busy' : m.color !== JOB.color ? 'color' : 'ok'; return { ...m, why }; });
}
const cands = (s, c) => s.judged && !s.noColor ? judge(s, c).filter((m) => m.why === 'ok') : [];
const saved = (s) => s.res.filter((r) => r.job === 'J1' && r.st === 'saved');
const status = (s, c) => !s.started ? '-' : s.noColor ? '보완 대기' : s.save === 'unknown' ? '저장 미상' : s.decision === 'ok' ? '배정 확정' : s.decision === 'no' ? '배정 보류' : !s.judged ? '대조 중' : cands(s, c).length ? '작업자 확인 대기' : '후보 없음';
const open = (s, c) => s.judged && !s.noColor && !s.decision && cands(s, c).length > 0;

export const def = {
  id: 'W-073',
  ask: '빈 출력기가 두 대 있어도, 둘 다 이 작업을 맡을 수 있을까요?',
  hint: '“빨강 2시간 작업 J1 등록”을 누르면 작업 막대가 세 장비 시간표 위로 복제됩니다.',
  cond0: { bColor: '파랑' },
  conds: [{ key: 'bColor', type: 'select', label: 'B(출력기 2호)에 걸린 재료', options: [['파랑', '파랑'], ['빨강', '빨강']] }],
  metrics: [['candidates', '후보 장비', '대'], ['pick', '배정 장비', ''], ['reservations', '새 예약', '건'], ['overlaps', '시간 겹침', '건'], ['status', '지금 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '빨강 2시간 작업 J1 등록 (09~11시)' },
    { key: 'approve', role: 'human', label: (s, c) => `재료 장착·직전 예약 확인하고 ${(cands(s, c)[0] || { id: '후보' }).id}에 배정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '재료 상태가 달라 배정 보류', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '보류 풀고 다시 탐색' },
    { key: 'fill', role: 'fix', label: '작업 색상 빨강 확인해 넣기' },
    { key: 'lookup', role: 'fix', label: '작업 번호 J1로 배정 내역 조회' },
    { key: 'again', role: 'test', label: '같은 작업 J1 다시 등록' },
    { key: 'missing', role: 'test', label: '색상 칸이 빈 작업으로 바꾸기' },
    { key: 'unknown', role: 'test', label: '다음 저장 응답 끊기' },
    { key: 'edge', role: 'test', label: '확정 직전 C에 다른 예약 들어오기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, copied: false, judged: false, noColor: false, decision: null, save: null, unkNext: false, res: [{ m: 'A', job: 'J0', from: 570, to: 690, st: 'saved' }], dup: 0, log: [], clock: 8 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.started, approve: open(s, c), reject: open(s, c), revise: s.decision === 'no', fill: s.started && s.noColor, lookup: s.save === 'unknown',
      again: s.started, missing: s.judged && !s.noColor && !s.decision, unknown: open(s, c) && !s.unkNext, edge: s.judged && !s.decision && !s.res.some((r) => r.job === 'J9') })[key];
  },
  apply(s, key, c) {
    const book = (n, m) => { n.res.push({ m, job: 'J1', from: JOB.from, to: JOB.to, st: n.unkNext ? 'unknown' : 'saved' });
      if (n.unkNext) { n.unkNext = false; n.save = 'unknown'; K.log(n, '프로그램', `${m} 09~11 예약 저장 — 응답 없음`, '미상', 'J1'); } else K.log(n, '프로그램', `${m} 09~11 예약 1건 저장`, '저장', 'J1'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.copied = true; K.log(n, '프로그램', '작업 J1 등록 (빨강 · 2시간 · 09~11) → 장비 3대에 복제', '접수', 'J1'); });
      const b = K.step(a, (n) => { n.judged = true; judge(n, c).forEach((m) => K.log(n, '프로그램', `${m.id}: ${m.why === 'busy' ? '기존 예약과 겹침' : m.why === 'color' ? `재료 ${m.color} ≠ 빨강` : '색·시간 모두 맞음'}`, m.why === 'ok' ? '후보' : '제외', 'J1')); });
      const z = K.step(b, (n) => { K.log(n, '프로그램', `후보 ${cands(n, c).map((m) => m.id).join('·') || '없음'} — 작업자 확인 전 예약 0`, '대기', 'J1'); });
      const cs = cands(z, c);
      return [
        K.frame(a, '① 작업 막대가 세 장비 시간표 위에 놓였어요', '같은 09~11시 막대를 A·B·C에 하나씩 올려 놓고 비교합니다.', [['j-A', 'j-C', '같은 시간대', 'info']]),
        K.frame(b, `② A는 예약에 걸리고${c.bColor === '빨강' ? '' : ' B는 색이 달라'} 빠졌어요`, `A는 J0 예약(09:30~11:30)과 겹칩니다.${c.bColor === '빨강' ? ' B는 빨강이 걸려 있어 남습니다.' : ' B에는 파랑이 걸려 있습니다.'}`, [['r-J0', 'j-A', '시간 겹침', 'bad']]),
        K.frame(z, `③ 후보 ${cs.map((m) => m.id).join('·')} ${cs.length}대에 점선 자리`, '점선은 아직 예약이 아닙니다. 작업자가 재료 장착과 직전 예약을 보고 확정합니다.', cs.map((m) => ['j-' + m.id, 'gate', '작업자 확인', 'wait'])),
      ];
    }
    if (key === 'approve') { const m = cands(s, c)[0].id;
      const a = K.step(s, (n) => { n.decision = 'ok'; n.pick = m; K.log(n, '사람', `작업자: ${m} 빨강 장착·직전 예약 확인 → 배정`, '확인', 'J1'); book(n, m); });
      return [K.frame(a, a.save === 'unknown' ? '저장했는지 알 수 없어요' : `${m}에 09~11 한 칸으로 고정`, a.save === 'unknown' ? '다시 저장하면 같은 시간에 두 번 들어갈 수 있습니다. 먼저 작업 번호로 조회합니다.' : `예약 1건, 같은 장비에 시간 겹침 0건입니다.`, [['j-' + m, 'gate', a.save === 'unknown' ? '결과 미상' : '확정', a.save === 'unknown' ? 'stop' : 'ok']])]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '작업자: 재료 장착 상태가 달라 배정 보류', '반려', 'J1'); }), '배정 보류 — 새 예약 0건', '후보는 점선으로 남고 시간표에는 아무것도 들어가지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '보류 해제 → 최신 시간표로 다시 탐색', '대기', 'J1'); }), '다시 탐색했어요', `후보 ${cands({ ...s, decision: null }, c).length}대. 앞선 보류 결정은 다시 쓰지 않습니다.`)];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '작업 J1 다시 등록됨 → 같은 번호라 기존 작업에 묶음', '제외', 'J1'); }), '같은 작업 J1이 또 왔어요', `작업은 1건, 예약 ${saved(s).length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noColor = true; K.log(n, '프로그램', '작업 색상 빈칸 → 장비 비교 멈춤 · 보완 대기', '보류', 'J1'); }), '작업 색상이 비었어요', '색을 모르면 어느 장비도 “맞음”으로 보지 않습니다. 후보 0대, 보완 대기.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noColor = false; K.log(n, '사람', '작업 색상 빨강 확인 입력', '보완', 'J1'); }), '색상을 넣고 다시 비교했어요', `후보 ${cands({ ...s, noColor: false }, c).length}대.`)];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 저장 응답이 끊깁니다', '배정을 확정하면 저장됐는지 모르는 상태가 됩니다.')];
    if (key === 'lookup') { const m = s.pick;
      const a = K.step(s, (n) => { n.res = n.res.filter((r) => !(r.job === 'J1' && r.st === 'unknown')); n.save = null; K.log(n, '프로그램', 'J1 배정 내역 조회 → 저장 기록 없음', '조회', 'J1');
        const free = !resOf(n, m).some((r) => overlap(r, JOB)); K.log(n, '프로그램', `${m} 09~11 빈 시간만 다시 탐색 → ${free ? '비어 있음' : '막힘'}`, '탐색', 'J1'); if (free) book(n, m); else n.decision = null; });
      return [K.frame(a, `조회 뒤 ${m}에 한 번만 저장했어요`, `내역이 없음을 확인한 뒤에만 저장했습니다. 예약 ${saved(a).length}건, 겹침 0건.`, [['j-' + m, 'gate', '조회 후 저장', 'ok']])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.res.push({ m: 'C', job: 'J9', from: 600, to: 720, st: 'saved' }); K.log(n, '프로그램', 'C에 J9 예약(10:00~12:00) 들어옴 → 다시 대조', '대조', 'J1'); });
      const cs = cands(a, c); return [K.frame(a, cs.length ? `C가 막혀 후보 ${cs.map((m) => m.id).join('·')} ${cs.length}대` : 'C도 막혀 후보 0대', cs.length ? '남은 장비로만 배정합니다.' : '세 장비 모두 안 됩니다. 새 예약 0건, 시간을 바꿀지 사람이 정합니다.', [['r-J9', 'j-C', '시간 겹침', 'bad']])]; }
    return [];
  },
  facts(s, c) {
    const ov = MACH(c).reduce((t, m) => { const rs = s.res.filter((r) => r.m === m.id && r.st === 'saved'); let k = 0; rs.forEach((r, i) => rs.slice(i + 1).forEach((q) => { if (overlap(r, q)) k++; })); return t + k; }, 0);
    return { candidates: cands(s, c).length, pick: saved(s).length ? s.pick : '-', reservations: saved(s).length, overlaps: ov, jobs: s.started ? 1 : 0, status: status(s, c) };
  },
  observe(s, c) {
    if (!s.started) return '작업 J1이 등록되기 전입니다.'; const st = status(s, c);
    if (st === '보완 대기') return '작업 색상이 비어 장비를 고르지 않았습니다.';
    return `후보 ${cands(s, c).map((m) => m.id).join('·') || '없음'}, 새 예약 ${saved(s).length}건, 상태 ${st}.`;
  },
  render(s, c) {
    const J = judge(s, c), cs = cands(s, c);
    const bar = (m) => { const r = s.res.find((x) => x.job === 'J1' && x.m === m.id);
      if (r) return { fid: 'j-' + m.id, from: JOB.from, to: JOB.to, text: r.st === 'saved' ? 'J1 확정' : 'J1 저장 미상', tone: r.st === 'saved' ? 'ok' : 'stop' };
      const w = s.judged ? m.why : 'wait'; return { fid: 'j-' + m.id, from: JOB.from, to: JOB.to, dashed: true, text: { wait: 'J1 비교', busy: '예약과 겹침', color: '색 다름', ok: s.decision === 'ok' ? 'J1 안 씀' : 'J1 후보', unknown: '색 확인 필요' }[w], tone: { wait: 'wait', busy: 'bad', color: 'dim', ok: s.decision === 'ok' ? 'dim' : 'wait', unknown: 'stop' }[w] }; };
    const rows = [{ label: '새 작업', bars: s.copied ? [] : [{ fid: 'j-B', from: JOB.from, to: JOB.to, text: 'J1 빨강 2시간', tone: 'wait', dashed: true }] },
      ...MACH(c).map((m) => ({ label: `${m.id} ${m.no} ${m.color}`, bars: [...s.res.filter((r) => r.m === m.id && r.job !== 'J1').map((r) => ({ fid: 'r-' + r.job, from: r.from, to: r.to, text: `${r.job} 예약`, tone: 'info' })), ...(s.copied ? [bar(m)] : [])] }))];
    const tl = K.timeline({ start: 480, end: 780, tick: 60, cap: '출력 장비 시간표 08~13시', rows });
    const card = K.doc({ fid: 'job', title: '출력 작업 J1', tag: s.noColor ? '색상 빈칸' : '등록', tone: s.noColor ? 'stop' : '', lines: [['색상', s.noColor ? '' : '빨강', s.noColor ? 'miss' : ''], ['시간', '2시간'], ['희망', '09:00~11:00']], foot: s.dup ? `같은 작업 ${s.dup}번 더 → 한 건` : '' });
    const tbl = K.table({ cap: '장비 대조', cols: ['장비', '재료', '판정'], rows: J.map((m) => { const ch = !s.judged ? ['대조 전', 'info'] : { busy: ['예약 겹침', 'bad'], color: ['색 다름', 'dim'], ok: ['후보', 'ok'], unknown: ['색 확인', 'stop'] }[m.why]; return { tone: s.judged && m.why !== 'ok' ? ch[1] : '', cells: [`${m.id} ${m.no}`, m.color, K.h(K.chip(ch[0], ch[1]))] }; }) });
    const g = K.gate({ who: '작업자', state: !s.judged || s.noColor || (!cs.length && !s.decision) ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: s.decision === 'ok' ? `${s.pick} 배정 · 실제 장비 명령 0건` : !cs.length && s.judged ? '후보 없음 — 배정할 장비 없음' : '재료 장착과 직전 예약 확인' });
    return K.rowsOf(tl, K.cols(K.rowsOf(card, s.unkNext ? K.note('시험 중: 다음 저장 응답 끊김', 'stop') : ''), tbl, g));
  },
  manual() { return { before: [{ n: 3, what: '장비마다 걸린 재료 보러 가기' }, { n: 3, what: '장비마다 예약표 확인' }, { n: 1, what: '빈 시간 손으로 맞춰 보기' }, { n: 1, what: '예약표에 적기' }], after: [{ n: 1, what: '후보 장비의 재료 장착·직전 예약 확인하고 배정' }], note: '교육용 가정: 색·시간 대조와 후보 고르기, 예약 저장은 프로그램이, 사람은 현장 확인 한 번만 합니다.' }; },
};
