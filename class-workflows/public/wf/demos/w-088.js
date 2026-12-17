// W-088 매체별 홍보 글 초안 작성 — 승인 원문 v1(5월 10일 마감·무료·신청폼) → 게시판 300자·문자 90자 초안이 따로 작성(독립된 일 함께 진행) → 핵심 조건 3개 일치 → 검토함 2건 · 발송 0
// (가) 작업물과 통: 승인 원문 문서 src · 게시판 초안 말풍선 bd(게시판 창 → 검토함) · 문자 초안 말풍선 md(휴대전화 창 → 검토함 / 재작성 대기) · 조건 표 · 담당자 관문
// (나) 장면 ① 모집 공고가 게시판 창과 휴대전화 창으로 갈라짐(두 창에 “작성 중” 자리) ② 두 창에서 초안이 따로 도착(실행 기록 두 줄), 글자 수 막대가 한도와 비교
//      ③ 마감일·비용·신청 방법에 같은 강조를 붙이고, 통과한 초안만 검토함으로 이동(따로 성공 여부를 봄)
// (다) 조건 smsLimit = 문자 글자 한도 → 10자면 필수 정보가 안 들어가 문자만 “재작성 대기”, 게시판은 그대로 검토(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 검토 문안 2 · 일치 3 · 발송 0 / 중복 → 2 그대로 / 누락 원문 신청 방법 빈칸 → 두 초안 보완 대기 · 일치 2 / 반려 → 발송 0
//      실패 fail(문자 생성만 실패)·start → 게시판 1건만 검토함 → retry 같은 v1로 문자만 다시(게시판 생성 1번 그대로) / 개별 예외 edge 문자 마감 5월 11일 → 불일치 1 · 문자 보류
import * as K from '../kit.js';

const SRC = { v: 'v1', due: '5월 10일', fee: '무료', how: '신청폼' }, BOARD_MAX = 300;
const boardText = (f) => `[가상 강의 모집] 문서 정리 기초 강의 수강생을 모십니다. 참가비는 ${f.fee || '[확인 필요]'}이며, ${f.due}까지 ${f.how || '[확인 필요]'}으로 접수해 주세요. 노트북을 가져오시면 실습이 편합니다. 자리가 차면 일찍 마감될 수 있습니다.`;
const smsText = (f) => `[가상] 문서 정리 강의 ${f.fee || '[확인 필요]'} 모집, ${f.due} 마감. ${f.how || '[확인 필요]'}으로 신청해 주세요.`;
const KEYS = [['due', '마감일'], ['fee', '비용'], ['how', '신청 방법']];
// 순수 계산(프로그램): 두 초안을 따로 만들고, 매체별 글자 한도와 원문의 마감일·비용·신청 방법이 같은지 각자 검사한다.
function calc(s, c) {
  const src = { ...SRC, how: s.noHow ? '' : SRC.how }, b = { ...src }, m = { ...src, due: s.smsDue ? '5월 11일' : src.due };
  const bt = boardText(b), mt = smsText(m), same = (d) => KEYS.filter(([k]) => src[k] && d[k] === src[k]).length;
  const mis = KEYS.filter(([k]) => src[k] && m[k] !== src[k]).length;
  const bSt = !s.bGen ? 'none' : s.noHow ? 'need' : bt.length > BOARD_MAX ? 'redo' : 'review';
  const mSt = !s.mGen ? (s.mFail ? 'fail' : 'none') : s.noHow ? 'need' : mt.length > c.smsLimit ? 'redo' : mis ? 'hold' : 'review';
  return { src, bt, mt, bSt, mSt, matched: Math.min(same(b), same(m)), mis, drafts: (bSt === 'review') + (mSt === 'review') };
}
const phase = (s, c) => { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; const r = calc(s, c); return s.noHow ? 'need' : s.rejected ? 'rejected' : s.reviewed ? 'done' : r.drafts === 2 ? 'review' : 'partial'; };
const ST = { none: '-', need: '보완 대기', redo: '재작성 대기', review: '검토 대기', hold: '보류', fail: '생성 실패' };
const STATUS = { ready: '-', prep: '작성 중', need: '보완 대기', rejected: '반려', done: '검토 확인', review: '담당자 확인 대기', partial: '일부만 검토 가능' };

