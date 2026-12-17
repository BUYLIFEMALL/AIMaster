// W-015 강사별 일정 변경 안내 — 1~3교시 담당 A·B·C 중 2교시만 201호 → 301호 → 바뀐 회차의 강사 B에게만 승인 뒤 가상 안내 1통
import * as K from '../kit.js';

const OLD = [{ p: 1, t: 'A', room: '101호' }, { p: 2, t: 'B', room: '201호' }, { p: 3, t: 'C', room: '202호' }];
// 순수 계산: 이전·새 시간표를 같은 교시끼리 맞춰 장소가 달라진 회차만 고른다. 새 장소가 빈 회차는 변경으로도 유지로도 보지 않는다.
function calc(s, c) {
  const rows = OLD.map((o) => ({ ...o, nu: o.p === 2 ? (s.noRoom ? null : s.reverted ? o.room : '301호') : o.p === 3 && c.p3 ? '302호' : o.room }));
  const changed = rows.filter((r) => r.nu != null && r.nu !== r.room);
  return { rows, changed, hold: rows.filter((r) => r.nu == null), targets: changed.map((r) => r.t) };
}
const stOf = (s, t) => (s.out[t] ? s.out[t].st : 'ready');
function phase(s, c) {
  if (!s.started) return 'ready'; if (s.stage < 3) return 'prep';
  const r = calc(s, c), sts = r.targets.map((t) => stOf(s, t));
  return sts.includes('unknown') ? 'unknown' : sts.includes('failed') ? 'failed' : s.rejected ? 'rejected' : r.hold.length ? 'need' : !r.targets.length ? 'clean' : sts.every((x) => x === 'sent') ? 'done' : 'review';
}
const sentN = (s) => Object.values(s.out).filter((o) => o.st === 'sent').length;

