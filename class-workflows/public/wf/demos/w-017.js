// W-017 교육 자료 링크 점검 — 수업 전 모의 링크 6개를 수강생 환경으로 열기 → 5개 첫 장 열림 · 06번 로그인 창 → 06번만 수강생 계정 확인 목록으로
import * as K from '../kit.js';

const IDS = ['01', '02', '03', '04', '05', '06'];
// 순수 계산: 링크 하나의 점검 결과. “강사 계정으로 열림”은 수강생이 열 수 있다는 뜻이 아니므로 확인 목록에 남긴다.
function resOf(s, c, id) {
  if (id === '04' && s.noAddr) return 'noaddr';
  if (id === '03' && s.dead3) return s.moved3 ? 'stuck' : 'noresp';
  return id === '06' ? c.l6 : 'open';
}
const RES = { open: ['첫 장 열림', 'ok'], login: ['로그인 창', 'stop'], teacher: ['강사만 열림', 'stop'], noresp: ['응답 없음', 'bad'], stuck: ['계속 응답 없음', 'stop'], noaddr: ['주소 빈칸', 'stop'] };
function calc(s, c) {
  const by = (...k) => IDS.filter((id) => k.includes(resOf(s, c, id)));
  return { open: by('open'), check: by('login', 'teacher', 'stuck'), unknown: by('noresp'), hold: by('noaddr') };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.decision || 'review';

export const def = {
  id: 'W-017',
  ask: '강사 화면에서는 잘 열리는 링크, 수강생 화면에서도 열릴까요?',
  hint: '“수업 전 점검 시작하기”를 누르면 링크 6개가 탭으로 한꺼번에 열립니다.',
  cond0: { l6: 'login', still: false },
  conds: [
    { key: 'l6', type: 'select', label: '06번 링크의 상태', options: [['login', '수강생에게 로그인 요구'], ['open', '수강생도 바로 열림'], ['teacher', '강사 계정으로만 열림']] },
    { key: 'still', type: 'toggle', label: '응답 없는 링크가 다시 점검해도 그대로' },
  ],
  metrics: [['open', '수강생 열림', '개'], ['check', '계정 확인 필요', '개'], ['unknown', '결과 불명', '개'], ['hold', '보완 대기', '개'], ['status', '점검 결과', '']],
  actions: [
    { key: 'start', role: 'event', label: '수업 전 점검 시작하기 (링크 6개)' },
    { key: 'approve', role: 'human', label: (s, c) => calc(s, c).check.length ? `수강생 계정으로 ${calc(s, c).check.join('·')}번 열어 보고 수정 목록 채택` : '수강생 화면 확인하고 점검 결과 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '수강생 화면과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '결과를 다시 정리해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '04번의 빠진 주소 넣고 점검' },
    { key: 'retry', role: 'fix', label: '03번만 다시 점검하기' },
    { key: 'again', role: 'test', label: '같은 점검 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: '04번 주소 칸 비우기' },
    { key: 'fail', role: 'test', label: '03번을 응답 없게 만들기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noAddr: false, dead3: false, moved3: false, failNext: false, decision: null, dup: 0, tries: {}, log: [], clock: 8 * 60 + 30 }; },
  can(s, key, c) {
    const p = phase(s), r = calc(s, c);
    return ({ start: p === 'ready', approve: p === 'review' && !r.unknown.length && !r.hold.length, reject: p === 'review' && !r.unknown.length && !r.hold.length, revise: p === 'rejected', fill: s.stage >= 3 && s.noAddr, retry: s.stage >= 3 && s.dead3 && !s.moved3,
      again: s.started, missing: p === 'review' && !s.noAddr, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const word = (r) => [`열림 ${r.open.length}`, r.check.length && `계정 확인 ${r.check.join('·')}`, r.unknown.length && `응답 없음 ${r.unknown.join('·')}`, r.hold.length && `주소 빈칸 ${r.hold.join('·')}`].filter(Boolean).join(' · ');
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; for (const id of IDS) n.tries[id] = 1; K.log(n, '프로그램', `수업 전 점검 시작 · 등록 링크 ${IDS.length}개를 수강생 환경으로 엶`, '시작'); });
      const b = K.step(a, (n) => { n.stage = 2; n.dead3 = n.failNext; n.failNext = false; for (const id of IDS) { const [w] = RES[resOf(n, c, id)]; K.log(n, '프로그램', `${id}번 → ${w}`, resOf(n, c, id) === 'open' ? '열림' : '확인 필요', id); } });
      const r = calc(b, c);
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `${word(r)} → ${r.check.length ? '수강생 계정 확인 목록 ' + r.check.length + '개' : '확인할 링크 0개'}${r.unknown.length ? ' · 불명 ' + r.unknown.length + '개는 재점검 대기' : ''}`, '대기'); });
      return [
        K.frame(a, `① 자료 목록에서 탭 ${IDS.length}개가 한꺼번에 열렸어요`, '강사 계정이 아니라, 로그인하지 않은 수강생 환경으로 엽니다.'),
        K.frame(b, `② ${r.open.length}개는 첫 장${r.check.length ? `, ${r.check.join('·')}번은 ${RES[resOf(b, c, r.check[0])][0]}` : ''}${r.unknown.length ? `, ${r.unknown.join('·')}번은 응답 없음` : ''}`, '링크마다 응답, 로그인 요구, 확인 필요 여부를 따로 적습니다.'),
        K.frame(z, r.check.length ? `③ ${r.check.join('·')}번만 수강생 계정 확인 목록으로` : r.unknown.length ? `③ ${r.unknown.join('·')}번은 결과 불명 — 나머지는 접었어요` : '③ 확인할 링크가 없어요 — 6개 모두 접힘', r.unknown.length ? '다른 결과는 고정하고, 응답 없는 링크만 다시 점검하면 됩니다.' : r.check.length ? `열린 ${r.open.length}개는 접어 두고, 사람이 볼 것만 남깁니다.` : '수강생 환경에서 모두 열렸습니다.', r.check.map((id) => ['t-' + id, 'gate', '수강생 계정으로 확인', 'wait'])),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'adopted'; K.log(n, '사람', r.check.length ? `수강생 권한으로 ${r.check.join('·')}번 직접 확인 → 접근 방식 고칠 목록 ${r.check.length}건 채택` : '수강생 화면 확인 → 점검 결과 채택', '채택'); }), r.check.length ? `담당자가 수정 목록 ${r.check.length}건을 채택했어요` : '담당자가 점검 결과를 채택했어요', `수강생 열림 ${r.open.length}개는 그대로. 이 체험에서 실제 사이트 접속은 0건입니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'rejected'; K.log(n, '사람', '수강생 화면과 결과가 달라 반려', '반려'); }), '반려 — 채택된 수정 목록 0건', '탭별 점검 기록은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '점검 결과 다시 정리 → 검토 재요청(이전 채택 없음)', '대기'); }), '다시 검토 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 점검 다시 요청 → 링크 번호가 같아 결과 ${IDS.length}행에 덮어씀`, '제외'); }), '같은 점검이 한 번 더 돌았어요', `결과는 ${IDS.length}행 그대로, 확인 목록도 ${r.check.length}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noAddr = true; n.decision = null; K.log(n, '프로그램', '04번 주소 빈칸 → 점검 불가 · 보완 대기', '보류', '04'); }), '04번 주소가 비어 있어요', '열어 보지 못한 링크를 “열림”으로 세지 않습니다. 보완 대기로 뺍니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noAddr = false; n.tries['04']++; K.log(n, '사람', '04번 주소 확인해 입력', '보완', '04'); K.log(n, '프로그램', '04번만 다시 점검 → 첫 장 열림', '열림', '04'); }), '주소를 받아 04번만 점검했어요', '나머지 결과는 다시 돌리지 않았습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 03번이 응답하지 않습니다', '점검을 시작하면 03번 탭만 하얗게 남습니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.tries['03']++; if (c.still) { n.moved3 = true; K.log(n, '프로그램', '03번만 재점검 → 계속 응답 없음 · 확인 목록으로 이동', '확인 필요', '03'); } else { n.dead3 = false; K.log(n, '프로그램', '03번만 재점검 → 첫 장 열림 (다른 결과는 고정)', '복구', '03'); } }), v = calc(a, c);
      return [K.frame(a, c.still ? '03번은 다시 해도 불명 — 확인 목록으로 옮겼어요' : '03번만 다시 점검해 열렸어요', `다른 링크는 한 번씩만 점검했습니다. 열림 ${v.open.length}개, 확인 ${v.check.length}개.`)]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s), on = s.stage >= 2, n = (a) => (on ? a.length : 0);
    return { links: IDS.length, rows: on ? IDS.length : 0, open: n(r.open), check: n(r.check), unknown: n(r.unknown), hold: n(r.hold), adopted: p === 'adopted' ? 1 : 0, fixes: p === 'adopted' ? r.check.length : 0, tries03: s.tries['03'] || 0, tries01: s.tries['01'] || 0, phase: p,
      status: { ready: '-', prep: '점검 중', review: r.unknown.length ? '재점검 대기' : r.hold.length ? '보완 대기' : '검토 대기', rejected: '반려', adopted: '채택됨' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '수업 전 점검을 시작하기 전입니다.';
    return `수강생 열림 ${f.open}개, 계정 확인 ${f.check}개${f.unknown ? `, 결과 불명 ${f.unknown}개` : ''}${f.hold ? `, 보완 대기 ${f.hold}개` : ''}. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s), sorted = s.stage >= 3;
    const tab = (id, big) => { const [w, tone] = s.stage < 2 ? ['여는 중', 'wait'] : RES[resOf(s, c, id)]; return K.tag({ fid: 't-' + id, text: id, sub: w, tone: p === 'adopted' && tone === 'stop' ? 'human' : tone, big }); };
    const list = K.tray('강의 자료 목록', s.started ? '' : IDS.map((id) => K.tag({ fid: 't-' + id, text: id, sub: '자료 링크' })).join(''), { count: IDS.length, unit: '개', row: true, empty: `탭 ${IDS.length}개로 엶` });
    const inTabs = !s.started ? [] : !sorted ? IDS : r.unknown;
    const browser = K.tray('가상 브라우저 · 수강생 환경', inTabs.map((id) => tab(id, true)).join(''), { count: inTabs.length, unit: '탭', row: true, wide: true, tone: sorted && r.unknown.length ? 'bad' : '', empty: s.started ? '열린 탭을 모두 분류함' : '아직 연 탭 없음' });
    const okT = K.tray('수강생 이용 가능 (접어 둠)', sorted ? r.open.map((id) => tab(id)).join('') : '', { count: sorted ? r.open.length : 0, unit: '개', row: true, tone: sorted && r.open.length ? 'ok' : '', empty: '아직 없음' });
    const chk = K.tray('수강생 계정 확인 목록', sorted ? r.check.map((id) => tab(id, true)).join('') : '', { count: sorted ? r.check.length : 0, unit: '개', row: true, tone: sorted && r.check.length ? 'stop' : '', empty: sorted ? '확인할 링크 없음' : '아직 없음' });
    const hold = sorted && r.hold.length ? K.tray('보완 대기', r.hold.map((id) => tab(id)).join(''), { count: r.hold.length, unit: '개', row: true, tone: 'stop' }) : '';
    const g = K.gate({ who: '담당자', state: p === 'review' ? (r.unknown.length || r.hold.length ? 'off' : 'wait') : p === 'rejected' ? 'no' : p === 'adopted' ? 'ok' : 'off', label: p === 'review' ? (r.unknown.length ? '응답 없는 링크를 다시 점검한 뒤 검토' : r.hold.length ? '빠진 주소를 채운 뒤 검토' : r.check.length ? '수강생 권한으로 실제 열리는지 확인하고 접근 방식 결정' : '수강생 화면에서 모두 열리는지 확인') : p === 'adopted' ? `수정 목록 ${r.check.length}건 채택 · 실제 접속 0건(가상)` : p === 'rejected' ? '반려 — 채택된 수정 목록 0건' : undefined });
    return K.rowsOf(list, browser, K.cols(okT, K.rowsOf(chk, hold), K.rowsOf(g, c.l6 === 'teacher' && sorted ? K.note('06번: 강사 계정으로 열려도 수강생 이용 가능으로 확정하지 않음', 'stop') : '', s.dup ? K.note(`같은 점검 ${s.dup}번 더 실행 → 결과 ${IDS.length}행 유지`) : '', s.failNext ? K.note('시험 중: 03번 응답 없음', 'stop') : '')));
  },
  manual() { return { before: [{ n: 6, what: '수업 전 링크를 하나씩 눌러 보기' }, { n: 1, what: '안 열리는 링크 메모하기' }, { n: 1, what: '수강생 계정으로 다시 확인' }], after: [{ n: 1, what: '확인 목록의 링크만 수강생 계정으로 열어 보고 채택' }], note: '교육용 가정: 링크 6개를 여는 일과 상태 기록은 프로그램이 하고, 사람은 확인 목록에 남은 링크만 수강생 권한으로 봅니다.' }; },
};
