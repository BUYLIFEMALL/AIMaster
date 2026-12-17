// W-071 맞춤 주문 사양 확인 — ‘가로 90, 파랑, 각인 봄’ → AI 추출 → 단위·세로 빈칸 2개 → 보완 질문 2개, 제작 사양 미확정
// (가) 작업물: 주문 원문 말풍선(주문함) · 원문 조각 3개(pc-w·pc-color·pc-text) → 사양 칸 표(AI 상자) · 치수판(점선=미확정) · 보완 질문 말풍선(q-unit·q-h) · 고객 답변 말풍선
// (나) ① 조각 pc-w·pc-color·pc-text 가 주문함 → 사양 칸 표 행으로 이동(AI 제안 칩) ② 치수판에 가로 단위·세로 빈칸 → 치수판 칩 “외곽선 점선 · 미확정” ③ 빈 행 row-w·row-h → 질문 q-unit·q-h 생성(연결선)
// (다) conds.order: 원문 그대로(raw) / ‘가로 90mm, 세로 40mm’로 보완된 주문(full) → 질문 0개 · edge: 고객 답변 90mm·160mm → 범위 초과 1건, 제작 보류
// (라) 기본 start → 질문 2 · 조건 full → 질문 0 · 중복 again → 주문 1건 · 누락(문구 빈칸) → 질문 3 · 반려 fill→reject · 실패 fail→start(색상·문구 판독 실패 2) → retry 2칸만 다시 읽음, 가로 90 보존 · 예외 edge → 초과 1
import * as K from '../kit.js';

const LIM = [10, 150];
const FIELDS = [['w', '가로'], ['h', '세로'], ['color', '색상'], ['text', '문구']];
const orderText = (s, c) => `이름 각인 주문입니다. ${c.order === 'full' ? '가로 90mm, 세로 40mm' : '가로 90'}, 파랑${s.noText ? '' : ', 각인 봄'}으로 부탁해요.`;
const REPLY = { ok: '가로는 90mm, 세로는 40mm예요. 문구는 봄입니다.', over: '가로 90mm, 세로는 160mm로 해 주세요.' };
// 순수 계산: 사양 칸 값 · 빠진 칸 질문 · 허용 범위 초과
function spec(s, c) {
  const dimsOk = c.order === 'full' || !!s.reply, fail = (k) => s.readFail.includes(k);
  const v = { w: { val: '90', unit: dimsOk ? 'mm' : '' }, h: s.reply === 'over' ? { val: '160', unit: 'mm' } : dimsOk ? { val: '40', unit: 'mm' } : null,
    color: fail('color') ? 'fail' : '파랑', text: fail('text') ? 'fail' : s.noText && !s.reply ? '' : '봄' };
  const qs = [];
  if (!v.w.unit) qs.push({ id: 'q-unit', row: 'row-w', text: '가로 90의 단위(mm·cm 등)를 알려 주세요.' });
  if (!v.h) qs.push({ id: 'q-h', row: 'row-h', text: '세로 길이를 단위와 함께 알려 주세요.' });
  if (v.text === '') qs.push({ id: 'q-text', row: 'row-text', text: '각인할 문구를 알려 주세요.' });
  const out = ['w', 'h'].filter((k) => v[k] && v[k].unit && (Number(v[k].val) < LIM[0] || Number(v[k].val) > LIM[1]));
  return { v, qs, out, fails: s.readFail.length };
}
const status = (s, c) => { if (!s.started) return '-'; const r = spec(s, c); return r.fails ? '재판독 대기' : r.out.length ? '제작 보류' : r.qs.length ? '미확정' : s.decision === 'ok' ? '확정' : s.decision === 'no' ? '반려' : '확정 대기'; };
const ready = (s, c) => { const r = spec(s, c); return s.asked && !r.fails && !r.qs.length && !r.out.length; };

