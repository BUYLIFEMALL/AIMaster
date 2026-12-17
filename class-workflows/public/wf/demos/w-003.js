// W-003 교육 반 배정 — 화요일만 희망 8명 · 화 6석 · 목 2석 · 접수순 → 화 6명 배정, 2명 조정 칸(희망하지 않은 목요일엔 넣지 않음)
import * as K from '../kit.js';

const DAYS = ['화', '목'], capOf = (c) => ({ 화: c.tueCap, 목: c.thuCap });
const ticket = (id, c, o = {}) => ({ id, wants: o.blank ? [] : c.flex && (id === '07' || id === '08') ? ['화', '목'] : ['화'], st: 'new', saved: false });
const inDay = (s, d) => s.tickets.filter((t) => t.st === d);
const seated = (s) => s.tickets.filter((t) => DAYS.includes(t.st));
// 순수 계산: 접수순으로 희망 요일 ∩ 빈자리. 저장된 사람은 그대로 두고, 맞는 자리가 없으면 조정 칸.
function assign(s, c) {
  const cap = capOf(c), used = { 화: 0, 목: 0 };
  for (const t of s.tickets) if (t.saved) used[t.st]++;
  for (const t of s.tickets) { if (t.saved) continue; const d = t.wants.find((x) => used[x] < cap[x]); t.st = d || 'adjust'; if (d) used[d]++; }
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'sorting' : s.rejected ? 'rejected' : s.partial ? 'partial' : seated(s).some((t) => !t.saved) ? 'review' : 'saved';

export const def = {
  id: 'W-003',
  ask: '목요일반에 빈자리가 있으면, 화요일만 희망한 사람을 거기로 보내도 될까요?',
  hint: '“신청 마감 시각 되기”를 누르면 신청권 8장이 펼쳐집니다.',
  cond0: { tueCap: 6, thuCap: 2, flex: false },
  conds: [
    { key: 'tueCap', type: 'range', label: '화요일반 정원', min: 4, max: 8, step: 1, unit: '석' },
    { key: 'thuCap', type: 'range', label: '목요일반 정원', min: 2, max: 4, step: 1, unit: '석' },
    { key: 'flex', type: 'toggle', label: '07·08이 “목요일도 가능”이라고 적음' },
  ],
  metrics: [['tue', '화요일 배정', '명'], ['thu', '목요일 배정', '명'], ['adjust', '조정 대기', '명'], ['saved', '확정 저장', '행'], ['miss', '보완 대기', '건'], ['dup', '중복 분리', '건']],
  actions: [
    { key: 'start', role: 'event', label: '신청 마감 시각 되기' },
    { key: 'approve', role: 'human', label: (s) => `반별 명단 ${seated(s).filter((t) => !t.saved).length}명 · 조정 ${inDay(s, 'adjust').length}명 확인하고 확정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '접수 순서가 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '접수순으로 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 희망 요일 보완하기' },
    { key: 'retry', role: 'fix', label: '다시 대조하고 저장 안 된 배정만 반영' },
    { key: 'again', role: 'test', label: '같은 신청권 03 다시 넣기' },
    { key: 'missing', role: 'test', label: '희망 요일이 빈 신청권 09 넣기' },
    { key: 'fail', role: 'test', label: '다음 확정 저장을 3행 뒤 끊기' },
    { key: 'edge', role: 'test', label: '조정 대기자를 목요일 빈자리에 넣어 보기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, rejected: false, partial: false, failNext: false, blocked: 0, inbox: null, tickets: ['01', '02', '03', '04', '05', '06', '07', '08'].map((id) => ticket(id, c)), miss: [], dups: [], saves: 0, log: [], clock: 17 * 60 + 58 }; },
  can(s, key, c) {
    const p = phase(s), on = p !== 'ready' && p !== 'sorting';
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: on && s.miss.length > 0, retry: p === 'partial', again: on, missing: on && !s.miss.length && !s.tickets.some((t) => t.id === '09'),
      fail: p === 'review' && !s.failNext, edge: on && !s.blocked && inDay(s, 'adjust').length > 0 && inDay(s, '목').length < c.thuCap })[key];
  },
  apply(s, key, c) {
    const cap = capOf(c);
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.clock = 18 * 60 - 1; K.log(n, '프로그램', `신청 마감 — 신청권 ${n.tickets.length}장을 접수순으로 펼침`, '마감'); });
      const b = K.step(a, (n) => { n.stage = 2; assign(n, c); DAYS.forEach((d) => K.log(n, '프로그램', `${d}요일반 정원 ${cap[d]}석 ↔ 희망자 대조 → ${inDay(n, d).length}명 배정안`, '대조'));
        if (inDay(n, 'adjust').length) K.log(n, '프로그램', `정원을 넘은 ${inDay(n, 'adjust').map((t) => t.id).join('·')} → 조정 칸(다른 요일에 넣지 않음)`, '보류'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `반별 명단 ${seated(n).length}명 확정 대기 — 저장 0행`, '대기'); });
      const adj = inDay(b, 'adjust');
      return [K.frame(a, '① 마감, 신청권 8장이 펼쳐졌어요', '신청권마다 희망 요일이 적혀 있습니다. 접수 번호가 빠른 순서로 봅니다.'),
        K.frame(b, adj.length ? `② 화요일 좌석 ${cap.화}개가 차고 ${adj.length}장은 조정 칸으로` : '② 모두 희망한 요일에 앉았어요', adj.length ? `정원을 넘은 ${adj.map((t) => t.id).join('·')}은 희망하지 않은 반에 넣지 않고 조정 칸에 둡니다.` : '희망 요일과 빈자리가 겹치는 반에만 앉힙니다.', adj.length ? [['seat-화', 't-' + adj[0].id, '정원 초과', 'stop']] : []),
        K.frame(z, '명단이 확정 앞에서 멈췄어요', '담당자가 희망 요일과 접수 순서를 확인하기 전에는 한 행도 저장하지 않습니다.', [['roster', 'gate', '확정 전 저장 0행', 'wait']])];
    }
    if (key === 'approve' || key === 'retry') {
      const a = K.step(s, (n) => { if (key === 'approve') K.log(n, '사람', `희망 요일·접수 순서 확인 → 반별 명단 확정`, '승인');
        else { n.partial = false; assign(n, c); K.log(n, '프로그램', `마감 명단 ${n.tickets.length}장 ↔ 최신 정원(화 ${cap.화}·목 ${cap.목}) 다시 대조 · 저장된 ${n.tickets.filter((t) => t.saved).length}행 유지`, '재대조'); } });
      const b = K.step(a, (n) => { let k = 0; for (const t of seated(n)) { if (t.saved) continue; if (n.failNext && k >= 3) { n.partial = true; continue; } t.saved = true; n.saves++; k++; K.log(n, '프로그램', `${t.id} → ${t.st}요일반 확정 저장`, '저장', t.id); }
        if (n.partial) K.log(n, '프로그램', `저장 끊김 — ${seated(n).filter((t) => !t.saved).length}행 미저장`, '실패'); n.failNext = false; });
      const sv = seated(b).filter((t) => t.saved).length, un = seated(b).length - sv;
      if (key === 'retry') return [K.frame(a, '마감 명단과 최신 정원을 다시 대조했어요', '저장된 행은 건드리지 않고, 남은 배정이 지금 정원에도 맞는지 먼저 봅니다.'), K.frame(b, `저장 안 된 배정만 반영 — 확정 ${sv}행`, `이미 저장한 행은 다시 쓰지 않았습니다. 저장 횟수는 사람당 한 번, 모두 ${b.saves}번입니다.`)];
      return [K.frame(a, '③ 담당자가 명단을 확인했어요', '확인한 배정안만 저장할 수 있습니다.'), K.frame(b, un ? `확정 ${sv}행 저장 뒤 끊겼어요 · ${un}행 남음` : `③ 화요일 명단 ${inDay(b, '화').length}행 고정 · 조정표 ${inDay(b, 'adjust').length}행`, un ? '저장된 행은 그대로 두고, 남은 행만 다시 대조해 반영해야 합니다.' : '조정 칸의 사람은 담당자가 따로 연락해 정합니다. 자동으로 다른 반에 넣지 않습니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '접수 순서 확인 필요 — 반려', '반려'); }), '반려 — 저장된 명단 0행', '배정안과 조정 칸은 초안으로 남고, 확정 저장은 하지 않았습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; assign(n, c); K.log(n, '프로그램', '접수순으로 다시 대조 → 최신 배정안으로 확인 요청', '대기'); }), '다시 대조한 배정안으로 확정 대기', '앞서 한 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.inbox = { ...ticket('03', c), again: n.dups.length + 1 }; K.log(n, '프로그램', '신청권 03 다시 들어옴', '접수', '03'); });
      const b = K.step(a, (n) => { n.dups.push(n.inbox); n.inbox = null; K.log(n, '프로그램', '03은 이미 화요일반에 있음 → 중복함 · 좌석 그대로', '제외', '03'); });
      return [K.frame(a, '같은 신청권 03이 또 들어왔어요', '접수 번호가 이미 있는지 먼저 봅니다.'), K.frame(b, '중복함으로 — 좌석은 하나만', `화요일 ${inDay(b, '화').length}명, 조정 ${inDay(b, 'adjust').length}명 그대로입니다.`, [['t-03', 'dup-' + b.dups.length, '같은 접수 번호', 'stop']])];
    }
    if (key === 'missing') {
      const a = K.step(s, (n) => { n.inbox = ticket('09', c, { blank: true }); K.log(n, '프로그램', '신청권 09 들어옴', '접수', '09'); });
      const b = K.step(a, (n) => { n.miss.push(n.inbox); n.inbox = null; K.log(n, '프로그램', '09 희망 요일 빈칸 → 보완 대기(아무 반에도 넣지 않음)', '보류', '09'); });
      return [K.frame(a, '희망 요일이 빈 신청권 09', '어느 반을 원하는지 적혀 있지 않습니다.'), K.frame(b, '보완 대기 — 빈자리가 있어도 넣지 않아요', '빈칸을 “아무 요일이나 가능”으로 읽지 않습니다. 희망 요일 칸이 비었다고 적어 둡니다.')];
    }
    if (key === 'fill') { const a = K.step(s, (n) => { const t = n.miss.shift(); t.wants = ['화']; n.tickets.push(t); assign(n, c); K.log(n, '사람', `${t.id} 희망 요일 “화” 보완`, '보완', t.id); K.log(n, '프로그램', `${t.id} → ${t.st === 'adjust' ? '화요일 정원이 차서 조정 칸' : t.st + '요일반 배정안'}`, '대조', t.id); });
      return [K.frame(a, '보완된 09만 다시 대조했어요', `접수가 늦은 09는 ${a.tickets[a.tickets.length - 1].st === 'adjust' ? '화요일 정원이 차서 조정 칸으로 갑니다' : '빈자리에 배정안으로 올라갑니다'}. 이미 확정한 행은 그대로입니다.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 확정 저장이 3행 뒤 끊깁니다', '확정하면 일부만 저장된 상태가 됩니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.blocked = inDay(n, 'adjust').length; K.log(n, '프로그램', `목요일 빈자리 ${c.thuCap - inDay(n, '목').length}석 — 조정 ${n.blocked}명은 화요일만 희망 → 자동 배정 차단`, '차단'); }), '목요일에 자리가 있어도 넣지 않아요', `조정 대기 ${inDay(s, 'adjust').length}명은 화요일만 희망했습니다. 빈자리 ${c.thuCap - inDay(s, '목').length}석은 그대로 두고 담당자 연락을 기다립니다.`, [['seat-목', 'adj', '희망 요일 아님', 'stop']])];
    return [];
  },
  facts(s) {
    const on = s.stage >= 2, st = seated(s);
    return { tue: on ? inDay(s, '화').length : 0, thu: on ? inDay(s, '목').length : 0, adjust: on ? inDay(s, 'adjust').length : 0, saved: st.filter((t) => t.saved).length, unsaved: s.partial ? st.filter((t) => !t.saved).length : 0,
      saves: s.saves, miss: s.miss.length, dup: s.dups.length, blocked: s.blocked, phase: phase(s) };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.started) return '신청 마감 전입니다. 신청권 8장이 모여 있습니다.';
    if (s.stage < 2) return '신청권 8장을 접수순으로 펼쳤습니다.';
    return `화요일 ${f.tue}명, 목요일 ${f.thu}명 배정, 조정 대기 ${f.adjust}명. 확정 저장 ${f.saved}행${f.unsaved ? `, 미저장 ${f.unsaved}행` : ''}${f.miss ? `, 보완 대기 ${f.miss}건` : ''}${f.phase === 'rejected' ? '. 반려되어 저장하지 않았습니다' : ''}.`;
  },
  render(s, c) {
    const p = phase(s), cap = capOf(c), want = (t) => (t.wants.length ? t.wants.join('·') + ' 희망' : '희망 요일 없음');
    const tk = (t, o = {}) => K.tag({ fid: o.fid || 't-' + t.id, text: t.id, sub: o.sub || want(t), tone: o.tone });
    const fresh = s.tickets.filter((t) => t.st === 'new');
    const colA = K.rowsOf(K.clock(s.started ? '신청 마감 18:00' : '17:58', s.started ? '마감됨 · 접수순으로 처리' : '마감 2분 전'),
      !s.started ? K.tray('신청함', K.doc({ small: true, title: '신청권 묶음', tag: '8장', lines: [['희망 요일', '장마다 다름'], ['정원', `화 ${cap.화}석 · 목 ${cap.목}석`]] }), { count: 8, unit: '장' })
        : K.tray('펼친 신청권 (접수순)', fresh.map((t) => tk(t)).join('') + (s.inbox ? tk(s.inbox, { fid: s.inbox.again ? 'dup-' + s.inbox.again : 't-09', tone: 'wait' }) : ''), { count: fresh.length + (s.inbox ? 1 : 0), unit: '장', row: true, empty: '모두 대조함' }),
      s.miss.length || s.tickets.some((t) => t.id === '09') ? K.tray('보완 대기', s.miss.map((t) => tk(t, { tone: 'stop', sub: '희망 요일 빈칸' })).join(''), { count: s.miss.length, tone: 'stop', row: true, empty: '보완 끝' }) : '',
      s.dups.length ? K.tray('중복함', s.dups.map((t) => tk(t, { fid: 'dup-' + t.again, tone: 'dim', sub: '중복' })).join(''), { count: s.dups.length, tone: 'dim', row: true }) : '');
    const room = (d) => { const mine = inDay(s, d), free = Math.max(0, cap[d] - mine.length);
      return K.tray(`${d}요일반 좌석`, mine.map((t) => tk(t, { tone: t.saved ? 'ok' : s.partial ? 'bad' : 'wait', sub: t.saved ? '확정' : s.partial ? '저장 안 됨' : '배정안' })).join('') + K.tag({ text: '빈 좌석', sub: free + '석', tone: 'dim' }).repeat(free ? 1 : 0), { id: 'seat-' + d, count: `${mine.length} / ${cap[d]}`, unit: '석', row: true, tone: mine.length >= cap[d] ? 'ok' : '' }); };
    const adj = inDay(s, 'adjust');
    const colB = K.rowsOf(room('화'), room('목'), K.tray('조정 칸 (담당자 연락 대기)', adj.map((t) => tk(t, { tone: 'stop' })).join(''), { id: 'adj', count: adj.length, unit: '명', tone: adj.length ? 'stop' : '', row: true, empty: '조정할 사람 없음' }),
      s.blocked ? K.note(`목요일 빈자리가 있어도 화요일만 희망한 ${s.blocked}명은 자동으로 넣지 않습니다.`, 'stop') : '');
    const colC = K.rowsOf(K.gate({ state: { ready: 'off', sorting: 'off', review: 'wait', rejected: 'no', partial: 'ok', saved: 'ok' }[p], label: { review: '희망 요일·접수 순서 확인 뒤 확정', rejected: '반려 — 저장된 명단 0행', partial: '확정함 — 저장이 중간에 끊김', saved: '명단 확정 · 실제 등록 0건(가상)' }[p] }),
      K.table({ id: 'roster', cap: '반별 명단', cols: ['접수', '반', '저장'], empty: '아직 배정 전', rows: seated(s).map((t) => ({ ln: 'r-' + t.id, tone: t.saved ? '' : s.partial ? 'bad' : 'wait', cells: [t.id, t.st + '요일', K.h(K.chip(t.saved ? '확정 저장' : s.partial ? '저장 안 됨' : '확정 대기', t.saved ? 'ok' : s.partial ? 'bad' : 'wait'))] })),
        foot: s.stage >= 2 ? ['합계', `${seated(s).length}명`, `조정 ${adj.length}명`] : null }),
      s.failNext ? K.note('시험 중: 다음 확정 저장이 3행 뒤 끊깁니다.', 'stop') : '');
    return K.cols(colA, colB, colC);
  },
  manual(c) {
    const seat = Math.min(8, c.tueCap + (c.flex ? Math.min(2, c.thuCap) : 0)), adj = 8 - seat;
    return { before: [{ n: 8, what: '신청권을 한 장씩 보며 희망 요일 확인' }, { n: seat, what: '반별 빈자리를 세어 명단에 옮겨 적기' }, ...(adj ? [{ n: adj, what: '정원을 넘은 사람을 따로 적기' }] : [])], after: [{ n: 1, what: `반별 명단 ${seat}명과 조정 ${adj}명을 보고 확정` }],
      note: '교육용 가정: 희망 요일과 정원 대조는 프로그램이 하고, 사람은 명단 확정 한 번만 합니다. 조정 대기자에게 연락해 반을 정하는 일은 따로 셉니다.' };
  },
};
