// W-076 제작 납기 가능성 확인 — 대기 0 · 출력 5 · 검수 1 · 포장 1 = 7시간, 허용 6시간 → 1시간 초과, 7시간 후 인도로 재협의
// (가) 작업물: 공정 카드(출력 5시간 pr1 · 검수 st-ins · 포장 st-pack) · 시간축(주문 0시) · 인도 기준선 막대 limit · 공정 칸(출력 1시간 5칸 pr1~pr5 → 검수 → 포장, 앞이 끝나야 뒤가 붙음) · 초과 구간 · 제안 막대 prop · 작업자 관문
// (나) ① 시간축에 주문 0시와 허용 6시간 기준선 limit 을 세움 ② 공정 카드 pr1·st-ins·st-pack 이 시간축으로 이동해 출력 5칸 뒤로 검수·포장 1칸씩 차례로 붙음 ③ 마지막 포장 칸이 빨강(기한선 넘음) + 제안 막대 prop “7시간 후 인도” 펼침
// (다) conds.allow: 허용 7시간 → 추가 여유 0시간, 기한 충족 · edge: 앞 작업이 밀려 대기 2시간 → 총 9시간, 초과 3시간
// (라) 기본 start → 7·1·재협의·제안 7 · 조건 7 → 초과 0·여유 0·충족 · 중복 again → 요청 1 · 누락(검수 시간 빈칸) → 보완 대기 · 반려 → declined·등록 0 · 실패 fail→start 장비 일정 조회 실패 잠정 보류 → retry 최신 대기열(대기 1시간)로 다시 계산 8·2 · 예외 edge → 9·3
import * as K from '../kit.js';

const PRINT = 5, INS = 1, PACK = 1, H = 60;
// 순수 계산: 대기 → 출력 → 검수 → 포장을 차례로 이어 완료 시각을 구하고 허용 시간과 비교
function calc(s, c) {
  if (s.noIns || s.queueUnknown) return { total: null, why: s.noIns ? '검수 시간 빈칸' : '장비 일정 조회 실패' };
  const total = s.wait + PRINT + INS + PACK;
  return { total, over: Math.max(0, total - c.allow), margin: Math.max(0, c.allow - total), ok: total <= c.allow };
}
const status = (s, c) => { if (!s.judged) return '-'; if (s.noIns) return '보완 대기'; if (s.queueUnknown) return '잠정 보류'; return calc(s, c).ok ? '기한 충족' : '일정 재협의'; };
const open = (s, c) => s.judged && calc(s, c).total != null && !s.decision;

