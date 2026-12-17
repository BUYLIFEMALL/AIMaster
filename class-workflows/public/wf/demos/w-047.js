// W-047 상담 단계별 지연 건 찾기 — 견적 뒤 응답 대기 A 10일 · B 9일(다음 달 연락 요청) · C 7일, 기준 7일 초과 → 후보 A 1 · 보류 B 1 · 미초과 C 1 · 발송 0
// 설계
// (가) 작업물: 고객 행 A·B·C(fid c-X · 대기 목록 표 → 후속 연락판 표찰) · 대기 일수 자(시간선 막대) · 기준선 막대 · B의 연락 금지 띠
//      · 후속 연락판 · 고객 D(활동일 빈칸, 누락 시험)
// (나) 장면 ① 점검일 08:00, 마지막 활동일부터 오늘까지 고객별 가로 자가 늘어남(10·9·7일)
//      장면 ② 기준선 7일을 넘은 A·B에 “기준 초과” 칩, B 행에 “다음 달까지 금지” 띠가 겹쳐 보류(thr → c-B 선)
//      장면 ③ A 행이 대기 목록에서 후속 연락판으로 옮겨지고 C는 “기준과 같음”으로 남음 → 사람이 후보 채택(발송은 0)
// (다) conds.thr 6 → C(7일)도 초과 → A·C 두 건 후보, B는 여전히 보류
// (라) 기본 → 후보 1, 보류 1, 미초과 1, 발송 0, 채택 1 · 조건 6 → 후보 2 · 중복 → 1 그대로 · 누락(D 활동일 빈칸) → 미정 1
//      반려 → 채택 0 · 실패 fail→start(A 활동일 못 읽음) → 미정 1, 후보 0 → retry(기록 복구·다시 정렬) → 후보 1 · 예외 A 오늘 회신 → 후보 0
import * as K from '../kit.js';

const BASE = { A: 10, B: 9, C: 7 };
const cust = (s) => ['A', 'B', 'C'].concat(s.hasD ? ['D'] : []);
const daysOf = (s, id) => id === 'D' ? s.dDays : id === 'A' && s.readFail ? null : id === 'A' && s.replied ? 0 : BASE[id];
function stOf(s, c, id) { const d = daysOf(s, id); if (d == null) return 'undet'; if (d <= c.thr) return 'notover'; return id === 'B' ? 'hold' : 'cand'; }
const list = (s, c, st) => cust(s).filter((id) => stOf(s, c, id) === st);
const phase = (s, c) => !s.started ? 'ready' : s.rej ? 'rejected' : s.readFail ? 'failed' : !s.moved ? 'sorting' : s.adopted ? 'done' : list(s, c, 'cand').length ? 'review' : 'empty';
const WHY = { cand: ['후속 연락 후보', 'wait'], hold: ['연락 보류(다음 달)', 'stop'], notover: ['기한 미초과', 'info'], undet: ['지연 일수 미정', 'bad'] };

