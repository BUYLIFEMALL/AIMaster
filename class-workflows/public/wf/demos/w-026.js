// W-026 결재 보완 사항 추적 — 반려 메모 → 번호 붙은 수정 요청 4장 → AI가 수정본 문장과 잇기(1~3번 실선, 4번 점선) → 검토자 대조 → 확인 3 · 미확인 1 · 재상신 대기
import * as K from '../kit.js';

const REQ = { 1: '예산 근거를 적을 것', 2: '일정을 주 단위로 나눌 것', 3: '담당 부서를 밝힐 것', 4: '견적서를 첨부할 것' }, IDS = [1, 2, 3, 4];
const SHORT = { 1: '예산 근거', 2: '주 단위 일정', 3: '담당 부서', 4: '견적서 첨부' };
const PARA = { 1: '예산은 작년 집행액을 근거로 잡았습니다.', 2: '일정은 4주로 나누어 주마다 점검합니다.', 3: '담당은 운영팀입니다.' }, PARA3V2 = '담당은 운영팀이며 지원팀이 돕습니다.';
// 순수 계산(프로그램): 의견 번호마다 수정본에 근거가 연결됐는지 본다. “수정 완료”라는 말만 있는 것은 근거가 아니다.
function rows(s, c) {
  return IDS.map((i) => {
    const ev = i === 4 ? (c.ev4 === 'file' ? '첨부 견적서.pdf' : null) : i === 2 && s.noEv2 ? null : i === 3 && s.ver === 2 ? PARA3V2 : PARA[i];
    const st = !ev ? 'none' : s.linkFail === i ? 'fail' : s.ok[i] ? 'ok' : 'wait';     // none 근거 없음 · fail 연결 오류 · wait 대조 대기 · ok 사람이 확인
    return { i, ev, st, word: i === 4 && c.ev4 === 'word' };
  });
}
const cnt = (s, c, st) => rows(s, c).filter((r) => r.st === st).length;
function phase(s, c) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; if (s.rejected) return 'rejected'; return cnt(s, c, 'wait') ? 'review' : 'done'; }

