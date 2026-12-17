// W-072 고객 시안 승인과 버전 확인 — 승인 2판 + 방금 고친 3판 → 3판이 맨 앞 · 작업표 출력구 잠김 → 3판 재승인 요청, 작업표 0장
// (가) 작업물: 시안 파일 판(v1·v2·v3 — 승인 도장 칩) · 작업표 출력구(잠김 표시 · 작업표 ws-N) · 고객 확인함(미리보기 pv-N + 재승인 요청 봉투 req-N) · 승인 수신함 · 판 대조표(판·승인·제작 파일)
// (나) ① v3 파일이 “방금 고친 파일” 통 → 판 목록 맨 앞으로 이동, v2 에 승인 도장 그대로 ② 판 대조표에서 승인 2판 ≠ 최신 3판 → 출력구 칩 “잠김”(연결선 v3→출력구) ③ 미리보기 pv-3·요청 봉투 req-3 가 고객 확인함에 나타남
// (다) conds.v3Approved: 고객이 3판을 이미 승인 → start ③ 에서 3판 전용 작업표 ws-3 1장 발행 · edge: 2판 승인 다시 누르기 → 3판 작업표 0장
// (라) 기본 start → 최신 3 · 승인 2 · 작업표 0 · 조건 → 작업표 1(3판) · 중복 again → 작업표 1 · 누락(판 번호 지움) → 판 번호 확인 필요 · 반려 → 3판 반려 · 실패 unknown→approve → 수신 미상 → lookup 이력 조회로 미발행 1장만 · 예외 edge → 0장
import * as K from '../kit.js';

const maxApproved = (s) => Math.max(...s.approved);
const issued = (s, v) => s.sheets.includes(v);
const status = (s) => !s.started ? '-' : !s.label ? '판 번호 확인 필요' : s.recv === 'unknown' ? '승인 수신 미상' : s.decision === 'no' ? `${s.latest}판 반려` : issued(s, s.latest) ? `${s.latest}판 작업표 발행` : `${s.latest}판 승인 대기`;
const askable = (s) => s.requested && s.label && s.recv !== 'unknown' && s.decision !== 'no' && !s.approved.includes(s.latest);

