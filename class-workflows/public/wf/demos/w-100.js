// W-100 월말 증빙 묶음 준비 — 11월 마감 지출 25건 · E07 영수증·E19 거래명세서 빠짐 → 제출 준비 23 · 보완 2 · 외부 제출 0
/* 설계 — W-004(개인 보완 요청)·W-029(부서 제출 상태)와 달리 결과물은 “월말 증빙 묶음”: 묶음 기준일 · 확정본(제출 목록 판) · 제외 항목
 (가) 작업물과 통: 마감 시계 · 지출 폴더 표찰 f-E01~f-E25(보관함 → 지출 폴더 25 → 완비 목록 / 보완표) · 필수 증빙 목록(표 req)
     · 보완표(지출 번호 + 빠진 증빙 이름) · 제외 항목 통(다른 달 서류) · 제출 목록 판(1판·2판) · 담당자 관문
 (나) ① 시계가 11/30 18:00 마감에 닿고 폴더 표찰 25개가 펼쳐짐(묶음 기준일 11/30 · 대상 11/1~11/30)
     ② 필수 목록과 대조 → 23개 칩 “완비”, f-E07 “영수증 없음”·f-E19 “거래명세서 없음”(req → 두 폴더 연결선)
     ③ 23개가 “완비 목록”으로, f-E07·f-E19 가 “보완표”로 갈라져 이동, 보완표 2행(번호·서류명)
 (다) conds e07: E07 영수증 보완됨 → 완비 24·보완 1
 (라) 기본 start → 폴더 25·준비 23·보완 2·제출 0 / e07 → 24·1 / again(같은 달 묶음 다시) → 25·23·2 / missing(E12 금액 빈칸) → 22·3 / reject → 제출 0·반려
     / fail(묶음 생성 E15에서 멈춤)+start → 준비 14·보완 1·미처리 10 → retry(E16~E25만) → 23·2·0 / edge(10월 E07 영수증) → 23·2·제외 1
     원고 밖 숫자: 마감 시각 11/30 18:00 · 멈춘 위치 E15 · 빈칸 시험 E12 · 다른 달 영수증 날짜 10/28
*/
import * as K from '../kit.js';

const N = Array.from({ length: 25 }, (_, i) => i + 1), eid = (i) => 'E' + String(i).padStart(2, '0');
const need = (i) => i === 19 ? '거래명세서' : i % 2 ? '영수증' : '카드전표';
function stOf(s, c, i) {
  if (i > s.procN) return { st: 'todo' };
  if (i === 12 && s.noE12) return { st: 'miss', what: '금액(빈칸)' };
  if ((i === 7 && !c.e07) || i === 19) return { st: 'miss', what: need(i) };
  return { st: 'ok' };
}
const list = (s, c, st) => !s.checked ? [] : N.filter((i) => stOf(s, c, i).st === st);

