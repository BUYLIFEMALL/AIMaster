// W-074 색상별 필라멘트 소요량 — 녹색 200g + 230g = 430g, 잔량 350g → 80g 부족 · 파랑 여유 100g(상쇄 안 함) → 작업자 실측 확인 뒤 부족표 인계
// (가) 작업물: 확정 주문 출력물 표찰 P1·P2(녹색)·P3(파랑) · 녹색 눈금자(소요 막대 + 잔량 표시선) · 파랑 릴 막대(따로) · 부족 구간 조각 g-short · 부족표(색상별 행) · 작업자 확인 관문
// (나) ① 표찰 p1·p2 가 확정 주문함 → 녹색 눈금자로, p3 는 파랑 릴로 이동(430g 채움) ② 눈금자 350g 표시선 위 80g 조각 g-short 생성(칩 “빗금 · 부족”) ③ g-short 가 눈금자 → 부족표 행으로 이동, 파랑 릴은 따로 남음
// (다) conds.greenLeft: 녹색 잔량 450g → 부족 0g, 여유 20g · edge: 파랑 릴 200g 추가(여유 300g)에도 녹색 부족 80g 그대로
// (라) 기본 start → 430·80·파랑 100·부족표 1행 · 조건 450 → 0·20 · 중복 again → 430·80 · 누락(P2 예상량 빈칸) → 확인 필요·보완 대기 · 반려 → 인계 0 · 실패 fail→start 녹색만 조회 실패 → retry 녹색 행만 교체 80 · 예외 edge → 파랑 300·녹색 80
import * as K from '../kit.js';

const PRINTS = [{ id: 'p1', color: '녹색', g: 200 }, { id: 'p2', color: '녹색', g: 230 }, { id: 'p3', color: '파랑', g: 150 }];
const BLUE_LEFT = 250;
// 순수 계산: 색상별 합계와 잔량 차이(색끼리만)
function calc(s, c) {
  const need = s.noP2 ? null : PRINTS.filter((p) => p.color === '녹색').reduce((t, p) => t + p.g, 0), left = s.failGreen ? null : c.greenLeft;
  const ok = need != null && left != null, blueLeft = BLUE_LEFT + s.blueAdd, blueNeed = PRINTS.filter((p) => p.color === '파랑').reduce((t, p) => t + p.g, 0);
  return { need, left, ok, short: ok ? Math.max(0, need - left) : null, spare: ok ? Math.max(0, left - need) : null, blueLeft, blueNeed, blueSpare: blueLeft - blueNeed };
}
const status = (s, c) => { if (!s.started) return '-'; const r = calc(s, c); if (s.noP2) return '보완 대기'; if (s.failGreen) return '잔량 재조회'; if (!s.listed) return '계산 중';
  return s.decision === 'ok' ? '인계 완료' : s.decision === 'no' ? '인계 보류' : r.short ? '부족 있음 · 확인 대기' : '부족 없음 · 확인 대기'; };
const open = (s) => s.listed && !s.noP2 && !s.failGreen && !s.decision;

