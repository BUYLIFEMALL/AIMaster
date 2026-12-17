// W-001 교육 신청 접수와 안내 — 신청서 8장(03 재접수 1장) → 중복 분리 → 명단 7 → 승인 → 가상 안내 7
import * as K from '../kit.js';

const PEOPLE = ['01', '02', '03', '04', '05', '06', '07'];
const form = (id, seq, o = {}) => ({ id, seq, name: '신청인 ' + id, contact: o.noContact ? '' : '가상 수신함 ' + id });
const count = (s, st) => s.roster.filter((r) => r.st === st).length;
const phase = (s) => !s.started ? 'ready' : s.rejected ? 'rejected' : count(s, 'waiting') ? 'review' : 'sent';

function check(s, f) {            // 서류 한 장 검사: 빈칸 → 보완 대기 / 같은 접수번호 → 중복함 / 정상 → 명단
  if (!f.contact) { s.miss.push({ ...f, field: '연락처' }); K.log(s, '프로그램', `접수 ${f.id} 연락처 빈칸 → 보완 대기`, '보류', f.id); return; }
  if (s.roster.some((r) => r.id === f.id)) { s.dups.push(f); K.log(s, '프로그램', `접수 ${f.id} 는 이미 명단에 있음 → 중복함`, '제외', f.id); return; }
  s.roster.push({ id: f.id, seq: f.seq, name: f.name, contact: f.contact, st: 'waiting', tries: 0 });
  K.log(s, '프로그램', `접수 ${f.id} 명단 등록 · 안내 대기열 1건`, '등록', f.id);
}

