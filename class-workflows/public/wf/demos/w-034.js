// W-034 대여 물품 반납 관리 — 기한 도래 8대 · 01~06 반납 · 07 3일 연장 승인 · 08 미반납 → 미반납 점검 1대만 · 07은 다음 점검 달력으로
import * as K from '../kit.js';

const IDS = ['01', '02', '03', '04', '05', '06', '07', '08'], DUE = '6/30', EXT = '7/3';
// 순수 계산(프로그램): 반납 기록이 있으면 반납, 연장 승인이 있으면 유효 연장, 승인 대기면 승인 확인, 둘 다 없으면 미반납.
// 연장 목록을 못 읽었으면 반납 안 된 장비는 판정하지 않는다(보류). 반납일이 빈 기록은 보완 대기.
function sort(s, c) {
  const v = {};
  for (const id of IDS) {
    if (Number(id) <= 6) v[id] = id === '03' && s.noRet3 ? 'hold' : 'ret';
    else if (!s.extOk) v[id] = 'unknown';
    else if (id === '07') v[id] = c.ext07 === 'ok' ? 'ext' : 'pend';
    else v[id] = c.ext08 ? 'ext' : 'over';
  }
  const by = (k) => IDS.filter((id) => v[id] === k);
  return { v, ret: by('ret'), ext: by('ext'), pend: by('pend'), over: by('over'), hold: by('hold'), unknown: by('unknown') };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : !s.extOk ? 'unknown' : s.noRet3 ? 'need' : s.adopt);
const W = { ret: ['반납', 'ok'], ext: ['연장 유효', 'info'], pend: ['승인 확인', 'wait'], over: ['미반납', 'stop'], hold: ['반납일 빈칸', 'stop'], unknown: ['판정 보류', 'wait'] };