export const def = {
  id: 'W-071',
  ask: '‘가로 90’이라고만 적힌 주문, 90mm로 짐작해서 만들어도 될까요?',
  hint: '“각인 주문 1건 받기”를 누르면 AI가 주문 문장에서 사양을 찾습니다.',
  cond0: { order: 'raw' },
  conds: [{ key: 'order', type: 'select', label: '주문 원문', options: [['raw', '가로 90, 파랑, 각인 봄 (원문 그대로)'], ['full', '가로 90mm, 세로 40mm로 보완된 주문']] }],
  metrics: [['questions', '보완 질문', '개'], ['outRange', '범위 초과', '건'], ['readFail', '판독 실패 칸', '칸'], ['confirmed', '확정 사양', '건'], ['status', '제작 사양', '']],
  actions: [
    { key: 'start', role: 'event', label: '각인 주문 1건 받기' },
    { key: 'approve', role: 'human', label: '고객 답변과 허용 범위 대조해 사양 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '사양 확정 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '사양 칸을 다시 대조해 올리기' },
    { key: 'fill', role: 'fix', label: '고객 답변 받기: 90mm · 40mm' },
    { key: 'retry', role: 'fix', label: '판독 실패한 칸만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 주문 다시 들어오기' },
    { key: 'missing', role: 'test', label: '각인 문구가 빠진 주문으로 바꾸기' },
    { key: 'fail', role: 'test', label: '추출 때 색상·문구 판독 실패시키기' },
    { key: 'edge', role: 'test', label: '고객 답변: 가로 90mm, 세로 160mm' },
  ],
  script: ['start'],
  init() { return { started: false, extracted: false, checked: false, asked: false, readFail: [], reread: 0, failNext: false, noText: false, reply: null, decision: null, dup: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const r = spec(s, c);
    return ({ start: !s.started, approve: ready(s, c) && !s.decision, reject: ready(s, c) && !s.decision, revise: s.decision === 'no', fill: s.asked && !r.fails && r.qs.length > 0,
      retry: s.asked && r.fails > 0, again: s.started, missing: s.asked && !r.fails && !s.noText && !s.reply && !s.decision, fail: !s.started && !s.failNext, edge: s.asked && !r.fails && s.reply !== 'over' && s.decision !== 'ok' })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { const r = spec(n, c); if (r.out.length) K.log(n, '프로그램', `세로 ${r.v.h.val}mm > 허용 ${LIM[1]}mm → 범위 초과 ${r.out.length}건 · 제작 보류`, '보류', 'O-71');
      else if (r.qs.length) K.log(n, '프로그램', `빈칸 ${r.qs.length}개 → 보완 질문 ${r.qs.length}개 작성 (임의 단위로 채우지 않음)`, '보류', 'O-71');
      else K.log(n, '프로그램', '치수·색상·문구 모두 확인 → 담당자 확정 대기', '대기', 'O-71'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.extracted = true; K.log(n, '프로그램', '각인 주문 O-71 접수 · 원문 보관', '접수', 'O-71');
        if (n.failNext) { n.readFail = ['color', 'text']; n.failNext = false; K.log(n, 'AI', '치수만 추출 · 색상·문구 판독 실패 → 빈칸으로 둠', '실패', 'O-71'); }
        else K.log(n, 'AI', `원문에서 “${c.order === 'full' ? '가로 90mm, 세로 40mm' : '가로 90'}” · “파랑”${n.noText ? '' : ' · “봄”'} 추출 제안`, '제안', 'O-71'); });
      const b = K.step(a, (n) => { n.checked = true; const r = spec(n, c); K.log(n, '프로그램', r.qs.length ? `치수판 대조: ${r.qs.map((q) => q.row === 'row-w' ? '가로 단위' : q.row === 'row-h' ? '세로' : '문구').join('·')} 빈칸` : `치수 ${r.v.w.val}×${r.v.h.val}mm · 허용 ${LIM[0]}~${LIM[1]}mm 안`, r.qs.length ? '보류' : '대조', 'O-71'); });
      const z = K.step(b, (n) => { n.asked = true; judge(n); });
      const r = spec(z, c);
      return [
        K.frame(a, '① 주문 문장의 조각이 사양 칸으로 옮겨졌어요', a.readFail.length ? '가로 90은 옮겼지만 색상·문구는 읽지 못해 빈칸으로 남겼습니다. 원문은 그대로 보관합니다.' : 'AI는 원문에서 치수·색상·문구를 찾아 칸에 제안만 합니다. 원문 구절과 칸이 이어져 있습니다.', a.readFail.length ? [] : [['mk-w', 'row-w', '원문 → 사양 칸', 'ai']]),
        K.frame(b, r.qs.length ? '② 단위·세로 칸이 비어 치수판이 점선으로 남았어요' : '② 치수판이 실선으로 닫혔어요', r.qs.length ? '“가로 90”에는 단위가 없고 세로는 아예 없습니다. 90mm로 짐작하지 않습니다.' : `가로·세로가 모두 mm로 있고 허용 범위 ${LIM[0]}~${LIM[1]}mm 안입니다.`, r.qs.length ? [['row-w', 'board', '단위 없음', 'stop']] : []),
        K.frame(z, r.qs.length ? `③ 빈칸 ${r.qs.length}개를 묻는 질문을 만들었어요` : '③ 물을 것이 없어요 — 담당자 확정 대기', r.qs.length ? `확인 항목 ${r.qs.length}개, 제작 사양은 아직 미확정입니다. 실제 발송은 0건.` : '고객 답변과 허용 범위를 담당자가 대조해 확정합니다.', r.qs.map((q) => [q.row, q.id, '빈칸 → 질문', 'stop'])),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'ok'; K.log(n, '사람', '고객 답변과 허용 범위 대조 → 90×40mm 파랑 “봄” 사양 확정', '확정', 'O-71'); }), '담당자가 사양을 확정했어요', '확정된 사양만 제작으로 넘어갑니다. 실제 제작 지시는 0건입니다.', [['board', 'gate', '확정', 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '사양 확정 반려 — 제작으로 넘기지 않음', '반려', 'O-71'); }), '반려 — 제작 사양 확정 0건', '사양 칸과 원문, 고객 답변은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '사양 칸 다시 대조 → 확정 대기 (이전 결정 쓰지 않음)', '대기', 'O-71'); }), '다시 확정 대기로', '앞선 반려는 지우지 않고, 새로 대조한 사양만 검토합니다.')];
    if (key === 'fill') { const a = K.step(s, (n) => { n.reply = 'ok'; K.log(n, '사람', '고객 답변 입력: 가로 90mm, 세로 40mm', '보완', 'O-71'); judge(n); }); return [K.frame(a, '고객 답변으로 빈칸을 채웠어요', `질문 ${spec(a, c).qs.length}개 남음. 이미 확인한 색상·문구는 다시 묻지 않습니다.`, [['reply', 'row-h', '답변 → 세로 칸', 'ok']])]; }
    if (key === 'edge') { const a = K.step(s, (n) => { n.reply = 'over'; n.decision = null; K.log(n, '사람', '고객 답변 입력: 가로 90mm, 세로 160mm', '보완', 'O-71'); judge(n); }); return [K.frame(a, '세로 160mm — 허용 범위를 넘었어요', `허용은 ${LIM[0]}~${LIM[1]}mm입니다. 범위 초과 1건, 제작 보류. 150mm로 깎아 확정하지 않습니다.`, [['row-h', 'board', '160 > 150', 'bad']])]; }
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 주문 O-71 다시 들어옴 → 기존 건에 묶음', '제외', 'O-71'); }), '같은 주문이 또 왔어요 — 한 건으로 유지', `질문 ${spec(s, c).qs.length}개는 늘지 않고, 같은 질문을 두 번 만들지 않습니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noText = true; K.log(n, 'AI', '각인 문구 못 찾음 → 빈칸으로 남김', '제안', 'O-71'); judge(n); }); return [K.frame(a, '각인 문구가 빠진 주문이에요', `문구를 지어내지 않고 질문을 하나 더 만듭니다. 질문 ${spec(a, c).qs.length}개.`, [['row-text', 'q-text', '빈칸 → 질문', 'stop']])]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 추출 때 색상·문구를 못 읽어요', '주문을 받으면 치수만 읽히고 두 칸은 판독 실패가 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.reread += n.readFail.length; K.log(n, 'AI', `원문에서 ${n.readFail.map((k) => FIELDS.find((f) => f[0] === k)[1]).join('·')}만 다시 읽기 → “파랑” · “봄”`, '제안', 'O-71'); n.readFail = []; K.log(n, '프로그램', '이미 확인한 가로 90은 그대로 보존', '보존', 'O-71'); judge(n); });
      return [K.frame(a, '판독 실패한 두 칸만 다시 읽었어요', `가로 90은 다시 읽지 않았습니다. 보완 질문 ${spec(a, c).qs.length}개.`, [['mk-c', 'row-color', '다시 읽음', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const r = spec(s, c);
    return { questions: s.asked ? r.qs.length : 0, outRange: s.asked ? r.out.length : 0, readFail: r.fails, reread: s.reread, confirmed: s.decision === 'ok' ? 1 : 0, status: status(s, c), orders: s.started ? 1 : 0, kept: r.v.w.val };
  },
  observe(s, c) {
    if (!s.started) return '각인 주문이 오기 전입니다.'; const r = spec(s, c), st = status(s, c);
    if (st === '재판독 대기') return `색상·문구 ${r.fails}칸을 읽지 못했습니다. 원문은 보관되어 있고 확정은 0건입니다.`;
    if (st === '제작 보류') return `세로 ${r.v.h.val}mm가 허용 범위를 넘어 제작 보류입니다.`;
    if (st === '미확정') return `보완 질문 ${r.qs.length}개, 제작 사양은 미확정입니다.`;
    return `사양 ${r.v.w.val}×${r.v.h.val}mm 파랑, 상태는 ${st}입니다.`;
  },
  render(s, c) {
    const r = spec(s, c), st = status(s, c), pieces = [['w', c.order === 'full' ? '가로 90mm' : '가로 90'], ...(c.order === 'full' ? [['h', '세로 40mm']] : []), ['color', '파랑'], ...(s.noText ? [] : [['text', '각인 봄']])];
    const marks = s.extracted ? pieces.map(([k, t]) => ({ text: t, fid: k === 'w' ? 'mk-w' : k === 'color' ? 'mk-c' : 'mk-' + k, tone: r.v[k] === 'fail' ? 'stop' : 'ai' })) : [];
    const order = K.tray(s.started ? '주문함 — 원문 보관' : '도착할 주문', K.bubble({ fid: 'order', who: 'cust', name: '가상 고객 · 주문 O-71', html: K.mark(orderText(s, c), marks) })
      + (s.extracted ? '' : `<div class="wk-stackv">${pieces.map(([k, t]) => K.tag({ fid: 'pc-' + k, text: t, sub: '원문 조각' })).join('')}</div>`)
      + (s.reply ? K.bubble({ fid: 'reply', ln: 'reply', who: 'cust', name: '고객 답변', text: REPLY[s.reply] }) : '') + (s.dup ? K.note(`같은 주문 ${s.dup}번 더 → 한 건으로 유지`) : ''), { count: 1 });
    const cell = (k) => { const x = r.v[k]; if (x === 'fail') return ['', ['판독 실패', 'bad']]; if (k === 'w') return [x.val + (x.unit || ''), x.unit ? (r.out.includes('w') ? ['범위 초과', 'bad'] : ['확인', 'ok']) : ['단위 없음', 'stop']];
      if (k === 'h') return x ? [x.val + x.unit, r.out.includes('h') ? ['범위 초과', 'bad'] : ['확인', 'ok']] : ['', ['빈칸', 'stop']]; return [x, x ? ['확인', 'ok'] : ['빈칸', 'stop']]; };
    const tbl = K.table({ cap: '사양 칸 (원문 근거)', cols: ['칸', '값', '상태'], rows: FIELDS.map(([k, lb]) => { const [v, ch] = cell(k); return { fid: pieces.some((p) => p[0] === k) ? 'pc-' + k : undefined, ln: 'row-' + k, tone: ch[1] === 'ok' ? '' : ch[1], cells: [lb, v || '—', K.h(K.chip(ch[0], ch[1]))] }; }) });
    const ai = s.extracted ? K.aiBox('주문 사양 추출 — 원문 근거와 함께', tbl) : K.tray('사양 칸', '', { empty: '아직 추출 전' });
    const closed = s.checked && !r.qs.length && !r.fails;
    const board = s.checked ? K.doc({ fid: 'board', title: '치수판', tag: r.out.length ? '범위 초과 · 보류' : closed ? '실선 · 치수 확인' : '외곽선 점선 · 미확정', tone: r.out.length ? 'bad' : closed ? 'ok' : 'stop',
      lines: [['가로', r.v.w.val + (r.v.w.unit || ' (단위?)'), r.v.w.unit ? '' : 'miss'], ['세로', r.v.h ? r.v.h.val + r.v.h.unit : '', r.v.h ? (r.out.includes('h') ? 'miss' : '') : 'miss'], ['허용', `${LIM[0]}~${LIM[1]}mm`]] }) : '';
    const qs = K.tray('보완 질문 (가상 · 발송 0)', s.asked ? r.qs.map((q) => K.bubble({ fid: q.id, who: 'staff', name: '담당자 확인 필요', text: q.text })).join('') : '', { count: s.asked ? r.qs.length : 0, unit: '개', tone: r.qs.length ? 'stop' : '', empty: s.asked ? '물을 것 없음' : '아직 없음' });
    const g = K.gate({ who: '담당자', state: !s.asked || r.fails || r.qs.length || r.out.length ? 'off' : s.decision === 'ok' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: r.out.length ? '범위 초과 — 확정할 수 없음' : s.decision === 'ok' ? '사양 확정 · 제작 지시 0건' : st === '확정 대기' ? '고객 답변과 허용 범위 대조' : undefined });
    return K.cols(order, K.rowsOf(ai, board), K.rowsOf(qs, g, s.failNext ? K.note('시험 중: 다음 추출에서 색상·문구 판독 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '주문 문장을 읽고 사양을 옮겨 적기' }, { n: 1, what: '단위와 빠진 치수 찾기' }, { n: 1, what: '허용 범위 표와 대조' }, { n: 1, what: '고객에게 물을 문장 쓰기' }], after: [{ n: 1, what: 'AI가 찾은 칸과 원문 비교' }, { n: 1, what: '고객 답변과 범위 대조해 확정' }], note: '교육용 가정: 사양 추출 제안은 AI가, 빈칸 찾기·범위 대조·질문 문장은 프로그램이 하고, 사람은 대조와 확정만 합니다.' }; },
};
