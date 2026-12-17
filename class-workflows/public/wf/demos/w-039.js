// W-039 여러 장소의 행사 준비물 분배 — 같은 10시 A홀 20명·B홀 30명 · 명찰 1인 1개 · 빔프로젝터 각 1대 요청 · 보유 1대(P1) → 명찰 50개 배분 · 장비 1대 부족 · 장비 확정 0
import * as K from '../kit.js';

const PPL = { A: 20, B: 30 }, BOX = 10, DUR = 120;
const timeOf = (h, c) => (h === 'A' ? 600 : c.bTime * 60);
// 순수 계산(프로그램): 명찰 = 인원 × 1(인원이 비면 계산 보류). 장비는 장소별 사용 시간을 비교해, 같은 시간에 보유 대수보다 요청이 많으면 충돌.
function calc(s, c) {
  const ppl = { A: PPL.A, B: s.noB ? null : PPL.B }, same = timeOf('A', c) < timeOf('B', c) + DUR && timeOf('B', c) < timeOf('A', c) + DUR;
  const units = Array.from({ length: c.proj }, (_, i) => 'P' + (i + 1));
  const conflict = same && units.length < 2, plan = conflict ? { A: null, B: null } : { A: 'P1', B: same ? 'P2' : 'P1' };
  return { ppl, same, units, conflict, plan, tags: (ppl.A || 0) + (ppl.B || 0), short: conflict ? 2 - units.length : 0 };
}
const conf = (s) => Object.values(s.confirmed).filter(Boolean).length;
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : s.noB ? 'need' : s.adopt);

