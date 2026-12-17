// W-007 수료 대상 확인과 수료증 준비 — 출석 80% 이상 + 과제 제출 · A 90%·B 80%·C 100%(과제 누락) → 후보 2명 → 승인 → 수료증 2장, C는 과제 확인 대기
import * as K from '../kit.js';

const BASE = [['A', 90, true], ['B', 80, true], ['C', 100, null]];
// 순수 판정: 출석 기록 없음 → 보류 / 기준 미달 → 미달 / 과제 미확인 → 보류 / 둘 다 충족 → 후보
const judge = (p, c) => (p.att == null ? 'noAtt' : p.att < c.bar ? 'below' : !p.hw ? 'noHw' : 'cand');
const of = (s, c, k) => (s.stage >= 2 ? s.people.filter((p) => judge(p, c) === k) : []);
const certs = (s, st) => s.people.filter((p) => p.cert === st);
function phase(s, c) {
  if (!s.started) return 'ready'; if (s.stage < 3) return 'checking'; if (s.rejected) return 'rejected'; if (certs(s, 'failed').length) return 'partial';
  return of(s, c, 'cand').some((p) => p.cert === 'none') ? 'review' : certs(s, 'made').length ? 'done' : 'empty';
}
const WHY = { noAtt: '출석 기록 없음', below: '출석 미달', noHw: '과제 확인 대기', cand: '수료 후보' };

