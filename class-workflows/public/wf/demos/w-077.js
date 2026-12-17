// W-077 작업별 측정값과 주문 치수 비교 — 주문 폭 100mm ±1 · 실측 102mm → 주문 대비 +2mm, 상한 초과 1mm → 재확인 1, 적합 0
// (가) 작업물: 치수 눈금(주문 100 · 허용 띠 99~101 · 가상 측정자 probe) · 완성품 표찰(prod-P1…) · 검사 목록(검사 중 행 · 남은 수) · 담당자 검수표 행(rec-P1…) · 검수자 관문
// (나) ① 눈금 100mm 좌우에 허용 띠 99~101 이 펼쳐지고 P1 행이 “검사 중” ② 측정자 probe 가 100 → 102 로 이동, 띠 밖이라 빨강 ③ 검수표에 rec-P1 “+2mm · 상한 초과 1mm · 재확인”, 표찰 prod-P1 이 완성품 대기 → 검사 끝으로 이동(남은 0개)
// (다) conds.mm: 실측 101mm → 허용 상한에 포함, 적합 1 · conds.more: 같은 주문 제품 2개 더(100.4·99.5) → 하나씩 반복 장면이 늘어남 · edge: P1 측정값 지우기 → 미측정 1, 적합 0
// (라) 기본 start → 재확인 1·적합 0·+2·초과 1 · 조건 101 → 적합 1 · 중복 again → 행 1 · 누락(주문 치수 빈칸) → 판정 불가 1 · 반려 → 판정 취소 · 실패 fail→start P1 기록 저장 실패 → retry 제품 번호·회차로 그 기록만 복원 · 예외 edge → 미측정 1
import * as K from '../kit.js';

const ORDER = 100, TOL = 1, MORE = [100.4, 99.5];
const r1 = (x) => Math.round(x * 10) / 10;
// 순수 계산: 제품마다 |실측 − 주문| 과 허용치 비교 (측정값·주문 치수가 없으면 판정하지 않음)
function verdict(s, p) {
  if (p.mm == null) return { st: 'none', word: '미측정', tone: 'stop' };
  if (s.noOrder) return { st: 'hold', word: '판정 불가', tone: 'stop' };
  const d = r1(p.mm - ORDER), over = r1(Math.max(0, Math.abs(d) - TOL));
  return over > 0 ? { st: 'recheck', word: '재확인', tone: 'bad', d, over } : { st: 'pass', word: '적합', tone: 'ok', d, over: 0 };
}
const prods = (s, c) => [{ id: 'P1', mm: s.erased ? null : c.mm }, ...(c.more ? MORE.map((mm, i) => ({ id: 'P' + (i + 2), mm })) : [])];
const sheet = (s, c) => prods(s, c).filter((p, i) => i < s.done && !(p.id === 'P1' && s.failRec)).map((p) => ({ ...p, v: verdict(s, p) }));
const cnt = (s, c, st) => sheet(s, c).filter((p) => p.v.st === st).length;
const open = (s, c) => s.done >= prods(s, c).length && !s.noOrder && !s.failRec && !s.decision;

