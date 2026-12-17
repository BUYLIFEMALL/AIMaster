// W-022 회의 후속 업무 배정 — 회의록 결정 문장 2개 → 업무 카드 2장(담당·기한·근거 줄) → 참석자 확인 → 지정 1 · 담당 확인 1
import * as K from '../kit.js';

const EXTRA = { assign: '인쇄는 B 담당.', suggest: 'B가 맡으면 어떨까요?' };
const linesOf = (s, c) => ['다음 주 행사 준비 상황을 이야기했다.', s.noDue ? 'A가 장소 예약을 하기로 했다.' : 'A가 금요일까지 장소 예약을 하기로 했다.', '목요일까지 자료 인쇄를 마치기로 했다.', ...(EXTRA[c.extra] ? [EXTRA[c.extra]] : [])];
// 순수 계산(프로그램): 결정 카드마다 담당·기한·근거 줄을 잇는다. 회의록에 없는 값은 비워 둔다(물음으로 끝난 제안은 담당으로 쓰지 않는다).
function cards(s, c) {
  return [{ id: 'T1', what: '장소 예약', who: 'A', due: s.noDue ? (s.dueFilled ? '금요일' : null) : '금요일', line: 2 }, { id: 'T2', what: '자료 인쇄', who: c.extra === 'assign' ? 'B' : null, due: '목요일', line: 3 }]
    .map((k) => ({ ...k, st: s.st[k.id] })).filter((k) => k.st);
}
const full = (k) => !!(k.who && k.due);
const of = (s, c, st) => cards(s, c).filter((k) => k.st === st);
function phase(s, c) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; if (s.rejected) return 'rejected'; return of(s, c, 'new').length ? 'review' : of(s, c, 'fail').length ? 'broken' : 'done'; }

