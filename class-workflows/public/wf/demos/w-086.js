// W-086 썸네일 문구와 영상 내용 대조 — 문구 ‘모든 파일 지원’ ↔ 대본 v3 04:10 ‘PDF와 DOCX를 지원합니다’ → 범위 경고 1 · 근거 위치 1 · 수정 제안 ‘PDF·DOCX 지원’ 1
// (가) 작업물과 통: 썸네일 문구 조각 claim(썸네일 통 → 검토표) · 대본 v3 문장 막대 l0~l2(시간선) · 근거 표찰 ev-pdf·ev-docx(대본 통 → 검토표) · 수정안 표찰 sug · 제작자 관문
// (나) 장면 ① 썸네일에서 ‘모든 파일’ 구절이 강조(mk-all)되고 문구 조각이 검토표로 옮겨짐 ② AI가 대본 04:10 문장으로 가서 PDF·DOCX 두 형식 표찰을 꺼내 claim에 연결
//      ③ ‘모든’에 “근거 부족” 칩, 옆에 수정안 표찰 ‘PDF·DOCX 지원’이 나타남
// (다) 조건 phrase = 썸네일 문구(모든 파일 지원 / PDF·DOCX 지원) → 바꾸면 근거 연결 1 · 범위 경고 0(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 경고 1 · 근거 1(04:10) · 제안 1 · 형식 2 / 중복 → 그대로 / 누락 대본 판 번호 빈칸 → 근거 0 · 보완 대기 / 반려 → 제안은 남고 채택 안 함
//      실패 start·fail(대본 조회 오류) → 검증 대기 · 근거 0 → retry 같은 v3로 복구 · 근거 1 · 경고 1 / 개별 예외 edge 04:10 근거 문장 삭제 → 형식 0 · 지원 주장 보류
import * as K from '../kit.js';

const PH = { all: '모든 파일 지원', pd: 'PDF·DOCX 지원' }, VER = 'v3', AT = '04:10';
const LINES = [{ t: 90, txt: '오늘은 파일을 올려 요약해 볼게요' }, { t: 250, txt: 'PDF와 DOCX를 지원합니다', ev: true }, { t: 465, txt: '표가 많은 문서도 해 볼게요' }];
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
// 순수 계산(프로그램): 문구의 지원 범위 주장을 대본 근거와 맞춘다. 근거가 없으면 경고도 수정안도 만들지 않고 “보류”.
function calc(s, c) {
  const lines = s.noEv ? LINES.filter((l) => !l.ev) : LINES, readable = !s.down && !s.noVer, ev = readable ? lines.find((l) => l.ev) : null, formats = ev ? ['PDF', 'DOCX'] : [];
  const claimAll = c.phrase === 'all', covered = !claimAll && formats.length === 2;
  const claim = !readable ? '검증 대기' : !ev ? '보류' : covered ? '근거 있음' : '범위 넘음';
  return { lines, readable, ev, formats, claim, warn: claim === '범위 넘음' ? 1 : 0, sug: claim === '범위 넘음' ? 1 : 0 };
}
const phase = (s, c) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.down ? 'down' : s.noVer ? 'need' : s.rejected ? 'rejected' : s.decided ? 'done' : 'review';
const STATUS = { ready: '-', prep: '대조 중', down: '검증 대기', need: '보완 대기', rejected: '수정안 채택 안 함', done: '표현 결정', review: '제작자 결정 대기' };

