// W-080 재주문 사양 불러오기 — 승인된 R1(90×40mm 파랑) · 새 주문 R2 “지난번대로 색만 초록으로” → R1 잠금 · 사본에 색상만 교체 → R2 초안 1건, R1 수정 0
// (가) 작업물: 과거 승인 사양서 R1(잠금 칩) · 재주문 말풍선(원문 · AI 밑줄) · 빈 새 주문서 R2(양식함 → R1 옆) · 변경 칸 표찰 chg(AI 상자 → R2 옆) · R1↔R2 비교표(같음/바뀜) · 담당자 관문
// (나) ① R1 에 “승인 · 잠금” 칩, 빈 R2 양식이 양식함 → R1 옆으로 펼쳐짐 ② AI 가 원문 “색만 초록”에 밑줄 → 표찰 chg “색상 → 초록” 제안(AI 상자) ③ chg 가 R2 옆으로 이동, R2 에 90×40mm 고정 복사 · 비교표 색상 행만 “바뀜”
// (다) conds.color: 새 색상 노랑 → R2만 노랑, R1 파랑 유지 · conds.r1Approved: R1 에 승인 기록이 없으면 사양 복사 0건, 고객 확인 대기(고유 예외)
// (라) 기본 start → 초안 1·치수 같음·R1 수정 0·초록·바뀐 칸 1 · 조건 노랑 → R2 노랑·R1 파랑 · 중복 again → 초안 1 · 누락(참조 번호 빠짐) → 복사 0 보완 대기 · 반려 → R1 수정 0 · 실패 fail→start 조회 실패 임시 저장 → retry R1 승인본 확인 뒤 빈칸만 채움 · 예외 승인 없음 → 복사 0 고객 확인 대기
import * as K from '../kit.js';

const R1 = { w: 90, h: 40, color: '파랑', text: '봄' };
const FIELDS = [['w', '가로', (v) => v + 'mm'], ['h', '세로', (v) => v + 'mm'], ['color', '색상', (v) => v], ['text', '문구', (v) => v]];
const reqText = (s, c) => `${s.noRef ? '지난번' : '지난번 주문(R1)'}대로 해 주세요. 색만 ${c.color}으로 바꿔 주세요.`;
// 순수 계산: R1 승인본을 사본으로 불러와 바뀐 칸만 덮어쓴다(원본 R1 은 손대지 않음)
function r2(s, c) {
  const canCopy = s.fixed && !s.noRef && c.r1Approved && !s.lookupFail;
  const v = {}; FIELDS.forEach(([k]) => { v[k] = canCopy ? R1[k] : null; });
  if (s.underlined) v.color = c.color;
  return { v, canCopy, blanks: s.fixed ? FIELDS.filter(([k]) => v[k] == null).length : 0, changed: canCopy ? FIELDS.filter(([k]) => v[k] !== R1[k]).length : 0 };
}
const status = (s, c) => !s.started ? '-' : s.noRef ? '보완 대기' : s.lookupFail ? '임시 저장' : !c.r1Approved ? '고객 확인 대기' : !s.fixed ? '불러오는 중' : s.decision === 'req' ? '승인 요청' : s.decision === 'no' ? '반려' : '초안 확인 대기';
const open = (s, c) => s.fixed && r2(s, c).canCopy && !s.decision;

