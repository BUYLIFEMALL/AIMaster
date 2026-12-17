// W-004 신청 서류 보완 요청 — 필수 신청서·동의서 중 신청서만 도착 → 체크표 대조 → 빠진 동의서 한 줄만 요청서로 → 승인 → 가상 안내 1통
import * as K from '../kit.js';

const WHO = '신청인 03';
const REQ = (c) => ['신청서', '동의서', ...(c.extra ? ['재직 확인서'] : [])];
const lacking = (s, c) => REQ(c).filter((d) => !s.files.includes(d));
const sameList = (a, b) => a.join('|') === b.join('|');
function phase(s, c) {
  if (!s.started) return 'ready'; if (s.stalled) return 'stalled'; if (s.stage < 4) return 'checking';
  const lack = lacking(s, c); if (!lack.length) return 'clean';
  if (s.sent.some((e) => sameList(e.lines, lack))) return 'sent';
  return s.rejected ? 'rejected' : s.due == null ? 'need' : 'review';
}

export const def = {
  id: 'W-004',
  ask: '신청서는 냈고 동의서만 빠졌다면, 안내에는 무엇을 적어야 할까요?',
  hint: '“서류 도착”을 누르면 제출함의 파일이 필수 서류 체크표에 꽂힙니다.',
  cond0: { consent: false, extra: false, due: 5 },
  conds: [
    { key: 'consent', type: 'toggle', label: '승인 전에 동의서도 도착함' },
    { key: 'extra', type: 'toggle', label: '필수 서류에 “재직 확인서” 추가' },
    { key: 'due', type: 'select', label: '보완 기한', options: [[3, '3일 안'], [5, '5일 안'], [7, '7일 안']] },
  ],
  metrics: [['received', '접수 완료 서류', '부'], ['lacking', '미제출 서류', '부'], ['lines', '요청서에 적은 서류', '줄'], ['waiting', '승인 대기', '건'], ['sent', '가상 보완 요청', '건'], ['dup', '중복 파일', '건']],
  actions: [
    { key: 'start', role: 'event', label: '서류 도착' },
    { key: 'approve', role: 'human', label: (s, c) => `“${lacking(s, c).join('·') || '없음'}” · 기한 확인하고 안내 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '문구가 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '빠진 보완 기한 넣기' },
    { key: 'retry', role: 'fix', label: '최신 제출 목록을 다시 읽어 문안 복구' },
    { key: 'again', role: 'test', label: '같은 신청서 파일 다시 넣기' },
    { key: 'missing', role: 'test', label: '보완 기한 칸 비우기' },
    { key: 'fail', role: 'test', label: '요청서 쓰는 중 목록 조회 끊기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, inbox: ['신청서', ...(c.consent ? ['동의서'] : [])], files: [], again: false, dups: 0, draft: null, due: c.due, sent: [], rejected: false, stalled: false, failNext: false, reads: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'stalled', again: s.stage >= 4 || p === 'stalled', missing: p === 'review', fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const write = (n) => { n.reads++; n.draft = { lines: lacking(n, c) }; K.log(n, '프로그램', n.draft.lines.length ? `요청서 초안: “${n.draft.lines.join('·')}”만 적음 · 이미 낸 ${n.files.join('·')} 제외` : '빠진 서류 없음 → 요청서 만들지 않음', n.draft.lines.length ? '작성' : '완료'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.files = n.inbox; n.inbox = []; K.log(n, '프로그램', `${WHO} 서류 ${n.files.length}부 도착 → 체크표에 꽂음`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; const l = lacking(n, c); K.log(n, '프로그램', `필수 ${REQ(c).length}부 ↔ 제출 ${n.files.length}부 대조 → 미제출 ${l.length}부${l.length ? ` (${l.join('·')})` : ''}`, l.length ? '차이' : '일치'); });
      const lack = lacking(b, c);
      const fa = K.frame(a, `① ${a.files.join('·')}가 체크표에 꽂혔어요`, '제출함의 파일을 필수 서류 목록의 같은 이름 칸에 놓습니다.');
      const fb = K.frame(b, lack.length ? `${lack.join('·')} 칸이 비어 있어요` : '빈칸이 없어요', lack.length ? '필수 목록과 제출 목록의 차이만 봅니다. 낸 서류는 “접수 완료”로 고정합니다.' : '필수 서류가 모두 접수 완료입니다.');
      if (s.failNext) { const x = K.step(b, (n) => { n.stage = 3; n.stalled = true; n.failNext = false; K.log(n, '프로그램', '요청서 쓰는 중 제출 목록 조회 끊김 → 문안 비움 · 발송 멈춤', '실패'); });
        return [fa, fb, K.frame(x, '요청서를 쓰다 목록 조회가 끊겼어요', '어디까지 냈는지 확실하지 않으니 문안을 추측해 채우지 않습니다. 나간 안내는 0통입니다.')]; }
      const d = K.step(b, (n) => { n.stage = 3; write(n); });
      const z = K.step(d, (n) => { n.stage = 4; K.log(n, '프로그램', lack.length ? '보완 안내 1통 승인 대기 — 발송 멈춤' : '보완 요청 0건으로 종료', lack.length ? '대기' : '완료'); });
      if (!lack.length) return [fa, fb, K.frame(z, '보완 요청 0건 — 보낼 것이 없어요', '승인 전에 동의서가 도착했으므로 요청서를 만들지 않았습니다.')];
      return [fa, fb, K.frame(d, `② “${lack.join('·')}” ${lack.length}줄만 편지지로 옮겼어요`, '이미 낸 신청서는 요청서에 적지 않습니다.', lack.map((x) => ['row-' + x, 'n-' + x, '빈칸 → 요청 한 줄', 'stop'])),
        K.frame(z, '안내 봉투가 승인 앞에서 멈췄어요', '담당자가 누락 서류명과 보완 기한을 확인하기 전에는 나가지 않습니다.', [['env', 'gate', '승인 전 발송 0건', 'wait']])];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `누락 “${n.draft.lines.join('·')}” · 기한 ${n.due}일 확인 → 안내 승인`, '승인'); n.approved = true; });
      const b = K.step(a, (n) => { n.approved = false; n.sent.push({ lines: n.draft.lines, due: n.due }); K.log(n, '프로그램', `${WHO}에게 가상 보완 요청 1통 (${n.draft.lines.join('·')}만)`, '성공'); });
      return [K.frame(a, '승인 — 관문이 열렸어요', '확인한 서류명과 기한 그대로 나갑니다.'), K.frame(b, `③ “${b.draft.lines.join('·')}”만 적힌 가상 안내 1통`, '신청서는 접수 완료로 남고, 빠진 서류만 요청했습니다. 실제 전송은 0건입니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '요청 문구 반려 — 발송하지 않음', '반려'); }), '반려 — 나간 안내는 0통', '체크표와 요청서 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; write(n); K.log(n, '프로그램', '최신 제출 목록으로 다시 대조 → 다시 승인 요청', '대기'); }), '다시 대조한 초안으로 승인 대기', '반려 전 승인은 다시 쓰지 않습니다.')];
    if (key === 'again') {
      const a = K.step(s, (n) => { n.again = true; K.log(n, '프로그램', '신청서 파일 다시 들어옴', '접수'); });
      const b = K.step(a, (n) => { n.again = false; n.dups++; K.log(n, '프로그램', `신청서는 이미 접수 완료 → 중복 파일함 · 미제출은 여전히 ${lacking(n, c).join('·') || '없음'}`, '제외'); });
      return [K.frame(a, '같은 신청서 파일이 또 들어왔어요', '이미 채워진 칸인지 먼저 봅니다.'), K.frame(b, '중복 파일함으로 — 빈칸은 그대로', `신청서를 두 번 내도 동의서 칸은 채워지지 않습니다. 미제출 ${lacking(b, c).length}부 그대로.`, [['row-신청서', 'f-dup-' + b.dups, '이미 접수 완료', 'stop']])];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.due = null; K.log(n, '프로그램', '보완 기한 빈칸 → 승인 요청 보류', '보류'); }), '보완 기한이 비어 있어요', '언제까지 내야 하는지 없는 안내는 승인에 올리지 않습니다. 기한을 임의로 정하지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.due = c.due; K.log(n, '사람', `보완 기한 ${c.due}일 입력`, '보완'); }), '기한을 넣어 다시 승인 대기', '서류명은 그대로, 기한만 채웠습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 요청서를 쓰는 중 목록 조회가 끊깁니다', '서류가 도착하면 문안 작성 단계에서 멈춥니다.')];
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.stalled = false; K.log(n, '프로그램', `최신 제출 목록 다시 읽음 → ${n.files.join('·')} 접수 확인`, '조회'); });
      const b = K.step(a, (n) => { write(n); n.stage = 4; });
      return [K.frame(a, '최신 제출 목록을 다시 읽었어요', '끊기기 전 기억이 아니라 지금 제출함을 기준으로 합니다.'), K.frame(b, `아직 빠진 “${b.draft.lines.join('·') || '없음'}”만으로 문안 복구`, '복구한 초안도 담당자 승인을 받아야 나갑니다.')];
    }
    return [];
  },
  facts(s, c) {
    const p = phase(s, c);
    return { received: s.files.length, lacking: s.stage >= 2 ? lacking(s, c).length : 0, lines: s.draft ? s.draft.lines.length : 0, waiting: p === 'review' ? 1 : 0, hold: p === 'need' ? 1 : 0, sent: s.sent.length,
      askedAgain: s.sent.reduce((t, e) => t + e.lines.filter((d) => s.files.includes(d)).length, 0), dup: s.dups, phase: p };
  },
  observe(s, c) {
    const p = phase(s, c), l = lacking(s, c);
    if (p === 'ready') return '서류가 도착하기 전입니다.';
    if (p === 'stalled') return '목록 조회가 끊겨 요청서가 비어 있습니다. 나간 안내는 0통입니다.';
    if (p === 'clean') return `필수 서류 ${s.files.length}부가 모두 접수되어 보완 요청은 0건입니다.`;
    return `접수 완료 ${s.files.length}부, 미제출 ${l.length}부(${l.join('·')}). ${{ checking: '대조하는 중입니다.', review: '안내 1통이 승인을 기다립니다.', need: '보완 기한이 비어 승인에 올리지 못했습니다.', rejected: '반려되어 나간 안내는 0통입니다.', sent: `${l.join('·')}만 적은 가상 보완 요청 1건이 나갔습니다.` }[p]}`;
  },
  render(s, c) {
    const p = phase(s, c), lack = lacking(s, c), due = s.due == null ? '' : s.due + '일 안';
    const pdf = (d, o = {}) => K.file({ fid: o.fid || 'f-' + d, name: d + '.pdf', meta: WHO, tone: o.tone, tag: o.tag });
    const colA = K.rowsOf(K.tray(s.started ? '제출함' : '도착할 서류', s.inbox.map((d) => pdf(d)).join('') + (s.again ? pdf('신청서', { fid: 'f-dup-' + (s.dups + 1), tag: '또 옴', tone: 'stop' }) : ''), { count: s.inbox.length + (s.again ? 1 : 0), unit: '부', empty: '체크표로 옮김' }),
      s.dups ? K.tray('중복 파일함', pdf('신청서', { fid: 'f-dup-' + s.dups, tag: `중복 ${s.dups}번`, tone: 'dim' }), { count: s.dups, tone: 'dim' }) : '',
      K.note(`필수 서류 ${REQ(c).length}부: ${REQ(c).join(' · ')}`));
    const need = (d) => K.tag({ fid: 'n-' + d, text: d + ' 1부', sub: due ? due + '에' : '기한 빈칸', tone: 'stop' });
    const table = K.table({ cap: `${WHO} 필수 서류 체크표`, cols: ['필수 서류', '제출 파일', '상태'], rows: REQ(c).map((d) => { const has = s.files.includes(d);
      return { ln: 'row-' + d, tone: s.stage >= 2 && !has ? 'stop' : '', cells: [d, has ? K.h(pdf(d)) : K.h('<span class="wk-empty">빈칸</span>'), K.h(s.stage < 2 ? K.chip(has ? '꽂음' : '확인 전', 'info') : has ? K.chip('접수 완료', 'ok') : K.chip('미제출', 'stop') + (s.stage === 2 ? ' ' + need(d) : ''))] }; }) });
    const letter = s.stage >= 3 && s.draft && s.draft.lines.length ? K.tray('보완 요청서 (편지지)', K.note(`${WHO}님, 아래 서류만 ${due || '(기한 빈칸)'} 보내 주세요.`, s.due == null ? 'stop' : 'info') + s.draft.lines.map(need).join('') + K.note(`이미 낸 ${s.files.join('·')}는 적지 않음`, 'ok'), { count: s.draft.lines.length, unit: '줄' })
      : K.tray('보완 요청서 (편지지)', '', { empty: p === 'stalled' ? '조회 끊김 — 추측해 쓰지 않음' : p === 'clean' ? '빠진 서류 없음 — 쓰지 않음' : '아직 쓰지 않음', tone: p === 'stalled' ? 'bad' : '' });
    const env = (tone, sub) => K.env({ fid: 'env', to: '03', tone, sub });
    const queued = s.stage >= 4 && lack.length && p !== 'sent';
    const colC = K.rowsOf(letter,
      K.tray('안내 대기열', queued ? env(p === 'review' ? 'wait' : 'stop', p === 'review' ? '승인 대기' : p === 'need' ? '기한 빈칸' : '반려됨') : '', { id: 'q', count: queued ? 1 : 0, unit: '통', row: true, empty: '보낼 것 없음' }),
      K.gate({ state: { ready: 'off', checking: 'off', stalled: 'off', clean: 'off', need: 'wait', review: 'wait', rejected: 'no', sent: 'ok' }[p], label: { clean: '보완 요청 0건 — 승인할 것 없음', stalled: '문안 복구 전 — 승인할 것 없음', need: '보완 기한을 넣어야 승인 가능', review: `“${lack.join('·')}” · ${due} 확인 뒤 승인`, sent: '승인됨 · 실제 전송 0건(가상)' }[p] }),
      K.tray('가상 수신함', s.sent.map((e) => env('ok', e.lines.join('·') + '만')).join(''), { count: s.sent.length, unit: '통', row: true, tone: s.sent.length ? 'ok' : '', empty: '도착한 안내 없음' }),
      s.failNext ? K.note('시험 중: 요청서를 쓰는 중 목록 조회가 끊깁니다.', 'stop') : '');
    return K.cols(colA, table, colC);
  },
  manual(c) {
    const req = REQ(c).length, got = c.consent ? 2 : 1, lack = req - got;
    return { before: [{ n: got, what: '도착한 파일을 열어 무슨 서류인지 확인' }, { n: req, what: '필수 목록과 한 줄씩 눈으로 대조' }, ...(lack ? [{ n: 1, what: '어느 서류가 빠졌는지 요청 문구 직접 쓰기' }, { n: 1, what: '안내 보내기' }] : [])], after: lack ? [{ n: 1, what: '누락 서류명과 보완 기한을 보고 승인' }] : [],
      note: '교육용 가정: 필수 목록 대조와 요청서 작성은 프로그램이 하고, 사람은 서류명과 기한을 한 번 확인합니다. 빠진 서류가 없으면 승인할 일도 없습니다.' };
  },
};
