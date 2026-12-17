// W-092 경비 중복 청구 확인 — 거래 T7 12,000원 영수증 사진 + PDF → 거래번호·금액이 포개져 한 묶음 → 담당자 확인 → 장부 1행 12,000원
/* 설계
 (가) 작업물과 통: 증빙 파일 pf-E1(사진)·pf-E2(PDF)·pf-E3…(다시 올린 사진) — 올린 파일 → 대조대 → 거래 묶음(T7·T8) → 번호 확인 필요
     · 청구 장부 행 lg-T7·lg-T8 · 담당자 확인 관문
 (나) ① pf-E1·pf-E2 가 “올린 파일” → “대조대”로 나란히 이동
     ② 두 파일이 “거래 T7 묶음” 통으로 포개짐(칩: 중복 후보 2개)
     ③(start 끝) 확인 창 열림, 장부 0행 → approve 뒤 장부에 lg-T7 한 행, 원본 둘과 연결선
 (다) conds pdfTx: PDF 거래번호를 T8(별도 거래)로 바꾸면 묶음 둘 → 확인 뒤 2건 24,000원(금액만 같은 거래를 지우지 않음)
 (라) 기본 start+approve → 증빙 2·반영 1·12,000 / T8 → 2건 24,000 / again → 같은 사진 다시 → 반영 1 그대로 / missing(PDF 번호 빈칸) → 반영 0·보완 1
     / reject → 반영 0 / fail(저장 끊김)+approve → 0 → retry(묶음별 반영 여부 읽고 미반영분만) → 1건 12,000 / edge(PDF 금액 13,000) → 불일치 1묶음·합산 보류
     원고 밖 숫자: edge 금액 13,000원 · 다시 올린 사진 번호 E3부터
*/
import * as K from '../kit.js';

const proofsOf = (s, c) => !s.up ? [] : [{ id: 'E1', kind: '사진', tx: 'T7', amt: 12000 }, { id: 'E2', kind: 'PDF', tx: s.noTx ? '' : c.pdfTx, amt: s.pdfAmt }, ...Array.from({ length: s.dup }, (_, i) => ({ id: 'E' + (i + 3), kind: '사진', tx: 'T7', amt: 12000, re: true }))];
function groups(s, c) {      // 거래번호로 묶고, 묶음 안 금액이 다르면 불일치
  const m = {}; for (const p of proofsOf(s, c)) if (p.tx) (m[p.tx] = m[p.tx] || []).push(p);
  return Object.entries(m).map(([tx, ps]) => ({ tx, ps, amt: ps[0].amt, bad: ps.some((p) => p.amt !== ps[0].amt) }));
}
const blanks = (s, c) => proofsOf(s, c).filter((p) => !p.tx);
const phase = (s, c) => !s.up ? 'ready' : !s.shown ? 'work' : s.cut ? 'partial' : s.dec === 'approved' ? 'done' : s.dec === 'rejected' ? 'rejected' : blanks(s, c).length || groups(s, c).some((g) => g.bad) ? 'hold' : 'review';

