// W-032 봉사 활동 시간 확인 — 봉사자 B 한 달 기록 3건(09~12시 · 13~15시 · 10시 시작 종료 누락) → 확인된 2건 5시간 · 미합산 1건(종료 확인 요청)
import * as K from '../kit.js';

const DAYS = ['3일', '10일', '17일'];
const hrs = (m) => Math.round(m / 6) / 10;           // 분 → 시간(소수 한 자리)
const hText = (m) => `${hrs(m)}시간`;
// 원기록(가상): 날짜·시작·종료(분). 조건으로 셋째 날 종료 시각, 첫날 추가 기록, 휴게 시간이 바뀐다.
function recs(s, c) {
  const r = [{ id: 'd1', day: '3일', from: 540, to: 720 }, { id: 'd2', day: '10일', from: s.noStart2 ? null : 780, to: 900 }, { id: 'd3', day: '17일', from: 600, to: c.end3 === 'none' ? null : c.end3 * 60 }];
  if (c.extra) r.splice(1, 0, { id: 'd1b', day: '3일', from: 600, to: 660, extra: true });
  return r;
}
// 순수 계산(프로그램): 시작·종료 짝 확인 → 같은 날 앞 기록과 겹치면 검토 대기(합산 안 함) → 나머지는 (종료 − 시작 − 휴게)를 더한다.
function calc(s, c) {
  const out = recs(s, c).map((r) => ({ ...r })), ok = [];
  for (const r of out) {
    if (s.unsynced && r.day === '10일') { r.v = 'sync'; continue; }
    if (r.from == null || r.to == null) { r.v = 'miss'; r.why = r.from == null ? '시작 빈칸' : '종료 없음'; continue; }
    const hit = ok.find((o) => o.day === r.day && r.from < o.to && o.from < r.to);
    if (hit) { r.v = 'overlap'; r.over = Math.min(r.to, hit.to) - Math.max(r.from, hit.from); r.with = hit.id; continue; }
    r.v = 'ok'; r.min = r.to - r.from - c.rest; ok.push(r);
  }
  const by = (v) => out.filter((r) => r.v === v);
  return { out, ok, miss: by('miss'), overlap: by('overlap'), sync: by('sync'), total: ok.reduce((t, r) => t + r.min, 0) };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : s.unsynced ? 'sync' : s.adopt);

