// W-042 상담 문의 담당자 연결 — 서울 교육 문의 Q1 → AI 분류(서울·교육) → 주담당 A 휴가 → 대체 B 후보 → 확인 뒤 배정 1건
// 설계
// (가) 작업물: 문의 쪽지 Q1·Q2(fid q-Q1, 문의함) · 담당 구역표(서울·교육 → A, 대체 B) · 근무표 행 A·B(휴가/근무/부재 칩)
//      · 후보 표찰 c-Q1(후보칸 → 배정표 행으로 이동) · 미배정 목록 표찰(사유 칩) · 담당자 관문
// (나) 장면 ① 쪽지의 “서울”“교육”이 AI 분류 칸을 거쳐 구역표 서울 행에 꽂힘(mk-r → z-seoul 선)
//      장면 ② 근무표 A 행이 “휴가” 칩으로 멈추고 선이 B “근무” 행으로 꺾임(d-A → d-B)
//      장면 ③ 후보 표찰 B가 후보칸에 “확인 대기”로 뜸 → 승인하면 같은 표찰 c-Q1 이 배정표 행으로 옮겨 B만 남음
// (다) conds.aLeave(A 휴가) 끄기 → 근무표 A “근무” → 후보 A, 배정도 A
// (라) 기본 start·approve → 후보 B, 배정 1, 미배정 0 · 조건 A 근무 → 배정 A · 중복 again → 문의 1, 배정 1
//      누락 missing(지역 빈칸 Q2) → 미배정 1 · 반려 → 배정 0 · 실패 fail→start → 분류 1, 후보 0, 미배정 1 → retry → 후보 1
//      예외 edge(B도 부재) → 후보 0, 배정 0, 미배정 1
import * as K from '../kit.js';

const TXT = { Q1: '서울 지역 직원 교육 상담을 받고 싶습니다. 담당자 연락 부탁드립니다.', Q2: '직원 교육 상담 부탁드립니다. 연락 주세요.' };
const inq = (id, region) => ({ id, region, field: '교육', cls: false, st: 'new', cand: '', who: '', reason: '' });
const duty = (s, c) => ({ A: c.aLeave ? '휴가' : '근무', B: s.bAbsent ? '부재' : '근무' });
const cnt = (s, st) => s.inq.filter((q) => q.st === st).length;
const phase = (s) => !s.started ? 'ready' : cnt(s, 'rej') ? 'rejected' : cnt(s, 'failed') ? 'failed' : cnt(s, 'review') ? 'review' : cnt(s, 'new') ? 'sorting' : 'done';
function lookup(n, q, c) {             // 확인된 분야·지역·근무표로 후보 조회(프로그램)
  if (!q.region) { q.st = 'hold'; q.reason = '지역 빈칸'; K.log(n, '프로그램', `${q.id} 지역 빈칸 → 미배정 목록(보완 대기)`, '보류', q.id); return; }
  if (n.dutyFail) { q.st = 'failed'; q.reason = '근무표 못 읽음'; K.log(n, '프로그램', `근무표 읽기 실패 → ${q.id} 분류 결과만 보관`, '실패', q.id); return; }
  const d = duty(n, c), who = d.A === '근무' ? 'A' : d.B === '근무' ? 'B' : '';
  if (!who) { q.st = 'unassigned'; q.cand = ''; q.reason = '주·대체 모두 부재'; K.log(n, '프로그램', `${q.id} 주담당 A·대체 B 모두 부재 → 미배정`, '보류', q.id); return; }
  q.st = 'review'; q.cand = who; q.reason = ''; K.log(n, '프로그램', `${q.id} 후보 ${who}${who === 'B' ? '(A 휴가 → 대체)' : '(주담당)'} · 확인 대기`, '대기', q.id);
}