export const def = {
  id: 'W-086',
  ask: '썸네일에 ‘모든 파일 지원’이라고 썼는데, 영상에서 정말 그렇게 말했나요?',
  hint: '“썸네일 문구 넣기”를 누르면 문구 속 ‘모든 파일’이 확대됩니다.',
  cond0: { phrase: 'all' },
  conds: [{ key: 'phrase', type: 'select', label: '썸네일 문구', options: [['all', '모든 파일 지원'], ['pd', 'PDF·DOCX 지원']] }],
  metrics: [['warnings', '범위 경고', '건'], ['evidence', '근거 위치', '곳'], ['formats', '확인된 형식', '개'], ['suggestions', '수정 제안', '개'], ['claim', '주장 판정', ''], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '썸네일 문구 넣기' },
    { key: 'approve', role: 'human', label: (s, c) => calc(s, c).sug ? '시연 범위 보고 ‘PDF·DOCX 지원’으로 결정' : '근거 보고 지금 문구로 결정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '수정안 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '근거를 다시 맞춰 검토 올리기' },
    { key: 'fill', role: 'fix', label: '대본 판 번호 v3 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '같은 v3 대본으로 근거 다시 연결' },
    { key: 'again', role: 'test', label: '같은 문구 다시 넣기' },
    { key: 'missing', role: 'test', label: '대본 판 번호가 빈 채로 바꾸기' },
    { key: 'fail', role: 'test', label: '대본 조회 오류 내기' },
    { key: 'edge', role: 'test', label: '04:10 근거 문장 지우기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, down: false, noVer: false, noEv: false, decided: false, rejected: false, dup: 0, relinked: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review' && calc(s, c).claim !== '보류', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'down',
      again: s.started, missing: p === 'review', fail: p === 'review', edge: p === 'review' && !s.noEv })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `썸네일 문구 “${PH[c.phrase]}” 입력 · 대본 ${VER} 연결`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); K.log(n, 'AI', r.ev ? `문구의 지원 범위를 대본 ${AT} “${r.ev.txt}”와 대조 → 형식 2개(PDF·DOCX)` : '대본에서 지원 형식 문장을 찾지 못함', '제안'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `검토표: 근거 ${r.ev ? AT : '없음'} · 판정 ${r.claim}`, r.warn ? '경고' : '대기');
        if (r.sug) K.log(n, 'AI', `수정안 제안: “${PH.pd}” (근거 범위 안)`, '제안'); });
      const r = calc(z, c);
      return [
        K.frame(a, c.phrase === 'all' ? '① 썸네일의 ‘모든 파일’ 구절을 확대했어요' : '① 썸네일 문구 ‘PDF·DOCX’를 확대했어요', '숫자나 “모든”처럼 범위를 말하는 구절은 따로 떼어 근거를 찾습니다.', [['mk-all', 'claim', '검토표로', 'info']]),
        K.frame(b, `② AI가 대본 ${AT}로 가서 PDF·DOCX에 선을 이었어요`, 'AI는 문구와 대본을 맞대 보고 제안만 합니다. 근거 문장은 원문 그대로 보입니다.', [['l1', 'ev-pdf', '', 'ai'], ['ev-pdf', 'claim', '', 'ai'], ['ev-docx', 'claim', '', 'ai']]),
        K.frame(z, r.warn ? '③ ‘모든’은 근거 부족 — 수정안 ‘PDF·DOCX 지원’' : '③ 근거가 있어 경고 없음', r.warn ? '대본엔 두 형식만 있습니다. 바꿀지 말지는 제작자가 시연 범위를 보고 정합니다.' : `근거 연결 1건, 범위 경고 0건.`, r.sug ? [['claim', 'sug', '범위 좁힘', 'stop']] : []),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decided = true; K.log(n, '사람', r.sug ? `제작자가 ${AT} 근거와 시연 범위 확인 → “${PH.pd}”로 결정` : `제작자가 근거 확인 → “${PH[c.phrase]}” 그대로 결정`, '결정'); }), r.sug ? `제작자가 ‘${PH.pd}’로 정했어요` : '제작자가 지금 문구로 정했어요', '실제 썸네일 파일은 바꾸지 않았습니다. 결정과 근거만 기록합니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.decided = false; K.log(n, '사람', '수정안 채택 안 함 — 다른 표현 검토', '반려'); }), '수정안을 받지 않았어요', '경고와 근거는 지우지 않습니다. 다시 맞춘 뒤 검토합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '근거 다시 맞춤 → 제작자 결정 재요청', '대기'); }), '다시 제작자 결정 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 문구 다시 입력 → 검토표 줄 그대로', '제외'); }), '같은 문구가 또 들어왔어요', `경고 ${r.warn}건, 제안 ${r.sug}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noVer = true; K.log(n, '프로그램', '대본 판 번호 빈칸 → 어느 판 근거인지 몰라 연결 보류', '보류'); }), '대본 판 번호가 비어 있어요', '판을 모르면 04:10이 맞는 문장인지도 모릅니다. 근거 0으로 두고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noVer = false; K.log(n, '사람', `대본 판 ${VER} 확인해 입력`, '보완'); }), `대본 ${VER}로 근거를 다시 이었어요`, '이제 제작자가 결정할 수 있습니다.', s.noEv ? [] : [['ev-pdf', 'claim', '', 'ai']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.down = true; n.decided = false; K.log(n, '프로그램', '대본 조회 오류 → 검증 대기 (근거 연결 해제)', '실패'); }), '대본을 불러오지 못했어요 — 검증 대기', '근거를 못 보는 동안엔 문구가 맞다 틀리다 말하지 않습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.down = false; n.relinked++; K.log(n, '프로그램', `같은 판 ${VER} 대본 다시 조회 → 문구별 근거 다시 연결`, '복구'); }), `같은 ${VER} 대본으로 근거를 다시 이었어요`, '다른 판으로 바꿔 끼우지 않습니다.', s.noEv ? [] : [['ev-pdf', 'claim', '', 'ai']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.noEv = true; K.log(n, '프로그램', `${AT} 근거 문장 삭제 → 확인된 형식 0 · 구체적 지원 주장 보류`, '보류'); }), '근거 문장이 사라졌어요 — 주장 보류', '근거가 없으니 범위를 좁힌 수정안도 만들지 않습니다. 확인된 형식 0개.')];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3;
    return { warnings: on ? r.warn : 0, evidence: on && r.ev ? 1 : 0, evidenceAt: on && r.ev ? AT : '-', formats: on ? r.formats.length : 0, suggestions: on ? r.sug : 0, claim: on ? r.claim : '-',
      ver: r.readable ? VER : '-', decided: s.decided ? 1 : 0, relinked: s.relinked, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '썸네일 문구를 넣기 전입니다.';
    return `문구 “${PH[c.phrase]}”: 근거 ${f.evidence}곳(${f.evidenceAt}), 확인된 형식 ${f.formats}개, 범위 경고 ${f.warnings}건, 수정 제안 ${f.suggestions}개. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on2 = s.stage >= 2, on3 = s.stage >= 3;
    const claimTag = K.tag({ fid: 'claim', text: c.phrase === 'all' ? '모든 파일' : 'PDF·DOCX', sub: on3 ? r.claim : '범위 주장', tone: !on3 ? 'info' : r.claim === '근거 있음' ? 'ok' : r.claim === '범위 넘음' ? 'bad' : 'stop' });
    const thumb = K.tray('썸네일', K.bubble({ who: 'staff', name: '가상 영상 V1 · 썸네일 문구', html: K.mark(PH[c.phrase], s.started ? [{ text: c.phrase === 'all' ? '모든 파일' : 'PDF·DOCX', fid: 'mk-all', tone: 'stop' }] : []) }) + (s.started ? '' : claimTag), { row: true });
    const tl = K.timeline({ start: 0, end: 540, tick: 180, fmt: mmss, cap: `대본 ${r.readable ? VER : '판 모름'}`, rows: [{ label: '대본', bars: s.started && r.readable ? r.lines.map((l) => ({ fid: 'l' + LINES.indexOf(l), from: l.t, to: l.t + 60, text: mmss(l.t), tone: l.ev && on2 ? 'ai' : '' })) : [] }] });
    const evs = r.ev ? r.formats.map((f) => K.tag({ fid: 'ev-' + f.toLowerCase(), text: f, sub: AT, tone: 'ai' })).join('') : '';
    const script = K.tray(`대본 원문 · ${r.readable ? VER : '판 번호 빈칸'}`, s.down ? K.note('대본 조회 오류 — 검증 대기', 'bad') : r.ev ? K.note(`${AT} “${r.ev.txt}”`) + (on2 ? '' : evs) : s.started ? K.note('지원 형식 문장 없음', 'stop') : '', { empty: '아직 연결 전' });
    const review = on2 ? K.aiBox('문구 대조와 수정안', K.tray('검토표', claimTag + (on2 ? evs : '') + (on3 && r.sug ? K.tag({ fid: 'sug', text: PH.pd, sub: '수정안', tone: s.decided ? 'ok' : 'ai' }) : ''), { row: true }) + K.note(on3 ? (r.claim === '범위 넘음' ? '‘모든’에 근거 부족 — 대본엔 PDF·DOCX 두 형식만' : r.claim === '근거 있음' ? `근거 ${AT} · 범위 안` : r.claim === '보류' ? '근거 없음 — 지원 주장 보류' : '대본을 다시 불러와야 판정') : 'AI가 대본에서 근거를 찾는 중', on3 && r.warn ? 'stop' : 'ai')) : '';
    const g = K.gate({ who: '제작자', state: { review: r.claim === '보류' ? 'off' : 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: r.claim === '보류' ? '근거가 없어 결정 보류' : '시연 범위와 근거 문장을 보고 최종 표현 결정', done: '표현 결정 · 썸네일 파일 변경 0', rejected: '수정안 채택 안 함', need: '대본 판을 채운 뒤 결정', down: '대본 복구 뒤 결정' }[p] });
    return K.cols(K.rowsOf(thumb, tl, script), K.rowsOf(s.started ? review || K.tray('검토표', claimTag, { row: true }) : '', on3 ? g : '', s.dup ? K.note(`같은 문구 ${s.dup}번 더 → 검토표 그대로`) : ''));
  },
  manual() { return { before: [{ n: 1, what: '영상을 다시 보며 문구 근거 장면 찾기' }, { n: 1, what: '지원 형식을 메모해 문구와 비교' }, { n: 1, what: '고칠 문구를 새로 생각해 쓰기' }, { n: 1, what: '최종 문구 결정' }], after: [{ n: 1, what: '근거 문장과 수정안을 보고 최종 표현 결정' }], note: '교육용 가정: 문구와 대본 대조·수정안은 AI가 제안하고, 근거 시각·판 연결은 프로그램이 합니다. 제작자는 한 번 결정합니다.' }; },
};