export const def = {
  id: 'W-015',
  ask: '2교시 강의실만 바뀌었는데, 강사 세 명 모두에게 다시 알려야 할까요?',
  hint: '“일정 변경 접수하기”를 누르면 이전 시간표와 새 시간표가 나란히 펼쳐집니다.',
  cond0: { p3: false },
  conds: [{ key: 'p3', type: 'toggle', label: '3교시도 장소 변경 (202호 → 302호)' }],
  metrics: [['changes', '변경 회차', '회차'], ['targets', '안내 대상', '명'], ['sent', '가상 안내', '통'], ['others', '변경 없는 강사 안내', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '일정 변경 접수하기 (2교시 장소)' },
    { key: 'approve', role: 'human', label: (s, c) => `담당 강사 ${calc(s, c).targets.join('·')}와 변경 장소 확인하고 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '담당 강사가 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '시간표를 다시 비교해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 새 장소 확인해 넣기' },
    { key: 'lookup', role: 'fix', label: '회차·변경판·강사별 전송 기록 조회' },
    { key: 'retry', role: 'fix', label: '미전송이 확인된 안내만 다시 보내기' },
    { key: 'again', role: 'test', label: '같은 변경 한 번 더 접수하기' },
    { key: 'missing', role: 'test', label: '2교시 새 장소 칸 비우기' },
    { key: 'unknown', role: 'test', label: '다음 발송에서 응답 끊기' },
    { key: 'edge', role: 'test', label: '발송 전에 2교시를 201호로 되돌리기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, ver: 1, noRoom: false, reverted: false, rejected: false, unkNext: false, out: {}, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noRoom, lookup: p === 'unknown', retry: p === 'failed',
      again: s.started, missing: p === 'review' && !s.noRoom && !s.reverted, unknown: p === 'review' && !s.unkNext, edge: p === 'review' && !s.reverted })[key];
  },
  apply(s, key, c) {
    const say = (r) => r.changed.map((x) => `${x.p}교시 ${x.room}→${x.nu}`).join(', ') || '없음';
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `일정 변경판 v${n.ver} 접수 · 이전 시간표와 교시별로 줄 맞춤`, '접수', 'v' + n.ver); });
      const r = calc(a, c);
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', `교시별 대조 → 변경 ${r.changed.length}회차 (${say(r)})`, '대조', 'v' + n.ver); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', r.targets.length ? `바뀐 회차 담당 ${r.targets.join('·')}에게만 안내 ${r.targets.length}통 준비 · 승인 대기` : '변경 없음 → 준비한 안내 0통', '대기', 'v' + n.ver); });
      const keep = OLD.filter((o) => !r.targets.includes(o.t)).map((o) => o.t).join('·');
      return [
        K.frame(a, '① 이전·새 시간표가 나란히 펼쳐졌어요', '같은 교시끼리 줄을 맞춰 놓았습니다. 아직 무엇이 바뀌었는지 보기 전입니다.'),
        K.frame(b, `② 장소가 바뀐 회차는 ${r.changed.length}개`, r.changed.length ? `${say(r)}. 나머지 교시는 그대로입니다.` : '달라진 칸이 없습니다.', r.changed.map((x) => ['o-' + x.p, 'n-' + x.p, `${x.room} → ${x.nu}`, 'wait'])),
        K.frame(z, r.targets.length ? `③ ${r.targets.join('·')}의 이름표에만 변경 문안이 붙었어요` : '③ 붙일 문안이 없어요 — 안내 0통', r.targets.length ? `${keep} 강사에게는 안내를 만들지 않습니다. 담당자가 승인해야 나갑니다.` : '변경이 없으면 아무에게도 보내지 않습니다.', r.changed.map((x) => ['n-' + x.p, 't-' + x.t, `담당 ${x.t}`, 'wait'])),
      ];
    }
    const send = (n, list) => list.forEach((t, i) => { const o = n.out[t] || (n.out[t] = { st: 'ready', tries: 0 }); o.tries++;
      if (n.unkNext && i === list.length - 1) { n.unkNext = false; o.st = 'unknown'; K.log(n, '프로그램', `${t} 강사 안내 전송 — 응답 없음`, '미상', t); } else { o.st = 'sent'; K.log(n, '프로그램', `${t} 강사에게 가상 안내 1통 (변경판 v${n.ver})`, '성공', t); } });
    const r = calc(s, c);
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `담당 강사 ${r.targets.join('·')} · 변경 장소 확인 → 승인`, '승인', 'v' + n.ver); });
      const b = K.step(a, (n) => send(n, r.targets.filter((t) => stOf(n, t) !== 'sent')));
      return [K.frame(a, '승인 — 관문이 열렸어요', '승인은 이 변경판에만 유효합니다.'), K.frame(b, phase(b, c) === 'unknown' ? '보냈는지 알 수 없는 안내가 있어요' : `가상 안내 ${sentN(b)}통이 나갔어요`, phase(b, c) === 'unknown' ? '다시 보내기 전에 전송 기록부터 조회합니다.' : '변경 없는 회차의 강사에게 간 안내는 0건입니다. 실제 전송도 0건입니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '담당 강사 확인 필요 — 반려', '반려', 'v' + n.ver); }), '반려 — 나간 안내 0통', '이름표와 변경 문안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '두 시간표를 다시 비교 → 승인 재요청(이전 승인 없음)', '대기', 'v' + n.ver); }), '다시 승인 대기', '반려 전 승인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 변경판 v${n.ver} 다시 접수 → 이미 처리한 판 · 새 안내 0통`, '제외', 'v' + n.ver); }), '같은 변경이 또 접수됐어요', `변경판 번호가 같습니다. 가상 안내는 ${sentN(s)}통 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noRoom = true; K.log(n, '프로그램', '2교시 새 장소 빈칸 → 보완 대기(변경으로도 유지로도 보지 않음)', '보류', 'v' + n.ver); }), '2교시 새 장소가 비어 있어요', '어디로 바뀌는지 모르는 채로 안내를 만들지 않습니다. B 강사 안내는 보완 뒤에 준비합니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noRoom = false; K.log(n, '사람', '2교시 새 장소 301호 확인해 입력', '보완', 'v' + n.ver); }), '새 장소를 받아 다시 비교했어요', '보완된 회차만 다시 대조합니다.')];
    if (key === 'edge') { const a = K.step(s, (n) => { n.reverted = true; n.noRoom = false; n.ver++; K.log(n, '프로그램', `변경판 v${n.ver}: 2교시 201호로 되돌림 → 다시 대조`, '대조', 'v' + n.ver); }); const v = calc(a, c);
      return [K.frame(K.step(a, (n) => { K.log(n, '프로그램', `변경 ${v.changed.length}회차 · 준비한 안내 ${v.targets.length}통`, v.targets.length ? '대기' : '취소', 'v' + n.ver); }), `2교시를 되돌렸어요 — 변경 ${v.changed.length}건, 안내 ${v.targets.length}건`, '이전 시간표와 같아진 회차의 안내는 거둡니다. 보내기 전이라 나간 것은 없습니다.')]; }
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 발송에서 응답이 끊깁니다', '승인한 뒤 마지막 안내의 결과가 “미상”이 됩니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { for (const [t, o] of Object.entries(n.out)) if (o.st === 'unknown') { o.st = 'failed'; K.log(n, '프로그램', `전송 기록 조회(${r.rows.find((x) => x.t === t).p}교시 · v${n.ver} · ${t}) → 미전송 확인`, '실패 확정', t); } }), '기록을 조회하니 “미전송”이었어요', '확인 전에는 다시 보내지 않았습니다. 이미 간 안내는 그대로 둡니다.')];
    if (key === 'retry') { const b = K.step(s, (n) => send(n, r.targets.filter((t) => stOf(n, t) === 'failed'))); return [K.frame(b, '미전송이 확인된 안내만 다시 보냈어요', `가상 안내는 모두 합쳐 ${sentN(b)}통입니다. 한 사람에게 두 번 가지 않았습니다.`)]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), got = (t) => (stOf(s, t) === 'sent' ? 1 : 0);
    return { changes: s.stage >= 2 ? r.changed.length : 0, targets: s.stage >= 3 ? r.targets.length : 0, sent: sentN(s), toA: got('A'), toB: got('B'), toC: got('C'), others: OLD.filter((o) => !r.targets.includes(o.t)).reduce((n, o) => n + got(o.t), 0), hold: s.stage >= 3 ? r.hold.length : 0,
      tries: Object.values(s.out).reduce((n, o) => n + o.tries, 0), ver: s.ver, phase: p, status: { ready: '-', prep: '비교 중', review: '승인 대기', need: '보완 대기', clean: '안내 없음', rejected: '반려', unknown: '결과 미상', failed: '미전송 확인', done: '안내 완료' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '일정 변경이 접수되기 전입니다.';
    return `변경 ${f.changes}회차, 안내 대상 ${f.targets}명, 가상 안내 ${f.sent}통${f.hold ? `, 보완 대기 ${f.hold}회차` : ''}. ${f.status}. 변경 없는 강사에게 간 안내 ${f.others}건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 1;
    const old = K.table({ cap: '이전 시간표', cols: ['교시', '강사', '장소'], rows: OLD.map((o) => ({ ln: 'o-' + o.p, cells: [o.p + '교시', o.t, o.room] })) });
    const nu = K.table({ cap: `새 시간표 · 변경판 v${s.ver}`, cols: ['교시', '장소', '비교'], empty: '새 시간표 도착 전', rows: !on ? [] : r.rows.map((x) => { const ch = x.nu != null && x.nu !== x.room;
      return { ln: 'n-' + x.p, tone: s.stage < 2 ? '' : x.nu == null ? 'stop' : ch ? 'wait' : '', cells: [x.p + '교시', x.nu == null ? '빈칸' : x.nu, K.h(s.stage < 2 ? K.chip('대조 전', 'dim') : x.nu == null ? K.chip('보완 대기', 'stop') : ch ? K.chip('바뀜', 'wait') : K.chip('그대로', 'dim'))] }; }) });
    const row = (t) => r.changed.find((x) => x.t === t), ready = (t) => s.stage >= 3 && r.targets.includes(t);
    const names = K.tray('강사 이름표', OLD.filter((o) => !ready(o.t)).map((o) => K.tag({ fid: 't-' + o.t, text: o.t + ' 강사', sub: s.stage >= 3 ? (r.hold.some((x) => x.t === o.t) ? '장소 확인 중' : '변경 없음 · 안내 0') : o.p + '교시 담당', tone: s.stage >= 3 ? (r.hold.some((x) => x.t === o.t) ? 'stop' : 'dim') : '' })).join(''), { row: true, empty: '모두 안내 대상' });
    const env = (t) => { const st = stOf(s, t); return K.env({ fid: 't-' + t, to: t + ' 강사', sub: st === 'ready' ? `${row(t).p}교시 ${row(t).nu}` : { sent: '도착', unknown: '결과 미상', failed: '미전송' }[st], tone: { ready: p === 'rejected' ? 'bad' : 'wait', sent: 'ok', unknown: 'stop', failed: 'bad' }[st] }); };
    const wait = OLD.map((o) => o.t).filter((t) => ready(t) && stOf(s, t) !== 'sent'), done = OLD.map((o) => o.t).filter((t) => ready(t) && stOf(s, t) === 'sent');
    const q = K.tray('변경 문안 붙인 안내', wait.map(env).join(''), { id: 'q', count: wait.length, unit: '통', row: true, empty: s.stage >= 3 ? '보낼 안내 없음' : '아직 없음' });
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', review: 'wait', need: 'off', clean: 'off', rejected: 'no', unknown: 'ok', failed: 'ok', done: 'ok' }[p], label: { review: '해당 교시 담당 강사와 변경 장소 검토', need: '새 장소를 채운 뒤 검토', clean: '변경 0건 — 승인할 안내 없음', rejected: '반려 — 나간 안내 0통', unknown: '승인됨 — 전송 결과 조회 필요', failed: '승인됨 — 미전송분만 다시 보내기', done: '승인됨 · 실제 전송 0건(가상)' }[p] });
    const inbox = K.tray('가상 수신함', done.map(env).join(''), { count: done.length, unit: '통', row: true, tone: done.length ? 'ok' : '', empty: '도착한 안내 없음' });
    return K.cols(K.rowsOf(old, names), nu, K.rowsOf(q, g, inbox, s.dup ? K.note(`같은 변경판 ${s.dup}번 더 접수 → 새 안내 0통`) : '', s.unkNext ? K.note('시험 중: 다음 발송에서 응답 끊김', 'stop') : ''));
  },
  manual(c) { const n = c.p3 ? 2 : 1; return { before: [{ n: 3, what: '이전·새 시간표를 교시마다 눈으로 비교' }, { n: 1, what: '바뀐 교시의 담당 강사 찾기' }, { n, what: '강사별로 안내 문자 쓰기' }, { n, what: '한 명씩 보내기' }], after: [{ n: 1, what: '담당 강사와 변경 장소 확인 뒤 승인' }], note: '교육용 가정: 시간표 비교와 대상 고르기는 프로그램이 하고, 사람은 담당 강사와 장소를 한 번 확인해 승인합니다.' }; },
};