export const def = {
  id: 'W-007',
  ask: '출석 100%인데 과제가 확인되지 않은 사람, 수료증을 먼저 만들어 둬도 될까요?',
  hint: '“과정 종료”를 누르면 세 사람의 출석률 막대가 기준선까지 차오릅니다.',
  cond0: { bar: 80, cHw: false },
  conds: [
    { key: 'bar', type: 'range', label: '출석 기준', min: 70, max: 100, step: 10, unit: '%' },
    { key: 'cHw', type: 'toggle', label: 'C의 과제 제출을 확인함' },
  ],
  metrics: [['cand', '수료 후보', '명'], ['certs', '준비된 수료증', '장'], ['hwWait', '과제 확인 대기', '명'], ['below', '출석 미달', '명'], ['failed', '생성 실패', '장'], ['tries', '증서 생성 시도', '번']],
  actions: [
    { key: 'start', role: 'event', label: '과정 종료 — 출석·과제 대조' },
    { key: 'approve', role: 'human', label: (s, c) => `후보 ${of(s, c, 'cand').filter((p) => p.cert === 'none').map((p) => p.id).join('·') || '없음'} · 증서 표기 확인하고 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '증서 표기가 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '표기를 고쳐 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: 'A의 출석 기록 보완하기' },
    { key: 'retry', role: 'fix', label: '승인 기록 확인하고 실패한 증서만 다시 만들기' },
    { key: 'again', role: 'test', label: '같은 수료 처리 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: 'A의 출석 기록 비우기' },
    { key: 'fail', role: 'test', label: '다음 생성에서 B 증서 실패시키기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, rejected: false, failNext: false, rerun: false, runs: 0, people: BASE.map(([id, att, hw]) => ({ id, att, hw: id === 'C' ? !!c.cHw : hw, cert: 'none', tries: 0 })), log: [], clock: 16 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c), A = s.people[0];
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && A.att == null, retry: p === 'partial', again: certs(s, 'made').length > 0 && !s.rerun,
      missing: p === 'review' && A.att != null && A.cert === 'none', fail: p === 'review' && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `과정 종료 — 출석률 A ${n.people[0].att}%·B ${n.people[1].att}%·C ${n.people[2].att}% ↔ 기준 ${c.bar}%`, '대조'); });
      const b = K.step(a, (n) => { n.stage = 2; n.people.forEach((p) => K.log(n, '프로그램', `${p.id}: 출석 ${p.att}% · 과제 ${p.hw ? '제출' : '확인 안 됨'} → ${WHY[judge(p, c)]}`, judge(p, c) === 'cand' ? '후보' : '보류', p.id)); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `후보 ${of(n, c, 'cand').length}명 승인 대기 — 만든 증서 0장`, '대기'); });
      const cand = of(b, c, 'cand').map((p) => p.id), out = b.people.filter((p) => judge(p, c) !== 'cand');
      return [K.frame(a, `① 출석률 막대 3개가 기준선 ${c.bar}%까지 차올랐어요`, `기준선에 닿았는지만 먼저 봅니다. ${a.people.filter((p) => p.att < c.bar).map((p) => p.id + '는 미달').join(', ') || '세 사람 모두 기준 이상입니다'}.`),
        K.frame(b, out.length ? `② ${cand.join('·') || '후보 없음'}에 과제 표시, ${out.map((p) => p.id).join('·')}는 따로` : '② 세 사람 모두 과제 표시가 붙었어요', out.length ? out.map((p) => `${p.id}: ${WHY[judge(p, c)]}`).join(' · ') + '. 확인되지 않은 것을 “했다”로 넘기지 않습니다.' : '출석과 과제를 모두 충족한 사람만 후보가 됩니다.', out.filter((p) => judge(p, c) !== 'below').map((p) => ['hw-' + p.id, 'p-' + p.id, WHY[judge(p, c)], 'stop'])),
        cand.length ? K.frame(z, '후보 명단이 승인 앞에서 멈췄어요', '담당자가 과제 예외와 증서 표기를 확인하기 전에는 수료증을 만들지 않습니다.', [['cand', 'gate', '승인 전 증서 0장', 'wait']]) : K.frame(z, '후보가 없어 만들 수료증이 없어요', '조건을 모두 채운 사람이 없습니다. 보류·미달 사유만 남기고 증서는 0장입니다.')];
    }
    if (key === 'approve' || key === 'retry') {
      const todo = (n) => of(n, c, 'cand').filter((p) => p.cert !== 'made');
      const a = K.step(s, (n) => { if (key === 'approve') K.log(n, '사람', `발급 대상 ${todo(n).map((p) => p.id).join('·')} · 증서 표기 확인 → 승인`, '승인'); else K.log(n, '프로그램', `승인 기록 조회: ${todo(n).map((p) => p.id).join('·')} 승인 유효 · 이미 만든 ${certs(n, 'made').map((p) => p.id).join('·') || '없음'}은 유지`, '조회'); n.approved = true; });
      const b = K.step(a, (n) => { todo(n).forEach((p) => { p.tries++; p.cert = n.failNext && p.id === 'B' ? 'failed' : 'made'; K.log(n, '프로그램', `수료증 SU-${p.id} ${p.cert === 'made' ? '생성' : '생성 실패'}`, p.cert === 'made' ? '성공' : '실패', p.id); }); n.failNext = false; });
      const made = certs(b, 'made').length, bad = certs(b, 'failed').length;
      if (key === 'retry') return [K.frame(a, '승인 기록부터 확인했어요', '다시 만들기 전에 그 사람이 승인된 대상인지 먼저 봅니다. 이미 만든 증서는 건드리지 않습니다.'), K.frame(b, `실패한 증서만 다시 만들었어요 — 수료증 ${made}장`, '성공했던 증서는 한 번만 만들어졌습니다.')];
      return [K.frame(a, '승인 — 관문이 열렸어요', '승인된 이름만 증서에 들어갑니다.'), K.frame(b, bad ? `수료증 ${made}장 준비 · ${bad}장은 생성 실패` : `③ 승인한 ${certs(b, 'made').map((p) => p.id).join('·')}의 이름만 수료증 ${made}장에`, bad ? '만든 증서는 그대로 두고, 실패한 증서만 다시 만듭니다.' : `${of(b, c, 'noHw').length ? of(b, c, 'noHw').map((p) => p.id).join('·') + '는 과제 확인 대기로 남았습니다. ' : ''}실제 발급·발송은 0건입니다.`)];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '증서 표기 반려 — 생성하지 않음', '반려'); }), '반려 — 만든 수료증 0장', '후보 명단은 초안으로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '고친 표기로 다시 검토 요청 — 이전 승인은 쓰지 않음', '대기'); }), '고친 표기로 다시 승인 대기', '최신 판만 검토합니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.rerun = true; K.log(n, '프로그램', '같은 과정의 수료 처리 다시 요청됨', '접수'); });
      const b = K.step(a, (n) => { n.rerun = false; n.runs++; K.log(n, '프로그램', `증서 번호 ${certs(n, 'made').map((p) => 'SU-' + p.id).join('·')} 이미 있음 → 다시 만들지 않음`, '제외'); });
      return [K.frame(a, '같은 수료 처리가 한 번 더 들어왔어요', '이미 만든 증서 번호가 있는지 먼저 봅니다.'), K.frame(b, '이미 만든 증서 — 다시 만들지 않아요', `수료증은 ${certs(b, 'made').length}장 그대로, 같은 이름의 증서가 두 장 생기지 않습니다.`)];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.people[0].att = null; K.log(n, '프로그램', 'A 출석 기록 빈칸 → 보완 대기(0%·미달로 보지 않음)', '보류', 'A'); }), 'A의 출석 기록이 비었어요', '빈칸을 0%로 읽어 “미달”이라 하지 않고, 충족으로 넘기지도 않습니다. 보류함에서 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.people[0].att = 90; K.log(n, '사람', 'A 출석률 90% 보완', '보완', 'A'); }), 'A의 출석 기록을 보완했어요', '보완된 A만 다시 판정합니다. 증서는 승인 뒤에 만듭니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 생성에서 B의 증서가 실패합니다', '승인하면 A는 만들어지고 B만 실패합니다.')];
    return [];
  },
  facts(s, c) {
    return { cand: of(s, c, 'cand').length, certs: certs(s, 'made').length, failed: certs(s, 'failed').length, hwWait: of(s, c, 'noHw').length, attWait: of(s, c, 'noAtt').length, below: of(s, c, 'below').length,
      tries: s.people.reduce((t, p) => t + p.tries, 0), unverified: s.people.filter((p) => p.cert === 'made' && judge(p, c) !== 'cand').length, phase: phase(s, c) };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.started) return '과정 종료 전입니다.';
    if (s.stage < 2) return `출석률을 기준 ${c.bar}%와 대조하고 있습니다.`;
    return `수료 후보 ${f.cand}명, 수료증 ${f.certs}장 준비${f.failed ? `, 생성 실패 ${f.failed}장` : ''}. 과제 확인 대기 ${f.hwWait}명, 출석 미달 ${f.below}명${f.attWait ? `, 출석 기록 보완 대기 ${f.attWait}명` : ''}${f.phase === 'rejected' ? '. 반려되어 증서를 만들지 않았습니다' : ''}.`;
  },
  render(s, c) {
    const p = phase(s, c), J = (x) => judge(x, c);
    const who = (x, sub, tone) => K.tag({ fid: 'p-' + x.id, text: '수강생 ' + x.id, sub, tone });
    const meters = s.people.map((x) => K.meter({ id: 'att-' + x.id, label: `${x.id} 출석률`, value: s.stage >= 1 && x.att != null ? x.att : 0, max: 100, mark: c.bar, markText: `기준 ${c.bar}%`, text: s.stage < 1 ? '대조 전' : x.att == null ? '기록 없음' : x.att + '%', tone: s.stage < 1 ? '' : x.att == null ? 'stop' : x.att < c.bar ? 'bad' : '' })).join('');
    const hw = K.table({ cap: '과제 제출 확인', cols: ['수강생', '과제', '판정'], rows: s.people.map((x) => ({ ln: 'hw-' + x.id, tone: s.stage >= 2 && J(x) !== 'cand' ? (J(x) === 'below' ? 'bad' : 'stop') : '',
      cells: [x.id, K.h(s.stage < 2 ? K.chip('확인 전', 'info') : x.hw ? K.chip('제출', 'ok') : K.chip('빈칸', 'stop')), K.h(s.stage < 2 ? '-' : K.chip(WHY[J(x)], { cand: 'ok', below: 'bad', noHw: 'stop', noAtt: 'stop' }[J(x)]))] })) });
    const box = (k) => of(s, c, k);
    const colB = K.rowsOf(s.stage < 2 ? K.tray('과정 종료 명단', s.people.map((x) => who(x, '판정 전')).join(''), { count: 3, unit: '명', row: true }) : '',
      K.tray('수료 후보', box('cand').map((x) => who(x, x.cert === 'made' ? '증서 준비됨' : x.cert === 'failed' ? '증서 실패' : '승인 대기', x.cert === 'made' ? 'ok' : x.cert === 'failed' ? 'bad' : 'wait')).join(''), { id: 'cand', count: box('cand').length, unit: '명', row: true, empty: s.stage < 2 ? '판정 전' : '후보 없음' }),
      K.tray('보류함', [...box('noHw'), ...box('noAtt')].map((x) => who(x, WHY[J(x)], 'stop')).join(''), { count: box('noHw').length + box('noAtt').length, unit: '명', tone: box('noHw').length + box('noAtt').length ? 'stop' : '', row: true, empty: s.stage < 2 ? '판정 전' : '보류 없음' }),
      box('below').length ? K.tray('출석 미달', box('below').map((x) => who(x, `${x.att}% < ${c.bar}%`, 'bad')).join(''), { count: box('below').length, unit: '명', tone: 'bad', row: true }) : '',
      K.gate({ state: { ready: 'off', checking: 'off', review: 'wait', rejected: 'no', partial: 'ok', done: 'ok', empty: 'off' }[p], label: { review: '과제 예외·증서 표기 확인 뒤 승인', rejected: '반려 — 만든 증서 0장', partial: '승인됨 — 실패한 증서만 다시', done: '승인됨 · 실제 발급 0건(가상)', empty: '후보가 없어 승인할 것 없음' }[p] }));
    const made = s.people.filter((x) => x.cert !== 'none');
    const colC = K.rowsOf(K.tray('수료증', made.map((x) => K.doc({ fid: 'cert-' + x.id, small: true, title: '수료증', tag: x.cert === 'made' ? 'SU-' + x.id : '생성 실패', tone: x.cert === 'made' ? 'ok' : 'bad', lines: [['이름', '수강생 ' + x.id], ['출석', x.att + '%'], ['과제', '제출']], foot: x.tries > 1 ? `${x.tries}번째 시도에 생성` : '' })).join(''), { count: certs(s, 'made').length, unit: '장', tone: certs(s, 'made').length ? 'ok' : '', empty: p === 'rejected' ? '반려 — 0장' : '승인 전 — 0장' }),
      s.runs ? K.note(`같은 처리 ${s.runs}번 더 들어옴 — 증서 번호가 같아 다시 만들지 않음`, 'info') : '', s.rerun ? K.note('같은 수료 처리 요청 도착 — 증서 번호 확인 중', 'wait') : '',
      s.failNext ? K.note('시험 중: 다음 생성에서 B의 증서가 실패합니다.', 'stop') : '');
    return K.cols(K.rowsOf(meters, hw), colB, colC);
  },
  manual(c) {
    const n = BASE.filter(([id, att, hw]) => att >= c.bar && (id === 'C' ? c.cHw : hw)).length;
    return { before: [{ n: 3, what: '출석률을 계산해 기준과 비교' }, { n: 3, what: '과제 제출 여부 확인' }, { n: Math.max(n, 1), what: '수료증 양식에 이름 다시 넣기' }], after: n ? [{ n: 1, what: `후보 ${n}명의 과제 예외와 증서 표기 확인 뒤 승인` }] : [],
      note: '교육용 가정: 출석·과제 대조와 증서 채우기는 프로그램이 하고, 사람은 발급 대상을 한 번 승인합니다. 과제 예외를 인정할지는 사람이 정합니다.' };
  },
};
