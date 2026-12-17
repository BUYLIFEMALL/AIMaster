// W-048 영업에서 제작으로 주문 인계 — 승인 견적 O-048(각인 “봄날”, 색상 미정) → 각인이 의뢰서로 → AI 요약 + 원문 근거, 빈 색상 칸 강조 → 의뢰서 보류 1 · 제작 착수 0
// 설계(지시서 4.2: W-048 = 영업 인계 누락 검증 — 치수(W-071)·시안 순서(W-072)와 달리 “승인된 사양이 의뢰서에 다 옮겨졌나”만 본다)
// (가) 작업물: 승인 견적서(수주 O-048 · 승인 1판) · 고객 요청 말풍선 · 사양 조각 표찰 eng(각인)·col(색상) · 작업 의뢰서 wo(WO-048)
//      · AI 요약 상자(요약 ↔ 원문 근거) · 제작 대기함(보류 사유 꼬리표) · 제작 착수함
// (나) 장면 ① 견적·요청에서 찾은 각인 표찰 eng 가 사양 조각함에서 의뢰서 작성대로 이동(색상 표찰 col 은 빈칸이라 못 옮김)
//      장면 ② AI 요약 옆에 원문 근거가 붙고 의뢰서 색상 칸이 “빈칸” 테두리로 강조
//      장면 ③ 의뢰서 wo 가 “색상 미확정” 꼬리표를 달고 제작 대기함으로 옮겨 멈춤(관문 꺼짐)
// (다) conds.color = 파랑 → 승인 문서에 색상 있음 → 표찰 col 도 이동 → 보류 없이 “검토 가능” 의뢰서 1장 → 승인하면 착수함으로
// (라) 기본 → 의뢰서 1, 보류 1, 착수 0 · 조건 파랑 → 보류 0, 검토 가능 1 · 중복(파랑) → 의뢰서 1, 착수 1 · 누락(각인 빈칸) → 사유 2
//      반려(파랑) → 착수 0 · 실패(파랑) fail→approve → 색상 미반영 1 → retry(수주 번호·승인 판 조회, 미반영 항목만 복구) → 착수 1 · 예외 요청 빨강 → 충돌 1, 보류
import * as K from '../kit.js';

const eng = (s) => s.noEng ? '' : '봄날';
const col = (c) => c.color === '파랑' ? '파랑' : '';
const conflict = (s, c) => s.reqRed && !!col(c);
const reasons = (s, c) => [!eng(s) && '각인 문구 빈칸', !col(c) && '색상 미확정', conflict(s, c) && '색상 충돌(견적 파랑 · 요청 빨강)'].filter(Boolean);
const phase = (s) => !s.started ? 'ready' : s.st === 'none' ? 'draft' : s.st;       // draft · hold · review · rejected · failed · done

