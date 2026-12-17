// W-082 강의 녹화본의 챕터 구성 — 45분 대본 → AI가 ‘지금부터 따라 해 볼게요’(18:20)에 실습 표식 → 챕터 3개 · 재생 바늘 18:20 · 마지막 시작점 45분 이내
// (가) 작업물과 통: 대본 문장 막대 l0~l4(시간선 ‘대본 문장’ 줄) · 전환 표식 m-c1~m-c3(‘전환 표식’ 줄) · 재생 바늘 head(‘재생 바늘’ 줄) · 챕터 표 행 ch-c1~ch-c3 · 편집자 관문
// (나) 장면 ① 45:00 재생 막대 위에 시각별 대본 문장 5개가 놓이고 바늘은 00:00 ② AI가 18:20 문장에 실습 표식(m-c3)을 꽂고 원문 강조(mk) → 표식 연결
//      ③ 프로그램이 순서·재생 범위를 검사해 챕터 표 3줄을 만들고, ‘실습’ 행을 누른 것처럼 바늘(head)이 00:00 → 18:20으로 이동
// (다) 조건 prac = 편집자가 확인한 실습 시작(18:20 / 19:00) → 19:00이면 표식·챕터 표·바늘이 함께 19:00으로(원고 직접 바꿔 보기)
// (라) 기본 start·approve → 챕터 3 · 실습 18:20 · 바늘 18:20 · 유효 3 · 오류 0 · 확정 3 / 중복 → 3 그대로 / 누락 실습 시각 빈칸 → 유효 2 · 확인 필요 1 · 보완 대기
//      반려 → 확정 0 / 실패 fail(15:00 이후 추출 끊김 — 원고에 없는 지점, 가상 값)·start·approve → 챕터 2 · 확정 2 → retry 15:00~45:00만 → 챕터 3 · 확정 2 보존 / 개별 예외 edge 46:00 → 유효 2 · 오류 1
import * as K from '../kit.js';

const LEN = 2700, CUT = 900;
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const LINES = [{ t: 0, txt: '오늘 배울 내용을 소개할게요' }, { t: 480, txt: '먼저 개념부터 볼게요' }, { t: 760, txt: '이 화면을 기억해 두세요' }, { t: 1100, txt: '지금부터 따라 해 볼게요', prac: true }, { t: 1980, txt: '한 번 더 해 볼까요' }];
const pracAt = (s, c) => s.noPrac ? null : s.edge ? 2760 : c.prac;
// 순수 계산(프로그램): 후보 시각을 순서대로 보고 재생 시간 안인지, 앞 챕터보다 뒤인지 검사한다. 빈 시각은 ‘확인 필요’로 남긴다.
function calc(s, c) {
  const list = [{ id: 'c1', t: 0, title: '도입' }, { id: 'c2', t: 480, title: '개념' }].concat(s.cut ? [] : [{ id: 'c3', t: pracAt(s, c), title: '실습' }]);
  let prev = -1;
  for (const ch of list) { ch.st = ch.t == null ? 'hold' : ch.t >= LEN ? 'over' : ch.t <= prev ? 'order' : 'ok'; if (ch.st === 'ok') prev = ch.t; }
  const ok = list.filter((x) => x.st === 'ok'), p3 = list.find((x) => x.id === 'c3');
  return { list, ok, errors: list.filter((x) => x.st === 'over' || x.st === 'order').length, hold: list.filter((x) => x.st === 'hold').length, head: p3 && p3.st === 'ok' ? p3.t : null };
}
const phase = (s, c) => { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; const r = calc(s, c); return s.cut ? 'partial' : r.hold ? 'need' : r.errors ? 'error' : s.rejected ? 'rejected' : s.confirmed >= r.ok.length ? 'done' : 'review'; };
const STATUS = { ready: '-', prep: '분석 중', partial: '일부 구간 재분석 필요', need: '보완 대기', error: '시각 오류', rejected: '채택 취소', done: '챕터 확정', review: '편집자 확인 대기' };