export const def = {
  id: 'W-042',
  ask: '담당자가 휴가 중일 때 들어온 문의는 누구에게 가야 할까요?',
  hint: '“서울 교육 문의 받기”를 누르면 문의 쪽지가 들어옵니다.',
  cond0: { aLeave: true },
  conds: [{ key: 'aLeave', type: 'toggle', label: '주담당 A 휴가 중' }],
  metrics: [['inquiries', '문의', '건'], ['cand', '후보', ''], ['cands', '확인 대기', '건'], ['assigned', '배정', '건'], ['unassigned', '미배정', '건']],
  actions: [
    { key: 'start', role: 'event', label: '서울 교육 문의 받기' },
    { key: 'approve', role: 'human', label: '지역·업무 범위·대체 가능 확인하고 배정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '반려 — 배정하지 않음', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '범위를 다시 보고 후보 다시 올리기' },
    { key: 'fill', role: 'fix', label: '고객에게 확인한 지역(서울) 넣기' },
    { key: 'retry', role: 'fix', label: '근무표 갱신 뒤 미배정 건만 다시 조회' },
    { key: 'again', role: 'test', label: '같은 문의 Q1 다시 받기' },
    { key: 'missing', role: 'test', label: '지역이 안 적힌 문의 Q2 넣기' },
    { key: 'fail', role: 'test', label: '다음 조회에서 근무표 못 읽게 하기' },
    { key: 'edge', role: 'test', label: '대체 담당 B도 부재로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, checked: false, inq: [], bAbsent: false, failNext: false, dutyFail: false, dup: 0, log: [], clock: 570 }; },
  can(s, key, c) {
    const p = phase(s), q1 = s.inq[0];
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.inq.some((q) => q.st === 'hold'), retry: p === 'failed',
      again: s.started, missing: s.started && s.inq.length < 2, fail: p === 'ready' && !s.failNext, edge: p === 'review' && c.aLeave && !s.bAbsent && q1.st === 'review' })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.inq = [inq('Q1', '서울')]; n.inq[0].cls = true; if (n.failNext) { n.dutyFail = true; n.failNext = false; }
        K.log(n, '프로그램', '문의 Q1 접수', '접수', 'Q1'); K.log(n, 'AI', '원문에서 “서울”“교육” 찾음 → 지역 서울 · 분야 교육 제안', '제안', 'Q1'); });
      const b = K.step(a, (n) => { n.checked = true; const d = duty(n, c); K.log(n, '프로그램', n.dutyFail ? '근무표 열기 실패' : `근무표 대조: A ${d.A} · B ${d.B}`, n.dutyFail ? '실패' : '대조', 'Q1'); });
      const z = K.step(b, (n) => lookup(n, n.inq[0], c));
      const q = z.inq[0];
      return [
        K.frame(a, '① AI가 “서울”과 “교육”을 찾아 구역표에 꽂았어요', '분류는 AI가 제안만 합니다. 원문 낱말이 옆에 남아 사람이 비교할 수 있습니다.', [['mk-r', 'z-seoul', '서울 · 교육', 'ai']]),
        K.frame(b, b.dutyFail ? '② 근무표를 읽지 못했어요' : c.aLeave ? '② 주담당 A가 휴가라 B의 근무 칸으로 꺾여요' : '② 주담당 A가 근무 중이에요', b.dutyFail ? '분류 결과는 지우지 않고 그대로 둡니다.' : '근무표에서 담당자 부재 여부를 대조합니다.', b.dutyFail ? [] : c.aLeave ? [['d-A', 'd-B', '휴가 → 대체', 'stop']] : [['z-seoul', 'd-A', '주담당', 'ok']]),
        K.frame(z, q.st === 'review' ? `③ 후보 ${q.cand}가 확인을 기다려요` : `③ 후보 없음 — 미배정 목록으로`, q.st === 'review' ? '담당자가 지역·범위·대체 가능 여부를 확인해야 배정표에 올라갑니다.' : '배정 기준에 맞는 사람이 없으면 미배정으로 남깁니다.', q.st === 'review' ? [['c-Q1', 'gate', '확인 전 배정 0건', 'wait']] : []),
      ];
    }
    if (key === 'approve') {
      const a = K.step(s, (n) => n.inq.forEach((q) => { if (q.st === 'review') { q.st = 'assigned'; q.who = q.cand; K.log(n, '사람', `${q.id} 범위·대체 가능 확인 → ${q.cand} 배정`, '승인', q.id); } }));
      return [K.frame(a, `배정표에 ${a.inq[0].who || '후보'}만 남았어요`, '확인한 후보만 배정표에 한 줄로 올라갑니다. 다른 사람에게 다시 넘기지 않습니다.')];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => n.inq.forEach((q) => { if (q.st === 'review') { q.st = 'rej'; K.log(n, '사람', `${q.id} 후보 반려 — 배정하지 않음`, '반려', q.id); } })), '반려 — 배정은 0건', '분류 결과와 문의 원문은 남아 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => n.inq.forEach((q) => { if (q.st === 'rej') lookup(n, q, c); })), '후보를 다시 조회해 올렸어요', '이전 확인은 쓰지 않고 새로 확인받습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 문의 Q1 재전달 → 기존 건에 묶음', '제외', 'Q1'); }), '같은 문의가 또 왔어요', `문의는 ${s.inq.length}건 그대로, 배정도 ${cnt(s, 'assigned')}건 그대로입니다.`)];
    if (key === 'missing') {
      const a = K.step(s, (n) => { const q = inq('Q2', ''); q.cls = true; n.inq.push(q); K.log(n, 'AI', 'Q2 분야 교육 제안 · 지역 못 찾음 → 빈칸', '제안', 'Q2'); lookup(n, q, c); });
      return [K.frame(a, '지역이 없는 문의 Q2는 미배정 목록으로', 'AI가 지역을 짐작해 넣지 않습니다. 빈칸 이름을 적어 두고 기다립니다.')];
    }
    if (key === 'fill') return [K.frame(K.step(s, (n) => n.inq.forEach((q) => { if (q.st === 'hold') { q.region = '서울'; K.log(n, '사람', `${q.id} 고객 확인 → 지역 서울`, '보완', q.id); lookup(n, q, c); } })), '지역을 채워 다시 조회했어요', '사람이 넣은 값이라는 표시가 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 조회에서 근무표를 못 읽어요', '문의가 오면 분류까지만 되고 멈춥니다.')];
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.dutyFail = false; K.log(n, '프로그램', '근무표 갱신 확인', '복구'); n.inq.forEach((q) => { if (q.st === 'failed') lookup(n, q, c); }); });
      return [K.frame(a, '미배정 건만 다시 조회했어요', '분류는 다시 하지 않고, 근무표 대조부터 이어 합니다.')];
    }
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.bAbsent = true; K.log(n, '프로그램', '근무표 변경: B 부재', '대조'); n.inq.forEach((q) => { if (q.st === 'review') lookup(n, q, c); }); }), 'B도 부재 — 배정 0건, 미배정 1건', '대신할 사람이 없으면 아무에게나 넘기지 않고 미배정으로 남깁니다.')];
    return [];
  },
  facts(s) {
    const q1 = s.inq[0];
    return { inquiries: s.inq.length, classified: s.inq.filter((q) => q.cls).length, cand: q1 && q1.cand ? q1.cand : '-', cands: cnt(s, 'review'), assigned: cnt(s, 'assigned'),
      unassigned: cnt(s, 'hold') + cnt(s, 'unassigned') + cnt(s, 'failed'), assignee: q1 && q1.who ? q1.who : '-', dup: s.dup, phase: phase(s) };
  },
  observe(s) {
    const p = phase(s), f = def.facts(s);
    if (p === 'ready') return '문의가 오기 전입니다.';
    if (p === 'sorting') return `문의 ${f.inquiries}건 분류 · 근무표 대조 중입니다. 아직 배정 0건.`;
    if (p === 'failed') return `근무표를 읽지 못해 분류 ${f.classified}건만 보관했습니다. 미배정 ${f.unassigned}건.`;
    if (p === 'rejected') return '반려됨. 배정 0건, 문의와 분류는 남아 있습니다.';
    if (p === 'review') return `후보 ${f.cand} 확인 대기. 배정 ${f.assigned}건, 미배정 ${f.unassigned}건.`;
    return `배정 ${f.assigned}건${f.assignee !== '-' ? `(${f.assignee})` : ''}, 미배정 ${f.unassigned}건.`;
  },
  render(s, c) {
    const p = phase(s), d = duty(s, c), q1 = s.inq[0];
    const box = K.tray('문의함', s.inq.map((q) => K.bubble({ fid: 'q-' + q.id, name: `가상 고객 · ${q.id}`, html: K.mark(TXT[q.id], q.cls ? [{ text: '서울', fid: 'mk-r', tone: 'ai' }, { text: '교육', fid: 'mk-f', tone: 'ai' }].filter((m) => q.id === 'Q1' || m.text === '교육').map((m) => ({ ...m, fid: m.fid + (q.id === 'Q1' ? '' : '2') })) : []) })).join('') + (s.dup ? K.note(`같은 문의 ${s.dup}번 더 → 한 건으로 유지`) : ''), { count: s.inq.length, empty: '아직 문의 없음' });
    const ai = s.inq.some((q) => q.cls) ? K.aiBox('문의 분야 분류', K.table({ cap: 'AI 제안', cols: ['문의', '지역', '분야'], rows: s.inq.filter((q) => q.cls).map((q) => ({ tone: q.region ? '' : 'stop', cells: [q.id, q.region || '빈칸', q.field] })) })) : '';
    const pin = q1 && q1.st === 'new' ? K.tag({ fid: 'pin-Q1', text: 'Q1', sub: '서울 · 교육', tone: 'ai' }) : '', pinAt = !pin ? '' : !s.checked || s.dutyFail ? 'zone' : d.A === '근무' ? 'A' : 'B';
    const zone = K.table({ cap: '담당 구역표', id: 'zone', cols: ['구역', '주담당', '대체'], rows: [{ ln: 'z-seoul', tone: q1 && q1.cls ? 'ai' : '', cells: [K.h('서울 · 교육' + (pinAt === 'zone' ? pin : '')), 'A', 'B'] }, { ln: 'z-busan', cells: ['부산 · 교육', 'C', 'D'] }] });
    const ch = (v) => K.h(K.chip(v, v === '근무' ? 'ok' : 'stop'));
    const roster = K.table({ cap: s.dutyFail ? '근무표 — 읽지 못함' : '근무표', cols: ['담당', '오늘', '역할'], rows: s.dutyFail ? [{ tone: 'bad', cells: ['A · B', K.h(K.chip('읽기 실패', 'bad')), '갱신 필요'] }] : [{ ln: 'd-A', tone: s.checked && d.A !== '근무' ? 'stop' : '', cells: [K.h('A' + (pinAt === 'A' ? pin : '')), ch(d.A), '주담당'] }, { ln: 'd-B', tone: s.checked && c.aLeave && d.B === '근무' ? 'ok' : '', cells: [K.h('B' + (pinAt === 'B' ? pin : '')), ch(d.B), '대체'] }] });
    const rev = s.inq.filter((q) => q.st === 'review' || q.st === 'rej');
    const cand = K.tray('담당 후보', rev.map((q) => K.tag({ fid: 'c-' + q.id, text: q.cand, sub: q.st === 'rej' ? `${q.id} 반려` : `${q.id} 후보(점선) · 확인 대기`, tone: q.st === 'rej' ? 'bad' : 'wait' })).join(''), { count: rev.length, unit: '명', row: true, empty: '후보 없음' });
    const g = K.gate({ who: '영업 담당', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : cnt(s, 'assigned') ? 'ok' : 'off', label: p === 'review' ? '지역·업무 범위·대체 가능 확인' : undefined });
    const done = s.inq.filter((q) => q.st === 'assigned');
    const table = K.table({ cap: '배정표', id: 'assign', cols: ['문의', '담당', '상태'], empty: '배정 0건', rows: done.map((q) => ({ fid: 'c-' + q.id, cells: [q.id, q.who, K.h(K.chip('배정됨', 'ok'))] })) });
    const un = s.inq.filter((q) => ['hold', 'unassigned', 'failed'].includes(q.st));
    const miss = K.tray('미배정 목록', un.map((q) => K.tag({ fid: 'u-' + q.id, text: q.id, sub: q.reason, tone: q.st === 'failed' ? 'bad' : 'stop' })).join(''), { count: un.length, tone: un.length ? 'stop' : '', row: true, empty: '미배정 없음' });
    return K.cols(K.rowsOf(box, ai), K.rowsOf(zone, roster), K.rowsOf(cand, g, table, miss, s.failNext ? K.note('시험 중: 다음 조회에서 근무표 못 읽음', 'stop') : ''));
  },
  manual() { return { before: [{ n: 1, what: '문의를 읽고 지역·분야 판단' }, { n: 1, what: '담당 구역표 찾아보기' }, { n: 1, what: '근무표에서 휴가 확인' }, { n: 2, what: '담당자끼리 문의 넘기기' }, { n: 1, what: '배정표에 적기' }], after: [{ n: 1, what: '분류·후보를 보고 배정 확인' }], note: '교육용 가정: 분류는 AI가 제안하고 근무표 대조는 프로그램이 합니다. 사람은 후보 확인 한 번만 합니다.' }; },
};
