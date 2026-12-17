// W-099 공동 비용 사업별 배분 — 10만 원을 A·B·C 균등(원 미만 버림) → 33,333원씩 · 배분 99,999 + 미배분 1원 = 원금 100,000원
/* 설계
 (가) 작업물과 통: 공동 비용 전표 v(입력함 → 바구니 위) · 사업 바구니 A·B·C(배분액 표찰 amt-A·B·C) · 1원 동전 coin(가운데 → 검산 칸)
     · 검산 칸(배분 합계 + 미배분 = 원금) · 저장된 배분표(판 번호 v1) · 담당자 관문
 (나) ① 전표 v 가 입력함 → 같은 크기 바구니 3개 위 칸으로 이동
     ② amt-A·B·C(33,333원)가 각 바구니에 생기고 coin(1원)이 가운데 남은 동전 칸에 남음
     ③ coin 이 가운데 → 검산 칸으로 이동, “99,999 + 1 = 100,000 일치”
 (다) conds ratio: 50·30·20% → 5만·3만·2만, 잔액 0 / 50·30·30% → 합계 110% 오류, 배분 확정 중단(edge)
 (라) 기본 start → 33,333·배분 99,999·미배분 1·검산 100,000 / 50·30·20 → 잔액 0 / again(같은 전표) → 전표 1 / missing(C 비율 빈칸) → 배분 0·비율 확인 필요
     / reject → 채택 취소·저장 0 / fail+approve → 2행 저장(일부) → retry(같은 판 v1 원금·비율로 전체 재검산 → 한 표로 교체) → 3행 / 50·30·30 → 110% 오류
     원고 밖 숫자: 전표 번호 S-01 · 저장 실패 위치 C행
*/
import * as K from '../kit.js';

const COST = 100000, IDS = ['A', 'B', 'C'];
const RATIO = { eq: [1, 1, 1].map((x) => x / 3), r532: [0.5, 0.3, 0.2], r533: [0.5, 0.3, 0.3] };
const pctTxt = (r, i, s) => i === 2 && s.noC ? '빈칸' : r === 'eq' ? '⅓' : Math.round(RATIO[r][i] * 100) + '%';
function plan(s, c) {
  const sumPct = Math.round(RATIO[c.ratio].reduce((t, x) => t + x, 0) * 100);
  if (s.noC) return { ok: false, why: '비율 확인 필요', sumPct: null, amts: [0, 0, 0], alloc: 0, rest: 0 };
  if (sumPct !== 100) return { ok: false, why: `합계 ${sumPct}% 오류`, sumPct, amts: [0, 0, 0], alloc: 0, rest: 0 };
  const amts = RATIO[c.ratio].map((p) => Math.floor(COST * p + 1e-9)), alloc = amts.reduce((t, x) => t + x, 0);
  return { ok: true, why: '', sumPct, amts, alloc, rest: COST - alloc };
}

