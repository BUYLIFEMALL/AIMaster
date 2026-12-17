// W-044 견적 변경 내역 정리 — 1판(20명×2만=40만) ↔ 2판(25명) 포개기 → 추가 인원 5칸 × 2만 → 총액 차이 10만 = 항목 차액 10만 → AI 설명 한 줄 → 확인 뒤 변경표 1건
// 설계
// (가) 작업물: 견적서 1판 v1 · 2판 v2(인원 칸만 hit) · 인원 표찰 u21~u25(증액 막대) 또는 d19~d20(감액 막대) · 차액표(항목 차액 · 총액 차이 · 불일치)
//      · AI 설명 한 줄 · 변경 설명서 memo(검토대 → 확정함으로 이동)
// (나) 장면 ① 두 판이 나란히 포개지고 2판의 인원 칸만 “바뀜”으로 펼쳐짐(v1 → v2 선)
//      장면 ② 추가 인원 표찰 5개가 2만 원씩 증액 막대에 쌓임(막대 0 → 10만)
//      장면 ③ 차액표에 항목 합 10만 = 총액 차이 10만 “일치” → AI가 설명 한 줄 채움 → 승인하면 memo 가 확정함으로
// (다) conds.newPeople 18 → 감액 표찰 2개, 새 총액 36만, 차이 -4만(감소)
// (라) 기본 → 40만→50만, 차액 10만, 불일치 0, 확정 1 · 조건 18명 → 36만, -4만 · 중복 → 변경표 1 · 누락(인원 빈칸) → 미정·보류
//      반려 → 확정 0, 차액표 보존 · 실패 fail→start → 설명 끊김(차액 10만 보존) → retry → 같은 판 설명만 다시, 생성 2번 · 예외 51만 덮어쓰기 → 불일치 1만, 확정 막힘
import * as K from '../kit.js';

const UNIT = 20000, OLD = 20, OLD_T = OLD * UNIT;
const ppl = (s, c) => s.noPeople ? null : c.newPeople;
const calc = (s, c) => { const p = ppl(s, c); if (p == null) return null; const item = (p - OLD) * UNIT, nt = s.override != null ? s.override : p * UNIT; return { p, item, nt, diff: nt - OLD_T, mis: nt - OLD_T - item }; };
const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + K.won(Math.abs(n));
const phase = (s) => !s.started ? 'ready' : s.st;       // hold · blocked · failed · review · rejected · done

