// W-027 문서 개정 전후 비교 — 조항 A~D: A·B 낱말 1개씩 수정, D가 C 앞으로 이동 → 수정 2 · 이동 1 · 삭제 0, 두 판 문구를 나란히 + AI 요약
import * as K from '../kit.js';

const OLD = [['A', '신청은 7일 전까지 받는다.'], ['B', '결과는 전화로 알린다.'], ['C', '비용은 기관이 부담한다.'], ['D', '문의는 운영 담당자에게 한다.']].map(([id, text]) => ({ id, text }));
const NEWTEXT = { A: '신청은 10일 전까지 받는다.', B: '결과는 문자로 알린다.', C: OLD[2].text, D: OLD[3].text };
// 개정판 조항 목록(실제 순서). key 는 화면 조각 번호, id 는 식별번호(없으면 null).
function newDoc(s, c) {
  const it = (id, key) => ({ id: id === 'B' && s.noIdB ? null : id, key: key || id, text: NEWTEXT[id] });
  if (c.dPos === 'dup') return [it('A'), it('B'), { id: null, key: 'X1', text: NEWTEXT.D }, it('C'), { id: null, key: 'X2', text: NEWTEXT.D }];
  return (c.dPos === 'moved' ? ['A', 'B', 'D', 'C'] : ['A', 'B', 'C', 'D']).map((id) => it(id));
}
const words = (a, b) => { const x = a.split(' '), y = b.split(' '); return x.map((w, i) => (w !== y[i] ? [w, y[i]] : null)).filter(Boolean)[0] || [a, b]; };
// 순수 계산(프로그램): 식별번호로 짝을 찾고, 문구가 다르면 수정, 앞선 조항을 건너뛰어 올라왔으면 이동. 번호가 없으면 삭제·이동을 단정하지 않고 보류한다.
function compare(s, c) {
  const N = newDoc(s, c), out = [], common = OLD.filter((o) => N.some((n) => n.id === o.id)), rank = (list, id) => list.filter((x) => common.some((k) => k.id === x.id)).findIndex((x) => x.id === id);
  for (const o of OLD) {
    const j = N.findIndex((n) => n.id === o.id);
    if (j < 0) { const cand = N.filter((n) => n.id == null && n.text === o.text).length; out.push({ id: o.id, kind: 'hold', cand, from: cand ? `${OLD.indexOf(o) + 1}번째 자리` : o.text, to: cand ? `같은 문구 후보 ${cand}곳` : '번호 없는 조항 — 확인 필요' }); continue; }
    if (N[j].text !== o.text) { const [w0, w1] = words(o.text, N[j].text); out.push({ id: o.id, kind: 'edit', from: o.text, to: N[j].text, w0, w1 }); }
    const r0 = rank(OLD, o.id), r1 = rank(N, o.id);
    if (r1 < r0) out.push({ id: o.id, kind: 'move', from: `${r0 + 1}번째 자리`, to: `${r1 + 1}번째 자리`, before: common.map((k) => k.id).find((k) => rank(OLD, k) < r0 && rank(N, k) > r1) });
  }
  return out;
}
const of = (s, c, kind) => (s.stage >= 2 ? compare(s, c).filter((r) => r.kind === kind) : []);
const SUM = (r) => r.kind === 'edit' ? `${r.id} 조항: “${r.w0}”가 “${r.w1}”로 바뀜` : `${r.id} 조항: 문구는 그대로, ${r.before} 조항 앞으로 옮김`;
function phase(s, c) { if (!s.started) return 'ready'; if (!s.newOk) return 'nofile'; if (s.stage < 3) return 'prep'; if (of(s, c, 'hold').length) return 'need'; return s.adopt; }

