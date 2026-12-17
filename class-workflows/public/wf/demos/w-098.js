// W-098 외주 작업비 정산 준비 — 영상 10편 청구 · 편당 5만 · 검수 승인 8 · 대기 2 → 검토 대상 8편 40만 · 대기분 10만 · 실제 지급 0원
/* 설계
 (가) 작업물과 통: 영상 번호표 n-01~n-10(납품 영상 → 청구서 줄 → 승인분은 청구서에 남고 나머지는 검수함) · 청구서 INV-1 10줄(표)
     · 단가표(편당 5만) · 지급 검토표(승인분·대기분·실제 지급 0) · 담당자 관문
 (나) ① 번호표 n-01~n-10 이 “납품 영상” → 청구서 10줄 앞으로 이동
     ② 승인 도장 8줄 칩 “승인” + 청구서 → 단가표 연결선, n-09·n-10 은 청구서 → 검수함으로 이동
     ③ 검토표에 승인분 40만 · 대기분 10만 · 실제 지급 0원이 나뉘어 나타남
 (다) conds approvedN(검수 승인 편수) 9 → 45만·대기 1 / rate(단가) 비우면 금액 계산 보류(edge)
 (라) 기본 start → 승인 8·40만·대기 2·지급 0 / 승인 9 → 45만·대기 1 / again(같은 청구서) → 10줄·청구서 1 / missing(V03 검수 결과 빈칸) → 승인 7·확인 필요 1·35만
     / reject → 지급 0·반려 / fail(검수 동기화 끊김)+start → 승인 6·미확인 4·30만 → retry(미확인 편만) → 승인 8·40만·같은 청구서 / rate 비움 → 승인 8·계산 보류
     원고 밖 숫자: 동기화가 6편째에서 끊김 · 빈칸 시험 대상 V03
*/
import * as K from '../kit.js';

const N10 = Array.from({ length: 10 }, (_, i) => i + 1), vid = (i) => 'V' + String(i).padStart(2, '0');
const stOf = (s, c, i) => i > s.readN ? 'unread' : i === 3 && s.noV03 ? 'unknown' : i <= c.approvedN ? 'ok' : 'wait';
const count = (s, c, st) => !s.stamped ? 0 : N10.filter((i) => stOf(s, c, i) === st).length;
const man = (n) => n == null ? '계산 보류' : `${K.num(n / 10000)}만 원`;
const WORD = { ok: '승인', wait: '검수 대기', unknown: '확인 필요', unread: '미확인' }, TONE = { ok: 'ok', wait: 'wait', unknown: 'stop', unread: 'stop' };

