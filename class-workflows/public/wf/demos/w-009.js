// W-009 실습 자료 수준별 배부 — 기초반 12명·심화반 4명 · 기초 교재 2판만 등록 → 기초 12명 연결·심화는 파일 없음 → 승인 → 기초 12명 가상 배부, 심화 4명 보류
import * as K from '../kit.js';

const pad = (n) => String(n).padStart(2, '0'), CLS = ['기초', '심화'];
const PEOPLE = Array.from({ length: 16 }, (_, i) => ({ id: pad(i + 1), cls: i < 12 ? '기초' : '심화', st: 'new', tries: 0 }));
const pick = (s, cls, ...st) => s.people.filter((p) => p.cls === cls && st.includes(p.st));
const all = (s, st) => s.people.filter((p) => p.st === st);
const bookText = (b) => `${b.level} 교재 ${b.ver}판`;
// 순수 계산: 아직 보내지 않은 사람을 자기 반 교재와 잇는다. 반 빈칸 → 보완 / 그 반 교재가 없거나 수준이 다름 → 보류(다른 반 것으로 대신하지 않음)
function link(s) {
  for (const p of s.people) { if (p.st === 'sent') continue; const b = p.cls && s.books[p.cls]; p.st = !p.cls ? 'miss' : b && b.level === p.cls ? 'linked' : 'hold'; }
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.rejected ? 'rejected' : all(s, 'linked').length ? 'review' : all(s, 'sent').length ? 'done' : 'idle';

export const def = {
  id: 'W-009',
  ask: '심화반 교재가 아직 없습니다. 일단 기초 교재라도 보내 두는 게 나을까요?',
  hint: '“반 확정”을 누르면 16명의 이름표가 기초·심화 서랍으로 나뉩니다.',
  cond0: { advReg: false },
  conds: [{ key: 'advReg', type: 'toggle', label: '심화 교재 1판이 미리 등록돼 있음' }],
  metrics: [['basicSent', '기초반 가상 배부', '명'], ['advSent', '심화반 가상 배부', '명'], ['advHold', '심화반 보류', '명'], ['miss', '반 정보 보완 대기', '명'], ['advFile', '심화 교재', ''], ['tries', '보낸 횟수', '번']],
  actions: [
    { key: 'start', role: 'event', label: '반 확정 — 자료 연결하기' },
    { key: 'register', role: 'step', label: '심화 교재 1판 등록하기' },
    { key: 'approve', role: 'human', label: (s) => `반·교재 판번호 대조하고 ${all(s, 'linked').length}명 배부 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '판번호가 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '교재 목록을 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '07번의 빠진 반 정보 보완하기' },
    { key: 'retry', role: 'fix', label: '심화 파일을 검증해 다시 등록' },
    { key: 'again', role: 'test', label: '같은 배부를 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: '07번의 반 정보 비우기' },
    { key: 'fail', role: 'test', label: '다음 심화 파일 등록 실패시키기' },
    { key: 'edge', role: 'test', label: '심화반에 기초 교재를 지정해 보기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, rejected: false, failNext: false, regFail: false, rerun: false, runs: 0, mismatch: 0, people: structuredClone(PEOPLE), books: { 기초: { level: '기초', ver: 2 }, 심화: c.advReg ? { level: '심화', ver: 1 } : null }, log: [], clock: 600 }; },
  can(s, key) {
    const p = phase(s), on = s.stage >= 3, noAdv = on && !s.books.심화, p07 = s.people[6];
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', register: noAdv && !s.regFail, retry: on && s.regFail, fill: on && !p07.cls, again: all(s, 'sent').length > 0 && !s.rerun,
      missing: p === 'review' && p07.st === 'linked', fail: noAdv && !s.regFail && !s.failNext, edge: noAdv && !s.mismatch })[key];
  },
  apply(s, key) {
    const tell = (n) => CLS.forEach((k) => { const b = n.books[k], m = n.people.filter((p) => p.cls === k && p.st !== 'sent').length; if (m) K.log(n, '프로그램', b ? `${k}반 ${m}명 ↔ ${bookText(b)} 연결` : `${k}반 ${m}명 — ${k} 교재 미등록 → 보류(다른 반 자료로 대신하지 않음)`, b ? '연결' : '보류'); });
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', '반 확정 — 기초반 12명 · 심화반 4명을 반별 서랍으로', '분류'); });
      const b = K.step(a, (n) => { n.stage = 2; link(n); tell(n); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `배부 ${all(n, 'linked').length}명 승인 대기 — 발송 멈춤`, '대기'); });
      const hold = all(b, 'hold').length;
      return [K.frame(a, '① 이름표 16장이 기초·심화 서랍으로 들어갔어요', '반이 먼저 정해져야 어떤 자료를 줄지 정할 수 있습니다.'),
        K.frame(b, hold ? '② 기초 교재 2판에서 연결선 12개 · 심화 서랍은 “파일 없음”' : '② 두 반 모두 자기 교재와 연결됐어요', hold ? '심화 교재가 등록되지 않았습니다. 기초 교재로 대신 잇지 않고 심화 4명은 보류합니다.' : '반과 교재의 수준·판번호가 맞는 것끼리만 잇습니다.', all(b, 'linked').map((p) => ['bk-' + p.cls, 'p-' + p.id, '', 'ok'])),
        K.frame(z, '배부가 승인 앞에서 멈췄어요', '담당자가 반과 최신 교재 판번호를 대조하기 전에는 한 명에게도 가지 않습니다.', [['bk-기초', 'gate', '승인 전 배부 0명', 'wait']])];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `${CLS.filter((k) => pick(n, k, 'linked').length).map((k) => `${k}반 ${pick(n, k, 'linked').length}명 ↔ ${bookText(n.books[k])}`).join(' · ')} 대조 → 배부 승인`, '승인'); });
      const b = K.step(a, (n) => { CLS.forEach((k) => { const m = pick(n, k, 'linked'); if (!m.length) return; m.forEach((p) => { p.st = 'sent'; p.tries++; }); K.log(n, '프로그램', `${k}반 ${m.length}명에게 ${bookText(n.books[k])} 가상 배부`, '성공'); }); });
      const hold = all(b, 'hold').length;
      return [K.frame(a, '승인 — 관문이 열렸어요', '승인한 반과 교재 조합만 나갑니다.'), K.frame(b, hold ? `③ 기초반 수신함 ${pick(b, '기초', 'sent').length}칸만 채워지고 심화 ${hold}칸은 멈췄어요` : `수신함이 채워졌어요 — 기초 ${pick(b, '기초', 'sent').length}명 · 심화 ${pick(b, '심화', 'sent').length}명`, hold ? '심화반은 자기 교재가 등록될 때까지 보류입니다. 실제 전송은 0건입니다.' : '이미 받은 사람에게는 다시 보내지 않았습니다. 실제 전송은 0건입니다.')];
    }
    if (key === 'register' || key === 'retry') {
      if (key === 'register' && s.failNext) return [K.frame(K.step(s, (n) => { n.failNext = false; n.regFail = true; K.log(n, '프로그램', '심화 교재 1판 등록 실패 — 파일 검증 안 됨', '실패'); }), '심화 교재 등록이 실패했어요', `기초반 발송 기록 ${pick(s, '기초', 'sent').length}명은 그대로입니다. 심화 4명은 계속 보류하고, 깨진 파일로 보내지 않습니다.`)];
      const a = K.step(s, (n) => { n.regFail = false; n.books.심화 = { level: '심화', ver: 1 }; K.log(n, key === 'retry' ? '프로그램' : '사람', key === 'retry' ? '심화 파일 검증(수준 심화 · 1판) 통과 → 등록' : '심화 교재 1판 등록', '등록'); });
      const b = K.step(a, (n) => { link(n); tell(n); K.log(n, '프로그램', `심화반 ${pick(n, '심화', 'linked').length}명 승인 대기 · 기초반 발송 기록 ${pick(n, '기초', 'sent').length}명 유지`, '대기'); });
      return [K.frame(a, key === 'retry' ? '심화 파일을 검증해 다시 등록했어요' : '심화 교재 1판이 선반에 올라왔어요', '수준이 “심화”인지, 판번호가 몇인지부터 확인합니다.'), K.frame(b, `심화반 ${pick(b, '심화', 'linked').length}명만 새로 연결 — 다시 승인 대기`, '새 교재는 새 승인을 받아야 나갑니다. 이미 받은 기초반은 건드리지 않습니다.', pick(b, '심화', 'linked').map((p) => ['bk-심화', 'p-' + p.id, '', 'ok']))];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '교재 판번호 재확인 필요 — 반려', '반려'); }), '반려 — 이번 배부는 0명', '연결 결과는 초안으로 남고 아무에게도 가지 않았습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; link(n); K.log(n, '프로그램', '교재 목록 다시 대조 → 최신 판으로 다시 승인 요청', '대기'); }), '다시 대조해 승인 대기', '반려 전 승인은 다시 쓰지 않습니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.rerun = true; K.log(n, '프로그램', '같은 반 확정으로 배부 다시 요청됨', '접수'); });
      const b = K.step(a, (n) => { n.rerun = false; n.runs++; K.log(n, '프로그램', `이미 받은 ${all(n, 'sent').length}명 제외 → 새로 보낼 0명`, '제외'); });
      return [K.frame(a, '같은 배부가 한 번 더 들어왔어요', '누가 이미 받았는지 발송 기록부터 봅니다.'), K.frame(b, '새로 보낼 사람 0명', `받은 사람은 ${all(b, 'sent').length}명 그대로, 같은 교재가 두 번 가지 않습니다.`)];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { const p = n.people[6]; p.cls = null; link(n); K.log(n, '프로그램', '07번 반 정보 빈칸 → 보완 대기(어느 서랍에도 넣지 않음)', '보류', '07'); }), '07번의 반 정보가 비었어요', '인원이 많은 기초반으로 짐작해 넣지 않습니다. 반이 확인될 때까지 자료를 잇지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { const p = n.people[6]; p.cls = '기초'; link(n); K.log(n, '사람', '07번 반 정보 “기초” 보완', '보완', '07'); }), '07번이 기초 서랍으로 돌아갔어요', '보완된 한 명만 다시 연결했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 심화 파일 등록이 실패합니다', '등록을 누르면 파일이 검증되지 않은 채로 남습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.mismatch = pick(n, '심화', 'hold').length; K.log(n, '프로그램', `심화반에 기초 교재 2판 지정 시도 → 수준 불일치 차단 · 심화 ${n.mismatch}명 보류 유지`, '차단'); }), '수준이 달라 막혔어요 — 심화 4명은 보류 유지', '교재의 수준이 반과 다르면 잇지 않습니다. “없는 것보다 낫다”는 이유로 다른 반 자료를 보내지 않습니다.', [['bk-기초', 'dr-심화', '기초 ≠ 심화', 'stop']])];
    return [];
  },
  facts(s) {
    return { basicLinked: pick(s, '기초', 'linked', 'sent').length, basicSent: pick(s, '기초', 'sent').length, advSent: pick(s, '심화', 'sent').length, advHold: pick(s, '심화', 'hold').length, miss: all(s, 'miss').length, mismatch: s.mismatch,
      advFile: s.books.심화 ? '1판 등록' : s.regFail ? '등록 실패' : '미등록', tries: s.people.reduce((t, p) => t + p.tries, 0), phase: phase(s) };
  },
  observe(s) {
    const f = def.facts(s);
    if (!s.started) return '반 확정 전입니다. 16명의 이름표가 한데 모여 있습니다.';
    if (s.stage < 2) return '이름표를 기초 12명, 심화 4명으로 나눴습니다.';
    return `기초반 가상 배부 ${f.basicSent}명, 심화반 ${f.advSent}명, 심화 보류 ${f.advHold}명. 심화 교재는 ${f.advFile}${f.miss ? `, 반 정보 보완 대기 ${f.miss}명` : ''}${f.phase === 'review' ? '. 승인을 기다립니다' : f.phase === 'rejected' ? '. 반려되었습니다' : ''}.`;
  },
  render(s) {
    const p = phase(s), who = (x, sub, tone) => K.tag({ fid: 'p-' + x.id, text: x.id, sub, tone });
    const adv = s.books.심화;
    const shelf = K.tray('교재 선반', K.file({ fid: 'bk-기초', name: '기초 교재', meta: '2판 · 기초반용', tone: 'ok', tag: '등록' })
      + (adv ? K.file({ fid: 'bk-심화', name: '심화 교재', meta: '1판 · 심화반용', tone: 'ok', tag: '등록' }) : K.file({ fid: 'bk-심화', name: '심화 교재', meta: s.regFail ? '검증 안 됨' : '파일 없음', tone: s.regFail ? 'bad' : 'stop', tag: s.regFail ? '등록 실패' : '미등록' })), { count: adv ? 2 : 1, unit: '종' });
    const colA = K.rowsOf(s.stage < 1 ? K.tray('반 확정 명단', s.people.map((_, i) => s.people[(i * 5) % 16]).map((x) => who(x, x.cls + '반')).join(''), { count: 16, unit: '명', row: true }) : '', shelf,
      all(s, 'miss').length || s.log.some((l) => l.state === '보완') ? K.tray('반 정보 보완 대기', all(s, 'miss').map((x) => who(x, '반 빈칸', 'stop')).join(''), { count: all(s, 'miss').length, unit: '명', tone: 'stop', row: true, empty: '보완 끝' }) : '');
    const drawer = (k) => { const m = s.stage < 1 ? [] : pick(s, k, 'new', 'linked', 'hold'), b = s.books[k];
      return K.tray(`${k}반 서랍`, m.map((x) => who(x, x.st === 'linked' ? `${k} ${b.ver}판 연결` : x.st === 'hold' ? '보류' : '연결 전', x.st === 'linked' ? 'wait' : x.st === 'hold' ? 'stop' : '')).join('') + (s.stage >= 2 && !b && m.length ? K.chip(s.mismatch ? '파일 없음 · 기초 교재 지정 차단' : '파일 없음', 'stop') : ''),
        { id: 'dr-' + k, count: m.length, unit: '명', row: true, tone: s.stage >= 2 && m.some((x) => x.st === 'hold') ? 'stop' : '', empty: s.stage < 1 ? '반 확정 전' : '모두 배부함' }); };
    const box = (k) => { const m = pick(s, k, 'sent'), total = s.people.filter((x) => x.cls === k).length;
      return K.tray(`${k}반 가상 수신함`, m.map((x) => who(x, `${k} ${s.books[k].ver}판 받음`, 'ok')).join(''), { count: `${m.length} / ${total}`, unit: '칸', row: true, tone: m.length ? 'ok' : '', empty: s.stage >= 2 && !s.books[k] ? '교재 없음 — 멈춤' : '아직 비어 있음' }); };
    const colC = K.rowsOf(K.gate({ state: { ready: 'off', prep: 'off', review: 'wait', rejected: 'no', done: 'ok', idle: 'off' }[p], label: { review: `${all(s, 'linked').length}명 · 반과 교재 판번호 대조 뒤 승인`, rejected: '반려 — 이번 배부 0명', done: all(s, 'hold').length ? `승인분 배부됨 · 심화 ${all(s, 'hold').length}명은 교재 대기` : '승인됨 · 실제 전송 0건(가상)', idle: '보낼 수 있는 조합이 없음' }[p] }),
      box('기초'), box('심화'), s.runs ? K.note(`같은 배부 ${s.runs}번 더 들어옴 — 받은 사람 제외, 새 발송 0명`, 'info') : '', s.rerun ? K.note('같은 배부 요청 도착 — 발송 기록 확인 중', 'wait') : '',
      s.failNext ? K.note('시험 중: 다음 심화 파일 등록이 실패합니다.', 'stop') : '');
    return K.cols(colA, K.rowsOf(drawer('기초'), drawer('심화')), colC);
  },
  manual(c) {
    const n = c.advReg ? 16 : 12;
    return { before: [{ n: 16, what: '수강생마다 어느 반인지 확인' }, { n: 2, what: '반별로 맞는 교재 파일과 판번호 찾기' }, { n, what: '한 명씩 파일 붙여 보내기' }], after: [{ n: 1, what: '반과 교재 판번호를 대조하고 배부 승인' }],
      note: '교육용 가정: 반별 서랍 나누기와 교재 연결은 프로그램이 하고, 사람은 판번호를 대조해 한 번 승인합니다. 교재를 새로 등록하면 그 반만 한 번 더 승인합니다.' };
  },
};
