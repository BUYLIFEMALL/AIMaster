// W-087 강의 영상에서 실습 자료 만들기 — 대본에서 준비물·동작 5단계 추출 → 3단계 설정값은 화면에만(‘이렇게 설정’) → 강사 확인 표지 → 실습지 5칸 중 4칸 내용·1칸 확인 요청 · 배포 대기
// (가) 작업물과 통: 대본 문장 표찰 st1~st5·준비물 문서 prep(대본 통 → 실습지 순서 칸) · 3단계 빈 화면 틀 scr · 실습지 표 행 st1~st5 · 강사 관문(안내서만 보고 재현)
// (나) 장면 ⓪ 대본 등록(표찰이 대본 통에 섞여 있음) ① 대본 문장이 준비물(prep)과 동작(st1~st5)으로 갈라져 실습지 순서 칸으로 이동 ② 3번 칸 옆에 빈 화면 틀(scr)이 뜨고 “강사 확인” 표지 → scr ↔ st3 연결
//      ③ 실습지 초안 5칸 중 4칸 “내용 있음”, 1칸 “확인 요청” · 상태 배포 대기(확인 안 된 값은 확정 지시로 안 들어감)
// (다) 조건 conf3 = “강사가 3단계 값을 ‘가로’로 확인” → 보류 0단계(원고 직접 바꿔 보기) → 그때만 강사 재현 확인(approve) 가능
// (라) 기본 start → 5단계 · 확인 필요 1 · 배포 대기 · 배포 0 / 조건 변경 conf3·start·approve → 보류 0 · 배포 가능 / 중복 → 5단계 그대로 / 누락 준비물 문장 빈칸 → 보류 2 · 보완 대기
//      반려 → 배포 0 / 실패 fail(05:00~07:00 구간 추출 실패 — 원고에 없는 구간, 가상 값)·start → 3단계만 → retry 그 구간만 다시 → 5단계 · 앞 3단계 순서 보존 / 개별 예외 conf3·start·edge(확인 취소) → 값 빈칸 · 배포 대기
import * as K from '../kit.js';

const STEPS = [{ no: 1, act: '예제 파일 열기', at: '00:40' }, { no: 2, act: '표 전체 선택', at: '02:15' }, { no: 3, act: '방향 설정', at: '03:50', screen: true }, { no: 4, act: '설정 저장', at: '05:20' }, { no: 5, act: '공유 링크 복사', at: '06:30' }];
const PREP = '예제 파일 · 노트북', CUTN = 3;
// 순수 계산(프로그램): 단계마다 근거 시각을 잇고, 화면에만 있는 설정은 강사가 확인하기 전까지 빈칸으로 분리한다.
function calc(s, c) {
  const got = s.cut ? STEPS.slice(0, CUTN) : STEPS, v3 = c.conf3 && !s.unconf ? '가로' : null;
  const held = (got.some((x) => x.screen) && v3 == null ? 1 : 0) + (s.noPrep ? 1 : 0);
  return { got, v3, held, filled: got.length - (got.some((x) => x.screen) && v3 == null ? 1 : 0) };
}
const phase = (s, c) => { if (!s.started) return 'ready'; if (s.stage < 4) return 'prep'; const r = calc(s, c); return s.cut ? 'partial' : s.noPrep ? 'need' : s.rejected ? 'rejected' : s.approved ? 'done' : r.held ? 'hold' : 'review'; };
const STATUS = { ready: '-', prep: '추출 중', partial: '일부 구간 추출 실패', need: '보완 대기', rejected: '재현 실패 · 반려', done: '배포 가능', hold: '배포 대기', review: '강사 재현 대기' };