export const def = {
  id: 'W-039',
  ask: '두 홀이 같은 10시에 빔프로젝터를 달라는데, 한 대뿐이면 어떻게 될까요?',
  hint: '“참여 인원 확정”을 누르면 두 홀 도면에 명찰 더미가 나뉩니다.',
  cond0: { proj: 1, bTime: 10 },
  conds: [
    { key: 'proj', type: 'select', label: '보유 빔프로젝터', options: [[1, '1대 (P1)'], [2, '2대 (P1·P2)']] },
    { key: 'bTime', type: 'select', label: 'B홀 행사 시각', options: [[10, '10시 (A홀과 같음)'], [13, '13시']] },
  ],
  metrics: [['tags', '명찰 배분', '개'], ['conflicts', '장비 충돌', '건'], ['short', '장비 부족', '대'], ['equipConfirmed', '장비 확정', '건'], ['blocked', '확정 차단', '건'], ['status', '반출표', '']],
  actions: [
    { key: 'start', role: 'event', label: '참여 인원 확정 (A홀 20 · B홀 30)' },
    { key: 'approve', role: 'human', label: (s, c) => (calc(s, c).conflict ? '배정 우선순위 결정 (인원 많은 B홀에 P1)' : '장비 배정 확인하고 반출표 확정'), tone: 'ok' },
    { key: 'reject', role: 'human', label: '배정안이 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '배정안을 다시 계산해 올리기' },
    { key: 'fill', role: 'fix', label: 'B홀 참여 인원(30명) 보완' },
    { key: 'retry', role: 'fix', label: '장비별 확정 기록 조회 뒤 미완료 장소만 배정' },
    { key: 'again', role: 'test', label: '같은 인원 확정을 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: 'B홀 참여 인원 칸 비우기' },
    { key: 'fail', role: 'test', label: '반출표 저장이 중간에 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'P1을 두 반출표에 강제로 확정해 보기' },
  ],
  script: ['start'],
  init() { return { started: false, stage: 0, adopt: 'review', noB: false, failNext: false, confirmed: { A: null, B: null }, blocked: 0, lookups: 0, dup: 0, log: [], clock: 8 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c), r = calc(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'partial',
      again: s.started, missing: p === 'review' && !conf(s), fail: p === 'review' && !r.conflict && !s.failNext, edge: p === 'review' && r.conflict && !s.blocked })[key];
  },
  apply(s, key, c) {
    const r = calc(s, c), H = (h) => h + '홀';
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; const q = calc(n, c); K.log(n, '프로그램', `명찰 계산: A홀 ${q.ppl.A}개 · B홀 ${q.ppl.B == null ? '보류' : q.ppl.B + '개'} (1인 1개)`, '계산'); });
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', `빔프로젝터 요청 2건 · 보유 ${c.proj}대 · 시간 ${r.same ? '겹침' : '안 겹침'}${r.conflict ? ' → P1 충돌' : ''}`, r.conflict ? '충돌' : '대조', 'P1'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', r.conflict ? `P1 공용 대기 · 두 반출표에 충돌 사유 기록 · 부족 ${r.short}대` : `배정안: A홀 ${r.plan.A} · B홀 ${r.plan.B} → 확인 대기`, '대기'); });
      return [
        K.frame(a, `① 두 홀 도면에 명찰 더미가 ${PPL.A}개와 ${PPL.B}개로 나뉘었어요`, '참여 인원만큼 1인 1개씩입니다. 두 홀 계산은 서로 기다리지 않고 따로 합니다.', [['box', 'hall-A', `${PPL.A}개`, 'info'], ['box', 'hall-B', `${PPL.B}개`, 'info']]),
        K.frame(b, r.conflict ? '② 두 홀에서 같은 장비 P1로 선이 모였어요' : r.same ? '② 장비가 두 대라 홀마다 하나씩' : '② 시간이 달라 P1 한 대로 두 홀을 돌아요', r.conflict ? '같은 시간대에 한 대를 두 곳이 요청했습니다. 겹치는 시간을 표시합니다.' : '같은 시간에 한 장비가 두 곳에 가지 않는지 확인했습니다.', r.conflict ? [['hall-A', 'P1', '10시', 'bad'], ['hall-B', 'P1', '10시', 'bad']] : []),
        K.frame(z, r.conflict ? '③ P1은 공용 대기 칸에 멈추고 두 반출표에 충돌 사유' : '③ 반출표 두 장에 장비 번호가 적혔어요', r.conflict ? `장비 확정 0건, 부족 ${r.short}대. 어느 홀에 줄지, 대체 장비를 구할지는 담당자가 정합니다.` : '담당자가 확인하면 반출표를 확정합니다.', r.conflict ? [['P1', 'out-A', '충돌', 'stop'], ['P1', 'out-B', '충돌', 'stop']] : []),
      ];
    }
    if (key === 'approve') {
      if (r.conflict) { const own = s.confirmed.A === 'P1' ? 'A' : 'B', other = own === 'A' ? 'B' : 'A';
        return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; n.confirmed[own] = 'P1'; K.log(n, '사람', `우선순위 결정: P1 → ${H(own)} · ${H(other)}는 대체 장비 확보 요청`, '결정', 'P1'); }), `P1은 ${H(own)}로, ${H(other)}는 대체 장비 확보`, `한 장비는 한 시간에 한 장소에만 확정됩니다. 부족 ${r.short}대는 그대로 표시합니다.`, [['P1', 'out-' + own, '확정', 'ok']])]; }
      const a = K.step(s, (n) => { n.confirmed.A = r.plan.A; K.log(n, '사람', '배정 확인 → 반출표 저장 시작', '승인'); K.log(n, '프로그램', `A홀 반출표 ${r.plan.A} 확정 저장`, '저장', r.plan.A); });
      if (s.failNext) { const b = K.step(a, (n) => { n.failNext = false; n.adopt = 'partial'; K.log(n, '프로그램', 'B홀 반출표 저장 중 끊김 → B홀 미완료', '중단', 'B홀'); });
        return [K.frame(a, 'A홀 반출표를 먼저 저장했어요', '장비 번호가 반출표에 확정됩니다.'), K.frame(b, '저장이 끊겨 B홀 반출표는 미완료', 'A홀 확정은 남아 있습니다. 같은 장비를 다시 내주지 않도록 기록부터 조회해야 합니다.', [['out-B', 'gate', '미완료', 'stop']])]; }
      const b = K.step(a, (n) => { n.adopt = 'adopted'; n.confirmed.B = r.plan.B; K.log(n, '프로그램', `B홀 반출표 ${r.plan.B} 확정 저장`, '저장', r.plan.B); });
      return [K.frame(b, `반출표 두 장 확정 — A홀 ${r.plan.A} · B홀 ${r.plan.B}`, '같은 시간에 한 장비가 두 곳에 확정되지 않았습니다. 실제 반출은 0건입니다.')];
    }
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.lookups++; K.log(n, '프로그램', `장비별 확정 기록 조회 → ${n.confirmed.A}는 A홀 확정 · B홀만 미완료`, '조회'); n.confirmed.B = r.plan.B; n.adopt = 'adopted'; K.log(n, '프로그램', `B홀만 다시 배정 → ${r.plan.B} 확정 (A홀 다시 저장 안 함)`, '복구', r.plan.B); }), `기록을 먼저 보고 B홀만 ${r.plan.B}로 확정했어요`, 'A홀 반출표는 다시 저장하지 않았습니다.', [['out-A', 'out-B', '이미 확정 · 남은 곳만', 'ok']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.confirmed.A = 'P1'; K.log(n, '프로그램', 'A홀 반출표에 P1 강제 확정', '확정', 'P1'); n.blocked++; K.log(n, '프로그램', 'B홀 반출표에 P1 확정 시도 → 같은 시간 A홀에 이미 확정 · 차단', '차단', 'P1'); }), '두 번째 P1 확정이 막혔어요', 'A홀에 먼저 확정된 P1을 같은 시간 B홀에 또 적지 못합니다. 반출표에는 한 곳만 남습니다.', [['P1', 'out-B', '차단', 'bad']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '배정안 반려 — 반출 확정 0건', '반려'); }), '반려 — 반출표 확정 없음', '명찰 배분과 충돌 표시는 초안으로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', '장비 요청 다시 대조 → 배정안 재요청', '대기'); }), '배정안을 다시 올렸어요', '반려 전 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 인원 확정 재접수 → 명찰·장비 요청 추가 0', '제외'); }), '같은 인원 확정이 또 들어왔어요', `명찰은 ${r.tags}개 그대로입니다. 장비 요청도 두 건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noB = true; K.log(n, '프로그램', 'B홀 참여 인원 빈칸 → B홀 명찰 계산 보류', '보류', 'B홀'); }), 'B홀 참여 인원이 비었어요', '몇 명인지 모르면 명찰을 0개로도, 지난번 숫자로도 채우지 않습니다.', [['hall-B', 'box', '인원 빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noB = false; K.log(n, '사람', `B홀 참여 인원 ${PPL.B}명 확인해 입력`, '보완', 'B홀'); }), `B홀 명찰 ${PPL.B}개를 다시 계산했어요`, 'A홀은 다시 계산하지 않았습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 반출표 저장이 중간에 끊깁니다', '확정하면 A홀 저장 뒤 B홀에서 끊깁니다.')];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.started, done = s.stage >= 3, p = phase(s, c);
    return { tags: on ? r.tags : 0, tagsA: on ? r.ppl.A : 0, tagsB: !on ? 0 : r.ppl.B == null ? '보류' : r.ppl.B, conflicts: s.stage >= 2 && r.conflict ? 1 : 0, short: done ? r.short : 0, assignA: done ? (r.plan.A || '대기') : '-', assignB: done ? (r.plan.B || '대기') : '-',
      equipConfirmed: conf(s), blocked: s.blocked, lookups: s.lookups, hold: on && s.noB ? 1 : 0, phase: p, status: { ready: '-', prep: '계산 중', need: '보완 대기', review: r.conflict ? '충돌 · 결정 대기' : '확인 대기', partial: '저장 중단', adopted: '확정', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '참여 인원 확정 전입니다.';
    return `명찰 ${f.tags}개(A홀 ${f.tagsA} · B홀 ${f.tagsB}), 장비 충돌 ${f.conflicts}건, 부족 ${f.short}대, 장비 확정 ${f.equipConfirmed}건. 반출표는 ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.started, done = s.stage >= 3;
    const pile = (h) => { const n = r.ppl[h]; if (!on || n == null) return []; const first = h === 'A' ? 1 : PPL.A / BOX + 1; return Array.from({ length: n / BOX }, (_, i) => first + i); };
    const nb = (i, tone) => K.tag({ fid: 'n' + i, text: `명찰 ${BOX}`, sub: '묶음', tone });
    const allBoxes = Array.from({ length: (PPL.A + PPL.B) / BOX }, (_, i) => i + 1), placed = pile('A').concat(pile('B'));
    const unit = (u, tone, sub) => K.tag({ fid: u, text: u, sub, tone, big: true });
    const at = (u) => { if (s.confirmed.A === u && s.confirmed.B === u) return 'both'; if (s.confirmed.A === u) return 'A'; if (s.confirmed.B === u) return 'B'; if (done && r.conflict && u === 'P1') return 'wait'; if (done && !r.conflict) return r.plan.A === u ? 'A' : r.plan.B === u ? 'B' : 'store'; return 'store'; };
    const hall = (h) => K.tray(`${h}홀 · ${K.hm(timeOf(h, c))} · ${r.ppl[h] == null ? '인원 빈칸' : r.ppl[h] + '명'}`, pile(h).map((i) => nb(i, 'ok')).join('') + r.units.filter((u) => at(u) === h || (at(u) === 'both' && h === 'A')).map((u) => unit(u, s.confirmed[h] === u ? 'ok' : 'wait', s.confirmed[h] === u ? '확정' : '배정안')).join(''),
      { id: 'hall-' + h, count: on && r.ppl[h] != null ? r.ppl[h] : 0, unit: '개', row: true, tone: on && r.ppl[h] == null ? 'stop' : '', empty: on ? '인원 확인 전' : '인원 확정 전' });
    const store = K.tray('명찰 상자 · 장비 보관함', allBoxes.filter((i) => !placed.includes(i)).map((i) => nb(i, '')).join('') + r.units.filter((u) => at(u) === 'store').map((u) => unit(u, s.stage === 2 && r.conflict ? 'bad' : '', s.stage === 2 && r.conflict ? '요청 2곳' : '보관')).join(''), { id: 'box', row: true, empty: '모두 나감' });
    const waitT = K.tray('공용 대기 칸', r.units.filter((u) => at(u) === 'wait').map((u) => unit(u, 'stop', '충돌 · 대기')).join(''), { count: r.units.filter((u) => at(u) === 'wait').length, unit: '대', row: true, tone: done && r.conflict && !conf(s) ? 'stop' : '', empty: '없음' });
    const out = (h) => K.sheet({ ln: 'out-' + h, title: `${h}홀 반출표`, tag: s.confirmed[h] ? '확정' : p === 'partial' && h === 'B' ? '미완료' : done ? '초안' : '작성 전', tone: s.confirmed[h] ? 'ok' : done && r.conflict ? 'stop' : '',
      rows: [['명찰', r.ppl[h] == null ? '보류' : `${r.ppl[h]}개`], ['빔프로젝터', s.confirmed[h] || (done ? r.plan[h] || '충돌 · 대기' : '-'), done && r.conflict && !s.confirmed[h] ? 'hit' : ''], ['사유', done && r.conflict && !s.confirmed[h] ? (p === 'adopted' ? '대체 장비 확보 요청' : `같은 ${K.hm(timeOf(h, c))} P1 요청 2곳`) : '-']] });
    const tl = K.timeline({ cap: '장비 사용 시간', start: 540, end: 960, tick: 60, rows: ['A', 'B'].map((h) => ({ label: h + '홀', bars: s.stage >= 2 ? [{ from: timeOf(h, c), to: timeOf(h, c) + DUR, text: s.confirmed[h] || r.plan[h] || 'P1?', tone: r.conflict ? 'bad' : 'ok', dashed: r.conflict && !s.confirmed[h] }] : [] })) });
    const g = K.gate({ who: '행사 담당자', state: { ready: 'off', prep: 'off', need: 'off', review: 'wait', partial: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { need: 'B홀 인원을 채운 뒤 결정', review: r.conflict ? '대체 장비 확보 또는 배정 우선순위 결정' : '배정 확인', partial: 'B홀 반출표 미완료 — 기록 조회 뒤 이어 하기', adopted: `장비 확정 ${conf(s)}건 · 실제 반출 0건`, rejected: '반려 — 확정 0건' }[p] });
    return K.rowsOf(K.cols(hall('A'), store, hall('B')), tl, K.cols(out('A'), K.rowsOf(waitT, g, s.blocked ? K.note(`P1 두 번째 확정 ${s.blocked}번 차단`, 'bad') : s.dup ? K.note(`같은 인원 확정 ${s.dup}번 더 → 그대로`) : ''), out('B')));
  },
  manual() { return { before: [{ n: 2, what: '홀마다 인원 보고 명찰 수 세기' }, { n: 2, what: '장비 대장에서 남은 장비 찾기' }, { n: 1, what: '같은 시간 겹치는 요청 찾기' }, { n: 2, what: '반출표 두 장 손으로 쓰기' }], after: [{ n: 1, what: '장비 우선순위·대체 확보 결정' }],
    note: '교육용 가정: 명찰 계산과 장비 충돌 검사는 홀마다 따로 프로그램이 합니다. 사람은 충돌한 장비를 어디에 줄지만 정합니다.' }; },
};