export const def = {
  id: 'W-034',
  ask: '연장을 받은 장비도 기한이 지났다고 연락해야 할까요?',
  hint: '“반납 기한 도래”를 누르면 장비 8대의 대여표와 반납함이 열립니다.',
  cond0: { ext07: 'ok', ext08: false },
  conds: [
    { key: 'ext07', type: 'select', label: '07번 연장 상태', options: [['ok', '3일 연장 승인됨'], ['wait', '연장 승인 대기']] },
    { key: 'ext08', type: 'toggle', label: '08번도 연장 승인' },
  ],
  metrics: [['returned', '반납', '대'], ['validExt', '유효 연장', '대'], ['overdue', '미반납 점검', '대'], ['pending', '승인 확인', '대'], ['contact', '후속 연락 결정', '건'], ['status', '미반납 목록', '']],
  actions: [
    { key: 'start', role: 'event', label: `반납 기한 도래 (${DUE} 18:00)` },
    { key: 'approve', role: 'human', label: '연장·반납 내역 대조하고 후속 연락 결정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '목록이 실제와 달라 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '최신 내역으로 다시 분리해 올리기' },
    { key: 'fill', role: 'fix', label: '03번 반납일 보완하기' },
    { key: 'retry', role: 'fix', label: '최신 연장·반납 내역 다시 조회해 분리' },
    { key: 'again', role: 'test', label: '같은 기한 점검을 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: '03번 반납 기록의 반납일 비우기' },
    { key: 'fail', role: 'test', label: '연장 목록 조회가 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noRet3: false, extOk: true, failNext: false, contact: 0, lookups: 0, dup: 0, log: [], clock: 18 * 60 - 1 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noRet3 && s.extOk, retry: p === 'unknown',
      again: s.stage >= 3, missing: p === 'review' && !s.noRet3, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const split = (n) => { const r = sort(n, c); K.log(n, '프로그램', `분리: 반납 ${r.ret.length} · 유효 연장 ${r.ext.length} · 승인 확인 ${r.pend.length} · 미반납 ${r.over.length}${r.hold.length ? ` · 반납일 빈칸 ${r.hold.length}` : ''}${r.unknown.length ? ` · 판정 보류 ${r.unknown.length}` : ''}`, '분리'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.extOk = !n.failNext; n.failNext = false; K.log(n, '프로그램', `반납 기한 ${DUE} 도래 — 대여 ${IDS.length}대 점검 시작`, '시작'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = sort(n, c); K.log(n, '프로그램', `반납 기록 대조 → ${r.ret.length}대 반납 확인`, '대조'); if (!n.extOk) K.log(n, '프로그램', '연장 목록 조회 끊김 → 07·08 판정 보류', '실패'); else IDS.filter((id) => r.v[id] === 'ext').forEach((id) => K.log(n, '프로그램', `${id}번 연장 승인 → 기한 ${EXT}`, '연장', id)); });
      const z = K.step(b, (n) => { n.stage = 3; split(n); });
      const r = sort(z, c);
      return [
        K.frame(a, `① 기한 시계가 울리고 장비 ${IDS.length}대의 대여표와 반납함이 열렸어요`, `오늘 ${DUE}이 반납 기한인 장비입니다. 아직 아무것도 판정하지 않았습니다.`, [['clock', 'loan', '기한 도래', 'wait']]),
        K.frame(b, `② 반납 도장 ${r.ret.length}개가 붙었어요${r.ext.includes('07') ? ` — 07은 기한이 ${EXT}로` : ''}`, !z.extOk ? '연장 목록을 읽지 못했습니다. 남은 두 대를 미반납이라고 단정하지 않습니다.' : r.ext.includes('07') ? '연장이 승인된 07은 아직 기한이 남았습니다.' : '07은 연장 승인이 아직 없습니다.', r.ext.includes('07') ? [['L07', 'clock', '기한 +3일', 'info']] : []),
        !z.extOk ? K.frame(z, '③ 07·08은 판정 보류로', '최신 승인·반납 내역을 다시 조회한 뒤 나눕니다.') : K.frame(z, r.over.length ? `③ ${r.over.join('·')}번만 미반납 목록에 남았어요` : '③ 미반납 점검 대상 0대', `${r.ext.length ? `${r.ext.join('·')}번은 다음 점검 달력(${EXT})에 붙었습니다. ` : ''}${r.pend.length ? `${r.pend.join('·')}번은 연장 승인을 확인해야 합니다. ` : ''}담당자가 후속 연락을 정합니다.`, r.over.length ? [['L' + r.over[0], 'gate', '후속 연락?', 'stop']] : []),
      ];
    }
    if (key === 'approve') { const r = sort(s, c), k = r.over.length + r.pend.length; return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; n.contact = k; K.log(n, '사람', `연장 승인 기록·반납 대조 → 후속 연락 ${k}건 결정${r.over.length ? ` (미반납 ${r.over.join('·')})` : ''}${r.pend.length ? ` (승인 확인 ${r.pend.join('·')})` : ''}`, '결정'); }), `담당자가 후속 연락 ${k}건을 정했어요`, '연장 기한이 남은 장비에는 연락하지 않습니다. 실제 연락 발송은 0건입니다.')]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '목록이 실제와 다름 → 채택 안 함', '반려'); }), '채택 안 함 — 후속 연락 결정 0건', '분리 결과는 초안으로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; split(n); }), '다시 분리해 확인 대기', '반려 전 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 기한(${DUE}) 점검 재실행 → 미반납 목록 줄 추가 0`, '제외'); }), '같은 기한 점검이 또 돌았어요', `미반납 ${sort(s, c).over.length}대 그대로입니다. 목록에 같은 장비가 두 번 오르지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noRet3 = true; n.adopt = 'review'; split(n); }), '03번 반납일이 비었어요', '반납했다고도, 미반납이라고도 하지 않습니다. 보완 대기로 둡니다.', [['L03', 'hold', '반납일 빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noRet3 = false; K.log(n, '사람', `03번 반납일 ${DUE} 확인해 입력`, '보완', '03'); split(n); }), '03번이 반납함으로 돌아갔어요', '보완한 한 대만 다시 대조했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 연장 목록 조회가 끊깁니다', '기한이 되면 반납 기록만 읽히고 연장 목록은 못 읽습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.extOk = true; n.lookups++; K.log(n, '프로그램', '연장 승인·반납 최신 내역 재조회 → 07·08만 다시 판정(반납 6대는 그대로)', '조회'); split(n); }), '최신 내역을 다시 읽어 07·08을 나눴어요', '이미 반납 확인된 장비는 다시 보지 않았습니다.')];
    return [];
  },
  facts(s, c) {
    const r = sort(s, c), on = s.stage >= 2, done = s.stage >= 3, p = phase(s, c);
    return { loans: IDS.length, returned: on ? r.ret.length : 0, validExt: on ? r.ext.length : 0, overdue: done ? r.over.length : 0, pending: done ? r.pend.length : 0, hold: done ? r.hold.length : 0, unknown: on ? r.unknown.length : 0,
      contact: s.contact, lookups: s.lookups, phase: p, status: { ready: '-', prep: '대조 중', unknown: '판정 보류', need: '보완 대기', review: '확인 대기', adopted: '연락 결정', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return `반납 기한 ${DUE} 전입니다. 대여 ${f.loans}대.`;
    return `반납 ${f.returned}대, 유효 연장 ${f.validExt}대, 미반납 점검 ${f.overdue}대, 승인 확인 ${f.pending}대${f.unknown ? `, 판정 보류 ${f.unknown}대` : ''}. 목록은 ${f.status}.`;
  },
  render(s, c) {
    const r = sort(s, c), p = phase(s, c), on = s.stage >= 2, done = s.stage >= 3;
    const card = (id, tone, sub) => K.tag({ fid: 'L' + id, text: '장비 ' + id, sub, tone });
    const at = (id) => { const k = r.v[id]; if (!on) return 'loan'; if (k === 'ret') return 'ret'; if (!done) return k === 'hold' ? 'hold' : 'loan'; return k; };
    const list = (k) => IDS.filter((id) => at(id) === k);
    const loan = K.tray('대여표', list('loan').map((id) => card(id, on && r.v[id] === 'ext' ? 'info' : '', on && r.v[id] === 'ext' ? `기한 ${EXT}` : on && r.v[id] === 'unknown' ? '연장 목록 못 읽음' : `기한 ${DUE}`)).join(''), { id: 'loan', count: list('loan').length, unit: '대', row: true, empty: s.started ? '모두 나뉨' : '' });
    const ret = K.tray('반납함', list('ret').map((id) => card(id, 'ok', '반납 도장')).join(''), { count: list('ret').length, unit: '대', row: true, tone: list('ret').length ? 'ok' : '', empty: s.started ? '열림 — 비어 있음' : '닫힘' });
    const side = (k, title, empty, id) => K.tray(title, list(k).map((x) => card(x, W[k][1], k === 'ext' ? `${EXT} 점검` : W[k][0])).join(''), { id, count: list(k).length, unit: '대', row: true, tone: list(k).length ? W[k][1] : '', empty });
    const g = K.gate({ who: '대여 담당자', state: { ready: 'off', prep: 'off', unknown: 'off', need: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { unknown: '연장 목록을 다시 읽은 뒤 판단', need: '반납일을 채운 뒤 판단', review: '연장 승인 기록과 실제 반납 대조 → 후속 연락 결정', adopted: `후속 연락 ${s.contact}건 결정 · 실제 발송 0건`, rejected: '채택 안 함 — 결정 0건' }[p] });
    return K.rowsOf(K.cols(K.clock(s.started ? `${DUE} 18:00 기한 도래` : `${DUE} 18:00 기한`, s.started ? '점검 실행' : '기다리는 중'), K.note(s.failNext ? '시험 중: 연장 목록 조회 끊김' : s.dup ? `같은 점검 ${s.dup}번 더 → 목록 그대로` : '규칙: 연장 기한이 남으면 미반납 아님', s.failNext ? 'stop' : 'info')),
      K.cols(K.rowsOf(loan, ret), K.rowsOf(side('over', '미반납 목록', done ? '없음' : '판정 전'), side('pend', '연장 승인 확인', '없음'), list('hold').length ? side('hold', '보완 대기', '', 'hold') : '', list('unknown').length ? side('unknown', '판정 보류', '') : ''),
        K.rowsOf(side('ext', `다음 점검 달력 (${EXT})`, done ? '없음' : '판정 전'), g)));
  },
  manual() { return { before: [{ n: 8, what: '대여 장부에서 장비마다 반납 확인' }, { n: 2, what: '연장 신청서 찾아 승인 여부 확인' }, { n: 1, what: '미반납 목록 다시 적기' }], after: [{ n: 1, what: '연장·반납 내역 대조하고 후속 연락 결정' }],
    note: '교육용 가정: 반납·연장 분리는 프로그램이 기한 시각에 맞춰 합니다. 사람은 남은 장비의 후속 연락만 정합니다.' }; },
};
