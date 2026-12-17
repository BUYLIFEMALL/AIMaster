// W-051 문의 유형별 답변 준비 — “언제 오나요?” 문의 → 배송 안내 서랍(현행 2판·이전 1판) → 이전 판 접힘 → 주문 확인 문구가 든 검토용 초안 1통
// 설계
// (가) 작업물: 문의 말풍선(q · 문의함) · 안내 자료 파일 ship1/ship2/exch(자료 보관함 → 열린 서랍 → 접힌 판 / 상담원 검토) · 주문 상태 표찰 chk(주문 칸 → 상담원 검토) · 답변 초안 말풍선 draft(입력창)
// (나) ① AI가 말풍선 속 “언제 오나요”에 형광 표시 → ship1·ship2 가 보관함에서 열린 서랍으로 이동
//      ② ship1 이 접힌 판 통으로, ship2 와 chk(주문 확인 필요) 가 상담원 검토 통으로 이동
//      ③ 입력창에 draft 가 “검토 대기” 칩으로 나타남(확정 도착일 0개 · 주문 확인 요청 문구)
// (다) conds: type(배송일/교환) — 교환이면 exch 가 연결되고 초안에서 배송 문구가 빠짐 · cur(현행 배송 안내 승인됨) — 끄면 이전 판 대신 근거 확인 1건
// (라) 기본 start→approve: 초안 1·확정 도착일 0·전송 0 / 교환: 초안 1·배송 문구 0 / 실패: fail→start 초안 0 → retry 판 재확인 뒤 초안 1
import * as K from '../kit.js';

const TXT = { ship: '주문한 물건 언제 오나요? 이번 주 안에 받을 수 있을까요?', exchange: '받은 신발 치수가 안 맞아요. 교환하고 싶어요.' };
const HIT = { ship: '언제 오나요', exchange: '교환하고 싶어요' };
const DOCS = { ship1: ['배송 안내', '1판 · 이전'], ship2: ['배송 안내', '2판 · 현행 승인'], exch: ['교환 안내', '1판 · 현행 승인'] };
const linked = (c) => c.type === 'exchange' ? 'exch' : c.cur ? 'ship2' : null;
const drawerOf = (c) => c.type === 'exchange' ? ['exch'] : ['ship1', 'ship2'];
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · checked · rejected · need · failed · hold
const hasDraft = (s) => ['review', 'checked', 'rejected'].includes(s.st);
const draftText = (s, c) => c.type === 'exchange'
  ? `고객 C-12님, 교환 접수 방법을 안내드립니다. 주문 ${s.noOrder ? '[확인 필요]' : 'R-208'} 내역을 확인한 뒤 회수 일정을 알려 드릴게요.`
  : `고객 C-12님, 현재 배송 안내(2판)에 따라 안내드립니다. 주문 ${s.noOrder ? '[확인 필요]' : 'R-208'} 내역을 확인한 뒤 도착 예정일을 알려 드릴게요.`;