export const def = {
  id: 'W-087',
  ask: '대본엔 ‘이렇게 설정’이라고만 있는데, 실습지에는 뭐라고 써야 할까요?',
  hint: '“영상 대본 등록하기”를 누르면 문장이 준비물과 동작으로 나뉩니다.',
  cond0: { conf3: false },
  conds: [{ key: 'conf3', type: 'toggle', label: '강사가 3단계 값을 ‘가로’로 확인' }],
  metrics: [['steps', '실습 단계', '단계'], ['filled', '내용 있음', '칸'], ['held', '확인 필요', '단계'], ['distributed', '실제 배포', '건'], ['status', '실습지', '']],
  actions: [
    { key: 'start', role: 'event', label: '영상 대본 등록하기' },
    { key: 'approve', role: 'human', label: '안내서만 보고 다시 실습해 재현 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '재현이 안 돼 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '막힌 단계를 고쳐 검토 올리기' },
    { key: 'fill', role: 'fix', label: '준비물 문장 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '실패한 05:00~07:00 구간만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 대본 다시 등록하기' },
    { key: 'missing', role: 'test', label: '준비물 문장이 빠진 대본으로 바꾸기' },
    { key: 'fail', role: 'test', label: '05:00~07:00 추출이 실패하게 하기' },
    { key: 'edge', role: 'test', label: '3단계 확인 취소하기' },
  ],
  script: ['start'],
  init() { return { started: false, stage: 0, cut: false, failNext: false, noPrep: false, unconf: false, approved: false, rejected: false, dup: 0, failedSeg: 0, keptOrder: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review' || p === 'hold', revise: p === 'rejected', fill: p === 'need', retry: p === 'partial',
      again: s.started, missing: p === 'review' || p === 'hold', fail: p === 'ready' && !s.failNext, edge: s.stage >= 4 && !s.cut && c.conf3 && !s.unconf })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const r0 = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `영상 대본 등록 · 문장 ${STEPS.length + 1}개`, '접수'); });
      const a = K.step(r0, (n) => { n.stage = 2; n.cut = n.failNext; n.failNext = false; n.failedSeg = n.cut ? 1 : 0; const r = calc(n, c);
        K.log(n, 'AI', `준비물 ${n.noPrep ? '0' : '1'}줄 · 동작 ${r.got.length}단계로 정리 제안${n.cut ? ' · 05:00~07:00 구간 추출 실패' : ''}`, n.cut ? '일부 실패' : '제안'); });
      const b = K.step(a, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', r.v3 ? '3단계 설정값 “가로” — 강사 확인 기록 있음' : '3단계 “이렇게 설정” → 값이 화면에만 있음, 강사 확인 대상으로 분리', r.v3 ? '확인' : '보류', '3단계'); });
      const z = K.step(b, (n) => { n.stage = 4; const r = calc(n, c); K.log(n, '프로그램', `실습지 초안 ${r.got.length}칸 · 내용 ${r.filled} · 확인 요청 ${r.got.length - r.filled}`, r.held ? '배포 대기' : '대기'); });
      const r = calc(z, c);
      return [
        K.frame(r0, '영상 대본이 들어왔어요', '준비물 문장과 동작 문장이 아직 섞여 있습니다.'),
        K.frame(a, `① 대본이 준비물과 동작 ${r.got.length}단계로 갈라졌어요`, a.cut ? '05:00~07:00 구간은 읽지 못했습니다. 읽은 순서는 그대로 남깁니다.' : 'AI가 문장을 나눠 실습지 순서 칸에 옮겼습니다. 단계마다 영상 시각이 붙어 있습니다.', [['prep', 'st1', '', 'ai']]),
        K.frame(b, r.v3 ? '② 3번 칸에 강사가 확인한 값 ‘가로’' : '② 3번 칸에 빈 화면 틀과 “강사 확인” 표지', r.v3 ? '확인 기록이 있는 값만 지시로 씁니다.' : '대본엔 “이렇게 설정”뿐이라 값을 지어내지 않습니다.', [['scr', 'st3', r.v3 ? '확인됨' : '값 비어 있음', r.v3 ? 'ok' : 'stop']]),
        K.frame(z, z.cut ? `③ 실습지 ${r.got.length}칸 — 뒤 구간이 비었어요` : `③ 실습지 ${r.got.length}칸 중 ${r.filled}칸 내용, ${r.got.length - r.filled}칸 확인 요청`, r.held ? '확인 안 된 칸이 있어 배포 대기입니다.' : '이제 강사가 안내서만 보고 다시 해 볼 차례입니다.', r.held || z.cut ? [] : [['st5', 'gate', '재현 확인', 'wait']]),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.approved = true; K.log(n, '사람', '강사가 안내서만 보고 1~5단계 다시 실습 → 재현됨', '확인'); }), '강사가 안내서만으로 재현했어요 — 배포 가능', '실제 배포는 0건입니다. 배포는 이 체험 밖에서 합니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.approved = false; K.log(n, '사람', '안내서만으로 재현 안 됨 → 반려', '반려'); }), '재현이 안 돼 반려했어요', '초안은 남습니다. 막힌 단계를 고친 판만 다시 확인합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '막힌 단계 고친 초안 → 강사 재현 재요청', '대기'); }), '고친 초안으로 다시 대기', '반려 전 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 대본 다시 등록 → 같은 시각 문장이라 새 단계 0', '제외'); }), '같은 대본이 또 들어왔어요', `실습 ${r.got.length}단계 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPrep = true; n.approved = false; K.log(n, '프로그램', '준비물 문장 빈칸 → 준비물 칸 보완 대기', '보류', '준비물'); }), '준비물 문장이 빠졌어요', '준비물 없이 시작하는 실습지는 배포하지 않습니다. 확인 필요가 하나 늘었습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPrep = false; K.log(n, '사람', `준비물 “${PREP}” 확인해 입력`, '보완', '준비물'); }), '준비물을 채웠어요', '준비물 칸이 실습지 맨 위로 들어갑니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 05:00~07:00 추출이 실패합니다', '대본을 등록하면 앞 3단계만 읽힙니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.cut = false; n.failedSeg = 0; n.keptOrder = CUTN; K.log(n, 'AI', '05:00~07:00 구간만 다시 읽음 → 4·5단계 제안', '제안'); K.log(n, '프로그램', `확인된 1~${CUTN}단계 순서 보존 · 3→4 연결 동작부터 강사 재현 요청`, '복구'); });
      return [K.frame(a, '실패 구간만 다시 읽어 5단계가 됐어요', `앞 ${CUTN}단계는 다시 읽지 않았습니다. 강사는 3단계에서 4단계로 넘어가는 동작부터 해 봅니다.`, [['st3', 'st4', '이어지는 동작', 'wait']])]; }
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.unconf = true; n.approved = false; K.log(n, '사람', '3단계 “가로” 확인 취소', '취소', '3단계'); K.log(n, '프로그램', '3단계 값 빈칸으로 되돌림 · 배포 대기 유지', '보류', '3단계'); }), '확인을 취소했어요 — 값은 다시 빈칸', '취소된 값을 지시로 남기지 않습니다. 배포 대기를 유지합니다.', [['scr', 'st3', '값 비어 있음', 'stop']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 4;
    return { steps: s.stage >= 2 ? r.got.length : 0, filled: on ? r.filled : 0, held: on ? r.held : 0, value3: r.v3 || '빈칸', distributed: 0, failedSeg: s.failedSeg, keptOrder: s.keptOrder, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '영상 대본을 등록하기 전입니다.';
    return `실습 ${f.steps}단계, 내용 있음 ${f.filled}칸, 확인 필요 ${f.held}. 3단계 값 ${f.value3}. ${f.status}. 실제 배포 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), moved = s.stage >= 2;
    const prepDoc = K.doc({ fid: 'prep', title: '준비물', small: true, tone: s.noPrep ? 'stop' : '', lines: [['준비물', s.noPrep ? '' : PREP, s.noPrep ? 'miss' : '']] });
    const st = (x) => K.tag({ fid: 'st' + x.no, text: `${x.at} ${x.act}`, sub: x.screen ? '“이렇게 설정”' : '' });
    const script = K.tray('영상 대본', s.started && !moved ? prepDoc + STEPS.map(st).join('') : s.started ? K.note(s.cut ? '05:00~07:00 구간 읽기 실패' : '문장 모두 옮김', s.cut ? 'bad' : 'info') : '', { row: true, empty: '아직 등록 전' });
    const cell3 = r.v3 ? K.chip(`${r.v3} (확인됨)`, 'ok') : K.chip('확인 요청', 'stop');
    const tbl = K.table({ cap: '실습지 초안', cols: ['단계', '동작', '값·근거'], empty: '아직 없음', rows: moved ? STEPS.map((x) => r.got.includes(x) ? { fid: 'st' + x.no, tone: x.screen && !r.v3 && s.stage >= 3 ? 'stop' : '', cells: [x.no, x.act, x.screen && s.stage >= 3 ? K.h(cell3) : x.at] } : { tone: 'bad', cells: [x.no, '', K.h(K.chip('추출 실패', 'bad'))] }) : [] });
    const scr = s.stage >= 3 ? K.tray('3단계 화면', K.tag({ text: r.v3 ? '가로' : '빈 화면 틀', sub: r.v3 ? '강사 확인' : '강사 확인 표지', tone: r.v3 ? 'ok' : 'stop' }), { id: 'scr', row: true }) : '';
    const left = moved ? K.aiBox('실습 단계 정리', K.rowsOf(prepDoc, scr)) : script;
    const g = K.gate({ id: 'gate', who: '강사', state: { review: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '안내서만 보고 다시 실습해 재현 확인', done: '재현 확인 · 실제 배포 0건', rejected: '재현 안 됨 — 반려', hold: '확인 안 된 칸이 있어 배포 대기', need: '준비물을 채운 뒤 확인', partial: '빠진 구간을 다시 읽은 뒤 확인' }[p] });
    return K.cols(moved ? K.rowsOf(script, left) : left, K.rowsOf(tbl, s.stage >= 4 ? K.rowsOf(K.meter({ label: '실습지 채움', value: r.filled, max: STEPS.length, unit: '칸', tone: r.held ? 'stop' : 'ok' }), g) : '',
      s.dup ? K.note(`같은 대본 ${s.dup}번 더 등록 → ${r.got.length}단계 그대로`) : '', s.keptOrder ? K.note(`1~${s.keptOrder}단계 순서 보존 · 3→4 연결 동작부터 재현`, 'ok') : '', s.failNext ? K.note('시험 중: 05:00~07:00 추출 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '영상을 다시 보며 단계 받아 적기' }, { n: 5, what: '단계마다 화면 멈추고 설정값 옮겨 쓰기' }, { n: 1, what: '준비물 목록 따로 정리' }, { n: 1, what: '안내서대로 다시 해 보기' }], after: [{ n: 1, what: '화면에만 있던 3단계 값 확인' }, { n: 1, what: '안내서만 보고 재현 확인' }], note: '교육용 가정: 단계 정리는 AI가 제안하고, 근거 시각 연결과 미확인 설정 분리는 프로그램이 합니다. 강사는 값 확인과 재현 확인만 합니다.' }; },
};
