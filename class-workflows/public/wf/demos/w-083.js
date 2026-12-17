// W-083 쇼츠 후보 구간 선정 — 60분 대본 → AI가 12:10 질문 + 12:50 시연 완료를 한 구간으로 제안 → 손잡이 12:10·12:50 · 길이 40초 → 편집 후보표 1건 · 실제 편집 0
// (가) 작업물과 통: 대본 문장 막대 l0~l4(전체 60분 시간선) · AI 묶음 막대 zone · 확대 시간선의 손잡이 h1·h2 · 미리보기 필름 film(확대 구역 → 편집 후보표) · 편집자 관문
// (나) 장면 ① 60분 막대에서 질문(12:10)·시연(12:50) 문장이 같은 구간(zone)으로 묶임 ② 확대 막대의 손잡이 h1·h2가 양 끝(11:40·13:20)에서 12:10·12:50으로 옮겨지고 길이 40초 켜짐
//      ③ 미리보기 필름(film)이 확대 구역에서 편집 후보표로 옮겨지고 시작·끝 시각이 표에 오름
// (다) 조건 target = 목표 길이(초) → 30초면 40초 후보가 10초 초과 · “편집 재검토”(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 후보 1 · 길이 40 · 초과 0 · 선정 1 · 실제 편집 0 / 중복 → 후보 1 / 누락 시연 완료 시각 빈칸 → 후보 0 · 보완 대기 / 반려 → 선정 0
//      실패 fail(12:30에서 분석 멈춤 — 원고에 없는 지점, 가상 값)·start → 후보 0 → retry 12:20부터 겹쳐 재분석 → 같은 구간 1번만(후보 1 · 겹친 반영 1) / 개별 예외 edge 12:05 필수 조건 → 맥락 누락 경고 1
import * as K from '../kit.js';

const Q = 730, D = 770, PRE = 725, STOPAT = 750, LEN = 3600;
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const LINES = [{ t: 180, txt: '오늘 순서를 볼게요' }, { t: Q, txt: '“표가 자꾸 깨져요” 질문', k: 'q' }, { t: D, txt: '시연 완료 “이제 안 깨지죠”', k: 'd' }, { t: 1800, txt: '두 번째 예제' }, { t: 2880, txt: '정리' }];
// 순수 계산(프로그램): 후보의 시작·끝으로 길이를 재고 목표와 비교한다. 끝이 비면 길이를 만들지 않는다.
function calc(s, c) {
  const end = s.noEnd ? null : D, len = end == null ? null : end - Q, over = len == null ? 0 : Math.max(0, len - c.target);
  return { end, len, over, ok: len != null && over === 0 };
}
const phase = (s, c) => !s.started ? 'ready' : s.stage < 3 ? 'prep' : s.cut ? 'stopped' : s.noEnd ? 'need' : s.rejected ? 'rejected' : s.selected ? 'done' : calc(s, c).over ? 'over' : 'review';
const STATUS = { ready: '-', prep: '분석 중', stopped: '분석 중단', need: '보완 대기', rejected: '선정 안 함', done: '편집 후보 선정', over: '편집 재검토', review: '편집자 시청 대기' };