export const def = {
  id: 'W-099',
  ask: '10만 원을 세 사업에 똑같이 나누면, 남는 1원은 어디로 가야 할까요?',
  hint: '“공동 비용 전표 입력”을 누르면 전표가 사업 바구니 위로 옮겨집니다.',
  cond0: { ratio: 'eq' },
  conds: [{ key: 'ratio', type: 'select', label: '승인된 배분 비율', options: [['eq', '균등(⅓씩, 원 미만 버림)'], ['r532', '50 · 30 · 20%'], ['r533', '50 · 30 · 30%']] }],
  metrics: [['allocated', '배분 합계', '원'], ['rest', '미배분', '원'], ['check', '검산', '원'], ['ratioSum', '비율 합계', '%'], ['savedRows', '저장된 행', '행'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '공동 비용 전표 입력' },
    { key: 'approve', role: 'human', label: '승인 비율·남은 금액 처리 기준 확인 → 배분표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '배분표 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 검산해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '승인 문서 보고 C 비율 입력' },
    { key: 'retry', role: 'fix', label: '같은 판 v1로 전체 재검산 후 한 표로 교체' },
    { key: 'again', role: 'test', label: '같은 전표 다시 입력' },
    { key: 'missing', role: 'test', label: '사업 C 비율 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 저장에서 일부 행 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { inp: false, over: false, filled: false, checked: false, adopt: 'none', saved: [], partial: false, failNext: false, noC: false, dup: 0, log: [], clock: 16 * 60 }; },
  can(s, key, c) {
    const P = plan(s, c);
    return ({ start: !s.inp, approve: s.checked && P.ok && s.adopt === 'review', reject: s.checked && s.adopt === 'review', revise: s.adopt === 'rejected', fill: s.noC, retry: s.partial,
      again: s.inp, missing: s.checked && !s.noC && !s.saved.length, fail: s.checked && P.ok && s.adopt === 'review' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const recheck = (n) => { const P = plan(n, c); n.adopt = 'review'; K.log(n, '프로그램', P.ok ? `검산 ${K.won(P.alloc)} + 미배분 ${K.won(P.rest)} = ${K.won(COST)} 일치` : `${P.why} → 배분 확정 중단`, P.ok ? '검산' : '보류', 'S-01'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.inp = true; n.over = true; K.log(n, '프로그램', `공동 비용 전표 S-01 ${K.won(COST)} 입력 · 사업 3개`, '접수', 'S-01'); });
      const b = K.step(a, (n) => { n.filled = true; const P = plan(n, c); K.log(n, '프로그램', P.ok ? `비율 적용·원 미만 버림 → ${P.amts.map((x, i) => `${IDS[i]} ${K.num(x)}`).join(' · ')}` : `${P.why} — 바구니에 넣지 않음`, P.ok ? '배분' : '보류', 'S-01'); });
      const z = K.step(b, (n) => { n.checked = true; recheck(n); });
      const P = plan(b, c);
      return [
        K.frame(a, `① ${K.num(COST / 10000)}만 원 전표가 바구니 3개 위로 옮겨졌어요`, '승인된 비율대로 나눌 준비를 합니다. 바구니 크기는 같습니다.'),
        K.frame(b, P.ok ? (P.rest ? `② 바구니마다 ${K.num(P.amts[0])}원, 가운데 ${P.rest}원 동전이 남았어요` : '② 바구니가 비율대로 채워지고 남는 돈이 없어요') : `② 비율 ${P.why} — 바구니를 채우지 않았어요`, P.ok ? (P.rest ? '원 미만은 버리기 때문에 1원이 남습니다. 아무 바구니에 몰래 넣지 않습니다.' : '비율대로 나누니 원 단위가 딱 맞습니다.') : '비율 합계가 100%가 아니면 나누지 않습니다.', P.ok ? IDS.map((id) => ['v', 'amt-' + id, pctTxt(c.ratio, IDS.indexOf(id), b), 'info']) : []),
        K.frame(z, P.ok ? `③ ${K.num(P.alloc)}원 + 미배분 ${P.rest}원 = ${K.num(COST)}원` : '③ 배분 확정 중단', P.ok ? '검산 칸에서 배분 합계와 미배분 잔액을 더해 원금과 맞춥니다.' : `${P.why}. 승인 비율을 다시 확인해야 합니다.`, P.ok && P.rest ? [['coin', 'chk', '미배분 별도', 'stop']] : []),
      ];
    }
    if (key === 'approve') { const a = K.step(s, (n) => { const P = plan(n, c); n.adopt = 'adopted'; K.log(n, '사람', `승인 비율·미배분 ${K.won(P.rest)} 별도 표시 기준 확인 → 배분표 v1 채택`, '채택', 'S-01');
        IDS.forEach((id, i) => { if (n.failNext && i === 2) { n.failNext = false; n.partial = true; K.log(n, '프로그램', `배분표 v1 ${id}행 저장 실패`, '실패', 'v1'); return; } n.saved.push({ id, amt: P.amts[i] }); K.log(n, '프로그램', `배분표 v1 ${id}행 ${K.won(P.amts[i])} 저장`, '저장', 'v1'); }); });
      return [K.frame(a, a.partial ? `배분표 ${a.saved.length}행만 저장됐어요` : '배분표 v1이 저장됐어요', a.partial ? '빠진 행만 끼워 넣지 않고, 같은 판의 원금과 비율로 전체를 다시 검산합니다.' : '사업별 배분액과 미배분 1원이 한 표에 남았습니다.', [['chk', 'tbl', a.partial ? '일부만 저장' : '저장', a.partial ? 'bad' : 'ok']])]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '배분표 채택 취소 — 계산 초안 보존', '반려', 'S-01'); }), '채택 취소 — 저장된 행 0개', '바구니와 검산 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { recheck(n); }), '다시 검산해 검토에 올렸어요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 전표 S-01 다시 입력 → 이미 배분한 전표 · 추가 0', '제외', 'S-01'); }), '같은 전표가 또 입력됐어요', `바구니에 두 번 넣지 않습니다. 배분 합계 ${K.won(plan(s, c).alloc)} 그대로.`, [['dupV', 'v', '같은 전표', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noC = true; recheck(n); }), '사업 C 비율이 비었어요', '빈 비율을 0%로 보거나 남은 비율로 채우지 않습니다. 배분을 멈춥니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noC = false; K.log(n, '사람', `승인 문서 확인 → C 비율 ${pctTxt(c.ratio, 2, n)} 입력`, '보완', 'S-01'); recheck(n); }), 'C 비율을 채워 다시 나눴어요', '보완한 뒤 전체를 다시 검산합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 저장에서 C행이 실패합니다', 'A·B행만 저장되는 상황을 만듭니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { const P = plan(n, c); K.log(n, '프로그램', `판 v1 원금 ${K.won(COST)}·비율로 전체 재검산 → ${K.won(P.alloc)} + ${K.won(P.rest)} = ${K.won(COST)}`, '검산', 'v1'); n.saved = IDS.map((id, i) => ({ id, amt: P.amts[i] })); n.partial = false; K.log(n, '프로그램', '일부 저장본을 버리고 v1 한 표(3행)로 교체', '복구', 'v1'); });
      return [K.frame(a, '같은 판으로 다시 검산해 한 표로 바꿨어요', '반쪽 표와 새 표가 섞이지 않습니다. 판 번호는 v1 그대로.', [['chk', 'tbl', '한 표로 교체', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const P = plan(s, c), on = s.filled && P.ok;
    return { aAmt: on ? P.amts[0] : 0, bAmt: on ? P.amts[1] : 0, cAmt: on ? P.amts[2] : 0, allocated: on ? P.alloc : 0, rest: on ? P.rest : 0, check: on && s.checked ? P.alloc + P.rest : 0, ratioSum: s.noC ? '확인 필요' : P.sumPct,
      savedRows: s.saved.length, tableVer: s.saved.length ? 1 : 0, vouchers: s.inp ? 1 : 0, dup: s.dup, adopt: { none: '-', review: '검토 대기', adopted: '채택', rejected: '채택 취소' }[s.adopt],
      status: !s.inp ? '-' : !P.ok && s.filled ? P.why : s.partial ? '일부 저장' : s.saved.length === 3 ? '저장 완료' : s.checked ? '검산 일치' : '배분 중' };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.inp ? '공동 비용 전표 입력 전입니다.' : `배분 ${K.won(f.allocated)}, 미배분 ${K.won(f.rest)}, 상태: ${f.status}.`; },
  render(s, c) {
    const P = plan(s, c), on = s.filled && P.ok;
    const v = K.doc({ fid: 'v', title: '공동 비용 S-01', small: true, tag: s.inp ? '배분 대상' : '입력 전', tone: s.filled && !P.ok ? 'stop' : '', lines: [['금액', K.won(COST)], ['나누기', c.ratio === 'eq' ? '균등 · 원 미만 버림' : '승인 비율']] });
    const inbox = K.tray('전표 입력함', !s.inp ? v : (s.dup ? K.tag({ fid: 'dupV', text: 'S-01 다시', sub: `${s.dup}번 · 제외`, tone: 'dim' }) : ''), { empty: '바구니 위로 옮김' });
    const top = K.tray('바구니 위', s.inp ? v : '', { empty: '비어 있음' });
    const basket = (id, i) => K.tray(`사업 ${id} · ${pctTxt(c.ratio, i, s)}`, on ? K.tag({ fid: 'amt-' + id, text: K.num(P.amts[i]) + '원', sub: '배분', tone: 'ok' }) : '', { tone: i === 2 && s.noC ? 'stop' : '', empty: s.filled && !P.ok ? '멈춤' : '비어 있음' });
    const coinTag = K.tag({ fid: 'coin', text: `${P.rest}원`, sub: '미배분', tone: 'stop', big: true });
    const mid = K.tray('남은 동전', on && !s.checked && P.rest ? coinTag : '', { row: true, empty: on && !P.rest ? '남는 돈 없음' : on && s.checked && P.rest ? `미배분 ${K.won(P.rest)} → 검산 칸으로 옮김` : '-' });
    const chk = K.tray('검산 칸', s.checked ? K.sheet({ title: '검산', tone: P.ok ? 'ok' : 'bad', tag: P.ok ? '원금 일치' : P.why, rows: P.ok ? [['배분 합계', K.won(P.alloc)], ['미배분(별도 표시)', K.won(P.rest), P.rest ? 'hit' : '']] : [['비율 합계', P.sumPct == null ? '빈칸 있음' : P.sumPct + '%', 'hit']], total: P.ok ? K.won(P.alloc + P.rest) : '확정 중단', totalLabel: P.ok ? '= 원금' : '결과' }) + (P.ok && P.rest ? coinTag : '') : '', { id: 'chk', empty: '아직 검산 전' });
    const tbl = K.table({ cap: `배분표 v1${s.partial ? ' (일부 저장)' : ''}`, id: 'tbl', cols: ['사업', '배분액', '상태'], empty: '저장한 행 없음', rows: [...s.saved.map((r) => ({ tone: 'ok', cells: [r.id, K.num(r.amt), K.h(K.chip('저장', 'ok'))] })), ...(s.partial ? [{ tone: 'bad', cells: ['C', '-', K.h(K.chip('저장 실패', 'bad'))] }] : [])], foot: s.saved.length === 3 ? ['미배분', K.num(P.rest), '별도'] : null });
    const g = K.gate({ who: '담당자', state: s.adopt === 'review' ? (P.ok ? 'wait' : 'off') : s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'off', label: s.checked && !P.ok ? `${P.why} — 채택할 수 없음` : s.adopt === 'review' ? '승인 비율과 1원 처리 기준 확인' : undefined });
    return K.cols(K.rowsOf(inbox, top), K.rowsOf(K.cols(...IDS.map(basket)), mid), K.rowsOf(chk, g, tbl, s.failNext ? K.note('시험 중: 다음 저장에서 C행 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 3, what: '계산기로 사업별 금액 나누기' }, { n: 1, what: '합계가 안 맞아 1원을 어디 넣을지 고민' }, { n: 3, what: '배분표에 옮겨 적기' }], after: [{ n: 1, what: '승인 비율과 1원 처리 기준 확인' }], note: '교육용 가정: 비율 계산·버림·검산은 프로그램이 하고, 사람은 기준을 한 번 확인합니다.' }; },
};
