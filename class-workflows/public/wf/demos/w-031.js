// W-031 봉사자 활동 배치 — 오전 4자리(급식실)·오후 2자리(도서실) · 신청 5명(오전 A~D, 오후 E) → 오전 4 · 오후 1 배치, 오후 빈자리 1칸 추가 모집 · 같은 시간 두 곳 배정은 보류
import * as K from '../kit.js';

const SLOTS = [{ id: 'am', time: '오전', hours: '09~12시', place: '급식실', need: 4 }, { id: 'pm', time: '오후', hours: '13~15시', place: '도서실', need: 2 }];
const EXTRA = { id: 'am2', time: '오전', hours: '09~12시', place: '물품실', need: 1 };
const slotsOf = (c) => (c.dupPlace ? [SLOTS[0], EXTRA, SLOTS[1]] : SLOTS);
const wantText = (v, c) => (v.want == null ? '희망 빈칸' : v.want.map((w) => { const x = slotsOf(c).find((q) => q.id === w); return `${x.time} ${x.place}`; }).join(' + '));
// 신청서(가상): 오전 A~D · 오후 E · 조건에 따라 오후 F 추가, A의 오전 물품실 희망 추가
function vols(s, c) {
  const v = ['A', 'B', 'C', 'D'].map((id) => ({ id, want: ['am'] })).concat([{ id: 'E', want: ['pm'] }]);
  if (c.newPm) v.push({ id: 'F', want: ['pm'] });
  if (c.dupPlace) v[0].want = ['am', 'am2'];
  if (s.noWant) v[4].want = null;
  if (s.moved) v[1].want = ['pm'];
  return v;
}
// 순수 계산(프로그램): 희망 시간대 순서대로 자리에 넣되, 이미 같은 시간대에 자리가 있으면 두 번째 배정은 보류한다.
function assign(s, c) {
  const slots = slotsOf(c), seat = Object.fromEntries(slots.map((x) => [x.id, []])), busy = {}, held = [], hold = [], wait = [];
  for (const v of vols(s, c)) {
    if (s.recheck.includes(v.id)) continue;
    if (v.want == null) { hold.push(v.id); continue; }
    for (const w of v.want) {
      const sl = slots.find((x) => x.id === w), b = busy[v.id] || (busy[v.id] = []);
      if (b.includes(sl.time)) { held.push({ id: v.id, slot: w }); continue; }
      if (seat[w].length >= sl.need) { wait.push({ id: v.id, slot: w }); continue; }
      seat[w].push(v.id); b.push(sl.time);
    }
  }
  const dupAssign = Object.keys(busy).filter((id) => { const t = slots.filter((x) => seat[x.id].includes(id)).map((x) => x.time); return new Set(t).size < t.length; }).length;
  return { slots, seat, held, hold, wait, dupAssign, placed: slots.reduce((t, x) => t + seat[x.id].length, 0), short: slots.reduce((t, x) => t + x.need - seat[x.id].length, 0) };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : s.adopt === 'review' && assign(s, c).hold.length ? 'need' : s.adopt);

