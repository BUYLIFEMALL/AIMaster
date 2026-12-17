// W-060 해결 뒤 다시 발생한 문제 추적 — 기기 D1 멈춤 해결 기록 P1 → 7일 뒤 같은 증상 새 신고 P2 → 검토 기간 14일 안이라 AI가 재발 후보로 비교 → 담당자 확인 → 조사 카드 1장(P1 닫힌 채)
// 설계
// (가) 작업물: 해결 기록 p1(해결 기록함 → 비교대 → 해결 기록함, “해결 완료” 도장 유지) · 새 신고 p2(새 접수함 → 비교대 → 새 접수함, 덮어쓰지 않음) · 7일 시간선 · 조사 카드 inv(두 기록 번호 표찰 r-p1/r-p2)
// (나) ① 시간선에 P1(0일 해결)과 7일 뒤 P2 가 찍히고 p2 가 새 접수함에 펼쳐짐
//      ② p1·p2 가 비교대로 옮겨져 AI가 기기·증상 일치 칸을 잇고 이전 조치(필터 교체)를 나란히 띄움 → 재발 후보 1
//      ③ 담당자 판단 대기 → approve: 조사 카드 inv 에 두 기록이 연결되고 p1 은 닫힌 채 기록함으로, p2 는 새 접수로 그대로
// (다) conds: window(재발 검토 기간 일) — 5일이면 7일 > 5일이라 자동 제안 0 · dev(P2 기기 번호 D1/D2) — D2면 같은 증상이어도 연결 0
// (라) 기본 start→approve: 신고 2·조사 1·원인 없음 / 기간 5: 제안 0·신고 2 / 실패: 이력 조회 끊김 → P2 보존 → retry 비교만 1번
import * as K from '../kit.js';

const GAP = 7, P1 = { no: 'P1', dev: 'D1', sym: '멈춤', fix: '필터 교체', day: 0 };
const devOf = (s, c) => s.noDev ? null : c.dev;
const prop = (s, c) => s.compared && devOf(s, c) === P1.dev && GAP <= c.window;
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · none · linked · rejected · need · histfail