export const def = {
  id: 'W-098',
  ask: '10편을 청구했는데 8편만 검수를 통과했다면, 얼마를 지급 검토해야 할까요?',
  hint: '“외주 청구서 도착”을 누르면 영상 번호표가 청구서 줄에 붙습니다.',
  cond0: { approvedN: 8, rate: 50000 },
  conds: [
    { key: 'approvedN', type: 'range', label: '검수 승인 편수', min: 0, max: 10, step: 1, unit: '편' },
    { key: 'rate', type: 'select', label: '약정 단가', options: [[50000, '편당 5만 원'], [0, '단가 비어 있음']] },
  ],
  metrics: [['approved', '승인', '편'], ['pending', '검수 대기', '편'], ['amountTxt', '검토 금액', ''], ['unread', '미확인', '편'], ['paid', '실제 지급', '원'], ['adopt', '검토표', '']],
  actions: [
    { key: 'start', role: 'event', label: '외주 청구서 도착' },
    { key: 'approve', role: 'human', label: '편별 검수·약정 단가 확인 → 검토표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '검토표 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '검수 내역 다시 대조해 올리기' },
    { key: 'fill', role: 'fix', label: '검수 기록 보고 V03 결과 입력' },
    { key: 'retry', role: 'fix', label: '미확인 편 번호만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 청구서 다시 도착' },
    { key: 'missing', role: 'test', label: 'V03 검수 결과 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 검수 동기화 도중 끊기게 하기' },
  ],
  script: ['start'],
  init() { return { arrived: false, stamped: false, sheet: false, readN: 10, failNext: false, noV03: false, dup: 0, adopt: 'none', log: [], clock: 15 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.arrived, approve: s.sheet && s.adopt === 'review' && c.rate > 0 && s.readN === 10 && !s.noV03, reject: s.sheet && s.adopt === 'review', revise: s.adopt === 'rejected', fill: s.noV03, retry: s.sheet && s.readN < 10,
      again: s.arrived, missing: s.sheet && !s.noV03 && s.readN >= 3, fail: !s.arrived && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.arrived = true; K.log(n, '프로그램', '청구서 INV-1 도착 · 10줄 · 영상 번호 V01~V10 붙임', '접수', 'INV-1'); });
      const b = K.step(a, (n) => { n.stamped = true; if (n.failNext) { n.failNext = false; n.readN = 6; K.log(n, '프로그램', '검수 기록 동기화 V01~V06에서 끊김 → V07~V10 미확인', '실패', 'INV-1'); }
        K.log(n, '프로그램', `검수 승인 ${count(n, c, 'ok')}편 · 대기 ${count(n, c, 'wait')}편${count(n, c, 'unread') ? ` · 미확인 ${count(n, c, 'unread')}편` : ''}`, '대조', 'INV-1'); });
      const z = K.step(b, (n) => { n.sheet = true; n.adopt = 'review'; K.log(n, '프로그램', c.rate ? `승인 ${count(n, c, 'ok')}편 × ${man(c.rate)} = ${man(count(n, c, 'ok') * c.rate)} · 실제 지급 0원` : '약정 단가 빈칸 → 금액 계산 보류', c.rate ? '계산' : '보류', 'INV-1'); });
      const ok = count(b, c, 'ok'), rest = 10 - ok;
      return [
        K.frame(a, '① 청구서 10줄 앞에 영상 번호표가 붙었어요', '청구한 영상 하나하나가 번호로 구별됩니다.'),
        K.frame(b, `② 승인 도장 ${ok}개만 단가표와 이어지고 ${rest}편은 검수함으로`, b.readN < 10 ? '동기화가 끊겨 V07부터는 결과를 모릅니다. 모르는 편은 승인으로 치지 않습니다.' : '검수를 통과한 편만 금액 계산에 들어갑니다. 대기 편은 지우지 않고 따로 둡니다.', [['inv', 'rate', `승인 ${ok}편`, 'ok'], ...(rest ? [['inv', 'box', `${rest}편 대기`, 'wait']] : [])]),
        K.frame(z, c.rate ? `③ 검토표: 승인분 ${man(ok * c.rate)} · 대기분 ${man(rest * c.rate)}` : '③ 단가가 비어 금액 계산을 멈췄어요', c.rate ? '두 금액을 나눠 적습니다. 실제 지급은 0원, 결정은 담당자가 합니다.' : `승인 ${ok}편은 그대로 두고 금액만 보류합니다. 0원으로 적지 않습니다.`, [['rate', 'sheet', '단가 적용', c.rate ? 'ok' : 'stop']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `편별 검수 내역·약정 단가 확인 → 검토표 채택(${man(count(n, c, 'ok') * c.rate)})`, '채택', 'INV-1'); }), '담당자가 지급 검토표를 채택했어요', '이것은 지급 준비까지입니다. 실제 송금은 0원입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '검토표 반려 — 청구서·검수 기록은 보존', '반려', 'INV-1'); }), '반려 — 지급 0원, 청구서는 남아 있어요', '고쳐서 다시 올리면 최신 검수 내역으로 다시 봅니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', '검수 내역 다시 대조 → 검토 대기', '대기', 'INV-1'); }), '다시 검토를 기다려요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 청구서 INV-1 다시 도착 → 기존 청구서에 묶음 · 줄 추가 0', '제외', 'INV-1'); }), '같은 청구서가 또 도착했어요', `청구서는 1장, 10줄 그대로입니다. 검토 금액 ${man(c.rate ? count(s, c, 'ok') * c.rate : null)}.`, [['dupInv', 'inv', '같은 청구서', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noV03 = true; n.adopt = 'review'; K.log(n, '프로그램', 'V03 검수 결과 빈칸 → 승인으로 치지 않음 · 확인 필요', '보류', 'V03'); }), 'V03 검수 결과가 비었어요', '빈칸을 승인으로도 불합격으로도 보지 않습니다. V03은 검수함으로, 금액에서 빠집니다.', [['n-03', 'box', '확인 필요', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noV03 = false; K.log(n, '사람', `검수 기록 확인 → V03 ${3 <= c.approvedN ? '승인' : '대기'} 입력`, '보완', 'V03'); }), 'V03 결과를 채워 다시 계산했어요', '보완한 편만 다시 봅니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 검수 동기화가 끊깁니다', 'V06까지만 읽히고 V07~V10은 미확인이 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { const from = n.readN + 1; n.readN = 10; K.log(n, '프로그램', `미확인 ${vid(from)}~V10만 다시 읽음 → 같은 청구서 INV-1 갱신`, '복구', 'INV-1'); K.log(n, '프로그램', `승인 ${count(n, c, 'ok')}편 · ${man(c.rate ? count(n, c, 'ok') * c.rate : null)}`, '계산', 'INV-1'); });
      return [K.frame(a, '미확인 편만 다시 읽어 같은 청구서를 고쳤어요', `V01~V${String(s.readN).padStart(2, '0')}은 다시 읽지 않았고 새 청구서도 만들지 않았습니다. 승인 ${count(a, c, 'ok')}편.`, [['inv', 'sheet', '갱신', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const ok = count(s, c, 'ok'), amount = !s.sheet ? 0 : c.rate ? ok * c.rate : '계산 보류';
    return { lines: s.arrived ? 10 : 0, invoices: s.arrived ? 1 : 0, approved: ok, pending: count(s, c, 'wait'), unknown: count(s, c, 'unknown'), unread: count(s, c, 'unread'), amount, amountTxt: !s.sheet ? '-' : man(c.rate ? ok * c.rate : null), paid: 0, dup: s.dup,
      adopt: { none: '-', review: '검토 대기', adopted: '채택', rejected: '반려' }[s.adopt] };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.arrived ? '청구서가 오기 전입니다.' : `승인 ${f.approved}편, 대기 ${f.pending}편${f.unread ? `, 미확인 ${f.unread}편` : ''}${f.unknown ? ', 확인 필요 1편' : ''}. 검토 금액 ${f.amountTxt}, 실제 지급 0원.`; },
  render(s, c) {
    const st = (i) => s.stamped ? stOf(s, c, i) : 'none';
    const nt = (i) => K.tag({ fid: 'n-' + String(i).padStart(2, '0'), text: vid(i), sub: s.stamped ? WORD[st(i)] : '영상', tone: s.stamped ? TONE[st(i)] : '' });
    const shelf = K.tray('납품 영상', !s.arrived ? N10.map(nt).join('') : (s.dup ? K.tag({ fid: 'dupInv', text: 'INV-1 다시', sub: `${s.dup}번 · 제외`, tone: 'dim' }) : ''), { row: true, count: s.arrived ? 0 : 10, unit: '편', empty: '청구서에 붙음' });
    const inv = K.table({ cap: '청구서 INV-1 (10줄)', id: 'inv', cols: ['줄', '번호표', '검수'], rows: N10.map((i) => ({ tone: s.stamped ? TONE[st(i)] : '', cells: [String(i), s.arrived && (!s.stamped || st(i) === 'ok') ? K.h(nt(i)) : '→ 검수함', s.stamped ? K.h(K.chip(WORD[st(i)], TONE[st(i)])) : '-'] })) });
    const out = s.stamped ? N10.filter((i) => st(i) !== 'ok') : [];
    const box = K.tray('검수함', out.map(nt).join(''), { id: 'box', row: true, count: out.length, unit: '편', tone: out.length ? 'wait' : '', empty: s.stamped ? '남은 편 없음' : '아직 대조 전' });
    const rate = K.table({ cap: '약정 단가표', id: 'rate', cols: ['항목', '단가'], rows: [{ tone: c.rate ? '' : 'stop', cells: ['영상 1편', c.rate ? K.won(c.rate) : K.h(K.chip('비어 있음', 'stop'))] }] });
    const ok = count(s, c, 'ok');
    const sheet = s.sheet ? K.sheet({ fid: 'sheet', title: '지급 검토표 INV-1', tag: { review: '검토 대기', adopted: '채택', rejected: '반려' }[s.adopt] || '', tone: c.rate ? (s.adopt === 'rejected' ? 'bad' : 'wait') : 'stop', rows: [['승인분', `${ok}편 · ${man(c.rate ? ok * c.rate : null)}`, 'hit'], ['대기분', `${out.length}편 · ${man(c.rate ? out.length * c.rate : null)}`], ['실제 지급', '0원']], total: man(c.rate ? ok * c.rate : null), totalLabel: '검토 금액' }) : K.tray('지급 검토표', '', { id: 'sheet', empty: '아직 계산 전' });
    const g = K.gate({ who: '담당자', state: s.adopt === 'review' ? 'wait' : s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'off', label: s.sheet && !c.rate ? '단가 빈칸 — 채택할 수 없음' : s.sheet && s.readN < 10 ? '미확인 편이 남아 채택 보류' : s.adopt === 'adopted' ? '채택 · 실제 지급 0원' : s.adopt === 'review' ? '편별 검수 내역과 약정 단가 확인' : undefined });
    return K.cols(K.rowsOf(shelf, inv), K.rowsOf(box, rate, s.failNext ? K.note('시험 중: 다음 동기화가 끊김', 'stop') : ''), K.rowsOf(sheet, g));
  },
  manual(c) { return { before: [{ n: 10, what: '청구 줄마다 검수 기록 찾아 대조' }, { n: 1, what: '승인 편수 세기' }, { n: 1, what: '단가를 곱해 지급액 계산' }], after: [{ n: 1, what: '편별 검수 내역과 단가 확인 후 채택' }], note: `교육용 가정: 청구 ${10}줄과 검수 기록 대조, 금액 계산은 프로그램이 하고, 사람은 검토표를 한 번 확인합니다. 승인 ${c.approvedN}편 기준.` }; },
};
