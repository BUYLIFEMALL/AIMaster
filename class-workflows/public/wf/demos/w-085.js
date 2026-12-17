// W-085 영상 설명란 자료 연결 — 대본 속 자료 A~D 4종 → 공개 주소표(A~C 승인)와 대조 → 설명란 초안 링크 3줄 · D는 주소 확인함 · 임의 생성 0
// (가) 작업물과 통: 자료 표찰 m-A~m-D(최종 대본 통 → AI 추출 통 → 설명란 초안 통 / 주소 확인함) · 공개 주소표 행 ad-A~ad-D · 게시자 관문
// (나) 장면 ① 대본에 나온 자료명 4개가 등장 시각(02:10·05:40·09:05·13:30) 순으로 추출 통에 뽑힘 ② 주소표 A~C 행으로 연결선 3개, D 앞에서 멈춤(“미등록” 칩)
//      ③ A~C 표찰이 설명란 초안 통으로(주소 붙음), D 표찰은 주소 확인함으로
// (다) 조건 dOk = “D의 승인 주소 추가” → 링크 4 · 확인 0(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 승인 링크 3 · 미등록 1 · 임의 생성 0 · 게시 0 / 중복 → 3·1 그대로 / 누락 C 주소 칸 빈칸 → 링크 2 · 보완 1 / 반려 → 게시 0
//      실패 start·fail(주소 목록 조회 끊김) → 링크 0 · 재검증 대기 3 → retry 다시 조회해 기존 3개 승인 재확인 + D 다시 대조 → 링크 3 / 개별 예외 edge A 주소 2건 → 확정 2 · 확인 2
import * as K from '../kit.js';

const MAT = [{ k: 'A', at: '02:10', name: '체크리스트' }, { k: 'B', at: '05:40', name: '예제 파일' }, { k: 'C', at: '09:05', name: '요청문 모음' }, { k: 'D', at: '13:30', name: '연습 시트' }];
const URL = { A: 'files.example/a', B: 'files.example/b', C: 'files.example/c', D: 'files.example/d' };
// 순수 계산(프로그램): 추출한 자료명마다 승인된 공개 주소를 찾는다. 없으면 만들지 않고 확인함으로 보낸다.
function calc(s, c) {
  const addr = (k) => (k === 'D' && !c.dOk) ? null : (k === 'C' && s.noC) ? '' : URL[k];
  const list = MAT.map((m) => { const a = addr(m.k); return { ...m, url: a, st: a === null ? 'none' : a === '' ? 'hold' : s.dupA && m.k === 'A' ? 'conflict' : s.down ? 'reverify' : 'link' }; });
  const n = (st) => list.filter((x) => x.st === st).length;
  return { list, link: n('link'), none: n('none'), hold: n('hold'), conflict: n('conflict'), reverify: n('reverify') };
}
const phase = (s, c) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.down ? 'down' : s.noC ? 'need' : s.rejected ? 'rejected' : s.adopted ? 'done' : 'review';
const STATUS = { ready: '-', prep: '대조 중', down: '주소 목록 조회 실패', need: '보완 대기', rejected: '채택 안 함', done: '초안 채택', review: '게시자 대조 대기' };
const WHY = { none: '주소 미등록', hold: '주소 칸 빈칸', conflict: '주소 2건 다름', reverify: '재검증 대기', link: '승인됨' };

