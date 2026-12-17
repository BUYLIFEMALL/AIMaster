// W-019 교육 결과 자료 묶음 만들기 — 기관 요구 3종 중 출석부·결과서는 제출 허용, 사진 1장은 사용 범위 미확인 → 문서 2개만 제출 폴더, 사진은 대기판에 보류
import * as K from '../kit.js';

const ITEMS = [{ k: 'att', name: '출석부', file: '출석부.pdf', ver: '2판' }, { k: 'rep', name: '결과서', file: '결과서.pdf', ver: '1판' }, { k: 'pho', name: '교육 사진', file: '사진_01.jpg', ver: '1판' }];
const SCOPE = { unknown: '범위 미확인', submit: '제출 허용', promo: '홍보용만 허용' };
const scopeOf = (k, c) => (k === 'pho' ? SCOPE[c.photo] : '제출 허용');
// 순수 계산: 자료 한 개가 지금 어디에 있어야 하는가. “기관 제출 허용”이 확인된 것만 폴더에 넣고, 다른 용도의 허용은 제출 허용으로 치지 않는다.
function placeOf(s, c, k) {
  if (!s.started) return 'src';
  if (k === 'att' && s.noAtt) return 'none';
  const ok = scopeOf(k, c) === '제출 허용';
  if (s.stage >= 2 && !ok) return 'wait';
  return s.stage >= 3 && ok && !(k === 'rep' && s.packFail) ? 'folder' : 'slot';
}
function calc(s, c) { const at = (p) => ITEMS.filter((i) => placeOf(s, c, i.k) === p); return { folder: at('folder'), wait: at('wait'), none: at('none'), slot: at('slot') }; }
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.decision || 'review';