export const def = {
  id: 'W-027',
  ask: '조항 하나가 자리만 옮겼을 때, “삭제하고 새로 넣음”으로 보이면 어떻게 될까요?',
  hint: '“개정판 등록하기”를 누르면 구판과 개정판 조항이 나란히 놓입니다.',
  cond0: { dPos: 'moved' },
  conds: [{ key: 'dPos', type: 'select', label: '개정판의 D 조항', options: [['moved', 'C 앞으로 옮김'], ['orig', '원래 자리 그대로'], ['dup', '번호 없음 · 같은 문구 2곳']] }],
  metrics: [['edits', '문장 수정', '건'], ['moves', '이동', '건'], ['deletes', '삭제', '건'], ['hold', '확정 보류', '건'], ['sums', 'AI 요약', '개'], ['adopt', '변경표', '']],
  actions: [
    { key: 'start', role: 'event', label: '개정판 등록하기' },
    { key: 'approve', role: 'human', label: '이동·삭제 구분과 요약 뜻 확인하고 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '요약이 원문 뜻과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '두 판 문구를 보고 요약 고쳐 다시 검토' },
    { key: 'fill', role: 'fix', label: '개정판 B 조항의 식별번호 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '정상 개정판으로 조항 대조부터 다시' },
    { key: 'again', role: 'test', label: '같은 개정판 다시 등록하기' },
    { key: 'missing', role: 'test', label: '개정판 B 조항의 식별번호 지우기' },
    { key: 'fail', role: 'test', label: '개정판 읽기를 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, newOk: false, adopt: 'review', sumEdit: 0, noIdB: false, failNext: false, runs: 0, dup: 0, log: [], clock: 11 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noIdB, retry: p === 'nofile', again: s.stage >= 3, missing: p === 'review' && !s.noIdB, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const run = (s0, lead) => {
      const a = K.step(s0, (n) => { n.newOk = true; n.stage = 1; n.runs++; K.log(n, '프로그램', `${lead} — 구판 4개 · 개정판 ${newDoc(n, c).length}개 조항을 식별번호로 짝지음`, '대조'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = compare(n, c), k = (x) => r.filter((y) => y.kind === x).length; K.log(n, '프로그램', `문구 수정 ${k('edit')}건 · 위치 이동 ${k('move')}건 · 삭제 0건${k('hold') ? ` · 확정 보류 ${k('hold')}건` : ''}`, '구분'); });
      const z = K.step(b, (n) => { n.stage = 3; n.adopt = 'review'; const r = compare(n, c).filter((x) => x.kind !== 'hold'); if (r.length) K.log(n, 'AI', `변경 ${r.length}건의 뜻을 한 줄씩 요약 제안 (두 판 문구 옆에)`, '제안'); K.log(n, '프로그램', of(n, c, 'hold').length ? '보류 항목은 사람이 원문을 보고 정함 — 자동 확정 안 함' : '신구 대조표 검토 대기', '대기'); });
      const r = compare(b, c), ed = r.filter((x) => x.kind === 'edit'), mv = r.filter((x) => x.kind === 'move'), hd = r.filter((x) => x.kind === 'hold');
      return [
        K.frame(a, '① 두 판의 조항이 번호끼리 선으로 이어졌어요', hd.length ? '식별번호가 같은 조항끼리 짝을 짓습니다. 번호가 없는 조항은 짝을 정하지 못했습니다.' : '줄 순서가 아니라 식별번호로 짝을 짓습니다. 그래야 자리만 옮긴 조항을 알아봅니다.', OLD.filter((o) => newDoc(a, c).some((n) => n.id === o.id)).map((o) => ['o-' + o.id, 'n-' + o.id, '', 'info'])),
        K.frame(b, `② ${ed.map((x) => x.id).join('·') || '바뀐 문구 없음'}${ed.length ? '에 밑줄' : ''}${mv.length ? `, ${mv[0].id}는 ${mv[0].before} 앞으로` : hd.length ? ', 번호 없는 조항은 보류' : ', 자리 이동은 없어요'}`, mv.length ? `${mv[0].id} 조항은 문구가 한 글자도 안 바뀌었습니다. 삭제 후 추가가 아니라 “이동”입니다.` : hd.some((x) => x.cand) ? `D와 문구가 같은 후보가 ${hd.find((x) => x.cand).cand}곳입니다. 어느 쪽으로 옮긴 것인지 프로그램이 정하지 않습니다.` : hd.length ? '번호가 없는 조항을 “삭제”나 “신설”로 단정하지 않습니다.' : '조항 순서는 구판과 같습니다.'),
        K.frame(z, `③ 수정 ${ed.length}행${mv.length ? ` · 이동 ${mv.length}행` : ''}이 신구 대조표에 펼쳐졌어요`, '이전 문구와 새 문구를 한 줄에서 같이 봅니다. AI 요약은 그 옆에 붙은 제안이고, 뜻이 맞는지는 사람이 확인합니다.', r.filter((x) => x.kind !== 'hold').slice(0, 1).map((x) => ['row-' + x.kind + x.id, 'ai', '두 판 문구 → 요약', 'ai'])),
      ];
    };
    if (key === 'start') {
      if (s.failNext) { const a = K.step(s, (n) => { n.started = true; n.failNext = false; K.log(n, '프로그램', '개정판 파일 읽기 실패 → 구판 유지 · 대조 시작 안 함', '실패'); });
        return [K.frame(a, '개정판을 읽지 못했어요 — 구판은 그대로', '반쯤 읽은 내용으로 비교하지 않습니다. “전부 삭제됨”처럼 보이는 표를 만들지 않으려는 것입니다.')]; }
      return run(K.step(s, (n) => { n.started = true; }), '개정판 등록');
    }
    if (key === 'retry') return run(s, '정상 개정판 확보');
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', '이동·삭제 구분과 요약의 뜻 확인 → 변경표 채택', '채택'); }), '담당자가 변경표를 채택했어요', '두 판의 문구는 표에 그대로 남아 언제든 대조할 수 있습니다. 실제 배포는 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '요약이 원문 뜻과 다르다고 판단 → 반려', '반려'); }), '반려 — 채택된 변경표 없음', '대조 결과와 두 판 원문은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.sumEdit++; n.adopt = 'review'; K.log(n, '사람', 'A 조항 요약을 두 판 문구에 맞춰 수정', '수정', 'A'); }), '요약만 고쳤어요 — 두 판 원문은 그대로', '고친 요약으로 다시 검토받습니다. 이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 개정판 다시 등록 → 변경표 행 추가 0개', '제외'); }), '같은 개정판이 또 등록됐어요', `변경표는 ${compare(s, c).length}행 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noIdB = true; n.adopt = 'review'; K.log(n, '프로그램', '개정판 B 조항에 식별번호 없음 → 짝을 정하지 못해 보류', '보류', 'B'); });
      return [K.frame(a, '개정판 B 조항의 번호가 지워졌어요', '구판 B가 삭제됐다고 단정하지 않습니다. 삭제 0건, 확정 보류로 두고 번호 확인을 기다립니다.')]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noIdB = false; n.adopt = 'review'; K.log(n, '사람', '개정판 B 조항의 식별번호 확인해 입력', '보완', 'B'); K.log(n, '프로그램', 'B 조항 다시 짝지음 → 문구 수정으로 분류', '대조', 'B'); });
      return [K.frame(a, 'B 번호를 확인해 다시 짝지었어요', '이제 B는 “수정”으로 분류됩니다. 변경표는 다시 검토받습니다.', [['o-B', 'n-B', '', 'info']])]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 개정판 파일을 읽지 못합니다', '등록하면 구판이 어떻게 되는지 보세요.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s, c), r = s.stage >= 2 ? compare(s, c) : [], k = (x) => r.filter((y) => y.kind === x).length;
    return { edits: k('edit'), moves: k('move'), deletes: 0, hold: k('hold'), candidates: r.filter((x) => x.kind === 'hold').reduce((t, x) => t + x.cand, 0), rows: s.stage >= 3 ? r.length : 0, sums: s.stage >= 3 ? r.length - k('hold') : 0, oldKept: OLD.length, runs: s.runs, phase: p,
      adopt: { ready: '-', nofile: '개정판 없음', prep: '대조 중', need: '보류 확인 필요', review: '검토 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '개정판이 등록되기 전입니다.';
    if (f.phase === 'nofile') return '개정판을 읽지 못했습니다. 구판 4개 조항은 그대로입니다.';
    if (s.stage < 2) return '두 판의 조항을 식별번호로 짝지었습니다.';
    return `문장 수정 ${f.edits}건, 이동 ${f.moves}건, 삭제 ${f.deletes}건${f.hold ? `, 확정 보류 ${f.hold}건(후보 ${f.candidates}곳)` : ''}. 변경표는 ${f.adopt}.`;
  },
  render(s, c) {
    const p = phase(s, c), N = s.newOk ? newDoc(s, c) : [], r = s.stage >= 2 ? compare(s, c) : [], ed = (id) => r.find((x) => x.kind === 'edit' && x.id === id), mv = (id) => r.find((x) => x.kind === 'move' && x.id === id);
    const oldCard = (o) => K.bubble({ fid: 'o-' + o.id, who: 'cust', name: `구판 · 식별 ${o.id}`, html: K.mark(o.text, ed(o.id) ? [{ text: ed(o.id).w0, tone: 'stop' }] : []) });
    // 장면 ① 은 짝이 보이도록 구판 순서에 맞춰 놓고, 장면 ② 부터 개정판의 실제 순서로 놓는다(이동한 조항이 자리를 옮긴다).
    const shown = s.stage === 1 ? [...N].sort((a, b) => (a.id ? OLD.findIndex((o) => o.id === a.id) : 9) - (b.id ? OLD.findIndex((o) => o.id === b.id) : 9)) : N;
    const newCard = (n) => K.bubble({ fid: 'n-' + n.key, who: 'staff', name: `개정판 · ${n.id ? '식별 ' + n.id : '번호 없음'}${n.id && mv(n.id) ? ' · 자리 옮김' : ''}`, tone: !n.id ? 'stop' : '', html: K.mark(n.text, n.id && ed(n.id) ? [{ text: ed(n.id).w1, tone: 'ok' }] : []) });
    const oldCol = K.tray('구판', OLD.map(oldCard).join(''), { count: 4, unit: '조항' });
    const newCol = K.tray(s.stage === 1 ? '개정판 (짝 맞춰 놓음)' : '개정판 (실제 순서)', shown.map(newCard).join(''), { count: N.length, unit: '조항', tone: p === 'nofile' ? 'bad' : '', empty: p === 'nofile' ? '읽기 실패 — 구판만 유지' : '아직 등록 전' });
    const KW = { edit: ['수정', 'info'], move: ['이동', 'info'], hold: ['보류', 'stop'] };   // 수정은 '대기'가 아니므로 wait(… 표시) 대신 info
    const tbl = K.table({ cap: '신구 대조표', cols: ['조항', '이전', '이후'], empty: s.stage >= 3 ? '달라진 조항 없음' : '아직 대조 전', rows: s.stage >= 3 ? r.map((x) => ({ ln: 'row-' + x.kind + x.id, tone: x.kind === 'hold' ? 'stop' : '', cells: [K.h(`${K.esc(x.id)} ${K.chip(KW[x.kind][0], KW[x.kind][1])}`), x.from, x.to] })) : [] });
    const sums = r.filter((x) => x.kind !== 'hold'), ai = s.stage >= 3 ? K.aiBox('변경점 요약 — 두 판 문구 옆에 붙인 제안', sums.map((x, i) => K.bubble({ who: i === 0 && s.sumEdit ? 'staff' : 'ai', name: `${x.id} ${KW[x.kind][0]}${i === 0 && s.sumEdit ? ' · 사람이 고침' : ''}`, text: SUM(x) })).join('') || K.note('요약할 변경 없음', 'info')) : '';
    const g = K.gate({ who: '담당자', state: { ready: 'off', nofile: 'off', prep: 'off', need: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { nofile: '정상 개정판이 확보되면 대조부터 다시', need: '보류 항목은 사람이 원문을 보고 정함 — 자동 확정 0건', review: '실제 삭제인지 이동인지, 요약 뜻이 맞는지 확인', adopted: '변경표 채택 · 실제 배포 0건', rejected: '반려 — 채택된 변경표 없음' }[p] });
    return K.rowsOf(K.cols(oldCol, newCol), K.cols(K.rowsOf(tbl, s.dup ? K.note(`같은 개정판 ${s.dup}번 더 등록 → 행 추가 0개`) : '', s.failNext ? K.note('시험 중: 개정판 읽기 실패', 'stop') : ''), K.rowsOf(ai, g)));
  },
  manual() { return { before: [{ n: 4, what: '두 판을 조항마다 나란히 놓고 읽기' }, { n: 2, what: '달라진 낱말에 직접 표시하기' }, { n: 1, what: '없어진 조항이 삭제인지 이동인지 찾기' }, { n: 3, what: '변경표에 전후 문구와 설명 쓰기' }], after: [{ n: 1, what: '이동·삭제 구분과 요약 뜻 확인하고 채택' }],
    note: '교육용 가정: 번호로 짝짓기와 수정·이동 구분은 프로그램이, 변경 요약은 AI가 제안합니다. 사람은 실제 삭제인지와 요약의 뜻을 한 번 확인합니다.' }; },
};