export const def = {
  id: 'W-085',
  ask: '영상에서 소개한 자료 4개, 설명란에 주소가 다 들어갔을까요?',
  hint: '“최종 대본 등록하기”를 누르면 대본에서 자료명 4개가 뽑힙니다.',
  cond0: { dOk: false },
  conds: [{ key: 'dOk', type: 'toggle', label: 'D의 승인 주소를 주소표에 추가' }],
  metrics: [['links', '승인 링크', '개'], ['unregistered', '주소 미등록', '개'], ['checkBox', '주소 확인함', '개'], ['fabricated', '임의 생성', '개'], ['posted', '실제 게시', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '최종 대본 등록하기' },
    { key: 'approve', role: 'human', label: (s, c) => `자료명·주소 ${calc(s, c).link}줄 대조하고 초안 채택`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '자료명이 안 맞아 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: 'C 주소 칸 승인 목록에서 채우기' },
    { key: 'retry', role: 'fix', label: '주소 목록 다시 조회해 재검증' },
    { key: 'again', role: 'test', label: '같은 대본 다시 등록하기' },
    { key: 'missing', role: 'test', label: '주소표의 C 주소 칸 비우기' },
    { key: 'fail', role: 'test', label: '주소 목록 조회 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'A 주소가 서로 다른 두 건이 되게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noC: false, dupA: false, down: false, adopted: false, rejected: false, dup: 0, reverified: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'down',
      again: s.started, missing: p === 'review', fail: p === 'review' || p === 'done', edge: p === 'review' && !s.dupA })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', '최종 대본 등록', '접수'); K.log(n, 'AI', `소개한 자료 ${MAT.length}개 추출 제안 (${MAT.map((m) => m.at + ' ' + m.k).join(' · ')})`, '제안'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); K.log(n, '프로그램', `공개 주소표 대조 → 승인 ${r.link}개 · 미등록 ${r.none}개`, '대조'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `설명란 초안 링크 ${r.link}줄 · 확인함 ${MAT.length - r.link}개 · 임의 주소 0`, '대기'); });
      const r = calc(z, c), stop = r.list.find((x) => x.st !== 'link');
      return [
        K.frame(a, `① 대본에서 자료명 ${MAT.length}개가 등장 순서대로 뽑혔어요`, 'AI는 이름과 등장 시각만 찾아 제안합니다. 주소는 찾지 않습니다.', [['script', 'm-A', '02:10', 'ai']]),
        K.frame(b, r.none ? `② A~C는 주소표와 이어지고, D 앞에서 멈췄어요` : `② 자료 ${r.link}개가 모두 주소표와 이어졌어요`, r.none ? '승인 목록에 없는 D는 주소를 추측해 만들지 않습니다.' : '승인된 주소만 씁니다.', r.list.filter((x) => x.st === 'link').map((x) => ['m-' + x.k, 'ad-' + x.k, '', 'ok']).concat(stop ? [['m-' + stop.k, 'ad-' + stop.k, WHY[stop.st], 'stop']] : [])),
        K.frame(z, `③ 설명란 초안에 링크 ${r.link}줄${r.link < MAT.length ? `, ${MAT.length - r.link}개는 주소 확인함` : ''}`, '초안일 뿐 게시하지 않습니다. 게시자가 자료명과 주소를 대조합니다.'),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopted = true; K.log(n, '사람', `게시자가 자료명·공개 주소 ${r.link}줄 대조 → 초안 채택`, '채택'); }), '게시자가 초안을 채택했어요', `링크 ${r.link}줄. 실제 게시는 0건, 확인함 ${MAT.length - r.link}개는 그대로 남습니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.adopted = false; K.log(n, '사람', '자료명이 안 맞는다고 판단 → 채택 안 함', '반려'); }), '채택 안 함 — 게시 0건', '초안과 대조 결과는 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '다시 대조 → 게시자 확인 재요청', '대기'); }), '다시 게시자 대조 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 대본 다시 등록 → 자료 이름이 같아 새 줄 0', '제외'); }), '같은 대본이 또 들어왔어요', `링크 ${r.link}줄, 미등록 ${r.none}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noC = true; K.log(n, '프로그램', '주소표 C 주소 칸 빈칸 → C를 확인함으로 · 보완 대기', '보류', 'C'); }), 'C 주소 칸이 비어 있어요', '빈 주소로 링크를 만들지 않습니다. 다른 주소를 지어내지도 않습니다.', [['m-C', 'ad-C', '빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noC = false; K.log(n, '사람', `C 승인 주소 ${URL.C} 확인해 입력`, '보완', 'C'); }), 'C 주소를 채워 다시 대조했어요', '승인 목록에 있는 주소만 넣었습니다.', [['m-C', 'ad-C', '', 'ok']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.down = true; n.adopted = false; K.log(n, '프로그램', '주소 목록 조회 실패 → 기존 링크도 재검증 대기', '실패'); }), '주소 목록을 불러오지 못했어요', '그사이 승인이 바뀌었을 수 있어 기존 링크도 “확인됨”으로 두지 않습니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.down = false; n.reverified = r.reverify; K.log(n, '프로그램', `주소 목록 다시 조회 → 기존 링크 ${r.reverify}개 승인 상태 재확인 · 미연결 ${r.none}개 다시 대조`, '복구'); }); const q = calc(a, c);
      return [K.frame(a, '다시 조회해 기존 링크까지 재검증했어요', `링크 ${q.link}줄 확인, 미등록 ${q.none}개는 여전히 확인함에 둡니다.`, q.list.filter((x) => x.st === 'link').map((x) => ['m-' + x.k, 'ad-' + x.k, '', 'ok']))]; }
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.dupA = true; K.log(n, '프로그램', 'A 주소 2건이 서로 다름 → 어느 쪽인지 모름, 확인함으로', '보류', 'A'); }), 'A 주소가 두 개예요 — 고르지 않고 확인함으로', '둘 중 하나를 마음대로 고르지 않습니다. 확정 2개, 확인 2개.', [['m-A', 'ad-A', '2건', 'stop']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3;
    return { mentioned: s.started ? MAT.length : 0, links: on ? r.link : 0, unregistered: on ? r.none : 0, hold: on ? r.hold : 0, conflict: on ? r.conflict : 0, reverify: on ? r.reverify : 0,
      checkBox: on ? r.none + r.hold + r.conflict : 0, fabricated: 0, posted: 0, reverified: s.reverified, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '최종 대본을 등록하기 전입니다.';
    return `소개 자료 ${f.mentioned}개 중 승인 링크 ${f.links}개, 주소 확인함 ${f.checkBox}개, 재검증 대기 ${f.reverify}개. 임의 주소 0, 게시 0. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c);
    const mt = (x) => K.tag({ fid: 'm-' + x.k, text: `자료 ${x.k}`, sub: s.stage >= 3 && x.st === 'link' ? x.url : `${x.at} ${x.name}`, tone: s.stage < 2 ? (s.stage === 1 ? 'ai' : '') : { link: 'ok', none: 'stop', hold: 'stop', conflict: 'stop', reverify: 'wait' }[x.st] });
    const script = K.tray('최종 대본', s.started ? K.bubble({ who: 'staff', name: '대본 원문 일부', html: K.mark(`${MAT.map((m) => `${m.at} “자료 ${m.k} ${m.name}”`).join(', ')}를 소개합니다.`, s.stage >= 1 ? MAT.map((m) => ({ text: `자료 ${m.k}`, tone: 'ai' })) : []) }) : '', { id: 'script', empty: '아직 등록 전' });
    const ext = s.stage >= 1 ? K.aiBox('소개 자료 추출', K.tray('뽑은 자료명', s.stage < 3 ? r.list.map(mt).join('') : '', { row: true, count: MAT.length, unit: '개', empty: '초안·확인함으로 옮김' })) : '';
    const book = K.table({ cap: '공개 주소표 (승인 목록)', cols: ['자료', '주소', '승인'], rows: MAT.map((m) => { const x = r.list.find((y) => y.k === m.k);
      return { ln: 'ad-' + m.k, tone: x.st === 'link' ? '' : x.st === 'reverify' ? 'wait' : 'stop', cells: [m.k, x.url === null ? '' : s.dupA && m.k === 'A' ? '2건 다름' : x.url || '', K.h(K.chip(x.url === null ? '미등록' : s.down ? '조회 끊김' : x.url ? (s.dupA && m.k === 'A' ? '충돌' : '승인') : '빈칸', x.url && !s.down && !(s.dupA && m.k === 'A') ? 'ok' : 'stop'))] }; }) });
    const on = s.stage >= 3, draft = K.tray('설명란 초안', on ? r.list.filter((x) => x.st === 'link' || x.st === 'reverify').map(mt).join('') : '', { count: on ? r.link : 0, unit: '줄', row: true, tone: s.adopted ? 'ok' : '', empty: on ? '링크 0줄' : '아직 없음' });
    const box = K.tray('주소 확인함', on ? r.list.filter((x) => x.st !== 'link' && x.st !== 'reverify').map(mt).join('') : '', { count: on ? r.none + r.hold + r.conflict : 0, unit: '개', row: true, tone: 'stop', empty: '없음' });
    const g = K.gate({ who: '게시자', state: { review: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '자료명과 공개 가능한 주소를 대조', done: `초안 채택 · 실제 게시 0건`, rejected: '채택 안 함 — 게시 0건', need: '빈 주소를 채운 뒤 대조', down: '주소 목록을 다시 조회한 뒤 대조' }[p] });
    return K.cols(K.rowsOf(script, ext), book, K.rowsOf(draft, box, on ? g : '', s.dup ? K.note(`같은 대본 ${s.dup}번 더 등록 → 그대로`) : '', s.down ? K.note('조회 실패: 기존 링크도 재검증 대기', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '영상을 다시 보며 소개한 자료 받아 적기' }, { n: 4, what: '자료마다 공유 주소 찾아 복사하기' }, { n: 1, what: '설명란에 붙여 넣고 빠진 것 찾기' }], after: [{ n: 1, what: '자료명과 승인 주소를 대조하고 초안 채택' }], note: '교육용 가정: 자료명 추출은 AI가 제안하고 주소 대조는 프로그램이 합니다. 승인 목록에 없는 주소는 만들지 않습니다. 실제 게시는 하지 않습니다.' }; },
};
