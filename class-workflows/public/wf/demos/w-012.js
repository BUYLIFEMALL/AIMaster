// W-012 강의 요구사항 확인서 작성 — 메모 “20명, 2층 강당” → AI가 인원·장소 밑줄 → 확인서 2칸 기입 → 빈 “기기 보유” 칸이 확인 질문 1개로
import * as K from '../kit.js';

const ITEMS = [['people', '인원'], ['place', '장소'], ['device', '기기 보유']], LABEL = Object.fromEntries(ITEMS);
const ASK = { people: '참석 인원은 몇 명인가요?', place: '교육 장소는 어디인가요?', device: '실습용 기기가 준비되어 있나요?' };
const EXTRA = { none: '', provided: '노트북 20대 제공', maybe: '노트북 제공 검토 중' };
const memoOf = (s, c) => [s.noPeople ? '' : '20명', '2층 강당', EXTRA[c.device]].filter(Boolean).join(', ');
// 순수 계산: 메모 원문에 실제로 적힌 표현만 칸에 넣는다. 없는 값·확정되지 않은 값은 비워 두고 질문으로 남긴다.
function cells(s, c) {
  const memo = memoOf(s, c), at = (t) => { const i = memo.indexOf(t); return `원문 ${i + 1}~${i + t.length}번째 글자`; };
  return {
    people: !s.noPeople ? { v: '20명', by: 'AI', src: '“20명”', mk: '20명' } : s.peopleBy ? { v: '20명', by: '사람', src: '담당자 확인' } : { v: null, src: '원문에 없음' },
    place: s.placeFail ? { v: null, failed: true, src: at('2층 강당') } : { v: '2층 강당', by: 'AI', src: '“2층 강당”', mk: '2층 강당' },
    device: c.device === 'provided' ? { v: '노트북 20대', by: 'AI', src: '“노트북 20대 제공”', mk: EXTRA.provided } : c.device === 'maybe' ? { v: null, src: '“검토 중” — 확정 아님', mk: EXTRA.maybe } : { v: null, src: '원문에 없음' },
  };
}
function stat(s, c) {
  const X = cells(s, c), keys = ITEMS.map(([k]) => k);
  return { X, filled: keys.filter((k) => X[k].v != null), failed: keys.filter((k) => X[k].failed), qs: keys.filter((k) => X[k].v == null && !X[k].failed) };
}
const phase = (s) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.decision || 'review';