export const def = {
  id: 'W-088',
  ask: '같은 모집 안내를 게시판과 문자로 나눠 쓸 때, 마감일이 서로 달라지면 누가 알아챌까요?',
  hint: '“승인 원문 등록하기”를 누르면 공고가 게시판 창과 휴대전화 창으로 갈라집니다.',
  cond0: { smsLimit: 90 },
  conds: [{ key: 'smsLimit', type: 'range', label: '문자 글자 한도', min: 10, max: 90, step: 10, unit: '자' }],
  metrics: [['drafts', '검토용 문안', '개'], ['matched', '핵심 조건 일치', '개'], ['mismatch', '불일치', '개'], ['boardStatus', '게시판', ''], ['smsStatus', '문자', ''], ['sent', '실제 발송', '건']],
  actions: [
    { key: 'start', role: 'event', label: '승인 원문 v1 등록하기' },
    { key: 'approve', role: 'human', label: '채널별 문구·길이 기준 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '문구가 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '같은 원문으로 다시 써 검토 올리기' },
    { key: 'fill', role: 'fix', label: '원문 신청 방법 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '문자 초안만 같은 v1로 다시 생성' },
    { key: 'again', role: 'test', label: '같은 원문 다시 등록하기' },
    { key: 'missing', role: 'test', label: '원문의 신청 방법 칸 비우기' },
    { key: 'fail', role: 'test', label: '문자 생성만 실패하게 하기' },
    { key: 'edge', role: 'test', label: '문자 마감일을 5월 11일로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, bGen: 0, mGen: 0, boardGen: 0, smsGen: 0, mFail: false, failNext: false, noHow: false, smsDue: false, reviewed: false, rejected: false, dup: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c), r = calc(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review' || p === 'partial', revise: p === 'rejected', fill: p === 'need', retry: s.stage >= 3 && r.mSt === 'fail' && !s.noHow,
      again: s.started, missing: p === 'review' || p === 'partial', fail: p === 'ready' && !s.failNext, edge: s.stage >= 3 && !s.smsDue && r.mSt !== 'fail' && !s.noHow })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `승인 원문 ${SRC.v} 등록 → 게시판·문자 작업 두 갈래로 나눔`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; n.bGen = 1; n.boardGen = 1; K.log(n, 'AI', `게시판 초안 도착 (${boardText(calc(n, c).src).length}자 / ${BOARD_MAX}자)`, '제안', '게시판');
        if (n.failNext) { n.failNext = false; n.mFail = true; n.smsGen = 1; K.log(n, 'AI', '문자 초안 생성 실패 — 게시판 초안은 그대로', '실패', '문자'); }
        else { n.mGen = 1; n.smsGen = 1; K.log(n, 'AI', `문자 초안 도착 (${calc(n, c).mt.length}자 / ${c.smsLimit}자)`, '제안', '문자'); } });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `마감일·비용·신청 방법 대조 → 게시판 ${ST[r.bSt]} · 문자 ${ST[r.mSt]}`, r.drafts === 2 ? '대기' : '일부 보류'); });
      const r = calc(z, c);
      return [
        K.frame(a, '① 모집 공고가 게시판 창과 휴대전화 창으로 갈라졌어요', '두 초안은 서로를 기다리지 않습니다. 같은 원문 v1에서 따로 출발합니다.', [['src', 'win-b', '', 'info'], ['src', 'win-m', '', 'info']]),
        K.frame(b, b.mFail ? '② 게시판 초안만 도착, 문자는 생성 실패' : '② 긴 설명과 짧은 안내가 따로 도착했어요', b.mFail ? '한쪽이 실패해도 다른 쪽은 멈추지 않습니다.' : `게시판 ${r.bt.length}자, 문자 ${r.mt.length}자. 한도와 바로 비교합니다.`),
        K.frame(z, `③ 같은 조건 표시를 붙이고 ${r.drafts}건이 검토함으로`, r.mSt === 'review' ? '마감일·비용·신청 방법이 두 초안 모두 원문과 같습니다. 발송은 0건.' : `문자는 ${ST[r.mSt]}. 게시판은 따로 검토함에 들어갔습니다.`, r.bSt === 'review' ? [['bd', 'rv', '검토함', 'ok']] : []),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.reviewed = true; K.log(n, '사람', `홍보 담당자가 게시판 ${r.bt.length}자·문자 ${r.mt.length}자 문구와 발송처 길이 기준 확인`, '확인'); }), '담당자가 두 문안을 확인했어요', '검토 확인만 했습니다. 실제 게시·발송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.reviewed = false; K.log(n, '사람', '문구가 맞지 않아 반려', '반려'); }), '반려 — 발송 0건', '두 초안은 지우지 않고 남깁니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, 'AI', `같은 원문 ${SRC.v}로 두 초안 다시 씀`, '제안'); }), '같은 원문으로 다시 써 검토 대기', '반려 전 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 원문 ${SRC.v} 다시 등록 → 판이 같아 새 초안 0`, '제외'); }), '같은 원문이 또 들어왔어요', `검토용 문안 ${r.drafts}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noHow = true; n.reviewed = false; K.log(n, '프로그램', '원문 신청 방법 빈칸 → 두 초안 모두 보완 대기', '보류'); }), '원문에 신청 방법이 없어요', '초안 두 개 모두 “[확인 필요]”로 비워 두고 검토함에서 내립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noHow = false; K.log(n, '사람', `원문 신청 방법 “${SRC.how}” 확인`, '보완'); }), '신청 방법을 채워 다시 대조했어요', '두 초안이 다시 검토함으로 갑니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 문자 생성만 실패합니다', '원문을 등록하면 게시판만 도착합니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.mFail = false; n.mGen = 1; n.smsGen++; K.log(n, 'AI', `같은 원문 ${SRC.v}로 문자 초안만 다시 생성`, '제안', '문자'); K.log(n, '프로그램', '게시판 초안은 그대로 보존 · 문자만 대조', '복구', '문자'); }), '문자 초안만 다시 만들었어요', '게시판 초안은 다시 만들지 않았습니다.', [['md', 'rv', '검토함', 'ok']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.smsDue = true; n.reviewed = false; K.log(n, '프로그램', '문자 마감 “5월 11일” ≠ 원문 “5월 10일” → 불일치 1 · 문자 보류', '보류', '문자'); }), '문자 마감일이 원문과 달라요 — 문자만 보류', '게시판은 그대로 검토함에 있습니다. 채널이 달라도 마감일은 같아야 합니다.', [['src', 'md', '마감일 다름', 'bad']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3;
    return { drafts: on ? r.drafts : 0, matched: on ? r.matched : 0, mismatch: on ? r.mis : 0, boardStatus: s.stage >= 2 ? ST[r.bSt] : '-', smsStatus: s.stage >= 2 ? ST[r.mSt] : '-',
      boardGen: s.boardGen, smsGen: s.smsGen, sent: 0, reviewed: s.reviewed ? 1 : 0, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '승인 원문을 등록하기 전입니다.';
    return `게시판 ${f.boardStatus}, 문자 ${f.smsStatus}. 검토용 문안 ${f.drafts}개, 핵심 조건 일치 ${f.matched}개, 불일치 ${f.mismatch}개. 발송 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on3 = s.stage >= 3;
    const mk = (d, txt) => K.mark(txt, on3 ? KEYS.filter(([k]) => d[k]).map(([k]) => ({ text: d[k], tone: d[k] === r.src[k] ? 'ok' : 'bad' })) : []);
    const src = K.doc({ fid: 'src', title: '승인 원문', tag: SRC.v, lines: KEYS.map(([k, n]) => [n, r.src[k], r.src[k] ? (on3 ? 'hit' : '') : 'miss']).concat([['분량 기준', `게시판 ${BOARD_MAX}자 · 문자 ${c.smsLimit}자`]]) });
    const bd = K.bubble({ fid: 'bd', who: 'ai', name: `게시판 · ${r.bt.length}자/${BOARD_MAX}자 · ${ST[r.bSt]}`, tone: r.bSt === 'review' ? '' : 'stop', html: mk({ ...r.src }, r.bt) });
    const md = K.bubble({ fid: 'md', who: 'ai', name: `문자 · ${r.mt.length}자/${c.smsLimit}자 · ${ST[r.mSt]}`, tone: r.mSt === 'review' ? '' : 'stop', html: mk({ ...r.src, due: s.smsDue ? '5월 11일' : r.src.due }, r.mt) });
    const inRv = (st) => on3 && st === 'review';
    const meter = (v, max, l) => K.meter({ label: l, value: v, max, unit: '자', tone: v > max ? 'bad' : 'ok' });
    const winB = K.tray('게시판 창', s.bGen && !inRv(r.bSt) ? bd : s.started && !s.bGen ? K.note('작성 중…', 'ai') : '', { id: 'win-b', empty: on3 ? '검토함으로 옮김' : '대기' }) + (s.bGen ? meter(r.bt.length, BOARD_MAX, '게시판 글자') : '');
    const winM = K.tray('휴대전화 창', s.mGen && !inRv(r.mSt) ? md : s.mFail ? K.note('생성 실패 — 같은 원문으로 문자만 다시', 'bad') : s.started && !s.mGen ? K.note('작성 중…', 'ai') : '', { id: 'win-m', tone: s.mFail ? 'bad' : '', empty: on3 ? '검토함으로 옮김' : '대기' }) + (s.mGen ? meter(r.mt.length, c.smsLimit, '문자 글자') : '');
    const rv = K.tray('검토함', (inRv(r.bSt) ? bd : '') + (inRv(r.mSt) ? md : ''), { id: 'rv', count: on3 ? r.drafts : 0, unit: '개', tone: s.reviewed ? 'ok' : '', empty: '아직 없음' });
    const g = K.gate({ who: '홍보 담당자', state: { review: 'wait', partial: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '채널별 문구와 실제 발송처 길이 기준 확인', partial: '두 문안이 다 모여야 확인 — 반려는 가능', done: '검토 확인 · 실제 게시·발송 0건', rejected: '반려 — 발송 0건', need: '원문을 보완한 뒤 확인' }[p] });
    return K.cols(src, K.rowsOf(s.started ? K.aiBox('매체별 문안 작성', K.cols(winB, winM)) : K.tray('채널 창', '', { empty: '원문 등록 전' }), rv, on3 ? g : '',
      s.dup ? K.note(`같은 원문 ${s.dup}번 더 → 초안 그대로`) : '', s.failNext ? K.note('시험 중: 문자 생성만 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '게시판용 긴 글 새로 쓰기' }, { n: 1, what: '문자용 짧은 글 따로 줄여 쓰기' }, { n: 2, what: '두 글의 마감일·비용·신청 방법 눈으로 대조' }, { n: 2, what: '채널마다 글자 수 세기' }], after: [{ n: 1, what: '두 문안과 길이 기준을 한 번에 확인' }], note: '교육용 가정: 매체별 초안은 AI가 따로 쓰고, 글자 수와 조건 일치 검사는 프로그램이 합니다. 담당자는 한 번 확인합니다. 실제 발송은 하지 않습니다.' }; },
};
