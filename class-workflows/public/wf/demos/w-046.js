// W-046 제안 요청서 대응표 작성 — 필수 요건 R1~R12 → AI가 초안 문단 10개 연결 → R11·R12 빈칸은 보완표 맨 위로 → 사람이 문단별로 충족 판정(자동 충족 0)
// 설계
// (가) 작업물: 제안 요청서 · 기준표 행 r-R1~R12(기준표 → 보완표로 이동) · 초안 문단 표찰 p-P1~P10(초안함 → 기준표 칸으로 이동)
//      · AI 근거 상자(선택 문단 원문 ↔ 요건) · 보완표 · 판정 관문
// (나) 장면 ① 요청서에서 12개 요건이 기준표 왼쪽 열로 풀림(문단 칸은 비어 있음, 초안함에 문단 10장)
//      장면 ② AI가 문단 표찰 10개를 각 요건 칸으로 옮겨 “근거 후보” 칩 · 근거 상자에 P1 원문 구절이 열림(p-P1 → ai 선)
//      장면 ③ 문단이 없는 R11·R12 행이 기준표에서 빠져 보완표 맨 위로 올라감 → 사람이 판정하면 “사람 충족”
// (다) conds.addR11 켜기 → 초안에 P11 문단 추가 → 연결 11, 확인 필요 1
// (라) 기본 → 후보 10, 보완 2, 자동 0, 사람 판정 10 · 조건 → 11·1 · 중복 → 요건 12 그대로 · 누락(P5 자료 위치 빈칸) → 연결 9, 미확인 3
//      반려 → 판정 0 · 실패 문서 2판(P4 바뀜) → 재검토 1, 판정 9 → retry → R4만 다시 대조 · 예외 P3 삭제 → 미확인 3
import * as K from '../kit.js';

const REQ = ['교육 대상', '일정', '강사 경력', '교육 목표', '세부 내용', '평가 방법', '예산', '장소', '교재', '사후 관리', '개인정보', '안전 관리'];
const rid = (i) => 'R' + (i + 1);
const paraOf = (s, c, i) => { const n = i + 1; if (n === 3 && s.del3) return null; if (n <= 10 || (n === 11 && c.addR11)) return 'P' + n; return null; };
function rowSt(s, c, i) {
  if (!s.linked) return 'none'; const p = paraOf(s, c, i), r = rid(i);
  if (!p) return 'gap'; if (s.recheck.includes(r)) return 'recheck'; if (p === 'P5' && s.noLoc) return 'loc';
  return s.ok.includes(r) ? 'human' : 'cand';
}
const all = (s, c) => REQ.map((_, i) => rowSt(s, c, i));
const cntSt = (s, c, ...st) => all(s, c).filter((x) => st.includes(x)).length;
const phase = (s, c) => !s.started ? 'ready' : !s.linked ? 'sorting' : s.rej ? 'rejected' : s.recheck.length ? 'failed' : cntSt(s, c, 'cand') ? 'review' : 'done';
const ST = { cand: ['근거 후보', 'ai'], human: ['사람 충족', 'ok'], gap: ['보완 필요', 'stop'], loc: ['위치 빈칸', 'stop'], recheck: ['재검토', 'bad'], none: ['연결 전', 'info'] };

