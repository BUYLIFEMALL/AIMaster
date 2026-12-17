// W-089 영상 게시 전 자료 사용 기록 점검 — 편집선의 음원 A·B → 자료 사용표 → 하나씩 근거 대조(A 공개 근거 있음, B 근거 없음) → 게시 전 검토표에서 B만 확인 대기 · 자동 게시 0
// (가) 작업물과 통: 편집선 음원 조각 clip-A·clip-B(시간선) · 자료 사용표 행 A·B(사용표 → B는 확인 대기 통으로) · 근거 파일 evA·evB(근거 자료함 → 사용표 A·B 행 칸) · 반복 막대 · 게시 책임자 관문
// (나) 장면 ① 편집선의 두 음원 조각이 자료 사용표 행 A·B로 복사됨 ② 하나씩 반복: A 검사(1/2, 남은 1) → 근거 파일 evA가 근거 자료함에서 A 행으로 이동 · B 검사(2/2, 남은 0) → 빈 첨부 칸
//      ③ 게시 전 검토표에서 B 행만 “확인 대기” 통으로 이동
// (다) 조건 bEv = B에 붙은 근거(없음 / 공개 범위 확인된 파일 / 내부용 근거만) → 공개 파일이면 근거 연결 2(원고 직접 바꿔 보기) · 내부용이면 범위 불일치 보류(고유 예외)
// (라) 기본 start·approve → 근거 연결 1 · 검토 대기 1 · 자동 게시 0 / 중복 → 자산 2 그대로 / 누락 A 근거의 사용 범위 칸 빈칸 → 연결 0 · 대기 2 · 보완 대기 / 반려 → 게시 0
//      실패 fail(B 근거 조회 끊김)·start → 조회 실패 1(파일 부재와 구분) → retry B만 다시 조회 → 파일 없음 1 · A 1 그대로 / 개별 예외 bEv 내부용 → 불일치 1 · 보류 1
import * as K from '../kit.js';

const ASSETS = [{ k: 'A', name: '음원 A', from: 5, to: 80 }, { k: 'B', name: '음원 B', from: 190, to: 240 }];
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
// 순수 계산(프로그램, AI 없음): 자산마다 근거 기록을 찾아 공개 범위가 “이 채널 공개”인지 본다. 조회 실패와 파일 없음은 다른 상태다.
function judge(s, c, k) {
  if (k === 'A') return s.noScopeA ? 'hold' : 'ok';
  if (s.lookFail) return 'fail';
  return { none: 'absent', public: 'ok', internal: 'mismatch' }[c.bEv];
}
const evOf = (s, c, k) => k === 'A' ? { name: 'A 근거.pdf', scope: s.noScopeA ? '' : '이 채널 공개' } : c.bEv === 'public' ? { name: 'B 근거.pdf', scope: '이 채널 공개' } : c.bEv === 'internal' ? { name: 'B 내부 메모.pdf', scope: '내부용' } : null;
function calc(s, c) {
  const st = ASSETS.map((a) => (s.checked > ASSETS.indexOf(a) ? judge(s, c, a.k) : 'todo'));
  const n = (x) => st.filter((v) => v === x).length;
  return { st, ok: n('ok'), pend: st.filter((v) => v !== 'ok' && v !== 'todo').length, absent: n('absent'), mismatch: n('mismatch'), hold: n('hold'), fail: n('fail') };
}
const phase = (s, c) => { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; const r = calc(s, c); return r.hold ? 'need' : r.fail ? 'failed' : s.rejected ? 'rejected' : s.decided ? 'done' : 'review'; };
const STATUS = { ready: '-', prep: '대조 중', need: '보완 대기', failed: '근거 조회 실패', rejected: '반려', done: '공개 여부 결정', review: '게시 책임자 확인 대기' };
const WORD = { ok: ['근거 연결', 'ok'], absent: ['근거 파일 없음', 'stop'], mismatch: ['범위 불일치', 'stop'], hold: ['범위 칸 빈칸', 'stop'], fail: ['조회 실패', 'bad'], todo: ['검사 전', 'wait'] };

