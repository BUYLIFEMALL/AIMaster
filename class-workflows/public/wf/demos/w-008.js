// W-008 과제 미제출자 안내 — 마감 18:00 미제출 5명 → 발송 직전 재조회에서 2명 제출 → 카드 2장 회수 → 승인 → 가상 안내 3통
import * as K from '../kit.js';

const IDS = ['11', '12', '13', '14', '15'], DEADLINE = 18 * 60, RECHECK = DEADLINE + 30;
const of = (s, st) => s.cards.filter((x) => x.st === st);
const fileOf = (s, id) => s.files.find((f) => f.id === id);
// 순수 계산: 아직 보내지 않은 카드를 최신 제출 내역과 다시 맞춘다. 제출 인정 → 회수 / 제출 시각 빈칸 → 확인 대기 / 그 밖 → 안내 대상
function refresh(s, c) {
  for (const x of s.cards) { if (x.st === 'sent') continue; const f = fileOf(s, x.id); x.st = !f || !c.accept ? 'card' : f.at == null ? 'hold' : 'recalled'; }
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.rejected ? 'rejected' : s.stopped ? 'stopped' : of(s, 'card').length ? 'review' : of(s, 'hold').length ? 'need' : of(s, 'sent').length ? 'done' : 'clean';

export const def = {
  id: 'W-008',
  ask: '마감 때 뽑아 둔 미제출 명단으로 30분 뒤에 안내를 보내면, 그 사이에 낸 사람은 어떻게 될까요?',
  hint: '“제출 마감 18:00 되기”를 누르면 미제출자 5명의 안내 카드가 만들어집니다.',
  cond0: { lateN: 2, accept: true },
  conds: [
    { key: 'lateN', type: 'range', label: '발송 직전까지 추가로 낸 사람', min: 0, max: 5, step: 1, unit: '명' },
    { key: 'accept', type: 'toggle', label: '마감 뒤 제출도 발송 직전까지 인정' },
  ],
  metrics: [['initial', '마감 때 미제출', '명'], ['excluded', '안내 제외', '명'], ['targets', '최종 안내 대상', '명'], ['sent', '가상 안내', '건'], ['hold', '확인 대기', '명'], ['held', '승인 보류', '번']],
  actions: [
    { key: 'start', role: 'event', label: '제출 마감 18:00 되기' },
    { key: 'approve', role: 'human', label: (s) => `최신 명단 ${of(s, 'card').length}명 확인하고 안내 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '제출 인정 시점이 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '제출 내역을 다시 읽어 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 제출 시각 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '최신 제출 기록 재조회 뒤 남은 사람만 안내' },
    { key: 'again', role: 'test', label: '같은 마감 처리 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: '새 제출 파일 하나의 제출 시각 비우기' },
    { key: 'fail', role: 'test', label: '1통 보낸 뒤 제출 조회 실패시키기' },
    { key: 'edge', role: 'test', label: '승인 뒤 전송 직전에 1명 더 제출시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, rejected: false, stopped: false, failNext: false, edgeNext: false, rerun: false, runs: 0, held: 0, cards: [], files: [], log: [], clock: DEADLINE - 2 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && of(s, 'hold').length > 0, retry: p === 'stopped', again: of(s, 'sent').length > 0 && !s.rerun && p !== 'stopped',
      missing: p === 'review' && c.accept && s.files.length > 0 && s.files.every((f) => f.at != null), fail: p === 'review' && !s.failNext, edge: p === 'review' && !s.edgeNext && c.accept })[key];
  },
  apply(s, key, c) {
    const send = (n) => { let k = 0; for (const x of of(n, 'card')) { if (n.failNext && k >= 1) { n.stopped = true; n.failNext = false; K.log(n, '프로그램', `${x.id} 발송 직전 제출 조회 실패 → 발송 멈춤`, '실패', x.id); return; }
      x.st = 'sent'; x.tries++; k++; K.log(n, '프로그램', `${x.id} 미제출 확인 → 가상 안내 1통`, '성공', x.id); } n.failNext = false; };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.clock = DEADLINE - 1; n.cards = IDS.map((id) => ({ id, st: 'card', tries: 0 })); K.log(n, '프로그램', `제출 마감 — 미제출 ${IDS.length}명 안내 카드 생성`, '시작'); });
      const b = K.step(a, (n) => { n.stage = 2; n.clock = RECHECK - 1; n.files = IDS.slice(0, c.lateN).map((id, i) => ({ id, at: DEADLINE + 8 + i * 5 })); refresh(n, c);
        K.log(n, '프로그램', `발송 직전 제출 내역 재조회 → 새 제출 ${n.files.length}건${c.accept ? ` · 카드 ${of(n, 'recalled').length}장 회수` : ' · 마감 뒤 제출은 인정 안 함'}`, '대조'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `최신 명단 ${of(n, 'card').length}명 승인 대기 — 발송 멈춤`, '대기'); });
      const rec = of(b, 'recalled');
      return [K.frame(a, '① 마감 18:00, 미제출 5명의 안내 카드', '이 시각의 명단은 “초안”입니다. 바로 보내지 않습니다.', [['clock', 'q', '마감 시각', 'info']]),
        K.frame(b, rec.length ? `② 새 제출 파일 ${b.files.length}개가 카드 ${rec.length}장을 회수했어요` : b.files.length ? '② 새 제출이 있지만 인정하지 않는 기준이에요' : '② 새로 낸 사람이 없어요', rec.length ? `${rec.map((x) => x.id).join('·')}번은 그사이 과제를 냈습니다. 발송 직전의 제출 시각을 다시 읽어 대상에서 뺍니다.` : '발송 직전에 제출 내역을 한 번 더 읽었습니다.', rec.map((x) => ['f-' + x.id, 'c-' + x.id, '제출 → 회수', 'ok'])),
        of(z, 'card').length ? K.frame(z, `남은 카드 ${of(z, 'card').length}장이 승인 앞에서 멈췄어요`, '담당자가 제출 인정 시점과 최신 명단을 확인해야 나갑니다.', [['q', 'gate', '승인 전 발송 0건', 'wait']]) : K.frame(z, '안내할 사람이 없어요 — 보낼 카드 0장', '모두 발송 전에 냈습니다. 승인받을 것도, 보낼 것도 없습니다.')];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `제출 인정 시점 · 최신 명단 ${of(n, 'card').length}명 확인 → 승인`, '승인'); });
      if (s.edgeNext) { const who = of(s, 'card')[0].id, b = K.step(a, (n) => { n.edgeNext = false; n.clock += 2; n.files.push({ id: who, at: n.clock }); refresh(n, c); n.held++; K.log(n, '프로그램', `전송 직전 재조회: ${who} 제출 확인 → 승인한 명단과 달라짐 · 승인 보류`, '보류', who); });
        return [K.frame(a, '승인 — 그런데 전송 직전에 한 번 더 봅니다', '승인한 명단과 지금 제출 내역이 같은지 확인합니다.'), K.frame(b, `${who}번이 방금 냈어요 — 기존 승인 보류`, `승인한 명단과 달라졌으므로 한 통도 보내지 않았습니다. ${of(b, 'card').length}명으로 다시 확인받습니다.`, [['f-' + who, 'c-' + who, '제출 → 회수', 'ok']])]; }
      const b = K.step(a, send);
      return [K.frame(a, '승인 — 관문이 열렸어요', '보내기 바로 전에도 한 명씩 제출 여부를 다시 봅니다.'), K.frame(b, b.stopped ? `${of(b, 'sent').length}통 보낸 뒤 제출 조회가 끊겼어요 — 발송 멈춤` : `③ 남은 가상 문자 ${of(b, 'sent').length}통만 나갔어요`, b.stopped ? '제출 여부를 확인하지 못한 사람에게는 보내지 않습니다.' : `이미 낸 ${of(b, 'recalled').length}명에게는 독촉이 가지 않았습니다. 실제 전송은 0건입니다.`)];
    }
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.stopped = false; refresh(n, c); K.log(n, '프로그램', `최신 제출 기록 재조회 성공 · 이미 안내한 ${of(n, 'sent').map((x) => x.id).join('·')} 제외`, '조회'); });
      const b = K.step(a, send);
      return [K.frame(a, '제출 기록을 다시 읽었어요', `이미 안내한 ${of(a, 'sent').length}명은 대상에서 빼고, 남은 ${of(a, 'card').length}명만 봅니다.`), K.frame(b, `남은 사람에게만 안내 — 모두 ${of(b, 'sent').length}통`, '한 사람에게 두 번 가지 않았습니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '제출 인정 시점 재확인 필요 — 반려', '반려'); }), '반려 — 나간 안내는 0통', '안내 카드와 제출 파일은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; refresh(n, c); K.log(n, '프로그램', `제출 내역 다시 읽음 → 최신 명단 ${of(n, 'card').length}명으로 다시 승인 요청`, '대기'); }), '최신 명단으로 다시 승인 대기', '반려 전 승인은 다시 쓰지 않습니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.rerun = true; K.log(n, '프로그램', '같은 마감 처리 다시 요청됨', '접수'); });
      const b = K.step(a, (n) => { n.rerun = false; n.runs++; K.log(n, '프로그램', `이미 안내한 ${of(n, 'sent').map((x) => x.id).join('·')} 제외 → 새로 보낼 0통`, '제외'); });
      return [K.frame(a, '같은 마감 처리가 한 번 더 들어왔어요', '이미 안내한 사람인지 먼저 봅니다.'), K.frame(b, '새로 보낼 사람 0명', `가상 안내는 ${of(b, 'sent').length}건 그대로입니다.`)];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { const f = n.files[n.files.length - 1]; f.at = null; refresh(n, c); K.log(n, '프로그램', `${f.id} 파일 제출 시각 빈칸 → 확인 대기(제출로도 미제출로도 보지 않음)`, '보류', f.id); }), '새 파일의 제출 시각이 비었어요', '기한 안에 냈는지 알 수 없습니다. 낸 것으로 넘기지도, 독촉을 보내지도 않고 확인을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { const f = n.files.find((x) => x.at == null); f.at = DEADLINE + 20; refresh(n, c); K.log(n, '사람', `${f.id} 제출 시각 ${K.hm(f.at)} 확인`, '보완', f.id); }), '제출 시각을 확인했어요', '발송 전에 낸 것이 확인되어 안내 대상에서 뺍니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 1통을 보낸 뒤 제출 조회가 실패합니다', '승인하면 발송이 중간에 멈춥니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.edgeNext = true; }), '시험: 승인 뒤 전송 직전에 1명이 더 냅니다', '승인한 명단과 실제가 달라집니다.')];
    return [];
  },
  facts(s) {
    return { initial: s.cards.length, excluded: of(s, 'recalled').length, targets: of(s, 'card').length + of(s, 'sent').length, sent: of(s, 'sent').length, hold: of(s, 'hold').length, held: s.held,
      tries: s.cards.reduce((t, x) => t + x.tries, 0), phase: phase(s) };
  },
  observe(s) {
    const f = def.facts(s), p = f.phase;
    if (p === 'ready') return '제출 마감 전입니다.';
    if (s.stage < 2) return `마감 때 미제출 ${f.initial}명의 안내 카드를 만들었습니다.`;
    return `마감 때 미제출 ${f.initial}명 중 안내 제외 ${f.excluded}명, 최종 대상 ${f.targets}명, 가상 안내 ${f.sent}건${f.hold ? `, 확인 대기 ${f.hold}명` : ''}. ${{ prep: '', review: '승인을 기다립니다.', rejected: '반려되었습니다.', stopped: '제출 조회 실패로 발송이 멈췄습니다.', need: '제출 시각 확인을 기다립니다.', done: '', clean: '보낼 안내가 없습니다.' }[p]}`.trim();
  },
  render(s, c) {
    const p = phase(s), ST = { card: ['안내 대상', 'wait'], recalled: ['제외', 'dim'], hold: ['확인 대기', 'stop'], sent: ['안내함', 'ok'] };
    const card = (x, tone, sub) => K.env({ fid: 'c-' + x.id, to: x.id, tone, sub });
    const colA = K.rowsOf(K.clock(K.hm(s.started ? Math.max(s.clock, DEADLINE) : s.clock), !s.started ? '마감 18:00 전' : s.stage < 2 ? '제출 마감' : '발송 직전 다시 조회'),
      K.table({ cap: '미제출 명단 (마감 18:00 기준)', cols: ['번호', '그 뒤 제출', '안내'], empty: '마감 전 — 명단 없음', rows: s.cards.map((x) => { const f = fileOf(s, x.id);
        return { ln: 'r-' + x.id, tone: ST[x.st][1] === 'ok' ? '' : ST[x.st][1], cells: [x.id, !f ? '없음' : f.at == null ? '시각 빈칸' : K.hm(f.at) + (c.accept ? '' : ' · 인정 안 함'), K.h(K.chip(ST[x.st][0], ST[x.st][1]))] }; }) }));
    const colB = K.rowsOf(K.tray('새 제출 파일', s.files.map((f) => K.file({ fid: 'f-' + f.id, name: `과제_${f.id}.pdf`, meta: f.at == null ? '제출 시각 빈칸' : K.hm(f.at) + ' 제출', tone: f.at == null ? 'stop' : c.accept ? 'ok' : 'dim', tag: f.at == null ? '확인 필요' : c.accept ? '' : '인정 안 함' })).join(''), { count: s.files.length, unit: '개', empty: s.stage >= 2 ? '새 제출 없음' : '아직 조회 전' }),
      K.tray('회수한 안내 카드', of(s, 'recalled').map((x) => card(x, '', '제출함')).join(''), { count: of(s, 'recalled').length, unit: '장', tone: 'dim', row: true, empty: '회수한 카드 없음' }),
      of(s, 'hold').length ? K.tray('확인 대기', of(s, 'hold').map((x) => card(x, 'stop', '시각 빈칸')).join(''), { count: of(s, 'hold').length, unit: '장', tone: 'stop', row: true }) : '');
    const colC = K.rowsOf(K.tray('안내 카드 대기열', of(s, 'card').map((x) => card(x, p === 'stopped' ? 'bad' : p === 'rejected' ? 'stop' : 'wait', p === 'stopped' ? '조회 실패' : '미제출')).join(''), { id: 'q', count: of(s, 'card').length, unit: '장', row: true, empty: s.started ? '보낼 카드 없음' : '마감 전' }),
      K.gate({ state: { ready: 'off', prep: 'off', review: 'wait', need: 'wait', rejected: 'no', stopped: 'ok', done: 'ok', clean: 'off' }[p], label: { clean: '안내 대상 0명 — 승인할 것 없음', review: s.held ? `명단이 바뀌어 ${of(s, 'card').length}명으로 다시 확인` : '제출 인정 시점·최신 명단 확인 뒤 승인', need: '제출 시각 확인 뒤 다시 계산', rejected: '반려 — 나간 안내 0통', stopped: '승인됨 — 조회 실패로 발송 멈춤', done: '승인됨 · 실제 전송 0건(가상)' }[p] }),
      K.tray('가상 수신함', of(s, 'sent').map((x) => card(x, 'ok', '도착')).join(''), { count: of(s, 'sent').length, unit: '통', row: true, tone: of(s, 'sent').length ? 'ok' : '', empty: '도착한 안내 없음' }),
      s.runs ? K.note(`같은 처리 ${s.runs}번 더 들어옴 — 이미 안내한 사람 제외, 새 발송 0통`, 'info') : '', s.rerun ? K.note('같은 마감 처리 요청 도착 — 발송 기록 확인 중', 'wait') : '',
      s.failNext || s.edgeNext ? K.note(`시험 중: ${[s.failNext && '1통 뒤 제출 조회 실패', s.edgeNext && '승인 뒤 1명 추가 제출'].filter(Boolean).join(', ')}`, 'stop') : '');
    return K.cols(colA, colB, colC);
  },
  manual(c) {
    const n = 5 - (c.accept ? c.lateN : 0);
    return { before: [{ n: 1, what: '마감 때 미제출 명단 뽑기' }, { n: 5, what: '보내기 전 한 명씩 제출함을 다시 열어 보기' }, { n: Math.max(n, 1), what: '독촉 문자를 한 통씩 쓰기' }], after: n ? [{ n: 1, what: `최신 명단 ${n}명과 제출 인정 시점 확인 뒤 승인` }] : [],
      note: '교육용 가정: 발송 직전 재조회와 대상 갱신은 프로그램이 하고, 사람은 최신 명단을 한 번 승인합니다. 승인 뒤 명단이 바뀌면 승인을 한 번 더 셉니다.' };
  },
};