export const def = {
  id: 'W-080',
  ask: '“지난번대로 색만 바꿔 주세요”, 지난번 사양서를 고쳐 쓰면 안 될까요?',
  hint: '“재주문 R2 받기”를 누르면 지난번 승인 사양서가 잠기고 새 주문서가 옆에 펼쳐집니다.',
  cond0: { color: '초록', r1Approved: true },
  conds: [
    { key: 'color', type: 'select', label: '재주문에 적힌 새 색상', options: [['초록', '초록'], ['노랑', '노랑']] },
    { key: 'r1Approved', type: 'toggle', label: '지난 주문 R1에 승인 기록이 있음' },
  ],
  metrics: [['drafts', 'R2 초안', '건'], ['copied', '사양 복사', '건'], ['changed', '바뀐 칸', '칸'], ['r1Edits', 'R1 수정', '건'], ['r2Color', 'R2 색상', ''], ['status', '지금 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '재주문 R2 받기' },
    { key: 'approve', role: 'human', label: '참조 주문·변경 범위 확인하고 새 주문 승인 요청', tone: 'ok' },
    { key: 'reject', role: 'human', label: '변경 범위가 달라 초안 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '변경 범위를 고쳐 다시 확인' },
    { key: 'fill', role: 'fix', label: '참조 주문 R1 확인해 넣기' },
    { key: 'retry', role: 'fix', label: 'R1 승인본 다시 조회해 빈칸만 채우기' },
    { key: 'again', role: 'test', label: '같은 재주문 R2 다시 받기' },
    { key: 'missing', role: 'test', label: '재주문에서 참조 주문 번호 빼기' },
    { key: 'fail', role: 'test', label: '이전 사양 조회 실패시키기' },
  ],
  script: ['start'],
  init() { return { started: false, unfolded: false, underlined: false, fixed: false, noRef: false, failNext: false, lookupFail: false, decision: null, dup: 0, log: [], clock: 11 * 60 }; },
  can(s, key, c) {
    return ({ start: !s.started, approve: open(s, c), reject: open(s, c), revise: s.decision === 'no', fill: s.fixed && s.noRef, retry: s.fixed && s.lookupFail && !s.noRef,
      again: s.fixed, missing: s.fixed && !s.noRef && !s.lookupFail && !s.decision, fail: !s.started && !s.failNext })[key];
  },
  apply(s, key, c) {
    const copy = (n) => { const r = r2(n, c); K.log(n, '프로그램', n.noRef ? '참조 주문 번호 없음 → 어느 주문을 불러올지 모름 · 복사 0' : n.lookupFail ? 'R1 조회 실패 → R2 임시 저장 · 빈칸 그대로' : !c.r1Approved ? 'R1 승인 기록 없음 → 사양 복사 0 · 고객 확인 대기' : `R1 승인본 사본 → R2에 가로·세로·문구 복사 · 색상만 ${c.color}`, r.canCopy ? '복사' : '보류', 'R2'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.unfolded = true; if (n.failNext) { n.lookupFail = true; n.failNext = false; } K.log(n, '프로그램', '재주문 R2 접수 · R1 사양서 잠금(읽기 전용) · 빈 R2 양식 펼침', '접수', 'R2'); });
      const b = K.step(a, (n) => { n.underlined = true; K.log(n, 'AI', `원문 “색만 ${c.color}으로”에서 변경 칸 1개(색상 → ${c.color}) 추출 제안`, '제안', 'R2'); });
      const z = K.step(b, (n) => { n.fixed = true; copy(n); });
      const r = r2(z, c);
      return [
        K.frame(a, '① 지난 사양서는 잠그고, 새 주문서를 옆에 펼쳤어요', c.r1Approved ? 'R1은 읽기만 합니다. 고치는 것은 새 사본 R2뿐입니다.' : 'R1에 승인 기록이 없습니다. 불러올 근거가 약합니다.', [['r1', 'r2', '사본으로만', 'info']]),
        K.frame(b, `② AI가 “색만 ${c.color}”에 밑줄을 그었어요`, 'AI는 바꿀 칸만 찾아 제안합니다. 나머지는 “지난번대로”로 둡니다.', [['mk-chg', 'chg', '원문 → 변경 칸', 'ai']]),
        K.frame(z, r.canCopy ? `③ 90×40mm는 그대로, 색만 ${c.color}` : z.lookupFail ? '③ R1을 못 불러와 R2를 임시 저장했어요' : '③ 승인 기록이 없어 복사하지 않았어요', r.canCopy ? `R2 초안 1건, 바뀐 칸 ${r.changed}개, R1 수정 0건.` : z.lookupFail ? `빈칸 ${r.blanks}개는 R1 승인본을 확인한 뒤에만 채웁니다.` : '사양 복사 0건. 고객에게 지난 사양을 먼저 확인받습니다.', r.canCopy ? [['r1', 'r2', '치수 같음', 'ok'], ['chg', 'r2', '색상만 바뀜', 'ai']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decision = 'req'; K.log(n, '사람', `참조 주문 R1·변경 범위(색상 → ${c.color}) 확인 → R2 승인 요청`, '확인', 'R2'); }), '담당자가 새 주문 승인 요청을 올렸어요', '확인한 것은 R2 사본입니다. R1 사양서는 바뀌지 않았고, 실제 발송은 0건입니다.', [['r2', 'gate', '승인 요청', 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'no'; K.log(n, '사람', '변경 범위가 달라 R2 초안 반려 — R1은 그대로', '반려', 'R2'); }), 'R2 초안 반려 — R1 수정 0건', '사본만 되돌립니다. 잠근 R1은 처음 그대로입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', 'R2 변경 범위 다시 확인 대기 (이전 결정 없음)', '대기', 'R2'); }), '다시 확인 대기로', '앞선 반려는 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 재주문 R2 다시 옴 → 기존 초안에 묶음', '제외', 'R2'); }), '같은 재주문이 또 왔어요', `R2 초안은 1건 그대로, R1도 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noRef = true; copy(n); }); return [K.frame(a, '참조 주문 번호가 빠졌어요', '“지난번”이 어느 주문인지 짐작하지 않습니다. 복사 0건, 보완 대기.')]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noRef = false; K.log(n, '사람', '고객 확인 → 참조 주문 R1 입력', '보완', 'R2'); copy(n); }); return [K.frame(a, '참조 주문을 넣고 다시 불러왔어요', `바뀐 칸 ${r2(a, c).changed}개.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 이전 사양 조회가 실패합니다', '재주문을 받으면 R1을 못 불러와 R2를 임시 저장하게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.lookupFail = false; K.log(n, '프로그램', `R1 다시 조회 → 승인 기록 ${c.r1Approved ? '있음' : '없음'} 확인`, '조회', 'R1'); copy(n); });
      return [K.frame(a, r2(a, c).canCopy ? 'R1 승인본을 확인하고 빈칸만 채웠어요' : 'R1에 승인 기록이 없어 빈칸을 두었어요', r2(a, c).canCopy ? `이미 적힌 색상 ${c.color}은 그대로, 빈칸 ${r2(a, c).blanks}개.` : '고객 확인을 먼저 받습니다.', r2(a, c).canCopy ? [['r1', 'r2', '빈칸만', 'ok']] : [])]; }
    return [];
  },
  facts(s, c) {
    const r = r2(s, c);
    return { drafts: s.fixed ? 1 : 0, copied: r.canCopy ? 1 : 0, changed: r.changed, r1Edits: 0, r1Color: R1.color, r2Color: s.underlined ? r.v.color : '-', sameDims: r.canCopy && r.v.w === R1.w && r.v.h === R1.h, blanks: r.blanks, status: status(s, c) };
  },
  observe(s, c) {
    if (!s.started) return '재주문이 오기 전입니다.'; const r = r2(s, c), st = status(s, c);
    if (!r.canCopy) return `${st}. 사양 복사 0건, R1은 그대로입니다.`;
    return `R2 초안: ${r.v.w}×${r.v.h}mm ${r.v.color}, 바뀐 칸 ${r.changed}개. R1은 ${R1.color} 그대로. ${st}.`;
  },
  render(s, c) {
    const r = r2(s, c);
    const r1 = K.doc({ fid: 'r1', title: '지난 주문 R1 사양서', tag: !c.r1Approved ? '승인 기록 없음' : s.started ? '승인 · 잠금' : '승인', tone: !c.r1Approved ? 'stop' : 'ok', lines: FIELDS.map(([k, lb, f]) => [lb, f(R1[k])]), foot: s.started ? '읽기 전용 — 수정 0건' : '' });
    const blank = K.doc({ fid: 'r2', title: '새 주문 R2 (사본)', tag: s.fixed ? (r.canCopy ? (s.decision === 'req' ? '승인 요청' : s.decision === 'no' ? '반려' : '초안') : status(s, c)) : '빈 양식', tone: s.fixed ? (r.canCopy ? (s.decision === 'no' ? 'bad' : s.decision ? 'ok' : 'wait') : 'stop') : '',
      lines: FIELDS.map(([k, lb, f]) => [lb, r.v[k] == null ? '' : f(r.v[k]), r.v[k] == null ? (s.fixed ? 'miss' : '') : k === 'color' && r.v.color !== R1.color ? 'hit' : '']) });
    const req = s.started ? K.bubble({ fid: 'r2req', who: 'cust', name: '가상 고객 · 재주문 R2', html: K.mark(reqText(s, c), s.underlined ? [{ text: `색만 ${c.color}`, fid: 'mk-chg', tone: 'ai' }] : []) }) : '';
    const left = K.rowsOf(r1, K.tray('재주문 접수함', req + (s.dup ? K.note(`같은 재주문 ${s.dup}번 더 → 초안 1건`) : ''), { count: s.started ? 1 : 0, empty: '아직 없음' }), s.unfolded ? '' : K.tray('양식함', blank, { count: 1, unit: '장' }));
    const chg = K.tag({ fid: 'chg', text: `색상 → ${c.color}`, sub: '바뀐 칸 1', tone: 'ai' });
    const ai = s.underlined ? K.aiBox('변경 요청 추출', (s.fixed ? K.note('제안을 R2에 옮김 — 담당자 확인 필요', 'ai') : chg) + K.note('나머지 칸은 “지난번대로” — AI가 새로 쓰지 않음', 'dim')) : K.tray('변경 요청 추출', '', { empty: '아직 읽기 전' });
    const cmp = s.fixed ? K.table({ cap: 'R1 ↔ R2 비교', cols: ['칸', 'R1', 'R2'], rows: FIELDS.map(([k, lb, f]) => { const v = r.v[k], diff = v != null && v !== R1[k]; return { tone: v == null ? 'stop' : diff ? 'ai' : '', cells: [lb, f(R1[k]), K.h(v == null ? K.chip('빈칸', 'stop') : K.chip(f(v) + (diff ? ' · 바뀜' : ' · 같음'), diff ? 'ai' : 'ok'))] }; }) }) : '';
    const right = s.unfolded ? K.rowsOf(K.tray('새 주문서 R2', blank + (s.fixed ? chg : ''), { tone: r.canCopy || !s.fixed ? '' : 'stop' }), cmp) : K.tray('새 주문서 R2', '', { empty: '아직 펼치기 전' });
    const g = K.gate({ who: '담당자', state: !open(s, c) && !s.decision ? 'off' : s.decision === 'req' ? 'ok' : s.decision === 'no' ? 'no' : 'wait', label: s.decision === 'req' ? 'R2 승인 요청 · 실제 발송 0건' : !s.fixed ? undefined : !r.canCopy ? `${status(s, c)} — 확인할 초안 없음` : '참조 주문과 변경 범위 확인' });
    return K.cols(left, K.rowsOf(ai, s.failNext ? K.note('시험 중: 이전 사양 조회 실패', 'stop') : ''), K.rowsOf(right, g));
  },
  manual() { return { before: [{ n: 1, what: '지난 주문 파일을 폴더에서 찾기' }, { n: 1, what: '사양서를 복사해 새 파일 만들기' }, { n: 1, what: '바꿀 칸 찾아 고치기' }, { n: 1, what: '지난 파일을 안 건드렸는지 확인' }], after: [{ n: 1, what: '참조 주문과 변경 범위 확인하고 승인 요청' }], note: '교육용 가정: 지난 승인본 불러오기와 사본 만들기는 프로그램이, 바뀐 칸 찾기는 AI가 제안하고, 사람은 확인 한 번만 합니다.' }; },
};
