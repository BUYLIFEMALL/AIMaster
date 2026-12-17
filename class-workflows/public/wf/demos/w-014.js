// W-014 교육장 장비 확인 — 강사 노트북 HDMI 출력 ↔ 교육장 프로젝터 VGA 입력 → 연결선 끊김 1곳 → 호환표의 변환 어댑터 1개를 사이에 끼워 준비표에 추가
import * as K from '../kit.js';

const OUT = 'HDMI', PORT = { VGA: 'VGA', HDMI: 'HDMI', unknown: '미상' };
// 순수 계산: 출력·입력 단자 모양을 대조한다. 모르는 단자는 “맞는다”로도 “어댑터 필요”로도 확정하지 않고 확인 항목으로 뺀다.
function calc(s, c) {
  const out = s.noOut ? null : OUT, inp = s.siteFail ? null : c.input;
  if (out == null) return { kind: 'need', out, inp, mismatch: null, adapters: 0, checks: ['강사 노트북 출력 단자'] };
  if (s.siteFail) return { kind: 'failed', out, inp, mismatch: null, adapters: 0, checks: [] };
  if (inp === 'unknown') return { kind: 'unknown', out, inp, mismatch: null, adapters: 0, checks: ['교육장 프로젝터 입력 단자'] };
  if (inp === out) return { kind: 'match', out, inp, mismatch: 0, adapters: 0, checks: [] };
  return c.adapter ? { kind: 'adapter', out, inp, mismatch: 1, adapters: 1, checks: [] } : { kind: 'none', out, inp, mismatch: 1, adapters: 0, checks: [`${out}→${inp} 대체 장비 보유 여부`] };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.decision || 'review';
const STATUS = { adapter: '검토 대기', match: '검토 대기', unknown: '단자 확인 대기', none: '대체 장비 확인', failed: '조회 실패', need: '보완 대기' };

export const def = {
  id: 'W-014',
  ask: '노트북은 HDMI, 프로젝터는 VGA입니다. 강의장에 가기 전에 알 수 있을까요?',
  hint: '“강의 확정하기”를 누르면 장비 카드 두 장이 배치도 양끝에 놓입니다.',
  cond0: { input: 'VGA', adapter: true },
  conds: [
    { key: 'input', type: 'select', label: '교육장 프로젝터 입력 단자', options: [['VGA', 'VGA'], ['HDMI', 'HDMI'], ['unknown', '미상(현장 정보 없음)']] },
    { key: 'adapter', type: 'toggle', label: '호환표에 HDMI→VGA 변환 어댑터 등록됨' },
  ],
  metrics: [['mismatch', '규격 불일치', '곳'], ['adapters', '어댑터 준비', '개'], ['checks', '확인 항목', '건'], ['status', '준비표', ''], ['ordered', '실제 대여·구매', '건']],
  actions: [
    { key: 'start', role: 'event', label: '강의 확정하기 (실습 1개)' },
    { key: 'approve', role: 'human', label: '현장 보유·호환성 확인하고 준비표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '실제로는 안 맞아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '장비표를 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 출력 단자 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '현장 정보 칸만 다시 불러오기' },
    { key: 'again', role: 'test', label: '같은 강의 확정 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '노트북 출력 단자 칸 비우기' },
    { key: 'fail', role: 'test', label: '현장 장비 목록 조회 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noOut: false, siteFail: false, failNext: false, decision: null, dup: 0, loads: { laptop: 0, site: 0 }, log: [], clock: 16 * 60 }; },
  can(s, key, c) {
    const p = phase(s), k = calc(s, c).kind;
    return ({ start: p === 'ready', approve: p === 'review' && (k === 'adapter' || k === 'match'), reject: p === 'review' && k !== 'failed' && k !== 'need', revise: p === 'rejected', fill: s.stage >= 3 && s.noOut, retry: s.stage >= 3 && s.siteFail,
      again: s.started, missing: p === 'review' && !s.noOut && !s.siteFail, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.loads = { laptop: 1, site: 1 }; n.siteFail = n.failNext; n.failNext = false; K.log(n, '프로그램', '강의 L1 확정 · 강사 장비표 불러옴(노트북 HDMI 출력 1개)', '접수', 'L1');
        K.log(n, '프로그램', n.siteFail ? '현장 장비 목록 조회 실패 — 프로젝터 입력 칸 비어 있음' : `현장 장비표 불러옴(프로젝터 ${PORT[c.input]} 입력 1개)`, n.siteFail ? '실패' : '조회', 'L1'); });
      const r = calc(a, c);
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', r.kind === 'failed' ? '입력 단자를 몰라 대조 보류' : r.kind === 'unknown' ? '입력 단자 미상 → 대조하지 않고 확인 항목으로 분리' : `출력 ${r.out} ↔ 입력 ${r.inp} 대조 → ${r.mismatch ? '불일치 1곳' : '일치'}`, r.mismatch ? '불일치' : '대조', 'L1'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', { adapter: '호환표의 변환 어댑터 1개 → 준비표에 추가 · 담당자 확인 대기', match: '추가 어댑터 0개 · 담당자 확인 대기', unknown: '어댑터 0개 · 단자 확인 1건 남김', none: '호환표에 대체 장비 없음 → 확인 1건 남김', failed: '준비표 작성 보류 — 현장 정보 재조회 필요' }[r.kind], r.kind === 'failed' ? '보류' : '대기', 'L1'); });
      const t3 = { adapter: ['③ 변환 어댑터가 사이에 들어갔어요 — 준비표 +1', '호환표에 등록된 후보일 뿐입니다. 실제로 맞는지는 담당자가 확인합니다.', [['out', 'adp', 'HDMI', 'ok'], ['adp', 'in', 'VGA', 'ok']]], match: ['③ 그대로 연결돼요 — 어댑터 0개', '출력과 입력 모양이 같습니다. 추가 준비물이 없습니다.', [['out', 'in', '같은 HDMI', 'ok']]],
        unknown: ['③ 어댑터 0개, 단자 확인 1건', '모르는 단자에 맞춰 어댑터를 미리 정하지 않습니다. 현장에 물어볼 항목으로 남깁니다.', []], none: ['③ 끼울 장비가 호환표에 없어요 — 확인 1건', '없는 장비를 있다고 적지 않습니다. 보유 여부를 확인 항목에 남깁니다.', [['out', 'in', '끊긴 채', 'bad']]], failed: ['③ 준비표를 만들지 못했어요', '노트북 정보는 그대로 두고, 현장 정보 칸만 다시 불러오면 됩니다.', []] }[r.kind];
      return [
        K.frame(a, a.siteFail ? '① 노트북 카드만 놓였어요 — 현장 정보 조회 실패' : '① 장비 카드 두 장이 배치도 양끝에 놓였어요', '왼쪽은 강사가 가져갈 장비, 오른쪽은 교육장에 있는 장비입니다.'),
        K.frame(b, r.mismatch ? '② 출력과 입력 모양이 달라 선이 끊겼어요' : r.kind === 'match' ? '② 출력과 입력 모양이 같아요' : '② 입력 단자를 몰라 선을 잇지 못했어요', r.mismatch ? `노트북은 ${r.out}, 프로젝터는 ${r.inp}. 케이블 하나로는 이어지지 않습니다.` : r.kind === 'match' ? '같은 HDMI끼리 바로 이어집니다.' : '모르는 것을 “맞는다”로 넘기지 않습니다.', r.mismatch ? [['out', 'in', '모양이 달라요', 'bad']] : r.kind === 'match' ? [['out', 'in', '같은 HDMI', 'ok']] : []),
        K.frame(z, t3[0], t3[1], t3[2]),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'adopted'; K.log(n, '사람', r.adapters ? '현장 보유 여부·어댑터 실제 호환 확인 → 준비표 채택' : '현장 단자 확인 → 준비표 채택(추가 0개)', '채택', 'L1'); }), '담당자가 준비표를 채택했어요', `어댑터 준비 ${r.adapters}개. 이 체험에서 실제 대여·구매는 0건입니다.`, r.adapters ? [['out', 'adp', 'HDMI', 'ok'], ['adp', 'in', 'VGA', 'ok']] : [])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'rejected'; K.log(n, '사람', '제시한 대체 장비가 실제로는 안 맞음 → 반려', '반려', 'L1'); }), '반려 — 채택된 준비표 0건', '장비 카드와 대조 결과는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '장비표 다시 대조 → 검토 재요청(이전 채택 없음)', '대기', 'L1'); }), '다시 검토 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 강의 L1 확정 다시 도착 → 기존 준비표에 묶음', '제외', 'L1'); }), '같은 강의 확정이 또 들어왔어요', `준비표는 한 장, 어댑터는 ${r.adapters}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noOut = true; n.decision = null; K.log(n, '프로그램', '노트북 출력 단자 빈칸 → 보완 대기 · 어댑터 0개', '보류', 'L1'); }), '노트북 출력 단자가 비어 있어요', '보통 HDMI일 거라고 짐작해 어댑터를 넣지 않습니다. 확인 항목 1건으로 남깁니다.')];
    if (key === 'fill') { const a = K.step(s, (n) => { n.noOut = false; K.log(n, '사람', `노트북 출력 단자 ${OUT} 확인해 입력`, '보완', 'L1'); }); return [K.frame(a, '출력 단자를 받아 다시 대조했어요', `${STATUS[calc(a, c).kind]} · 어댑터 ${calc(a, c).adapters}개.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 현장 장비 목록 조회가 실패합니다', '강의를 확정하면 프로젝터 정보만 불러오지 못합니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.siteFail = false; n.loads.site++; K.log(n, '프로그램', `현장 정보 칸만 재조회 → 프로젝터 ${PORT[c.input]} 입력 (노트북 칸은 그대로)`, '복구', 'L1'); const v = calc(n, c); K.log(n, '프로그램', `이 연결만 호환성 재검사 → 불일치 ${v.mismatch == null ? '판정 보류' : v.mismatch + '곳'} · 어댑터 ${v.adapters}개`, '대조', 'L1'); }); const v = calc(a, c);
      return [K.frame(a, '현장 정보 칸만 다시 불러왔어요', `노트북 정보는 다시 읽지 않았습니다. 어댑터 준비 ${v.adapters}개, 확인 ${v.checks.length}건.`, v.adapters ? [['out', 'adp', 'HDMI', 'ok'], ['adp', 'in', 'VGA', 'ok']] : [])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s);
    return { mismatch: s.stage >= 2 && r.mismatch != null ? r.mismatch : '-', adapters: s.stage >= 3 ? r.adapters : 0, checks: s.stage >= 3 ? r.checks.length : 0, prepRows: s.stage >= 3 ? r.adapters : 0, ordered: 0, adopted: p === 'adopted' ? 1 : 0,
      laptopLoads: s.loads.laptop, siteLoads: s.loads.site, phase: p, status: { ready: '-', prep: '대조 중', review: STATUS[r.kind], rejected: '반려', adopted: '채택됨' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '강의가 확정되기 전입니다.';
    return `규격 불일치 ${f.mismatch}곳, 어댑터 준비 ${f.adapters}개, 확인 항목 ${f.checks}건. 준비표 ${f.status}. 실제 대여·구매 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s), on = s.stage >= 1, used = s.stage >= 3 && r.kind === 'adapter';
    const lap = on ? K.doc({ fid: 'lap', ln: 'out', title: '강사 노트북', tag: '가져갈 장비', tone: r.out == null ? 'stop' : '', lines: [['출력 단자', r.out, r.out == null ? 'miss' : ''], ['수량', '1개']] }) : K.tray('강사 쪽', '', { empty: '아직 장비 없음' });
    const prj = on && !s.siteFail ? K.doc({ fid: 'prj', ln: 'in', title: '교육장 프로젝터', tag: '현장 장비', tone: c.input === 'unknown' ? 'stop' : '', lines: [['입력 단자', c.input === 'unknown' ? '' : PORT[c.input], c.input === 'unknown' ? 'miss' : ''], ['수량', '1개']] }) : K.tray('교육장 쪽', '', { tone: s.siteFail ? 'bad' : '', empty: s.siteFail ? '현장 정보 조회 실패' : '아직 장비 없음' });
    const adp = (tone, sub) => K.tag({ fid: 'adp', text: '변환 어댑터', sub, tone, big: true });
    const wire = K.tray('연결', s.stage < 2 ? '' : used ? adp(p === 'adopted' ? 'ok' : p === 'rejected' ? 'bad' : 'wait', 'HDMI→VGA') : K.tag({ text: { match: '바로 연결', adapter: '끊김', none: '끊김', unknown: '단자 모름', failed: '정보 없음', need: '출력 모름' }[r.kind], sub: r.mismatch ? `${r.out} ≠ ${r.inp}` : r.kind === 'match' ? '같은 모양' : '대조 보류', tone: r.kind === 'match' ? 'ok' : r.mismatch ? 'bad' : 'stop', big: true }), { id: 'wire', row: true, empty: '아직 대조 전' });
    const pool = !on ? K.tray('불러올 장비표', K.tag({ fid: 'lap', text: '노트북', sub: '강사 장비표' }) + K.tag({ fid: 'prj', text: '프로젝터', sub: '현장 장비표' }), { row: true }) : '';
    const compat = K.tray('호환표 · 등록된 대체 장비', c.adapter ? (used ? K.note('변환 어댑터 1개를 연결 사이에 끼움') : adp('', 'HDMI→VGA · 1개 등록')) : '', { count: c.adapter ? 1 : 0, unit: '개', row: true, empty: '등록된 대체 장비 없음' });
    const prep = K.table({ cap: '준비표', cols: ['준비물', '수량', '상태'], empty: s.stage >= 3 ? '추가 준비물 없음' : '아직 작성 전', rows: used ? [{ tone: p === 'adopted' ? '' : 'wait', cells: ['HDMI→VGA 어댑터', '1개', K.h(K.chip(p === 'adopted' ? '준비 확정' : p === 'rejected' ? '반려' : '대체 후보', p === 'adopted' ? 'ok' : p === 'rejected' ? 'bad' : 'wait'))] }] : [] });
    const checks = K.tray('확인 항목', s.stage >= 3 ? r.checks.map((t) => K.tag({ text: t, sub: '보유·규격 확인 필요', tone: 'stop' })).join('') : '', { count: s.stage >= 3 ? r.checks.length : 0, tone: s.stage >= 3 && r.checks.length ? 'stop' : '', empty: '없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? (r.kind === 'adapter' || r.kind === 'match' ? 'wait' : 'off') : p === 'rejected' ? 'no' : p === 'adopted' ? 'ok' : 'off', label: p === 'review' ? { adapter: '현장 보유 여부와 어댑터가 실제로 맞는지 확인', match: '현장 단자가 장비표와 같은지 확인', unknown: '현장에 입력 단자를 먼저 확인', none: '대체 장비 보유 여부를 먼저 확인', failed: '현장 정보를 다시 불러온 뒤 검토', need: '출력 단자를 채운 뒤 검토' }[r.kind] : p === 'adopted' ? '준비표 채택 · 실제 대여·구매 0건' : p === 'rejected' ? '반려 — 채택된 준비표 0건' : undefined });
    return K.rowsOf(pool, K.cols(lap, wire, prj), K.cols(compat, K.rowsOf(prep, checks), K.rowsOf(g, s.dup ? K.note(`같은 강의 확정 ${s.dup}번 더 도착 → 준비표 한 장으로 유지`) : '', s.failNext ? K.note('시험 중: 현장 장비 목록 조회 실패', 'stop') : '')));
  },
  manual() { return { before: [{ n: 1, what: '강사에게 노트북 단자 묻기' }, { n: 1, what: '교육장에 전화해 프로젝터 단자 묻기' }, { n: 1, what: '두 단자가 맞는지 따져 보기' }, { n: 1, what: '대체 장비 찾기' }, { n: 1, what: '준비표에 적기' }], after: [{ n: 1, what: '현장 보유 여부와 어댑터 호환 확인 뒤 채택' }], note: '교육용 가정: 장비표 대조와 대체 후보 찾기는 프로그램이 하고, 실제로 맞는지는 사람이 한 번 확인합니다.' }; },
};
