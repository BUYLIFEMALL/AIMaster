// W-025 사업 공고 검토 목록 만들기 — 공고 A~E(마감 7·10·12·19일, E 누락) → AI가 원문 위치 표시 → 날짜순 일정 4건 + 마감 확인 1건 → 항목을 열면 근거 문장, 지원 자격은 사람이 판단
import * as K from '../kit.js';

const BASE = { A: [7, '2쪽 3줄'], B: [10, '1쪽 8줄'], C: [12, '3쪽 1줄'], D: [19, '2쪽 5줄'] }, IDS = ['A', 'B', 'C', 'D', 'E'], day = (d) => d + '일';
// 공고 원문에서 읽은 값. E 는 조건에 따라 마감 없음 / 15일 마감 / 사업 종료일만 있음. 종료일은 접수 마감으로 쓰지 않는다.
function notices(s, c) {
  return IDS.map((id) => {
    const n = { id, req: `${id === 'E' ? 4 : 1}쪽 지원 대상`, sub: '신청서·계획서', st: s.read[id] };
    if (id === 'E') return c.eMode === 'd15' ? { ...n, due: 15, at: '1쪽 6줄', quote: '접수 마감: 15일 18시까지' } : { ...n, due: null, end: c.eMode === 'endOnly' ? 30 : null, at: c.eMode === 'endOnly' ? '3쪽 2줄' : null, quote: c.eMode === 'endOnly' ? '사업 종료일: 30일' : '' };
    if (id === 'B' && s.noB) return s.filledB ? { ...n, due: 10, at: '발주처 확인', quote: '(원문에 없음 — 담당자가 발주처에 확인한 값)', byHand: true } : { ...n, due: null, at: null, quote: '' };
    return { ...n, due: BASE[id][0], at: BASE[id][1], quote: `접수 마감: ${BASE[id][0]}일 18시까지` };
  }).filter((n) => n.st);
}
const sched = (s, c) => notices(s, c).filter((n) => n.st === 'ok' && n.due != null).sort((a, b) => a.due - b.due);
const asks = (s, c) => notices(s, c).filter((n) => n.st === 'ok' && n.due == null);
const fails = (s, c) => notices(s, c).filter((n) => n.st === 'fail');
function phase(s) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; return s.adopt; }

