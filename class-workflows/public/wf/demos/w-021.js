// W-021 주간 업무보고서 취합 — A 10 · B v1 8 → v2 12 · C 5 → 최신본만 합산 27, AI 요약 3
import * as K from '../kit.js';

const SRC = { A: { n: 10, text: 'A팀은 이번 주 신규 상담 10건을 마쳤고 다음 주 후속 연락을 준비합니다.', sum: '신규 상담 10건 완료, 후속 연락 준비' }, B1: { n: 8, text: 'B팀 실적 8건(집계 중).', sum: '' },
  B: { n: 12, text: 'B팀은 누락분 4건을 더해 이번 주 12건을 처리했고 자료 정리를 끝냈습니다.', sum: '누락분 포함 12건 처리, 자료 정리 완료' }, C: { n: 5, text: 'C팀은 점검 5건을 진행했고 장비 교체 1건이 남았습니다.', sum: '점검 5건 진행, 장비 교체 1건 남음' } };
const files0 = (c) => [{ id: 'A-v1', team: 'A', ver: 1, n: 10, src: 'A' }, { id: 'B-v1', team: 'B', ver: 1, n: 8, src: 'B1' }, { id: 'B-v2', team: 'B', ver: 2, n: 12, src: 'B', approved: true }, ...(c.cSubmit ? [{ id: 'C-v1', team: 'C', ver: 1, n: 5, src: 'C' }] : [])];
// 순수 계산: 팀별 최신 유효본(판 번호가 큰 것) · 합계 · 미제출 팀
function pick(s) {
  const latest = {}, old = [];
  for (const f of s.files) { const cur = latest[f.team]; if (!cur || f.ver > cur.ver) { if (cur) old.push(cur); latest[f.team] = f; } else old.push(f); }
  const list = ['A', 'B', 'C'].map((t) => latest[t]).filter(Boolean), blank = list.filter((f) => f.n == null);
  return { list, old, blank, missingTeams: ['A', 'B', 'C'].filter((t) => !latest[t]), total: list.filter((f) => f.n != null).reduce((t, f) => t + f.n, 0) };
}
const sumCount = (s) => Object.values(s.sums).filter((v) => v && v.st === 'ok').length;
const phase = (s) => !s.merged ? (s.opened ? 'open' : 'ready') : s.adopt;