export const def = {
  id: 'W-072',
  ask: '2판에 승인을 받았는데 3판을 고쳤다면, 작업표는 어느 판으로 나가야 할까요?',
  hint: '“3판 수정 완료 알림 받기”를 누르면 방금 고친 3판이 판 목록에 올라갑니다.',
  cond0: { v3Approved: false },
  conds: [{ key: 'v3Approved', type: 'toggle', label: '고객이 3판을 이미 승인함' }],
  metrics: [['latest', '최신 판', '판'], ['approvedVer', '승인된 판', '판'], ['sheets', '발행 작업표', '장'], ['sheetVerText', '작업표 판', ''], ['status', '지금 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '3판 수정 완료 알림 받기' },
    { key: 'approve', role: 'human', label: (s) => `고객 ${s.latest}판 승인 → 승인본·제작 파일 대조`, tone: 'ok' },
    { key: 'reject', role: 'human', label: (s) => `고객이 ${s.latest}판 반려`, tone: 'bad' },
    { key: 'revise', role: 'fix', label: '새 판으로 고쳐 다시 승인 요청' },
    { key: 'fill', role: 'fix', label: '파일 정보로 판 번호 확인해 넣기' },
    { key: 'lookup', role: 'fix', label: '주문·판 번호로 승인 이력 조회' },
    { key: 'again', role: 'test', label: '같은 3판 수정 알림 다시 받기' },
    { key: 'missing', role: 'test', label: '최신 파일의 판 번호 지우기' },
    { key: 'unknown', role: 'test', label: '다음 승인 수신 끊기게 하기' },
    { key: 'edge', role: 'test', label: '2판 승인 단추 다시 누르기' },
  ],
  script: ['start'],
  init(c) { return { started: false, fronted: false, checked: false, requested: false, latest: 3, approved: c.v3Approved ? [2, 3] : [2], sheets: [], label: true, unkNext: false, recv: null, decision: null, dup: 0, edge: 0, log: [], clock: 14 * 60 }; },
  can(s, key) {
    return ({ start: !s.started, approve: askable(s), reject: askable(s), revise: s.decision === 'no', fill: s.started && !s.label, lookup: s.recv === 'unknown',
      again: s.started, missing: s.requested && s.label && !issued(s, s.latest) && s.recv !== 'unknown', unknown: askable(s) && !s.unkNext, edge: s.checked && s.latest > 2 && s.label })[key];
  },
  apply(s, key, c) {
    const issue = (n) => { if (issued(n, n.latest)) return; n.sheets.push(n.latest); K.log(n, '프로그램', `승인 ${n.latest}판 = 제작 파일 ${n.latest}판 → 작업표 ${n.latest}판 1장 발행`, '발행', `D-72 v${n.latest}`); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.fronted = true; K.log(n, '프로그램', '주문 D-72 시안 3판 등록 → 판 목록 맨 앞', '접수', 'D-72 v3'); });
      const b = K.step(a, (n) => { n.checked = true; K.log(n, '프로그램', `승인 이력 확인: 승인된 판 ${n.approved.join('·')}판 · 최신 3판 ${n.approved.includes(3) ? '승인됨' : '미승인'}`, '대조', 'D-72'); });
      const z = K.step(b, (n) => { if (n.approved.includes(3)) issue(n); else { n.requested = true; K.log(n, '프로그램', '3판 미리보기와 재승인 요청을 고객 확인함에 놓음 (가상 · 발송 0)', '대기', 'D-72 v3'); } });
      const ok = b.approved.includes(3);
      return [
        K.frame(a, '① 고친 3판이 맨 앞으로 왔어요', '2판에는 승인 도장이 찍혀 있습니다. 3판은 아직 고객이 보지 않은 판입니다.', [['v3', 'v2', '새 판', 'info']]),
        K.frame(b, ok ? '② 승인된 판과 최신 판이 같아요' : '② 도장은 2판에 남고, 출력구가 잠겼어요', ok ? '고객 승인 3판 = 최신 3판. 작업표를 만들 수 있습니다.' : '승인 2판 ≠ 최신 3판. 2판 승인을 3판에 옮겨 쓰지 않습니다.', ok ? [['v3', 'out', '승인 = 최신', 'ok']] : [['v3', 'out', '미승인 → 잠김', 'stop']]),
        K.frame(z, ok ? '③ 3판 전용 작업표 1장이 나왔어요' : '③ 3판 재승인 요청을 고객 확인함에 놓았어요', ok ? '작업표에 3판 파일이 들어갑니다. 2판 작업표는 만들지 않습니다.' : '최신 3판 승인 대기, 작업표 0장입니다.', ok ? [['v3', 'ws-3', '3판 → 작업표', 'ok']] : [['v3', 'req-3', '재승인 요청', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.approved.push(n.latest); n.decision = 'ok'; K.log(n, '사람', `고객 ${n.latest}판 승인`, '승인', `D-72 v${n.latest}`); });
      const b = K.step(a, (n) => { if (n.unkNext) { n.unkNext = false; n.recv = 'unknown'; K.log(n, '프로그램', `${n.latest}판 승인 수신 응답 끊김 → 작업표 발행 멈춤`, '미상', `D-72 v${n.latest}`); }
        else { K.log(n, '사람', `담당자: 승인 ${n.latest}판과 제작 파일 ${n.latest}판 대조 일치`, '확인', `D-72 v${n.latest}`); issue(n); } });
      return [K.frame(a, `고객이 ${a.latest}판을 승인했어요`, '도장이 최신 판에 찍힙니다.', [[`req-${a.latest}`, `v${a.latest}`, '승인 도장', 'ok']]),
        K.frame(b, b.recv === 'unknown' ? '승인이 왔는지 알 수 없어요' : `${b.latest}판 작업표 1장 발행`, b.recv === 'unknown' ? '확인 전에는 작업표를 만들지 않습니다. 먼저 승인 이력을 조회합니다.' : '승인한 판과 제작 파일의 판이 같을 때만 출력구가 열립니다.', b.recv === 'unknown' ? [] : [[`v${b.latest}`, `ws-${b.latest}`, '승인본 = 제작 파일', 'ok']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; n.requested = false; K.log(n, '사람', `고객 ${n.latest}판 반려`, '반려', `D-72 v${n.latest}`); }), `${s.latest}판 반려 — 작업표 0장`, '2판 도장은 그대로지만 최신 판이 아니라 쓰지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.latest++; n.decision = null; n.requested = true; K.log(n, '프로그램', `시안 ${n.latest}판 등록 → 재승인 요청 (이전 승인 무효)`, '대기', `D-72 v${n.latest}`); }), `${s.latest + 1}판으로 고쳐 다시 요청했어요`, '새 판은 처음부터 승인을 다시 받습니다.', [[`v${s.latest + 1}`, `req-${s.latest + 1}`, '재승인 요청', 'wait']])];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '3판 수정 알림 다시 옴 → 같은 판, 기존 요청에 묶음', '제외', 'D-72 v3'); }), '같은 3판 알림이 또 왔어요', `판은 ${s.latest}판까지, 작업표 ${s.sheets.length}장, 요청 ${s.requested ? 1 : 0}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.label = false; n.requested = false; K.log(n, '프로그램', '최신 파일에 판 번호 없음 → 승인 요청 멈춤 · 보완 대기', '보류', 'D-72'); }), '최신 파일의 판 번호가 비었어요', '판 번호를 모르면 승인과 맞춰 볼 수 없습니다. “최신일 것”으로 짐작하지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.label = true; n.requested = !n.approved.includes(n.latest) && n.decision !== 'no'; K.log(n, '사람', `파일 정보 확인 → 판 번호 ${n.latest} 입력`, '보완', `D-72 v${n.latest}`); }), '판 번호를 넣고 다시 대조했어요', `${s.latest}판 기준으로 승인 상태를 다시 봅니다.`)];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 승인 수신이 끊깁니다', '고객이 승인해도 그 결과가 잘 들어왔는지 모르게 됩니다.')];
    if (key === 'lookup') { const a = K.step(s, (n) => { n.recv = null; K.log(n, '프로그램', `주문 D-72 · ${n.latest}판 승인 이력 조회 → 승인 있음 · 작업표 미발행`, '조회', `D-72 v${n.latest}`); issue(n); });
      return [K.frame(a, '이력을 조회하고 빠진 작업표만 만들었어요', `승인 ${a.latest}판 확인 → 작업표 ${a.sheets.length}장. 이미 만든 것은 다시 만들지 않습니다.`, [[`v${a.latest}`, `ws-${a.latest}`, '미발행분만', 'ok']])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.edge++; K.log(n, '사람', '2판 승인 단추 다시 누름', '확인', 'D-72 v2'); K.log(n, '프로그램', `2판 승인은 이미 있음 · 최신은 ${n.latest}판 → ${n.latest}판 작업표 만들지 않음`, '제외', 'D-72'); });
      return [K.frame(a, '2판 승인을 다시 눌러도 3판 작업표는 0장', `도장은 2판에만 찍힙니다. ${a.latest}판 작업표는 ${a.latest}판 승인이 있어야 나옵니다.`, [['v2', 'out', '다른 판 승인', 'bad']])]; }
    return [];
  },
  facts(s) {
    const last = s.sheets[s.sheets.length - 1];
    return { latest: s.started ? s.latest : 2, approvedVer: maxApproved(s), sheets: s.sheets.length, sheetVer: last == null ? '-' : last, sheetVerText: last == null ? '없음' : `${last}판`, match: last != null && last === s.latest && s.approved.includes(last), requests: s.requested ? 1 : 0, status: status(s) };
  },
  observe(s) {
    if (!s.started) return '승인된 2판만 있고, 3판은 아직 목록에 오르지 않았습니다.';
    return `최신 ${s.latest}판 · 승인 ${s.approved.join('·')}판 · 작업표 ${s.sheets.length}장. 지금 상태: ${status(s)}.`;
  },
  render(s) {
    const vers = Array.from({ length: s.started ? s.latest : 2 }, (_, i) => i + 1).reverse();
    const f = (v) => { const ok = s.approved.includes(v), top = v === s.latest && s.started; return K.file({ fid: 'v' + v, name: `시안 ${v}판`, meta: top && !s.label ? '판 번호 비어 있음' : `주문 D-72${v === 1 ? ' · 초안' : ''}`, tag: ok ? '승인 도장' : top ? (s.decision === 'no' ? '반려' : '미승인') : '옛 판', tone: ok ? 'ok' : top ? (s.decision === 'no' ? 'bad' : 'stop') : 'dim' }); };
    const fresh = K.tray('방금 고친 파일', s.started ? '' : K.file({ fid: 'v3', name: '시안 3판', meta: '수정 완료', tag: s.approved.includes(3) ? '승인 도장' : '미승인', tone: s.approved.includes(3) ? 'ok' : 'stop' }), { count: s.started ? 0 : 1, unit: '개', empty: '모두 목록에 올림' });
    const list = K.tray('시안 판 목록 (최신이 앞)', vers.map(f).join(''), { count: vers.length, unit: '판', row: true });
    const tbl = s.checked ? K.table({ cap: '판 대조', cols: ['판', '고객 승인', '작업표'], rows: vers.map((v) => ({ tone: v === s.latest ? (s.approved.includes(v) ? 'ok' : 'stop') : 'dim', cells: [v + '판', K.h(K.chip(s.approved.includes(v) ? '있음' : '없음', s.approved.includes(v) ? 'ok' : 'dim')), issued(s, v) ? '발행' : v === s.latest ? '잠김' : '안 씀'] })) }) : '';
    const lockOn = s.checked && !issued(s, s.latest);
    const out = K.tray('작업표 출력구', s.sheets.map((v) => K.sheet({ fid: 'ws-' + v, title: `작업표 · ${v}판`, tag: '승인본 일치', tone: 'ok', rows: [['주문', 'D-72'], ['제작 파일', `시안 ${v}판`], ['승인', `${v}판 고객 승인`]] })).join('') + (lockOn ? K.note(!s.label ? '잠김: 최신 파일 판 번호 확인 필요' : s.recv === 'unknown' ? '잠김: 승인 수신 결과 미상' : `잠김: 승인 ${maxApproved(s)}판 ≠ 최신 ${s.latest}판`, 'stop') : ''), { id: 'out', count: s.sheets.length, unit: '장', tone: lockOn ? 'stop' : s.sheets.length ? 'ok' : '', empty: '아직 대조 전' });
    const pending = s.requested && !s.approved.includes(s.latest);
    const box = K.tray('고객 확인함 (가상)', pending ? K.doc({ fid: 'pv-' + s.latest, small: true, title: `${s.latest}판 미리보기`, tag: '확인 요청', tone: 'wait', lines: [['주문', 'D-72'], ['바뀐 곳', '문구 위치']] }) + K.env({ fid: 'req-' + s.latest, to: `${s.latest}판 재승인`, sub: '승인 대기', tone: 'wait' }) : '', { count: pending ? 1 : 0, unit: '건', tone: pending ? 'wait' : '', empty: s.decision === 'no' ? '반려됨' : '요청 없음' });
    const got = s.approved.filter((v) => v > 2);
    const inbox = K.tray('승인 수신함', got.map((v) => K.env({ fid: 'req-' + v, to: `${v}판 승인`, sub: s.recv === 'unknown' && v === s.latest ? '수신 미상' : '받음', tone: s.recv === 'unknown' && v === s.latest ? 'stop' : 'ok' })).join(''), { count: got.length, unit: '건', row: true, empty: '3판 이후 승인 없음' });
    const g = K.gate({ who: '담당자', state: !s.checked ? 'off' : issued(s, s.latest) ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: issued(s, s.latest) ? `승인 ${s.latest}판 = 제작 파일 ${s.latest}판` : `${s.latest}판 승인이 와야 제작 파일과 대조` });
    const note = s.edge ? K.note(`2판 승인 단추 ${s.edge}번 다시 누름 → 3판 작업표 0장`, 'bad') : '';
    const test = s.unkNext ? K.note('시험 중: 다음 승인 수신 끊김', 'stop') : '';
    return K.cols(K.rowsOf(fresh, list, note), K.rowsOf(tbl, out), K.rowsOf(box, inbox, g, test));
  },
  manual() { return { before: [{ n: 1, what: '폴더에서 어느 파일이 최신인지 찾기' }, { n: 1, what: '메일에서 고객이 어느 판을 승인했는지 찾기' }, { n: 1, what: '판 번호를 맞춰 보기' }, { n: 1, what: '작업표에 파일 이름 옮겨 적기' }], after: [{ n: 1, what: '승인본과 제작 파일이 같은지 확인' }], note: '교육용 가정: 판 정렬·승인 이력 대조·출력구 잠금은 프로그램이, 고객은 승인만, 담당자는 승인본과 제작 파일 대조 한 번만 합니다.' }; },
};
