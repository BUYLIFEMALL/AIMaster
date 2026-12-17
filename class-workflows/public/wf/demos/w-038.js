// W-038 행사 사진 공개 후보 선별 — 사진 6장(홈페이지 허용 3 · 내부 보고 전용 2 · 사용 범위 미확인 1) × 게시 목적 “홈페이지” → 후보 3 · 제외 2 · 보류 1 · 실제 게시 0
import * as K from '../kit.js';

const PHOTOS = [{ id: 'P1', what: '단체 활동', allow: 'web' }, { id: 'P2', what: '작품 전시', allow: 'web' }, { id: 'P3', what: '행사장 전경', allow: 'web' }, { id: 'P4', what: '회의 장면', allow: 'internal' }, { id: 'P5', what: '준비물 점검', allow: 'internal' }, { id: 'P6', what: '체험 활동', allow: null }];
const PW = { web: '홈페이지 게시', internal: '내부 보고' };
// 순수 계산(프로그램): 게시 목적과 사진별 허용 목적을 대조한다. 같으면 후보, 다르면 제외, 허용 기록이 없거나 조회가 안 되면 보류.
// 게시 위치가 비어 있으면 무엇과 대조할지 모르므로 아무것도 나누지 않는다.
function calc(s, c) {
  const v = {};
  for (const p of PHOTOS) {
    const allow = c.wipe && p.id === 'P1' ? null : p.allow;
    v[p.id] = s.noPlace ? 'wait' : s.lookupFail && p.id === 'P3' ? 'lost' : allow == null ? 'hold' : allow === c.purpose ? 'cand' : 'excl';
  }
  const by = (...k) => PHOTOS.filter((p) => k.includes(v[p.id])).map((p) => p.id);
  return { v, cand: by('cand'), excl: by('excl'), hold: by('hold', 'lost'), wait: by('wait') };
}
const allowOf = (p, c) => (c.wipe && p.id === 'P1' ? null : p.allow);
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : s.noPlace ? 'need' : s.lookupFail ? 'lost' : s.adopt);

