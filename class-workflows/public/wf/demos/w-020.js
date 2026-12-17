// W-020 다음 기수 강의안 개정 — 지난 회고 R1 “실습 설명 보완” ↔ 교안 12쪽 중 8쪽 실습 1개(AI 대조 제안) → 강사 확인 뒤 개정 목록 1건
import * as K from '../kit.js';

const LAB = '실습: 표 정리하기';
// 순수 계산(프로그램): 지금 교안 판의 차례에서 실습 단원이 있는 쪽. 2판은 앞에 한 쪽이 끼어 뒤쪽이 한 쪽씩 밀린다.
const labPages = (s, c) => [!c.del8 && 8, c.p10 && 10].filter(Boolean).map((p) => p + (s.ver - 1));
const pagesN = (s) => 11 + s.ver;
// 연결 후보: 회고에 대상이 안 적혔거나, 판이 바뀐 뒤 다시 대조하기 전이면 후보를 내지 않는다.
const cands = (s, c) => (s.noTarget || s.stale ? [] : labPages(s, c));
function phase(s, c) {
  if (!s.started) return 'ready'; if (s.stage < 3) return 'prep';
  const n = cands(s, c).length;
  return s.stale ? 'stale' : s.noTarget ? 'need' : s.item ? 'done' : s.rejected ? 'rejected' : n === 0 ? 'notarget' : n > 1 ? 'pick' : 'review';
}
const STATUS = { ready: '-', prep: '대조 중', review: '확인 대기', pick: '쪽수 선택 대기', notarget: '대상 단원 확인 대기', need: '보완 대기', stale: '연결 보류', rejected: '반려', done: '개정 목록 등록' };