export const def = {
  id: 'W-012',
  ask: '메모에 “20명, 2층 강당”만 적혀 있다면, 실습용 기기는 있다고 봐도 될까요?',
  hint: '“상담 메모 등록하기”를 누르면 쪽지 한 장이 들어옵니다.',
  cond0: { device: 'none' },
  conds: [{ key: 'device', type: 'select', label: '메모에 더 적힌 말', options: [['none', '기기 이야기 없음'], ['provided', '“노트북 20대 제공”'], ['maybe', '“노트북 제공 검토 중”']] }],
  metrics: [['filled', '확인서 기입', '칸'], ['questions', '확인 질문', '개'], ['failed', '추출 실패', '칸'], ['status', '상태', ''], ['sent', '실제 문의 발송', '건']],
  actions: [
    { key: 'start', role: 'event', label: '상담 메모 등록하기' },
    { key: 'approve', role: 'human', label: (s, c) => `원문과 비교하고 물을 내용 ${stat(s, c).qs.length}개 채택`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '추출값이 원문과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원문과 다시 맞춰 검토 올리기' },
    { key: 'fill', role: 'fix', label: '담당자에게 확인한 인원 넣기' },
    { key: 'retry', role: 'fix', label: '실패한 장소 칸만 다시 추출' },
    { key: 'again', role: 'test', label: '같은 메모 한 번 더 등록하기' },
    { key: 'missing', role: 'test', label: '인원이 안 적힌 메모로 바꾸기' },
    { key: 'fail', role: 'test', label: '장소 칸 추출을 실패시키기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, noPeople: false, peopleBy: false, placeFail: false, failNext: false, decision: null, memos: 0, dup: 0, tries: { people: 0, place: 0, device: 0 }, log: [], clock: 14 * 60 }; },
  can(s, key, c) {
    const p = phase(s), t = stat(s, c);
    return ({ start: p === 'ready', approve: p === 'review' && !t.failed.length, reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noPeople && !s.peopleBy, retry: s.stage >= 3 && s.placeFail,
      again: s.started, missing: p === 'review' && !s.noPeople, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.memos = 1; n.stage = 1; n.placeFail = n.failNext; n.failNext = false; n.tries = { people: 1, place: 1, device: 1 };
        K.log(n, '프로그램', '상담 메모 M1 등록 · 확인 항목 3개(인원·장소·기기 보유)', '접수', 'M1');
        const t = stat(n, c); K.log(n, 'AI', `원문에서 ${t.filled.map((k) => t.X[k].src).join(' · ')} 밑줄 → 값 제안`, '제안', 'M1');
        if (n.placeFail) K.log(n, 'AI', `장소 칸 추출 실패 → ${t.X.place.src} 위치만 남김`, '실패', 'M1'); });
      const b = K.step(a, (n) => { n.stage = 2; const t = stat(n, c); K.log(n, '프로그램', `확인서 ${t.filled.length}칸 기입 · 값 없는 필수칸 ${t.qs.length}개 표시`, '대조', 'M1'); });
      const z = K.step(b, (n) => { n.stage = 3; const t = stat(n, c); K.log(n, '프로그램', t.qs.length ? `빈칸 ${t.qs.map((k) => LABEL[k]).join('·')} → 확인 질문 ${t.qs.length}개 초안 · 담당자 검토 대기` : '미확인 질문 0개 · 담당자 검토 대기', '대기', 'M1'); });
      const t = stat(z, c), ln = t.filled.filter((k) => t.X[k].mk).map((k) => ['mk-' + k, 'v-' + k, '원문 → 칸', 'ai']);
      return [
        K.frame(a, a.placeFail ? '① AI가 인원에 밑줄, 장소는 읽지 못했어요' : `① AI가 쪽지에서 표현 ${t.filled.length}개에 밑줄을 그었어요`, 'AI는 적힌 말을 찾아 제안만 합니다. 원문은 그대로 남습니다.', ln),
        K.frame(b, `② 확인서 ${t.filled.length}칸에 들어가고 ${t.qs.length ? t.qs.map((k) => LABEL[k]).join('·') + ' 칸이 비었어요' : '빈칸이 없어요'}`, c.device === 'maybe' ? '“검토 중”은 확정이 아닙니다. 제공 확정으로 적지 않고 비워 둡니다.' : '메모에 없는 조건은 짐작해서 채우지 않습니다.', ln),
        K.frame(z, t.qs.length ? `③ 빈칸이 질문 카드 ${t.qs.length}장으로 펼쳐졌어요` : '③ 물어볼 것이 없어요 — 질문 0개', t.qs.length ? `“${ASK[t.qs[t.qs.length - 1]]}” 담당자가 원문과 비교해 물을 내용을 고릅니다.` : '세 칸 모두 원문에 근거가 있습니다. 담당자가 비교만 하면 됩니다.', t.failed.length ? [] : [['conf', 'gate', '검토 전 발송 0건', 'wait']]),
      ];
    }
    if (key === 'approve') { const t = stat(s, c); return [K.frame(K.step(s, (n) => { n.decision = 'adopted'; K.log(n, '사람', `메모 원문과 추출값 ${t.filled.length}칸 비교 → 물을 내용 ${t.qs.length}개 채택`, '채택', 'M1'); }), `담당자가 질문 ${t.qs.length}개를 채택했어요`, '확인서와 질문 목록이 정해졌습니다. 이 체험에서 실제로 보낸 문의는 0건입니다.')]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decision = 'rejected'; K.log(n, '사람', '추출값이 원문과 다르다고 판단 → 반려', '반려', 'M1'); }), '반려 — 채택된 질문 0개', '원문 쪽지와 추출 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.decision = null; K.log(n, '프로그램', '원문과 다시 연결 → 검토 재요청(이전 채택 없음)', '대기', 'M1'); }), '다시 검토 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 메모 M1 다시 등록 → 기존 확인서에 묶음', '제외', 'M1'); }), '같은 메모가 또 들어왔어요', '확인서는 한 장, 질문 수도 그대로입니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPeople = true; n.decision = null; K.log(n, 'AI', '인원 표현 못 찾음 → 빈칸으로 남김', '제안', 'M1'); K.log(n, '프로그램', '인원 칸 값 없음 → 확인 질문 추가', '보류', 'M1'); }), '메모에 인원이 안 적혀 있어요', '보통 20명쯤이라고 짐작하지 않습니다. 인원 칸을 비우고 질문으로 남깁니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.peopleBy = true; n.decision = null; K.log(n, '사람', '담당자에게 확인한 인원 20명 입력', '보완', 'M1'); }), '확인한 인원을 사람이 넣었어요', '근거 칸에 “담당자 확인”이라고 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 장소 칸 추출이 실패합니다', '메모를 등록하면 장소 칸만 읽지 못합니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.placeFail = false; n.tries.place++; K.log(n, 'AI', '남겨 둔 원문 위치에서 장소만 다시 추출 → “2층 강당”', '제안', 'M1'); K.log(n, '프로그램', `장소 칸 기입 · 인원 칸은 그대로(추출 ${n.tries.people}번)`, '복구', 'M1'); }), '실패한 장소 칸만 다시 읽었어요', '이미 들어간 인원 칸은 다시 뽑지 않았습니다.', [['mk-place', 'v-place', '원문 → 칸', 'ai']])];
    return [];
  },
  facts(s, c) {
    const t = stat(s, c), p = phase(s);
    return { filled: s.stage >= 2 ? t.filled.length : 0, questions: s.stage >= 3 ? t.qs.length : 0, failed: s.started ? t.failed.length : 0, confirmed: s.stage >= 2 && t.X.device.v != null, memos: s.memos, adopted: p === 'adopted' ? 1 : 0, sent: 0,
      peopleTries: s.tries.people, placeTries: s.tries.place, phase: p, status: { ready: '-', prep: '정리 중', review: t.failed.length ? '재추출 대기' : '검토 대기', rejected: '반려', adopted: '채택됨' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '상담 메모가 등록되기 전입니다.';
    return `확인서 ${f.filled}칸 기입, 확인 질문 ${f.questions}개${f.failed ? `, 추출 실패 ${f.failed}칸` : ''}. ${f.status}. 실제 문의 발송 0건.`;
  },
  render(s, c) {
    const t = stat(s, c), X = t.X, p = phase(s), on = s.stage >= 2;
    const marks = s.stage >= 1 ? ITEMS.filter(([k]) => X[k].mk && !X[k].failed).map(([k]) => ({ text: X[k].mk, fid: 'mk-' + k, tone: X[k].v ? 'ai' : 'stop' })) : [];
    const memo = !s.started ? K.tray('상담 쪽지', '', { empty: '아직 메모 없음' }) : K.tray('상담 쪽지 — 원문', K.bubble({ fid: 'memo', who: 'staff', name: '상담 메모 M1', html: K.mark(memoOf(s, c), marks) }) + (s.dup ? K.note(`같은 메모 ${s.dup}번 더 등록 → 한 건으로 유지`) : ''), { count: 1, unit: '장' });
    const ai = !s.started ? '' : K.aiBox('필요한 항목 찾기', (s.stage === 1 ? `<div class="wk-tray-b row">${t.filled.filter((k) => X[k].by === 'AI').map((k) => K.tag({ fid: 'v-' + k, text: X[k].v, sub: LABEL[k] + ' 제안', tone: 'ai' })).join('')}</div>` : K.note(`제안 ${t.filled.filter((k) => X[k].by === 'AI').length}개를 확인서 칸으로 옮겼어요. 원문과 비교해 주세요.`, 'ai'))
      + (t.failed.length ? K.note(`장소 추출 실패 — ${X.place.src}를 남겨 둠`, 'bad') : '') + (c.device === 'maybe' ? K.note('“검토 중”은 확정이 아니라 값으로 제안하지 않음', 'stop') : ''));
    const conf = K.table({ cap: '강의 요구사항 확인서', id: 'conf', cols: ['확인 항목', '값', '근거'], rows: ITEMS.map(([k, name]) => { const x = X[k];
      if (!on) return { cells: [name, '-', K.h(K.chip('기입 전', 'dim'))] };
      return { fid: x.v != null ? 'v-' + k : s.stage === 2 && !x.failed ? 'q-' + k : undefined, tone: x.failed ? 'bad' : x.v == null ? 'stop' : '', cells: [name, x.failed ? '추출 실패' : x.v == null ? '비어 있음' : x.v, K.h(K.chip(x.by ? `${x.by} · ${x.src}` : x.src, x.failed ? 'bad' : x.v == null ? 'stop' : x.by === '사람' ? 'human' : 'ai'))] }; }) });
    const cards = K.tray('확인 질문 카드', s.stage >= 3 ? t.qs.map((k) => K.doc({ fid: 'q-' + k, title: LABEL[k] + ' 질문', tag: p === 'adopted' ? '채택' : '초안', tone: p === 'adopted' ? 'ok' : 'stop', small: true, lines: [['물을 내용', ASK[k]], ['이유', X[k].src]] })).join('') : '', { count: s.stage >= 3 ? t.qs.length : 0, unit: '개', empty: s.stage >= 3 ? '물어볼 것 없음' : '아직 없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? (t.failed.length ? 'off' : 'wait') : p === 'rejected' ? 'no' : p === 'adopted' ? 'ok' : 'off', label: p === 'review' ? (t.failed.length ? '실패한 칸을 다시 읽은 뒤 검토' : '메모 원문과 추출값을 비교하고 물을 내용 선택') : p === 'adopted' ? `질문 ${t.qs.length}개 채택 · 실제 문의 발송 0건` : p === 'rejected' ? '반려 — 채택된 질문 0개' : undefined });
    return K.cols(K.rowsOf(memo, ai), conf, K.rowsOf(cards, g, s.failNext ? K.note('시험 중: 장소 칸 추출 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '통화 메모를 처음부터 다시 읽기' }, { n: 3, what: '확인서 세 칸에 손으로 옮겨 적기' }, { n: 1, what: '빠진 조건을 떠올려 질문 쓰기' }], after: [{ n: 1, what: '원문과 추출값 비교' }, { n: 1, what: '담당자에게 물을 내용 선택' }], note: '교육용 가정: 표현 찾기는 AI가 제안하고 빈칸 표시는 프로그램이 합니다. 사람은 원문 비교와 질문 선택, 두 번만 합니다.' }; },
};
