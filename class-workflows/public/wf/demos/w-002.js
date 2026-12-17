// W-002 취소 자리 대기자 배정 — 취소 1 · 대기 3 · 응답 기한 24시간 → 1순위 거절 → 제안권 회수 → 2순위에게만 제안(응답 대기)
import * as K from '../kit.js';

const WAIT0 = [['가', '2일 10:05'], ['나', '1일 09:10'], ['다', '3일 14:20']];   // 접수 시각이 빠른 순으로 순번을 매긴다
const cur = (s) => s.offers.find((o) => o.st === 'pending');
const next = (s) => s.wait.find((w) => w.st === 'waiting');
const cnt = (s, st) => s.wait.filter((w) => w.st === st).length;
const left = (s, o) => `약 ${Math.ceil((o.exp - s.clock) / 60)}시간`;
function phase(s) {
  if (!s.started) return 'ready'; if (!s.prep) return 'lining'; if (s.dark) return 'unknown'; if (s.rejected) return 'rejected';
  if (cnt(s, 'confirmed')) return 'filled'; if (cur(s)) return 'offered';
  const n = next(s); return !n ? 'empty' : n.contact ? 'review' : 'need';
}
// 지금 나가 있는 제안의 응답을 반영한다: 거절 → 제안권 회수 / 수락 → 자리 확정 / 응답 없음 → 기한까지 대기
function answer(n, c) {
  const o = cur(n); if (!o) return 'none'; const w = n.wait.find((x) => x.rank === o.rank), ans = o.rank === 1 ? c.r1 : 'none';
  if (ans === 'decline') { o.st = w.st = 'declined'; K.log(n, '프로그램', `${o.rank}순위 거절 응답 → 제안 ${o.no} 회수`, '회수', o.no); }
  if (ans === 'accept') { o.st = 'accepted'; w.st = 'confirmed'; n.seatFree = false; K.log(n, '프로그램', `${o.rank}순위 수락 → 좌석 06 확정 · 남은 제안 없음`, '확정', o.no); }
  return ans;
}

