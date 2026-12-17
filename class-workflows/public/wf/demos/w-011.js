// W-011 출강 일정 충돌 확인 — 앞 강의 12:00 종료 · 새 요청 12:30~13:30 · 최소 이동 60분 → 30분 부족, 13:00 대안
import * as K from '../kit.js';

const PREV = { from: 600, to: 720 }, REQ = { from: 750, to: 810 }, NEXT = { from: 870, to: 930 };
// 순수 계산: 앞뒤 일정과 이동 여유로 요청 시각의 가능 여부와 대안 시작 시각을 구한다.
function calc(s, c) {
  const need = c.need, dur = REQ.to - REQ.from, gap = REQ.from - PREV.to;
  if (s.noStart) return { gap: null, short: null, ok: false, alts: [], why: '요청 시작 시각 빈칸' };
  const next = s.next, fitsAfter = (from) => !next || from + dur + need <= next.from;
  const short = Math.max(0, need - gap), ok = short === 0 && fitsAfter(REQ.from);
  if (s.nextUnknown) return { gap, short, ok: false, alts: [], tentative: true, why: '다음 일정 조회 실패 — 뒤쪽 간격을 모름' };
  const earliest = PREV.to + need, alts = ok ? [] : (fitsAfter(earliest) ? [earliest] : []);
  return { gap, short, ok, alts, backShort: next ? Math.max(0, need - (next.from - (ok ? REQ.to : earliest + dur))) : 0, why: ok ? '이동 여유 충족' : short ? `이동 여유 ${short}분 부족` : '뒤 일정과 간격 부족' };
}
const phase = (s) => !s.started ? 'ready' : s.noStart ? 'need' : s.decision || 'review';