export const def = {
  id: 'W-025',
  ask: '공고문에 “사업 종료일”만 있으면, 그 날짜를 접수 마감으로 써도 될까요?',
  hint: '“공고 5건 등록하기”를 누르면 공고가 열리고 기한 위치가 표시됩니다.',
  cond0: { eMode: 'none' },
  conds: [{ key: 'eMode', type: 'select', label: '공고 E 원문', options: [['none', '마감일이 없음'], ['d15', '“15일 접수 마감” 있음'], ['endOnly', '“사업 종료일 30일”만 있음']] }],
  metrics: [['notices', '등록 공고', '건'], ['schedule', '검토 일정', '건'], ['ask', '마감 확인', '건'], ['order', '날짜순', ''], ['elig', '지원 자격', ''], ['adopt', '일정표', '']],
  actions: [
    { key: 'start', role: 'event', label: '공고 5건 등록하기' },
    { key: 'peek', role: 'step', label: '다음 공고의 근거 문장 펼치기' },
    { key: 'approve', role: 'human', label: '원문 근거 확인하고 일정표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '표시 위치가 원문과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원문 위치를 다시 표시해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '발주처에 물은 B 마감일 넣기' },
    { key: 'retry', role: 'fix', label: '읽지 못한 공고 C만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 공고 5건 다시 등록하기' },
    { key: 'missing', role: 'test', label: '공고 B 원문에서 마감 문구 빼기' },
    { key: 'fail', role: 'test', label: '공고 C 읽기 오류 내기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, read: {}, reads: {}, open: null, adopt: 'review', noB: false, filledB: false, failNext: false, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', peek: s.stage >= 3 && sched(s, c).length > 1, approve: p === 'review' && sched(s, c).length > 0, reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noB && !s.filledB, retry: s.stage >= 3 && fails(s, c).length > 0,
      again: s.stage >= 3, missing: p === 'review' && !s.noB, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const order = (n) => sched(n, c).map((x) => x.id).join('·');
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; for (const id of IDS) { n.read[id] = n.failNext && id === 'C' ? 'fail' : 'ok'; n.reads[id] = 1; } n.failNext = false;
        K.log(n, '프로그램', '공고 5건 등록 (A~E)', '등록'); K.log(n, 'AI', `공고 ${IDS.length - fails(n, c).length}건에서 기한·요건·제출물의 원문 위치 표시 제안`, '제안'); if (fails(n, c).length) K.log(n, 'AI', '공고 C 읽기 오류 — 표시하지 않음', '실패', 'C'); });
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', `마감일 확인된 ${sched(n, c).length}건 날짜순 정렬(${order(n)}) · 근거 없는 마감 ${asks(n, c).length}건 분리`, '정렬');
        if (c.eMode === 'endOnly') K.log(n, '프로그램', 'E의 30일은 사업 종료일 → 접수 마감으로 쓰지 않음', '구분', 'E'); });
      const z = K.step(b, (n) => { n.stage = 3; n.open = sched(n, c)[0] ? sched(n, c)[0].id : null; K.log(n, '프로그램', '검토 일정표 초안 — 지원 자격은 모두 “검토 대기”', '대기'); });
      const q = asks(b, c);
      return [
        K.frame(a, `① 공고 5장이 열리고, AI가 원문 위치를 표시했어요`, fails(a, c).length ? '공고 C는 읽다가 오류가 났습니다. 나머지 4건은 그대로 진행합니다.' : '기한·요건·제출물이 공고문 몇 쪽 몇 줄에 있는지 함께 적습니다. 위치가 없으면 값도 없습니다.'),
        K.frame(b, `② 마감이 확인된 ${sched(b, c).length}장이 날짜순으로, ${q.length ? q.map((x) => x.id).join('·') + '는 확인함으로' : '확인함은 비었어요'}`, c.eMode === 'endOnly' ? 'E에는 “사업 종료일 30일”만 있습니다. 종료일은 접수 마감이 아니므로 일정에 넣지 않습니다.' : c.eMode === 'd15' ? 'E의 마감 15일이 D(19일)보다 빨라 D 앞에 놓였습니다.' : 'E에는 마감일이 없습니다. 날짜를 짐작해 넣지 않습니다.'),
        K.frame(z, z.open ? `③ 공고 ${z.open}를 누르니 근거 문장이 펼쳐졌어요` : '③ 일정표에 올릴 공고가 없어요', '일정표의 날짜는 모두 원문 문장으로 되돌아갈 수 있습니다. 지원 자격은 프로그램이 정하지 않고 “검토 대기”로 둡니다.', z.open ? [['n-' + z.open, 'quote', '근거 문장', 'ai']] : []),
      ];
    }
    if (key === 'peek') { const ids = sched(s, c).map((x) => x.id), nx = ids[(ids.indexOf(s.open) + 1) % ids.length]; return [K.frame(K.step(s, (n) => { n.open = nx; }), `공고 ${nx}의 근거 문장을 펼쳤어요`, '어느 항목이든 원문 위치와 문장을 바로 볼 수 있습니다.', [['n-' + nx, 'quote', '근거 문장', 'ai']])]; }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `근거 문장 대조 → 일정 ${sched(n, c).length}건 채택 · 지원 자격은 따로 판단`, '채택'); }), '담당자가 검토 일정표를 채택했어요', '채택한 것은 “언제까지 검토할지”입니다. 지원 자격과 참여 여부는 사람이 공고별로 판단합니다. 실제 신청은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '표시 위치가 원문과 다르다고 판단 → 반려', '반려'); }), '반려 — 채택된 일정표 없음', '공고 원문과 초안은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, 'AI', '기한·요건 위치를 원문에서 다시 표시', '제안'); K.log(n, '프로그램', '검토 재요청', '대기'); }), '다시 검토 대기', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 공고 A~E 다시 등록 → 새 공고 0건 · 일정 추가 0건', '제외'); }), '같은 공고가 또 등록됐어요', `공고는 5건, 일정은 ${sched(s, c).length}건 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noB = true; n.adopt = 'review'; if (n.open === 'B') n.open = sched(n, c)[0] ? sched(n, c)[0].id : null; K.log(n, 'AI', '공고 B에서 마감 문구 못 찾음 → 빈칸으로 둠', '제안', 'B'); K.log(n, '프로그램', 'B를 마감 확인함으로 분리', '보류', 'B'); });
      return [K.frame(a, '공고 B에 마감 문구가 없어요', `근거 없는 마감은 일정표에 올리지 않습니다. 일정 ${sched(a, c).length}건, 마감 확인 ${asks(a, c).length}건.`)]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.filledB = true; n.adopt = 'review'; K.log(n, '사람', '발주처에 확인한 B 마감 “10일” 입력', '보완', 'B'); K.log(n, '프로그램', `B를 날짜순 자리에 삽입(${order(n)})`, '정렬'); });
      return [K.frame(a, 'B 마감을 확인해 날짜순 자리에 넣었어요', '사람이 확인한 값이라는 표시가 남습니다. 일정표는 다시 검토받습니다.')]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 공고 C를 읽다가 오류가 납니다', '나머지 공고가 어떻게 되는지 보세요.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.read.C = 'ok'; n.reads.C++; n.adopt = 'review'; K.log(n, 'AI', '공고 C만 다시 읽어 위치 표시', '제안', 'C'); K.log(n, '프로그램', `C를 날짜순 자리에 삽입(${order(n)}) · 다른 공고는 다시 읽지 않음`, '복구'); });
      return [K.frame(a, 'C만 다시 읽어 B와 D 사이에 넣었어요', `다른 공고는 그대로입니다(A는 ${a.reads.A}번만 읽음). 일정표는 다시 검토받습니다.`, [['n-C', 'tbl', '날짜순 삽입', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const on = s.stage >= 2, p = phase(s);
    return { notices: s.started ? IDS.length : 0, schedule: on ? sched(s, c).length : 0, ask: on ? asks(s, c).length : 0, order: on && sched(s, c).length ? sched(s, c).map((x) => x.id).join('·') : '-', elig: s.stage >= 3 ? '검토 대기' : '-', eligAuto: 0, readFail: fails(s, c).length, readsA: s.reads.A || 0, phase: p,
      adopt: { ready: '-', prep: '정리 중', review: '검토 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '공고를 등록하기 전입니다.';
    if (s.stage < 2) return '공고 5건을 열어 원문 위치를 표시했습니다.';
    return `검토 일정 ${f.schedule}건(${f.order}), 마감 확인 ${f.ask}건${f.readFail ? `, 읽기 오류 ${f.readFail}건` : ''}. 지원 자격은 사람이 판단합니다. 일정표는 ${f.adopt}.`;
  },
  render(s, c) {
    const p = phase(s), ns = notices(s, c), sc = sched(s, c), placed = s.stage >= 2;
    const paper = (n) => K.doc({ fid: 'n-' + n.id, small: true, title: '공고 ' + n.id, tag: n.st === 'fail' ? '읽기 오류' : n.due == null && placed ? '마감 확인' : '', tone: n.st === 'fail' ? 'bad' : n.due == null && placed ? 'stop' : '',
      lines: n.st === 'fail' ? [['상태', '다시 읽어야 함', 'miss']] : [['마감', n.due == null ? '' : `${day(n.due)} · ${n.at}`, n.due == null ? 'miss' : 'hit'], ...(n.end ? [['종료일', `${day(n.end)} · ${n.at}`, 'old']] : []), ['요건', n.req], ['제출물', n.sub]], foot: n.end ? '종료일은 접수 마감이 아님' : '' });
    const pile = ns.filter((n) => n.st === 'fail' || !placed);
    const left = !s.started ? K.tray('등록할 공고', IDS.map((id) => K.tag({ text: id, sub: '공고' })).join(''), { row: true, count: 5 }) : K.aiBox('기한·요건·제출물의 원문 위치', K.tray('열어 본 공고', pile.map(paper).join(''), { count: pile.length, grid: true, empty: '모두 분류됨' }) + (s.dup ? K.note(`같은 공고 ${s.dup}번 더 등록 → 새 공고 0건`) : ''));
    const tbl = K.table({ id: 'tbl', cap: '검토 일정표 (마감 빠른 순)', cols: ['공고', '접수 마감', '지원 자격'], empty: placed ? '마감이 확인된 공고 없음' : '아직 정렬 전', rows: placed ? sc.map((n) => ({ fid: 'n-' + n.id, tone: n.id === s.open ? 'wait' : '', cells: [n.id + (n.byHand ? ' (사람 확인)' : ''), day(n.due), K.h(K.chip('검토 대기', 'human'))] })) : [] });
    const op = sc.find((n) => n.id === s.open), quote = op ? `<div data-ln="quote">${K.bubble({ who: 'cust', name: `공고 ${op.id} 원문 · ${op.at}`, text: op.quote })}</div>` : '';
    const ask = placed ? K.tray('마감 확인함', asks(s, c).map(paper).join(''), { count: asks(s, c).length, tone: asks(s, c).length ? 'stop' : '', empty: '확인할 공고 없음' }) : '';
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { review: '근거 문장을 열어 보고 일정표 채택 · 자격은 따로 판단', adopted: '일정표 채택 · 자격 자동 확정 0건 · 실제 신청 0건', rejected: '반려 — 채택된 일정표 없음' }[p] });
    return K.cols(K.rowsOf(left, s.failNext ? K.note('시험 중: 공고 C 읽기 오류', 'stop') : ''), K.rowsOf(tbl, quote), K.rowsOf(ask, g));
  },
  manual() { return { before: [{ n: 5, what: '공고문을 하나씩 끝까지 읽기' }, { n: 5, what: '마감·요건·제출물을 표에 옮겨 적기' }, { n: 1, what: '마감 빠른 순으로 다시 정리하기' }, { n: 1, what: '마감이 안 보이는 공고 다시 뒤지기' }], after: [{ n: 1, what: '근거 문장을 열어 보고 일정표 채택' }, { n: 1, what: '마감이 없는 공고를 발주처에 확인' }],
    note: '교육용 가정: 위치 표시는 AI가 제안하고 정렬과 분리는 프로그램이 합니다. 지원 자격과 참여 여부 판단은 전에도 후에도 사람이 하므로 양쪽 모두 세지 않았습니다.' }; },
};