export const def = {
  id: 'W-002',
  ask: '1순위가 거절한 뒤 “역시 갈게요” 하고 늦게 답하면, 자리는 누구 것이 될까요?',
  hint: '“취소 1건 접수”를 누르면 좌석 하나가 비고 대기표가 줄을 섭니다.',
  cond0: { r1: 'decline', hours: 24 },
  conds: [
    { key: 'r1', type: 'select', label: '1순위의 응답', options: [['decline', '거절'], ['accept', '수락'], ['none', '응답 없음']] },
    { key: 'hours', type: 'range', label: '응답 기한', min: 12, max: 48, step: 12, unit: '시간' },
  ],
  metrics: [['vacant', '빈자리', '석'], ['pending', '응답 대기', '건'], ['confirmed', '확정', '명'], ['waiting', '순번 대기', '명'], ['offers', '제안 누계', '건'], ['left', '남은 시간', '']],
  actions: [
    { key: 'start', role: 'event', label: '취소 1건 접수' },
    { key: 'expire', role: 'step', label: (s, c) => `응답 없이 ${c.hours}시간 보내기` },
    { key: 'approve', role: 'human', label: (s, c) => `${(next(s) || {}).rank || '다음 '}순위 · 기한 ${c.hours}시간 확인하고 제안 허용`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '순번이 맞지 않아 보류', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '순번을 다시 확인해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 연락처 보완하기' },
    { key: 'lookup', role: 'fix', label: '저장된 제안 번호·만료 시각 조회' },
    { key: 'again', role: 'test', label: '같은 취소 접수 다시 넣기' },
    { key: 'missing', role: 'test', label: '다음 순번의 연락처 비우기' },
    { key: 'unknown', role: 'test', label: '다음 제안 직후 화면 꺼지게 하기' },
    { key: 'edge', role: 'test', label: '거절한 1순위의 늦은 수락 넣기' },
  ],
  script: ['start', 'approve', 'approve'],
  init() {
    const order = WAIT0.map(([id, at]) => at).sort();
    return { started: false, prep: false, lined: false, seatFree: false, rejected: false, dark: false, darkNext: false, dups: 0, inbox: false, offers: [],
      wait: WAIT0.map(([id, at]) => ({ id, at, rank: order.indexOf(at) + 1, contact: '가상 수신함 ' + id, st: 'waiting', late: false })), log: [], clock: 540 };
  },
  can(s, key) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', lookup: p === 'unknown', expire: p === 'offered',
      again: s.started, missing: p === 'review', unknown: p === 'review' && !s.darkNext, edge: s.wait.some((w) => w.rank === 1 && w.st === 'declined' && !w.late) })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = n.seatFree = true; K.log(n, '프로그램', '취소 접수 C-01 · 좌석 06 비움', '접수', 'C-01'); });
      const b = K.step(a, (n) => { n.lined = true; n.wait.sort((x, y) => x.rank - y.rank); K.log(n, '프로그램', `대기 ${n.wait.length}명 접수 시각순 정렬 → 1순위 ${n.wait[0].id}`, '정렬'); });
      const z = K.step(b, (n) => { n.prep = true; K.log(n, '프로그램', '좌석 06 제안권 1장 준비 — 담당자 확인 전 제안 0건', '대기'); });
      return [K.frame(a, '① 좌석 06이 비었어요', '취소 접수 한 건으로 빈자리 1석이 생겼습니다.'),
        K.frame(b, '① 대기표 3장이 순서대로 섰어요', '접수 시각이 빠른 순으로 1·2·3순위를 매깁니다.', [['seat', 'w-나', '빈자리 → 1순위', 'wait']]),
        K.frame(z, '제안권 한 장이 확인 앞에서 멈췄어요', '한 자리에는 제안권이 한 장뿐입니다. 담당자가 순번과 기한을 확인해야 나갑니다.', [['tk', 'gate', '확인 전 제안 0건', 'wait']])];
    }
    if (key === 'approve') {
      const rank = next(s).rank, tag = rank === 1 ? '② ' : rank === 2 ? '③ ' : '';
      const a = K.step(s, (n) => { const w = next(n), no = 'P-' + (n.offers.length + 1); K.log(n, '사람', `${w.rank}순위 ${w.id} · 기한 ${c.hours}시간 확인 → 제안 허용`, '승인');
        w.st = 'offered'; n.offers.push({ no, rank: w.rank, st: 'pending', exp: n.clock + c.hours * 60 + 1 }); K.log(n, '프로그램', `제안 ${no} 저장 · ${w.rank}순위에게만 가상 제안`, '제안', no);
        if (n.darkNext) { n.darkNext = false; n.dark = true; K.log(n, '프로그램', '제안 직후 화면 꺼짐 — 결과를 보지 못함', '미상', no); } });
      if (a.dark) return [K.frame(a, '제안 직후 화면이 꺼졌어요', '제안이 나갔는지 화면으로는 알 수 없습니다. 다시 누르지 말고 저장된 기록부터 봅니다.')];
      const fa = K.frame(a, `${tag}${rank}순위에게만 가상 제안`, `제안권은 ${rank}순위 한 명에게만 갑니다. 남은 시간 ${left(a, cur(a))}, 다른 순번은 그대로 기다립니다.`, [['tk', 'seat', '좌석 06', 'wait']]);
      const b = K.step(a, (n) => { answer(n, c); }), ans = rank === 1 ? c.r1 : 'none';
      if (ans === 'decline') return [fa, K.frame(b, `${tag}${rank}순위 거절 — 제안권을 회수했어요`, `거절 도장이 찍히면 제안 ${a.offers[a.offers.length - 1].no}는 끝납니다. 다음 순번도 담당자 확인 뒤에 나갑니다.`, [['tk', 'gate', '회수 → 다음 확인', 'stop']])];
      if (ans === 'accept') return [fa, K.frame(b, `${rank}순위 수락 — 좌석 06 확정`, '빈자리 0석. 제안권이 좌석에 붙어 더는 누구에게도 가지 않습니다.')];
      return [fa];
    }
    if (key === 'expire') { const a = K.step(s, (n) => { const o = cur(n), w = n.wait.find((x) => x.rank === o.rank); n.clock = o.exp; o.st = w.st = 'expired'; K.log(n, '프로그램', `제안 ${o.no} 기한 ${c.hours}시간 지남 → 회수`, '만료', o.no); });
      return [K.frame(a, `기한 ${c.hours}시간이 지났어요 — 제안권 회수`, next(a) ? `응답이 없으면 기한에 맞춰 회수합니다. 다음은 ${next(a).rank}순위, 담당자 확인을 기다립니다.` : '남은 대기자가 없어 좌석 06은 빈자리로 남습니다.')]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', `${next(n).rank}순위 제안 보류 — 순번 재확인 요청`, '반려'); }), '보류 — 이번 제안은 나가지 않았어요', '대기표와 제안권은 그대로 남습니다. 순번을 다시 확인한 뒤 올립니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '접수 시각으로 순번 재계산 → 다시 확인 요청', '대기'); }), '순번을 다시 계산해 확인 대기', '앞서 한 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.inbox = true; K.log(n, '프로그램', '취소 접수 C-01 다시 들어옴', '접수', 'C-01'); });
      const b = K.step(a, (n) => { n.inbox = false; n.dups++; K.log(n, '프로그램', 'C-01은 이미 처리한 취소 → 중복함 · 빈자리·제안 그대로', '제외', 'C-01'); });
      return [K.frame(a, '같은 취소 접수 C-01이 또 왔어요', '취소 번호가 이미 처리됐는지 먼저 봅니다.'), K.frame(b, '중복함으로 — 빈자리는 늘지 않아요', `제안 누계 ${b.offers.length}건 그대로. 같은 자리에 제안권이 한 장 더 생기지 않습니다.`)];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { const w = next(n); w.contact = ''; K.log(n, '프로그램', `${w.rank}순위 ${w.id} 연락처 빈칸 → 보완 대기(순번 건너뛰지 않음)`, '보류'); }), '다음 순번의 연락처가 비었어요', '연락할 수 없다고 다음 사람에게 넘기지 않습니다. 순번을 지킨 채 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { const w = next(n); w.contact = '가상 수신함 ' + w.id; K.log(n, '사람', `${w.rank}순위 ${w.id} 연락처 보완`, '보완'); }), '연락처를 보완했어요', '같은 순번 그대로 담당자 확인을 기다립니다.')];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.darkNext = true; }), '시험: 다음 제안 직후 화면이 꺼집니다', '제안을 허용한 바로 다음에 화면이 사라집니다.')];
    if (key === 'lookup') {
      const a = K.step(s, (n) => { const o = cur(n); n.dark = false; K.log(n, '프로그램', `저장된 제안 ${o.no} · 만료 ${K.hm(o.exp)} 조회 → ${o.rank}순위 대기 화면 복원(다시 제안 안 함)`, '복원', o.no); });
      const o = cur(a), b = K.step(a, (n) => { answer(n, c); });
      return [K.frame(a, `제안 ${o.no}는 저장돼 있었어요`, `${o.rank}순위 대기 화면을 그대로 되살렸습니다. 남은 시간 ${left(a, o)}, 제안 누계는 ${a.offers.length}건 그대로.`), ...(cur(b) ? [] : [K.frame(b, `${o.rank}순위 응답을 이어서 반영했어요`, '복원한 뒤에 응답을 처리합니다.')])];
    }
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.wait.find((w) => w.rank === 1).late = true; K.log(n, '프로그램', '1순위 늦은 수락 도착 → 제안 P-1은 이미 회수됨 · 반영 안 함', '제외', 'P-1'); }), '1순위의 늦은 수락 — 반영하지 않아요', cur(s) ? `회수한 제안권은 되살아나지 않습니다. ${cur(s).rank}순위 제안이 그대로 유지되고 확정은 0명입니다.` : '회수한 제안권은 되살아나지 않습니다. 순번은 그대로입니다.')];
    return [];
  },
  facts(s) {
    const o = cur(s);
    return { vacant: s.started && s.seatFree ? 1 : 0, offers: s.offers.length, offers2: s.offers.filter((x) => x.rank === 2).length, pending: o ? 1 : 0, offerTo: o ? o.rank : 0, confirmed: cnt(s, 'confirmed'),
      waiting: cnt(s, 'waiting'), hold: next(s) && !next(s).contact ? 1 : 0, late: s.wait.filter((w) => w.late).length, dup: s.dups, left: o && !s.dark ? left(s, o) : '-', phase: phase(s) };
  },
  observe(s) {
    const p = phase(s), o = cur(s);
    if (p === 'ready') return '취소 접수 전입니다. 좌석 여섯 개가 모두 차 있고 대기자는 세 명입니다.';
    if (p === 'unknown') return '화면이 꺼져 제안 결과를 알 수 없습니다. 저장된 제안 기록을 조회해야 합니다.';
    if (p === 'filled') return `좌석 06 확정 1명. 빈자리 0석, 제안 누계 ${s.offers.length}건.`;
    if (p === 'offered') return `${o.rank}순위 응답 대기 1건, 남은 시간 ${left(s, o)}. 확정 0명, 순번 대기 ${cnt(s, 'waiting')}명.`;
    return `빈자리 1석, 제안 누계 ${s.offers.length}건, 순번 대기 ${cnt(s, 'waiting')}명. ${p === 'need' ? '연락처 보완을 기다립니다.' : p === 'rejected' ? '보류되어 제안이 나가지 않았습니다.' : p === 'empty' ? '남은 대기자가 없습니다.' : '담당자 확인을 기다립니다.'}`;
  },
  render(s, c) {
    const p = phase(s), o = cur(s), shown = o && !s.dark, win = s.wait.find((w) => w.st === 'confirmed');
    const ticket = (sub, tone) => K.tag({ fid: 'tk', text: '제안권', sub, tone });
    const ST = { waiting: ['대기', 'info'], offered: ['제안 받음', 'wait'], declined: ['거절', 'bad'], expired: ['기한 지남', 'dim'], confirmed: ['확정', 'ok'] };
    const seats = ['01', '02', '03', '04', '05'].map((n) => K.tag({ text: n, sub: '수강 중', tone: 'dim' })).join('') + (!s.started ? K.tag({ fid: 'cx', text: '06', sub: '수강생 06' })
      : K.tag({ ln: 'seat', text: '06', sub: win ? `대기 ${win.id} 확정` : '빈자리', tone: win ? 'ok' : 'wait' }) + (win ? ticket('좌석에 고정', 'ok') : ''));
    const cancel = K.doc({ fid: 'cdoc', small: true, title: '취소 접수', tag: 'C-01', lines: [['좌석', '06'], ['수강생', '수강생 06']] });
    const colA = K.rowsOf(K.clock(`${Math.floor(s.clock / 1440) + 1}일째 ${K.hm(s.clock)}`, shown ? `제안 ${o.no} 만료까지 ${left(s, o)}` : `응답 기한 ${c.hours}시간`),
      K.tray(s.started ? '취소 처리함' : '도착할 취소 접수', cancel + (s.started ? K.tag({ fid: 'cx', text: '수강생 06', sub: '취소됨', tone: 'dim' }) : '') + (s.inbox ? K.doc({ fid: 'cdup', small: true, title: '취소 접수', tag: 'C-01 또 옴', tone: 'stop', lines: [['좌석', '06']] }) : ''), { row: true }),
      K.tray('강의실 좌석', seats, { count: s.started && s.seatFree ? 1 : 0, unit: '석 비어 있음', row: true }));
    const line = !s.lined ? K.tray('대기 접수 3장', s.wait.map((w) => K.tag({ fid: 'w-' + w.id, text: '대기 ' + w.id, sub: '접수 ' + w.at })).join(''), { count: s.wait.length, unit: '장', row: true })
      : K.table({ cap: '대기 순번표 (접수 시각순)', cols: ['순번', '대기자', '상태'], rows: s.wait.map((w) => ({ fid: 'w-' + w.id, tone: ST[w.st][1] === 'info' ? '' : ST[w.st][1],
        cells: [String(w.rank), K.h(`대기 ${K.esc(w.id)}<br><small>접수 ${K.esc(w.at)}</small>`), K.h(K.chip(ST[w.st][0], ST[w.st][1]) + (w.contact ? '' : ' ' + K.chip('연락처 빈칸', 'stop')) + (w.late ? ' ' + K.chip('늦은 수락 · 반영 안 함', 'dim') : '') + (shown && o.rank === w.rank ? ' ' + ticket('남은 ' + left(s, o), 'wait') : ''))] })) });
    const G = { ready: ['off'], lining: ['off'], review: ['wait', next(s) && `${next(s).rank}순위 · 기한 ${c.hours}시간 확인 뒤 제안`], need: ['wait', '연락처 보완 뒤 확인'], rejected: ['no', '보류 — 이번 제안은 나가지 않음'],
      offered: ['ok', `${o ? o.rank : ''}순위 제안 허용됨 · 응답 기다리는 중`], filled: ['ok', '자리 확정 — 더 제안하지 않음'], unknown: ['wait', '화면 복원 전 — 다시 제안하지 않음'], empty: ['off', '남은 대기자 없음']}[p];
    const held = s.prep && !shown && !win && !s.dark;
    const colC = K.rowsOf(K.gate({ state: G[0], label: G[1] }),
      K.tray('제안권 보관 (좌석 06 · 한 장)', held ? ticket(s.offers.length ? '회수됨' : '확인 대기', s.offers.length ? 'stop' : 'wait') : '', { empty: s.dark ? '알 수 없음' : s.prep ? '나가 있음' : '아직 없음' }),
      s.dark ? K.note('화면이 꺼졌어요. 제안이 나갔는지 알 수 없으니 다시 누르지 말고 기록을 조회합니다.', 'stop')
        : K.table({ cap: '저장된 제안 기록', cols: ['번호', '순번', '결과'], empty: '아직 제안 없음', rows: s.offers.map((x) => ({ cells: [x.no, x.rank + '순위', K.h(K.chip({ pending: '응답 대기', declined: '거절·회수', expired: '만료·회수', accepted: '수락·확정' }[x.st], { pending: 'wait', declined: 'bad', expired: 'dim', accepted: 'ok' }[x.st]))] })) }),
      s.dups ? K.tray('중복함', K.doc({ small: true, title: '취소 접수', tag: '중복', tone: 'dim', lines: [['번호', 'C-01'], ['다시 온 횟수', s.dups + '번']] }), { count: s.dups, tone: 'dim' }) : '',
      s.darkNext ? K.note('시험 중: 다음 제안 직후 화면이 꺼집니다.', 'stop') : '');
    return K.cols(colA, line, colC);
  },
  manual(c) {
    const n = c.r1 === 'decline' ? 2 : 1;
    return { before: [{ n: 1, what: '취소 연락을 받고 좌석표 고치기' }, { n, what: '대기 명단을 다시 찾아 순번 세기' }, { n, what: '제안 연락을 한 명씩 쓰기' }, { n, what: '응답 기한을 달력에 적고 챙기기' }], after: [{ n, what: '순번과 기한을 보고 제안 허용' }],
      note: '교육용 가정: 순번 계산·제안권 회수·기한 계산은 프로그램이 하고, 사람은 제안이 나갈 때마다 순번과 기한을 한 번 확인합니다.' };
  },
};