export const def = {
  id: 'W-021',
  ask: '수정본이 같이 들어오면, 숫자가 두 번 더해지지 않을까요?',
  hint: '“금요일 마감 시각 되기”를 누르면 팀별 보고서가 펼쳐집니다.',
  cond0: { cSubmit: true },
  conds: [{ key: 'cSubmit', type: 'toggle', label: 'C팀이 보고서를 제출함' }],
  metrics: [['latest', '최신 보고서', '개'], ['old', '제외한 구판', '개'], ['total', '실적 합계', '건'], ['unsubmitted', '미제출 팀', '팀'], ['sums', 'AI 요약', '개'], ['adopt', '초안 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '금요일 18:00 마감 시각 되기' },
    { key: 'approve', role: 'human', label: '요약 근거 확인하고 초안 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '요약이 원문과 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: 'B 요약 문장을 고쳐 다시 검토' },
    { key: 'fill', role: 'fix', label: 'C 실적 칸 보완하기' },
    { key: 'retry', role: 'fix', label: 'B 최신판만 다시 요약' },
    { key: 'again', role: 'test', label: 'B 초판(8건)을 늦게 다시 올리기' },
    { key: 'missing', role: 'test', label: 'C 보고서의 실적 칸 비우기' },
    { key: 'fail', role: 'test', label: '마감 때 B 요약 실패시키기' },
  ],
  script: ['start'],
  init(c) { return { opened: false, merged: false, files: files0(c), sums: {}, failB: false, adopt: 'none', edited: false, reup: 0, log: [], clock: 17 * 60 + 58 }; },
  can(s, key, c) {
    const p = phase(s), pk = pick(s);
    return ({ start: p === 'ready', approve: p === 'review' && sumCount(s) === pk.list.length && !pk.blank.length, reject: p === 'review', revise: p === 'rejected', fill: s.merged && pk.blank.length > 0,
      retry: s.merged && Object.values(s.sums).some((v) => v.st === 'fail'), again: s.merged, missing: s.merged && c.cSubmit && !pk.blank.length && p !== 'adopted', fail: p === 'ready' && !s.failB })[key];
  },
  apply(s, key, c) {
    const summarize = (n, only) => { for (const f of pick(n).list) { if (only && f.team !== only) continue; if (f.n == null) { delete n.sums[f.team]; continue; }
      const fail = n.failB && f.team === 'B'; n.sums[f.team] = fail ? { st: 'fail' } : { st: 'ok', text: SRC[f.src].sum, src: f.id };
      K.log(n, 'AI', `${f.team}팀 최신판 ${f.id} 요약 ${fail ? '실패' : '초안'}`, fail ? '실패' : '제안', f.id); } n.failB = false; };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.opened = true; n.clock = 18 * 60 - 1; K.log(n, '프로그램', `마감 18:00 — 팀 폴더 3개에서 보고서 ${n.files.length}장 수집`, '수집'); });
      const b = K.step(a, (n) => { n.picked = true; const pk = pick(n); K.log(n, '프로그램', `팀별 최신 유효본 ${pk.list.length}개 선택 · 구판 ${pk.old.length}개는 이력으로`, '선별'); if (pk.missingTeams.length) K.log(n, '프로그램', `${pk.missingTeams.join('·')}팀 미제출 표시`, '보류'); });
      const z = K.step(b, (n) => { n.merged = true; const pk = pick(n); K.log(n, '프로그램', `실적 합산 ${pk.list.map((f) => f.n).join(' + ')} = ${pk.total}건`, '계산'); summarize(n); n.adopt = 'review'; });
      const pk = pick(z);
      return [
        K.frame(a, '① 마감 시각, 보고서가 펼쳐졌어요', `팀 폴더 3개에서 ${a.files.length}장. B팀은 초판과 수정판이 함께 있습니다.`),
        K.frame(b, '② B 수정판이 초판을 밀어냈어요', '판 번호가 높은 승인본만 남기고, 초판 8건은 이력 칸으로 옮깁니다(지우지 않음).', [['B-v2', 'B-v1', 'v2가 v1을 대신함', 'stop']]),
        K.frame(z, `③ ${pk.list.map((f) => f.n).join(' + ')} = ${pk.total}건, 그리고 AI 요약`, `합계는 프로그램이 셉니다. AI는 최신 원문에서 핵심 문장만 제안하고, 채택은 사람이 합니다.${pk.missingTeams.length ? ` ${pk.missingTeams.join('·')}팀은 미제출로 따로 표시.` : ''}`, pk.list.filter((f) => z.sums[f.team] && z.sums[f.team].st === 'ok').map((f) => [f.id, 'sum-' + f.team, '원문 → 요약', 'ai'])),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', '수정판 우선순위와 요약 근거 확인 → 초안 채택', '채택'); }), '담당자가 초안을 채택했어요', '보고 범위는 담당자가 정했습니다. 실제 배포·전송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '요약이 원문과 달라 반려 — 채택 취소', '반려'); }), '반려 — 초안은 채택되지 않았어요', '합계와 원본 보고서는 그대로 남습니다. 요약만 고쳐 다시 검토합니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.sums.B = { st: 'ok', text: '누락분 4건을 더해 12건 처리(담당자 수정)', src: 'B-v2', human: true }; n.edited = true; n.adopt = 'review'; K.log(n, '사람', 'B 요약 문장 수정 — 원본 보고서는 그대로', '수정', 'B-v2'); }), '요약만 고쳤어요 — 원본은 그대로', '사람이 고친 문장에도 원문 위치가 붙어 있습니다. 최신 판으로 다시 검토합니다.', [['B-v2', 'sum-B', '원문 그대로', 'ok']])];
    if (key === 'again') { const a = K.step(s, (n) => { n.reup++; n.files.push({ id: 'B-v1', team: 'B', ver: 1, n: 8, src: 'B1', late: n.reup }); K.log(n, '프로그램', 'B 초판(v1) 다시 올라옴 → 승인된 v2 유지', '제외', 'B-v1'); }); return [K.frame(a, 'B 초판이 늦게 또 올라왔어요', `도착 순서가 아니라 판 번호를 봅니다. 합계는 ${pick(a).total}건 그대로.`, [['B-v2', 'late-' + a.reup, 'v2 유지', 'stop']])]; }
    if (key === 'missing') { const a = K.step(s, (n) => { n.files.find((f) => f.team === 'C').n = null; delete n.sums.C; n.adopt = 'review'; K.log(n, '프로그램', 'C 보고서 실적 칸 빈칸 → 보완 대기(0건으로 넣지 않음)', '보류', 'C-v1'); }); return [K.frame(a, 'C 보고서의 실적 칸이 비었어요', `빈칸을 0건으로 더하지 않습니다. 확인된 합계 ${pick(a).total}건과 “C 확인 필요”를 따로 보여 줍니다.`)]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.files.find((f) => f.team === 'C').n = 5; K.log(n, '사람', 'C 실적 5건 보완', '보완', 'C-v1'); summarize(n, 'C'); n.adopt = 'review'; }); return [K.frame(a, 'C 실적을 받아 다시 합산했어요', `보완된 팀만 다시 요약하고 합계는 ${pick(a).total}건.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failB = true; }), '시험: 마감 때 B 요약이 실패합니다', '합계와 다른 팀 요약이 어떻게 되는지 보세요.')];
    if (key === 'retry') { const a = K.step(s, (n) => { summarize(n, 'B'); K.log(n, '프로그램', '합계·A·C 요약은 보관 · B만 재요약', '복구'); }); return [K.frame(a, 'B 최신판만 다시 요약했어요', `합계 ${pick(a).total}건과 다른 팀 요약은 다시 만들지 않았습니다.`, [['B-v2', 'sum-B', '재요약', 'ai']])]; }
    return [];
  },
  facts(s) {
    const pk = pick(s), on = s.picked;
    return { files: s.opened ? s.files.length : 0, latest: on ? pk.list.length : 0, old: on ? pk.old.length : 0, total: s.merged ? pk.total : 0, unsubmitted: on ? pk.missingTeams.length : 0, blank: pk.blank.length,
      sums: sumCount(s), sumFail: Object.values(s.sums).filter((v) => v.st === 'fail').length, oldCounted: 0, adopt: { none: '-', review: '검토 대기', adopted: '채택', rejected: '반려' }[s.adopt], srcIntact: s.files.find((f) => f.id === 'B-v2').n === 12 };
  },
  observe(s) {
    if (!s.opened) return '금요일 마감 전입니다.'; const pk = pick(s);
    if (!s.merged) return `보고서 ${s.files.length}장을 모았습니다.`;
    return `최신 보고서 ${pk.list.length}개로 실적 ${pk.total}건, 구판 ${pk.old.length}개 제외, 요약 ${sumCount(s)}개${pk.missingTeams.length ? `, ${pk.missingTeams.join('·')}팀 미제출` : ''}${pk.blank.length ? ', C 실적 확인 필요' : ''}. 초안은 ${def.facts(s).adopt}.`;
  },
  render(s) {
    const pk = pick(s), isOld = (f) => s.picked && pk.old.includes(f);
    const paper = (f, i) => K.doc({ fid: f.late ? 'late-' + f.late : f.id, ln: f.late ? 'late-' + f.late : f.id, small: true, title: `${f.team}팀 주간 보고`, tag: `v${f.ver}${f.approved ? ' 승인' : ''}`, tone: isOld(f) ? 'dim' : f.n == null ? 'stop' : '', lines: [['기간', '12월 2주'], ['실적', f.n == null ? '' : f.n + '건', f.n == null ? 'miss' : isOld(f) ? 'old' : '']], foot: f.late ? '늦게 다시 올라옴' : '' });
    const folders = !s.opened ? K.tray('팀 폴더 3개', '', { empty: '마감 전 — 아직 열지 않음' }) : K.rowsOf(...['A', 'B', 'C'].map((t) => { const mine = s.files.filter((f) => f.team === t && !isOld(f)); return K.tray(`${t}팀 폴더`, mine.map(paper).join(''), { count: mine.length, unit: '장', grid: true, tone: s.picked && !mine.length ? 'stop' : '', empty: '미제출' }); }));
    const hist = s.picked ? K.tray('이력 칸 (합산 안 함)', pk.old.map(paper).join(''), { count: pk.old.length, unit: '장', tone: 'dim', grid: true, empty: '구판 없음' }) : '';
    const sumTable = s.merged ? K.table({ cap: '주간 보고서 초안 — 실적', cols: ['팀', '쓴 판', '실적'], rows: [...pk.list.map((f) => ({ ln: 'row-' + f.team, tone: f.n == null ? 'stop' : '', cells: [f.team + '팀', 'v' + f.ver, f.n == null ? K.h(K.chip('확인 필요', 'stop')) : f.n + '건'] })), ...pk.missingTeams.map((t) => ({ tone: 'stop', cells: [t + '팀', '-', K.h(K.chip('미제출', 'stop'))] }))], foot: ['합계', `${pk.list.filter((f) => f.n != null).length}개 팀`, pk.total + '건'] }) : K.tray('주간 보고서 초안', '', { empty: '아직 합산 전' });
    const ai = s.merged ? K.aiBox('팀별 핵심 요약 — 원문에서 뽑은 제안', pk.list.map((f) => { const v = s.sums[f.team]; return `<div data-ln="sum-${f.team}">${!v ? K.note(`${f.team}팀: 실적 확인 뒤 요약`, 'stop') : v.st === 'fail' ? K.note(`${f.team}팀: 요약 실패 — 이 팀만 다시 요약 필요`, 'bad') : K.bubble({ who: v.human ? 'staff' : 'ai', name: `${f.team}팀 · 근거 ${v.src}${v.human ? ' · 사람이 수정' : ''}`, text: v.text })}</div>`; }).join('')) : '';
    const g = s.merged ? K.gate({ who: '담당자', state: s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'wait', label: s.adopt === 'adopted' ? '초안 채택 · 실제 배포 0건' : s.adopt === 'rejected' ? '반려 — 요약을 고쳐 다시 검토' : '요약과 원문을 대조한 뒤 채택' }) : '';
    return K.cols(K.rowsOf(K.clock(s.opened ? '금요일 18:00' : '금요일 17:58', s.opened ? '마감' : '마감 2분 전'), folders), K.rowsOf(hist, sumTable), K.rowsOf(ai, g));
  },
  manual(c) { const t = c.cSubmit ? 3 : 2; return { before: [{ n: t + 1, what: '보고서 파일을 하나씩 열기' }, { n: 1, what: 'B팀 두 파일 중 어느 것이 최신인지 가려내기' }, { n: t, what: '숫자를 옮겨 적고 더하기' }, { n: t, what: '팀별 내용을 줄여 쓰기' }], after: [{ n: 1, what: '요약과 원문을 대조하고 초안 채택' }], note: '교육용 가정: 최신본 선별과 합산은 프로그램이, 요약 제안은 AI가 하고, 사람은 근거를 보고 채택 한 번만 합니다.' }; },
};