export const def = {
  id: 'W-044',
  ask: '견적을 고친 뒤 총액이 왜 달라졌는지, 한 줄로 설명할 수 있을까요?',
  hint: '“견적 2판 저장하기”를 누르면 고친 견적이 이전 판 옆에 놓입니다.',
  cond0: { newPeople: 25 },
  conds: [{ key: 'newPeople', type: 'range', label: '2판 인원(1판 20명)', min: 10, max: 30, step: 1, unit: '명' }],
  metrics: [['oldT', '1판 총액', ''], ['newT', '2판 총액', ''], ['diff', '차액', ''], ['misT', '불일치', ''], ['confirmed', '확정 변경표', '건']],
  actions: [
    { key: 'start', role: 'event', label: '견적 2판 저장하기' },
    { key: 'approve', role: 'human', label: '바뀐 항목과 설명 문장 대조하고 변경표 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '설명 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '같은 판에서 설명 다시 쓰기' },
    { key: 'fill', role: 'fix', label: '2판 인원 다시 넣기' },
    { key: 'retry', role: 'fix', label: '차액표 그대로 두고 설명만 다시 생성' },
    { key: 'again', role: 'test', label: '같은 2판 다시 저장' },
    { key: 'missing', role: 'test', label: '2판 인원 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 설명 생성 끊기게 하기' },
    { key: 'edge', role: 'test', label: '2판 총액을 51만 원으로 덮어쓰기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, overlay: false, stacked: false, checked: false, noPeople: false, override: null, expl: '', st: 'none', genCalls: 0, failNext: false, dup: 0, log: [], clock: 840 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.started && s.noPeople, retry: p === 'failed',
      again: s.started, missing: ['review', 'blocked', 'failed'].includes(p) && !s.noPeople, fail: p === 'ready' && !s.failNext, edge: p === 'review' && s.override == null })[key];
  },
  apply(s, key, c) {
    const check = (n) => {           // 검산 → 설명 생성
      n.checked = true; const r = calc(n, c);
      if (!r) { n.st = 'hold'; n.expl = ''; K.log(n, '프로그램', '2판 인원 빈칸 → 차액 미정 · 보완 대기', '보류', 'Q-044 2판'); return; }
      K.log(n, '프로그램', `항목 차액 ${sign(r.item)} · 총액 차이 ${sign(r.diff)}`, r.mis ? '불일치' : '일치', 'Q-044 2판');
      if (r.mis) { n.st = 'blocked'; n.expl = ''; K.log(n, '프로그램', `불일치 ${K.won(Math.abs(r.mis))} → 확정 막음`, '보류', 'Q-044 2판'); return; }
      n.genCalls++;
      if (n.failNext) { n.failNext = false; n.st = 'failed'; n.expl = ''; K.log(n, 'AI', '설명 문장 생성 중 끊김 — 차액표는 보존', '실패', 'Q-044 2판'); return; }
      n.expl = r.p === OLD ? '인원 변경이 없어 금액도 같습니다.' : `인원이 ${OLD}명에서 ${r.p}명으로 ${Math.abs(r.p - OLD)}명 ${r.p > OLD ? '늘어' : '줄어'} 1인 ${K.num(UNIT / 10000)}만 원씩 ${K.won(Math.abs(r.item))} ${r.p > OLD ? '늘었습니다' : '줄었습니다'}.`;
      n.st = 'review'; K.log(n, 'AI', '변경 사유 한 줄 제안', '제안', 'Q-044 2판');
    };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.overlay = true; K.log(n, '프로그램', '견적 Q-044 2판 저장 → 1판과 항목별 대조', '접수', 'Q-044'); });
      const b = K.step(a, (n) => { n.stacked = true; const p = ppl(n, c); K.log(n, '프로그램', p == null ? '인원 칸 비어 쌓을 표찰 없음' : `인원 ${OLD}→${p}명 · ${Math.abs(p - OLD)}칸 × ${K.won(UNIT)}`, '대조', 'Q-044 2판'); });
      const z = K.step(b, check);
      const r = calc(b, c);
      return [
        K.frame(a, '① 두 판을 포개니 인원 칸만 달라요', '1인 단가와 추가비는 그대로라 펼쳐지지 않습니다.', [['v1', 'v2', '인원만 바뀜', 'info']]),
        K.frame(b, !r ? '② 인원이 비어 쌓을 수 없어요' : r.p >= OLD ? `② 추가 인원 ${r.p - OLD}칸이 2만 원씩 쌓였어요` : `② 줄어든 인원 ${OLD - r.p}칸이 감액 쪽에 쌓였어요`, '항목 하나하나의 차이를 프로그램이 셉니다.'),
        K.frame(z, z.st === 'review' ? '③ 두 차이가 같아서 AI가 설명 한 줄을 채웠어요' : z.st === 'failed' ? '③ 설명을 쓰다 끊겼어요 — 차액표는 그대로' : z.st === 'hold' ? '③ 차액 미정 — 보완 대기' : '③ 불일치 — 확정할 수 없어요', z.st === 'review' ? '항목 차액의 합과 총액 차이가 같을 때만 설명을 만듭니다.' : '검산된 숫자는 지우지 않습니다.', z.st === 'review' ? [['bars', 'memo', '검산 일치', 'ok']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'done'; K.log(n, '사람', '바뀐 항목·설명 문장 대조 → 변경표 확정', '승인', 'Q-044 2판'); }), '변경표 1건이 확정됐어요', '고객에게 보낼 설명은 확정된 이 한 장뿐입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '설명 문장 반려 — 확정하지 않음', '반려', 'Q-044 2판'); }), '반려 — 확정 0건', '차액표와 견적 두 판은 그대로 남습니다.')];
    if (key === 'revise' || key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '같은 2판 · 검산된 차액표 재사용', '복구', 'Q-044 2판'); check(n); }), '같은 판에서 설명만 다시 썼어요', `차액은 다시 계산하지 않았습니다. 설명 생성 ${s.genCalls + 1}번째.`)];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 2판 재저장 → 판 번호 같음 → 기존 변경표 유지', '제외', 'Q-044 2판'); }), '같은 2판이 또 저장됐어요', '변경표는 한 장 그대로입니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPeople = true; check(n); }), '2판 인원 칸이 비었어요', '빈칸을 0명으로 보지 않습니다. 차액은 미정입니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPeople = false; K.log(n, '사람', `2판 인원 ${c.newPeople}명 다시 입력`, '보완', 'Q-044 2판'); check(n); }), '인원을 채워 다시 검산했어요', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 설명 생성이 끊겨요', '검산까지는 되고 설명에서 멈춥니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.override = 510000; K.log(n, '사람', '2판 총액 칸을 510,000원으로 덮어씀', '수정', 'Q-044 2판'); check(n); }), '총액을 손으로 51만 원으로 바꿨어요', '항목 차액과 총액 차이가 어긋나 확정을 막습니다.', [['bars', 'v2', '어긋남', 'bad']])];
    return [];
  },
  facts(s, c) {
    const r = s.checked ? calc(s, c) : null, p = phase(s);
    return { oldTotal: OLD_T, oldT: K.won(OLD_T), newTotalNum: r ? r.nt : null, newT: !s.checked ? '-' : r ? K.won(r.nt) : '미정', diffNum: r ? r.diff : null, diff: !s.checked ? '-' : r ? sign(r.diff) : '미정',
      itemSum: r ? r.item : null, mismatch: r ? Math.abs(r.mis) : null, misT: !r ? '-' : K.won(Math.abs(r.mis)), explained: s.expl ? 1 : 0, genCalls: s.genCalls, confirmed: p === 'done' ? 1 : 0, sheets: s.checked ? 1 : 0, phase: p };
  },
  observe(s, c) {
    const p = phase(s), f = def.facts(s, c);
    if (p === 'ready') return '견적 2판이 저장되기 전입니다.';
    if (p === 'hold') return '2판 인원이 비어 차액 미정. 확정 0건.';
    if (p === 'blocked') return `불일치 ${f.misT}. 확정할 수 없습니다.`;
    if (p === 'failed') return `차액 ${f.diff}은 보존, 설명 생성만 끊겼습니다.`;
    if (p === 'rejected') return '반려됨. 확정 0건, 차액표는 남아 있습니다.';
    return `${f.oldT} → ${f.newT}, 차액 ${f.diff}. ${p === 'done' ? '변경표 확정 1건.' : '확인을 기다립니다.'}`;
  },
  render(s, c) {
    const p = phase(s), r = calc(s, c), pp = ppl(s, c);
    const v1 = K.sheet({ fid: 'v1', title: '견적 Q-044', tag: '1판', rows: [['인원', OLD + '명'], ['1인 단가', K.won(UNIT)], ['추가비', '0원']], total: K.won(OLD_T) });
    const v2 = s.overlay ? K.sheet({ fid: 'v2', title: '견적 Q-044', tag: '2판', tone: p === 'blocked' ? 'bad' : p === 'done' ? 'ok' : '', rows: [['인원', pp == null ? '빈칸' : `${OLD}명 → ${pp}명`, pp == null ? 'miss' : 'hit'], ['1인 단가', K.won(UNIT)], ['추가비', '0원']], total: !r ? '미정' : K.won(r.nt) + (s.override != null ? ' (손 입력)' : '') }) : '';
    const n = pp == null ? 0 : Math.abs(pp - OLD), up = pp != null && pp >= OLD, show = Math.min(n, 10);
    const tags = s.stacked ? Array.from({ length: show }, (_, i) => K.tag({ fid: (up ? 'u' : 'd') + (up ? OLD + i + 1 : OLD - i), text: up ? `${OLD + i + 1}번째` : `${OLD - i}번째`, sub: (up ? '+' : '−') + '2만', tone: up ? 'wait' : 'info' })).join('') + (n > show ? K.note(`… ${n - show}칸 더`) : '') : '';
    const bars = K.tray(up ? '증액 막대' : '감액 막대', tags + (s.stacked && pp != null ? K.meter({ label: '항목 차액', value: n * UNIT, max: 20 * UNIT, text: sign((pp - OLD) * UNIT), tone: up ? 'wait' : 'info' }) : ''), { id: 'bars', count: s.stacked ? n : 0, unit: '칸', row: true, empty: s.stacked ? '쌓을 칸 없음' : '대조 전' });
    const chk = s.checked && r ? K.table({ cap: '차액표', cols: ['구분', '금액', '판정'], rows: [{ cells: ['항목 차액 합', sign(r.item), ''] }, { cells: ['총액 차이', sign(r.diff), ''] }, { tone: r.mis ? 'bad' : '', cells: ['불일치', K.won(Math.abs(r.mis)), K.h(K.chip(r.mis ? '확정 막음' : '일치', r.mis ? 'bad' : 'ok'))] }] }) : '';
    const ai = s.checked && r && !r.mis ? K.aiBox('변경 사유 한 줄', s.expl ? K.doc({ small: true, tone: 'ai', title: '설명 초안', lines: [['문장', s.expl]], foot: `생성 ${s.genCalls}번 · 같은 2판` }) : K.note(p === 'failed' ? '생성 끊김 — 차액표는 보존' : '아직 없음', p === 'failed' ? 'bad' : 'info')) : '';
    const memo = s.expl ? K.doc({ fid: 'memo', small: true, title: '변경 설명서', tag: p === 'done' ? '확정' : p === 'rejected' ? '반려' : '확인 대기', tone: p === 'done' ? 'ok' : p === 'rejected' ? 'bad' : 'wait', lines: [['1판', K.won(OLD_T)], ['2판', K.won(r.nt)], ['차액', sign(r.diff)]] }) : '';
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: p === 'blocked' ? '불일치라 확정할 수 없음' : p === 'hold' ? '인원 빈칸 — 확인할 수 없음' : p === 'review' ? '바뀐 항목과 설명 문장 대조' : undefined });
    return K.cols(K.rowsOf(v1, v2), K.rowsOf(bars, chk, ai), K.rowsOf(K.tray('검토대', p !== 'done' ? memo : '', { count: p !== 'done' && memo ? 1 : 0, empty: '설명서 없음' }), g, K.tray('확정한 변경표', p === 'done' ? memo : '', { count: p === 'done' ? 1 : 0, tone: p === 'done' ? 'ok' : '', empty: '0건' }), s.dup ? K.note(`같은 2판 ${s.dup}번 더 → 변경표 한 장`) : '', s.failNext ? K.note('시험 중: 다음 설명 생성 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 3, what: '두 견적 항목을 한 줄씩 비교' }, { n: 1, what: '계산기로 차액 다시 계산' }, { n: 1, what: '총액 차이와 맞춰 보기' }, { n: 1, what: '설명 문장 쓰기' }], after: [{ n: 1, what: '바뀐 항목과 설명 문장 대조' }], note: '교육용 가정: 대조·검산은 프로그램이, 설명 초안은 AI가 합니다. 사람은 확정 전 한 번 대조합니다.' }; },
};