export const def = {
  id: 'W-082',
  ask: '45분 강의에서 실습이 몇 분 몇 초에 시작하는지, 영상을 다시 안 보고 찾을 수 있을까요?',
  hint: '“대본 등록하기”를 누르면 45분 재생 막대 위에 대본 문장이 놓입니다.',
  cond0: { prac: 1100 },
  conds: [{ key: 'prac', type: 'select', label: '편집자가 확인한 실습 시작', options: [[1100, '18:20 (대본 그대로)'], [1140, '19:00 (장면 보고 고침)']] }],
  metrics: [['chapters', '챕터', '개'], ['valid', '유효', '개'], ['errors', '오류', '개'], ['practice', '실습 시작', ''], ['playhead', '재생 바늘', ''], ['confirmed', '편집자 확정', '개']],
  actions: [
    { key: 'start', role: 'event', label: '45분 대본 등록하기' },
    { key: 'approve', role: 'human', label: (s, c) => `장면 보고 챕터 ${calc(s, c).ok.length - s.confirmed}개 제목·시각 확정`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '전환 장면이 아니라고 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '시각을 다시 맞춰 검토 올리기' },
    { key: 'fill', role: 'fix', label: '실습 문장 시각 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '끊긴 15:00~45:00 구간만 다시 분석' },
    { key: 'again', role: 'test', label: '같은 대본 다시 등록하기' },
    { key: 'missing', role: 'test', label: '실습 문장 시각이 빈 대본으로 바꾸기' },
    { key: 'fail', role: 'test', label: '15:00 이후 추출이 끊기게 하기' },
    { key: 'edge', role: 'test', label: '실습 시각을 46:00으로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, cut: false, failNext: false, noPrac: false, edge: false, confirmed: 0, rejected: false, dup: 0, segRetried: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c), r = calc(s, c);
    return ({ start: p === 'ready', approve: (p === 'review' || p === 'partial') && s.confirmed < r.ok.length, reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'partial',
      again: s.started, missing: p === 'review' || p === 'done', fail: p === 'ready' && !s.failNext, edge: s.stage >= 3 && !s.cut && !s.edge && !s.noPrac })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.cut = n.failNext; n.failNext = false; K.log(n, '프로그램', `45:00 대본 등록 · 시각 붙은 문장 ${LINES.length}개`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, 'AI', n.cut ? '00:00~15:00 전환점 2곳 제안 · 15:00 이후 추출 끊김' : `“지금부터 따라 해 볼게요”(${mmss(pracAt(n, c) ?? 0)})에 실습 전환 제안`, n.cut ? '중단' : '제안'); });
      const z = K.step(b, (n) => { n.stage = 3; const r = calc(n, c); K.log(n, '프로그램', `순서·재생 범위 검사 → 챕터 ${r.list.length}줄 · 유효 ${r.ok.length} · 오류 ${r.errors}${r.head != null ? ` · 바늘 ${mmss(r.head)}` : ''}`, '대기'); });
      const r = calc(z, c);
      return [
        K.frame(a, '① 45분 재생 막대 위에 대본 문장이 펼쳐졌어요', '문장마다 원래 시각이 붙어 있습니다. 바늘은 아직 00:00.'),
        K.frame(b, b.cut ? '② 15:00에서 추출이 끊겼어요' : '② AI가 “지금부터 따라 해 볼게요”에 실습 표식을 꽂았어요', b.cut ? '앞 구간의 표식 2개는 남기고, 끊긴 뒤쪽은 비워 둡니다.' : 'AI는 전환점을 제안만 합니다. 실제 장면인지는 편집자가 봅니다.', b.cut ? [] : [['mk', 'm-c3', '실습 표식', 'ai']]),
        K.frame(z, r.head != null ? `③ 실습 제목을 누르면 바늘이 ${mmss(r.head)}로` : `③ 챕터 표 ${r.list.length}줄 — 실습 시작은 아직 없음`, r.head != null ? `챕터 ${r.list.length}개, 앞뒤 순서와 45:00 안쪽을 검사했습니다.` : '빈 구간을 짐작해 채우지 않습니다.', r.head != null ? [['ch-c3', 'head', '이 시각으로', 'ok']] : []),
      ];
    }
    const r = calc(s, c);
    if (key === 'approve') return [K.frame(K.step(s, (n) => { const k = r.ok.length - n.confirmed; n.confirmed = r.ok.length; K.log(n, '사람', `편집자가 장면 확인 → 챕터 ${k}개 확정 (${r.ok.map((x) => mmss(x.t)).join('·')})`, '확정'); }), `편집자가 챕터 ${r.ok.length}개를 확정했어요`, s.cut ? '끊긴 구간이 남아 있지만, 확인한 시각은 따로 지킵니다.' : '실제 영상 파일은 바꾸지 않았습니다. 챕터 목록만 확정했습니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; n.confirmed = 0; K.log(n, '사람', '전환 장면이 아니라고 판단 → 채택 취소', '반려'); }), '채택 취소 — 확정 0개', '표식과 대본은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '시각 다시 맞춤 → 편집자 확인 재요청', '대기'); }), '다시 편집자 확인 대기', '취소 전 확정은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 대본 다시 등록 → 같은 시각이라 새 챕터 0개', '제외'); }), '같은 대본이 또 들어왔어요', `챕터 ${r.list.length}개 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noPrac = true; n.confirmed = Math.min(n.confirmed, 2); K.log(n, '프로그램', '실습 문장 시각 빈칸 → 실습 챕터 “확인 필요”', '보류', 'c3'); }), '실습 문장 시각이 비어 있어요', '00:00으로 넘기지 않습니다. 바늘도 옮기지 않고 보완을 기다립니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noPrac = false; K.log(n, '사람', `실습 시작 ${mmss(c.prac)} 확인해 입력`, '보완', 'c3'); }), '실습 시각을 받아 다시 검사했어요', '바늘이 실습 시작으로 옮겨집니다.', [['ch-c3', 'head', '', 'ok']])];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 15:00 이후 추출이 끊깁니다', '대본을 등록하면 앞 구간만 분석됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.cut = false; n.segRetried++; K.log(n, 'AI', `15:00~45:00 구간만 다시 분석 → ${mmss(pracAt(n, c) ?? 0)} 실습 전환 제안`, '제안'); K.log(n, '프로그램', `편집자가 확정한 ${n.confirmed}개 시각은 그대로 보존`, '복구'); }), '끊긴 구간만 다시 분석했어요', `확정해 둔 ${s.confirmed}개는 다시 묻지 않고, 새로 찾은 실습만 확인을 기다립니다.`, [['mk', 'm-c3', '다시 찾음', 'ai']])];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.edge = true; n.confirmed = Math.min(n.confirmed, 2); K.log(n, '프로그램', '실습 46:00 → 재생 시간 45:00을 넘음 · 오류 1줄', '오류', 'c3'); }), '46:00은 영상 밖이에요 — 오류 1줄', '재생 시간을 넘는 챕터는 목록에 확정으로 넣지 않습니다. 유효 2개, 오류 1개.')];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3, p3 = r.list.find((x) => x.id === 'c3');
    return { chapters: on ? r.list.length : 0, valid: on ? r.ok.length : 0, errors: on ? r.errors : 0, hold: on ? r.hold : 0, practice: !on ? '-' : !p3 || p3.t == null ? '확인 필요' : mmss(p3.t),
      playhead: on && r.head != null ? mmss(r.head) : '-', lastOk: on ? r.ok.every((x) => x.t < LEN) && r.errors === 0 : false, confirmed: s.confirmed, pendingSeg: on && s.cut ? 1 : 0, segRetried: s.segRetried, phase: p, status: STATUS[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '대본을 등록하기 전입니다.';
    return `챕터 ${f.chapters}개 중 유효 ${f.valid}, 오류 ${f.errors}. 실습 시작 ${f.practice}, 바늘 ${f.playhead}. 확정 ${f.confirmed}개. ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), on = s.stage >= 3, prT = pracAt(s, c);
    const rows = [{ label: '대본 문장', bars: s.started ? LINES.map((l, i) => ({ fid: 'l' + i, from: l.t, to: l.t + 100, text: mmss(l.t), tone: s.stage >= 2 && l.prac && !s.cut ? 'ai' : '' })) : [] }];
    if (s.stage >= 2) rows.push({ label: '전환 표식', bars: r.list.filter((x) => x.t != null && x.t < LEN).map((x) => ({ fid: 'm-' + x.id, from: x.t, to: x.t + 160, text: x.title, tone: x.st === 'ok' ? (s.confirmed && r.ok.indexOf(x) < s.confirmed ? 'ok' : 'ai') : 'bad' })).concat(s.cut ? [{ fid: 'gap', from: CUT, to: LEN, text: '15:00~ 분석 끊김', tone: 'bad', dashed: true }] : []) });
    if (s.started) rows.push({ label: '재생 바늘', bars: [{ fid: 'head', from: on && r.head != null ? r.head : 0, to: (on && r.head != null ? r.head : 0) + 60, text: `▶ ${mmss(on && r.head != null ? r.head : 0)}`, tone: on && r.head != null ? 'ok' : 'wait' }] });
    const tl = K.timeline({ start: 0, end: LEN, tick: 900, fmt: mmss, cap: '45분 강의 재생 막대', rows });
    const src = s.stage >= 2 ? K.aiBox('주제 전환점 제안', K.bubble({ who: 'staff', name: `대본 원문 · ${s.noPrac ? '시각 빈칸' : mmss(prT ?? 0)}`, html: K.mark('지금부터 따라 해 볼게요', s.cut ? [] : [{ text: '따라 해 볼게요', fid: 'mk', tone: 'ai' }]) }) + K.note(s.cut ? '15:00 이후는 아직 제안 없음' : '제안: 여기서 실습이 시작됩니다', 'ai')) : K.tray('대본', s.started ? K.note(`문장 ${LINES.length}개 · 길이 45:00`) : '', { empty: '아직 등록 전' });
    const chip = (x) => K.h(K.chip({ ok: '유효', hold: '확인 필요', over: '45:00 넘음', order: '순서 뒤바뀜' }[x.st], { ok: 'ok', hold: 'stop', over: 'bad', order: 'bad' }[x.st]));
    const tbl = K.table({ cap: '챕터 표', cols: ['시작', '제목', '검사'], empty: on ? '' : '검사 전', rows: on ? r.list.map((x) => ({ fid: 'ch-' + x.id, tone: x.st === 'ok' ? '' : x.st === 'hold' ? 'stop' : 'bad', cells: [x.t == null ? '' : mmss(x.t), x.title, chip(x)] })) : [] });
    const g = K.gate({ who: '편집자', state: { review: 'wait', partial: 'wait', done: 'ok', rejected: 'no' }[p] || 'off', label: { review: '실제 전환 장면과 제목을 보고 확정', partial: '찾은 구간만 먼저 확정할 수 있음', done: `챕터 ${s.confirmed}개 확정 · 영상 파일 변경 0`, rejected: '채택 취소 — 확정 0개', need: '빈 시각을 채운 뒤 확인', error: '45:00을 넘는 시각은 확정 불가' }[p] });
    return K.rowsOf(tl, K.cols(src, K.rowsOf(tbl, on ? g : '', s.dup ? K.note(`같은 대본 ${s.dup}번 더 등록 → 챕터 수 그대로`) : '', s.failNext ? K.note('시험 중: 15:00 이후 추출 끊김', 'stop') : '')));
  },
  manual() { return { before: [{ n: 1, what: '45분 영상을 처음부터 다시 보기' }, { n: 3, what: '주제가 바뀌는 곳마다 멈추고 시각 적기' }, { n: 3, what: '챕터 제목 쓰고 순서 맞추기' }], after: [{ n: 1, what: '실습 장면을 열어 보고 챕터 확정' }], note: '교육용 가정: 전환점은 AI가 제안하고 순서·재생 범위 검사는 프로그램이 합니다. 편집자는 장면을 보고 한 번 확정합니다.' }; },
};