export const def = {
  id: 'W-026',
  ask: '수정본에 “수정 완료”라고만 적혀 있으면, 그 지시는 반영된 걸까요?',
  hint: '“반려 의견 접수하기”를 누르면 반려 메모가 요청 4장으로 나뉩니다.',
  cond0: { ev4: 'none' },
  conds: [{ key: 'ev4', type: 'select', label: '4번(견적서 첨부)에 대한 수정본', options: [['none', '첨부 근거 없음'], ['file', '첨부 견적서 연결됨'], ['word', '“수정 완료” 답만 적음']] }],
  metrics: [['requests', '수정 요청', '장'], ['linked', '근거 연결', '개'], ['confirmed', '확인', '개'], ['unconfirmed', '미확인', '개'], ['waiting', '대조 대기', '개'], ['status', '재상신', '']],
  actions: [
    { key: 'start', role: 'event', label: '반려 의견 접수하기' },
    { key: 'approve', role: 'human', label: (s, c) => `검토자: 연결된 근거 ${cnt(s, c, 'wait')}개가 지시를 충족하는지 대조`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '근거가 지시와 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '수정본 문장을 다시 이어 검토 올리기' },
    { key: 'fill', role: 'fix', label: '2번 근거 문장을 수정본에 다시 넣기' },
    { key: 'retry', role: 'fix', label: '바뀐 문단에 이어진 의견만 다시 대조' },
    { key: 'again', role: 'test', label: '같은 반려 메모 다시 접수하기' },
    { key: 'missing', role: 'test', label: '수정본에서 2번 근거 문장 빼기' },
    { key: 'fail', role: 'test', label: '수정본 2판 교체 중 연결 오류 내기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, ok: {}, tabled: false, rejected: false, ver: 1, linkFail: 0, checks: {}, noEv2: false, dup: 0, log: [], clock: 14 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noEv2, retry: s.stage >= 3 && s.linkFail > 0, again: s.stage >= 3, missing: s.stage >= 3 && !s.noEv2 && !s.rejected && !s.linkFail, fail: s.stage >= 3 && s.ver === 1 && !s.rejected })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', '반려 의견 접수 → 문장마다 번호를 붙여 수정 요청 4장으로 분리', '분리'); });
      const b = K.step(a, (n) => { n.stage = 2; const rs = rows(n, c); for (const r of rs) n.checks[r.i] = 1; K.log(n, 'AI', `요청 ${rs.filter((r) => r.ev).map((r) => r.i).join('·')}번을 수정본 문장과 연결 제안`, '제안', '수정본 1판');
        for (const r of rs.filter((x) => !x.ev)) K.log(n, 'AI', `${r.i}번: ${r.word ? '“수정 완료” 답만 있음 — 근거로 보지 않음' : '맞는 문장·첨부를 못 찾음'}`, '제안', r.i + '번'); });
      const z = K.step(b, (n) => { n.stage = 3; K.log(n, '프로그램', `근거 연결 ${cnt(n, c, 'wait')}개 검토 대기 · 근거 없음 ${cnt(n, c, 'none')}개 표시`, '대기'); });
      const rs = rows(b, c);
      return [
        K.frame(a, '① 반려 메모가 번호 붙은 요청 4장으로 나뉘었어요', '지시를 한 덩어리로 두면 하나쯤 빠집니다. 번호를 붙여 하나씩 따라갑니다.', [['memo', 'r-1', '문장마다 번호', 'info']]),
        K.frame(b, `② AI가 ${rs.filter((r) => r.ev).length}장을 수정본 문장과 이었어요${rs.some((r) => !r.ev) ? ' — 4번은 점선' : ''}`, c.ev4 === 'word' ? '4번 칸에는 “수정 완료”라고만 적혀 있습니다. 말은 근거가 아니므로 잇지 않고 점선으로 남깁니다.' : rs.some((r) => !r.ev) ? '4번에 맞는 첨부를 찾지 못했습니다. 억지로 다른 문장에 잇지 않습니다.' : '네 장 모두 수정본에서 짝을 찾았습니다.', rs.map((r) => ['r-' + r.i, 'p-' + r.i, r.ev ? '' : '근거 없음', r.ev ? 'ai' : 'stop'])),
        K.frame(z, '검토자 대조 앞에서 멈췄어요', 'AI가 이은 문장이 정말 지시를 충족하는지는 검토자가 판단합니다.', [['r-1', 'gate', '대조 전 확인 0개', 'wait']]),
      ];
    }
    if (key === 'approve') { const a = K.step(s, (n) => { for (const r of rows(n, c)) if (r.st === 'wait') n.ok[r.i] = true; n.tabled = true; K.log(n, '사람', `근거 대조 → 확인 ${cnt(n, c, 'ok')}개 · 미확인 ${4 - cnt(n, c, 'ok')}개`, '확인'); K.log(n, '프로그램', cnt(n, c, 'ok') === 4 ? '보완 검토표 4행 모두 확인 — 재상신 결정 가능' : '미확인 항목이 있어 재상신 대기', cnt(n, c, 'ok') === 4 ? '완료' : '대기'); });
      const un = rows(a, c).filter((r) => r.st !== 'ok');
      return [K.frame(a, `③ 검토표에 확인 ${cnt(a, c, 'ok')}칸${un.length ? `, 미확인 ${un.length}칸` : ''}이 채워졌어요`, un.length ? `${un.map((r) => r.i + '번').join('·')}은 근거가 없어 완료로 처리하지 않습니다. 재상신은 대기합니다. 실제 상신은 0건입니다.` : '네 가지 지시 모두 근거를 확인했습니다. 재상신 여부는 사람이 결정합니다. 실제 상신은 0건입니다.')]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '이어진 문장이 지시와 맞지 않는다고 판단 → 반려', '반려'); }), '반려 — 이번 대조로 확인된 항목 0개', '수정 요청 4장과 수정본은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; for (const r of rows(n, c)) if (r.st === 'wait') n.checks[r.i]++; K.log(n, 'AI', '대조 대기 항목을 수정본 문장과 다시 연결', '제안'); K.log(n, '프로그램', '검토자 대조 재요청', '대기'); }), '다시 검토자 대조 대기', '반려 전 확인은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 반려 메모 다시 접수 → 요청 번호가 같아 새 요청 0장', '제외'); }), '같은 반려 메모가 또 들어왔어요', `수정 요청은 4장, 확인은 ${cnt(s, c, 'ok')}개 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noEv2 = true; n.ok[2] = false; K.log(n, '프로그램', '수정본에서 2번 근거 문장이 사라짐 → 2번 연결 끊김 · 미확인', '보류', '2번'); });
      return [K.frame(a, '수정본에서 2번 근거 문장이 빠졌어요', `근거가 사라지면 전에 확인했더라도 완료로 두지 않습니다. 미확인 ${cnt(a, c, 'none')}개.`, [['r-2', 'p-2', '근거 없음', 'stop']])]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noEv2 = false; n.checks[2]++; K.log(n, '사람', '2번 근거 문장을 수정본에 다시 넣음', '보완', '2번'); K.log(n, 'AI', '2번을 새 문장과 연결 제안', '제안', '2번'); });
      return [K.frame(a, '2번 근거가 돌아왔어요 — 다시 대조 대기', '문장이 돌아와도 자동으로 “확인”이 되지는 않습니다. 검토자가 다시 봅니다.', [['r-2', 'p-2', '', 'ai']])]; }
    if (key === 'fail') { const a = K.step(s, (n) => { n.ver = 2; n.linkFail = 3; n.ok[3] = false; K.log(n, '프로그램', '수정본 2판으로 교체 — 바뀐 문단은 3번 문단 하나', '교체', '수정본 2판'); K.log(n, '프로그램', '3번 의견 연결 중 오류 → 3번만 미확인으로', '실패', '3번'); });
      return [K.frame(a, '수정본 2판 교체 중 3번 연결이 끊겼어요', `바뀐 문단은 3번뿐입니다. 다른 의견의 확인 ${cnt(a, c, 'ok')}개는 그대로 둡니다.`)]; }
    if (key === 'retry') { const a = K.step(s, (n) => { n.linkFail = 0; n.checks[3]++; K.log(n, 'AI', '바뀐 문단에 이어진 3번만 2판 문장과 다시 대조', '제안', '3번'); K.log(n, '프로그램', `다른 의견은 다시 대조하지 않음 · 확인 ${cnt(n, c, 'ok')}개 보존`, '복구'); });
      return [K.frame(a, '3번만 새 문장과 다시 이었어요', `1번은 ${a.checks[1]}번만 대조했습니다. 3번은 문장이 바뀌었으니 검토자가 다시 확인합니다.`, [['r-3', 'p-3', '2판 문장', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const on = s.stage >= 2, p = phase(s, c), ok = cnt(s, c, 'ok'), un = cnt(s, c, 'none') + cnt(s, c, 'fail');
    return { requests: s.started ? 4 : 0, linked: on ? 4 - cnt(s, c, 'none') : 0, confirmed: ok, unconfirmed: on ? un : 0, waiting: on ? cnt(s, c, 'wait') : 0, rows: s.tabled ? 4 : 0, linkFail: s.linkFail ? 1 : 0, checks1: s.checks[1] || 0, ver: s.ver, phase: p,
      status: { ready: '-', prep: '정리 중', review: '대조 대기', rejected: '반려', done: ok === 4 ? '재상신 가능' : '재상신 대기' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '반려 의견이 접수되기 전입니다.';
    if (s.stage < 2) return '반려 메모를 수정 요청 4장으로 나눴습니다.';
    return `수정 요청 4장 중 확인 ${f.confirmed}개, 미확인 ${f.unconfirmed}개, 대조 대기 ${f.waiting}개. ${f.status}.`;
  },
  render(s, c) {
    const p = phase(s, c), rs = rows(s, c), CH = { ok: ['확인', 'ok'], wait: ['대조 대기', 'wait'], none: ['미확인', 'stop'], fail: ['연결 오류', 'bad'] };
    const memo = K.tray('반려 메모', `<div data-ln="memo">${K.bubble({ who: 'staff', name: '결재자 반려 의견', html: s.started ? IDS.map((i) => `${i}) ${K.esc(REQ[i])}`).join('<br>') : '반려 의견이 아직 없습니다.' })}</div>` + (s.dup ? K.note(`같은 메모 ${s.dup}번 더 접수 → 새 요청 0장`) : ''), {});
    const card = (r) => K.doc({ fid: 'r-' + r.i, small: true, title: `요청 ${r.i}번`, tag: s.stage >= 2 ? CH[r.st][0] : '', tone: s.stage >= 2 ? CH[r.st][1] : '', lines: [['지시', REQ[r.i]]] });
    const reqs = !s.started ? '' : K.tray('수정 요청', s.tabled ? '' : rs.map(card).join(''), { count: s.tabled ? 0 : 4, unit: '장', empty: '검토표로 옮김' });
    const para = (r) => `<div data-ln="p-${r.i}">${r.ev ? (r.i === 4 ? K.file({ name: r.ev, meta: '4번 첨부', tone: 'ok' }) : K.bubble({ who: 'cust', name: `${r.i}번 관련 문단${r.i === 3 && s.ver === 2 ? ' · 2판에서 바뀜' : ''}`, tone: r.st === 'fail' ? 'stop' : '', text: r.ev })) : K.note(r.word ? '4번 칸: “수정 완료” — 근거 문서 없음' : `${r.i}번: 맞는 문장·첨부 없음`, 'stop')}</div>`;
    const draft = K.tray(`수정본 ${s.ver}판`, s.stage >= 2 ? rs.map(para).join('') : '', { empty: s.started ? '대조 전' : '아직 없음' });
    const ai = s.stage >= 2 ? K.aiBox('보완 의견 ↔ 수정본 문장 연결 제안', draft + K.note(`실선 ${rs.filter((r) => r.ev && r.st !== 'fail').length}개 · 점선(근거 없음·오류) ${rs.filter((r) => !r.ev || r.st === 'fail').length}개`, 'ai')) : draft;
    const tbl = K.table({ cap: '재상신 검토표', cols: ['의견', '수정 근거', '확인'], empty: '검토자 대조 전', rows: s.tabled ? rs.map((r) => ({ fid: 'r-' + r.i, tone: r.st === 'ok' ? '' : CH[r.st][1], cells: [`${r.i}번 ${SHORT[r.i]}`, r.ev ? (r.i === 4 ? '첨부 있음' : '문단 연결') : r.word ? '말뿐' : '없음', K.h(K.chip(CH[r.st][0], CH[r.st][1]))] })) : [] });
    const g = K.gate({ who: '검토자', state: { ready: 'off', prep: 'off', review: 'wait', rejected: 'no', done: 'ok' }[p], label: { review: '이어진 근거가 지시를 충족하는지 대조', rejected: '반려 — 이번 대조로 확인된 항목 0개', done: cnt(s, c, 'ok') === 4 ? '4개 모두 확인 · 재상신은 사람이 결정 · 실제 상신 0건' : '미확인이 남아 재상신 대기 · 실제 상신 0건' }[p] });
    return K.cols(K.rowsOf(memo, reqs), ai, K.rowsOf(g, tbl));
  },
  manual() { return { before: [{ n: 1, what: '반려 메모를 읽고 지시를 하나씩 나눠 적기' }, { n: 4, what: '지시마다 수정본에서 반영된 곳 찾기' }, { n: 1, what: '빠진 지시가 없는지 다시 훑기' }, { n: 1, what: '재상신 전 검토표 만들기' }], after: [{ n: 1, what: '이어진 근거가 지시를 충족하는지 대조' }, { n: 1, what: '미확인 항목 보완 여부·재상신 결정' }],
    note: '교육용 가정: 번호 붙이기와 연결 여부 표시는 프로그램이, 문장 잇기는 AI가 제안합니다. 사람은 근거 대조 한 번과 재상신 결정 한 번을 합니다.' }; },
};