export const def = {
  id: 'W-011',
  ask: '강의 시간은 안 겹치는데, 이동할 30분으로 충분할까요?',
  hint: '“출강 요청 받기”를 누르면 일정표에 새 요청이 놓입니다.',
  cond0: { need: 60 },
  conds: [{ key: 'need', type: 'range', label: '최소 이동 여유', min: 0, max: 120, step: 10, unit: '분' }],
  metrics: [['gap', '강의 사이 간격', '분'], ['short', '부족한 시간', '분'], ['status', '요청 시각 판정', ''], ['alts', '대안 후보', '개'], ['registered', '실제 일정 등록', '건']],
  actions: [
    { key: 'start', role: 'event', label: '출강 요청 받기 (12:30~13:30)' },
    { key: 'approve', role: 'human', label: (s, c) => calc(s, c).ok ? '교통편 확인하고 12:30 수락 결정' : '교통편 확인하고 대안 시각 제안 결정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '출강 어렵다고 결정', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '결정 취소하고 다시 검토' },
    { key: 'fill', role: 'fix', label: '빠진 시작 시각 보완하기' },
    { key: 'retry', role: 'fix', label: '다음 일정만 다시 불러오기' },
    { key: 'again', role: 'test', label: '같은 요청 한 번 더 받기' },
    { key: 'missing', role: 'test', label: '시작 시각이 빠진 요청으로 바꾸기' },
    { key: 'fail', role: 'test', label: '다음 일정 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '14:30 다음 강의 추가하기' },
  ],
  script: ['start'],
  init() { return { started: false, band: false, judged: false, next: null, nextUnknown: false, noStart: false, decision: null, requests: 0, dupSeen: 0, registered: 0, log: [], clock: 540 }; },
  can(s, key, c) {
    const p = phase(s), r = calc(s, c);
    return ({ start: p === 'ready', approve: p === 'review' && (r.ok || r.alts.length > 0), reject: p === 'review', revise: s.decision != null, fill: p === 'need', retry: s.nextUnknown,
      again: s.started, missing: p === 'review' && !s.noStart, fail: p === 'review' && !s.nextUnknown, edge: s.started && !s.next && !s.nextUnknown })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.requests = 1; K.log(n, '프로그램', '출강 요청 1건 접수 (12:30~13:30)', '접수', 'R1'); });
      const b = K.step(a, (n) => { n.band = true; K.log(n, '프로그램', `앞 강의 종료 12:00 + 이동 ${c.need}분 대조`, '대조', 'R1'); });
      const r = calc(b, c);
      const z = K.step(b, (n) => { n.judged = true; K.log(n, '프로그램', r.ok ? '12:30 가능 후보로 표시' : `12:30 보류 · 대안 ${r.alts.length}개 제시`, r.ok ? '후보' : '보류', 'R1'); });
      return [
        K.frame(a, '① 일정표에 새 요청이 놓였어요', '오전 강의가 12:00에 끝나고, 새 요청은 12:30에 시작합니다. 사이는 30분.'),
        K.frame(b, `② 강의 끝에 이동 ${c.need}분 띠를 붙였어요`, r.short ? `이동 띠가 새 요청의 앞 ${r.short}분과 겹칩니다.` : '이동 띠가 새 요청과 겹치지 않습니다.', r.short ? [['move', 'req', `${r.short}분 겹침`, 'stop']] : []),
        K.frame(z, r.ok ? '③ 12:30은 가능 후보' : '③ 요청은 보류, 후보는 13:00으로', r.ok ? '간격이 이동 여유 이상이라 후보로 남깁니다. 실제 일정은 아직 등록하지 않습니다.' : `가장 빠른 시작은 ${K.hm(PREV.to + c.need)}. 수락 여부는 담당자가 정합니다.`, r.alts.length ? [['req', 'alt', '이만큼 밀기', 'wait']] : []),
      ];
    }
    if (key === 'approve') { const r = calc(s, c); return [K.frame(K.step(s, (n) => { n.decision = r.ok ? 'accepted' : 'proposed'; K.log(n, '사람', r.ok ? '교통편 확인 → 12:30 수락 결정' : `교통편 확인 → ${K.hm(r.alts[0])} 시작을 제안하기로 결정`, '결정', 'R1'); }), r.ok ? '담당자가 수락을 결정했어요' : '담당자가 대안 시각 제안을 결정했어요', '이 체험은 여기까지입니다. 실제 일정 등록과 회신은 0건입니다.')]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'declined'; K.log(n, '사람', '출강 어렵다고 결정', '반려', 'R1'); }), '담당자가 어렵다고 결정했어요', '계산한 후보는 기록에 남고, 일정표에는 아무것도 확정되지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '결정 취소 — 최신 일정으로 다시 검토', '대기', 'R1'); }), '다시 검토 상태로', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dupSeen++; K.log(n, '프로그램', '같은 요청 R1 다시 도착 → 기존 건에 묶음', '제외', 'R1'); }), '같은 요청이 또 왔어요 — 한 건으로 유지', '요청·후보·보류 건수는 늘지 않습니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noStart = true; n.decision = null; K.log(n, '프로그램', '요청 시작 시각 빈칸 → 보완 대기', '보류', 'R1'); }), '시작 시각이 비어 있어요 — 보완 대기', '빈 시각을 “가능”으로 넘기지 않습니다. 계산을 멈추고 무엇이 비었는지 알립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noStart = false; K.log(n, '사람', '요청 시작 시각 12:30 보완', '보완', 'R1'); }), '시작 시각을 받아 다시 계산했어요', '보완된 요청만 다시 대조합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.nextUnknown = true; n.decision = null; K.log(n, '프로그램', '다음 일정 조회 실패 → 후보 잠정 보류', '미상', 'R1'); }), '다음 일정을 불러오지 못했어요', '뒤쪽 간격을 모르는 채로 후보를 내지 않습니다. 앞쪽 계산은 그대로 둡니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.nextUnknown = false; K.log(n, '프로그램', '누락 구간(다음 일정)만 다시 조회 → 앞뒤 간격 재계산', '복구', 'R1'); }); return [K.frame(a, '빠진 구간만 다시 불러왔어요', `앞쪽 대조는 그대로 두고 뒤쪽만 채워 후보 ${calc(a, c).alts.length + (calc(a, c).ok ? 1 : 0)}개.`)]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.next = { ...NEXT }; n.decision = null; K.log(n, '프로그램', '14:30 다음 강의 확인 → 뒤쪽 이동 여유 대조', '대조', 'R1'); }); const r = calc(a, c); return [K.frame(a, r.ok || r.alts.length ? '14:30 강의를 넣어도 후보가 남아요' : '14:30 강의까지 넣으면 후보 0개', r.ok || r.alts.length ? '앞뒤 이동 여유를 모두 채웁니다.' : '13:00에 시작해도 끝나고 이동할 60분이 모자랍니다. 두 일정 사이에 넣을 자리가 없습니다.', r.ok || r.alts.length ? [] : [['alt', 'next', '뒤쪽 이동 부족', 'bad']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c);
    return { gap: s.started && r.gap != null ? r.gap : '-', short: s.band && r.short != null ? r.short : '-', status: !s.judged ? '-' : s.noStart ? '보완 대기' : r.tentative ? '잠정 보류' : r.ok ? '가능 후보' : '보류', alts: s.judged ? r.alts.length : 0, altStart: s.judged && r.alts.length ? K.hm(r.alts[0]) : '-',
      ok: s.judged && r.ok, requests: s.requests, registered: s.registered, decision: s.decision || '없음', phase: phase(s) };
  },
  observe(s, c) {
    if (!s.started) return '출강 요청이 오기 전입니다.'; const r = calc(s, c);
    if (s.noStart) return '요청의 시작 시각이 비어 보완을 기다립니다. 가능 여부를 정하지 않았습니다.';
    if (r.tentative) return '다음 일정을 불러오지 못해 후보를 잠정 보류했습니다.';
    return `강의 사이 ${r.gap}분, 이동 여유 ${c.need}분. ${r.ok ? '요청 시각은 가능 후보입니다.' : `요청 시각은 보류, 대안 ${r.alts.length}개${r.alts.length ? ` (${K.hm(r.alts[0])} 시작)` : ''}.`} 실제 일정 등록 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), dur = REQ.to - REQ.from, rows = [{ label: '확정 일정', bars: [{ fid: 'prev', from: PREV.from, to: PREV.to, text: '오전 강의', tone: 'ok' }, ...(s.next ? [{ fid: 'next', from: s.next.from, to: s.next.to, text: '다음 강의 14:30', tone: 'ok' }] : [])] }];
    if (s.band) rows.push({ label: '이동 여유', bars: [{ fid: 'move', from: PREV.to, to: PREV.to + c.need, text: `이동 ${c.need}분`, tone: r.short ? 'stop' : 'dim', dashed: true }, ...(s.next ? [{ fid: 'move2', from: s.next.from - c.need, to: s.next.from, text: `이동 ${c.need}분`, tone: 'dim', dashed: true }] : [])] });
    if (s.started && !s.noStart) rows.push({ label: '새 요청', bars: [{ fid: 'req', from: REQ.from, to: REQ.to, text: s.judged ? (r.ok ? '12:30 가능' : '12:30 보류') : '요청 12:30', tone: !s.judged ? 'wait' : r.ok ? 'ok' : 'stop' }] });
    if (s.judged && !s.noStart && (r.alts.length || (!r.ok && !r.tentative))) rows.push({ label: '대안 후보', bars: r.alts.map((m) => ({ fid: 'alt', from: m, to: m + dur, text: `${K.hm(m)} 시작 후보`, tone: 'wait', dashed: true })).concat(r.alts.length ? [] : [{ fid: 'alt', from: PREV.to + c.need, to: PREV.to + c.need + dur, text: '자리 없음', tone: 'bad', dashed: true }]) });
    const reqDoc = K.doc({ fid: 'reqdoc', title: '출강 요청서', tag: 'R1', tone: s.noStart ? 'stop' : '', lines: [['시작', s.noStart ? '' : '12:30', s.noStart ? 'miss' : ''], ['길이', '1시간'], ['장소', '가상 교육장 B']] });
    const verdict = !s.judged ? K.note('아직 판정 전입니다.') : s.noStart ? K.note('보완 대기: 요청 시작 시각이 비어 있습니다.', 'stop') : r.tentative ? K.note('잠정 보류: 다음 일정을 불러오지 못했습니다.', 'stop') : r.ok ? K.note(`가능 후보: 간격 ${r.gap}분 ≥ 이동 ${c.need}분`, 'ok') : K.note(`보류: 간격 ${r.gap}분 < 이동 ${c.need}분 (${r.short ? r.short + '분 부족' : '뒤 일정과 부족'})`, 'stop');
    const g = K.gate({ who: '담당자', state: !s.judged || s.noStart || r.tentative ? 'off' : s.decision === 'declined' ? 'no' : s.decision ? 'ok' : 'wait', label: s.decision === 'accepted' ? '12:30 수락 결정 · 실제 등록 0건' : s.decision === 'proposed' ? '대안 시각 제안 결정 · 실제 회신 0건' : s.decision === 'declined' ? '출강 어렵다고 결정' : '실제 교통편을 보고 수락 여부 결정' });
    return K.rowsOf(K.timeline({ start: 600, end: 960, tick: 60, cap: '출강 일정표 10시~16시', rows }), K.cols(s.started ? reqDoc : K.tray('도착할 요청', '', { empty: '아직 요청 없음' }), K.rowsOf(verdict, g, s.dupSeen ? K.note(`같은 요청 ${s.dupSeen}번 더 도착 → 한 건으로 유지`, 'info') : '')));
  },
  manual(c) { return { before: [{ n: 1, what: '달력을 열어 앞뒤 강의 시간 찾기' }, { n: 1, what: '지도로 이동 시간 따져 보기' }, { n: 1, what: '가능한 시작 시각을 손으로 계산' }, { n: 1, what: '수락 여부 결정' }], after: [{ n: 1, what: '교통편을 보고 수락 여부 결정' }], note: '교육용 가정: 앞뒤 일정 대조와 대안 계산은 프로그램이, 실제 교통편 판단과 수락 결정은 사람이 합니다.' }; },
};