export const def = {
  id: 'W-048',
  ask: '고객과 약속한 옵션 하나가 빠진 채 제작이 시작되면 어떻게 될까요?',
  hint: '“수주 확정 알림 받기”를 누르면 승인 견적과 고객 요청이 열립니다.',
  cond0: { color: '미정' },
  conds: [{ key: 'color', type: 'select', label: '승인 견적의 색상 칸', options: [['미정', '비어 있음(미정)'], ['파랑', '파랑 입력']] }],
  metrics: [['wo', '작업 의뢰서', '장'], ['held', '보류', '건'], ['reviewable', '검토 가능', '장'], ['conflicts', '사양 충돌', '건'], ['production', '제작 착수', '건']],
  actions: [
    { key: 'start', role: 'event', label: '수주 확정 알림 받기' },
    { key: 'approve', role: 'human', label: '색상·각인 최종 확인하고 제작 인계', tone: 'ok' },
    { key: 'reject', role: 'human', label: '인계 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '의뢰서를 고쳐 다시 확인 올리기' },
    { key: 'fill', role: 'fix', label: '고객에게 확인한 각인 문구 넣기' },
    { key: 'retry', role: 'fix', label: '수주 번호·승인 판 조회 뒤 미반영 항목만 복구' },
    { key: 'again', role: 'test', label: '같은 수주 확정 알림 다시 받기' },
    { key: 'missing', role: 'test', label: '각인 문구 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 인계 저장 도중 끊기게 하기' },
    { key: 'edge', role: 'test', label: '고객 요청에 “빨강” 넣기' },
  ],
  script: ['start'],
  init() { return { started: false, moved: false, summarized: false, placed: false, noEng: false, reqRed: false, st: 'none', saved: [], failNext: false, dup: 0, log: [], clock: 660 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.placed && s.noEng, retry: p === 'failed',
      again: s.started, missing: ['hold', 'review'].includes(p) && !s.noEng, fail: p === 'review' && !s.failNext, edge: ['hold', 'review'].includes(p) && !!col(c) && !s.reqRed })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const r = reasons(n, c); n.st = r.length ? 'hold' : 'review'; K.log(n, '프로그램', r.length ? `WO-048 보류 — ${r.join(', ')}` : 'WO-048 필수 사양 모두 채움 · 인계 확인 대기', r.length ? '보류' : '대기', 'WO-048'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.moved = true; K.log(n, '프로그램', '수주 O-048 확정 · 승인 견적 1판과 요청 대조', '접수', 'O-048'); K.log(n, '프로그램', eng(n) ? '각인 “봄날” → 의뢰서로' : '각인 빈칸', '대조', 'O-048'); if (col(c)) K.log(n, '프로그램', `색상 ${col(c)} → 의뢰서로`, '대조', 'O-048'); });
      const b = K.step(a, (n) => { n.summarized = true; K.log(n, 'AI', `요구사항 요약: 각인 “${eng(n) || '빈칸'}” · 색상 ${col(c) || '언급 없음'}`, '제안', 'O-048'); });
      const z = K.step(b, (n) => { n.placed = true; settle(n); });
      return [
        K.frame(a, col(c) ? '① 각인 문구와 색상이 의뢰서로 옮겨졌어요' : '① 각인 문구만 의뢰서로 옮겨졌어요', col(c) ? '승인 견적에 적힌 값만 옮깁니다.' : '색상은 승인 견적에 없어 옮길 값이 없습니다.', [['eng', 'wo', '승인 사양', 'ok']]),
        K.frame(b, '② AI 요약 옆에 원문 근거가 붙었어요', col(c) ? '요약과 원문이 같은지 사람이 비교할 수 있습니다.' : '빈 색상 칸은 테두리로 강조됩니다. AI가 색을 짐작해 넣지 않습니다.', [['ai', 'wo', '원문 근거', 'ai']]),
        K.frame(z, z.st === 'hold' ? `③ “${reasons(z, c)[0]}” 꼬리표를 달고 제작 대기함에 멈췄어요` : '③ 검토 가능한 의뢰서 1장이 됐어요', z.st === 'hold' ? '보류 사유가 의뢰서에 그대로 보입니다. 제작 착수 0건.' : '담당자가 최종 사양을 확인하면 제작으로 넘어갑니다.', [['wo', 'gate', z.st === 'hold' ? '보류 — 인계 불가' : '확인 전 착수 0건', z.st === 'hold' ? 'stop' : 'wait']]),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => { K.log(n, '사람', `각인 “${eng(n)}” · 색상 ${col(c)} 최종 확인 → 인계`, '승인', 'WO-048');
        if (n.failNext) { n.failNext = false; n.saved = ['각인']; n.st = 'failed'; K.log(n, '프로그램', 'WO-048 저장 중 끊김 — 각인만 반영, 색상 미반영', '실패', 'WO-048'); }
        else { n.saved = ['각인', '색상']; n.st = 'done'; K.log(n, '프로그램', 'WO-048 가상 제작 착수함 등록 · 이력 1줄', '성공', 'WO-048'); } });
      return [K.frame(a, a.st === 'done' ? '제작 착수함으로 넘어갔어요' : '저장이 끊겨 색상이 빠졌어요', a.st === 'done' ? '의뢰서 한 장이 한 번만 넘어갑니다.' : '새 의뢰서를 만들지 않고 기존 의뢰서를 조회해 빠진 항목만 채웁니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', 'WO-048 인계 반려', '반려', 'WO-048'); }), '반려 — 제작 착수 0건', '의뢰서 초안은 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', 'WO-048 고친 판 — 이전 확인은 쓰지 않음', '대기', 'WO-048'); settle(n); }), '고친 의뢰서로 다시 확인 대기', '최신 판만 확인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 수주 O-048 알림 재수신 → 의뢰서 WO-048 이미 있음', '제외', 'O-048'); }), '같은 수주 알림이 또 왔어요', `의뢰서는 1장, 제작 착수는 ${s.st === 'done' ? 1 : 0}건 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noEng = true; settle(n); }), '각인 문구 칸이 비었어요', '빈 각인을 “각인 없음”으로 보지 않습니다. 보류 사유가 하나 늘었습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noEng = false; K.log(n, '사람', '고객 확인 → 각인 “봄날” 입력', '보완', 'WO-048'); settle(n); }), '각인을 채워 다시 대조했어요', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 저장이 도중에 끊겨요', '인계하면 일부 항목만 저장됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '수주 O-048 · 승인 1판 조회 → 기존 WO-048 찾음', '조회', 'WO-048'); n.saved = ['각인', '색상']; n.st = 'done'; K.log(n, '프로그램', '미반영 색상만 복구 → 제작 착수', '복구', 'WO-048'); }), '빠진 색상만 채워 넣었어요', '의뢰서는 여전히 1장입니다. 이미 저장된 각인은 다시 쓰지 않았습니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.reqRed = true; K.log(n, 'AI', '요청 원문 “색은 빨강으로요” 발견', '제안', 'O-048'); settle(n); }), '견적은 파랑, 요청은 빨강 — 충돌 1건', '둘 중 하나를 골라 넣지 않고 보류합니다.', [['req', 'q-col', '색상 충돌', 'bad']])];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { wo: s.placed ? 1 : 0, held: p === 'hold' ? 1 : 0, reviewable: p === 'review' ? 1 : 0, conflicts: s.placed && conflict(s, c) ? 1 : 0, reasons: s.placed ? reasons(s, c).length : 0,
      production: p === 'done' ? 1 : 0, unsaved: p === 'failed' ? 2 - s.saved.length : 0, dup: s.dup, phase: p };
  },
  observe(s, c) {
    const p = phase(s);
    if (p === 'ready') return '수주 확정 전입니다.';
    if (p === 'draft') return '승인 견적과 요청을 대조해 의뢰서를 쓰는 중입니다. 제작 착수 0건.';
    if (p === 'hold') return `의뢰서 1건 보류(${reasons(s, c).join(', ')}). 제작 착수 0건.`;
    if (p === 'review') return '검토 가능한 의뢰서 1장이 인계 확인을 기다립니다.';
    if (p === 'failed') return '색상 미반영 1건. 기존 의뢰서를 조회해 그 항목만 복구합니다.';
    if (p === 'rejected') return '반려됨. 제작 착수 0건.';
    return '의뢰서 1장 제작 착수.';
  },
  render(s, c) {
    const p = phase(s), e = eng(s), k = col(c), r = reasons(s, c);
    const quote = K.doc({ title: '승인 견적 O-048', tag: '승인 1판', small: true, lines: [['품목', '맞춤 텀블러'], ['각인', e, e ? '' : 'miss'], ['색상', k, k ? '' : 'miss']], ln: 'q-col' });
    const req = K.bubble({ fid: 'req', name: '가상 고객 요청', html: K.mark(`각인은 ‘봄날’로 해 주세요.${s.reqRed ? ' 색은 빨강으로요.' : ''}`, [{ text: '봄날', fid: 'mk-e', tone: 'ai' }].concat(s.reqRed ? [{ text: '빨강', fid: 'mk-c', tone: 'bad' }] : [])) });
    const engT = e ? K.tag({ fid: 'eng', text: `각인 ${e}`, sub: '승인 1판', tone: 'ok' }) : '', colT = k ? K.tag({ fid: 'col', text: `색상 ${k}`, sub: '승인 1판', tone: conflict(s, c) ? 'bad' : 'ok' }) : '';
    const parts = K.tray('사양 조각', s.moved ? '' : engT + colT, { row: true, count: s.moved ? 0 : [e, k].filter(Boolean).length, unit: '개', empty: s.moved ? '의뢰서로 옮김' : '없음' });
    const ai = s.summarized ? K.aiBox('고객 요구사항 요약', K.doc({ small: true, tone: 'ai', title: '요약', lines: [['요약', `각인 “${e || '빈칸'}”${s.reqRed ? ', 빨강 요청' : ''}`], ['원문 근거', s.reqRed ? '“봄날로…” · “빨강으로요”' : '“각인은 ‘봄날’로”'], ['색상', k ? `견적: ${k}` : '원문에 없음 — 비움', k && !conflict(s, c) ? '' : 'miss']] })) : '';
    const wo = K.doc({ fid: 'wo', title: '작업 의뢰서 WO-048', tag: p === 'hold' ? r[0] : p === 'review' ? '검토 가능' : p === 'failed' ? '색상 미반영' : p === 'done' ? '착수' : p === 'rejected' ? '반려' : '작성 중', tone: p === 'hold' || p === 'failed' ? 'stop' : p === 'rejected' ? 'bad' : p === 'done' ? 'ok' : 'wait', small: true,
      lines: [['수주', 'O-048 · 승인 1판'], ['각인', e, e ? '' : 'miss'], ['색상', p === 'failed' ? '' : conflict(s, c) ? '파랑? 빨강?' : k, k && !conflict(s, c) && p !== 'failed' ? '' : 'miss']], foot: p === 'hold' ? '작업 보류 사유: ' + r.join(', ') : '' });
    const bench = K.tray('의뢰서 작성대', s.moved && !s.placed ? wo + engT + colT : '', { row: true, empty: s.placed ? '대기함으로 보냄' : '수주 전' });
    const inHold = s.placed && p !== 'done';
    const waitBox = K.tray('제작 대기함', inHold ? wo + engT + colT : '', { count: inHold ? 1 : 0, unit: '장', tone: p === 'hold' ? 'stop' : '', row: true, empty: '없음' });
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' || p === 'failed' ? 'ok' : 'off', label: p === 'hold' ? '보류 사유가 있어 인계할 수 없음' : p === 'review' ? '색상·각인 최종 사양 확인' : undefined });
    const prod = K.tray('가상 제작 착수함', p === 'done' ? wo + engT + colT : '', { count: p === 'done' ? 1 : 0, unit: '장', tone: p === 'done' ? 'ok' : '', row: true, empty: '착수 0건' });
    return K.cols(K.rowsOf(quote, req, parts), K.rowsOf(ai, bench), K.rowsOf(waitBox, g, prod, s.dup ? K.note(`같은 수주 알림 ${s.dup}번 더 → 의뢰서 1장`) : '', s.failNext ? K.note('시험 중: 다음 저장 도중 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '승인 견적 다시 열기' }, { n: 1, what: '고객 메일·통화 메모 뒤지기' }, { n: 2, what: '각인·색상 의뢰서에 옮겨 적기' }, { n: 1, what: '제작팀에 전화로 다시 확인' }], after: [{ n: 1, what: '최종 사양 확인하고 인계' }], note: '교육용 가정: 사양 대조와 보류는 프로그램이, 요청 요약은 AI가 합니다. 사람은 인계 결정 한 번만 합니다.' }; },
};