export const def = {
  id: 'W-020',
  ask: '지난 기수에 “실습 설명을 보완하자”고 적어 둔 것, 교안 몇 쪽 이야기였을까요?',
  hint: '“다음 기수 일정 확정하기”를 누르면 지난 회고가 교안 차례 옆에 열립니다.',
  cond0: { p10: false, del8: false },
  conds: [
    { key: 'p10', type: 'toggle', label: '10쪽에도 같은 제목의 실습 넣기' },
    { key: 'del8', type: 'toggle', label: '8쪽의 실습 삭제' },
  ],
  metrics: [['cands', '연결 후보', '곳'], ['items', '개정 목록', '건'], ['page', '수정 대상 쪽', ''], ['ver', '교안 판', '판'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '다음 기수 일정 확정하기' },
    { key: 'approve', role: 'human', label: (s, c) => cands(s, c).length > 1 ? `요청 취지를 보고 ${cands(s, c)[0]}쪽으로 골라 확정` : `요청 취지 확인하고 ${cands(s, c)[0] || '-'}쪽으로 확정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '요청 취지와 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '회고와 차례를 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '회고에 빠진 대상(실습) 적어 넣기' },
    { key: 'retry', role: 'fix', label: '새 차례에서 대상 쪽 다시 대조하기' },
    { key: 'again', role: 'test', label: '같은 회고 R1 한 번 더 연결하기' },
    { key: 'missing', role: 'test', label: '회고에서 수정 대상 빼기' },
    { key: 'fail', role: 'test', label: '교안을 2판으로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, ver: 1, stale: false, noTarget: false, rejected: false, item: null, held: null, dup: 0, aiCalls: 0, log: [], clock: 11 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c), live = ['review', 'pick'].includes(p);
    return ({ start: p === 'ready', approve: live, reject: live, revise: p === 'rejected', fill: s.stage >= 3 && s.noTarget, retry: s.stage >= 3 && s.stale,
      again: s.started, missing: live, fail: s.stage >= 3 && s.ver === 1 && ['review', 'pick', 'done', 'notarget'].includes(p) })[key];
  },
  apply(s, key, c) {
    const found = (v) => (v.length ? `${v.join('·')}쪽 후보 ${v.length}곳` : '일치하는 단원 없음 → 후보 0곳');
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `다음 기수 일정 확정 → 지난 회고 R1을 교안 ${n.ver}판 차례(${pagesN(n)}쪽) 옆에 엶`, '접수', 'R1'); });
      const v = cands(a, c);
      const b = K.step(a, (n) => { n.stage = 2; n.aiCalls = 1; K.log(n, 'AI', `회고 “실습 설명 보완”과 제목이 맞는 단원 대조 → ${found(v)}`, '제안', 'R1'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', v.length === 1 ? `회고 R1 ↔ ${n.ver}판 ${v[0]}쪽 연결 제안 · 강사 확인 대기` : v.length ? `후보 ${v.length}곳(${v.join('·')}쪽) → 쪽수 선택 대기` : '연결 후보 0곳 → 대상 단원 확인 대기 1건', v.length === 1 ? '대기' : '보류', 'R1'); });
      return [
        K.frame(a, '① 지난 회고 R1이 교안 차례 옆에 열렸어요', '“실습 설명 보완”이라고만 적혀 있습니다. 몇 쪽인지는 아직 모릅니다.'),
        K.frame(b, v.length === 1 ? `② AI가 같은 제목의 실습을 찾아 ${v[0]}쪽을 펼쳤어요` : v.length ? `② 같은 제목의 실습이 ${v.join('·')}쪽 두 곳에 있어요` : '② 맞는 실습 단원을 찾지 못했어요', v.length ? 'AI는 제목이 맞는 곳을 제안만 합니다. 요청 취지에 맞는지는 강사가 봅니다.' : '없는 단원을 비슷한 쪽에 억지로 잇지 않습니다.', v.map((p) => ['mk', 'pg-' + p, '제목 일치', 'ai'])),
        K.frame(z, v.length === 1 ? `③ R1과 ${v[0]}쪽을 잇는 제안이 확인을 기다려요` : v.length ? '③ 어느 쪽인지 강사가 골라야 해요' : '③ 후보 0곳 — 대상 단원 확인 대기 1건', v.length === 1 ? '강사가 확인하면 개정 목록에 꽂힙니다. 그 전까지 목록은 0건입니다.' : v.length ? '프로그램이 앞쪽을 임의로 고르지 않습니다.' : '회고 R1은 버리지 않고 확인 대기로 남깁니다.', v.length ? [['lk', 'gate', '확인 전 등록 0건', 'wait']] : []),
      ];
    }
    const v = cands(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.item = { src: 'R1', page: v[0], ver: n.ver }; K.log(n, '사람', `요청 취지 확인 → 수정 대상 ${n.ver}판 ${v[0]}쪽 실습으로 확정${v.length > 1 ? ` (후보 ${v.join('·')}쪽 중 선택)` : ''}`, '확정', 'R1'); K.log(n, '프로그램', `개정 목록 1건 등록: 출처 회고 R1 → ${v[0]}쪽 “${LAB}”`, '등록', 'R1'); }), `강사가 확인해 R1 ↔ ${v[0]}쪽이 개정 목록에 꽂혔어요`, '항목마다 출처(회고 R1)와 수정 대상(쪽·판)이 같이 남습니다. 교안 원본은 바꾸지 않았습니다.', [['r1', 'lk', `R1 → ${v[0]}쪽`, 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '제안한 쪽이 요청 취지와 다름 → 반려', '반려', 'R1'); }), '반려 — 개정 목록 0건', '회고 R1과 후보 표시는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; n.aiCalls++; K.log(n, 'AI', `회고와 ${n.ver}판 차례 다시 대조 → ${found(v)}`, '제안', 'R1'); }), '다시 확인 대기', '반려 전 확정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 회고 R1 다시 연결 요청 → 기존 항목에 묶음', '제외', 'R1'); }), '같은 회고가 또 들어왔어요', `개정 목록은 ${s.item ? 1 : 0}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noTarget = true; K.log(n, '프로그램', '회고 R1에 수정 대상 없음(“설명 보완”만) → 대조 보류 · 보완 대기', '보류', 'R1'); }), '회고에 무엇을 고칠지가 빠졌어요', '“설명 보완”만으로는 어느 단원인지 알 수 없습니다. 짐작해 잇지 않고 보완을 기다립니다.')];
    if (key === 'fill') { const a = K.step(s, (n) => { n.noTarget = false; n.aiCalls++; K.log(n, '사람', '회고 R1의 수정 대상 “실습” 확인해 입력', '보완', 'R1'); }), w = cands(a, c); return [K.frame(K.step(a, (n) => { K.log(n, 'AI', `다시 대조 → ${found(w)}`, '제안', 'R1'); }), '대상을 받아 다시 대조했어요', `${found(w)}. ${STATUS[phase(a, c)]}.`, w.map((p) => ['mk', 'pg-' + p, '제목 일치', 'ai']))]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.held = n.item || (v.length === 1 ? { src: 'R1', page: v[0], ver: 1 } : null); n.item = null; n.rejected = false; n.ver = 2; n.stale = true; K.log(n, '프로그램', '교안 판번호 1판 → 2판 감지 → 기존 연결 보류(쪽 번호가 달라졌을 수 있음)', '보류', 'R1'); }), '교안이 2판으로 바뀌었어요 — 기존 연결 보류', '1판의 쪽 번호를 2판에 그대로 쓰지 않습니다. 개정 목록에서 내리고 새 차례와 다시 맞춥니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.stale = false; n.aiCalls++; }), w = cands(a, c);
      return [K.frame(K.step(a, (n) => { K.log(n, 'AI', `2판 새 차례에서 대상 다시 대조 → ${found(w)}`, '제안', 'R1'); K.log(n, '프로그램', w.length === 1 ? `회고 R1 ↔ 2판 ${w[0]}쪽 연결 제안 · 강사 확인 요청(이전 확정은 쓰지 않음)` : `후보 ${w.length}곳 → ${STATUS[phase(a, c)]}`, '대기', 'R1'); }), w.length === 1 ? `새 차례에서는 ${w[0]}쪽이에요 — 다시 확인 요청` : `새 차례 대조 결과: 후보 ${w.length}곳`, s.held ? `1판에서는 ${s.held.page}쪽이었습니다. 앞선 확정은 다시 쓰지 않고 강사에게 한 번 더 묻습니다.` : '새 판 기준으로 다시 찾았습니다.', w.map((p) => ['mk', 'pg-' + p, '제목 일치', 'ai']))]; }
    return [];
  },
  facts(s, c) {
    const v = cands(s, c), p = phase(s, c), on = s.stage >= 2;
    return { cands: on ? v.length : 0, candPage: on && v.length === 1 ? v[0] : '-', items: s.item ? 1 : 0, page: s.item ? s.item.page + '쪽' : '-', pageNo: s.item ? s.item.page : null, source: s.item ? s.item.src : '-', hold: ['notarget', 'need', 'stale'].includes(p) ? 1 : 0,
      ver: s.ver, aiCalls: s.aiCalls, edited: 0, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '다음 기수 일정이 확정되기 전입니다.';
    return `교안 ${f.ver}판에서 연결 후보 ${f.cands}곳, 개정 목록 ${f.items}건${f.items ? ` (회고 ${f.source} → ${f.page})` : ''}. ${f.status}. 교안 원본 수정 0건.`;
  },
  render(s, c) {
    const v = cands(s, c), labs = labPages(s, c), p = phase(s, c), open = s.stage >= 2 ? v : [];
    const r1 = K.doc({ fid: 'r1', title: '지난 회고 R1', tag: '지난 기수', tone: s.noTarget ? 'stop' : '', lines: [['수정 요청', s.noTarget ? '설명 보완' : '실습 설명 보완'], ['대상', s.noTarget ? '' : '실습', s.noTarget ? 'miss' : '']] });
    const left = K.rowsOf(K.tray(s.started ? '작업대 · 다음 기수 준비' : '지난 회고함', r1 + (s.dup ? K.note(`같은 회고 ${s.dup}번 더 요청 → 한 건으로 유지`) : ''), { count: 1 }),
      s.stage >= 2 ? K.aiBox('회고와 교안 대조', K.bubble({ who: 'ai', name: '회고 원문 → 교안 제목', html: K.mark(s.noTarget ? '“설명 보완” — 대상 없음' : `“실습 설명 보완” ↔ “${LAB}”`, s.noTarget ? [] : [{ text: '실습', fid: 'mk', tone: 'ai' }]) })
        + (open.length ? open.map((pg) => K.doc({ fid: 'pg-' + pg, small: true, tone: s.item && s.item.page === pg ? 'ok' : 'ai', title: `${pg}쪽 펼침`, tag: s.ver + '판', lines: [['단원 제목', LAB, 'hit']] })).join('') : K.note(s.stale ? '판이 바뀌어 다시 대조하기 전입니다.' : s.noTarget ? '대상이 없어 대조하지 않았습니다.' : '제목이 맞는 실습 단원이 없습니다. 후보 0곳.', 'stop'))) : '');
    const toc = K.tray(`교안 ${s.ver}판 차례 · ${pagesN(s)}쪽`, Array.from({ length: pagesN(s) }, (_, i) => i + 1).map((pg) => { const lab = labs.includes(pg), up = open.includes(pg);
      return K.tag({ fid: up ? undefined : 'pg-' + pg, text: pg + '쪽', sub: up ? '펼침' : lab ? '실습' : pg === 1 ? '표지' : pg === 2 ? '차례' : '본문', tone: up ? 'ai' : lab && s.stale ? 'stop' : lab ? '' : 'dim' }); }).join(''), { row: true });
    const sug = { review: [`R1 → ${v[0]}쪽`, '확인 대기', 'wait'], pick: [`R1 → ${v.join('쪽 · ')}쪽`, '쪽수 선택 대기', 'stop'], notarget: ['R1 → 후보 없음', '대상 단원 확인 대기', 'stop'], need: ['R1 → 대상 빈칸', '보완 대기', 'stop'], stale: [`R1 → ${s.held ? `1판 ${s.held.page}쪽` : '1판 기준'}`, '연결 보류', 'stop'], rejected: [`R1 → ${v[0] || '-'}쪽`, '반려', 'bad'] }[p];
    const draft = K.tray('연결 제안', sug ? K.tag({ fid: 'lk', text: sug[0], sub: sug[1], tone: sug[2], big: true }) : '', { count: sug ? 1 : 0, row: true, tone: sug && sug[2] === 'stop' ? 'stop' : '', empty: s.item ? '개정 목록으로 옮김' : '아직 없음' });
    const g = K.gate({ who: '강사', state: ['review', 'pick'].includes(p) ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: { review: '요청 취지와 실제 수정할 단원·쪽 확인', pick: '두 곳 중 어느 쪽인지 선택', notarget: '수정할 단원을 먼저 확인', need: '회고에 대상을 채운 뒤 검토', stale: '새 차례와 다시 대조한 뒤 검토', done: '확정 · 교안 원본 수정 0건', rejected: '반려 — 개정 목록 0건' }[p] });
    const list = K.table({ cap: '개정 목록', cols: ['출처', '대상', '상태'], empty: '아직 등록된 항목 없음', rows: s.item ? [{ fid: 'lk', cells: [s.item.src, `${s.item.ver}판 ${s.item.page}쪽`, K.h(K.chip('등록', 'ok'))] }] : [] });
    return K.cols(left, toc, K.rowsOf(K.clock(s.started ? '다음 기수 확정' : '일정 미정', s.started ? '개정 준비 시작' : '확정 전'), draft, g, list));
  },
  manual() { return { before: [{ n: 1, what: '지난 회고 메모를 찾아 다시 읽기' }, { n: 1, what: '교안 12쪽을 넘기며 해당 실습 찾기' }, { n: 1, what: '쪽 번호와 판을 메모하기' }, { n: 1, what: '개정 목록에 옮겨 적기' }], after: [{ n: 1, what: '제안된 쪽이 요청 취지에 맞는지 확인하고 확정' }], note: '교육용 가정: 회고와 교안 제목 대조는 AI가 제안하고 쪽·판 연결은 프로그램이 합니다. 사람은 취지에 맞는 쪽인지 한 번 확정합니다.' }; },
};