export const def = {
  id: 'W-038',
  ask: '내부 보고용으로 찍은 사진, 홈페이지에 올려도 될까요?',
  hint: '“사진 목록 등록”을 누르면 사진 카드 6장이 들어옵니다.',
  cond0: { purpose: 'web', wipe: false },
  conds: [
    { key: 'purpose', type: 'select', label: '이번 게시 목적', options: [['web', '홈페이지 게시'], ['internal', '내부 보고']] },
    { key: 'wipe', type: 'toggle', label: '후보 P1의 사용 근거 지우기' },
  ],
  metrics: [['photos', '사진', '장'], ['cand', '게시 후보', '장'], ['excl', '제외', '장'], ['hold', '보류', '장'], ['published', '실제 게시', '장'], ['status', '검토 목록', '']],
  actions: [
    { key: 'start', role: 'event', label: '행사 사진 목록 등록 (6장)' },
    { key: 'approve', role: 'human', label: '사진별 근거·게시 위치 확인하고 검토 목록 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '근거가 부족해 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '근거를 다시 대조해 올리기' },
    { key: 'fill', role: 'fix', label: '게시 위치 보완하기' },
    { key: 'retry', role: 'fix', label: 'P3 사용 기록 복원 뒤 목적 다시 대조' },
    { key: 'again', role: 'test', label: '같은 사진 목록을 한 번 더 등록' },
    { key: 'missing', role: 'test', label: '게시 위치 칸 비우기' },
    { key: 'fail', role: 'test', label: 'P3 사용 기록 조회를 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noPlace: false, lookupFail: false, failNext: false, restored: 0, dup: 0, log: [], clock: 15 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'lost',
      again: s.started, missing: p === 'review' && !s.noPlace, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const sort = (n) => { const r = calc(n, c); K.log(n, '프로그램', n.noPlace ? '게시 위치 빈칸 → 대조 보류' : `“${PW[c.purpose]}”과 허용 목적 대조 → 후보 ${r.cand.length} · 제외 ${r.excl.length} · 보류 ${r.hold.length}`, n.noPlace ? '보류' : '대조'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.lookupFail = n.failNext; n.failNext = false; K.log(n, '프로그램', `사진 ${PHOTOS.length}장 등록 · 사진마다 사용 범위 기록 조회`, '등록'); if (n.lookupFail) K.log(n, '프로그램', 'P3 사용 기록 조회 실패 → P3 보류', '실패', 'P3'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); K.log(n, '프로그램', `“${PW[c.purpose]}” 필터 통과 ${r.cand.length}장 → 게시 후보판`, '대조'); });
      const z = K.step(b, (n) => { n.stage = 3; sort(n); });
      const r = calc(z, c);
      return [
        K.frame(a, `① 사진 카드 ${PHOTOS.length}장이 들어왔어요 — 뒷면에 허용 목적`, a.lookupFail ? 'P3는 사용 기록을 읽지 못했습니다.' : '사진마다 어디까지 써도 되는지 기록이 붙어 있습니다. 하나는 기록이 없습니다.'),
        K.frame(b, `② “${PW[c.purpose]}” 필터를 통과한 ${r.cand.length}장만 게시 후보판으로`, '허용 목적이 이번 게시 목적과 같은 사진만 옮깁니다.', r.cand.length ? [['filter', 'ph-' + r.cand[0], '통과', 'ok']] : []),
        K.frame(z, `③ 제외 ${r.excl.length}장, 확인 대기 ${r.hold.length}장에 표식`, `허용 목적이 다른 사진은 제외, 기록이 없는 사진은 공개해도 된다고 보지 않고 보류합니다. 실제 게시는 0장입니다.`, r.hold.length ? [['ph-' + r.hold[0], 'gate', '근거 확인', 'stop']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { const r = calc(n, c); n.adopt = 'adopted'; K.log(n, '사람', `후보 ${r.cand.join('·')} 사용 근거와 게시 위치 확인 → 검토 목록 채택 · 보류 ${r.hold.length}장 유지`, '채택'); }), '담당자가 검토 목록을 채택했어요', '근거를 확인한 후보만 목록에 남습니다. 실제 게시는 0장입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '근거가 부족함 → 채택 안 함', '반려'); }), '채택 안 함 — 검토 목록은 초안', '분류 결과는 그대로 남고 게시 후보도 확정되지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; sort(n); }), '근거를 다시 대조해 확인 대기', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 사진 목록 재등록 → 사진 번호가 같아 새 카드 0장', '제외'); }), '같은 사진 목록이 또 등록됐어요', `사진은 ${PHOTOS.length}장 그대로, 후보도 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPlace = true; n.adopt = 'review'; sort(n); }), '게시 위치가 비었어요', '어디에 올릴지 모르면 무엇과 대조할지도 모릅니다. 후보판을 비우고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPlace = false; K.log(n, '사람', `게시 위치 “${PW[c.purpose]}” 확인해 입력`, '보완'); sort(n); }), '게시 위치를 받아 다시 대조했어요', '사진 기록은 다시 조회하지 않았습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: P3 사용 기록 조회가 실패합니다', '등록하면 P3만 기록을 읽지 못합니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.lookupFail = false; n.restored++; K.log(n, '프로그램', 'P3 사용 기록 복원 → P3만 목적 다시 대조', '복구', 'P3'); sort(n); }), 'P3 근거가 돌아와 목적을 다시 대조했어요', '다른 사진의 분류는 그대로 둡니다.', [['ph-P3', 'filter', '다시 대조', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage >= 2, done = s.stage >= 3, p = phase(s, c);
    return { photos: s.started ? PHOTOS.length : 0, cand: on ? r.cand.length : 0, excl: done ? r.excl.length : 0, hold: done ? r.hold.length : 0, wait: done ? r.wait.length : 0, published: 0, restored: s.restored, phase: p,
      status: { ready: '-', prep: '대조 중', need: '보완 대기', lost: '기록 조회 실패', review: '확인 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return `게시 목적은 “${PW[c.purpose]}”입니다. 사진 등록 전입니다.`;
    return `사진 ${f.photos}장 중 후보 ${f.cand}장, 제외 ${f.excl}장, 보류 ${f.hold}장, 실제 게시 0장. 검토 목록은 ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 2, done = s.stage >= 3;
    const where = (id) => (!on ? 'in' : r.v[id] === 'cand' ? 'cand' : !done ? 'in' : r.v[id] === 'excl' ? 'excl' : r.v[id] === 'wait' ? 'in' : 'hold');
    const photo = (ph) => { const a = allowOf(ph, c), k = r.v[ph.id], at = where(ph.id);
      return K.doc({ fid: 'ph-' + ph.id, small: true, title: `사진 ${ph.id} · ${ph.what}`, tag: at === 'cand' ? (p === 'adopted' ? '후보 확정' : '후보') : at === 'excl' ? '제외' : at === 'hold' ? (k === 'lost' ? '조회 실패' : '확인 대기') : '', tone: at === 'cand' ? 'ok' : at === 'excl' ? 'dim' : at === 'hold' ? 'stop' : '',
        lines: [['뒷면 · 허용', k === 'lost' ? '' : a ? (at === 'excl' ? `${PW[a]}만 — 이번 목적과 다름` : PW[a]) : '', k === 'lost' || !a ? 'miss' : '']] }); };   // 제외 카드도 허용 범위는 지우지 않는다(취소선 ✕)
    const box = (k, title, o) => { const ids = PHOTOS.filter((ph) => where(ph.id) === k); return K.tray(title, ids.map(photo).join(''), { count: ids.length, unit: '장', grid: true, ...o }); };
    const g = K.gate({ who: '홍보 담당자', state: { ready: 'off', prep: 'off', need: 'off', lost: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { need: '게시 위치를 채운 뒤 확인', lost: 'P3 근거 복원 뒤 확인', review: '사진별 사용 근거와 게시 위치 확인', adopted: `후보 ${r.cand.length}장 채택 · 실제 게시 0장`, rejected: '채택 안 함 — 게시 0장' }[p] });
    const filter = K.tag({ ln: 'filter', text: '필터', sub: s.noPlace ? '게시 위치 빈칸' : PW[c.purpose], tone: s.noPlace ? 'stop' : 'info', big: true });
    return K.rowsOf(K.cols(filter, K.note(s.failNext ? '시험 중: P3 사용 기록 조회 실패' : s.dup ? `같은 목록 ${s.dup}번 더 → 6장 그대로` : '규칙: 허용 목적이 비어 있으면 후보에 넣지 않음', s.failNext ? 'stop' : 'info')),
      K.cols(box('in', '들어온 사진', { empty: s.started ? '모두 나뉨' : '등록 전' }), box('cand', '게시 후보판', { tone: on && r.cand.length ? 'ok' : '', empty: '없음' }), K.rowsOf(box('excl', '제외', { tone: 'dim', empty: '없음' }), box('hold', '확인 대기', { tone: done && r.hold.length ? 'stop' : '', empty: '없음' }), g)));
  },
  manual() { return { before: [{ n: 6, what: '사진마다 동의서·사용 범위 기록 찾기' }, { n: 6, what: '게시 위치와 맞는지 한 장씩 판단' }, { n: 1, what: '후보 목록 따로 정리' }], after: [{ n: 1, what: '후보 사진 근거·게시 위치 확인하고 채택' }],
    note: '교육용 가정: 허용 목적과 게시 위치 대조는 프로그램이 합니다. 사람은 후보와 보류 사진의 근거만 한 번 확인합니다.' }; },
};