export const def = {
  id: 'W-022',
  ask: '회의에서 담당을 정하지 않은 일, 업무표에는 누구 이름이 적힐까요?',
  hint: '“회의 끝내기”를 누르면 회의록에서 결정 문장을 찾습니다.',
  cond0: { extra: 'none' },
  conds: [{ key: 'extra', type: 'select', label: '회의록에 더 적힌 한 줄', options: [['none', '없음'], ['assign', '“인쇄는 B 담당”'], ['suggest', '“B가 맡으면 어떨까요?”']] }],
  metrics: [['cards', '업무 카드', '장'], ['rows', '후속 업무표', '행'], ['assigned', '담당 지정', '건'], ['undecided', '담당 미정', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '회의 끝내기 (회의록 접수)' },
    { key: 'approve', role: 'human', label: '참석자: 결정·담당 맞는지 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '실제 결정과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원문과 다시 맞춰 검토 올리기' },
    { key: 'fill', role: 'fix', label: '참석자에게 물은 예약 기한 넣기' },
    { key: 'retry', role: 'fix', label: '끊긴 결정만 원문에서 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 회의록 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '예약 결정에서 기한 문구 빼기' },
    { key: 'fail', role: 'test', label: '인쇄 결정 추출을 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: {}, reads: { T1: 0, T2: 0 }, noDue: false, dueFilled: false, rejected: false, failNext: false, dup: 0, log: [], clock: 15 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noDue && !s.dueFilled, retry: s.stage >= 3 && of(s, c, 'fail').length > 0,
      again: s.stage >= 3, missing: p === 'review' && !s.noDue && s.st.T1 === 'new', fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = { T1: 'new', T2: n.failNext ? 'fail' : 'new' }; n.reads.T1 = 1; n.reads.T2 = 1; n.failNext = false;
        K.log(n, '프로그램', `회의 종료 — 회의록 ${linesOf(n, c).length}줄 접수`, '접수'); K.log(n, 'AI', `결정 문장 ${of(n, c, 'new').length}개를 찾아 업무 카드로 제안`, '제안');
        if (n.st.T2 === 'fail') K.log(n, 'AI', '3번째 줄 결정 추출 끊김 → 카드 만들지 않음', '실패', 'T2'); });
      const b = K.step(a, (n) => { n.stage = 2; const un = of(n, c, 'new').filter((k) => !k.who); K.log(n, '프로그램', `카드마다 담당·기한·근거 줄 연결${un.length ? ` · ${un.map((k) => k.what).join('·')} 담당은 미정으로 표시` : ''}`, '연결');
        if (c.extra === 'suggest') K.log(n, '프로그램', '4번째 줄은 물음으로 끝난 제안 → 담당으로 쓰지 않음', '구분'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `업무 카드 ${of(n, c, 'new').length}장 참석자 확인 대기`, '대기'); });
      const nw = of(b, c, 'new'), un = nw.filter((k) => !k.who);
      return [
        K.frame(a, `① 회의록에서 결정 문장 ${of(a, c, 'new').length}개를 찾아 카드로 옮겼어요`, a.st.T2 === 'fail' ? 'AI가 3번째 줄을 읽다 끊겼습니다. 그 결정은 카드를 만들지 않고 남겨 둡니다.' : 'AI는 “하기로 했다”처럼 결정으로 끝난 문장만 제안합니다. 원문 줄 번호가 카드에 남습니다.', of(a, c, 'new').map((k) => ['m-' + k.id, 't-' + k.id, '원문 → 카드', 'ai'])),
        K.frame(b, un.length ? `② 이름과 기한이 붙고, ${un[0].what} 담당 칸엔 물음표` : '② 카드마다 이름과 기한이 붙었어요', c.extra === 'suggest' ? '“B가 맡으면 어떨까요?”는 결정이 아니라 제안입니다. 담당 칸은 미정으로 둡니다.' : un.length ? '회의록에 담당이 없으면 지어내지 않고 미정으로 둡니다.' : '담당과 기한 모두 회의록 줄에서 찾았습니다.'),
        K.frame(z, '참석자 확인 앞에서 멈췄어요', '실제로 그렇게 정했는지, 담당이 맡기로 했는지는 참석자가 확인합니다.', nw.slice(0, 1).map((k) => ['t-' + k.id, 'gate', '확인 전 업무표 0행', 'wait'])),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { for (const k of of(n, c, 'new')) n.st[k.id] = 'ok'; const ok = of(n, c, 'ok'); K.log(n, '사람', `참석자 확인 → 지정 ${ok.filter(full).length}건 · 확인 필요 ${ok.filter((k) => !full(k)).length}건`, '확인'); });
      const ok = of(a, c, 'ok'), ask = ok.filter((k) => !full(k));
      return [K.frame(a, ask.length ? `③ ${ok.filter(full).map((k) => k.what).join('·') || '지정 0건'}은 지정 칸, ${ask.map((k) => k.what).join('·')}는 확인 칸으로` : '③ 카드가 모두 지정 칸으로 갔어요', ask.length ? '빈칸이 있는 카드는 확인 요청으로 남깁니다. 확인된 카드는 잠가서 다시 만들지 않습니다.' : '담당과 기한이 모두 회의록에 있었습니다. 실제 알림 발송은 0건입니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '실제 결정과 다르다고 판단 → 반려', '반려'); }), '반려 — 업무표에 올라간 카드 0장', '카드 초안과 회의록 원문은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '회의록 줄 번호와 카드를 다시 맞춤 → 참석자 확인 재요청', '대기'); }), '다시 참석자 확인 대기', '반려 전 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 회의록 다시 접수 → 줄 번호가 같아 새 카드 0장', '제외'); }), '같은 회의록이 또 들어왔어요', `업무 카드는 ${cards(s, c).filter((k) => k.st !== 'fail').length}장 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDue = true; K.log(n, 'AI', '2번째 줄에서 기한 못 찾음 → 빈칸으로 둠', '제안', 'T1'); K.log(n, '프로그램', '장소 예약 기한 미정 표시', '보류', 'T1'); }), '예약 결정에 기한이 안 적혀 있어요', '“금요일쯤이겠지”라고 채우지 않습니다. 기한 칸에 물음표를 남깁니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.dueFilled = true; K.log(n, '사람', '참석자에게 확인한 예약 기한 “금요일” 입력', '보완', 'T1'); }), '참석자가 알려 준 기한을 넣었어요', '사람이 확인해 넣은 값입니다. 회의록 원문은 그대로 둡니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 인쇄 결정 추출이 끊깁니다', '회의를 끝내면 카드가 한 장만 만들어집니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.st.T2 = 'new'; n.reads.T2++; n.rejected = false; K.log(n, 'AI', '끊긴 결정만 회의록 3번째 줄에서 다시 읽음', '제안', 'T2'); K.log(n, '프로그램', `확인된 카드 ${of(n, c, 'ok').length}장은 잠금 — 다시 만들지 않음`, '복구'); });
      return [K.frame(a, '끊긴 결정만 원문 위치에서 다시 읽었어요', `이미 확인된 카드 ${of(a, c, 'ok').length}장은 잠겨 있어 그대로입니다. 새 카드만 참석자 확인을 받습니다.`, [['m-T2', 't-T2', '3번째 줄 → 카드', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const cs = cards(s, c).filter((k) => k.st !== 'fail'), ok = cs.filter((k) => k.st === 'ok'), p = phase(s, c);
    return { cards: cs.length, rows: ok.length, assigned: ok.filter(full).length, undecided: s.stage >= 2 ? cs.filter((k) => !k.who).length : 0, noDue: s.stage >= 2 ? cs.filter((k) => !k.due).length : 0, suggestions: s.started && c.extra === 'suggest' ? 1 : 0,
      locked: ok.length, extractFail: of(s, c, 'fail').length, readsT1: s.reads.T1, phase: p, status: { ready: '-', prep: '정리 중', review: '참석자 확인 대기', rejected: '반려', broken: '추출 재시도 필요', done: ok.some((k) => !full(k)) ? '확인 요청 남음' : '업무표 완성' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '회의가 끝나기 전입니다.';
    return `업무 카드 ${f.cards}장, 후속 업무표 ${f.rows}행, 담당 지정 ${f.assigned}건, 담당 미정 ${f.undecided}건${f.noDue ? `, 기한 미정 ${f.noDue}건` : ''}. ${f.status}.`;
  },
  render(s, c) {
    const p = phase(s, c), cs = cards(s, c), L = linesOf(s, c);
    const marks = (i) => { const m = []; if (!s.started) return m;
      if (i === 1) m.push({ text: '장소 예약', fid: 'm-T1' }); if (i === 2 && s.st.T2 !== 'fail') m.push({ text: '자료 인쇄', fid: 'm-T2' });
      if (s.stage >= 2) { if (i === 1) m.push({ text: 'A가', tone: 'ok' }, { text: '금요일까지', tone: 'ok' }); if (i === 2 && s.st.T2 !== 'fail') m.push({ text: '목요일까지', tone: 'ok' }); if (i === 3) m.push(c.extra === 'assign' ? { text: 'B 담당', tone: 'ok' } : { text: L[3], tone: 'stop' }); }
      return m; };
    const minutes = K.tray('회의록 원문', L.map((t, i) => K.bubble({ who: 'cust', name: `${i + 1}번째 줄`, html: K.mark(t, marks(i)) })).join('') + (s.stage >= 2 && c.extra === 'suggest' ? K.note('4번째 줄: 제안 — 결정 아님', 'stop') : '') + (s.dup ? K.note(`같은 회의록 ${s.dup}번 더 접수 → 새 카드 0장`) : ''), { count: L.length, unit: '줄' });
    const card = (k) => K.doc({ fid: 't-' + k.id, small: true, title: k.what, tag: k.st === 'ok' ? (full(k) ? '확인됨 · 잠금' : '미정 · 확인 요청') : '제안', tone: k.st === 'ok' ? (full(k) ? 'ok' : 'stop') : 'ai',
      lines: [...(s.stage >= 2 ? [['담당', k.who || '? 미정', k.who ? '' : 'miss'], ['기한', k.due || '? 미정', k.due ? '' : 'miss']] : []), ['근거', `회의록 ${k.line}번째 줄`]], foot: k.id === 'T1' && s.dueFilled ? '기한은 사람이 확인해 넣음' : '' });
    const nw = cs.filter((k) => k.st === 'new'), ok = cs.filter((k) => k.st === 'ok');
    const mid = !s.started ? K.tray('업무 카드', '', { empty: '회의 종료 전 — 카드 없음' }) : K.aiBox('결정 문장 → 업무 카드 제안', K.tray('확인 전 카드', nw.map(card).join(''), { count: nw.length, unit: '장', empty: '확인 기다리는 카드 없음' }) + (cs.some((k) => k.st === 'fail') ? K.note('3번째 줄: 추출 끊김 — 이 결정만 다시 읽어야 함', 'bad') : ''));
    const g = K.gate({ who: '참석자', state: { ready: 'off', prep: 'off', review: 'wait', rejected: 'no', broken: ok.length ? 'ok' : 'off', done: 'ok' }[p], label: { review: '실제 결정인지, 담당이 맡기로 했는지 확인', rejected: '반려 — 업무표에 올라간 카드 0장', broken: '끊긴 결정을 다시 읽은 뒤 확인', done: '확인됨 · 실제 알림 발송 0건' }[p] });
    return K.cols(minutes, K.rowsOf(mid, s.failNext ? K.note('시험 중: 인쇄 결정 추출 끊김', 'stop') : ''), K.rowsOf(g,
      K.tray('후속 업무표 · 지정 칸', ok.filter(full).map(card).join(''), { count: ok.filter(full).length, tone: ok.filter(full).length ? 'ok' : '', empty: '아직 없음' }),
      K.tray('후속 업무표 · 담당 확인 칸', ok.filter((k) => !full(k)).map(card).join(''), { count: ok.filter((k) => !full(k)).length, tone: ok.some((k) => !full(k)) ? 'stop' : '', empty: '확인 요청 없음' })));
  },
  manual(c) { const ask = c.extra === 'assign' ? 0 : 1; return { before: [{ n: 1, what: '회의록을 처음부터 다시 읽기' }, { n: 2, what: '결정 문장을 업무표에 옮겨 적기' }, { n: 2, what: '담당과 기한을 찾아 적기' }, { n: 1, what: '빠진 담당이 없는지 훑어보기' }], after: [{ n: 1, what: '카드와 원문 줄을 보고 참석자 확인' }, ...(ask ? [{ n: 1, what: '미정인 인쇄 담당 정하기' }] : [])],
    note: '교육용 가정: 결정 문장 찾기는 AI가 제안하고, 담당·기한·근거 줄 연결은 프로그램이 합니다. 사람은 실제 결정인지 한 번 확인하고, 미정 담당만 따로 정합니다.' }; },
};