export const def = {
  id: 'W-060',
  ask: '일주일 전에 고친 고장이 또 들어오면, 새 문의일까요 재발일까요?',
  hint: '“새 신고 P2 받기”를 누르면 7일 전 해결 기록 P1 옆에 새 신고가 펼쳐집니다.',
  cond0: { window: 14, dev: 'D1' },
  conds: [
    { key: 'window', type: 'range', label: '재발 검토 기간', min: 3, max: 30, step: 1, unit: '일' },
    { key: 'dev', type: 'select', label: 'P2의 기기 번호', options: [['D1', 'D1 (P1과 같음)'], ['D2', 'D2 (다른 기기)']] },
  ],
  metrics: [['reports', '신고 이력', '건'], ['proposals', '재발 후보', '건'], ['investigations', '재발 조사', '건'], ['cause', '확정 원인', ''], ['p1', 'P1 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '새 신고 P2 받기' },
    { key: 'approve', role: 'human', label: '재발 가능성 보고 조사 카드 만들기', tone: 'ok' },
    { key: 'reject', role: 'human', label: '재발 아님 — 새 문의로 처리', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 비교해 판단 올리기' },
    { key: 'fill', role: 'fix', label: 'P2 기기 번호 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '이력 복구 뒤 P1과 비교만 다시' },
    { key: 'again', role: 'test', label: '같은 신고 P2 다시 받기' },
    { key: 'missing', role: 'test', label: 'P2 기기 번호 지우기' },
    { key: 'fail', role: 'test', label: '이력 조회 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', compared: false, noDev: false, failNext: false, compares: 0, inv: 0, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'histfail',
      again: s.started, missing: (p === 'review' || p === 'none') && !s.noDev, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const compare = (n) => { n.stage = 2; n.compares++; n.compared = true; const d = devOf(n, c);
      if (d == null) { n.st = 'need'; K.log(n, '프로그램', 'P2 기기 번호 빈칸 → 비교 불가 · 보완 대기', '보류', 'P2'); return; }
      K.log(n, 'AI', d !== P1.dev ? `P2 기기 ${d} ≠ P1 ${P1.dev} → 같은 증상이어도 연결 제안 0` : GAP > c.window ? `${GAP}일 > 검토 기간 ${c.window}일 → 자동 제안 0` : `기기 ${d}·증상 “${P1.sym}” 일치 · ${GAP}일 ≤ ${c.window}일 → 재발 후보 제안`, '제안', 'P2');
      n.st = prop(n, c) ? 'review' : 'none'; };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; K.log(n, '프로그램', `새 신고 P2 접수(기기 ${devOf(n, c) || '빈칸'} · 멈춤) — 새 번호로 보존`, '접수', 'P2'); });
      const b = K.step(a, (n) => { if (n.failNext) { n.failNext = false; n.stage = 2; n.st = 'histfail'; K.log(n, '프로그램', '이전 해결 이력 조회 끊김 → P2는 새 접수로 둠', '실패', 'P2'); } else compare(n); });
      const z = K.step(b, (n) => { n.stage = Math.max(n.stage, 3); K.log(n, '프로그램', n.st === 'review' ? '재발 후보 1건 · 담당자 판단 대기' : n.st === 'histfail' ? '비교 미룸 — 이력 복구 대기' : '자동 연결 0 · 두 신고 그대로', '대기', 'P2'); });
      return [
        K.frame(a, `① 해결 완료 도장이 찍힌 P1에서 ${GAP}일 뒤 P2가 새로 펼쳐져요`, 'P2는 새 번호로 따로 접수됩니다. P1을 고쳐 쓰지 않습니다.', [['p1', 'p2', `${GAP}일 뒤`, 'info']]),
        K.frame(b, b.st === 'histfail' ? '② 이전 이력을 불러오지 못했어요' : prop(b, c) ? '② AI가 기기와 증상이 맞는 칸을 잇고 이전 조치를 나란히 띄워요' : '② 비교해 보니 자동으로 이을 근거가 없어요', b.st === 'histfail' ? 'P2는 새 접수로 안전하게 남아 있습니다.' : prop(b, c) ? `이전 조치는 “${P1.fix}”였습니다. 재발인지는 아직 모릅니다.` : '기간 밖이거나 기기가 다르면 제안하지 않습니다.', prop(b, c) ? [['m-p1', 'm-p2', '기기·증상 일치', 'ai']] : []),
        K.frame(z, z.st === 'review' ? '재발 후보 1건 — 담당자 판단을 기다려요' : '두 신고는 각자 그대로예요', z.st === 'review' ? '확인하면 조사 카드에 두 기록을 잇습니다. 원인은 정하지 않습니다.' : '조사 카드는 만들지 않습니다.', z.st === 'review' ? [['bench', 'gate', '판단 대기', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.st = 'linked'; n.inv = 1; K.log(n, '사람', '재발 가능성 있음·추가 조사 필요 판단 → 조사 카드 I-1', '확인', 'I-1'); K.log(n, '프로그램', '조사 카드 I-1 에 P1·P2 연결 · P1 해결 상태 유지', '연결', 'I-1'); }),
      '③ 조사 카드 1장에 두 기록이 연결되고 P1은 닫힌 채 남아요', '확정된 원인은 아직 없습니다. 조사 목록에 오를 뿐입니다.', [['inv', 'p1', '참조만', 'ok']])];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '재발 아님 판단 → P2 새 문의로 처리', '반려', 'P2'); }), '재발이 아니라고 판단했어요', '조사 카드 0장. P1·P2 두 신고는 그대로 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { compare(n); K.log(n, '프로그램', '다시 비교해 판단 요청', '대기', 'P2'); }), '다시 비교해 판단을 기다려요', '이전 판단은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 신고 P2 재전달 → 같은 접수 번호라 새 신고 0', '제외', 'P2'); }), '같은 신고 P2가 또 들어왔어요', '신고 이력은 2건 그대로입니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDev = true; compare(n); }), 'P2의 기기 번호가 비어 있어요', '같은 기기라고 짐작하지 않습니다. 비교를 멈추고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noDev = false; K.log(n, '사람', `P2 기기 번호 ${c.dev} 확인해 입력`, '보완', 'P2'); compare(n); }), 'P2 기기 번호를 넣고 다시 비교했어요', '사람이 넣은 값이라는 기록이 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 이력 조회가 끊깁니다', '신고를 받으면 비교 단계에서 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '이력 조회 복구 — P2 접수는 다시 하지 않음', '복구', 'P2'); compare(n); }), '이력을 복구하고 P1과 비교만 다시 했어요', 'P2 접수 번호는 그대로입니다.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { reports: s.started ? 2 : 1, proposals: prop(s, c) && p !== 'need' ? 1 : 0, links: s.inv, investigations: s.inv, cause: s.started ? '없음' : '-', p1: '해결 완료', compares: s.compares, phase: p };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    return ({ ready: '해결 기록 P1만 있습니다.', prep: '새 신고를 접수하는 중입니다.', review: '재발 후보 1건이 담당자 판단을 기다립니다.', none: `자동 제안 0건. 신고 ${f.reports}건은 그대로입니다.`, linked: `신고 ${f.reports}건, 재발 조사 1건, 확정 원인 없음.`,
      rejected: '재발 아님. 조사 0건, 신고 2건 유지.', need: 'P2 기기 번호 빈칸 — 보완 대기.', histfail: '이력 조회 실패. P2는 새 접수로 보존.' })[f.phase];
  },
  render(s, c) {
    const p = phase(s), bench = s.stage >= 2 && s.compared && p !== 'linked' && p !== 'rejected', d = devOf(s, c), hit = prop(s, c);
    const p1 = K.doc({ fid: 'p1', title: '해결 기록 P1', tag: '해결 완료', tone: 'ok', lines: [['기기', P1.dev, hit ? 'hit' : ''], ['증상', P1.sym, hit ? 'hit' : ''], ['조치', P1.fix], ['상태', '닫힘 유지']], ln: hit && bench ? 'm-p1' : 'p1' });
    const p2 = s.started ? K.doc({ fid: 'p2', title: '새 신고 P2', tag: p === 'linked' ? '조사 연결' : '새 접수', tone: p === 'need' ? 'stop' : 'wait', lines: [['기기', d || '', d == null ? 'miss' : hit ? 'hit' : ''], ['증상', '멈춤', hit ? 'hit' : ''], ['접수', `${GAP}일 뒤`]], ln: hit && bench ? 'm-p2' : 'p2' }) : '';
    const tl = K.timeline({ cap: '해결과 재신고', start: 0, end: Math.max(c.window, GAP) + 2, tick: 7, fmt: (m) => `${m}일`, rows: [
      { label: '기간', bars: [{ from: 0, to: c.window, text: `검토 ${c.window}일`, tone: GAP <= c.window ? 'info' : 'dim', dashed: true }] },
      { label: '신고', bars: [{ from: 0, to: 1, text: 'P1', tone: 'ok' }].concat(s.started ? [{ from: GAP, to: GAP + 1, text: 'P2', tone: 'wait' }] : []) }] });
    const left = K.rowsOf(tl, K.tray('해결 기록함', bench ? '' : p1, { empty: '비교대로 옮김' }), K.tray('새 접수함', bench ? '' : p2, { empty: s.started ? '비교대로 옮김' : '새 신고 없음' }), s.dup ? K.note(`같은 신고 ${s.dup}번 더 → 신고 2건 유지`) : '');
    const mid = s.stage >= 2 && p !== 'histfail' ? K.aiBox('재발 후보 비교', K.tray('비교대', bench ? p1 + p2 : '', { id: 'bench', empty: '비교 끝 — 각자 자리로' }) + (bench ? K.note(hit ? `기기·증상 일치 · 이전 조치 “${P1.fix}” · ${GAP}일 ≤ ${c.window}일` : d == null ? '기기 번호 빈칸 — 비교 불가' : d !== P1.dev ? `기기 ${d} ≠ ${P1.dev} — 연결 0` : `${GAP}일 > ${c.window}일 — 제안 0`, hit ? 'ai' : 'stop') : '')) : K.tray('비교대', '', { id: 'bench', tone: p === 'histfail' ? 'bad' : '', empty: p === 'histfail' ? '이력 조회 끊김 — 비교 미룸' : '비교 전' });
    const inv = K.tray('원인 조사 목록', s.inv ? K.sheet({ fid: 'inv', title: '조사 카드 I-1', tag: '조사 중', rows: [['연결 기록', 'P1 · P2'], ['이전 조치', P1.fix], ['확정 원인', '없음 — 조사 필요']] }) : '', { empty: '조사 카드 없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : p === 'linked' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '재발 가능성과 추가 조사 필요성 판단' : p === 'linked' ? '조사 카드 1장 · 원인 확정 0' : undefined });
    return K.cols(left, mid, K.rowsOf(g, inv, s.failNext ? K.note('시험 중: 이력 조회 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '예전 처리 기록을 기억에 의존해 찾기' }, { n: 1, what: '기기·증상 하나씩 대조' }, { n: 1, what: '이전 조치 따로 찾아 붙이기' }], after: [{ n: 1, what: '재발 가능성 보고 조사 여부 판단' }], note: '교육용 가정: 식별자 연결과 기간 계산은 프로그램, 비교 제안은 AI가 합니다. 사람은 재발인지 한 번 판단합니다.' }; },
};