export const def = {
  id: 'W-074',
  ask: '파랑 실이 100g 남으면, 녹색이 모자란 건 괜찮은 걸까요?',
  hint: '“주문 확정 알림 받기”를 누르면 출력물 표찰이 색깔별 눈금자로 옮겨집니다.',
  cond0: { greenLeft: 350 },
  conds: [{ key: 'greenLeft', type: 'range', label: '녹색 릴 잔량', min: 300, max: 500, step: 10, unit: 'g' }],
  metrics: [['greenNeed', '녹색 예상량', 'g'], ['greenShort', '녹색 부족', 'g'], ['greenSpare', '녹색 여유', 'g'], ['blueSpare', '파랑 여유', 'g'], ['shortRows', '부족표', '행'], ['status', '지금 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '주문 확정 알림 받기 (출력물 3개)' },
    { key: 'approve', role: 'human', label: '잔량 실측 확인하고 부족표 인계', tone: 'ok' },
    { key: 'reject', role: 'human', label: '실측치가 달라 부족표 보류', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '실측을 다시 받아 재계산' },
    { key: 'fill', role: 'fix', label: 'P2 예상량 230g 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '녹색 잔량만 다시 불러오기' },
    { key: 'again', role: 'test', label: '같은 주문 확정 알림 다시 받기' },
    { key: 'missing', role: 'test', label: 'P2의 예상량 칸 비우기' },
    { key: 'fail', role: 'test', label: '녹색 잔량 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '파랑 릴 200g 더 들이기 (여유 300g)' },
  ],
  script: ['start'],
  init() { return { started: false, laid: false, marked: false, listed: false, noP2: false, failNext: false, failGreen: false, blueAdd: 0, decision: null, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key) {
    return ({ start: !s.started, approve: open(s), reject: open(s), revise: s.decision === 'no', fill: s.listed && s.noP2, retry: s.listed && s.failGreen,
      again: s.started, missing: s.listed && !s.noP2 && !s.decision, fail: !s.started && !s.failNext, edge: s.listed && !s.blueAdd && !s.decision })[key];
  },
  apply(s, key, c) {
    const sum = (n) => { const r = calc(n, c); if (r.need == null) K.log(n, '프로그램', 'P2 예상량 빈칸 → 녹색 합계 멈춤 · 보완 대기', '보류', 'P2');
      else if (r.left == null) K.log(n, '프로그램', '녹색 잔량 조회 실패 → 녹색 행만 비움 · 파랑은 그대로', '실패', '녹색');
      else K.log(n, '프로그램', `녹색 ${r.need}g − 잔량 ${r.left}g → ${r.short ? `부족 ${r.short}g` : `여유 ${r.spare}g`}`, '계산', '녹색'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.laid = true; if (n.failNext) { n.failGreen = true; n.failNext = false; } K.log(n, '프로그램', '주문 확정 → 출력물 3개 예상량을 색상별로 모음', '접수', 'O-74'); });
      const b = K.step(a, (n) => { n.marked = true; sum(n); K.log(n, '프로그램', `파랑 ${calc(n, c).blueNeed}g − 잔량 ${calc(n, c).blueLeft}g → 여유 ${calc(n, c).blueSpare}g (다른 색과 섞지 않음)`, '계산', '파랑'); });
      const z = K.step(b, (n) => { n.listed = true; const r = calc(n, c); K.log(n, '프로그램', r.ok ? `부족표 ${r.short ? 1 : 0}행 작성 → 작업자 실측 확인 대기` : '녹색 행은 비운 채 부족표 대기', '대기', 'O-74'); });
      const r = calc(z, c);
      return [
        K.frame(a, `① 녹색 두 개가 한 눈금자에 이어져 ${r.need}g`, '같은 색끼리만 한 눈금자에 올립니다. 파랑 P3는 따로 놓습니다.', [['p1', 'p2', '이어 붙임', 'info']]),
        K.frame(b, r.left == null ? '② 녹색 잔량을 읽지 못했어요' : r.short ? `② ${r.left}g 표시선 위로 ${r.short}g이 넘쳐요` : `② ${r.left}g 표시선 안에 들어가요`, r.left == null ? '녹색 행은 비워 두고, 파랑 계산은 그대로 둡니다.' : r.short ? '넘친 부분을 빗금 조각으로 떼어 냅니다.' : `녹색 여유 ${r.spare}g입니다.`, r.short ? [['g-short', 'gmeter', '잔량 넘침', 'bad']] : []),
        K.frame(z, r.short ? `③ 녹색 ${r.short}g이 부족표로, 파랑은 따로` : r.left == null ? '③ 부족표의 녹색 행은 비어 있어요' : '③ 부족표는 비었고, 파랑은 따로', `파랑 여유 ${r.blueSpare}g으로 녹색 부족을 메우지 않습니다. 작업자가 실측해 확인한 뒤 넘깁니다.`, r.short ? [['g-short', 'gate', '실측 확인', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'ok'; K.log(n, '사람', `작업자: 녹색 릴 실측 ${c.greenLeft}g 확인 → 부족표 구매 담당에 인계`, '확인', 'O-74'); }), '작업자가 확인하고 부족표를 넘겼어요', '실제 발주는 0건입니다. 넘긴 것은 부족표 한 장입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '작업자: 실측치가 달라 부족표 보류', '반려', 'O-74'); }), '부족표 보류 — 인계 0건', '계산과 표는 남습니다. 실측을 다시 받아 재계산합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '실측 다시 받음 → 같은 식으로 재계산 · 확인 대기', '대기', 'O-74'); sum(n); }), '다시 계산해 확인 대기로', '앞선 보류 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 주문 확정 다시 옴 → 기존 계산에 묶음', '제외', 'O-74'); }), '같은 주문 알림이 또 왔어요', `녹색 ${calc(s, c).need == null ? '합계' : calc(s, c).need + 'g'}는 두 번 더해지지 않습니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noP2 = true; sum(n); }); return [K.frame(a, 'P2 예상량이 비었어요', '빈칸을 0g으로 더하지 않습니다. 녹색 합계는 “확인 필요”, 부족표 녹색 행도 비웁니다.', [['p2', 'gmeter', '빈칸', 'stop']])]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noP2 = false; K.log(n, '사람', 'P2 예상량 230g 확인 입력', '보완', 'P2'); sum(n); }); return [K.frame(a, 'P2 예상량을 받아 다시 더했어요', `녹색 ${calc(a, c).need}g로 다시 계산했습니다.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 녹색 잔량 조회가 실패합니다', '주문이 확정되면 녹색 잔량만 못 불러옵니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.failGreen = false; K.log(n, '프로그램', '녹색 잔량만 다시 조회 → 녹색 행 교체 (파랑 행은 그대로)', '복구', '녹색'); sum(n); });
      return [K.frame(a, '녹색 행만 다시 불러와 바꿨어요', `녹색 ${calc(a, c).short ? `부족 ${calc(a, c).short}g` : '부족 없음'}. 파랑 계산은 다시 하지 않았습니다.`, calc(a, c).short ? [['g-short', 'gate', '바꾼 행', 'ok']] : [])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.blueAdd = 200; K.log(n, '프로그램', '파랑 릴 200g 추가 → 파랑 여유만 다시 계산', '계산', '파랑'); });
      return [K.frame(a, `파랑 여유 ${calc(a, c).blueSpare}g — 녹색은 그대로`, `색이 다르면 서로 메우지 않습니다. 녹색 부족 ${calc(a, c).short == null ? '확인 필요' : calc(a, c).short + 'g'} 유지.`, [['p3', 'gmeter', '상쇄 안 함', 'bad']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.marked;
    return { greenNeed: !s.laid ? '-' : r.need == null ? '확인 필요' : r.need, greenShort: !on ? '-' : s.noP2 ? '확인 필요' : s.failGreen ? '조회 실패' : r.short, greenSpare: !on || !r.ok ? '-' : r.spare,
      blueSpare: on ? r.blueSpare : '-', shortRows: s.listed && r.ok && r.short > 0 ? 1 : 0, failRows: s.failGreen ? 1 : 0, handed: s.decision === 'ok' ? 1 : 0, status: status(s, c) };
  },
  observe(s, c) {
    if (!s.started) return '주문이 확정되기 전입니다.'; const r = calc(s, c);
    if (s.noP2) return 'P2 예상량이 비어 녹색 합계를 내지 않았습니다.';
    if (s.failGreen) return `녹색 잔량을 다시 불러와야 합니다. 파랑 여유 ${r.blueSpare}g은 따로 둡니다.`;
    return `녹색 ${r.need}g 중 잔량 ${r.left}g → ${r.short ? `부족 ${r.short}g` : `여유 ${r.spare}g`}, 파랑 여유 ${r.blueSpare}g. ${status(s, c)}.`;
  },
  render(s, c) {
    const r = calc(s, c), tag = (p) => K.tag({ fid: p.id, text: `${p.id.toUpperCase()} ${p.color}`, sub: p.id === 'p2' && s.noP2 ? '예상량 빈칸' : p.g + 'g', tone: p.id === 'p2' && s.noP2 ? 'stop' : p.color === '녹색' ? 'ok' : 'info' });
    const orders = K.tray(s.started ? '확정 주문 (모두 옮김)' : '확정될 주문 출력물', s.laid ? '' : PRINTS.map(tag).join(''), { count: s.laid ? 0 : 3, unit: '개', row: true, empty: '색상별로 옮김' });
    const gmax = Math.max(r.need || 230, r.left || 0, 430) + 50;
    const gTray = K.tray('녹색 눈금자', s.laid ? PRINTS.filter((p) => p.color === '녹색').map(tag).join('') + K.meter({ id: 'gmeter', label: '녹색 예상 소요', value: r.need == null ? 200 : r.need, max: gmax, unit: 'g', text: r.need == null ? '200g + 빈칸' : `${r.need}g`, tone: r.short ? 'bad' : '', mark: s.marked && r.left != null ? r.left : undefined, markText: s.marked && r.left != null ? `잔량 ${r.left}g` : '' })
      + (s.marked && !s.listed && r.short ? K.tag({ fid: 'g-short', text: `${r.short}g 부족`, sub: '빗금 구간', tone: 'bad' }) : '') + (s.marked && r.left == null ? K.note('녹색 잔량 조회 실패 — 표시선 없음', 'bad') : '') : '', { tone: r.short && s.marked ? 'bad' : '', empty: '아직 없음' });
    const bTray = K.tray('파랑 릴 (따로 계산)', s.laid ? tag(PRINTS[2]) + K.meter({ label: '파랑 소요 / 잔량', value: r.blueNeed, max: r.blueLeft, unit: 'g' }) + (s.marked ? K.note(`여유 ${r.blueSpare}g — 녹색에 쓰지 않음`, 'dim') : '') : '', { empty: '아직 없음' });
    const rows = s.listed ? [...(r.ok && r.short ? [{ fid: 'g-short', tone: 'bad', cells: ['녹색', r.short + 'g', K.h(K.chip(s.decision === 'ok' ? '인계됨' : '확인 대기', s.decision === 'ok' ? 'ok' : 'wait'))] }] : []),
      ...(s.failGreen ? [{ tone: 'bad', cells: ['녹색', '', K.h(K.chip('조회 실패', 'bad'))] }] : []), ...(s.noP2 ? [{ tone: 'stop', cells: ['녹색', '', K.h(K.chip('보완 대기', 'stop'))] }] : [])] : [];
    const tbl = K.table({ cap: '부족 재료 목록', id: 'short', cols: ['색상', '부족', '상태'], rows, empty: s.listed ? '부족한 색 없음' : '아직 작성 전' });
    const g = K.gate({ who: '작업자', state: !s.listed || s.noP2 || s.failGreen ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: s.decision === 'ok' ? '부족표 인계 · 실제 발주 0건' : s.listed && !s.noP2 && !s.failGreen && !s.decision ? '녹색 릴을 저울로 실측해 확인' : undefined });
    return K.cols(K.rowsOf(orders, s.dup ? K.note(`같은 알림 ${s.dup}번 더 → 한 번만 계산`) : '', s.failNext ? K.note('시험 중: 녹색 잔량 조회 실패', 'stop') : ''), K.rowsOf(gTray, bTray), K.rowsOf(tbl, g));
  },
  manual() { return { before: [{ n: 3, what: '출력물마다 예상량 찾아 적기' }, { n: 2, what: '색깔별 릴 무게 달기' }, { n: 1, what: '색깔별로 더하고 빼기' }, { n: 1, what: '부족 목록 쓰기' }], after: [{ n: 1, what: '녹색 릴 실측 확인하고 부족표 인계' }], note: '교육용 가정: 색상별 합산과 차이 계산은 프로그램이, 사람은 부족한 색의 실측 확인 한 번만 합니다.' }; },
};