export const def = {
  id: 'W-019',
  ask: '교육 사진, 기관에 내도 되는지 확인하셨나요?',
  hint: '“교육 종료 처리하기”를 누르면 자료 세 개가 제출 목록 칸에 놓입니다.',
  cond0: { photo: 'unknown' },
  conds: [{ key: 'photo', type: 'select', label: '교육 사진의 사용 범위', options: [['unknown', '확인 안 됨'], ['submit', '기관 제출 허용 확인'], ['promo', '홍보용만 허용']] }],
  metrics: [['bundled', '제출 후보', '종'], ['hold', '보류', '종'], ['lacking', '빠진 자료', '종'], ['prep', '전체 준비', ''], ['submitted', '실제 제출', '건']],
  actions: [
    { key: 'start', role: 'event', label: '교육 종료 처리하기 (요구 자료 3종)' },
    { key: 'approve', role: 'human', label: (s, c) => `요구 목록·허용 범위 확인하고 ${calc(s, c).folder.length}종 묶음 채택`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '기관 요구 목록과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '목록을 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 출석부 파일 넣기' },
    { key: 'retry', role: 'fix', label: '승인 목록·판번호 대조해 빠진 문서만 복구' },
    { key: 'again', role: 'test', label: '같은 교육 종료 한 번 더 처리하기' },
    { key: 'missing', role: 'test', label: '출석부 파일 빼기' },
    { key: 'fail', role: 'test', label: '파일 묶기를 도중에 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noAtt: false, packFail: false, failNext: false, decision: null, dup: 0, copies: { att: 0, rep: 0, pho: 0 }, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s), r = calc(s, c), clean = !s.packFail && !r.none.length;
    return ({ start: p === 'ready', approve: p === 'review' && clean, reject: p === 'review' && clean, revise: p === 'rejected', fill: s.stage >= 3 && s.noAtt, retry: s.stage >= 3 && s.packFail,
      again: s.started, missing: p === 'review' && !s.noAtt && !s.packFail, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const names = (a) => a.map((i) => i.name).join('·') || '없음';
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `교육 종료 · 기관 요구 자료 ${ITEMS.length}종 목록에 파일 배치`, '접수', 'B1'); });
      const b = K.step(a, (n) => { n.stage = 2; const w = calc(n, c).wait; K.log(n, '프로그램', w.length ? `공개 범위 대조 → ${names(w)}: ${scopeOf(w[0].k, c)} · 대기판으로 분리` : '공개 범위 대조 → 3종 모두 기관 제출 허용', w.length ? '보류' : '대조', 'B1'); });
      const z = K.step(b, (n) => { n.stage = 3; n.packFail = n.failNext; n.failNext = false; const r = calc(n, c); for (const i of r.folder) n.copies[i.k]++;
        if (n.packFail) K.log(n, '프로그램', `파일 묶기 도중 실패 — 폴더에 ${names(r.folder)}만 들어감`, '실패', 'B1');
        else K.log(n, '프로그램', `허용 확인된 ${r.folder.length}종(${names(r.folder)})만 제출 폴더에 · 보류 ${r.wait.length}종 · 전체 준비 ${r.folder.length === ITEMS.length ? '완료' : '미완료'}`, '대기', 'B1'); });
      const w = calc(z, c).wait, f = calc(z, c).folder;
      return [
        K.frame(a, '① 제출 목록 세 칸에 출석부·결과서·사진이 놓였어요', '기관이 요구한 3종이 모두 있는지부터 봅니다. 아직 내도 되는지는 보기 전입니다.'),
        K.frame(b, w.length ? `② ${names(w)}이 대기판으로 옮겨졌어요` : '② 세 자료 모두 제출 허용이 확인됐어요', w.length ? (c.photo === 'promo' ? '홍보용 허용은 기관 제출 허용이 아닙니다. 확인될 때까지 보류합니다.' : '사용 범위 표시가 없습니다. 내도 되는지 모르는 자료는 묶음에서 뺍니다.') : '대기판으로 갈 자료가 없습니다.', w.map((i) => ['f-' + i.k, 'wait', scopeOf(i.k, c), 'stop'])),
        K.frame(z, z.packFail ? `③ 묶다가 멈췄어요 — 폴더에 ${f.length}종만` : w.length ? `③ 확인된 문서 ${f.length}개만 폴더에, 사진은 보류 사유와 함께 남았어요` : `③ ${f.length}종 모두 제출 폴더에 들어갔어요`, z.packFail ? '무엇이 빠졌는지 승인 목록과 파일 판번호로 다시 대조해야 합니다.' : w.length ? '제출 후보는 준비됐지만 전체 준비는 미완료입니다. 이 체험은 자료 준비까지이고, 실제 제출은 0건입니다.' : '담당자가 목록과 범위를 확인하면 준비가 끝납니다. 실제 제출은 0건입니다.', z.packFail ? [] : [['folder', 'gate', '확인 전 제출 0건', 'wait']]),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'adopted'; K.log(n, '사람', `기관 요구 목록 · 자료별 제출 허용 범위 확인 → ${r.folder.length}종 묶음 채택`, '채택', 'B1'); }), `담당자가 ${r.folder.length}종 묶음을 채택했어요`, r.wait.length ? `${names(r.wait)}은 보류로 남아 전체 준비는 미완료입니다. 실제 제출은 0건입니다.` : '요구 자료가 모두 준비됐습니다. 실제 제출은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'rejected'; K.log(n, '사람', '기관 요구 목록과 다르다고 판단 → 반려', '반려', 'B1'); }), '반려 — 채택된 묶음 0건', '폴더와 대기판의 자료는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '제출 목록 다시 대조 → 검토 재요청(이전 채택 없음)', '대기', 'B1'); }), '다시 검토 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 교육 종료 다시 처리 요청 → 묶음 B1 있음 · 파일을 또 넣지 않음', '제외', 'B1'); }), '같은 교육 종료가 또 들어왔어요', `묶음은 하나, 제출 후보는 ${r.folder.length}종 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noAtt = true; n.decision = null; K.log(n, '프로그램', '출석부 파일 없음 → 빠진 자료 1종 · 보완 대기', '보류', 'B1'); }), '출석부 파일이 없어요', '요구 목록의 칸은 비워 둔 채 “빠짐”으로 표시합니다. 다른 파일로 대신 채우지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noAtt = false; n.copies.att++; K.log(n, '사람', '출석부.pdf 2판 찾아 넣음', '보완', 'B1'); K.log(n, '프로그램', '출석부만 범위 대조 → 제출 폴더에 추가', '대조', 'B1'); }), '출석부를 받아 폴더에 넣었어요', '보완된 자료만 다시 대조했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 파일 묶기가 도중에 실패합니다', '교육 종료를 처리하면 결과서가 폴더에 들어가기 전에 멈춥니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { K.log(n, '프로그램', '승인 목록(출석부·결과서)과 폴더 안 파일 판번호 대조 → 결과서 1판 누락 확인', '조회', 'B1'); n.packFail = false; n.copies.rep++; K.log(n, '프로그램', '빠진 허용 문서(결과서)만 복구 · 출석부는 다시 넣지 않음', '복구', 'B1'); }), v = calc(a, c);
      return [K.frame(a, '빠진 결과서만 폴더에 넣었어요', `제출 후보 ${v.folder.length}종, 보류 ${v.wait.length}종. 이미 들어간 출석부는 그대로 한 부입니다.`)]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s), on = s.stage >= 3, done = on && r.folder.length === ITEMS.length;
    return { required: ITEMS.length, bundled: r.folder.length, hold: r.wait.length, lacking: r.none.length, bundles: on ? 1 : 0, complete: done, prep: !on ? '-' : done ? '완료' : '미완료', adopted: p === 'adopted' ? 1 : 0, submitted: 0, copiesAtt: s.copies.att, copiesRep: s.copies.rep, phase: p,
      status: { ready: '-', prep: '대조 중', review: s.packFail ? '묶기 실패' : r.none.length ? '보완 대기' : '검토 대기', rejected: '반려', adopted: '묶음 채택' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '교육이 끝나기 전입니다.';
    return `제출 후보 ${f.bundled}종, 보류 ${f.hold}종${f.lacking ? `, 빠진 자료 ${f.lacking}종` : ''}. 전체 준비 ${f.prep}. ${f.status}. 실제 제출 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s);
    const file = (i) => { const pl = placeOf(s, c, i.k), sc = scopeOf(i.k, c), ok = sc === '제출 허용'; return K.file({ fid: 'f-' + i.k, name: i.file, meta: `${i.ver} · ${s.stage >= 2 ? sc : '범위 대조 전'}`, tone: pl === 'folder' ? 'ok' : pl === 'wait' ? 'stop' : s.packFail && i.k === 'rep' ? 'bad' : '', tag: pl === 'wait' ? '보류' : pl === 'folder' ? '제출 후보' : s.packFail && i.k === 'rep' ? '묶음 누락' : s.stage >= 2 && ok ? '허용' : '' }); };
    const src = !s.started ? K.tray('교육 자료함', ITEMS.map(file).join(''), { count: ITEMS.length, unit: '개' }) : '';
    const slots = K.tray(`기관 제출 목록 · 요구 ${ITEMS.length}종`, ITEMS.map((i) => { const pl = placeOf(s, c, i.k); return pl === 'slot' ? file(i) : K.tag({ text: i.name, sub: { src: '빈 칸', none: '파일 없음', wait: '→ 대기판', folder: '→ 제출 폴더' }[pl], tone: pl === 'none' ? 'stop' : 'dim' }); }).join(''), { id: 'slots', count: ITEMS.length, unit: '칸' });
    const wait = K.tray('대기판 · 범위 확인 필요', r.wait.map(file).join('') + r.wait.map((i) => K.note(`보류 사유: ${i.name} — ${c.photo === 'promo' ? '홍보용만 허용, 기관 제출 허용은 미확인' : '사용 범위 표시 없음'}`, 'stop')).join(''), { id: 'wait', count: r.wait.length, unit: '종', tone: r.wait.length ? 'stop' : '', empty: s.stage >= 2 ? '보류한 자료 없음' : '아직 없음' });
    const folder = K.tray('제출 폴더 · 묶음 B1', r.folder.map(file).join(''), { id: 'folder', count: r.folder.length, unit: '종', tone: s.packFail ? 'bad' : r.folder.length ? 'ok' : '', empty: '아직 넣은 자료 없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? (s.packFail || r.none.length ? 'off' : 'wait') : p === 'rejected' ? 'no' : p === 'adopted' ? 'ok' : 'off', label: p === 'review' ? (s.packFail ? '빠진 문서를 복구한 뒤 검토' : r.none.length ? '빠진 자료를 채운 뒤 검토' : '기관 요구 목록과 자료별 제출 허용 범위 확인') : p === 'adopted' ? `${r.folder.length}종 묶음 채택 · 전체 준비 ${r.folder.length === ITEMS.length ? '완료' : '미완료'} · 실제 제출 0건` : p === 'rejected' ? '반려 — 채택된 묶음 0건' : undefined });
    return K.rowsOf(src, K.cols(slots, wait, K.rowsOf(folder, g, s.dup ? K.note(`같은 처리 ${s.dup}번 더 요청 → 묶음 한 개로 유지`) : '', s.failNext ? K.note('시험 중: 파일 묶기 도중 실패', 'stop') : '')));
  },
  manual() { return { before: [{ n: 1, what: '기관 공문에서 요구 서류 목록 찾기' }, { n: 3, what: '자료마다 폴더를 뒤져 파일 찾기' }, { n: 3, what: '자료마다 내도 되는지 따로 확인' }, { n: 1, what: '제출 폴더에 손으로 모으기' }], after: [{ n: 1, what: '요구 목록과 허용 범위 확인 뒤 묶음 채택' }], note: '교육용 가정: 목록 대조와 파일 분리는 프로그램이 하고, 사람은 요구 목록과 허용 범위를 한 번 확인합니다. 결과보고서 작성과 실제 제출은 이 체험 범위 밖입니다.' }; },
};