export const def = {
  id: 'W-051',
  ask: '근거 없이 “내일 도착해요”라고 답해 버리면 무슨 일이 생길까요?',
  hint: '“문의 1건 받기”를 누르면 고객 C-12의 말풍선이 들어옵니다.',
  cond0: { type: 'ship', cur: true },
  conds: [
    { key: 'type', type: 'select', label: '문의 유형', options: [['ship', '배송일 문의'], ['exchange', '교환 문의']] },
    { key: 'cur', type: 'toggle', label: '현행 배송 안내(2판) 승인됨' },
  ],
  metrics: [['drafts', '검토용 초안', '건'], ['source', '연결한 자료', ''], ['fixedDates', '확정 도착일', '개'], ['evidence', '근거 확인 필요', '건'], ['sent', '실제 전송', '건']],
  actions: [
    { key: 'start', role: 'event', label: '문의 1건 받기' },
    { key: 'approve', role: 'human', label: '출처·주문 확인 문구 검토 확인', tone: 'ok' },
    { key: 'reject', role: 'human', label: '초안 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '초안을 고쳐 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: '고객이 알려 준 주문 번호 넣기' },
    { key: 'retry', role: 'fix', label: '자료 판 재확인 뒤 대기 문의 초안만 다시' },
    { key: 'again', role: 'test', label: '같은 문의 다시 받기' },
    { key: 'missing', role: 'test', label: '주문 번호가 없는 문의로 바꾸기' },
    { key: 'fail', role: 'test', label: '초안 작성 중 오류 내기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', ver: 0, noOrder: false, failNext: false, aiCalls: 0, dup: 0, log: [], clock: 14 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.noOrder && p === 'need', retry: p === 'failed',
      again: s.started, missing: p === 'review' && !s.noOrder, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const L = linked(c);
    const write = (n) => { n.aiCalls++; if (n.failNext) { n.failNext = false; n.st = 'failed'; K.log(n, 'AI', '초안 작성 중 오류 — 만들던 문장 버림', '실패', 'C-12'); return; }
      n.ver++; n.st = 'review'; K.log(n, 'AI', `${DOCS[L][0]} ${DOCS[L][1].split(' ')[0]}을 근거로 초안 ${n.ver}판 제안 · 도착일 비움`, '제안', 'C-12'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; K.log(n, '프로그램', '고객 C-12 문의 1건 접수', '접수', 'C-12');
        K.log(n, 'AI', `“${HIT[c.type]}” 표현 → ${c.type === 'exchange' ? '교환' : '배송일'} 문의로 분류 제안`, '제안', 'C-12'); });
      const b = K.step(a, (n) => { n.stage = 2; if (L) K.log(n, '프로그램', `최신 승인 자료 ${DOCS[L][0]} ${DOCS[L][1]} 연결 · 주문 상태 미확인 표시`, '대조', 'C-12');
        else { n.st = 'hold'; K.log(n, '프로그램', '현행 승인 배송 안내 없음 → 1판으로 대신하지 않고 근거 확인 1건', '보류', 'C-12'); } });
      const z = K.step(b, (n) => { n.stage = 3; if (L) write(n); });
      return [
        K.frame(a, `① AI가 “${HIT[c.type]}”를 찾아 ${DOCS[drawerOf(c)[0]][0]} 서랍을 열어요`, 'AI는 문의 유형만 제안합니다. 원문 말풍선은 그대로 둡니다.', [['mk-q', 'drawer', '표현 → 자료 서랍', 'ai']]),
        K.frame(b, L ? (c.type === 'exchange' ? '② 승인된 교환 안내가 상담원에게 넘어가요' : '② 이전 1판은 접히고, 현행 2판과 “주문 확인 필요”가 넘어가요') : '② 현행 안내가 없어 근거 확인 1건으로 멈춰요', L ? '주문 상태가 미확인이라 확인 필요 표시가 함께 갑니다.' : '이전 판으로 도착일을 말하면 틀릴 수 있습니다. 초안을 만들지 않습니다.', L ? [['chk', 'desk', '주문 미확인', 'wait']] : []),
        K.frame(z, z.st === 'failed' ? '③ 초안 작성이 오류로 멈췄어요' : L ? '③ 주문 확인을 요청하는 초안 1통이 입력창에 나타나요' : '③ 입력창은 비어 있어요', z.st === 'failed' ? '반쪽 문장은 버리고, 다시 만들 때 자료 판부터 재확인합니다.' : L ? '도착일은 확정하지 않고 비워 둡니다. 보내기는 하지 않습니다(전송 0건).' : '근거 확인이 끝나야 초안을 만듭니다.', L && z.st === 'review' ? [['desk', 'draft', '근거 → 초안', 'ai']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'checked'; K.log(n, '사람', `상담원이 출처(${DOCS[L][1]})·주문 확인 문구 검토 확인`, '검토 확인', 'C-12'); }), '상담원이 출처와 주문 확인 문구를 확인했어요', '검토용 초안 1건이 됩니다. 실제 전송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', `초안 ${n.ver}판 채택 취소 — 초안은 보관`, '반려', 'C-12'); }), '초안 채택 취소 — 보낸 답변 0건', '초안은 지우지 않고 보관합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.ver++; n.st = 'review'; K.log(n, '프로그램', `초안 ${n.ver}판으로 다시 검토 요청 — 이전 확인은 쓰지 않음`, '대기', 'C-12'); }), '고친 초안이 다시 검토를 기다려요', '최신 판만 검토합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 문의 C-12 재전달 → 기존 초안에 묶음', '제외', 'C-12'); }), '같은 문의가 또 들어왔어요', `초안은 ${hasDraft(s) ? 1 : 0}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noOrder = true; n.st = 'need'; K.log(n, '프로그램', '주문 번호 빈칸 → 초안 보류 · 보완 대기', '보류', 'C-12'); }), '주문 번호가 없어요 — 초안을 보류해요', '주문을 짐작해 채우지 않습니다. 빈칸은 [확인 필요]로 둡니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noOrder = false; K.log(n, '사람', '고객이 알려 준 주문 번호 R-208 입력', '보완', 'C-12'); write(n); }), '주문 번호를 넣고 초안을 다시 만들었어요', '사람이 넣은 값이라는 기록이 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 초안 작성이 오류로 멈춥니다', '문의를 받으면 ③에서 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', `승인 자료 판 재확인 → ${DOCS[L][0]} ${DOCS[L][1]} 그대로`, '확인', 'C-12'); write(n); }), '자료 판을 다시 확인하고 대기 문의 초안만 새로 만들었어요', '이미 끝난 분류·자료 연결은 다시 하지 않았습니다.')];
    return [];
  },
  facts(s, c) {
    const d = hasDraft(s), p = phase(s), L = linked(c);
    return { drafts: ['review', 'checked'].includes(s.st) ? 1 : 0, adopted: s.st === 'checked' ? 1 : 0, kept: d ? 1 : 0, source: s.stage >= 2 && L ? DOCS[L][1].split(' ')[0] : '-', usedOld: 0,
      fixedDates: 0, evidence: p === 'hold' ? 1 : 0, sent: 0, shipPhrase: d && c.type === 'ship' ? 1 : 0, orderCheck: d ? 1 : 0, aiCalls: s.aiCalls, phase: p };
  },
  observe(s, c) {
    const p = phase(s);
    return ({ ready: '문의가 오기 전입니다.', prep: '문의 유형과 자료를 맞추는 중입니다.', review: '검토용 초안 1건이 상담원 확인을 기다립니다. 전송 0건.', checked: '상담원이 확인한 검토용 초안 1건. 확정 도착일 0개, 전송 0건.',
      rejected: '초안 채택 취소. 초안은 보관, 전송 0건.', need: '주문 번호 빈칸으로 초안 보류.', failed: '초안 작성 오류. 자료 판 재확인 뒤 다시 만듭니다.', hold: '현행 안내가 없어 근거 확인 1건으로 멈췄습니다.' })[p];
  },
  render(s, c) {
    const p = phase(s), L = linked(c), open = s.stage >= 1 ? drawerOf(c) : [], folded = s.stage >= 2 && c.type === 'ship' ? ['ship1'] : [], desk = s.stage >= 2 && L ? [L] : [];
    const where = (id) => desk.includes(id) ? 'desk' : folded.includes(id) ? 'fold' : open.includes(id) ? 'drawer' : 'shelf';
    const f = (id) => K.file({ fid: id, name: DOCS[id][0], meta: DOCS[id][1], tone: id === 'ship1' ? 'dim' : id === 'ship2' && !c.cur ? 'stop' : '', tag: id === 'ship2' && !c.cur ? '승인 해제' : '' });
    const pick = (w) => Object.keys(DOCS).filter((id) => where(id) === w).map(f).join('');
    const q = s.started ? K.bubble({ fid: 'q', who: 'cust', name: '고객 C-12 · 채팅', html: K.mark(TXT[c.type], s.stage >= 1 ? [{ text: HIT[c.type], fid: 'mk-q' }] : []) }) : '';
    const chk = K.tag({ fid: 'chk', text: '주문 R-208', sub: s.noOrder ? '번호 빈칸' : '주문 확인 필요', tone: s.noOrder ? 'stop' : 'wait' });
    const left = K.rowsOf(K.tray('문의함', q, { count: s.started ? 1 : 0, empty: '아직 문의 없음' }), s.stage >= 1 ? K.aiBox('문의 유형 분류', K.note(`AI 제안: ${c.type === 'exchange' ? '교환' : '배송일'} 문의 · 근거 “${HIT[c.type]}”`, 'ai')) : '',
      K.tray('주문 상태', s.stage < 2 || !L ? chk : '', { empty: '상담원 검토로 넘김' }), s.dup ? K.note(`같은 문의 ${s.dup}번 더 → 초안 1건 유지`) : '');
    const mid = K.rowsOf(K.tray('자료 보관함', pick('shelf'), { row: true, empty: '비어 있음' }), K.tray('열린 서랍', pick('drawer'), { id: 'drawer', row: true, tone: s.stage === 1 ? 'ai' : '', empty: '닫힘' }), K.tray('접힌 이전 판', pick('fold'), { row: true, tone: 'dim', empty: '없음' }));
    const deskT = K.tray('상담원 검토', pick('desk') + (desk.length ? chk : '') + (p === 'hold' ? K.note('근거 확인 1건 — 이전 판으로 대신하지 않음', 'stop') : ''), { id: 'desk', tone: p === 'hold' ? 'stop' : '', empty: '아직 없음' });
    const dTone = { review: 'wait', checked: 'ok', rejected: 'dim' }[p];
    const input = K.tray('입력창 · 답변 초안', hasDraft(s) ? K.bubble({ fid: 'draft', who: 'ai', name: `초안 ${s.ver}판 · ${{ review: '검토 대기', checked: '검토 확인', rejected: '채택 취소(보관)' }[p]}`, text: draftText(s, c), tone: dTone }) : p === 'failed' ? K.note('초안 작성 오류 — 문장 버림', 'bad') : '', { empty: p === 'need' ? '주문 번호 빈칸 — 보류' : '비어 있음' });
    const g = K.gate({ who: '상담원', state: p === 'review' ? 'wait' : p === 'checked' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '출처 판과 주문 확인 문구 검토' : p === 'checked' ? '검토 확인 · 실제 전송 0건' : undefined });
    return K.cols(left, mid, K.rowsOf(deskT, input, g, s.failNext ? K.note('시험 중: 다음 초안 작성 오류', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '문의를 읽고 유형 판단' }, { n: 1, what: '안내 자료 폴더에서 최신 판 찾기' }, { n: 1, what: '주문 상태 따로 조회' }, { n: 1, what: '같은 답을 처음부터 다시 쓰기' }], after: [{ n: 1, what: '초안의 출처 판과 주문 확인 문구 검토' }], note: '교육용 가정: 분류·초안은 AI가 제안하고 최신 승인 판 연결은 프로그램이 합니다. 상담원은 출처와 주문 확인 문구만 한 번 검토합니다.' }; },
};
