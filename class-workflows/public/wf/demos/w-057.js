// W-057 자주 묻는 질문 갱신 — 월 마감: 표현이 다른 익명 문의 15장 → AI가 “교재 내려받기” 한 묶음으로 → 도움말 1판 차례에 그 자리가 없음 → 개정 후보 1개(근거 15건·대표 질문)
// 설계 (W-010 개선 과제·W-081 영상 기획과 다른 결과물 = “도움말 개정 후보”와 그 근거 문의 번호)
// (가) 작업물: 문의 카드 q01~q15(익명 문의함 → 의미 묶음) · 묶음 제목 표찰 topic(의미 묶음 → 도움말 차례 위 → 개정 후보) · 도움말 1판 차례 표 · 개정 후보 카드
// (나) ① q01~q15 가 문의함에서 AI 의미 묶음 “교재 내려받기”로 쌓임(15)
//      ② topic 이 도움말 차례 위로 옮겨지고, “4. 교재 내려받기” 자리가 비어 있음(빨간 칩)
//      ③ topic 이 개정 후보 통으로 이동 · 근거 15건·대표 질문 Q03 이 함께 펼쳐짐, 자동 게시 0
// (다) conds: hasProc(도움말에 내려받기 절차 있음) — 켜면 15건이 기존 4번 항목에 연결, 후보 0
// (라) 기본 start→approve: 후보 1·근거 15·게시 0 / edge: Q07 을 결제 문의로 → 근거 14 · 결제 1 / 실패: 도움말 조회 끊김 → 묶음 15 유지 → retry 최신 판 다시 불러와 재판정
import * as K from '../kit.js';

const QS = ['교재 파일은 어디서 받나요?', '자료 다운이 안 돼요', 'PDF 교재 내려받는 곳', '교재 링크가 안 보여요', '수업 자료 저장 방법', '교재를 휴대폰에 받고 싶어요', '교재 받기 버튼 위치',
  '다운로드 메뉴가 어디죠', '교재 파일 다시 받기', '자료실은 어디 있나요', '교재 PDF 저장이 안 됨', '교재 받는 순서 알려 주세요', '첨부 교재 찾기', '교재를 PC에 받으려면', '강의 교재 내려받기'];
const IDS = QS.map((_, i) => 'q' + String(i + 1).padStart(2, '0')), REP = 'q01';
const TOC = [['1.', '회원 가입'], ['2.', '결제·영수증'], ['3.', '수강 방법']];
const textOf = (s, id) => s.paid && id === 'q07' ? '결제 영수증은 어디서 받나요?' : QS[IDS.indexOf(id)];
const group = (s) => IDS.filter((id) => !(s.paid && id === 'q07'));
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · clean · adopted · rejected · need · fetchfail