export const def = {
  id: 'W-076',
  ask: '출력이 5시간이면, 6시간 안에 넘길 수 있을까요?',
  hint: '“납기 요청 받기”를 누르면 시간축에 인도 기준선이 섭니다.',
  cond0: { allow: 6 },
  conds: [{ key: 'allow', type: 'range', label: '인도까지 허용 시간', min: 4, max: 10, step: 1, unit: '시간' }],
  metrics: [['total', '완료까지', '시간'], ['over', '기한 초과', '시간'], ['margin', '남는 여유', '시간'], ['propose', '제안 인도', '시간 후'], ['status', '판정', '']],
  actions: [
    { key: 'start', role: 'event', label: '납기 요청 받기 (지금부터 6시간 안)' },
    { key: 'approve', role: 'human', label: (s, c) => calc(s, c).ok ? '인도 조건 확인하고 기한 수락 결정' : `대기·인도 조건 확인하고 ${calc(s, c).total || ''}시간 후 인도로 재협의 결정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '제안 일정 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '결정 취소하고 다시 검토' },
    { key: 'fill', role: 'fix', label: '검수 시간 1시간 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '장비 일정만 다시 불러오기' },
    { key: 'again', role: 'test', label: '같은 납기 요청 다시 받기' },
    { key: 'missing', role: 'test', label: '검수 시간 칸 비우기' },
    { key: 'fail', role: 'test', label: '장비 일정 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '앞 작업이 밀려 대기 2시간 추가' },
  ],
  script: ['start'],
  init() { return { started: false, chained: false, judged: false, wait: 0, noIns: false, failNext: false, queueUnknown: false, decision: null, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.started, approve: open(s, c), reject: open(s, c), revise: s.decision != null, fill: s.judged && s.noIns, retry: s.queueUnknown,
      again: s.started, missing: s.judged && !s.noIns && !s.queueUnknown && !s.decision, fail: !s.started && !s.failNext, edge: s.judged && s.wait === 0 && !s.queueUnknown && !s.noIns && !s.decision })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { const r = calc(n, c); K.log(n, '프로그램', r.total == null ? `${r.why} → 완료 시각 계산 멈춤` : `대기 ${n.wait} + 출력 ${PRINT} + 검수 ${INS} + 포장 ${PACK} = ${r.total}시간 · 허용 ${c.allow}시간 → ${r.ok ? `여유 ${r.margin}시간` : `${r.over}시간 초과 · ${r.total}시간 후 인도 제안`}`, r.total == null ? '보류' : r.ok ? '충족' : '재협의', 'N-76'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; K.log(n, '프로그램', `납기 요청 N-76 접수 · 인도 기준선 ${c.allow}시간`, '접수', 'N-76'); if (n.failNext) { n.queueUnknown = true; n.failNext = false; K.log(n, '프로그램', '장비 일정 조회 실패 → 대기 시간 모름', '실패', 'N-76'); } });
      const b = K.step(a, (n) => { n.chained = true; K.log(n, '프로그램', '출력 끝 → 검수 → 포장 순서로 공정 칸 연결', '연결', 'N-76'); });
      const z = K.step(b, (n) => { n.judged = true; judge(n); });
      const r = calc(z, c);
      return [
        K.frame(a, `① 주문 시점과 ${c.allow}시간 인도 기준선을 세웠어요`, '시간축의 0은 지금, 점선 끝이 손님에게 넘길 시각입니다.', [['limit', 'clock', '여기까지', 'info']]),
        K.frame(b, '② 출력 5칸 뒤로 검수·포장이 차례로 붙어요', '출력만 보면 5시간이지만, 앞 칸이 끝나야 다음 칸이 시작됩니다.', [['pr5', 'st-ins', '끝나면 다음', 'info']]),
        K.frame(z, r.total == null ? '③ 시작 시점을 몰라 판정을 미뤘어요' : r.ok ? `③ ${r.total}시간 — 기한선 안에 들어와요` : `③ 마지막 칸이 기한선을 넘어 ${r.total}시간 후 인도 제안`, r.total == null ? '장비 대기열을 모르면 끝나는 시각도 모릅니다. 잠정 보류합니다.' : r.ok ? `남는 여유 ${r.margin}시간. 수락은 작업자가 결정합니다.` : `총 ${r.total}시간, ${r.over}시간 초과. 일정을 다시 협의합니다.`, r.total != null && !r.ok ? [['st-pack', 'limit', `${r.over}시간 넘음`, 'bad'], ['prop', 'gate', '재협의', 'wait']] : []),
      ];
    }
    if (key === 'approve') { const r = calc(s, c); return [K.frame(K.step(s, (n) => { n.decision = r.ok ? 'accepted' : 'renegotiate'; K.log(n, '사람', r.ok ? '작업자: 대기·인도 조건 확인 → 기한 수락 결정' : `작업자: 대기·인도 조건 확인 → ${r.total}시간 후 인도로 재협의 결정`, '결정', 'N-76'); }), r.ok ? '작업자가 기한 수락을 결정했어요' : '작업자가 재협의를 결정했어요', '이 체험은 결정까지입니다. 실제 일정 등록·회신은 0건입니다.')]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'declined'; K.log(n, '사람', '제안 일정 채택 안 함', '반려', 'N-76'); }), '제안 일정을 채택하지 않았어요', '계산과 시간축은 남고, 확정된 일정은 없습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '결정 취소 → 최신 공정으로 다시 검토', '대기', 'N-76'); }), '다시 검토 상태로', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 납기 요청 N-76 다시 옴 → 기존 건에 묶음', '제외', 'N-76'); }), '같은 요청이 또 왔어요', `요청 1건, 완료 ${calc(s, c).total == null ? '계산 전' : calc(s, c).total + '시간'} 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noIns = true; judge(n); }); return [K.frame(a, '검수 시간이 비었어요', '검수를 0시간으로 빼고 계산하지 않습니다. 완료 시각을 내지 않고 보완을 기다립니다.')]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noIns = false; K.log(n, '사람', '검수 시간 1시간 확인 입력', '보완', 'N-76'); judge(n); }); return [K.frame(a, '검수 칸을 넣고 다시 이었어요', `완료까지 ${calc(a, c).total}시간.`, [['pr5', 'st-ins', '다시 연결', 'ok']])]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 장비 일정 조회가 실패합니다', '요청을 받으면 대기열을 못 읽어 시작 시점을 모르게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.queueUnknown = false; n.wait = 1; K.log(n, '프로그램', '장비 일정 다시 조회 → 최신 대기열 1시간 · 시작 시점 다시 잡음', '복구', 'N-76'); judge(n); });
      return [K.frame(a, `최신 대기열로 다시 잡으니 ${calc(a, c).total}시간`, `그사이 앞 작업이 1시간 생겼습니다. 출력·검수·포장을 그 뒤로 다시 이었습니다.`, [['st-wait', 'pr1', '새 시작 시점', 'stop']])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.wait = 2; K.log(n, '프로그램', '앞 작업 밀림 → 대기 2시간 추가', '변경', 'N-76'); judge(n); });
      return [K.frame(a, `대기 2시간이 붙어 총 ${calc(a, c).total}시간`, `${calc(a, c).ok ? '그래도 기한 안입니다.' : `${calc(a, c).over}시간 초과. 뒤 칸이 모두 2칸씩 밀렸습니다.`}`, [['st-wait', 'pr1', '뒤로 밀림', 'stop']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.judged && r.total != null;
    return { total: on ? r.total : '-', over: on ? r.over : '-', margin: on ? r.margin : '-', propose: on && !r.ok ? r.total : '-', status: status(s, c), decision: s.decision || 'none', registered: 0, requests: s.started ? 1 : 0 };
  },
  observe(s, c) {
    if (!s.started) return '납기 요청이 오기 전입니다.'; const r = calc(s, c);
    if (r.total == null) return s.judged ? `${r.why}. 완료 시각을 정하지 않았습니다.` : '공정을 잇는 중입니다.';
    return `대기 ${s.wait} · 출력 ${PRINT} · 검수 ${INS} · 포장 ${PACK} = ${r.total}시간, 허용 ${c.allow}시간 → ${status(s, c)}.`;
  },
  render(s, c) {
    const r = calc(s, c), end = Math.max(10, (r.total || 7) + 1) * H, w = s.queueUnknown ? 0 : s.wait, late = (t) => s.judged && r.total != null && t > c.allow * H;
    const proc = [];
    if (s.chained) {
      if (w) proc.push({ fid: 'st-wait', from: 0, to: w * H, text: `대기 ${w}`, tone: 'stop', dashed: true });
      for (let i = 0; i < PRINT; i++) { const t = (w + i + 1) * H; proc.push({ fid: 'pr' + (i + 1), from: t - H, to: t, text: i ? '' : '출력', tone: late(t) ? 'bad' : 'info' }); }
      if (!s.noIns) { const t = (w + PRINT + INS) * H; proc.push({ fid: 'st-ins', from: t - H, to: t, text: '검수', tone: late(t) ? 'bad' : 'wait' }); }
      const t = (w + PRINT + INS + PACK) * H; proc.push({ fid: 'st-pack', from: t - H, to: t, text: '포장', tone: late(t) ? 'bad' : 'wait' });
    }
    const rows = [{ label: '인도 기준', bars: s.started ? [{ fid: 'limit', from: 0, to: c.allow * H, text: `허용 ${c.allow}시간`, tone: 'dim', dashed: true }] : [] }, { label: '공정', bars: proc }];
    if (s.judged && r.total != null) rows.push({ label: r.ok ? '판정' : '제안', bars: [{ fid: 'prop', from: 0, to: r.total * H, text: r.ok ? `${r.total}시간 · 충족` : `${r.total}시간 후 인도 제안`, tone: r.ok ? 'ok' : 'wait', dashed: !r.ok }] });
    const tl = K.timeline({ start: 0, end, tick: H, fmt: (m) => m / H + 'h', cap: '제작 시간축 (0 = 주문 시점)', rows });
    const cards = [!s.chained && K.tag({ fid: 'pr1', text: '출력', sub: `${PRINT}시간` }), (!s.chained || s.noIns) && K.tag({ fid: 'st-ins', text: '검수', sub: s.noIns ? '시간 빈칸' : `${INS}시간`, tone: s.noIns ? 'stop' : '' }), !s.chained && K.tag({ fid: 'st-pack', text: '포장', sub: `${PACK}시간` })].filter(Boolean).join('');
    const tray = K.tray('공정 카드', cards, { row: true, tone: s.noIns ? 'stop' : '', empty: '모두 시간축에 올림' });
    const verdict = !s.judged ? K.note('아직 판정 전입니다.') : r.total == null ? K.note(`${status(s, c)}: ${r.why}`, 'stop') : r.ok ? K.note(`기한 충족: ${r.total}시간 ≤ ${c.allow}시간, 여유 ${r.margin}시간`, 'ok') : K.note(`일정 재협의: ${r.total}시간 > ${c.allow}시간, ${r.over}시간 초과`, 'bad');
    const g = K.gate({ who: '작업자', state: !open(s, c) && !s.decision ? 'off' : s.decision === 'declined' ? 'no' : s.decision ? 'ok' : 'wait', label: s.decision === 'accepted' ? '기한 수락 결정 · 실제 등록 0건' : s.decision === 'renegotiate' ? `${r.total}시간 후 인도로 재협의 · 회신 0건` : s.decision === 'declined' ? '제안 일정 채택 안 함' : '대기 시간과 인도 조건을 확인' });
    return K.rowsOf(K.cols(K.clock(s.started ? '주문 0시' : '요청 전', s.started ? `인도 기준 ${c.allow}시간` : ''), tray), tl, K.cols(K.rowsOf(verdict, s.dup ? K.note(`같은 요청 ${s.dup}번 더 → 한 건`) : '', s.failNext ? K.note('시험 중: 장비 일정 조회 실패', 'stop') : ''), g));
  },
  manual() { return { before: [{ n: 1, what: '장비 대기열 확인' }, { n: 1, what: '출력·검수·포장 시간 찾기' }, { n: 1, what: '손으로 더해 끝나는 시각 계산' }, { n: 1, what: '납기 결정' }], after: [{ n: 1, what: '대기·인도 조건을 보고 결정' }], note: '교육용 가정: 공정을 차례로 잇고 기한과 비교하는 일은 프로그램이, 사람은 인도 조건 확인과 결정만 합니다.' }; },
};