export const def = {
  id: 'W-083',
  ask: '질문부터 시연까지 40초, 앞뒤를 잘라도 뜻이 통하는 구간일까요?',
  hint: '“강의 대본 넣기”를 누르면 60분 막대 위에 대본 문장이 놓입니다.',
  cond0: { target: 40 },
  conds: [{ key: 'target', type: 'range', label: '목표 길이', min: 20, max: 60, step: 10, unit: '초' }],
  metrics: [['candidates', '편집 후보', '건'], ['length', '후보 길이', '초'], ['over', '목표 초과', '초'], ['contextWarn', '맥락 주의', '건'], ['edits', '실제 편집', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '60분 강의 대본 넣기' },
    { key: 'approve', role: 'human', label: '앞뒤 맥락 시청하고 후보로 선정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '맥락이 안 맞아 선정 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '구간을 다시 잡아 검토 올리기' },
    { key: 'fill', role: 'fix', label: '시연 완료 시각 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '12:20부터 겹쳐 다시 분석' },
    { key: 'again', role: 'test', label: '같은 대본 다시 넣기' },
    { key: 'missing', role: 'test', label: '시연 완료 시각이 빈 대본으로 바꾸기' },
    { key: 'fail', role: 'test', label: '구간 분석이 12:30에서 멈추게 하기' },
    { key: 'edge', role: 'test', label: '12:05에 필수 조건이 있었다고 표시' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, cut: false, failNext: false, noEnd: false, ctx: false, selected: false, rejected: false, dup: 0, dupMerged: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review' || p === 'over', revise: p === 'rejected', fill: p === 'need', retry: p === 'stopped',
      again: s.started, missing: p === 'review' || p === 'over', fail: p === 'ready' && !s.failNext, edge: s.stage >= 3 && !s.cut && !s.ctx && !s.noEnd })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.cut = n.failNext; n.failNext = false; K.log(n, '프로그램', `60분 대본 입력 · 문장 ${LINES.length}개`, '접수');
        K.log(n, 'AI', n.cut ? `12:10 질문 시작 찾음 · ${mmss(STOPAT)}에서 분석 멈춤` : '12:10 질문과 12:50 시연 완료를 한 구간으로 제안', n.cut ? '중단' : '제안'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); K.log(n, '프로그램', n.cut ? `끝 시각 못 찾음 · 마지막 확인 ${mmss(STOPAT)}` : r.len == null ? '끝 시각 빈칸 → 길이 계산 안 함' : `시작 ${mmss(Q)} · 끝 ${mmss(D)} · 길이 ${r.len}초 (목표 ${c.target}초)`, n.cut || r.len == null ? '보류' : '계산'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', n.cut ? '완결 구간 없음 → 후보표 0건' : r.len == null ? '후보표 0건 · 보완 대기' : r.over ? `${r.over}초 초과 → 편집 재검토 표시` : '편집 후보표 1건 등록 · 실제 편집 0건', r.ok ? '대기' : '보류'); });
      const r = calc(z, c);
      return [
        K.frame(a, a.cut ? '① 질문 시작은 찾았지만 분석이 멈췄어요' : '① 질문과 시연 문장이 같은 구간으로 묶였어요', 'AI는 구간을 제안만 합니다. 원문 문장과 시각은 그대로 둡니다.', a.cut ? [] : [['l1', 'zone', '', 'ai'], ['l2', 'zone', '', 'ai']]),
        K.frame(b, b.cut ? `② 끝을 못 찾았어요 — 마지막 확인 ${mmss(STOPAT)}` : r.len == null ? '② 끝 시각이 비어 길이를 못 재요' : `② 손잡이가 12:10과 12:50에 닿고 길이 ${r.len}초`, b.cut ? '끝이 없는 구간은 후보로 올리지 않습니다.' : r.len == null ? '빈 끝을 짐작해 40초로 채우지 않습니다.' : r.over ? `목표 ${c.target}초보다 ${r.over}초 깁니다.` : `목표 ${c.target}초 안에 질문과 답이 끝납니다.`),
        K.frame(z, z.cut ? '③ 편집 후보표는 비어 있어요' : r.len == null ? '③ 후보표에 올리지 않고 보완 대기' : r.over ? `③ 후보표에 올렸지만 “편집 재검토”` : '③ 미리보기 필름이 편집 후보표로 옮겨졌어요', z.cut ? '분석을 이어 해야 구간이 완성됩니다.' : '실제 영상은 자르지 않습니다. 시작·끝·길이와 원문 연결만 표에 남깁니다.', z.cut || r.len == null ? [] : [['film', 'gate', '편집자 시청', 'wait']]),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.selected = true; K.log(n, '사람', `편집자가 ${mmss(Q)} 앞뒤 시청 → ${r.len}초 구간 선정`, '선정'); }), '편집자가 앞뒤를 보고 선정했어요', `편집 후보 1건. 실제 편집·게시는 0건입니다.${s.ctx ? ' 12:05 맥락 주의 표시는 남아 있습니다.' : ''}`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.selected = false; K.log(n, '사람', '맥락이 맞지 않아 선정 안 함', '반려'); }), '선정 안 함 — 후보표 기록은 남아요', '편집 0건. 다시 잡은 구간만 새로 검토합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '구간 다시 잡음 → 편집자 시청 재요청', '대기'); }), '다시 편집자 시청 대기', '앞선 결정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 대본 다시 입력 → 같은 구간이라 후보 그대로', '제외'); }), '같은 대본이 또 들어왔어요', '편집 후보는 1건 그대로입니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noEnd = true; n.selected = false; K.log(n, '프로그램', '시연 완료 시각 빈칸 → 길이 계산 안 함 · 보완 대기', '보류'); }), '시연 완료 시각이 비어 있어요', '끝이 없으면 길이도 없습니다. 후보표에서 내리고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noEnd = false; K.log(n, '사람', `시연 완료 ${mmss(D)} 확인해 입력`, '보완'); }), '끝 시각을 받아 다시 쟀어요', `길이 ${D - Q}초.`, [['film', 'gate', '', 'wait']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), `시험: 분석이 ${mmss(STOPAT)}에서 멈춥니다`, '대본을 넣으면 질문 시작까지만 분석됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.cut = false; n.dupMerged = 1; K.log(n, 'AI', `마지막 확인 ${mmss(STOPAT)} 앞 10초(12:20)부터 겹쳐 다시 분석 → 12:10~12:50 제안`, '제안'); K.log(n, '프로그램', '앞서 찾은 12:10 시작과 같은 구간 → 1건으로 합침', '복구'); }), '겹쳐 다시 분석했고, 같은 구간은 1번만', `후보 1건 · 길이 ${D - Q}초. 겹친 구간 때문에 2건이 되지 않습니다.`, [['film', 'gate', '', 'wait']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.ctx = true; K.log(n, '사람', '12:05에 “새 파일에서만 된다”는 필수 조건 표시', '표시'); K.log(n, '프로그램', '후보 시작 12:10보다 앞 → 맥락 누락 경고 1건', '주의'); }), '12:05의 조건이 빠졌어요 — 맥락 주의', '앞뒤 조건을 빼면 뜻이 달라질 수 있어 후보에 주의 표시를 붙입니다.', [['pre', 'film', '맥락 누락', 'stop']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3 && !s.cut && r.len != null;
    return { candidates: on ? 1 : 0, length: s.stage >= 2 && !s.cut && r.len != null ? r.len : '-', over: on ? r.over : 0, hold: s.stage >= 3 && s.noEnd ? 1 : 0, contextWarn: s.ctx ? 1 : 0, edits: 0,
      selected: s.selected ? 1 : 0, dupMerged: s.dupMerged, analyzedTo: s.started ? (s.cut ? mmss(STOPAT) : '60:00') : '-', phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '강의 대본을 넣기 전입니다.';
    return `편집 후보 ${f.candidates}건, 길이 ${f.length}초, 목표 초과 ${f.over}초, 맥락 주의 ${f.contextWarn}건. ${f.status}. 실제 편집 0건.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), hs = s.stage >= 2 && !s.cut && r.end != null;
    const full = K.timeline({ start: 0, end: LEN, tick: 900, fmt: mmss, cap: '60분 강의 전체', rows: [{ label: '대본', bars: s.started ? LINES.map((l, i) => ({ fid: 'l' + i, from: l.t, to: l.t + 120, text: l.k ? mmss(l.t) : '', tone: l.k ? 'ai' : '' })) : [] }]
      .concat(s.started && !s.cut ? [{ label: 'AI 묶음', bars: [{ fid: 'zone', from: Q - 60, to: D + 60, text: '질문+시연', tone: 'ai', dashed: true }] }] : []) });
    const zoomRows = [{ label: '문장', bars: (s.ctx ? [{ fid: 'pre', from: PRE, to: PRE + 4, text: '조건', tone: 'stop' }] : []).concat(s.started ? [{ fid: 'q', from: Q, to: Q + 14, text: '질문', tone: 'ai' }, ...(r.end != null && !s.cut ? [{ fid: 'd', from: D - 14, to: D, text: '시연', tone: 'ai' }] : [])] : []) }];
    if (s.started) zoomRows.push({ label: '손잡이', bars: [{ fid: 'h1', from: hs ? Q : 700, to: (hs ? Q : 700) + 2, text: '', tone: hs ? 'ok' : 'wait' }, { fid: 'h2', from: hs ? D - 2 : 798, to: hs ? D : 800, text: '', tone: hs ? (r.over ? 'stop' : 'ok') : 'wait' }].concat(hs ? [{ fid: 'sel', from: Q + 2, to: D - 2, text: `${r.len}초`, tone: r.over ? 'stop' : 'ok', dashed: true }] : []) });
    const zoom = K.timeline({ start: 700, end: 800, tick: 20, fmt: mmss, cap: '11:40~13:20 확대', rows: zoomRows });
    const film = K.file({ fid: 'film', name: '미리보기 S1', meta: `${mmss(Q)}~${mmss(D)} · ${r.len}초`, tag: s.ctx ? '맥락 주의' : r.over ? '재검토' : s.selected ? '선정' : '후보', tone: s.ctx || r.over ? 'stop' : s.selected ? 'ok' : 'ai' });
    const meter = hs ? K.meter({ label: '길이 / 목표', value: r.len, max: 60, unit: '초', mark: c.target, markText: `목표 ${c.target}초`, tone: r.over ? 'stop' : 'ok', text: `${r.len}초 / 목표 ${c.target}초` }) : '';
    const left = s.stage >= 1 ? K.aiBox('핵심 구간 제안', K.rowsOf(zoom, meter, s.stage === 2 && hs ? film : '')) : K.tray('강의 대본', '', { empty: '아직 입력 전' });
    const inTable = s.stage >= 3 && hs;
    const tbl = K.table({ cap: '편집 후보표', cols: ['시작', '끝', '판정'], empty: s.cut ? '분석 중단 — 후보 0' : s.noEnd && s.stage >= 3 ? '끝 시각 빈칸 — 보완 대기' : '아직 없음', rows: inTable ? [{ tone: r.over || s.ctx ? 'stop' : '', cells: [mmss(Q), mmss(D), K.h(K.chip(s.ctx ? '맥락 주의' : r.over ? `${r.over}초 초과` : '40초 안', s.ctx || r.over ? 'stop' : 'ok'))] }] : [] });
    const g = K.gate({ who: '편집자', state: { review: 'wait', over: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '원문 앞뒤 조건과 답변 맥락을 시청해 선정', over: '목표보다 길어 편집 재검토', done: '후보 선정 · 실제 편집 0건', rejected: '선정 안 함 · 편집 0건', need: '끝 시각을 채운 뒤 시청', stopped: '분석이 끝난 뒤 시청' }[p] });
    return K.rowsOf(full, K.cols(left, K.rowsOf(K.tray('편집 후보 구역', inTable ? film : '', { row: true, empty: '아직 없음' }), tbl, s.stage >= 3 ? g : '',
      s.dup ? K.note(`같은 대본 ${s.dup}번 더 입력 → 후보 1건 그대로`) : '', s.dupMerged ? K.note('12:20~12:30 겹쳐 분석 → 같은 구간 1건으로 합침', 'ok') : '', s.failNext ? K.note('시험 중: 12:30에서 분석 멈춤', 'stop') : '')));
  },
  manual() { return { before: [{ n: 1, what: '한 시간 강의를 처음부터 다시 보기' }, { n: 2, what: '쓸 만한 장면의 시작·끝 시각 적기' }, { n: 1, what: '길이를 손으로 재기' }, { n: 1, what: '편집 후보로 정하기' }], after: [{ n: 1, what: '후보 구간의 앞뒤를 시청하고 선정' }], note: '교육용 가정: 구간은 AI가 제안하고 시작·끝·길이 계산은 프로그램이 합니다. 편집자는 앞뒤 맥락만 보고 고릅니다. 실제 편집은 이 체험 밖입니다.' }; },
};
