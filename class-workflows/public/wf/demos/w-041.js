// W-041 견적 문의 접수부터 발송까지 — 메일 “3시간” 추출 → 승인 단가 20만 원 × 3 = 60만 원 → 승인 → 가상 발송 1건
import * as K from '../kit.js';

const mailText = (h) => h == null ? '안녕하세요. 다음 달 직원 대상 강의를 부탁드리고 싶습니다. 견적 부탁드립니다.' : `안녕하세요. 다음 달 직원 대상 강의 ${h}시간을 부탁드리고 싶습니다. 추가 비용 없이 견적 부탁드립니다.`;
const hoursOf = (s, c) => s.noHours ? null : c.hours;
const totalOf = (s, c) => { const h = hoursOf(s, c); return h == null || !c.rate ? null : h * c.rate; };
const phase = (s) => !s.started ? 'ready' : s.q.st;      // draft(계산 중) · hold(값 없음) · review · rejected · approved · sent · unknown · failed

export const def = {
  id: 'W-041',
  ask: '단가표를 못 찾았는데 메일이 먼저 나가 버리면 어떻게 될까요?',
  hint: '“견적 문의 메일 받기”를 누르면 메일 한 통이 도착합니다.',
  cond0: { hours: 3, rate: 200000 },
  conds: [
    { key: 'hours', type: 'range', label: '요청 시간(수량)', min: 1, max: 8, step: 1, unit: '시간' },
    { key: 'rate', type: 'select', label: '승인 단가표의 강의 단가', options: [[200000, '시간당 20만 원 (승인됨)'], [0, '단가 비어 있음']] },
  ],
  metrics: [['hours', '추출한 시간', '시간'], ['total', '견적 금액', ''], ['drafts', '견적 초안', '건'], ['waiting', '승인 대기', '건'], ['sent', '가상 발송', '건'], ['ver', '견적 판', '판']],
  actions: [
    { key: 'start', role: 'event', label: '견적 문의 메일 받기' },
    { key: 'approve', role: 'human', label: '단가·조건·수신처 확인하고 발송 승인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '견적을 고쳐 새 판으로 다시 올리기' },
    { key: 'fill', role: 'fix', label: '고객에게 확인한 시간 입력하기' },
    { key: 'lookup', role: 'fix', label: '견적 번호·판으로 발송 이력 조회' },
    { key: 'retry', role: 'fix', label: '미발송이 확인된 건만 다시 보내기' },
    { key: 'again', role: 'test', label: '같은 문의 메일 다시 받기' },
    { key: 'missing', role: 'test', label: '시간이 안 적힌 메일로 바꾸기' },
    { key: 'unknown', role: 'test', label: '다음 발송에서 응답 끊기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, extracted: false, calc: false, noHours: false, q: { no: 'Q-041', ver: 1, st: 'none' }, sent: 0, tries: 0, unkNext: false, dup: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review' && totalOf(s, c) != null, reject: p === 'review', revise: p === 'rejected', fill: s.started && s.noHours, lookup: p === 'unknown', retry: p === 'failed',
      again: s.started, missing: (p === 'review' || p === 'hold') && !s.noHours, unknown: p === 'review' && !s.unkNext })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { n.q.st = totalOf(n, c) == null ? 'hold' : 'review'; };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.q.st = 'draft'; K.log(n, '프로그램', '견적 문의 메일 1통 접수', '접수', 'M1'); });
      const b = K.step(a, (n) => { n.extracted = true; K.log(n, 'AI', hoursOf(n, c) == null ? '요청 시간 못 찾음 → 빈칸으로 남김' : `메일에서 “${hoursOf(n, c)}시간” 추출 제안`, '제안', 'M1'); });
      const z = K.step(b, (n) => { n.calc = true; settle(n); const t = totalOf(n, c);
        K.log(n, '프로그램', t == null ? (c.rate ? '수량 없음 → 총액 미정' : '단가표에 단가 없음 → 총액 미정') : `단가 ${K.won(c.rate)} × ${hoursOf(n, c)}시간 = ${K.won(t)}`, t == null ? '보류' : '계산', n.q.no);
        if (t != null) K.log(n, '프로그램', `견적 ${n.q.no} ${n.q.ver}판 승인 대기 — 발송 멈춤`, '대기', n.q.no); });
      const t = totalOf(z, c);
      return [
        K.frame(a, '① 견적 문의 메일이 도착했어요', '고객이 쓴 원문은 그대로 보관합니다.'),
        K.frame(b, hoursOf(b, c) == null ? '② AI가 시간을 찾지 못했어요' : `② AI가 “${hoursOf(b, c)}시간”을 찾아 칸에 옮겼어요`, 'AI는 글에서 값을 찾아 제안만 합니다. 원문 구절이 옆에 남아 사람이 비교할 수 있습니다.', hoursOf(b, c) == null ? [] : [['mk-h', 'x-h', '원문 → 추출 칸', 'ai']]),
        K.frame(z, t == null ? '③ 총액 미정 — 승인할 수 없어요' : `③ ${K.num(c.rate / 10000)}만 원 × ${hoursOf(z, c)} = ${K.num(t / 10000)}만 원, 봉투는 승인 앞에서 멈춤`, t == null ? (c.rate ? '시간이 없어 계산을 멈췄습니다.' : '단가가 비어 있습니다. 0원으로 넘기지 않고 “확인 대상”으로 남깁니다. 발송 0건.') : '곱셈은 프로그램이 합니다. 승인 전에는 발송 단계가 실행되지 않습니다.', t == null ? [] : [['rate', 'q-total', '단가표와 대조', 'ok'], ['mailq', 'gate', '승인 전 발송 0건', 'wait']]),
      ];
    }
    const send = (n) => { n.tries++; if (n.unkNext) { n.unkNext = false; n.q.st = 'unknown'; K.log(n, '프로그램', `견적 ${n.q.no} ${n.q.ver}판 발송 — 응답 없음`, '미상', n.q.no); } else { n.q.st = 'sent'; n.sent++; K.log(n, '프로그램', `견적 ${n.q.no} ${n.q.ver}판 가상 보낸함 등록 · 이력 1줄`, '성공', n.q.no); } };
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.q.st = 'approved'; K.log(n, '사람', `단가·조건·수신처 확인 → ${n.q.ver}판 발송 승인`, '승인', n.q.no); });
      const b = K.step(a, send);
      return [K.frame(a, `승인 — ${a.q.ver}판만 보낼 수 있어요`, '승인은 이 판에만 유효합니다. 금액이 바뀌면 다시 받아야 합니다.'), K.frame(b, b.q.st === 'sent' ? '가상 보낸함에 1건, 이력에 1줄' : '보냈는지 알 수 없어요 — 결과 미상', b.q.st === 'sent' ? '견적 번호와 판으로 한 번만 등록됩니다.' : '다시 보내기 전에 발송 이력부터 조회합니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.q.st = 'rejected'; K.log(n, '사람', `${n.q.ver}판 반려 — 발송하지 않음`, '반려', n.q.no); }), '반려 — 나간 견적은 0건', '초안과 원문은 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.q.ver++; settle(n); K.log(n, '프로그램', `${n.q.ver}판 작성 — 이전 판 승인은 쓰지 않음`, '대기', n.q.no); }), '새 판으로 다시 승인 대기', '최신 판만 검토합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 문의 M1 재전달 → 기존 견적에 묶음', '제외', 'M1'); }), '같은 문의가 또 전달됐어요', `견적은 ${s.q.no} 한 건, 발송은 ${s.sent}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noHours = true; settle(n); K.log(n, 'AI', '요청 시간 못 찾음 → 빈칸으로 남김', '제안', 'M1'); K.log(n, '프로그램', '수량 없음 → 총액 미정 · 보완 대기', '보류', n.q.no); }), '메일에 시간이 안 적혀 있어요', 'AI가 값을 지어내지 않고 빈칸으로 둡니다. 총액 미정, 승인 불가, 발송 0건.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noHours = false; settle(n); K.log(n, '사람', `고객 확인 → ${c.hours}시간 입력`, '보완', 'M1'); if (totalOf(n, c) != null) K.log(n, '프로그램', `단가 ${K.won(c.rate)} × ${c.hours}시간 = ${K.won(totalOf(n, c))} · 승인 대기`, '계산', n.q.no); }), '확인한 시간으로 다시 계산했어요', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 다음 발송에서 응답이 끊깁니다', '승인한 뒤 결과가 “미상”이 됩니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { n.q.st = 'failed'; K.log(n, '프로그램', `발송 이력 조회(${n.q.no} · ${n.q.ver}판) → 미발송 확인`, '실패 확정', n.q.no); }), '이력을 조회하니 “미발송”이었어요', '확인 전에는 다시 보내지 않았습니다. 이제 다시 보낼 수 있습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.q.st = 'approved'; send(n); }), '미발송이 확인된 건만 다시 보냈어요', '가상 발송은 모두 합쳐 1건입니다.')];
    return [];
  },
  facts(s, c) {
    const t = totalOf(s, c), p = phase(s);
    return { hours: s.extracted && hoursOf(s, c) != null ? hoursOf(s, c) : '-', total: !s.calc ? '-' : t == null ? '미정' : K.won(t), totalNum: s.calc ? t : null, drafts: s.calc ? 1 : 0, waiting: p === 'review' ? 1 : 0, sent: s.sent, ver: s.started ? s.q.ver : 0, tries: s.tries, phase: p };
  },
  observe(s, c) {
    const p = phase(s), t = totalOf(s, c);
    if (p === 'ready') return '견적 문의가 오기 전입니다.';
    if (p === 'hold') return `총액 미정(${c.rate ? '요청 시간' : '단가'} 없음). 승인할 수 없고 발송은 0건입니다.`;
    if (p === 'review') return `견적 ${K.won(t)} ${s.q.ver}판이 승인을 기다립니다. 발송 ${s.sent}건.`;
    if (p === 'rejected') return '반려됨. 발송 0건, 초안은 남아 있습니다.';
    if (p === 'unknown') return '발송 결과 미상. 이력 조회 전에는 다시 보내지 않습니다.';
    if (p === 'failed') return '미발송 확인. 다시 보낼 수 있습니다.';
    return `견적 ${t == null ? '' : K.won(t) + ' '}가상 발송 ${s.sent}건.`;
  },
  render(s, c) {
    const p = phase(s), h = hoursOf(s, c), t = totalOf(s, c);
    const mail = !s.started ? K.tray('받은 메일함', '', { empty: '아직 문의 없음' }) : K.tray('받은 메일함 — 원문', K.bubble({ fid: 'mail', who: 'cust', name: '가상 고객 · M1', html: K.mark(mailText(h), s.extracted && h != null ? [{ text: h + '시간', fid: 'mk-h', tone: 'ai' }] : []) }) + (s.dup ? K.note(`같은 메일 ${s.dup}번 더 도착 → 한 건으로 유지`) : ''), { count: 1, unit: '통' });
    const ex = s.extracted ? K.aiBox('문의 조건 추출', K.doc({ title: '추출 칸', small: true, tone: 'ai', lines: [['요청 시간', h == null ? '' : h + '시간', h == null ? 'miss' : 'hit'], ['추가 조건', h == null ? '' : '추가 비용 없음']], ln: 'x-h', foot: h == null ? '원문에 없어 비워 둠 — 사람 확인 필요' : '원문 구절과 비교해 주세요' })) : '';
    const price = K.table({ cap: '승인 단가표', id: 'rate', cols: ['항목', '단가', '상태'], rows: [{ tone: c.rate ? '' : 'stop', cells: ['강의(시간당)', c.rate ? K.won(c.rate) : '', K.h(c.rate ? K.chip('승인됨', 'ok') : K.chip('단가 없음', 'stop'))] }] });
    const quote = s.calc ? K.sheet({ fid: 'quote', title: `견적서 ${s.q.no}`, tag: `${s.q.ver}판`, tone: t == null ? 'stop' : p === 'sent' ? 'ok' : '', rows: [['항목', '강의'], ['수량', h == null ? '확인 필요' : h + '시간', h == null ? 'miss' : ''], ['단가', c.rate ? K.won(c.rate) : '확인 필요', c.rate ? '' : 'miss']], total: t == null ? '미정' : K.won(t), totalLabel: '합계', ln: 'q-total' }) : K.tray('견적서', '', { empty: '아직 계산 전' });
    const envTone = { review: 'wait', approved: 'ok', unknown: 'stop', failed: 'bad', rejected: 'bad' }[p];
    const waiting = ['review', 'approved', 'unknown', 'failed', 'rejected'].includes(p);
    const q = K.tray('발송 대기', waiting ? K.env({ fid: 'env', to: s.q.no, sub: { review: '승인 대기', approved: '승인됨', unknown: '결과 미상', failed: '미발송 확인', rejected: '반려' }[p], tone: envTone }) : '', { count: waiting ? 1 : 0, id: 'mailq', row: true, empty: p === 'hold' ? '총액 미정 — 만들 수 없음' : '없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : ['approved', 'sent', 'unknown', 'failed'].includes(p) ? 'ok' : 'off', label: p === 'hold' ? '총액 미정이라 승인할 수 없음' : p === 'review' ? '적용 단가·추가 조건·수신처 검토' : undefined });
    const outbox = K.tray('가상 보낸함 · 이력', s.sent ? K.env({ fid: 'env', to: s.q.no, sub: `${s.q.ver}판 발송`, tone: 'ok' }) : '', { count: s.sent, tone: s.sent ? 'ok' : '', row: true, empty: '보낸 견적 없음' });
    return K.cols(K.rowsOf(mail, ex), K.rowsOf(price, quote), K.rowsOf(q, g, outbox, s.unkNext ? K.note('시험 중: 다음 발송에서 응답 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '메일을 읽고 시간·조건 찾기' }, { n: 1, what: '단가표 파일을 찾아 열기' }, { n: 1, what: '계산기로 곱하기' }, { n: 1, what: '견적 메일을 새로 쓰기' }, { n: 1, what: '보내기' }], after: [{ n: 1, what: 'AI가 찾은 값과 원문 비교' }, { n: 1, what: '단가·조건·수신처 보고 발송 승인' }], note: '교육용 가정: 값 찾기는 AI가 제안하고 계산은 프로그램이 합니다. 사람은 원문 대조와 승인, 두 번만 합니다.' }; },
};