export const def = {
  id: 'W-057',
  ask: '문의가 15번 왔는데, 도움말 어디를 고쳐야 할지 어떻게 알까요?',
  hint: '“월 마감 — 문의 묶기”를 누르면 이번 달 익명 문의 15장이 모입니다.',
  cond0: { hasProc: false },
  conds: [{ key: 'hasProc', type: 'toggle', label: '도움말에 “교재 내려받기” 절차가 이미 있음' }],
  metrics: [['grouped', '묶인 문의', '건'], ['evidence', '후보 근거', '건'], ['linked', '기존 항목 연결', '건'], ['candidates', '개정 후보', '개'], ['posted', '자동 게시', '건']],
  actions: [
    { key: 'start', role: 'event', label: '월 마감 — 문의 묶기' },
    { key: 'approve', role: 'human', label: '묶음 대표성·실제 누락 확인(후보 채택)', tone: 'ok' },
    { key: 'reject', role: 'human', label: '후보 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '묶음을 다시 보고 확인 올리기' },
    { key: 'fill', role: 'fix', label: '현재 도움말 1판 다시 넣기' },
    { key: 'retry', role: 'fix', label: '최신 도움말 다시 불러와 재판정' },
    { key: 'again', role: 'test', label: '같은 달 문의 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '현재 도움말 파일 빼기' },
    { key: 'fail', role: 'test', label: '도움말 조회 끊기게 하기' },
    { key: 'edge', role: 'test', label: 'Q07을 결제 문의로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', noHelp: false, failNext: false, paid: false, fetches: 0, dup: 0, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'fetchfail',
      again: s.started, missing: (p === 'review' || p === 'clean') && !s.noHelp, fail: p === 'ready' && !s.failNext, edge: (p === 'review' || p === 'clean') && !s.paid })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { n.stage = 3; n.fetches++; n.st = n.noHelp ? 'need' : c.hasProc ? 'clean' : 'review'; const g = group(n).length;
      K.log(n, '프로그램', n.noHelp ? '현재 도움말 없음 → 누락 판정 보류' : c.hasProc ? `도움말 1판 4번 항목에 ${g}건 연결 · 신규 후보 0` : `도움말 1판에 내려받기 절차 없음 → 개정 후보 1 · 근거 ${g}건`, n.noHelp ? '보류' : '대조', '도움말 1판'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; K.log(n, '프로그램', `이번 달 익명 문의 ${IDS.length}건 모음 · 번호 Q01~Q15`, '접수'); K.log(n, 'AI', `표현이 다른 ${group(n).length}건 → “교재 내려받기” 한 묶음 제안`, '제안'); });
      const b = K.step(a, (n) => { n.stage = 2; if (n.failNext) { n.failNext = false; n.st = 'fetchfail'; K.log(n, '프로그램', '도움말 조회 끊김 — 묶음은 그대로 둠', '실패'); } else K.log(n, '프로그램', '묶음 제목을 도움말 1판 차례와 대조', '대조'); });
      if (b.st === 'fetchfail') return [K.frame(a, `① 질문 ${IDS.length}장이 비슷한 뜻끼리 한 곳에 쌓여요`, 'AI 묶음은 제안입니다. 원문 번호는 그대로입니다.'), K.frame(b, '② 도움말을 불러오지 못했어요', `묶음 ${group(b).length}건은 버리지 않습니다.`), K.frame(K.step(b, (n) => { K.log(n, '프로그램', '누락 판정 미룸 — 최신 판 다시 불러오기 대기', '보류'); }), '③ 누락 판정은 미뤄요', '“도움말에 없다”고 짐작하지 않습니다.')];
      const z = K.step(b, judge);
      return [
        K.frame(a, `① 표현이 다른 질문 ${IDS.length}장이 비슷한 의미끼리 한 곳에 쌓여요`, 'AI가 주제를 제안합니다. 카드마다 원문과 번호가 남습니다.'),
        K.frame(b, c.hasProc ? '② 묶음 제목을 차례 위로 옮기니 4번 항목과 맞아요' : '② 묶음 제목을 도움말 차례 위로 옮기니 그 자리가 비어 있어요', c.hasProc ? '이미 있는 절차라 새로 쓸 필요가 없습니다.' : '도움말 1판에는 교재 내려받기 절차가 없습니다.', [['topic', 'toc', c.hasProc ? '4번과 연결' : '빈자리', c.hasProc ? 'ok' : 'stop']]),
        K.frame(z, c.hasProc ? `③ ${group(z).length}건이 기존 항목에 연결, 신규 후보 0개` : `③ 개정 후보 1개 — 근거 ${group(z).length}건과 대표 질문`, c.hasProc ? '도움말은 그대로 둡니다.' : '도움말을 고칠지는 담당자가 정합니다. 자동 게시는 0건입니다.', c.hasProc ? [] : [['cand', 'gate', '확인 대기', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'adopted'; K.log(n, '사람', `묶음 대표성·도움말 누락 확인 → 개정 후보 채택(근거 ${group(n).length}건)`, '결과 채택'); }), '담당자가 개정 후보를 채택했어요', '도움말 수정은 사람이 따로 합니다. 자동 게시 0건.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '후보 채택 취소 — 묶음은 보관', '반려'); }), '후보 채택을 취소했어요', '묶음과 근거 번호는 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.st = 'review'; K.log(n, '프로그램', '묶음 다시 확인 요청', '대기'); }), '다시 확인을 기다려요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 달 문의 재입력 → 같은 번호라 새 근거 0건', '제외'); }), '같은 달 문의를 또 넣었어요', `근거는 ${group(s).length}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noHelp = true; judge(n); }), '현재 도움말이 빠졌어요', '비교할 판이 없으면 누락이라고 말하지 않습니다. 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noHelp = false; K.log(n, '사람', '도움말 1판 파일 다시 연결', '보완'); judge(n); }), '도움말 1판을 넣고 다시 대조했어요', '사람이 넣은 판이라는 기록이 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 도움말 조회가 끊깁니다', '묶은 뒤 대조 단계에서 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '최신 도움말 다시 불러옴 → 1판', '복구'); judge(n); }), '최신 판을 다시 불러와 판정했어요', `묶음 ${group(s).length}건은 다시 묶지 않았습니다.`, c.hasProc ? [] : [['topic', 'cand', '', 'info']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.paid = true; K.log(n, 'AI', 'Q07 “결제 영수증” → 결제 묶음으로 옮김 제안', '제안', 'Q07'); }), 'Q07이 결제 문의로 바뀌었어요', `교재 관련 근거는 ${group(s).length - 1}건만 남습니다.`, [['q07', 'pay', '다른 주제', 'ai']])];
    return [];
  },
  facts(s, c) {
    const p = phase(s), g = s.stage >= 1 ? group(s).length : 0, judged = s.stage >= 3 && !['need', 'fetchfail'].includes(p);
    return { grouped: g, evidence: judged && !c.hasProc ? g : 0, linked: judged && c.hasProc ? g : 0, candidates: judged && !c.hasProc ? 1 : 0, other: s.paid ? 1 : 0,
      judged: judged ? 1 : 0, adopted: p === 'adopted' ? 1 : 0, posted: 0, fetches: s.fetches, phase: p };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '월 마감 전입니다.';
    if (f.phase === 'fetchfail') return `묶음 ${f.grouped}건 유지, 도움말 조회 실패로 판정 미룸.`;
    if (f.phase === 'need') return '현재 도움말이 없어 누락 판정 보류.';
    return `묶인 문의 ${f.grouped}건, 개정 후보 ${f.candidates}개(근거 ${f.evidence}건), 기존 연결 ${f.linked}건, 자동 게시 0건.`;
  },
  render(s, c) {
    const p = phase(s), st = s.stage, g = group(s), judged = st >= 3 && !['need', 'fetchfail'].includes(p);
    const card = (id) => K.tag({ fid: id, text: id.toUpperCase(), hint: textOf(s, id), tone: s.paid && id === 'q07' ? 'dim' : st >= 1 ? 'ai' : '' });
    const pile = K.tray('익명 문의함', st < 1 ? IDS.map(card).join('') : '', { row: true, count: s.started ? IDS.length : 0, empty: s.started ? '의미 묶음으로 옮김' : '월 마감 전' });
    const topic = K.tag({ fid: 'topic', text: '교재 내려받기', sub: `문의 ${g.length}건`, tone: c.hasProc ? 'ok' : 'ai' });
    const grp = st >= 1 ? K.aiBox('의미 묶음', K.tray('교재 내려받기', g.map(card).join('') + (st === 1 ? topic : ''), { row: true, count: g.length }) + (s.paid ? K.tray('결제', card('q07'), { id: 'pay', row: true, count: 1 }) : '') + K.note(`예: Q01 “${QS[0]}” · Q08 “${QS[7]}”`, 'ai')) : '';
    const tocRows = TOC.map(([n, t]) => ({ cells: [n, t, K.h(K.chip('있음', 'ok'))] })).concat([{ tone: c.hasProc ? '' : st >= 2 ? 'stop' : 'dim', cells: ['4.', c.hasProc ? '교재 내려받기' : '(없음)', K.h(c.hasProc ? K.chip('있음', 'ok') : K.chip(st >= 2 ? '빈자리' : '-', st >= 2 ? 'stop' : 'dim'))] }]);
    const help = s.noHelp ? K.tray('도움말 1판 차례', '', { id: 'toc', tone: 'stop', empty: '도움말 파일 없음 — 판정 보류' }) : K.tray('도움말 1판 차례', K.table({ cap: '도움말 차례', cols: ['번호', '항목', '상태'], rows: tocRows }) + ((st === 2 || (st >= 3 && c.hasProc)) && p !== 'fetchfail' ? topic : '') + (p === 'fetchfail' ? K.note('조회 끊김', 'bad') : ''), { id: 'toc', row: true });
    const cand = judged && !c.hasProc ? K.sheet({ fid: 'cand', title: '개정 후보 1', tag: p === 'adopted' ? '채택' : p === 'rejected' ? '채택 취소' : '확인 대기', tone: p === 'adopted' ? 'ok' : p === 'rejected' ? 'dim' : '', rows: [['넣을 자리', '4. 교재 내려받기'], ['대표 질문', `Q01 “${QS[0]}”`], ['근거 번호', `Q01~Q15 중 ${g.length}건`]], total: `${g.length}건`, totalLabel: '근거 수' }) : '';
    const candT = K.tray('개정 후보', cand + (judged && !c.hasProc ? topic : ''), { empty: judged ? '신규 후보 없음' : '아직 없음' });
    const gt = K.gate({ who: '운영 담당자', state: p === 'review' ? 'wait' : p === 'adopted' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '묶음 대표성과 실제 누락 확인' : p === 'adopted' ? '후보 채택 · 자동 게시 0건' : undefined });
    return K.cols(K.rowsOf(pile, grp), help, K.rowsOf(candT, gt, s.dup ? K.note(`같은 달 문의 ${s.dup}번 더 → 근거 ${g.length}건 유지`) : '', s.failNext ? K.note('시험 중: 도움말 조회 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 15, what: '문의를 하나씩 읽고 주제 적기' }, { n: 1, what: '도움말 차례와 눈으로 비교' }, { n: 1, what: '고칠 곳 메모' }], after: [{ n: 1, what: '묶음 대표성·누락 확인' }], note: '교육용 가정: 묶기는 AI 제안, 도움말 대조와 근거 집계는 프로그램이 합니다. 사람은 후보를 한 번 확인합니다.' }; },
};