export const def = {
  id: 'W-047',
  ask: '답이 없는 지 오래된 고객, 전부 다시 연락해도 될까요?',
  hint: '“오늘 아침 지연 점검 돌리기”를 누르면 고객마다 대기 일수 자가 늘어납니다.',
  cond0: { thr: 7 },
  conds: [{ key: 'thr', type: 'range', label: '지연 기준(이 일수 초과)', min: 3, max: 12, step: 1, unit: '일' }],
  metrics: [['cand', '연락 후보', '건'], ['hold', '연락 보류', '건'], ['notOver', '기한 미초과', '건'], ['undetermined', '일수 미정', '건'], ['sent', '발송', '건']],
  actions: [
    { key: 'start', role: 'event', label: '오늘 아침 지연 점검 돌리기' },
    { key: 'approve', role: 'human', label: '보류 사유 보고 후보 채택(연락은 직접)', tone: 'ok' },
    { key: 'reject', role: 'human', label: '후보 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '후보를 다시 정리해 올리기' },
    { key: 'fill', role: 'fix', label: 'D 마지막 활동일(8일 전) 넣기' },
    { key: 'retry', role: 'fix', label: '활동 기록 복구 뒤 다시 정렬' },
    { key: 'again', role: 'test', label: '같은 점검 다시 돌리기' },
    { key: 'missing', role: 'test', label: '활동일이 빈 고객 D 넣기' },
    { key: 'fail', role: 'test', label: '다음 점검에서 A 활동일 못 읽게 하기' },
    { key: 'edge', role: 'test', label: 'A에게서 오늘 회신 받기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, measured: false, compared: false, moved: false, readFail: false, failNext: false, hasD: false, dDays: null, replied: false, adopted: false, rej: false, dup: 0, log: [], clock: 480 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review' || p === 'done', revise: p === 'rejected', fill: s.hasD && s.dDays == null, retry: p === 'failed',
      again: s.started, missing: s.started && !s.hasD, fail: p === 'ready' && !s.failNext, edge: s.started && !s.replied && !s.readFail })[key];
  },
  apply(s, key, c) {
    const sortLog = (n) => cust(n).forEach((id) => { const st = stOf(n, c, id), d = daysOf(n, id); K.log(n, '프로그램', `고객 ${id} ${d == null ? '활동일 없음' : d + '일'} → ${WHY[st][0]}`, st === 'cand' ? '후보' : st === 'undet' ? '미정' : '제외', id); });
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.measured = true; if (n.failNext) { n.readFail = true; n.failNext = false; } K.log(n, '프로그램', `점검일 08:00 · 마지막 활동일부터 오늘까지 계산${n.readFail ? ' · A 기록 읽기 실패' : ''}`, n.readFail ? '실패' : '계산'); });
      const b = K.step(a, (n) => { n.compared = true; K.log(n, '프로그램', `기준 ${c.thr}일 초과 대조 · B 연락 금지 기간(다음 달) 겹침`, '대조', 'B'); });
      const z = K.step(b, (n) => { n.moved = true; sortLog(n); K.log(n, '프로그램', '후속 연락판 작성 · 발송 0건', '대기'); });
      const over = cust(b).filter((id) => daysOf(b, id) > c.thr);
      return [
        K.frame(a, a.readFail ? '① A의 활동일을 읽지 못했어요' : '① 고객마다 마지막 활동일부터 오늘까지 자가 늘어나요', a.readFail ? 'A의 지연 일수는 “미정”으로 둡니다. 0일로 치지 않습니다.' : '단계별 대기 일수를 프로그램이 셉니다.'),
        K.frame(b, `② 기준선 ${c.thr}일을 넘은 건 ${over.join('·') || '없음'}`, '넘었어도 B에는 “다음 달 연락 요청” 띠가 겹쳐 있어 뺍니다.', [['thr', 'c-B', '금지 기간 겹침', 'stop']]),
        K.frame(z, list(z, c, 'cand').length ? `③ ${list(z, c, 'cand').join('·')}만 후속 연락판으로 넘어갔어요` : '③ 연락할 후보가 없어요', `${list(z, c, 'notover').map((id) => `${id}는 ${daysOf(z, id) === c.thr ? '기준과 같음' : '기준 안'}`).join(', ') || '기한 안인 건 없음'}. 연락은 사람이 정하며 발송은 0건입니다.`, list(z, c, 'cand').length ? [['board', 'gate', '채택 전 연락 0건', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopted = true; K.log(n, '사람', `보류 사유 확인 → 후보 ${list(n, c, 'cand').join('·')} 채택(연락은 직접)`, '채택'); }), '후보를 채택했어요', '프로그램은 연락하지 않습니다. 발송 0건.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopted = false; n.rej = true; K.log(n, '사람', '후보 채택 취소', '반려'); }), '채택 취소 — 연락판은 보존', '후보 목록은 지우지 않고 남깁니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rej = false; K.log(n, '프로그램', '후보 다시 정리 — 이전 채택은 쓰지 않음', '대기'); }), '다시 검토 대기', '새로 채택받아야 합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 점검일 재실행 → 같은 고객 번호 → 연락판 그대로', '제외'); }), '같은 점검이 또 돌았어요', `후보는 ${list(s, c, 'cand').length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.hasD = true; K.log(n, '프로그램', '고객 D 마지막 활동일 빈칸 → 지연 일수 미정', '보류', 'D'); }), '활동일이 빈 고객 D', '모르는 일수를 짐작하지 않고 미정으로 둡니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.dDays = 8; n.adopted = false; K.log(n, '사람', '고객 D 활동일 8일 전 입력', '보완', 'D'); K.log(n, '프로그램', `고객 D 8일 → ${WHY[stOf(n, c, 'D')][0]}`, '대조', 'D'); }), 'D를 채워 다시 정렬했어요', '후보가 바뀌면 채택을 다시 받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 점검에서 A 기록을 못 읽어요', 'A의 지연 일수가 미정이 됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.readFail = false; K.log(n, '프로그램', 'A 활동 기록 복구 → 10일', '복구', 'A'); sortLog(n); }), '기록을 복구해 다시 정렬했어요', '다른 고객의 결과는 그대로이고 A만 다시 자리를 찾습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.replied = true; n.adopted = false; K.log(n, '프로그램', '고객 A 오늘 회신 → 대기 0일 → 후보에서 빠짐', '제외', 'A'); }), 'A가 오늘 답장을 보냈어요', '대기 일수가 0일이 되어 연락 후보가 0건입니다.')];
    return [];
  },
  facts(s, c) {
    const n = (st) => s.moved ? list(s, c, st).length : 0;
    return { cand: n('cand'), hold: n('hold'), notOver: n('notover'), undetermined: s.measured ? list(s, c, 'undet').length : 0, sent: 0, adopted: s.adopted ? 1 : 0, dup: s.dup, phase: phase(s, c) };
  },
  observe(s, c) {
    const p = phase(s, c), f = def.facts(s, c);
    if (p === 'ready') return '점검이 돌기 전입니다.';
    if (p === 'sorting') return '대기 일수를 재고 기준과 대조하는 중입니다. 발송 0건.';
    if (p === 'failed') return `지연 일수 미정 ${f.undetermined}건. 기록 복구 전에는 후보를 정하지 않습니다.`;
    if (p === 'rejected') return '채택 취소. 연락판은 남아 있고 발송은 0건입니다.';
    return `후보 ${f.cand}건, 연락 보류 ${f.hold}건, 기한 미초과 ${f.notOver}건, 발송 0건${f.adopted ? ' · 채택됨' : ''}.`;
  },
  render(s, c) {
    const p = phase(s, c), ids = cust(s);
    const rows = [{ label: `기준 ${c.thr}일`, bars: [{ ln: 'thr', from: -c.thr, to: 0, text: `${c.thr}일 이내`, tone: 'info', dashed: true }] }].concat(ids.map((id) => {
      const d = daysOf(s, id), st = stOf(s, c, id), bars = [];
      if (s.measured && d != null) bars.push({ from: -d, to: d === 0 ? 0.3 : 0, text: d === 0 ? '오늘 회신' : `${d}일`, tone: !s.compared ? 'info' : st === 'cand' ? 'wait' : st === 'hold' ? 'stop' : 'ok' });
      if (s.measured && d == null) bars.push({ from: -12, to: 0, text: '활동일 미정', tone: 'bad', dashed: true });
      if (s.compared && id === 'B') bars.push({ from: -2.5, to: 0, text: '다음 달까지 금지', tone: 'stop', dashed: true });
      return { label: '고객 ' + id, bars };
    }));
    const ruler = K.timeline({ cap: '대기 일수 자', start: -12, end: 0, tick: 2, fmt: (m) => m === 0 ? '오늘' : `${-m}일 전`, rows });
    const moved = (id) => s.moved && stOf(s, c, id) === 'cand';
    const tbl = K.table({ cap: '응답 대기 목록', cols: ['고객', '대기', '상태'], rows: ids.filter((id) => !moved(id)).map((id) => { const d = daysOf(s, id), st = stOf(s, c, id);
      return { fid: 'c-' + id, tone: s.compared && st !== 'cand' ? WHY[st][1] : '', cells: [id, d == null ? '미정' : d + '일', K.h(!s.compared && d != null ? K.chip(s.measured ? '측정됨' : '점검 전', 'info') : st === 'notover' && d === c.thr ? K.chip('기준과 같음', 'info') : st === 'cand' ? K.chip('기준 초과', 'wait') : K.chip(WHY[st][0], WHY[st][1]))] }; }) });
    const board = K.tray('후속 연락판', ids.filter(moved).map((id) => K.tag({ fid: 'c-' + id, text: '고객 ' + id, sub: `${daysOf(s, id)}일 · ${s.adopted ? '채택 · 연락은 직접' : '채택 대기'}`, tone: s.adopted ? 'ok' : 'wait' })).join(''), { id: 'board', count: ids.filter(moved).length, row: true, empty: s.moved ? '후보 0건' : '정렬 전' });
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: p === 'review' ? '보류 사유와 실제 연락 여부 결정' : p === 'failed' ? '기록 복구 먼저' : undefined });
    return K.cols(ruler, tbl, K.rowsOf(board, g, K.big('발송', '0건', 'ok'), s.dup ? K.note(`같은 점검 ${s.dup}번 더 → 연락판 그대로`) : '', s.failNext ? K.note('시험 중: 다음 점검에서 A 기록 못 읽음', 'stop') : ''));
  },
  manual() { return { before: [{ n: 3, what: '고객별 마지막 연락일 찾아보기' }, { n: 3, what: '오늘까지 며칠인지 세기' }, { n: 1, what: '연락 금지 메모 확인' }, { n: 1, what: '연락할 목록 적기' }], after: [{ n: 1, what: '보류 사유 보고 후보 채택' }], note: '교육용 가정: 일수 계산과 보류 제외는 프로그램이 합니다. 사람은 후보 채택과 실제 연락을 정합니다.' }; },
};