export const def = {
  id: 'W-077',
  ask: '102mm로 나온 제품, 1mm 넘은 건 봐줘도 될까요?',
  hint: '“완성품 측정값 받기”를 누르면 눈금 위에 허용 띠가 펼쳐집니다.',
  cond0: { mm: 102, more: false },
  conds: [{ key: 'mm', type: 'range', label: 'P1 실측 폭', min: 98, max: 103, step: 0.5, unit: 'mm' }, { key: 'more', type: 'toggle', label: '같은 주문 제품 2개 더 (100.4·99.5mm)' }],
  metrics: [['recheck', '재확인', '개'], ['pass', '적합', '개'], ['unmeasured', '미측정', '개'], ['diff', 'P1 주문 대비', 'mm'], ['remaining', '남은 검사', '개'], ['adopt', '판정', '']],
  actions: [
    { key: 'start', role: 'event', label: '완성품 측정값 받기' },
    { key: 'approve', role: 'human', label: '측정 방향·재측정 결과 확인하고 판정 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '측정 방향이 달라 판정 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '같은 방향으로 다시 재서 올리기' },
    { key: 'fill', role: 'fix', label: '도면에서 주문 폭 100mm 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '제품 번호·측정 회차로 그 기록만 복원' },
    { key: 'again', role: 'test', label: '같은 측정값 P1 다시 올리기' },
    { key: 'missing', role: 'test', label: '주문 치수(도면 폭) 칸 비우기' },
    { key: 'fail', role: 'test', label: 'P1 측정 기록 저장 실패시키기' },
    { key: 'edge', role: 'test', label: 'P1 측정값 지우기' },
  ],
  script: ['start'],
  init() { return { started: false, banded: false, cur: -1, probe: false, done: 0, noOrder: false, erased: false, failNext: false, failRec: false, round: 1, decision: null, dup: 0, log: [], clock: 15 * 60 }; },
  can(s, key, c) {
    const fin = s.done >= prods(s, c).length;
    return ({ start: !s.started, approve: open(s, c), reject: open(s, c), revise: s.decision === 'no', fill: fin && s.noOrder, retry: fin && s.failRec,
      again: fin, missing: fin && !s.noOrder && !s.decision, fail: !s.started && !s.failNext, edge: fin && !s.erased && !s.failRec && !s.decision })[key];
  },
  apply(s, key, c) {
    const P = prods(s, c), rec = (n, p) => { const v = verdict(n, p); K.log(n, '프로그램', v.st === 'none' ? `${p.id} 측정값 없음 → 미측정` : v.st === 'hold' ? `${p.id} 주문 치수 빈칸 → 판정 불가` : `${p.id} ${p.mm}mm − 주문 ${ORDER}mm = ${v.d > 0 ? '+' : ''}${v.d}mm → ${v.word}${v.over ? ` (상한 초과 ${v.over}mm)` : ''}`, v.word, p.id); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.banded = true; n.cur = 0; K.log(n, '프로그램', `측정값 ${P.length}개 접수 · 허용 띠 ${ORDER - TOL}~${ORDER + TOL}mm`, '접수', 'O-77'); });
      const b = K.step(a, (n) => { n.probe = true; K.log(n, '프로그램', `P1 측정 회차 ${n.round}: ${c.mm}mm 읽음`, '측정', 'P1'); });
      const z = K.step(b, (n) => { n.done = 1; if (n.failNext) { n.failNext = false; n.failRec = true; K.log(n, '프로그램', 'P1 회차 1 기록 저장 실패 → 검수표에 안 올라감', '실패', 'P1'); } else rec(n, P[0]); n.cur = P.length > 1 ? 1 : -1; });
      const v = verdict(z, P[0]), out = [
        K.frame(a, `① 100mm 눈금 좌우에 ${ORDER - TOL}~${ORDER + TOL}mm 띠가 펼쳐졌어요`, `검사 목록 ${P.length}개 중 P1부터 하나씩 봅니다. 남은 ${P.length}개.`, [['band', 'row-P1', '검사 중', 'wait']]),
        K.frame(b, `② 측정자가 ${c.mm}mm로 이동했어요`, v.st === 'recheck' ? '허용 띠 밖입니다.' : '허용 띠 안입니다.', [['probe', 'band', v.st === 'recheck' ? '띠 밖' : '띠 안', v.st === 'recheck' ? 'bad' : 'ok']]),
        K.frame(z, z.failRec ? '③ 기록 저장이 실패했어요' : v.st === 'recheck' ? `③ 검수표에 +${v.d}mm, 상한 초과 ${v.over}mm` : `③ 검수표에 ${v.d > 0 ? '+' : ''}${v.d}mm, 적합`, z.failRec ? '측정은 했지만 검수표에 오르지 않았습니다. 적합으로도 넘기지 않습니다.' : `P1 ${v.word}. 남은 ${P.length - 1}개.`, z.failRec ? [] : [['prod-P1', 'rec-P1', v.word, v.st === 'recheck' ? 'bad' : 'ok']]),
      ];
      let n0 = z;
      for (let i = 1; i < P.length; i++) { n0 = K.step(n0, (n) => { K.log(n, '프로그램', `${P[i].id} 측정 회차 1: ${P[i].mm}mm 읽음`, '측정', P[i].id); rec(n, P[i]); n.done = i + 1; n.cur = i + 1 < P.length ? i + 1 : -1; });
        out.push(K.frame(n0, `${'④⑤'[i - 1]} 다음 행 ${P[i].id} — ${P[i].mm}mm, ${verdict(n0, P[i]).word}`, `한 개를 끝내고 남은 것을 확인합니다. 남은 ${P.length - i - 1}개.`, [['prod-' + P[i].id, 'rec-' + P[i].id, verdict(n0, P[i]).word, 'ok']])); }
      return out;
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'ok'; K.log(n, '사람', '검수자: 측정 방향(폭)·재측정 결과 확인 → 판정 채택', '채택', 'O-77'); }), '검수자가 판정을 채택했어요', `재확인 ${cnt(s, c, 'recheck')}개는 재작업 판단으로, 적합 ${cnt(s, c, 'pass')}개만 다음 단계로 갑니다.`, [['sheet', 'gate', '판정 채택', 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '측정 방향이 달라 판정 취소 — 측정 기록은 보관', '반려', 'O-77'); }), '판정 취소 — 적합 처리 0개', '측정값과 검수표는 남깁니다. 다시 재서 올립니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; n.round++; K.log(n, '프로그램', `측정 회차 ${n.round}로 다시 올림 — 앞 판정 쓰지 않음`, '대기', 'P1'); }), `회차 ${s.round + 1}로 다시 판정 대기`, '같은 제품 번호, 새 회차입니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `P1 회차 ${n.round} 같은 측정값 다시 옴 → 기존 행에 묶음`, '제외', 'P1'); }), '같은 측정값이 또 왔어요', `검수표 행은 ${sheet(s, c).length}개 그대로, 재확인 ${cnt(s, c, 'recheck')}개도 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noOrder = true; K.log(n, '프로그램', '주문 치수 빈칸 → 모든 행 판정 불가 · 보완 대기', '보류', 'O-77'); }), '주문 치수가 비었어요', '기준이 없으면 적합도 재확인도 아닙니다. 판정 불가로 멈춥니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noOrder = false; K.log(n, '사람', '도면 확인 → 주문 폭 100mm 입력', '보완', 'O-77'); }), '주문 치수를 넣고 다시 비교했어요', '측정값은 그대로 두고 판정만 다시 냅니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: P1 기록 저장이 실패합니다', '측정은 되지만 검수표에 오르지 않게 됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.failRec = false; K.log(n, '프로그램', `제품 P1 · 회차 ${n.round} 확인 → 그 기록만 복원`, '복구', 'P1'); rec(n, P[0]); }), 'P1 회차 기록만 복원했어요', '다른 제품 기록은 건드리지 않았습니다.', [['prod-P1', 'rec-P1', '복원', 'ok']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.erased = true; K.log(n, '프로그램', 'P1 측정값 지워짐 → 미측정', '보류', 'P1'); }), 'P1 측정값이 지워졌어요', '값이 없는 제품을 적합으로 넘기지 않습니다. 미측정 1개, 적합 0개.', [['rec-P1', 'probe', '값 없음', 'stop']])];
    return [];
  },
  facts(s, c) {
    const P = prods(s, c), v1 = s.done && !s.failRec ? verdict(s, P[0]) : null;
    return { recheck: cnt(s, c, 'recheck'), pass: cnt(s, c, 'pass'), unmeasured: cnt(s, c, 'none'), hold: cnt(s, c, 'hold'), diff: v1 && v1.d != null ? v1.d : '-', overUpper: v1 && v1.over != null ? v1.over : 0,
      rows: sheet(s, c).length, saved: sheet(s, c).filter((p) => p.id === 'P1').length, failRec: s.failRec ? 1 : 0, remaining: s.started ? P.length - s.done : P.length, adopt: !s.done ? '-' : s.decision === 'ok' ? '채택' : s.decision === 'no' ? '반려' : '검토 대기' };
  },
  observe(s, c) {
    if (!s.started) return '측정값이 오기 전입니다.'; const P = prods(s, c);
    if (s.done < P.length) return `${P[s.cur] ? P[s.cur].id : 'P1'} 검사 중, 남은 ${P.length - s.done}개.`;
    return `재확인 ${cnt(s, c, 'recheck')}개, 적합 ${cnt(s, c, 'pass')}개, 미측정 ${cnt(s, c, 'none')}개${s.noOrder ? ', 판정 불가(주문 치수 빈칸)' : ''}${s.failRec ? ', P1 기록 복원 필요' : ''}.`;
  },
  render(s, c) {
    const P = prods(s, c), cur = P[s.cur >= 0 ? s.cur : Math.max(0, s.done - 1)], show = s.probe && cur && cur.mm != null;
    const rows = [{ label: '주문 치수', bars: s.noOrder ? [] : [{ from: 998, to: 1002, text: '100', tone: 'info' }] }, { label: '허용 띠', bars: s.banded && !s.noOrder ? [{ fid: 'band', from: (ORDER - TOL) * 10, to: (ORDER + TOL) * 10, text: '99~101', tone: 'ok', dashed: true }] : [] },
      { label: '측정자', bars: [{ fid: 'probe', from: (show ? cur.mm : ORDER) * 10 - 2, to: (show ? cur.mm : ORDER) * 10 + 2, text: show ? `${cur.id} ${cur.mm}` : '측정자', tone: show ? (verdict(s, cur).st === 'recheck' ? 'bad' : verdict(s, cur).st === 'pass' ? 'ok' : 'stop') : 'dim' }] }];
    const ruler = K.timeline({ start: 970, end: 1040, tick: 10, fmt: (m) => m / 10 + '', cap: '치수 눈금 97~104mm', rows });
    const tag = (p) => K.tag({ fid: 'prod-' + p.id, text: p.id, sub: p.mm == null ? '값 없음' : p.mm + 'mm', tone: p.mm == null ? 'stop' : '' });
    const wait = K.tray('완성품 대기', P.filter((p, i) => i >= s.done).map(tag).join(''), { count: P.length - s.done, unit: '개', row: true, empty: '모두 검사함' });
    const fin = K.tray('검사 끝', P.filter((p, i) => i < s.done).map(tag).join(''), { count: s.done, unit: '개', row: true, empty: '아직 없음' });
    const list = K.table({ cap: `검사 목록 — 남은 ${s.started ? P.length - s.done : P.length}개`, cols: ['제품', '실측', '상태'], rows: P.map((p, i) => { const v = verdict(s, p), on = s.started && i === s.cur && i >= s.done;
      return { ln: 'row-' + p.id, tone: on ? 'wait' : '', cells: [p.id, p.mm == null ? '' : p.mm + 'mm', K.h(on ? K.chip('검사 중', 'wait') : i >= s.done ? K.chip('대기', 'info') : p.id === 'P1' && s.failRec ? K.chip('저장 실패', 'bad') : K.chip(v.word, v.tone))] }; }) });
    const sh = K.table({ cap: '담당자 검수표', id: 'sheet', cols: ['제품', '주문 대비', '판정'], empty: s.failRec ? 'P1 기록 저장 실패 — 복원 필요' : '아직 기록 없음', rows: sheet(s, c).map((p) => ({ fid: 'rec-' + p.id, tone: p.v.tone === 'ok' ? '' : p.v.tone,
      cells: [p.id, p.v.d == null ? '—' : `${p.v.d > 0 ? '+' : ''}${p.v.d}mm${p.v.over ? ` (초과 ${p.v.over})` : ''}`, K.h(K.chip(p.v.word, p.v.tone))] })) });
    const g = K.gate({ who: '검수자', state: !open(s, c) && !s.decision ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: s.decision === 'ok' ? '판정 채택 · 재확인은 재작업 판단으로' : '측정 방향과 재측정 결과 확인' });
    return K.rowsOf(ruler, K.cols(K.rowsOf(wait, fin), list, K.rowsOf(sh, g, s.dup ? K.note(`같은 측정값 ${s.dup}번 더 → 한 행`) : '', s.failNext ? K.note('시험 중: P1 기록 저장 실패', 'stop') : '')));
  },
  manual(c) { const n = c.more ? 3 : 1; return { before: [{ n, what: '도면에서 주문 치수 찾기' }, { n, what: '측정값과 빼기 계산' }, { n, what: '허용치와 비교해 표에 적기' }], after: [{ n: 1, what: '측정 방향·재측정 결과 확인하고 판정 채택' }], note: '교육용 가정: 제품마다 차이 계산과 허용치 비교는 프로그램이 하나씩 돌고, 사람은 측정 방향 확인과 채택만 합니다.' }; },
};