export const def = {
  id: 'W-092',
  ask: '같은 영수증이 사진과 PDF로 두 번 올라오면, 경비가 두 번 더해질까요?',
  hint: '“경비 신청 받기”를 누르면 증빙 파일 두 개가 대조대로 옵니다.',
  cond0: { pdfTx: 'T7' },
  conds: [{ key: 'pdfTx', type: 'select', label: 'PDF 증빙의 거래번호', options: [['T7', 'T7 (사진과 같은 거래)'], ['T8', 'T8 (금액만 같은 별도 거래)']] }],
  metrics: [['proofs', '올라온 증빙', '개'], ['dupGroups', '중복 묶음', '개'], ['claims', '장부 반영', '건'], ['totalTxt', '반영 합계', ''], ['mismatch', '불일치', '묶음'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '경비 신청 받기' },
    { key: 'approve', role: 'human', label: '같은 거래인지 확인하고 반영', tone: 'ok' },
    { key: 'reject', role: 'human', label: '반영 보류(반려)', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '증빙을 다시 보고 확인 요청' },
    { key: 'fill', role: 'fix', label: 'PDF 원본에서 거래번호 입력' },
    { key: 'retry', role: 'fix', label: '묶음별 반영 여부 읽고 미반영분만 저장' },
    { key: 'again', role: 'test', label: '같은 영수증 사진 또 올리기' },
    { key: 'missing', role: 'test', label: 'PDF 거래번호 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 합산 저장 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'PDF 금액을 13,000원으로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { up: false, grouped: false, shown: false, dec: 'none', saved: [], cut: false, cutNext: false, noTx: false, pdfAmt: 12000, dup: 0, log: [], clock: 14 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.shown && s.noTx, retry: p === 'partial',
      again: s.shown, missing: s.shown && !s.noTx && s.dec === 'none', fail: p === 'review' && !s.cutNext, edge: s.shown && s.pdfAmt === 12000 && s.dec === 'none' })[key];
  },
  apply(s, key, c) {
    const write = (n, gs) => { gs.forEach((g, i) => { if (n.cutNext && i === gs.length - 1) { n.cutNext = false; n.cut = true; K.log(n, '프로그램', `묶음 ${g.tx} 저장 중 끊김 — 반영 표시 없음`, '실패', g.tx); return; }
      n.saved.push({ tx: g.tx, amt: g.amt, src: g.ps.map((p) => p.id) }); K.log(n, '프로그램', `장부 ${g.tx} 한 행 ${K.won(g.amt)} · 원본 ${g.ps.map((p) => p.id).join('·')} 연결`, '반영', g.tx); }); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.up = true; K.log(n, '프로그램', '경비 신청 1건 · 증빙 2개 접수(사진·PDF)', '접수', 'C1'); });
      const b = K.step(a, (n) => { n.grouped = true; for (const g of groups(n, c)) K.log(n, '프로그램', g.ps.length > 1 ? `거래 ${g.tx} · ${K.won(g.amt)} 일치 ${g.ps.length}개 → 중복 후보 묶음` : `거래 ${g.tx} 단독 증빙 — 보존`, '대조', g.tx); });
      const z = K.step(b, (n) => { n.shown = true; K.log(n, '프로그램', `반영 후보 ${groups(n, c).length}건 — 담당자 확인 전 장부 0행`, '대기', 'C1'); });
      const gs = groups(b, c);
      return [
        K.frame(a, '① 모양이 다른 증빙 2개가 나란히 펼쳐졌어요', '사진과 PDF는 파일 모양이 달라도 안의 거래번호와 금액을 봅니다.'),
        K.frame(b, gs.length === 1 ? `② 거래번호 ${gs[0].tx}와 금액이 포개졌어요` : '② 거래번호가 달라 묶음이 둘이에요', gs.length === 1 ? '같은 거래로 보이는 두 파일을 한 묶음에 모읍니다. 아직 아무것도 지우지 않습니다.' : '금액이 같아도 거래번호가 다르면 별도 거래로 보존합니다.', gs.length === 1 ? [['pf-E1', 'pf-E2', `${gs[0].tx} · ${K.won(gs[0].amt)} 일치`, 'wait']] : []),
        K.frame(z, '담당자 확인을 기다려요 — 장부는 아직 0행', '정산 담당자가 같은 거래인지 확인해야 반영합니다.', [['grp', 'gate', '확인 대기', 'wait']]),
      ];
    }
    if (key === 'approve') { const gs = groups(s, c); const a = K.step(s, (n) => { n.dec = 'approved'; K.log(n, '사람', `정산 담당자 확인 → 반영할 거래 ${gs.map((g) => g.tx).join('·')}`, '승인', 'C1'); write(n, gs); });
      return [K.frame(a, a.cut ? '합산 저장이 끊겼어요' : `③ 장부에 ${a.saved.length}행, 원본 ${gs.reduce((t, g) => t + g.ps.length, 0)}개 연결`, a.cut ? `반영 ${a.saved.length}건. 다시 처음부터 넣지 말고 묶음별 반영 여부를 먼저 읽습니다.` : '같은 거래는 한 행만 남기고, 원본 파일은 지우지 않고 그 행에 연결합니다.', a.saved.flatMap((r) => r.src.map((id) => ['lg-' + r.tx, 'pf-' + id, '원본', 'ok'])))]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.dec = 'rejected'; K.log(n, '사람', '같은 거래 확인 보류 — 반영하지 않음', '반려', 'C1'); }), '반려 — 장부 반영 0건', '묶음과 원본 파일은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.dec = 'none'; K.log(n, '프로그램', '증빙 재확인 요청 → 다시 확인 대기', '대기', 'C1'); }), '다시 확인을 기다려요', '이전 판단은 쓰지 않습니다.')];
    if (key === 'again') { const a = K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 사진 E${n.dup + 2} 다시 올라옴 → 거래 T7 묶음에 합침`, '제외', 'T7'); });
      return [K.frame(a, '같은 영수증 사진이 또 올라왔어요', `증빙은 ${proofsOf(a, c).length}개가 됐지만 거래 T7은 한 건입니다. 장부 ${a.saved.length}행 그대로.`, [['pf-E' + (a.dup + 2), 'grp', '같은 거래 T7', 'stop']])]; }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noTx = true; K.log(n, '프로그램', 'PDF E2 거래번호 빈칸 → 중복 판단 보류 · 보완 대기', '보류', 'E2'); }), 'PDF에 거래번호가 없어요', '번호가 없으면 같은 거래인지도, 다른 거래인지도 정하지 않습니다. 반영 0건.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noTx = false; K.log(n, '사람', `PDF 원본에서 거래번호 ${c.pdfTx} 확인해 입력`, '보완', 'E2'); }), '거래번호를 채워 다시 대조했어요', '보완한 증빙만 다시 묶음을 찾습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.pdfAmt = 13000; K.log(n, '프로그램', `PDF E2 금액 13,000원 → ${c.pdfTx === 'T7' ? '거래 T7 묶음 금액 불일치 · 합산 보류' : '별도 거래 T8 금액 변경'}`, c.pdfTx === 'T7' ? '보류' : '대조', 'E2'); }), c.pdfTx === 'T7' ? '번호는 같은데 금액이 달라요' : 'T8 금액만 바뀌었어요', c.pdfTx === 'T7' ? '불일치 1묶음. 어느 금액이 맞는지 정해질 때까지 합산하지 않습니다.' : '별도 거래라 각자 금액으로 보존합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.cutNext = true; }), '시험: 다음 합산 저장이 끊깁니다', '마지막 묶음을 저장하다 멈추게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.cut = false; const gs = groups(n, c), left = gs.filter((g) => !n.saved.some((r) => r.tx === g.tx)); K.log(n, '프로그램', `묶음별 반영 표시 읽음 → 반영됨 ${n.saved.length} · 미반영 ${left.length}`, '조회', 'C1'); write(n, left); });
      return [K.frame(a, '미반영 묶음만 이어서 저장했어요', `이미 들어간 행은 다시 넣지 않았습니다. 장부 ${a.saved.length}행.`, a.saved.flatMap((r) => r.src.map((id) => ['lg-' + r.tx, 'pf-' + id, '원본', 'ok'])))]; }
    return [];
  },
  facts(s, c) {
    const gs = s.grouped ? groups(s, c) : [], total = s.saved.reduce((t, r) => t + r.amt, 0), p = phase(s, c);
    return { proofs: proofsOf(s, c).length, dupGroups: gs.filter((g) => g.ps.length > 1).length, claims: s.saved.length, total, totalTxt: K.won(total), mismatch: gs.filter((g) => g.bad).length, blank: blanks(s, c).length,
      status: { ready: '-', work: '대조 중', hold: blanks(s, c).length ? '보완 대기' : '불일치 보류', review: '확인 대기', rejected: '반려', done: '반영', partial: '저장 끊김' }[p] };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.up ? '경비 신청 전입니다.' : `증빙 ${f.proofs}개, 중복 묶음 ${f.dupGroups}개, 장부 반영 ${f.claims}건 ${f.totalTxt}. 상태: ${f.status}.`; },
  render(s, c) {
    const p = phase(s, c), gs = s.grouped ? groups(s, c) : [], bl = s.grouped ? blanks(s, c) : [];
    const pf = (x) => K.file({ fid: 'pf-' + x.id, name: `${x.id} · ${x.kind}`, meta: `${x.tx || '번호 없음'} · ${K.won(x.amt)}`, tag: x.re ? '다시 올림' : '', tone: !x.tx ? 'stop' : x.re ? 'dim' : '' });
    const all = proofsOf(s.up ? s : { ...s, up: true }, c);
    const left = !s.grouped ? K.tray(s.up ? '대조대' : '직원이 올린 파일', all.map(pf).join(''), { count: all.length, unit: '개', row: !s.up, grid: s.up }) : K.tray('대조 끝난 신청 C1', K.note(`증빙 ${all.length}개 → 거래 ${gs.length}건`), { count: all.length, unit: '개' });
    const grp = s.grouped ? K.rowsOf(...gs.map((g, i) => K.tray(`거래 ${g.tx} 묶음`, g.ps.map(pf).join('') + K.chip(g.bad ? '금액 불일치' : g.ps.length > 1 ? `중복 후보 ${g.ps.length}개` : '단독 — 보존', g.bad ? 'bad' : g.ps.length > 1 ? 'wait' : 'ok'), { id: i === 0 ? 'grp' : 'grp-' + g.tx, row: true, tone: g.bad ? 'bad' : g.ps.length > 1 ? 'wait' : '' })),
      bl.length ? K.tray('거래번호 확인 필요', bl.map(pf).join(''), { tone: 'stop', row: true }) : '') : K.tray('거래 묶음', '', { id: 'grp', empty: '아직 대조 전' });
    const g = K.gate({ who: '정산 담당자', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : ['done', 'partial'].includes(p) ? 'ok' : 'off', label: p === 'hold' ? (bl.length ? '번호 빈 증빙 보완 전 — 확정 불가' : '금액이 맞지 않아 확정 불가') : p === 'review' ? '같은 거래인지 보고 반영할 내역 선택' : undefined });
    const ledger = K.table({ cap: '청구 장부', cols: ['거래', '연결 원본', '금액'], empty: '반영한 행 없음', rows: s.saved.map((r) => ({ ln: 'lg-' + r.tx, tone: 'ok', cells: [r.tx, r.src.join('·'), K.won(r.amt)] })), foot: ['합계', `${s.saved.length}건`, K.won(s.saved.reduce((t, r) => t + r.amt, 0))] });
    return K.cols(left, grp, K.rowsOf(g, ledger, p === 'partial' ? K.note('저장이 끊김 — 묶음별 반영 표시부터 읽기', 'bad') : s.cutNext ? K.note('시험 중: 다음 저장이 끊김', 'stop') : ''));
  },
  manual(c) { const n = c.pdfTx === 'T7' ? 1 : 2; return { before: [{ n: 2, what: '증빙 파일을 하나씩 열어 번호·금액 확인' }, { n: 1, what: '둘이 같은 영수증인지 눈으로 비교' }, { n, what: '장부에 금액 옮겨 적기' }, { n: 1, what: '합계 다시 계산' }], after: [{ n: 1, what: '같은 거래인지 확인하고 반영' }], note: '교육용 가정: 번호·금액 대조와 합산은 프로그램이 하고, 사람은 묶음을 보고 반영 여부를 한 번 정합니다.' }; },
};