export const def = {
  id: 'W-046',
  ask: '제안서를 다 쓰기 전에, 빠진 필수 항목을 먼저 알 수 있을까요?',
  hint: '“제안 요청서 등록하기”를 누르면 필수 요건 12개가 풀립니다.',
  cond0: { addR11: false },
  conds: [{ key: 'addR11', type: 'toggle', label: '초안에 R11(개인정보) 대응 문단 추가' }],
  metrics: [['reqs', '필수 요건', '개'], ['linked', '근거 연결', '개'], ['unconfirmed', '확인 필요', '개'], ['autoOk', '자동 충족', '개'], ['humanOk', '사람 판정', '개']],
  actions: [
    { key: 'start', role: 'event', label: '제안 요청서 등록하기' },
    { key: 'approve', role: 'human', label: '문단 근거 읽고 충족 판정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '판정 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '연결을 고쳐 다시 판정 올리기' },
    { key: 'fill', role: 'fix', label: 'P5 자료 위치(10쪽) 넣기' },
    { key: 'retry', role: 'fix', label: '바뀐 문단 관련 요건부터 다시 대조' },
    { key: 'again', role: 'test', label: '같은 요청서 다시 등록' },
    { key: 'missing', role: 'test', label: 'P5 자료 위치 칸 비우기' },
    { key: 'fail', role: 'test', label: '초안 2판 도착(P4 문단 바뀜)' },
    { key: 'edge', role: 'test', label: 'R3에 연결된 문단 P3 삭제' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, unrolled: false, linked: false, gapsUp: false, del3: false, noLoc: false, ver: 1, recheck: [], ok: [], rej: false, dup: 0, log: [], clock: 600 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.started && s.noLoc, retry: p === 'failed',
      again: s.started, missing: s.linked && !s.noLoc, fail: (p === 'review' || p === 'done') && s.ver === 1, edge: s.linked && !s.del3 && p !== 'rejected' })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.unrolled = true; K.log(n, '프로그램', '요청서 등록 → 필수 요건 R1~R12 기준표로', '접수', 'RFP-1'); });
      const b = K.step(a, (n) => { n.linked = true; REQ.forEach((_, i) => { const p = paraOf(n, c, i); if (p) K.log(n, 'AI', `${rid(i)} ↔ ${p} 근거 후보 제안`, '제안', rid(i)); }); });
      const z = K.step(b, (n) => { n.gapsUp = true; const g = REQ.map((_, i) => rowSt(n, c, i) === 'gap' ? rid(i) : '').filter(Boolean); K.log(n, '프로그램', `대응 문단 없음 ${g.join('·') || '0개'} → 보완표 위로 · 자동 충족 0`, g.length ? '보류' : '대조', 'RFP-1'); });
      const g = cntSt(z, c, 'gap');
      return [
        K.frame(a, '① 요청서에서 필수 요건 12개가 풀렸어요', '요건 번호마다 한 줄입니다. 아직 어느 문단도 연결되지 않았습니다.'),
        K.frame(b, `② AI가 문단 ${cntSt(b, c, 'cand', 'loc')}개를 요건 칸에 연결했어요`, 'AI의 연결은 “근거 후보”일 뿐 충족 판정이 아닙니다. 문단을 고르면 원문 구절이 열립니다.', [['p-P1', 'ai', 'P1 근거 열기', 'ai']]),
        K.frame(z, g ? `③ 빈 연결 ${g}개가 보완표 맨 위로 올라왔어요` : '③ 빈 연결이 없어요', '충족은 사람이 문단을 읽고 정합니다. 자동 충족 0개.', g ? [['gaps', 'gate', '판정 전 충족 0개', 'wait']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { REQ.forEach((_, i) => { if (rowSt(n, c, i) === 'cand') n.ok.push(rid(i)); }); K.log(n, '사람', `문단 근거 확인 → ${n.ok.length}개 충족 판정`, '승인', 'RFP-1'); }), '사람이 문단을 읽고 충족을 표시했어요', '충족 표시마다 해당 문단을 열어 볼 수 있습니다. 보완 필요 칸은 그대로입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rej = true; n.ok = []; K.log(n, '사람', '판정 반려 — 충족 표시 0', '반려', 'RFP-1'); }), '반려 — 충족 판정 0개', '연결 후보는 지우지 않고 남깁니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rej = false; K.log(n, '프로그램', '연결 다시 올림 — 이전 판정은 쓰지 않음', '대기', 'RFP-1'); }), '다시 판정 대기', '최신 연결만 다시 봅니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 요청서 재등록 → 요건 번호 같음 → 기준표 그대로', '제외', 'RFP-1'); }), '같은 요청서가 또 들어왔어요', '요건은 12개 그대로, 연결도 늘지 않습니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noLoc = true; n.ok = n.ok.filter((r) => r !== 'R5'); K.log(n, '프로그램', 'P5 자료 위치 빈칸 → R5 확인 필요', '보류', 'R5'); }), 'P5의 자료 위치가 비었어요', '어디에 근거가 있는지 모르면 후보로도 세지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noLoc = false; K.log(n, '사람', 'P5 자료 위치 10쪽 입력', '보완', 'R5'); }), 'P5 위치를 채웠어요', 'R5가 다시 근거 후보가 됩니다. 판정은 새로 받아야 합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.ver = 2; n.recheck = ['R4']; n.ok = n.ok.filter((r) => r !== 'R4'); K.log(n, '프로그램', '초안 2판 도착 · P4 문단 바뀜 → R4 연결 확정하지 않음', '재검토', 'R4'); }), '초안이 2판으로 바뀌었어요', '바뀐 P4와 이어진 R4만 재검토로 돌립니다. 나머지 판정은 그대로입니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.recheck = []; K.log(n, 'AI', 'R4 ↔ P4(2판) 다시 대조 → 근거 후보', '제안', 'R4'); }), 'R4만 2판 문단과 다시 대조했어요', '다른 요건은 다시 돌리지 않았습니다. R4 판정만 새로 받으면 됩니다.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.del3 = true; n.ok = n.ok.filter((r) => r !== 'R3'); K.log(n, '프로그램', 'P3 삭제 → R3 대응 문단 없음', '보류', 'R3'); }), 'P3를 지웠더니 R3도 빈칸이에요', 'R3를 포함해 미확인 요건이 3개가 됩니다.', [['r-R3', 'gaps', '보완표로', 'stop']])];
    return [];
  },
  facts(s, c) {
    return { reqs: s.unrolled ? 12 : 0, linked: cntSt(s, c, 'cand', 'human'), gaps: cntSt(s, c, 'gap'), unconfirmed: cntSt(s, c, 'gap', 'loc', 'recheck'), locMissing: cntSt(s, c, 'loc'), recheck: s.recheck.length,
      autoOk: 0, humanOk: cntSt(s, c, 'human'), ver: s.ver, dup: s.dup, phase: phase(s, c) };
  },
  observe(s, c) {
    const p = phase(s, c), f = def.facts(s, c);
    if (p === 'ready') return '요청서가 등록되기 전입니다.';
    if (p === 'sorting') return '요건 12개를 풀었습니다. 아직 문단 연결 전입니다.';
    if (p === 'rejected') return `반려됨. 판정 0개, 연결 후보 ${f.linked}개는 남아 있습니다.`;
    if (p === 'failed') return `초안 ${f.ver}판 — 재검토 ${f.recheck}개. 사람 판정 ${f.humanOk}개는 그대로입니다.`;
    return `근거 연결 ${f.linked}개, 확인 필요 ${f.unconfirmed}개, 자동 충족 0개, 사람 판정 ${f.humanOk}개.`;
  },
  render(s, c) {
    const p = phase(s, c), st = all(s, c);
    const para = (pid, i) => K.tag({ fid: 'p-' + pid, text: pid, sub: pid === 'P5' && s.noLoc ? '위치 빈칸' : `${i * 2 + 2}쪽${pid === 'P4' && s.ver === 2 ? ' · 2판' : ''}`, tone: pid === 'P5' && s.noLoc ? 'stop' : pid === 'P4' && s.recheck.length ? 'bad' : '' });
    const rfp = K.doc({ title: '제안 요청서', tag: '필수 12개', small: true, lines: [['범위', 'R1~R12'], ['제출', '초안 ' + s.ver + '판']] });
    const pool = REQ.map((_, i) => paraOf(s, c, i)).map((pid, i) => pid && !s.linked ? para(pid, i) : '').join('');
    const draft = K.tray('초안 문단', pool, { count: REQ.filter((_, i) => paraOf(s, c, i)).length, unit: '개', row: true, empty: s.linked ? '모두 연결됨' : '아직 없음' });
    const rowOf = (i) => ({ fid: 'r-' + rid(i), tone: ['gap', 'loc', 'recheck'].includes(st[i]) ? ST[st[i]][1] : '', cells: [`${rid(i)} ${REQ[i]}`, paraOf(s, c, i) && s.linked ? K.h(para(paraOf(s, c, i), i)) : '—', K.h(K.chip(ST[st[i]][0], ST[st[i]][1]))] });
    const up = (i) => s.gapsUp && ['gap', 'loc', 'recheck'].includes(st[i]);
    const main = s.unrolled ? K.table({ cap: '요건 기준표', cols: ['요건', '문단', '상태'], rows: REQ.map((_, i) => i).filter((i) => !up(i)).map(rowOf) }) : K.tray('요건 기준표', '', { empty: '요청서 등록 전' });
    const ev = s.linked ? K.aiBox('제안 요건 대조', K.doc({ small: true, tone: 'ai', title: 'P1 근거 열기', lines: [['요건', 'R1 교육 대상'], ['원문', '“대상은 신입 직원 30명”'], ['제안', '근거 후보(판정 아님)']], foot: '문단을 고르면 이렇게 원문 구절이 열립니다' })) : '';
    const gapT = K.table({ cap: '보완표', id: 'gaps', cols: ['요건', '문단', '사유'], empty: s.gapsUp ? '보완할 요건 0개' : '대조 전', rows: REQ.map((_, i) => i).filter(up).map(rowOf) });
    const g = K.gate({ who: '제안 책임자', state: p === 'review' ? 'wait' : p === 'rejected' ? 'no' : p === 'done' ? 'ok' : 'off', label: p === 'review' ? '문단 근거가 요건을 실제로 채우는지 판정' : p === 'failed' ? '바뀐 문단 재검토 먼저' : undefined });
    return K.cols(K.rowsOf(rfp, draft, ev), main, K.rowsOf(gapT, g, K.big('자동 충족', '0개', 'ok'), s.dup ? K.note(`같은 요청서 ${s.dup}번 더 → 기준표 하나`) : ''));
  },
  manual() { return { before: [{ n: 12, what: '요건마다 초안을 뒤져 문단 찾기' }, { n: 1, what: '빠진 요건 따로 적기' }, { n: 1, what: '보완표 만들기' }], after: [{ n: 1, what: '근거 후보를 읽고 충족 판정' }], note: '교육용 가정: 연결 후보는 AI가, 빈칸 정리는 프로그램이 합니다. 사람은 판정을 한 번에 합니다(문단을 하나씩 읽는 시간은 따로).' }; },
};
