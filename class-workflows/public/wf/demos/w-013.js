// W-013 교육 시간표 편성 — 전체 120분 · 강의 50 + 휴식 15 + 실습 60 = 125분 → 종료선을 5분 넘김 → 초안 저장, 조정은 사람이 결정
import * as K from '../kit.js';

const LIMIT = 120, LEC = 50;
// 순수 계산: 구간 길이를 순서대로 누적한다. 길이가 빈 구간이 있으면 합계를 내지 않고, 전체 시간이 비면 초과를 판정하지 않는다.
function calc(s, c) {
  const segs = [{ k: 'lec', name: '강의', min: LEC }, { k: 'rest', name: '휴식', min: c.rest }, { k: 'lab', name: '실습', min: s.noLab ? null : c.lab }];
  let at = 0; for (const g of segs) { g.from = at; g.to = at == null || g.min == null ? null : at + g.min; at = g.to; }
  const limit = s.noLimit ? null : LIMIT, total = at;
  return { segs, limit, total, over: total == null || limit == null ? null : Math.max(0, total - limit) };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.noLab || s.noLimit ? 'need' : s.saveFail ? 'failed' : s.decision || 'review';

export const def = {
  id: 'W-013',
  ask: '강의 50분, 실습 60분 사이에 쉬는 시간 15분을 넣으면 120분 안에 끝날까요?',
  hint: '“과목 입력하기”를 누르면 120분 눈금 위에 블록이 하나씩 놓입니다.',
  cond0: { rest: 15, lab: 60 },
  conds: [
    { key: 'rest', type: 'range', label: '휴식 시간', min: 5, max: 20, step: 5, unit: '분' },
    { key: 'lab', type: 'range', label: '실습 시간', min: 40, max: 70, step: 5, unit: '분' },
  ],
  metrics: [['total', '합계', '분'], ['limit', '전체 시간', '분'], ['over', '초과', '분'], ['status', '시간표 초안', ''], ['saved', '초안 저장', '건']],
  actions: [
    { key: 'start', role: 'event', label: '과목 입력하기 (강의·휴식·실습)' },
    { key: 'approve', role: 'human', label: (s, c) => calc(s, c).over ? `초과 ${calc(s, c).over}분 확인하고 줄일 구간을 직접 정하기` : '초과 없음 확인하고 초안 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '이 초안은 쓰지 않기로 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '결정 취소하고 다시 검토' },
    { key: 'fill', role: 'fix', label: '빈칸에 확인한 시간 넣기' },
    { key: 'retry', role: 'fix', label: '구간 길이 복구해 같은 초안에 다시 저장' },
    { key: 'again', role: 'test', label: '같은 과목 입력 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '전체 교육 시간 칸 비우기' },
    { key: 'fail', role: 'test', label: '시간표 저장을 실패시키기' },
    { key: 'edge', role: 'test', label: '실습 시간 칸 비우기' },
  ],
  script: ['start'],
  init() { return { started: false, stage: 0, noLab: false, noLimit: false, failNext: false, saveFail: false, saved: 0, drafts: 0, dup: 0, decision: null, log: [], clock: 9 * 60 }; },
  can(s, key) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: ['adjust', 'adopted', 'rejected'].includes(p), fill: p === 'need', retry: s.stage >= 3 && s.saveFail,
      again: s.started, missing: p === 'review', fail: p === 'ready' && !s.failNext, edge: p === 'review' })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `과목 입력 접수 · 강의 ${LEC}분 블록 배치 (0~${LEC}분)`, '접수', 'D1'); });
      const b = K.step(a, (n) => { n.stage = 2; const g = calc(n, c).segs; K.log(n, '프로그램', `휴식 ${c.rest}분 삽입 → 실습 시작 ${g[2].from}분으로 밀림 · 실습 끝 ${g[2].to}분`, '누적', 'D1'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `합계 ${r.total}분 − 전체 ${r.limit}분 = 초과 ${r.over}분`, r.over ? '초과' : '충족', 'D1');
        if (n.failNext) { n.failNext = false; n.saveFail = true; K.log(n, '프로그램', '시간표 초안 D1 저장 실패 — 입력한 구간 길이는 보관', '실패', 'D1'); }
        else { n.saved = 1; n.drafts = 1; K.log(n, '프로그램', `초안 D1 저장 · ${r.over ? '조정 대기(자동으로 줄이지 않음)' : '채택 대기'}`, '대기', 'D1'); } });
      const r = calc(z, c);
      return [
        K.frame(a, `① ${LIMIT}분 눈금 위에 강의 ${LEC}분 블록`, '첫 구간은 0분에서 시작합니다. 휴식과 실습은 아직 놓기 전입니다.'),
        K.frame(b, `② 휴식 ${c.rest}분이 들어가며 실습이 오른쪽으로 밀려요`, `실습 ${c.lab}분은 ${r.segs[2].from}분에 시작해 ${r.segs[2].to}분에 끝납니다.`, [['rest', 'lab', `${c.rest}분 밀림`, 'wait']]),
        K.frame(z, r.over ? `③ 종료선을 ${r.over}분 넘겼어요 — 합계 ${r.total}분` : `③ 합계 ${r.total}분, 종료선 안에 들어와요`, z.saveFail ? '계산은 끝났지만 초안 저장이 실패했습니다. 입력한 길이는 남아 있습니다.' : r.over ? '초과를 숨기지도, 실습을 몰래 줄이지도 않습니다. 무엇을 줄일지는 사람이 정합니다.' : '초과 0분. 담당자가 확인하면 초안을 채택합니다.', r.over ? [['over', 'gate', '조정 대기', 'stop']] : []),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = r.over ? 'adjust' : 'adopted'; K.log(n, '사람', r.over ? `초과 ${r.over}분 확인 → 강의·실습·휴식 중 줄일 구간을 직접 정하기로 결정` : `합계 ${r.total}분 확인 → 초안 D1 채택`, r.over ? '결정' : '채택', 'D1'); }), r.over ? '담당자가 조절할 구간을 직접 정하기로 했어요' : '담당자가 초안을 채택했어요', r.over ? '프로그램은 길이를 바꾸지 않습니다. 오른쪽 조건에서 휴식이나 실습 시간을 바꿔 다시 계산해 보세요.' : '시간표 초안 D1이 그대로 쓰입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'rejected'; K.log(n, '사람', '이 초안은 쓰지 않기로 결정', '반려', 'D1'); }), '반려 — 채택된 시간표 0건', `초안 D1과 합계 ${r.total}분, 초과 ${r.over}분 표시는 그대로 남습니다.`)];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '결정 취소 → 최신 길이로 다시 검토', '대기', 'D1'); }), '다시 검토 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 과목 입력 다시 도착 → 초안 D1에 묶음(구간을 두 번 더하지 않음)', '제외', 'D1'); }), '같은 입력이 또 들어왔어요', `초안은 ${s.drafts}개, 합계도 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noLimit = true; n.decision = null; K.log(n, '프로그램', '전체 교육 시간 빈칸 → 초과 판정 보류', '보류', 'D1'); }), '전체 교육 시간이 비어 있어요', `합계 ${r.total}분은 나오지만, 넘었는지는 판정하지 않습니다. “초과 없음”으로 넘기지 않습니다.`)];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.noLab = true; n.decision = null; K.log(n, '프로그램', '실습 시간 빈칸 → 합계 계산 대기(0분으로 채우지 않음)', '보류', 'D1'); }), '실습 시간이 비어 있어요 — 합계 계산 대기', '빈칸을 0분으로 채우면 “시간이 남는다”는 틀린 답이 나옵니다. 실습 블록은 놓지 않고 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { K.log(n, '사람', n.noLab ? `실습 시간 ${c.lab}분 확인해 입력` : `전체 교육 시간 ${LIMIT}분 확인해 입력`, '보완', 'D1'); n.noLab = false; n.noLimit = false; const v = calc(n, c); K.log(n, '프로그램', `다시 누적: 합계 ${v.total}분 · 초과 ${v.over}분`, '계산', 'D1'); }), '확인한 시간으로 다시 계산했어요', '보완된 칸만 채우고 같은 초안에서 이어 갑니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 시간표 초안 저장이 실패합니다', '과목을 입력하면 계산 뒤 저장 단계에서 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', `보관한 구간 길이 3개 복구(${r.segs.map((g) => g.min).join('·')}분) → 누적 재계산 ${r.total}분`, '복구', 'D1'); n.saveFail = false; n.saved = 1; n.drafts = 1; K.log(n, '프로그램', `같은 초안 D1에 저장 · 초과 ${r.over}분`, '저장', 'D1'); }), '구간 길이를 복구해 같은 초안에 저장했어요', `새 초안을 하나 더 만들지 않았습니다. 초안 1개, 합계 ${r.total}분.`)];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s);
    return { total: s.stage === 0 ? '-' : s.stage === 1 ? LEC : r.total == null ? '계산 대기' : r.total, limit: r.limit == null ? '빈칸' : r.limit, over: s.stage >= 3 && r.over != null ? r.over : '-', saved: s.saved, drafts: s.drafts, adopted: p === 'adopted' ? 1 : 0, phase: p,
      status: { ready: '-', prep: '편성 중', need: '보완 대기', failed: '저장 실패', review: r.over ? '조정 대기' : '채택 대기', adjust: '조정 결정', adopted: '채택됨', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '과목을 입력하기 전입니다.';
    if (f.phase === 'need') return s.noLab ? '실습 시간이 비어 합계 계산을 기다립니다. 0분으로 채우지 않았습니다.' : `합계 ${f.total}분. 전체 교육 시간이 비어 초과 여부를 판정하지 않았습니다.`;
    return `합계 ${f.total}분, 전체 ${f.limit}분, 초과 ${f.over}분. 시간표 초안 ${f.status}, 저장 ${f.saved}건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s), [lec, rest, lab] = r.segs, placed = r.segs.filter((g, i) => g.to != null && (i === 0 ? s.stage >= 1 : s.stage >= 2));
    const rows = [{ label: '전체 시간', bars: r.limit == null ? [] : [{ fid: 'limit', from: 0, to: r.limit, text: `전체 ${r.limit}분 · 종료선`, tone: 'dim' }] },
      { label: '시간표', bars: placed.map((g) => ({ fid: g.k, from: g.from, to: g.to, text: `${g.name} ${g.min}`, tone: g.k === 'rest' ? 'wait' : 'ok' })) }];
    if (s.stage >= 3 && r.over) rows.push({ label: '초과', bars: [{ fid: 'over', from: r.limit, to: r.total, text: `+${r.over}`, tone: 'bad', dashed: true }] });
    const pile = [lec, rest, lab].filter((g) => !placed.includes(g)).map((g) => K.tag({ fid: g.k, text: g.name, sub: g.min == null ? '길이 빈칸' : g.min + '분', tone: g.min == null ? 'stop' : g.k === 'rest' ? 'wait' : '', big: true })).join('');
    const tbl = K.table({ cap: '시간표 초안 D1', cols: ['구간', '길이', '누적'], empty: '아직 놓은 구간 없음', rows: placed.map((g) => ({ tone: s.stage >= 3 && r.over && g.to > r.limit ? 'bad' : '', cells: [g.name, g.min + '분', g.to + '분'] })).concat(s.stage >= 2 && lab.min == null ? [{ tone: 'stop', cells: ['실습', '빈칸', K.h(K.chip('계산 대기', 'stop'))] }] : []),
      foot: s.stage >= 3 ? ['합계', r.total == null ? '계산 대기' : r.total + '분', r.over == null ? '초과 판정 보류' : `초과 ${r.over}분`] : undefined });
    const draft = K.tray('초안 보관함', s.stage >= 3 ? K.file({ fid: 'draft', name: '시간표 초안 D1', meta: r.total == null ? '합계 계산 대기' : `합계 ${r.total}분${r.over == null ? '' : ` · 초과 ${r.over}분`}`, tone: s.saveFail ? 'bad' : p === 'need' ? 'stop' : 'ok', tag: s.saveFail ? '저장 실패' : '저장됨' }) : '', { count: s.saved, unit: '개', empty: '아직 초안 없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : ['adjust', 'adopted'].includes(p) ? 'ok' : 'off', label: { review: r.over ? '강의·실습·휴식 중 무엇을 줄일지 결정' : '초과 없음 — 초안 채택 여부 결정', adjust: '줄일 구간을 직접 정하기로 함 · 자동 축소 0건', adopted: '초안 D1 채택', rejected: '반려 — 채택된 시간표 0건', need: '빈칸을 채운 뒤 다시 계산', failed: '저장이 끝난 뒤 검토' }[p] });
    return K.rowsOf(K.timeline({ start: 0, end: 150, tick: 30, fmt: (m) => m + '분', cap: `교육 시간표 0~150분, 종료선 ${LIMIT}분`, rows }),
      K.cols(K.tray('놓을 구간', pile, { row: true, empty: s.started ? '모두 놓았어요' : '입력 전' }), tbl, K.rowsOf(draft, g, s.dup ? K.note(`같은 입력 ${s.dup}번 더 도착 → 초안 한 개로 유지`) : '', s.failNext ? K.note('시험 중: 초안 저장 실패', 'stop') : '')));
  },
  manual() { return { before: [{ n: 3, what: '구간마다 끝나는 시각을 손으로 더하기' }, { n: 1, what: '전체 시간과 비교해 넘는지 확인' }, { n: 1, what: '시간표를 새로 적기' }, { n: 1, what: '줄일 구간 결정' }], after: [{ n: 1, what: '초과 시간을 보고 줄일 구간 결정' }], note: '교육용 가정: 누적과 초과 계산, 초안 저장은 프로그램이 하고, 무엇을 줄일지는 사람이 정합니다. 프로그램은 길이를 스스로 바꾸지 않습니다.' }; },
};