export const def = {
  id: 'W-001',
  ask: '같은 신청서가 두 번 들어오면, 안내 문자는 몇 통 나갈까요?',
  hint: '“신청서 8장 받기”를 누르면 접수함에 서류가 들어옵니다.',
  cond0: { dupAsNew: false, message: '교육 신청이 접수되었습니다.' },
  conds: [
    { key: 'dupAsNew', type: 'toggle', label: '재접수된 03을 새 번호 08의 신규 신청으로 바꾸기' },
    { key: 'message', type: 'select', label: '안내 문구', options: [['교육 신청이 접수되었습니다.', '교육 신청이 접수되었습니다.'], ['신청 감사합니다. 교육 전날 다시 안내드립니다.', '신청 감사합니다. 교육 전날 다시 안내드립니다.'], ['', '(문구 비움 — 승인할 수 없음)']] },
  ],
  metrics: [['roster', '명단', '명'], ['dup', '중복 분리', '건'], ['miss', '보완 대기', '건'], ['waiting', '승인 대기', '건'], ['sent', '가상 안내 성공', '건'], ['failed', '실패·미상', '건']],
  actions: [
    { key: 'start', role: 'event', label: '신청서 8장 받기' },
    { key: 'approve', role: 'human', label: (s) => `대상 ${count(s, 'waiting')}명 · 문구 확인하고 일괄 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '고쳐서 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 연락처 보완하기' },
    { key: 'retry', role: 'fix', label: '실패한 건만 다시 보내기' },
    { key: 'lookup', role: 'fix', label: '결과 미상 건 발송 기록 조회' },
    { key: 'again', role: 'test', label: '같은 신청서 03 다시 넣기' },
    { key: 'missing', role: 'test', label: '연락처가 빈 신청서 09 넣기' },
    { key: 'fail', role: 'test', label: '다음 발송에서 02·06 실패시키기' },
    { key: 'unknown', role: 'test', label: '다음 발송에서 05 응답 끊기' },
  ],
  script: ['start', 'approve'],
  init(c) {
    const last = c.dupAsNew ? form('08', 8) : form('03', 8);
    return { started: false, rejected: false, inbox: [...PEOPLE.map((id, i) => form(id, i + 1)), last], pending: true, roster: [], dups: [], miss: [], failNext: false, unkNext: false, seq: 8, draft: c.message, log: [], clock: 540 };
  },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review' && !!c.message, reject: p === 'review', revise: p === 'rejected', fill: s.miss.length > 0 && p !== 'ready',
      retry: count(s, 'failed') > 0, lookup: count(s, 'unknown') > 0, again: p !== 'ready', missing: p !== 'ready' && s.miss.length === 0 && !s.roster.some((r) => r.id === '09'),
      fail: p === 'review' && !s.failNext, unknown: p === 'review' && !s.unkNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.pending = false; K.log(n, '프로그램', `신청서 ${n.inbox.length}장 접수`, '접수'); });
      const b = K.step(a, (n) => { const box = n.inbox; n.inbox = []; box.forEach((f) => check(n, f)); });
      const z = K.step(b, (n) => { K.log(n, '프로그램', `안내 ${count(n, 'waiting')}건 승인 대기 — 발송 멈춤`, '대기'); });
      const dup = b.dups.length;
      return [
        K.frame(a, '① 접수함에 신청서가 들어왔어요', `${a.inbox.length}장의 접수번호와 빈칸을 차례로 봅니다.`),
        K.frame(b, dup ? '② 같은 번호 03은 중복함으로' : '② 여덟 장 모두 새 번호', dup ? `두 번째 03은 명단에 이미 있어 빠지고, 명단에는 ${b.roster.length}명이 올라갑니다.` : `중복이 없어 명단에 ${b.roster.length}명이 올라갑니다.`, dup ? [['f-3', 'f-8', '같은 접수번호', 'stop']] : []),
        K.frame(z, '③ 봉투가 승인 앞에서 멈췄어요', `안내 ${count(z, 'waiting')}통은 담당자가 승인하기 전에는 나가지 않습니다.`, [['q', 'gate', '승인 전 발송 0건', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.roster.forEach((r) => { if (r.st === 'waiting') r.st = 'approved'; }); K.log(n, '사람', `대상 ${count(n, 'approved')}명과 문구 확인 → 일괄 승인`, '승인'); });
      const b = K.step(a, (n) => {
        n.roster.forEach((r) => { if (r.st !== 'approved') return; r.tries++;
          r.st = n.failNext && (r.id === '02' || r.id === '06') ? 'failed' : n.unkNext && r.id === '05' ? 'unknown' : 'sent';
          K.log(n, '프로그램', `접수 ${r.id} 가상 안내 ${r.st === 'sent' ? '도착' : r.st === 'failed' ? '실패 확정' : '응답 없음(결과 미상)'}`, r.st === 'sent' ? '성공' : r.st === 'failed' ? '실패' : '미상', r.id); });
        n.failNext = n.unkNext = false; });
      const bad = count(b, 'failed') + count(b, 'unknown');
      return [K.frame(a, '승인 — 관문이 열렸어요', '승인된 대상만 보낼 수 있습니다.'), K.frame(b, bad ? `가상 수신함 ${count(b, 'sent')}통 도착 · ${bad}건은 남음` : `가상 수신함에 ${count(b, 'sent')}통 도착`, bad ? '성공한 건은 고정하고, 실패·미상 건만 따로 처리합니다.' : '명단 한 줄에 안내 한 통씩, 한 번만 나갔습니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '반려 — 발송하지 않음', '반려'); }), '반려 — 나간 안내는 0통', '명단과 문구 초안은 그대로 남고, 봉투는 한 통도 나가지 않습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '수정본으로 다시 검토 요청 — 이전 승인은 쓰지 않음', '대기'); }), '고친 판으로 다시 승인 대기', '반려 전의 승인은 다시 쓰지 않습니다. 최신 판만 검토합니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.seq++; n.inbox = [form('03', n.seq)]; K.log(n, '프로그램', '접수 03 다시 들어옴', '접수', '03'); });
      const b = K.step(a, (n) => { const f = n.inbox.pop(); check(n, f); });
      return [K.frame(a, '같은 신청서 03이 또 들어왔어요', '접수번호가 명단에 있는지 먼저 봅니다.'), K.frame(b, '중복함으로 — 명단·안내는 그대로', `명단 ${b.roster.length}명, 안내 성공 ${count(b, 'sent')}건은 늘지 않습니다.`, [['r-03', 'f-' + a.seq, '이미 등록된 번호', 'stop']])];
    }
    if (key === 'missing') {
      const a = K.step(s, (n) => { n.seq++; n.inbox = [form('09', n.seq, { noContact: true })]; K.log(n, '프로그램', '접수 09 들어옴', '접수', '09'); });
      const b = K.step(a, (n) => { check(n, n.inbox.pop()); });
      return [K.frame(a, '연락처가 빈 신청서 09', '필수칸이 비었는지 봅니다.'), K.frame(b, '보완 대기 — 명단에 넣지 않아요', '빈칸을 “없음”으로 넘기지 않습니다. 어느 칸이 비었는지 적어 두고 기다립니다.')];
    }
    if (key === 'fill') {
      const a = K.step(s, (n) => { const m = n.miss.shift(); K.log(n, '사람', `접수 ${m.id} 연락처 보완`, '보완', m.id); check(n, { ...m, contact: '가상 수신함 ' + m.id }); });
      return [K.frame(a, '보완된 신청서만 명단으로', '새로 올라온 한 명만 승인 대기에 들어갑니다. 이미 보낸 건은 건드리지 않습니다.')];
    }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 발송에서 02·06이 실패합니다', '승인하면 두 건이 “실패 확정”으로 돌아옵니다.')];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 발송에서 05의 응답이 끊깁니다', '보냈는지 알 수 없는 상태가 됩니다.')];
    if (key === 'retry') {
      const ids = s.roster.filter((r) => r.st === 'failed').map((r) => r.id);
      const a = K.step(s, (n) => { n.roster.forEach((r) => { if (r.st === 'failed') { r.tries++; r.st = 'sent'; K.log(n, '프로그램', `접수 ${r.id} 재시도 → 도착`, '성공', r.id); } }); });
      return [K.frame(a, `실패한 ${ids.join('·')}만 다시 보냈어요`, `이미 성공한 건은 다시 보내지 않습니다. 성공 총 ${count(a, 'sent')}건.`)];
    }
    if (key === 'lookup') {
      const a = K.step(s, (n) => { n.roster.forEach((r) => { if (r.st === 'unknown') { r.st = 'failed'; K.log(n, '프로그램', `접수 ${r.id} 발송 기록 조회 → 미발송 확인`, '실패 확정', r.id); } }); });
      return [K.frame(a, '기록을 조회하니 “미발송”이었어요', '확인 전에는 다시 보내지 않았습니다. 이제 실패 확정이라 재시도할 수 있습니다.')];
    }
    return [];
  },
  facts(s) {
    return { received: s.seq - (s.pending ? 8 : 0) + (s.pending ? 0 : 0), roster: s.roster.length, dup: s.dups.length, miss: s.miss.length, waiting: count(s, 'waiting'), sent: count(s, 'sent'),
      failed: count(s, 'failed') + count(s, 'unknown'), failedOnly: count(s, 'failed'), unknown: count(s, 'unknown'), tries: s.roster.reduce((t, r) => t + r.tries, 0), phase: phase(s) };
  },
  observe(s) {
    const p = phase(s);
    if (p === 'ready') return '신청서 8장이 도착하기 전입니다.';
    if (p === 'rejected') return `반려됨. 명단 ${s.roster.length}명은 남아 있고 나간 안내는 ${count(s, 'sent')}통입니다.`;
    if (p === 'review') return `명단 ${s.roster.length}명, 중복 ${s.dups.length}건. 안내 ${count(s, 'waiting')}통이 승인을 기다리며 멈춰 있습니다.`;
    return `명단 ${s.roster.length}명, 중복 ${s.dups.length}건, 가상 안내 성공 ${count(s, 'sent')}건${count(s, 'failed') + count(s, 'unknown') ? `, 실패·미상 ${count(s, 'failed') + count(s, 'unknown')}건` : ''}.`;
  },
  render(s, c) {
    const p = phase(s), paper = (f, o = {}) => K.doc({ fid: 'f-' + f.seq, small: true, title: '교육 신청서', tag: o.tag || '접수 ' + f.id, tone: o.tone, lines: [['접수번호', f.id], ['이름', f.name], ['연락처', f.contact, f.contact ? '' : 'miss']] });
    const ST = { waiting: ['승인 대기', 'wait'], approved: ['승인됨', 'ok'], sent: ['안내 도착', 'ok'], failed: ['실패 확정', 'bad'], unknown: ['결과 미상', 'stop'] };
    const inbox = K.tray(s.pending ? '도착할 신청서' : '접수함', s.inbox.map((f) => paper(f)).join(''), { count: s.inbox.length, unit: '장', grid: true, empty: '검사할 서류 없음' });
    const roster = K.table({ cap: '교육 신청 명단', id: 'roster', cols: ['접수', '이름', '안내 상태'], empty: '아직 등록된 사람 없음',
      rows: s.roster.map((r) => ({ fid: 'f-' + r.seq, ln: 'r-' + r.id, tone: ST[r.st][1] === 'ok' ? '' : ST[r.st][1], cells: [r.id, r.name, K.h(K.chip(ST[r.st][0], ST[r.st][1]) + (r.tries > 1 ? ` <small>${r.tries}번째 시도</small>` : ''))] })) });
    const side = K.rowsOf(
      K.tray('중복함', s.dups.map((f) => paper(f, { tag: '중복', tone: 'dim' })).join(''), { count: s.dups.length, tone: 'dim', grid: true, empty: '중복 없음' }),
      s.miss.length || s.log.some((l) => l.state === '보완') ? K.tray('보완 대기', s.miss.map((f) => paper(f, { tag: '연락처 빈칸', tone: 'stop' })).join(''), { count: s.miss.length, tone: 'stop', grid: true, empty: '보완 끝' }) : '');
    const queue = s.roster.filter((r) => r.st !== 'sent'), arrived = s.roster.filter((r) => r.st === 'sent');
    const ENV = { waiting: 'wait', approved: 'ok', failed: 'bad', unknown: 'stop' };
    const out = K.rowsOf(
      K.tray('안내 대기열', queue.map((r) => K.env({ fid: 'e-' + r.id, to: r.id, tone: ENV[r.st], sub: ST[r.st][0] })).join(''), { count: queue.length, unit: '통', row: true, id: 'q', empty: '보낼 것 없음' }),
      K.gate({ state: p === 'ready' ? 'off' : p === 'rejected' ? 'no' : p === 'review' ? 'wait' : 'ok', label: c.message ? `문구: “${c.message}”` : '안내 문구가 비어 승인할 수 없음' }),
      K.tray('가상 수신함', arrived.map((r) => K.env({ fid: 'e-' + r.id, to: r.id, tone: 'ok', sub: '도착' })).join(''), { count: arrived.length, unit: '통', row: true, tone: 'ok', empty: '도착한 안내 없음' }),
      s.failNext || s.unkNext ? K.note(`시험 중: 다음 발송에서 ${[s.failNext && '02·06 실패', s.unkNext && '05 응답 끊김'].filter(Boolean).join(', ')}`, 'stop') : '');
    return K.cols(inbox, K.rowsOf(roster, side), out);
  },
  manual(c) {
    const n = c.dupAsNew ? 8 : 7;
    return { before: [{ n: 8, what: '신청서를 한 장씩 열어 확인' }, { n, what: '명단에 한 줄씩 옮겨 적기' }, { n, what: '안내 문자를 한 통씩 쓰기' }], after: [{ n: 1, what: `대상 ${n}명과 문구를 보고 묶음 승인` }],
      note: '교육용 가정: 중복 분리와 명단 기록은 프로그램이 하고, 사람은 묶음 승인 한 번만 합니다. 중복 판단에 사람이 끼면 그만큼 더합니다.' };
  },
};