export const def = {
  id: 'W-032',
  ask: '종료 기록이 빠진 날은 몇 시간으로 쳐야 할까요?',
  hint: '“이달 활동 마감”을 누르면 시작·종료 도장이 날짜별로 짝지어 놓입니다.',
  cond0: { end3: 'none', extra: false, rest: 0 },
  conds: [
    { key: 'end3', type: 'select', label: '17일 종료 기록', options: [['none', '종료 누락'], [11, '11시 종료'], [12, '12시 종료']] },
    { key: 'extra', type: 'toggle', label: '3일에 10~11시 기록 한 건 더' },
    { key: 'rest', type: 'select', label: '기록마다 휴게', options: [[0, '0분'], [30, '30분']] },
  ],
  metrics: [['records', '원기록', '건'], ['okCount', '확인된 기록', '건'], ['total', '합계', '시간'], ['unsummed', '미합산', '건'], ['overlapMin', '겹침 검토', '분'], ['status', '월간 활동표', '']],
  actions: [
    { key: 'start', role: 'event', label: '이달 활동 마감 — 기록 모으기' },
    { key: 'approve', role: 'human', label: '누락·겹침 기록 확인하고 활동표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '실제 활동과 달라 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원기록부터 다시 대조해 올리기' },
    { key: 'fill', role: 'fix', label: '10일 시작 시각(13시) 보완하기' },
    { key: 'retry', role: 'fix', label: '10일 기록만 다시 조회해 교체' },
    { key: 'again', role: 'test', label: '같은 기록 묶음을 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '10일 시작 기록 비우기' },
    { key: 'fail', role: 'test', label: '10일 기록이 동기화되지 않게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noStart2: false, unsynced: false, failNext: false, queries: 0, dup: 0, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noStart2 && !s.unsynced, retry: p === 'sync',
      again: s.stage >= 3, missing: p === 'review' && !s.noStart2, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const tally = (n) => { const r = calc(n, c); K.log(n, '프로그램', `합산 ${r.ok.length}건 ${hText(r.total)}${r.miss.length ? ` · 미합산 ${r.miss.length}건` : ''}${r.overlap.length ? ` · 겹침 검토 ${r.overlap[0].over}분` : ''}${r.sync.length ? ' · 10일 동기화 대기' : ''}`, '집계'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.unsynced = n.failNext; n.failNext = false; K.log(n, '프로그램', `이달 활동 기록 ${recs(n, c).length}건 수집 · 날짜별 시작·종료 짝 맞추기`, '수집'); if (n.unsynced) K.log(n, '프로그램', '10일 기록이 동기화되지 않음 → 그날만 집계 대기', '실패', '10일'); });
      const b = K.step(a, (n) => { n.stage = 2; for (const r of calc(n, c).out) K.log(n, '프로그램', `${r.day} ${r.v === 'ok' ? `${K.hm(r.from)}~${K.hm(r.to)} → ${hText(r.min)}` : r.v === 'miss' ? `${r.why} → 합산에서 뺌` : r.v === 'overlap' ? `${K.hm(r.from)}~${K.hm(r.to)}은 앞 기록과 ${r.over}분 겹침 → 검토 대기` : '기록 못 받음 → 대기'}`, r.v === 'ok' ? '계산' : '보류', r.day); });
      const z = K.step(b, (n) => { n.stage = 3; tally(n); });
      const r = calc(z, c), m = r.miss[0];
      return [
        K.frame(a, `① 활동일 ${DAYS.length}개에 시작·종료 도장이 짝지어 놓였어요`, m ? `${m.day}은 ${m.why === '종료 없음' ? '시작 도장만 있고 종료 도장이 없습니다' : '시작 도장이 비었습니다'}.` : '모든 기록에 시작과 종료가 있습니다.'),
        K.frame(b, `② 완전한 기록은 시간 띠로${r.miss.length ? ', 짝이 빈 기록은 점선으로' : ''}`, r.overlap.length ? `3일에 겹치는 기록이 있습니다. 겹친 ${r.overlap[0].over}분은 두 번 세지 않고 검토로 보냅니다.` : `${r.ok.map((x) => hText(x.min)).join('과 ')} 띠가 생겼습니다.${c.rest ? ` 휴게 ${c.rest}분씩 뺐습니다.` : ''}`, r.overlap.length ? [['d1', 'd1b', `${r.overlap[0].over}분 겹침`, 'stop']] : []),
        K.frame(z, `③ 월간 활동표에 ${hText(r.total)}만 더했어요`, r.sync.length ? '10일은 기록을 못 받아 집계 중입니다. 받은 날짜만 먼저 적고 확정하지 않습니다.' : m ? `${m.day} 확인 카드 1장이 열렸습니다. 종료 시각을 짐작해 넣지 않습니다.` : '빠진 기록 없이 모두 더했습니다.', m ? [['m-' + m.id, 'chk-' + m.id, '합산 안 함', 'stop']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { const r = calc(n, c); n.adopt = 'adopted'; K.log(n, '사람', `미합산 ${r.miss.length}건 · 겹침 ${r.overlap.length}건 확인 요청 유지 → 월간 활동표 ${hText(r.total)} 채택`, '채택'); }), '담당자가 월간 활동표를 채택했어요', '확인 안 된 기록은 확인 요청으로 남겨 둔 채 채택했습니다. 실제 인증 발급은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '실제 활동과 다르다고 판단 → 채택 안 함', '반려'); }), '채택 안 함 — 활동표는 초안', '원기록과 계산 결과는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; tally(n); }), '원기록부터 다시 대조해 확인 대기', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 기록 묶음 재접수 → 기록 번호가 같아 새 기록 0건', '제외'); }), '같은 기록 묶음이 또 들어왔어요', `합계는 ${hText(calc(s, c).total)} 그대로입니다. 같은 활동을 두 번 더하지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noStart2 = true; n.adopt = 'review'; K.log(n, '프로그램', '10일 시작 기록 빈칸 → 합산에서 빼고 확인 요청', '보류', '10일'); tally(n); }), '10일 시작 기록이 비었어요', '시작을 모르면 몇 시간인지 알 수 없습니다. 0시간으로도, 2시간으로도 넣지 않습니다.', [['m-d2', 'chk-d2', '합산 안 함', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noStart2 = false; K.log(n, '사람', '10일 시작 13:00 확인해 입력', '보완', '10일'); tally(n); }), '10일 시작을 받아 다시 더했어요', '보완한 하루만 다시 계산했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 10일 기록이 동기화되지 않습니다', '마감하면 그날 기록만 늦게 옵니다.')];
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.unsynced = false; n.queries++; n.adopt = 'review'; const d = calc(n, c).out.find((r) => r.day === '10일'); K.log(n, '프로그램', `10일만 재조회 → ${d.v === 'ok' ? hText(d.min) : '기록 확인 필요'}로 일별 합계 교체 · 다른 날은 그대로`, '조회', '10일'); tally(n); });
      return [K.frame(a, '10일 기록만 다시 받아 그날 합계를 바꿨어요', `3일·17일은 다시 계산하지 않았습니다. 합계 ${hText(calc(a, c).total)}.`, [['d2', 'm-d2', '교체', 'ok']])];
    }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage >= 2, p = phase(s, c);
    return { records: s.started ? r.out.length : 0, okCount: on ? r.ok.length : 0, total: on ? hrs(r.total) : 0, unsummed: on ? r.miss.length : 0, overlapMin: on ? r.overlap.reduce((t, x) => t + x.over, 0) : 0, overlaps: on ? r.overlap.length : 0,
      syncWait: on ? r.sync.length : 0, queries: s.queries, phase: p, status: { ready: '-', prep: '대조 중', sync: '집계 중', review: '확인 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '이달 활동을 마감하기 전입니다.';
    return `원기록 ${f.records}건 중 확인된 ${f.okCount}건 ${f.total}시간, 미합산 ${f.unsummed}건${f.overlapMin ? `, 겹침 검토 ${f.overlapMin}분` : ''}${f.syncWait ? ', 10일 집계 중' : ''}. 활동표는 ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c);
    const VT = { ok: ['합산', 'ok'], miss: ['미합산', 'stop'], overlap: ['겹침 검토', 'stop'], sync: ['기록 대기', 'wait'] };
    const card = (x) => K.doc({ fid: x.id, small: true, title: `${x.day} 활동${x.extra ? ' (추가)' : ''}`, tag: x.v === 'sync' ? '기록 대기' : x.from == null || x.to == null ? '짝 없음' : '짝 맞음', tone: x.v === 'sync' ? 'wait' : x.from == null || x.to == null ? 'stop' : '',
      lines: [['시작 도장', x.v === 'sync' ? '' : x.from == null ? '' : K.hm(x.from), x.from == null ? 'miss' : ''], ['종료 도장', x.v === 'sync' ? '' : x.to == null ? '' : K.hm(x.to), x.to == null ? 'miss' : '']] });
    const left = s.stage < 2 ? K.tray('활동 기록 (시작·종료 도장)', s.started ? r.out.map(card).join('') : '', { count: s.started ? r.out.length : 0, grid: true, empty: '마감 전 — 기록 모으기 전' })
      : K.timeline({ cap: '날짜별 활동 띠', start: 480, end: 960, tick: 120, rows: DAYS.map((d) => ({ label: d, bars: r.out.filter((x) => x.day === d).map((x) => (x.v === 'sync' ? { fid: x.id, from: 540, to: 900, text: '기록 대기', tone: 'wait', dashed: true }
        : x.v === 'miss' ? { fid: x.id, from: x.from == null ? x.to - 60 : x.from, to: x.to == null ? x.from + 120 : x.to, text: x.to == null ? '종료?' : '시작?', tone: 'stop', dashed: true }
          : { fid: x.id, from: x.from, to: x.to, text: x.v === 'overlap' ? `겹침 ${x.over}분` : hText(x.min), tone: VT[x.v][1], dashed: x.v === 'overlap' })) })) });
    const sheet = K.table({ cap: '월간 활동표 · 봉사자 B', cols: ['날짜', '시간', '상태'], empty: '아직 더하기 전', rows: s.stage >= 3 ? r.out.map((x) => ({ fid: 'm-' + x.id, tone: x.v === 'ok' ? '' : VT[x.v][1], cells: [x.day + (x.extra ? '+' : ''), x.v === 'ok' ? hText(x.min) : '-', K.h(K.chip(VT[x.v][0], VT[x.v][1]))] })) : [],
      foot: s.stage >= 3 ? ['합계', hText(r.total), r.sync.length ? '집계 중' : `${r.ok.length}건`] : null });
    const checks = s.stage >= 3 ? r.miss.concat(r.overlap) : [];
    const chk = K.tray('확인 카드', checks.map((x) => K.doc({ fid: 'chk-' + x.id, small: true, title: `${x.day} ${x.v === 'miss' ? x.why : '겹친 기록'}`, tag: '확인 요청', tone: 'stop', lines: [[x.v === 'miss' ? '알 수 없는 시각' : '겹친 시간', x.v === 'miss' ? '' : `${x.over}분`, x.v === 'miss' ? 'miss' : '']] })).join(''), { count: checks.length, unit: '장', row: true, tone: checks.length ? 'stop' : '', empty: s.stage >= 3 ? '확인할 기록 없음' : '아직 없음' });
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', sync: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { sync: '10일 기록을 받은 뒤 확인', review: '누락 시각과 겹친 기록의 실제 활동 확인', adopted: `활동표 ${hText(r.total)} 채택 · 실제 발급 0건`, rejected: '채택 안 함 — 활동표는 초안' }[p] });
    return K.rowsOf(K.cols(K.clock('월말 마감', `휴게 ${c.rest}분 · 겹친 시간은 한 번만`), K.note(s.failNext ? '시험 중: 10일 기록 동기화 실패' : s.dup ? `같은 기록 ${s.dup}번 더 들어옴 → 합계 그대로` : '종료가 없는 기록은 더하지 않습니다', s.failNext ? 'stop' : 'info')), left, K.cols(sheet, K.rowsOf(chk, g)));
  },
  manual() { return { before: [{ n: 3, what: '날짜마다 시작·종료 기록 찾아 짝 맞추기' }, { n: 3, what: '날짜마다 시간 빼기 계산' }, { n: 1, what: '겹치거나 빠진 기록 골라내기' }, { n: 1, what: '월간 합계 다시 적기' }], after: [{ n: 1, what: '빠진 시각·겹친 기록 확인하고 활동표 채택' }],
    note: '교육용 가정: 짝 맞추기·시간 계산·겹침 검사는 프로그램이 합니다. 사람은 확인 카드만 보고 활동표를 한 번 채택합니다.' }; },
};
