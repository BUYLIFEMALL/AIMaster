// W-084 자막 용어 표기 통일 — 자막 3줄 ‘워크 에이아이’·‘워크AI’·‘Work AI’ → 용어집 표준 WorkAI로 교정 후보 3줄 · 시각·순서 변경 0
// (가) 작업물과 통: 자막 막대 s1~s3(시간 눈금 고정) · 원본 자막 문서(잠금) · 표기 조각 v1~v3(원본 자막 통 → 용어집 대조 통 → 교정 후보표 행) · 용어집 표준 std · 교정본 파일 out · 편집자 관문
// (나) 장면 ① 시간 눈금을 고정한 채 자막 3줄과 용어집을 나란히 펼침(표기 조각은 원본 통에) ② 표기 조각 3개가 대조 통으로 옮겨지며 std로 연결선 3개(규칙 일치 칩)
//      ③ 조각이 교정 후보표 행으로 옮겨지고 “전 → 후” 글자가 나란히, 번호·시각 칸은 원본 그대로
// (다) 조건 lock2 = “2번 줄을 고유 인용으로 잠그기” → 교정 후보 2줄 · 유지 1줄(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 후보 3 · 시각 변경 0 · 순서 변경 0 · 교정본 3줄 저장 / 중복 → 3 그대로 / 누락 3번 줄 시각 빈칸 → 후보 2 · 보완 대기 / 반려 → 저장 0
//      실패 start·fail·approve → 저장 끊김 · 원본 유지 · 승인 3줄 기록 → retry 번호별 승인분만 다시 적용 → 저장 3 / 개별 예외 edge 2번 줄 ‘워크’ → 후보 2 · 수동 검토 1
// ※ 4.2절: 용어집에 정확히 있는 표기는 규칙(프로그램)으로 찾는다. AI 보조는 원문 분류대로 남기되, 용어집 밖 비슷한 표기(‘워크’)를 짚는 데 쓴다.
import * as K from '../kit.js';

const STD = 'WorkAI', VARS = ['워크 에이아이', '워크AI', 'Work AI'];
const BASE = [{ no: 1, t: 12.0, txt: '오늘은 워크 에이아이로 회의록을 정리해요', v: '워크 에이아이' }, { no: 2, t: 15.4, txt: '워크AI가 요약을 만들어 줘요', v: '워크AI' }, { no: 3, t: 19.8, txt: 'Work AI 설정은 이렇게 해요', v: 'Work AI' }];
const ss = (t) => `00:${t.toFixed(1).padStart(4, '0')}`;
// 순수 계산(프로그램): 자막마다 용어집과 정확히 맞는지 보고 상태를 정한다. 교정본은 글자만 바꾸고 번호·시각은 원본 값을 그대로 복사한다.
function calc(s, c) {
  const lines = BASE.map((l) => (s.edge && l.no === 2 ? { ...l, txt: '워크가 요약을 만들어 줘요', v: '워크' } : { ...l }));
  for (const l of lines) l.st = c.lock2 && l.no === 2 ? 'keep' : s.noTime && l.no === 3 ? 'hold' : VARS.includes(l.v) ? 'cand' : 'manual';
  const fixed = lines.map((l) => ({ no: l.no, t: l.t, txt: l.st === 'cand' ? l.txt.replace(l.v, STD) : l.txt }));
  const n = (st) => lines.filter((l) => l.st === st).length;
  return { lines, fixed, cand: n('cand'), keep: n('keep'), hold: n('hold'), manual: n('manual'), timeChanged: fixed.filter((f, i) => f.t !== BASE[i].t).length, orderChanged: fixed.filter((f, i) => f.no !== i + 1).length };
}
const phase = (s, c) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.noTime ? 'need' : s.rejected ? 'rejected' : s.saveFail ? 'failed' : s.saved ? 'done' : 'review';
const STATUS = { ready: '-', prep: '대조 중', need: '보완 대기', rejected: '반영 안 함', failed: '저장 실패 · 원본 유지', done: '교정본 저장', review: '편집자 확인 대기' };