export const def = {
  id: 'W-089',
  ask: '영상에 쓴 음원 두 개, 올리기 직전인데 둘 다 써도 된다는 근거가 있나요?',
  hint: '“편집 완료 표시하기”를 누르면 편집선의 음원이 자료 사용표로 복사됩니다.',
  cond0: { bEv: 'none' },
  conds: [{ key: 'bEv', type: 'select', label: 'B에 붙은 근거', options: [['none', '근거 파일 없음'], ['public', '공개 범위 확인된 파일'], ['internal', '내부용 근거만']] }],
  metrics: [['assets', '사용 자산', '개'], ['linked', '근거 연결', '개'], ['pending', '검토 대기', '개'], ['mismatch', '범위 불일치', '개'], ['autoPublished', '자동 게시', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '편집 완료 표시하기' },
    { key: 'approve', role: 'human', label: (s, c) => calc(s, c).pend ? '파일 내용·범위 확인하고 공개 보류 결정' : '파일 내용·범위 확인하고 공개 가능 결정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '검토표 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '검토표 다시 만들어 올리기' },
    { key: 'fill', role: 'fix', label: 'A 근거의 사용 범위 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '조회 실패한 B만 다시 조회' },
    { key: 'again', role: 'test', label: '같은 편집본 다시 표시하기' },
    { key: 'missing', role: 'test', label: 'A 근거의 사용 범위 칸 비우기' },
    { key: 'fail', role: 'test', label: 'B 근거 조회가 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, checked: 0, lookFail: false, failNext: false, noScopeA: false, decided: false, rejected: false, dup: 0, requeried: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'failed',
      again: s.started, missing: p === 'review' || p === 'done', fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const one = (n, i) => { n.checked = i + 1; const a = ASSETS[i], j = judge(n, c, a.k), e = evOf(n, c, a.k);
      K.log(n, '프로그램', `${i + 1}/${ASSETS.length} ${a.name}: ${j === 'fail' ? '근거 기록 조회 끊김(파일 유무 모름)' : e ? `${e.name} · 범위 ${e.scope || '빈칸'}` : '근거 파일 없음'} → ${WORD[j][0]}`, j === 'ok' ? '연결' : '보류', a.k); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.lookFail = n.failNext; n.failNext = false; K.log(n, '프로그램', `편집 완료 → 사용 자산 ${ASSETS.length}개(음원 A·B)를 자료 사용표로 복사`, '접수'); });
      const b1 = K.step(a, (n) => { n.stage = 2; one(n, 0); });
      const b2 = K.step(b1, (n) => one(n, 1));
      const z = K.step(b2, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `게시 전 검토표: 연결 ${r.ok} · 확인 대기 ${r.pend} · 자동 게시 0`, '대기'); });
      const r = calc(z, c), bj = r.st[1];
      return [
        K.frame(a, '① 편집선의 음원 두 조각이 자료 사용표로 복사됐어요', '원본 편집선은 그대로 두고, 표에 같은 이름·구간으로 옮겨 적습니다.', [['clip-A', 'A', '', 'info'], ['clip-B', 'B', '', 'info']]),
        K.frame(b1, `② 하나씩: 1/2 음원 A — ${WORD[judge(b1, c, 'A')][0]}`, '한 자산을 끝내고 남은 자산을 확인합니다. 남은 1개.', judge(b1, c, 'A') === 'ok' ? [['evA', 'A', '근거', 'ok']] : []),
        K.frame(b2, `② 하나씩: 2/2 음원 B — ${WORD[bj][0]}`, bj === 'fail' ? '조회가 끊긴 것과 파일이 없는 것은 다릅니다. 지금은 “모름”입니다.' : bj === 'ok' ? '공개 범위가 확인된 파일이 붙었습니다. 남은 0개.' : bj === 'mismatch' ? '근거는 있지만 내부용이라 공개 영상엔 맞지 않습니다.' : '첨부 칸이 비어 있습니다. 남은 0개.'),
        K.frame(z, r.pend ? `③ 검토표에서 ${ASSETS.filter((x, i) => r.st[i] !== 'ok').map((x) => x.k).join('·')}만 확인 대기로` : '③ 두 음원 모두 근거 연결', '근거가 없거나 범위가 불명확한 자산은 승인 칸으로 가지 않습니다. 자동 게시 0건.', r.pend ? [['B', 'gate', '확인 대기', 'stop']].filter(() => bj !== 'ok') : []),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decided = true; K.log(n, '사람', `게시 책임자가 근거 파일 내용·범위 확인 → ${r.pend ? `공개 보류 (확인 대기 ${r.pend}개)` : '공개 가능'} 결정`, '결정'); }), r.pend ? '게시 책임자가 공개 보류를 결정했어요' : '게시 책임자가 공개 가능을 결정했어요', `근거 연결 ${r.ok}개만 확인됐습니다. 자동 게시는 0건, 실제 게시도 사람이 따로 합니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.decided = false; K.log(n, '사람', '검토표 반려', '반려'); }), '반려 — 게시 0건', '사용표와 근거 기록은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '검토표 다시 작성 → 확인 재요청', '대기'); }), '다시 게시 책임자 확인 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 편집본 다시 표시 → 같은 자산이라 새 행 0', '제외'); }), '같은 편집본이 또 들어왔어요', `자산 ${ASSETS.length}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noScopeA = true; n.decided = false; K.log(n, '프로그램', 'A 근거의 사용 범위 칸 빈칸 → A도 보류 · 보완 대기', '보류', 'A'); }), 'A 근거에 사용 범위가 비어 있어요', '파일이 있어도 범위를 모르면 승인하지 않습니다. 근거 연결 0개.', [['A', 'gate', '범위 빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noScopeA = false; K.log(n, '사람', 'A 근거 파일 열어 범위 “이 채널 공개” 확인', '보완', 'A'); }), 'A의 사용 범위를 채웠어요', '다시 근거 연결로 돌아갑니다.', [['evA', 'A', '', 'ok']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: B 근거 조회가 끊깁니다', '편집 완료를 누르면 B 차례에서 조회가 끊깁니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.lookFail = false; n.requeried++; const j = judge(n, c, 'B'); K.log(n, '프로그램', `미확인 B만 다시 조회 → ${WORD[j][0]} · A 결과는 그대로`, '복구', 'B'); });
      return [K.frame(a, `B만 다시 조회했어요 — ${WORD[judge(a, c, 'B')][0]}`, '이미 확인한 A는 다시 조회하지 않았습니다.')]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c);
    return { assets: s.started ? ASSETS.length : 0, checked: s.checked, linked: r.ok, pending: s.stage >= 3 ? r.pend : 0, absent: r.absent, mismatch: r.mismatch, lookupFail: r.fail, hold: r.hold,
      approvedAssets: s.decided ? r.ok : 0, autoPublished: 0, requeried: s.requeried, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '편집 완료 전입니다.';
    return `자산 ${f.assets}개 중 검사 ${f.checked}개, 근거 연결 ${f.linked}개, 확인 대기 ${f.pending}개(조회 실패 ${f.lookupFail}·파일 없음 ${f.absent}·범위 불일치 ${f.mismatch}). 자동 게시 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on3 = s.stage >= 3;
    const tl = K.timeline({ start: 0, end: 300, tick: 60, fmt: mmss, cap: '영상 편집선 5분', rows: [{ label: '영상', bars: [{ from: 0, to: 300, text: '본편', tone: 'dim' }] }, { label: '음원', bars: ASSETS.map((a) => ({ fid: 'clip-' + a.k, from: a.from, to: a.to, text: a.name, tone: s.started ? WORD[r.st[ASSETS.indexOf(a)]][1] : '' })) }] });
    const ev = (k) => { const e = evOf(s, c, k); return e ? K.file({ fid: 'ev' + k, name: e.name, meta: e.scope || '범위 빈칸', tone: e.scope === '이 채널 공개' ? 'ok' : 'stop' }) : ''; };
    const placed = (k) => s.checked > ASSETS.findIndex((a) => a.k === k) && !(k === 'B' && s.lookFail);
    const lib = K.tray('근거 자료함', ASSETS.filter((a) => !placed(a.k)).map((a) => ev(a.k)).join(''), { row: true, empty: '모두 행에 붙음' });
    const row = (a, i) => ({ fid: a.k, tone: r.st[i] === 'ok' ? '' : r.st[i] === 'todo' ? '' : 'stop', cells: [`${a.name} ${mmss(a.from)}`, K.h(placed(a.k) ? ev(a.k) || K.chip('빈 첨부 칸', 'stop') : K.chip(r.st[i] === 'fail' ? '조회 실패' : '대기', r.st[i] === 'fail' ? 'bad' : 'wait')), K.h(K.chip(WORD[r.st[i]][0], WORD[r.st[i]][1]))] });
    const use = K.table({ cap: '자료 사용표', cols: ['자산', '근거', '판정'], empty: s.started ? '모두 확인 대기로 이동' : '편집 완료 전', rows: s.started ? ASSETS.map(row).filter((x, i) => !(on3 && r.st[i] !== 'ok')) : [] });
    const wait = K.tray('확인 대기', on3 ? ASSETS.map((a, i) => r.st[i] !== 'ok' ? K.tag({ fid: a.k, text: a.name, sub: WORD[r.st[i]][0], tone: WORD[r.st[i]][1] }) : '').join('') : '', { count: on3 ? r.pend : 0, unit: '개', row: true, tone: on3 && r.pend ? 'stop' : '', empty: on3 ? '없음' : '검토표 전' });
    const loop = s.stage >= 2 ? K.meter({ label: '하나씩 검사', value: s.checked, max: ASSETS.length, text: `${s.checked}/${ASSETS.length} · 남은 ${ASSETS.length - s.checked}` }) : '';
    const g = K.gate({ who: '게시 책임자', state: { review: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '파일 내용과 사용 범위를 보고 공개 여부 결정', done: `${r.pend ? '공개 보류' : '공개 가능'} 결정 · 자동 게시 0건`, rejected: '반려 — 게시 0건', need: '빈 범위를 채운 뒤 결정', failed: '조회 실패분을 다시 본 뒤 결정' }[p] });
    return K.rowsOf(tl, K.cols(K.rowsOf(lib, loop), K.rowsOf(use, wait, on3 ? g : '', s.dup ? K.note(`같은 편집본 ${s.dup}번 더 → 자산 ${ASSETS.length}개 그대로`) : '', s.failNext ? K.note('시험 중: B 근거 조회 끊김', 'stop') : '')));
  },
  manual() { return { before: [{ n: 2, what: '음원마다 근거 파일을 폴더에서 찾기' }, { n: 2, what: '파일을 열어 사용 범위 읽기' }, { n: 1, what: '빠진 근거 목록 따로 적기' }, { n: 1, what: '공개 여부 결정' }], after: [{ n: 1, what: '확인 대기 목록과 근거 파일을 보고 공개 여부 결정' }], note: '교육용 가정: 자산 목록과 근거 기록 대조는 규칙으로 하나씩 합니다(AI 없음). 게시 책임자는 마지막에 한 번 결정합니다. 자동 게시는 하지 않습니다.' }; },
};