export const def = {
  id: 'W-031',
  ask: '오후 봉사자가 한 명뿐인데, 오전 봉사자를 오후에도 넣으면 될까요?',
  hint: '“신청 마감하기”를 누르면 활동표에 자리 6칸이 펼쳐집니다.',
  cond0: { newPm: false, dupPlace: false },
  conds: [
    { key: 'newPm', type: 'toggle', label: '오후 가능한 신규 봉사자 F 추가' },
    { key: 'dupPlace', type: 'toggle', label: '봉사자 A가 같은 오전에 물품실도 희망' },
  ],
  metrics: [['requests', '신청', '명'], ['placed', '배치', '명'], ['short', '빈자리', '칸'], ['held', '보류 배정', '건'], ['dupAssign', '중복 배정', '건'], ['status', '배치표', '']],
  actions: [
    { key: 'start', role: 'event', label: '신청 마감하기 (봉사자 신청 모으기)' },
    { key: 'approve', role: 'human', label: '희망·시간 중복 검토하고 배치 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '배치안이 현장과 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '희망 시간표와 다시 대조해 올리기' },
    { key: 'fill', role: 'fix', label: '봉사자 E의 희망 시간 보완하기' },
    { key: 'retry', role: 'fix', label: '일정이 바뀐 봉사자 B만 다시 확인' },
    { key: 'again', role: 'test', label: '같은 신청 마감을 한 번 더 처리' },
    { key: 'missing', role: 'test', label: '봉사자 E의 희망 시간 칸 비우기' },
    { key: 'fail', role: 'test', label: '저장 도중 봉사자 B 일정이 바뀌게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noWant: false, moved: false, recheck: [], saved: 0, kept: 0, failNext: false, dup: 0, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noWant, retry: p === 'partial',
      again: s.stage >= 3, missing: p === 'review' && !s.noWant, fail: p === 'review' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const r = assign(s, c);
    const sum = (n, word) => { const a = assign(n, c); K.log(n, '프로그램', `${word}: 배치 ${a.placed}명 · 빈자리 ${a.short}칸${a.held.length ? ` · 같은 시간 두 번째 배정 보류 ${a.held.length}건` : ''}${a.hold.length ? ` · 희망 빈칸 ${a.hold.length}명` : ''}`, '대조'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `신청 마감 — 신청 ${vols(n, c).length}명 · 자리 ${slotsOf(c).length}곳 ${slotsOf(c).reduce((t, x) => t + x.need, 0)}칸`, '마감'); });
      const b = K.step(a, (n) => { n.stage = 2; sum(n, '희망 시간 대조'); const z = assign(n, c); z.held.forEach((h) => K.log(n, '프로그램', `봉사자 ${h.id}: 같은 오전에 이미 급식실 배정 → 물품실 배정 보류`, '보류', h.id)); });
      const z = K.step(b, (n) => { n.stage = 3; const q = assign(n, c); K.log(n, '프로그램', q.short ? `빈자리 ${q.short}칸에 추가 모집 표시 → 담당자 확인 대기` : '빈자리 0칸 → 담당자 확인 대기', '대기'); });
      const pmEmpty = r.slots.length && SLOTS[1].need - assign(z, c).seat.pm.length;
      return [
        K.frame(a, `① 활동표에 자리 ${slotsOf(c).reduce((t, x) => t + x.need, 0)}칸이 펼쳐졌어요`, '시간대와 장소마다 필요한 인원만큼 빈 칸이 놓입니다. 아직 아무도 넣지 않았습니다.'),
        K.frame(b, `② 이름표 ${assign(b, c).placed}개가 희망 시간대로 들어갔어요`, assign(b, c).held.length ? '봉사자 A는 같은 오전에 두 곳을 희망했습니다. 두 번째 자리는 넣지 않고 보류합니다.' : '희망 시간표대로만 넣습니다. 오전 신청자를 오후 빈칸에 옮겨 채우지 않습니다.', assign(b, c).held.length ? [['v-A', 'held', '같은 오전', 'stop']] : []),
        K.frame(z, pmEmpty ? `③ 오후 빈자리 ${pmEmpty}칸에 추가 모집 표시` : '③ 빈자리 없이 모두 채워졌어요', '담당자가 봉사자 희망과 현장별 시간 중복을 보고 배치를 확정합니다.', pmEmpty ? [['seat-pm-' + (SLOTS[1].need - 1), 'gate', '추가 모집', 'stop']] : []),
      ];
    }
    if (key === 'approve') {
      if (s.failNext) {
        const a = K.step(s, (n) => { n.failNext = false; K.log(n, '사람', '배치안 검토 → 확정 저장 시작', '승인'); });
        const b = K.step(a, (n) => { n.moved = true; n.recheck = ['B']; n.adopt = 'partial'; const q = assign(n, c); n.saved = q.placed; n.kept = q.placed; K.log(n, '프로그램', `저장 도중 봉사자 B 일정 변경(오전 → 오후) → B 배치만 재확인 대기 · 나머지 ${q.placed}건 저장 유지`, '중단', 'B'); });
        return [K.frame(a, '배치 확정을 저장하는 중이에요', '이름표마다 시간대와 장소가 배치표에 적힙니다.'), K.frame(b, '저장 도중 봉사자 B의 일정이 바뀌었어요', `B의 배치만 빼서 다시 확인합니다. 이미 저장한 ${b.saved}건은 그대로 둡니다.`, [['v-B', 'recheck', '일정 변경', 'stop']])];
      }
      return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; n.saved = r.placed; K.log(n, '사람', `희망·시간 중복 검토 → 배치 ${r.placed}명 확정 · 빈자리 ${r.short}칸 추가 모집`, '확정'); }), `담당자가 배치 ${r.placed}명을 확정했어요`, '같은 시간에 두 곳에 배정된 봉사자는 0명입니다. 실제 안내 발송은 0건입니다.')];
    }
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.recheck = []; const q = assign(n, c); K.log(n, '프로그램', `봉사자 B만 재확인: 새 희망 오후 · 오후 겹침 없음 → ${q.seat.pm.includes('B') ? '오후 도서실 배치' : '오후 정원 다 차서 대기'}`, '재확인', 'B'); n.saved = q.placed; n.adopt = 'adopted'; K.log(n, '프로그램', `다른 ${n.kept}건은 다시 저장하지 않음 · 배치표 ${q.placed}명`, '복구'); });
      return [K.frame(a, '봉사자 B만 다시 확인해 오후로 옮겼어요', `나머지 ${s.kept}건은 손대지 않았습니다. 이제 오전에 빈자리 ${SLOTS[0].need - assign(a, c).seat.am.length}칸이 생겼습니다.`, [['recheck', 'v-B', '오후로', 'ok']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '배치안이 현장과 맞지 않음 → 반려', '반려'); }), '반려 — 확정된 배치 0건', '배치안은 초안으로 남고 저장한 것은 없습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; sum(n, '희망 시간 다시 대조'); }), '다시 대조해 담당자 확인 대기', '반려 전 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 신청 마감 재처리 → 신청서 번호가 같아 새 배치 0건', '제외'); }), '같은 신청 마감이 한 번 더 처리됐어요', `배치는 ${r.placed}명 그대로입니다. 이름표가 두 번 들어가지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noWant = true; K.log(n, '프로그램', '봉사자 E 희망 시간 빈칸 → 보완 대기 · 어느 시간대에도 넣지 않음', '보류', 'E'); }), '봉사자 E의 희망 시간이 비었어요', '“아마 오후겠지” 하고 넣지 않습니다. 오후 칸은 다시 비고 E는 보완 대기로 갑니다.', [['v-E', 'hold', '희망 빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noWant = false; K.log(n, '사람', '봉사자 E 희망 “오후” 확인해 입력', '보완', 'E'); sum(n, '보완 뒤 대조'); }), '봉사자 E가 오후 칸으로 돌아갔어요', '보완한 한 명만 다시 대조했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 저장 도중 봉사자 B의 일정이 바뀝니다', '배치를 확정하면 저장하는 사이에 B가 “오전 대신 오후”로 바꿉니다.')];
    return [];
  },
  facts(s, c) {
    const r = assign(s, c), on = s.stage >= 2, p = phase(s, c);
    return { requests: s.started ? vols(s, c).length : 0, placed: on ? r.placed : 0, am: on ? r.seat.am.length : 0, pm: on ? r.seat.pm.length : 0, short: on ? r.short : 0, held: on ? r.held.length : 0, dupAssign: on ? r.dupAssign : 0,
      hold: on ? r.hold.length : 0, wait: on ? r.wait.length : 0, saved: s.saved, kept: s.kept, recheck: s.recheck.length, phase: p,
      status: { ready: '-', prep: '대조 중', review: '확인 대기', need: '보완 대기', adopted: '배치 확정', rejected: '반려', partial: '일부 저장' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '신청을 마감하기 전입니다.';
    return `신청 ${f.requests}명 중 배치 ${f.placed}명, 빈자리 ${f.short}칸, 보류 배정 ${f.held}건, 중복 배정 ${f.dupAssign}건. 배치표는 ${f.status}.`;
  },
  render(s, c) {
    const r = assign(s, c), p = phase(s, c), on = s.stage >= 2, placedIds = on ? Object.values(r.seat).flat() : [];
    const name = (id, tone, sub) => K.tag({ fid: 'v-' + id, text: '봉사자 ' + id, sub, tone });
    const vs = vols(s, c), loose = !s.started ? vs : vs.filter((v) => !placedIds.includes(v.id) && !r.hold.includes(v.id) && !s.recheck.includes(v.id) && !r.wait.some((w) => w.id === v.id));
    const inbox = K.tray('신청함 (희망 시간표)', loose.map((v) => name(v.id, '', wantText(v, c))).join(''), { count: loose.length, unit: '명', row: true, empty: '모두 자리로 감' });
    const slotTray = (x) => K.tray(`${x.time} ${x.hours} · ${x.place}`, Array.from({ length: x.need }, (_, i) => { const id = on && r.seat[x.id][i];
      return id ? name(id, p === 'adopted' ? 'ok' : 'wait', p === 'adopted' ? '확정' : '배치안') : K.tag({ ln: `seat-${x.id}-${i}`, text: '빈자리', sub: s.stage >= 3 ? '추가 모집' : '아직 비어 있음', tone: s.stage >= 3 ? 'stop' : 'dim' }); }).join(''),
      { count: on ? `${r.seat[x.id].length} / ${x.need}` : `필요 ${x.need}`, unit: '명', row: true, tone: on && r.seat[x.id].length < x.need && s.stage >= 3 ? 'stop' : '' });
    const board = s.started ? K.rowsOf(...r.slots.map(slotTray)) : K.tray('활동표', '', { empty: '신청 마감 전' });
    const side = K.rowsOf(
      K.tray('보류 배정 (같은 시간 두 번째)', r.held.map((h) => K.tag({ fid: `h-${h.id}-${h.slot}`, text: '봉사자 ' + h.id, sub: '물품실 · 보류', tone: 'stop' })).join(''), { id: 'held', count: on ? r.held.length : 0, row: true, empty: '없음' }),
      r.hold.length || s.noWant ? K.tray('보완 대기', r.hold.map((id) => name(id, 'stop', '희망 빈칸')).join(''), { id: 'hold', count: r.hold.length, unit: '명', row: true, tone: 'stop' }) : '',
      s.recheck.length ? K.tray('재확인 대기 (일정 변경)', s.recheck.map((id) => name(id, 'stop', '오전 → 오후?')).join(''), { id: 'recheck', count: 1, unit: '명', row: true, tone: 'stop' }) : s.kept ? K.tray('재확인 대기 (일정 변경)', '', { id: 'recheck', empty: '봉사자 B 재확인 끝' }) : '',
      r.wait.length ? K.tray('정원 초과 대기', r.wait.map((w) => name(w.id, 'dim', '오후 정원 다 참')).join(''), { count: r.wait.length, unit: '명', row: true }) : '',
      K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', need: 'off', review: 'wait', adopted: 'ok', partial: 'wait', rejected: 'no' }[p], label: { need: '희망 빈칸을 채운 뒤 확정', review: '희망과 현장별 시간 중복 확인', adopted: `배치 ${r.placed}명 확정 · 실제 안내 0건`, partial: `저장 ${s.saved}건 · 봉사자 B 재확인 남음`, rejected: '반려 — 확정된 배치 0건' }[p] }),
      K.note(s.failNext ? '시험 중: 저장 도중 봉사자 B 일정 변경' : s.dup ? `같은 마감 ${s.dup}번 더 처리 → 배치 그대로` : '규칙: 한 사람은 한 시간대에 한 곳만', s.failNext ? 'stop' : 'info'));
    return K.cols(inbox, board, side);
  },
  manual(c) { const n = 5 + (c.newPm ? 1 : 0); return { before: [{ n, what: '신청서마다 희망 시간 읽고 칸에 적기' }, { n, what: '같은 시간 다른 장소에 또 적혔는지 확인' }, { n: 1, what: '빈자리 세어 추가 모집 표시' }], after: [{ n: 1, what: '배치안의 희망·시간 중복 검토하고 확정' }],
    note: '교육용 가정: 희망 시간 대조와 같은 시간 두 번째 배정 차단은 프로그램이 합니다. 사람은 배치안을 한 번 검토해 확정합니다.' }; },
};