export const def = {
  id: 'W-084',
  ask: '자막 세 줄에 같은 프로그램 이름이 세 가지로 적혀 있어요. 고치다가 시간이 밀리면 어떡하죠?',
  hint: '“자막 등록하기”를 누르면 자막 3줄과 용어집이 나란히 펼쳐집니다.',
  cond0: { lock2: false },
  conds: [{ key: 'lock2', type: 'toggle', label: '2번 줄을 고유 인용으로 잠그기' }],
  metrics: [['candidates', '교정 후보', '줄'], ['kept', '그대로 유지', '줄'], ['manual', '수동 검토', '줄'], ['timeChanged', '시각 변경', '건'], ['orderChanged', '순서 변경', '건'], ['saved', '교정본 저장', '줄']],
  actions: [
    { key: 'start', role: 'event', label: '자막 3줄 등록하기' },
    { key: 'approve', role: 'human', label: (s, c) => `예외 구분하고 후보 ${calc(s, c).cand}줄 반영`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '반영하지 않기', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '후보를 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '3번 줄 시각 원본에서 다시 넣기' },
    { key: 'retry', role: 'fix', label: '승인된 줄만 번호별로 다시 적용' },
    { key: 'again', role: 'test', label: '같은 자막 파일 다시 등록하기' },
    { key: 'missing', role: 'test', label: '3번 줄 시각이 빈 자막으로 바꾸기' },
    { key: 'fail', role: 'test', label: '다음 교정본 저장이 끊기게 하기' },
    { key: 'edge', role: 'test', label: '2번 줄을 모호한 ‘워크’로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noTime: false, edge: false, failNext: false, saveFail: false, saved: 0, approvedLines: 0, rejected: false, dup: 0, aiFound: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'failed',
      again: s.started, missing: p === 'review', fail: p === 'review' && !s.failNext, edge: p === 'review' && !s.edge })[key];
  },
  apply(s, key, c) {
    const scan = (n) => { const r = calc(n, c); n.aiFound = r.manual; K.log(n, 'AI', r.manual ? `용어집 밖 비슷한 표기 ${r.manual}건(“워크”) → ${STD}일 수도 있음, 사람 확인 필요` : '용어집 밖 비슷한 표기 0건 (규칙 일치분만으로 충분)', '제안'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `자막 ${BASE.length}줄 등록 · 번호·시각 잠금`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); K.log(n, '프로그램', `용어집 등록 표기와 정확히 일치 ${r.lines.filter((l) => VARS.includes(l.v)).length}줄 → 표준 ${STD}`, '대조'); scan(n); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `교정 후보 ${r.cand}줄 · 유지 ${r.keep} · 보완 ${r.hold} · 시각 변경 ${r.timeChanged}`, '대기'); });
      const r = calc(z, c);
      return [
        K.frame(a, '① 시간 눈금을 고정하고 자막 3줄과 용어집을 펼쳤어요', '원본 자막은 잠가 두고, 고친 글은 따로 만듭니다.'),
        K.frame(b, `② 표기 3가지가 같은 표준 ${STD}로 이어졌어요`, '용어집에 있는 표기라 규칙으로 바로 찾습니다. AI는 용어집 밖의 비슷한 표기만 더 찾아 봅니다.', r.lines.filter((l) => l.st !== 'hold').map((l) => ['v' + l.no, 'std', '', l.st === 'keep' ? 'dim' : 'ok'])),
        K.frame(z, `③ 교정 후보 ${r.cand}줄 — 번호와 시각은 그대로`, `글자만 바꾼 후보입니다. 시각 변경 ${r.timeChanged}건, 순서 변경 ${r.orderChanged}건.`),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.approvedLines = r.cand; K.log(n, '사람', `편집자가 동음어·인용 예외 확인 → ${r.fixed.filter((f, i) => r.lines[i].st === 'cand').map((f) => f.no + '번').join('·')} 반영 승인`, '승인'); });
      const b = K.step(a, (n) => { if (n.failNext) { n.failNext = false; n.saveFail = true; K.log(n, '프로그램', '교정본 저장 중 끊김 → 원본 자막 그대로 유지', '실패'); } else { n.saved = r.cand; K.log(n, '프로그램', `교정본에 ${r.cand}줄 저장 · 원본 자막은 그대로`, '저장'); } });
      return [K.frame(a, `편집자가 ${r.cand}줄 반영을 승인했어요`, '승인은 줄 번호마다 기록됩니다.'), K.frame(b, b.saveFail ? '저장이 끊겼어요 — 원본은 그대로' : `교정본에 ${r.cand}줄 저장`, b.saveFail ? '반쯤 바뀐 파일을 남기지 않습니다. 승인 기록은 남아 다시 적용할 수 있습니다.' : '새 파일로 저장했습니다. 영상 파일과 원본 자막은 바꾸지 않았습니다.', b.saveFail ? [] : [['v1', 'out', '', 'ok']].filter(() => r.lines[0].st === 'cand'))];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '교정 후보 반영 안 함', '반려'); }), '반영 안 함 — 저장 0줄', '후보와 원본은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', `후보 다시 대조 → ${r.cand}줄 확인 재요청`, '대기'); }), '다시 편집자 확인 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 자막 파일 다시 등록 → 줄 번호가 같아 새 후보 0줄', '제외'); }), '같은 자막이 또 들어왔어요', `자막 ${BASE.length}줄, 후보 ${r.cand}줄 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noTime = true; K.log(n, '프로그램', '3번 줄 시각 빈칸 → 그 줄은 교정 보류 · 보완 대기', '보류', '3번'); }), '3번 줄 시각이 비어 있어요', '시각을 모르는 줄은 고치지 않습니다. 0초로 채우지도 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noTime = false; K.log(n, '사람', '3번 줄 시각 00:19.8 원본에서 확인', '보완', '3번'); }), '3번 줄 시각을 되찾았어요', '다시 후보에 올립니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 저장이 끊깁니다', '승인한 뒤 교정본 저장이 실패합니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.saveFail = false; n.saved = n.approvedLines; K.log(n, '프로그램', `줄 번호별 승인 기록 ${n.approvedLines}줄만 다시 적용 → 저장`, '복구'); }), '승인된 줄만 다시 적용했어요', `${s.approvedLines}줄 저장. 승인 안 된 줄은 건드리지 않습니다.`)];
    if (key === 'edge') { const a = K.step(s, (n) => { n.edge = true; scan(n); }); return [K.frame(a, '2번 줄이 모호한 ‘워크’예요 — 수동 검토', '용어집에 없는 표기라 규칙으론 못 고칩니다. AI가 “WorkAI일 수도”라고 짚고, 정하는 건 편집자입니다.', [['v2', 'std', '확실하지 않음', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3;
    return { lines: s.started ? BASE.length : 0, candidates: on ? r.cand : 0, kept: on ? r.keep : 0, manual: on ? r.manual : 0, hold: on ? r.hold : 0, timeChanged: r.timeChanged, orderChanged: r.orderChanged,
      saved: s.saved, approvedLines: s.approvedLines, original: '유지', aiFound: s.aiFound, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '자막을 등록하기 전입니다.';
    return `교정 후보 ${f.candidates}줄, 유지 ${f.kept}줄, 수동 검토 ${f.manual}줄. 시각 변경 ${f.timeChanged}건. 교정본 저장 ${f.saved}줄. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), CH = { cand: ['규칙 일치', 'ok'], keep: ['인용 유지', 'dim'], hold: ['시각 빈칸', 'stop'], manual: ['수동 검토', 'ai'] };
    const tl = K.timeline({ start: 10, end: 25, tick: 5, fmt: (m) => `00:${String(m).padStart(2, '0')}`, cap: '자막 시간 눈금(고정)', rows: [{ label: '자막', bars: s.started ? r.lines.map((l) => ({ fid: 's' + l.no, from: l.t, to: l.t + 3, text: l.no + '번', tone: s.stage >= 3 ? CH[l.st][1] : '' })) : [] }] });
    const vt = (l) => K.tag({ fid: 'v' + l.no, text: l.v, sub: `${l.no}번`, tone: s.stage >= 2 ? CH[l.st][1] : '' });
    const orig = K.doc({ title: '원본 자막', tag: '잠금', lines: r.lines.map((l) => [`${l.no} · ${s.noTime && l.no === 3 ? '' : ss(l.t)}`, l.txt, s.noTime && l.no === 3 ? 'miss' : '']) });
    const left = s.started ? K.rowsOf(orig, s.stage < 2 ? K.tray('찾은 표기', r.lines.map(vt).join(''), { row: true }) : '') : K.tray('원본 자막', '', { empty: '아직 등록 전' });
    const gloss = K.doc({ ln: 'std', title: '표준 용어집', tag: STD, lines: [['표준', STD], ['등록 표기', VARS.join(' · ')]] });
    const mid = s.stage === 2 ? K.rowsOf(gloss, K.tray('용어집 대조', r.lines.map(vt).join(''), { row: true })) : gloss;
    const ai = s.stage >= 2 ? K.aiBox('표기 차이 탐색', K.note(r.manual ? '용어집 밖 비슷한 표기: “워크” → WorkAI일 수도 (확실하지 않음)' : '용어집 밖 비슷한 표기 0건 — 이번엔 규칙만으로 충분', 'ai')) : '';
    const tbl = K.table({ cap: '교정 후보표', cols: ['번호·시각', '전 → 후', '판정'], empty: s.stage >= 3 ? '' : '대조 전', rows: s.stage >= 3 ? r.lines.map((l, i) => ({ fid: 'v' + l.no, tone: l.st === 'hold' ? 'stop' : '', cells: [`${l.no} · ${l.st === 'hold' ? '빈칸' : ss(r.fixed[i].t)}`, l.st === 'cand' ? `${l.v} → ${STD}` : l.v, K.h(K.chip(CH[l.st][0], CH[l.st][1]))] })) : [] });
    const out = K.file({ fid: 'out', name: '교정본 자막', meta: `${s.saved}줄 반영 · 번호·시각 원본 그대로`, tag: s.saveFail ? '저장 실패' : s.saved ? '저장됨' : '아직', tone: s.saveFail ? 'bad' : s.saved ? 'ok' : 'wait' });
    const g = K.gate({ who: '편집자', state: { review: 'wait', done: 'ok', failed: 'ok', rejected: 'no' }[p] || 'off', label: { review: '동음어·인용문 예외를 구분해 반영', done: `${s.saved}줄 반영 · 영상 편집 0`, failed: `승인 ${s.approvedLines}줄 기록 · 저장만 다시`, rejected: '반영 안 함 — 저장 0줄', need: '빈 시각을 채운 뒤 확인' }[p] });
    return K.rowsOf(tl, K.cols(left, K.rowsOf(mid, ai), K.rowsOf(tbl, s.stage >= 3 ? K.rowsOf(out, g) : '', s.dup ? K.note(`같은 자막 ${s.dup}번 더 등록 → 후보 그대로`) : '', s.failNext ? K.note('시험 중: 다음 저장 끊김', 'stop') : '')));
  },
  manual() { return { before: [{ n: 3, what: '자막 줄마다 제품명 표기 눈으로 찾기' }, { n: 3, what: '한 줄씩 고쳐 쓰기' }, { n: 3, what: '고친 뒤 시각이 밀렸는지 다시 맞춰 보기' }], after: [{ n: 1, what: '예외(인용·동음어)를 구분하고 후보 반영' }], note: '교육용 가정: 용어집에 있는 표기는 규칙으로 찾고, AI는 용어집 밖 비슷한 표기만 짚습니다. 시각·순서는 프로그램이 원본 그대로 복사합니다. 실제 영상 편집은 하지 않습니다.' }; },
};