export const def = {
  id: 'W-100',
  ask: '월말에 지출 25건의 증빙을 묶을 때, 빠진 두 건은 어떻게 표시돼야 할까요?',
  hint: '“11월 마감 시각 되기”를 누르면 지출 폴더 25개가 펼쳐집니다.',
  cond0: { e07: false },
  conds: [{ key: 'e07', type: 'toggle', label: 'E07 영수증 보완됨' }],
  metrics: [['folders', '지출 폴더', '개'], ['ready', '제출 준비', '건'], ['supplement', '보완 대상', '건'], ['unprocessed', '미처리', '건'], ['excluded', '제외 항목', '장'], ['submitted', '외부 제출', '건']],
  actions: [
    { key: 'start', role: 'event', label: '11월 마감 시각 되기' },
    { key: 'approve', role: 'human', label: '증빙 일치·제출 범위 최종 확인 → 제출 목록 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '제출 목록 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '목록을 고쳐 새 판으로 올리기' },
    { key: 'fill', role: 'fix', label: '원본 보고 E12 금액 입력' },
    { key: 'retry', role: 'fix', label: '미처리 지출만 다시 검사해 목록 재생성' },
    { key: 'again', role: 'test', label: '같은 달 묶음 다시 만들기' },
    { key: 'missing', role: 'test', label: 'E12 지출 금액 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 묶음 생성 도중 멈추게 하기' },
    { key: 'edge', role: 'test', label: '10월 E07 영수증을 넣어 보기' },
  ],
  script: ['start'],
  init() { return { due: false, checked: false, split: false, procN: 25, failNext: false, noE12: false, other: false, adopt: 'none', ver: 1, dup: 0, log: [], clock: 17 * 60 + 58 }; },
  can(s, key) {
    return ({ start: !s.due, approve: s.split && s.adopt === 'review' && s.procN === 25, reject: s.split && s.adopt === 'review', revise: s.adopt === 'rejected', fill: s.noE12, retry: s.split && s.procN < 25,
      again: s.split, missing: s.split && !s.noE12 && s.procN >= 12 && s.adopt !== 'adopted', fail: !s.due && !s.failNext, edge: s.split && !s.other })[key];
  },
  apply(s, key, c) {
    const tally = (n) => `완비 ${list(n, c, 'ok').length} · 보완 ${list(n, c, 'miss').length}${list(n, c, 'todo').length ? ` · 미처리 ${list(n, c, 'todo').length}` : ''}`;
    if (key === 'start') {
      const a = K.step(s, (n) => { n.due = true; n.clock = 18 * 60 - 1; K.log(n, '프로그램', '11/30 18:00 월 마감 — 기준일 11/30 · 대상 11/1~11/30 지출 25건 폴더 펼침', '수집', '11월'); });
      const b = K.step(a, (n) => { n.checked = true; if (n.failNext) { n.failNext = false; n.procN = 15; K.log(n, '프로그램', '묶음 생성 E15에서 멈춤 — E01~E15 검사 완료 표시 남김', '실패', '11월'); }
        for (const i of list(n, c, 'miss')) K.log(n, '프로그램', `${eid(i)} 필수 ${stOf(n, c, i).what} 없음`, '보류', eid(i)); K.log(n, '프로그램', `필수 증빙 대조 → ${tally(n)}`, '대조', '11월'); });
      const z = K.step(b, (n) => { n.split = true; n.adopt = 'review'; K.log(n, '프로그램', `제출 목록 ${n.ver}판 ${list(n, c, 'ok').length}행 · 보완표 ${list(n, c, 'miss').length}행 · 외부 제출 0`, '작성', '11월'); });
      const ms = list(b, c, 'miss');
      return [
        K.frame(a, '① 마감일이 되자 지출 폴더 25개가 펼쳐졌어요', '묶음 기준일은 11월 30일, 대상은 11월 1일~30일 지출입니다.'),
        K.frame(b, `② 필수 목록과 대조 — ${list(b, c, 'ok').length}개 완비, ${ms.map(eid).join('·')}에 빠진 서류`, b.procN < 25 ? 'E15에서 멈췄습니다. E16부터는 아직 검사하지 않은 것으로 둡니다(완비로 치지 않음).' : '폴더마다 필요한 증빙 이름과 실제 파일을 맞춰 봅니다.', ms.map((i) => ['req', 'f-' + eid(i), stOf(b, c, i).what + ' 없음', 'stop'])),
        K.frame(z, `③ 완비 ${list(z, c, 'ok').length}행과 보완표 ${ms.length}행으로 갈라졌어요`, '보완표에는 지출 번호와 빠진 증빙 이름이 함께 적힙니다. 밖으로 제출한 것은 0건입니다.', [['bundle', 'fix', '보완 필요', 'stop']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `증빙 일치·제출 범위 확인 → 제출 목록 ${n.ver}판 확정(${list(n, c, 'ok').length}건)`, '확정', '11월'); }), `제출 목록 ${s.ver}판이 확정됐어요`, `확정본은 ${list(s, c, 'ok').length}건, 보완 ${list(s, c, 'miss').length}건은 따로 남습니다. 외부 제출은 0건입니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', `제출 목록 ${n.ver}판 반려 — 묶음 초안 보존`, '반려', '11월'); }), '반려 — 제출 0건, 묶음은 남아 있어요', '고친 목록은 새 판으로 다시 확인합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.ver++; n.adopt = 'review'; K.log(n, '프로그램', `제출 목록 ${n.ver}판 작성 — 이전 판 확인은 쓰지 않음`, '대기', '11월'); }), `제출 목록 ${s.ver + 1}판으로 다시 확인을 기다려요`, '최신 판만 확인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 기준일(11/30) 묶음 다시 실행 → 같은 목록 · 행 추가 0', '제외', '11월'); }), '같은 달 묶음을 또 만들었어요', `폴더 25개, 완비 ${list(s, c, 'ok').length}·보완 ${list(s, c, 'miss').length} 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noE12 = true; n.adopt = 'review'; K.log(n, '프로그램', 'E12 금액 빈칸 → 증빙 일치 확인 불가 · 보완표로', '보류', 'E12'); }), 'E12 지출 금액이 비었어요', '금액을 모르면 증빙과 맞는지 알 수 없습니다. 완비로 넘기지 않고 보완표에 “금액(빈칸)”으로 올립니다.', [['req', 'f-E12', '금액 빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noE12 = false; K.log(n, '사람', '원본 확인 → E12 금액 입력', '보완', 'E12'); }), 'E12 금액을 채워 다시 대조했어요', '보완한 폴더만 다시 봅니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.other = true; K.log(n, '프로그램', 'E07 폴더에 영수증(날짜 10/28) 들어옴 → 기준 기간 밖 · 제외 항목', '제외', 'E07'); }), '다른 달 영수증은 제외 항목으로 갔어요', `날짜가 10월이라 11월 묶음에 넣지 않습니다. 완비 ${list(s, c, 'ok').length}·보완 ${list(s, c, 'miss').length} 그대로.`, [['oth', 'excl', '기간 밖', 'stop']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 묶음 생성이 E15에서 멈춥니다', 'E16~E25는 검사하지 못한 채 남게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { const from = n.procN + 1; n.procN = 25; K.log(n, '프로그램', `완료 E01~${eid(from - 1)} 유지 · 미처리 ${eid(from)}~E25만 다시 검사`, '복구', '11월'); K.log(n, '프로그램', `목록 재생성 → ${tally(n)}`, '작성', '11월'); });
      return [K.frame(a, '미처리 서류만 다시 검사해 목록을 만들었어요', `이미 검사한 ${s.procN}건은 다시 보지 않았습니다. 완비 ${list(a, c, 'ok').length}·보완 ${list(a, c, 'miss').length}.`, [['bundle', 'fix', '다시 나눔', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    return { folders: s.due ? 25 : 0, ready: list(s, c, 'ok').length, supplement: list(s, c, 'miss').length, unprocessed: list(s, c, 'todo').length, excluded: s.other ? 1 : 0, submitted: 0, ver: s.ver, dup: s.dup,
      adopt: { none: '-', review: '확인 대기', adopted: '확정', rejected: '반려' }[s.adopt] };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.due ? '11월 마감 전입니다.' : `제출 준비 ${f.ready}건, 보완 ${f.supplement}건${f.unprocessed ? `, 미처리 ${f.unprocessed}건` : ''}${f.excluded ? ', 제외 1장' : ''}. 외부 제출 0건.`; },
  render(s, c) {
    const tagOf = (i) => { const r = s.checked ? stOf(s, c, i) : { st: 'new' };
      return K.tag({ fid: 'f-' + eid(i), text: eid(i), sub: r.st === 'ok' ? '완비' : r.st === 'miss' ? r.what + ' 없음' : r.st === 'todo' ? '미처리' : need(i), tone: { ok: 'ok', miss: 'stop', todo: 'dim', new: '' }[r.st] }); };
    const clk = K.clock(s.due ? '11/30 18:00' : '11/30 17:58', s.due ? '월 마감 · 기준일 11/30' : '마감 2분 전');
    const spread = s.due && !s.split ? N : s.split ? list(s, c, 'todo') : [];
    const folders = K.tray(s.split ? '미처리 폴더' : '지출 폴더 (11/1~11/30)', spread.map(tagOf).join(''), { row: true, count: spread.length, unit: '개', empty: !s.due ? '마감 전 — 아직 열지 않음' : '모두 나눠짐' });
    const req = K.table({ cap: '필수 증빙 목록', id: 'req', cols: ['지출', '필요한 증빙'], rows: [{ cells: ['홀수 번호', '영수증'] }, { cells: ['짝수 번호', '카드전표'] }, { cells: ['E19', '거래명세서'] }] });
    const ok = s.split ? list(s, c, 'ok') : [], ms = s.split ? list(s, c, 'miss') : [];
    const bundle = K.tray(`제출 목록 ${s.ver}판 — 완비`, ok.map(tagOf).join(''), { id: 'bundle', row: true, count: ok.length, tone: s.adopt === 'adopted' ? 'ok' : '', empty: s.split ? '없음' : '아직 나누기 전' });
    const fix = K.tray('보완표', ms.map(tagOf).join('') + (ms.length ? K.table({ cap: '보완 대상', cols: ['지출', '빠진 증빙'], rows: ms.map((i) => ({ tone: 'stop', cells: [eid(i), stOf(s, c, i).what] })) }) : ''), { id: 'fix', count: ms.length, tone: ms.length ? 'stop' : '', empty: s.split ? '보완 없음' : '아직 나누기 전' });
    const excl = K.tray('제외 항목', s.other ? K.doc({ fid: 'oth', title: 'E07 영수증', small: true, tag: '기간 밖', tone: 'dim', lines: [['날짜', '10/28']] }) : '', { id: 'excl', unit: '장', count: s.other ? 1 : 0, empty: '없음' });
    const g = K.gate({ who: '담당자', state: s.adopt === 'review' ? (s.procN === 25 ? 'wait' : 'off') : s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'off', label: s.split && s.procN < 25 ? '미처리 폴더가 남아 확정 보류' : s.adopt === 'adopted' ? `${s.ver}판 확정 · 외부 제출 0건` : s.adopt === 'review' ? '증빙 일치와 제출 범위 최종 확인' : undefined });
    return K.cols(K.rowsOf(clk, folders, s.failNext ? K.note('시험 중: 다음 묶음 생성이 E15에서 멈춤', 'stop') : ''), K.rowsOf(req, bundle), K.rowsOf(fix, excl, g));
  },
  manual(c) { return { before: [{ n: 25, what: '지출마다 영수증·명세서를 찾아 폴더에 넣기' }, { n: 1, what: '빠진 것 목록 따로 적기' }, { n: 1, what: '제출용 파일 목록 만들기' }], after: [{ n: 1, what: '증빙 일치·제출 범위 최종 확인' }], note: `교육용 가정: 25건 대조와 묶음 나누기는 프로그램이 하고, 사람은 목록을 한 번 확인합니다.${c.e07 ? ' E07 보완 반영.' : ''}` }; },
};
