// W-035 공간 대관과 준비 시간 조정 — 강당 A 앞 행사 14:00 종료 + 방 정리 20분 · 다음 팀 14:10 입실 요청 → 10분 겹침 · 14:20 입실 제안 · 확정 0
import * as K from '../kit.js';

const PREV = { from: 780, to: 840 }, REQ = 850, ROOM = '강당 A', T0 = 750, T1 = 930;
// 순수 계산(프로그램): 앞 행사 종료 + 방 정리 = 다음 입실 가능 시각. 요청이 그보다 이르면 겹침(충돌)이고 가능 시각을 제안한다.
// 새 팀의 준비 시간이 있으면 행사 시작은 입실 + 준비 뒤로 밀린다.
function calc(s, c) {
  if (s.noReq || !s.lookupOk) return null;
  const free = PREV.to + c.clean, conflict = REQ < free, entry = conflict ? free : REQ;
  return { free, conflict, overlap: conflict ? free - REQ : 0, entry, startAt: entry + c.prep };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : !s.lookupOk ? 'lost' : s.noReq ? 'need' : s.adopt);

export const def = {
  id: 'W-035',
  ask: '앞 행사가 2시에 끝나면, 다음 팀은 2시 10분에 들어와도 될까요?',
  hint: '“대관 신청 받기”를 누르면 시간표에 앞 행사 막대와 입실 핀이 놓입니다.',
  cond0: { clean: 20, prep: 0 },
  conds: [
    { key: 'clean', type: 'range', label: '앞 행사 뒤 방 정리', min: 0, max: 30, step: 5, unit: '분' },
    { key: 'prep', type: 'select', label: '다음 팀 행사 준비', options: [[0, '준비 시간 없음'], [15, '입실 뒤 준비 15분']] },
  ],
  metrics: [['conflict', '충돌', '건'], ['overlapMin', '겹친 시간', '분'], ['entry', '입실 제안', ''], ['startAt', '행사 시작 가능', ''], ['confirmed', '확정', '건'], ['status', '대관', '']],
  actions: [
    { key: 'start', role: 'event', label: `대관 신청 받기 (${ROOM} · ${K.hm(REQ)} 입실)` },
    { key: 'approve', role: 'human', label: (s, c) => { const r = calc(s, c); return r && r.conflict ? `두 팀에 ${K.hm(r.entry)} 입실 확인하고 확정` : '두 팀에 정리·준비 시간 확인하고 확정'; }, tone: 'ok' },
    { key: 'reject', role: 'human', label: '다음 팀이 대안 시각을 거절', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '시각을 다시 계산해 제안하기' },
    { key: 'fill', role: 'fix', label: `입실 시각 ${K.hm(REQ)} 보완하기` },
    { key: 'retry', role: 'fix', label: '일정 다시 조회해 충돌 재계산' },
    { key: 'again', role: 'test', label: '같은 대관 신청을 한 번 더 받기' },
    { key: 'missing', role: 'test', label: '신청서의 입실 시각 비우기' },
    { key: 'fail', role: 'test', label: '일정 조회가 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noReq: false, lookupOk: true, failNext: false, confirmed: 0, lookups: 0, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'lost',
      again: s.started, missing: p === 'review' && !s.noReq, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { const r = calc(n, c); if (!r) { K.log(n, '프로그램', n.noReq ? '입실 시각 빈칸 → 계산 보류' : '일정 조회 끊김 → 계산 보류', '보류', 'RB-1'); return; }
      K.log(n, '프로그램', `앞 행사 ${K.hm(PREV.to)} + 정리 ${c.clean}분 = ${K.hm(r.free)}부터 입실 가능 → 요청 ${K.hm(REQ)} ${r.conflict ? `${r.overlap}분 겹침 · ${K.hm(r.entry)} 제안` : '가능'}${c.prep ? ` · 행사 시작 ${K.hm(r.startAt)}부터` : ''}`, r.conflict ? '충돌' : '가능', 'RB-1'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `대관 신청 RB-1 접수: ${ROOM} ${K.hm(REQ)} 입실`, '접수', 'RB-1'); });
      const b = K.step(a, (n) => { n.stage = 2; n.lookupOk = !n.failNext; n.failNext = false; if (!n.lookupOk) K.log(n, '프로그램', `${ROOM} 일정 조회 끊김 → 방·요청 시각만 보관`, '실패', 'RB-1'); else K.log(n, '프로그램', `${ROOM} 앞 행사 ${K.hm(PREV.from)}~${K.hm(PREV.to)} · 정리 ${c.clean}분 붙임`, '조회', 'RB-1'); });
      const z = K.step(b, (n) => { n.stage = 3; judge(n); });
      const r = calc(z, c);
      return [
        K.frame(a, `① 시간표에 앞 행사 막대와 ${K.hm(REQ)} 입실 핀이 놓였어요`, '두 행사의 이용 시간만 보면 겹치지 않습니다.', [['prev', 'pin', '10분 뒤 입실', 'info']]),
        !b.lookupOk ? K.frame(b, '② 일정 조회가 끊겼어요', `${ROOM}과 요청 시각 ${K.hm(REQ)}만 남겨 둡니다. 비어 있다고 보지 않습니다.`) : K.frame(b, r.conflict ? `② 정리 띠가 ${c.clean}분 늘어나 핀과 ${r.overlap}분 겹쳤어요` : `② 정리 띠 ${c.clean}분 — 핀과 겹치지 않아요`, `방을 치우는 시간도 이용 시간입니다. 입실은 ${K.hm(r.free)}부터 됩니다.`, r.conflict ? [['clean', 'overlap', `${r.overlap}분 겹침`, 'bad']] : []),
        !r ? K.frame(z, '③ 충돌 계산 보류 — 확정하지 않아요', '일정을 다시 조회해야 계산합니다.') : K.frame(z, r.conflict ? `③ 대안 핀이 ${K.hm(r.entry)}로 옮겨졌어요` : `③ ${K.hm(REQ)} 입실이 가능해요`, `${r.conflict ? '처음 요청은 점선으로 남깁니다. ' : ''}${c.prep ? `준비 ${c.prep}분을 더하면 행사 시작은 빨라도 ${K.hm(r.startAt)}입니다. ` : ''}두 팀 확인 전에는 확정하지 않습니다.`, r.conflict ? [['pin-old', 'pin', '대안', 'wait']] : []),
      ];
    }
    if (key === 'approve') { const r = calc(s, c); return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; n.confirmed = 1; K.log(n, '사람', `앞 팀 정리 ${c.clean}분 · 다음 팀 ${K.hm(r.entry)} 입실 두 팀 확인 → 대관 확정(가상)`, '확정', 'RB-1'); }), `두 팀 확인 뒤 ${K.hm(r.entry)} 입실로 확정했어요`, `정리 시간과 겹치는 ${K.hm(REQ)}로는 확정하지 않았습니다. 실제 예약 등록은 0건입니다.`)]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '다음 팀이 대안 시각 거절 → 확정 안 함', '반려', 'RB-1'); }), '대안 시각 거절 — 확정 0건', '요청과 계산 결과는 남겨 두고 다른 시각을 다시 찾습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; judge(n); }), '다시 계산해 제안했어요', '앞선 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 신청 RB-1 재접수 → 요청 1건 유지', '제외', 'RB-1'); }), '같은 대관 신청이 또 들어왔어요', '신청 번호가 같아 시간표의 핀은 하나 그대로입니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noReq = true; n.adopt = 'review'; judge(n); }), '신청서에 입실 시각이 없어요', '아무 때나 된다고 보지 않습니다. 충돌 계산을 멈추고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noReq = false; K.log(n, '사람', `입실 시각 ${K.hm(REQ)} 확인해 입력`, '보완', 'RB-1'); judge(n); }), '입실 시각을 받아 다시 계산했어요', '보완한 신청만 다시 봤습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 일정 조회가 끊깁니다', '신청을 받으면 강당 일정을 읽다가 끊깁니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.lookupOk = true; n.lookups++; K.log(n, '프로그램', `보관한 방(${ROOM})·요청(${K.hm(REQ)})으로 일정 재조회`, '조회', 'RB-1'); judge(n); }), '보관한 요청으로 다시 조회해 충돌을 계산했어요', '신청서를 새로 받지 않고 남겨 둔 값으로 이어 갑니다.')];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), done = s.stage >= 3, p = phase(s, c);
    return { requests: s.started ? 1 : 0, conflict: done && r ? (r.conflict ? 1 : 0) : 0, overlapMin: done && r ? r.overlap : 0, entry: !done ? '-' : r ? K.hm(r.entry) : '보류', startAt: !done ? '-' : r ? K.hm(r.startAt) : '보류', proposals: done && r && r.conflict ? 1 : 0,
      confirmed: s.confirmed, lookups: s.lookups, phase: p, status: { ready: '-', prep: '조회 중', lost: '조회 끊김', need: '보완 대기', review: '두 팀 확인 대기', adopted: '확정(가상)', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return `${ROOM} 앞 행사는 ${K.hm(PREV.to)}에 끝납니다. 정리 ${c.clean}분.`;
    return `충돌 ${f.conflict}건, 겹친 시간 ${f.overlapMin}분, 입실 제안 ${f.entry}, 행사 시작 ${f.startAt}, 확정 ${f.confirmed}건. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 2 && s.lookupOk, done = s.stage >= 3 && r;
    const pinAt = done && r.conflict ? r.entry : REQ;
    const rows = [
      { label: '앞 행사', bars: [{ ln: 'prev', from: PREV.from, to: PREV.to, text: '앞 행사' }] },
      { label: `정리 ${c.clean}분`, bars: on && c.clean ? [{ fid: 'clean', from: PREV.to, to: PREV.to + c.clean, text: '정리', tone: 'wait' }] : [] },
      { label: '다음 팀', bars: !s.started || s.noReq ? [] : [
        ...(done && r.conflict ? [{ ln: 'pin-old', from: REQ, to: REQ + 6, text: '', dashed: true }] : []),
        ...(on && r && r.conflict && !done ? [{ ln: 'overlap', from: REQ, to: r.free, text: `${r.overlap}분`, tone: 'bad', dashed: true }] : []),
        { fid: 'pin', from: pinAt, to: pinAt + 6, text: '', tone: p === 'adopted' ? 'ok' : done && r.conflict ? 'wait' : '' }] },
      { label: c.prep ? `준비 ${c.prep}분` : '준비', bars: done && c.prep ? [{ fid: 'prep', from: r.entry, to: r.startAt, text: '준비', tone: 'wait' }] : [] },
    ];
    const tl = K.timeline({ cap: `${ROOM} 오후 시간표`, start: T0, end: T1, tick: 30, rows });
    const req = !s.started ? K.tray('대관 신청함', '', { empty: '아직 신청 없음' }) : K.tray('대관 신청함', K.doc({ fid: 'req', title: '신청 RB-1 · 다음 팀', tag: s.noReq ? '시각 빈칸' : p === 'adopted' ? '확정(가상)' : done && r.conflict ? '대안 제안' : '접수', tone: s.noReq ? 'stop' : p === 'adopted' ? 'ok' : done && r.conflict ? 'wait' : '',
      lines: [['방', ROOM], ['요청 입실', s.noReq ? '' : K.hm(REQ), s.noReq ? 'miss' : done && r.conflict ? 'old' : ''], ['입실 가능', done ? K.hm(r.free) : '계산 전'], ['제안 입실', done ? K.hm(r.entry) : '-', done && r.conflict ? 'hit' : ''], ['행사 시작', done ? `${K.hm(r.startAt)}부터` : '-']] }) + (s.dup ? K.note(`같은 신청 ${s.dup}번 더 → 1건 유지`) : ''), { count: 1 });
    const g = K.gate({ who: '대관 담당자', state: { ready: 'off', prep: 'off', lost: 'off', need: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { lost: '일정 재조회 뒤 계산', need: '입실 시각을 채운 뒤 확인', review: '준비 시간과 대안 시각을 두 팀에 확인', adopted: '대관 확정 · 실제 예약 0건', rejected: '대안 거절 — 확정 0건' }[p] });
    return K.rowsOf(tl, K.cols(req, K.rowsOf(done ? K.cols(K.big('겹침', `${r.overlap}분`, r.conflict ? 'bad' : 'ok'), K.big('입실 제안', K.hm(r.entry), 'wait')) : '', g,
      s.stage >= 2 && !s.lookupOk ? K.note(`조회 끊김 — 보관: ${ROOM} · ${K.hm(REQ)}`, 'stop') : s.failNext ? K.note('시험 중: 일정 조회가 끊깁니다', 'stop') : K.note('규칙: 정리·준비 시간도 방을 쓰는 시간'))));
  },
  manual() { return { before: [{ n: 1, what: '대관 장부에서 앞 행사 종료 시각 찾기' }, { n: 1, what: '정리 시간 더해 입실 가능 시각 계산' }, { n: 1, what: '요청과 겹치는지 따져 보기' }, { n: 2, what: '두 팀에 시간 맞춰 보기' }], after: [{ n: 1, what: '두 팀에 대안 시각 확인하고 확정' }],
    note: '교육용 가정: 정리 시간을 붙인 충돌 계산과 대안 시각은 프로그램이 냅니다. 사람은 두 팀 확인을 한 번에 마칩니다.' }; },
};
