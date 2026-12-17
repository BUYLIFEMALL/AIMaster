// W-036 참여 실인원과 연인원 집계 — 주민 A·B·C가 1회·2회 모두 참석(출석표 6행) → 실인원 3명 · 연인원 6명. 같은 회차 반복만 접고 다른 회차는 그대로 센다.
import * as K from '../kit.js';

const PEOPLE = ['A', 'B', 'C'];
// 원본 출석표(가상): 행 번호·회차·주민. 조건으로 2회 C 결석, 1회 A 한 번 더 찍힘이 바뀐다.
function rows(s, c) {
  const r = [{ round: 1, who: 'A' }, { round: 1, who: 'B' }, { round: 1, who: 'C' }];
  if (c.dupA) r.push({ round: 1, who: 'A' });
  r.push({ round: 2, who: 'A' }, { round: 2, who: s.noIdB2 ? null : 'B' });
  if (c.c2) r.push({ round: 2, who: 'C' });
  return r.map((x, i) => ({ ...x, n: i + 1 }));
}
// 순수 계산(프로그램): 기준 = 주민 번호 + 회차. 집계 기간 밖 회차는 따로, 번호가 빈 행은 보류, 같은 회차 같은 주민 반복만 제외.
// 연인원 = 남은 유효 출석 수, 실인원 = 유효 출석에 나온 서로 다른 주민 수.
function calc(s, c) {
  const all = rows(s, c), seen = {}, valid = [], excl = [], hold = [], out = [], first = {};
  for (const r of all) {
    if (!s.fileOk && r.round === 2) continue;
    if (c.period === 'r2' && r.round !== 2) { out.push(r); continue; }
    if (r.who == null) { hold.push(r); continue; }
    const k = r.round + ':' + r.who;
    if (seen[k]) { excl.push(r); first[r.n] = seen[k]; } else { seen[k] = r.n; valid.push(r); }
  }
  return { all, valid, excl, hold, out, first, uniq: [...new Set(valid.map((r) => r.who))] };
}
const phase = (s, c) => (!s.started ? 'ready' : s.stage < 3 ? 'prep' : !s.fileOk ? 'lost' : s.adopt);
const RW = { 1: '1회', 2: '2회' };

export const def = {
  id: 'W-036',
  ask: '같은 주민이 두 번 왔으면, 실적은 한 명일까요, 두 명일까요?',
  hint: '“사업 마감 집계”를 누르면 회차별 출석 도장이 출석표에 찍힙니다.',
  cond0: { c2: true, dupA: false, period: 'all' },
  conds: [
    { key: 'c2', type: 'toggle', label: '2회에 주민 C 참석' },
    { key: 'dupA', type: 'toggle', label: '1회 A 도장이 한 번 더 찍힘' },
    { key: 'period', type: 'select', label: '집계 기간', options: [['all', '1회~2회 전체'], ['r2', '2회만']] },
  ],
  metrics: [['rows', '원본 행', '행'], ['excluded', '같은 회차 반복 제외', '행'], ['unique', '실인원', '명'], ['total', '연인원', '명'], ['hold', '식별 보류', '행'], ['status', '실적표', '']],
  actions: [
    { key: 'start', role: 'event', label: '사업 마감 — 회차별 출석 모으기' },
    { key: 'approve', role: 'human', label: '집계 기간·주민 식별 기준 확정하고 실적표 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '식별 기준이 맞지 않아 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '기준을 다시 맞춰 집계 올리기' },
    { key: 'fill', role: 'fix', label: '2회 6행의 주민 번호(B) 보완' },
    { key: 'retry', role: 'fix', label: '2회 출석 파일 복구 뒤 두 수치 다시 산출' },
    { key: 'again', role: 'test', label: '같은 출석표 파일을 한 번 더 올리기' },
    { key: 'missing', role: 'test', label: '2회 B 행의 주민 번호 비우기' },
    { key: 'fail', role: 'test', label: '2회 출석 파일이 빠지게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, adopt: 'review', noIdB2: false, fileOk: true, failNext: false, restored: 0, dup: 0, log: [], clock: 17 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review' && !s.noIdB2, reject: p === 'review', revise: p === 'rejected', fill: p === 'review' && s.noIdB2, retry: p === 'lost',
      again: s.stage >= 3, missing: p === 'review' && !s.noIdB2, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const count = (n) => { const r = calc(n, c); K.log(n, '프로그램', `기준 “주민 번호+회차”: 유효 ${r.valid.length} · 제외 ${r.excl.length}${r.hold.length ? ` · 보류 ${r.hold.length}` : ''}${r.out.length ? ` · 기간 밖 ${r.out.length}` : ''} → 실인원 ${r.uniq.length}명 · 연인원 ${r.valid.length}명`, '집계'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.fileOk = !n.failNext; n.failNext = false; K.log(n, '프로그램', `회차 출석 파일 ${n.fileOk ? 2 : 1}개 모음 · 원본 ${rows(n, c).filter((r) => n.fileOk || r.round === 1).length}행`, '수집'); if (!n.fileOk) K.log(n, '프로그램', '2회 출석 파일 없음 → 집계 중으로 둠', '실패', '2회'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = calc(n, c); r.excl.forEach((x) => K.log(n, '프로그램', `${x.n}행(${RW[x.round]} ${x.who})은 ${r.first[x.n]}행과 같은 회차·주민 → 접음`, '제외', x.who)); K.log(n, '프로그램', '다른 회차의 같은 주민은 잇기만 하고 지우지 않음', '연결'); });
      const z = K.step(b, (n) => { n.stage = 3; if (n.fileOk) count(n); });
      const r = calc(b, c), links = PEOPLE.map((p) => { const xs = r.valid.filter((x) => x.who === p); return xs.length > 1 ? ['s-' + xs[0].n, 's-' + xs[1].n, '', 'ok'] : null; }).filter(Boolean);
      return [
        K.frame(a, `① 회차별 도장이 출석표 ${a.fileOk ? '두' : '한'} 줄에 찍혔어요`, a.fileOk ? `원본 ${rows(a, c).length}행입니다. 아직 아무것도 지우지 않았습니다.` : '2회 파일이 빠졌습니다. 1회만으로 실적을 내지 않습니다.'),
        K.frame(b, r.excl.length ? `② 같은 주민의 두 회차는 세로로 잇고, 같은 회차 반복 ${r.excl.length}개만 접었어요` : '② 같은 주민의 두 회차 도장을 세로로 이었어요', '다른 회차 참여는 중복이 아닙니다. 회차와 주민이 모두 같을 때만 접습니다.', r.excl.length ? links.concat([['s-' + r.first[r.excl[0].n], 's-' + r.excl[0].n, '같은 회차', 'stop']]) : links),
        !z.fileOk ? K.frame(z, '③ 집계 중 — 2회 파일을 기다려요', '실인원과 연인원을 둘 다 비워 둡니다. 한쪽만 내지 않습니다.') : K.frame(z, `③ 주민 카드 ${calc(z, c).uniq.length}개와 도장 ${calc(z, c).valid.length}개가 각 칸으로`, `실인원 ${calc(z, c).uniq.length}명, 연인원 ${calc(z, c).valid.length}명. 담당자가 집계 기간과 식별 기준을 확정합니다.`),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { const r = calc(n, c); n.adopt = 'adopted'; K.log(n, '사람', `집계 기간 ${c.period === 'all' ? '1~2회' : '2회'} · 식별 기준 “주민 번호+회차” 확정 → 실인원 ${r.uniq.length}명 · 연인원 ${r.valid.length}명 채택`, '채택'); }), '담당자가 기준을 확정하고 실적표를 채택했어요', '원본 출석표는 한 행도 지우지 않았습니다. 실제 실적 제출은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '식별 기준이 맞지 않음 → 채택 안 함', '반려'); }), '채택 안 함 — 실적표는 초안', '원본과 집계 결과는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; count(n); }), '기준을 다시 맞춰 집계했어요', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 출석 파일 재업로드 → 파일 번호가 같아 행 추가 0', '제외'); }), '같은 출석표가 또 올라왔어요', `원본 ${rows(s, c).length}행, 연인원 ${calc(s, c).valid.length}명 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noIdB2 = true; count(n); }), '2회 B 행의 주민 번호가 비었어요', '누구인지 모르면 실인원에도 연인원에도 넣지 않습니다. 식별 보류로 둡니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noIdB2 = false; K.log(n, '사람', '2회 6행 주민 번호 “B” 확인해 입력', '보완', 'B'); count(n); }), '주민 B를 확인해 다시 셌어요', '보완한 한 행만 다시 대조했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 2회 출석 파일이 빠집니다', '사업을 마감하면 1회 파일만 들어옵니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.fileOk = true; n.restored++; K.log(n, '프로그램', '2회 출석 파일 복구 → 실인원·연인원 처음부터 다시 산출', '복구', '2회'); count(n); }), '2회 파일을 복구해 두 수치를 다시 냈어요', '1회만으로 낸 숫자를 이어 붙이지 않고 전체를 다시 셌습니다.')];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), done = s.stage >= 3, p = phase(s, c), wait = done && !s.fileOk;
    return { rows: s.started ? r.all.filter((x) => s.fileOk || x.round === 1).length : 0, excluded: s.stage >= 2 ? r.excl.length : 0, unique: wait ? '집계 중' : done ? r.uniq.length : 0, total: wait ? '집계 중' : done ? r.valid.length : 0,
      hold: done ? r.hold.length : 0, outPeriod: done ? r.out.length : 0, restored: s.restored, phase: p, status: { ready: '-', prep: '대조 중', lost: '집계 중', review: s.noIdB2 ? '보완 대기' : '확인 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '사업 마감 전입니다.';
    return `원본 ${f.rows}행 중 같은 회차 반복 제외 ${f.excluded}행. 실인원 ${f.unique}${typeof f.unique === 'number' ? '명' : ''}, 연인원 ${f.total}${typeof f.total === 'number' ? '명' : ''}. 실적표는 ${f.status}.`;
  },
  render(s, c) {
    const r = calc(s, c), p = phase(s, c), done = s.stage >= 3 && s.fileOk, folded = s.stage >= 2;
    const stamp = (x, tone, sub) => K.tag({ fid: 's-' + x.n, text: x.who || '?', sub: sub || `${x.n}행`, tone });
    const inSheet = (k) => (s.started ? r.all.filter((x) => x.round === k && (s.fileOk || k === 1)) : []).filter((x) => !(done && r.valid.includes(x)) && !(folded && r.excl.includes(x)));
    const sheet = (k) => K.tray(`${RW[k]} 출석표`, inSheet(k).map((x) => stamp(x, x.who == null ? 'stop' : r.out.includes(x) && done ? 'dim' : '', x.who == null ? '번호 빈칸' : r.out.includes(x) && done ? '기간 밖' : '')).join('') + (k === 2 && s.started && !s.fileOk ? K.tag({ text: '2회', sub: '파일 없음', tone: 'bad' }) : ''),
      { count: s.started ? r.all.filter((x) => x.round === k).length : 0, unit: '행', row: true, tone: k === 2 && s.started && !s.fileOk ? 'bad' : '', empty: s.started ? '모두 집계 칸으로' : '마감 전' });
    const fold = K.tray('접힌 도장 (같은 회차 반복)', folded ? r.excl.map((x) => stamp(x, 'dim', `${r.first[x.n]}행과 같음`)).join('') : '', { count: folded ? r.excl.length : 0, unit: '행', row: true, empty: '없음' });
    const uniq = K.tray('실인원 칸 (서로 다른 주민)', done ? r.uniq.map((w) => K.tag({ fid: 'p-' + w, text: '주민 ' + w, sub: `${r.valid.filter((x) => x.who === w).length}회 참여`, tone: p === 'adopted' ? 'ok' : 'wait', big: true })).join('') : '', { count: done ? r.uniq.length : 0, unit: '명', row: true, tone: done ? 'ok' : '', empty: '아직 집계 전' });
    const tot = K.tray('연인원 칸 (유효 출석)', done ? r.valid.map((x) => stamp(x, p === 'adopted' ? 'ok' : 'wait', RW[x.round])).join('') : '', { count: done ? r.valid.length : 0, unit: '명', row: true, tone: done ? 'ok' : '', empty: '아직 집계 전' });
    const g = K.gate({ who: '사업 담당자', state: { ready: 'off', prep: 'off', lost: 'off', review: s.noIdB2 ? 'off' : 'wait', adopted: 'ok', rejected: 'no' }[p], label: { lost: '2회 파일 복구 뒤 확정', review: s.noIdB2 ? '주민 번호를 채운 뒤 확정' : '집계 기간·주민 식별 기준 확정', adopted: '실적표 채택 · 실제 제출 0건', rejected: '채택 안 함 — 초안 보존' }[p] });
    return K.rowsOf(K.cols(K.big('기준', '주민 번호 + 회차'), K.big('집계 기간', c.period === 'all' ? '1회~2회' : '2회만')),
      K.cols(K.rowsOf(sheet(1), sheet(2)), K.rowsOf(uniq, tot), K.rowsOf(fold, g, s.failNext ? K.note('시험 중: 2회 파일이 빠집니다', 'stop') : s.dup ? K.note(`같은 파일 ${s.dup}번 더 → 행 그대로`) : K.note('다른 회차의 같은 주민은 중복이 아닙니다'))));
  },
  manual(c) { const n = 6 + (c.dupA ? 1 : 0); return { before: [{ n, what: '출석표 행마다 주민 이름 확인' }, { n: 3, what: '주민별로 몇 번 왔는지 세기' }, { n: 1, what: '같은 회차 두 번 찍힌 행 찾기' }, { n: 2, what: '실인원·연인원 따로 적기' }], after: [{ n: 1, what: '집계 기간·식별 기준 확정하고 실적표 채택' }],
    note: '교육용 가정: 회차·주민 대조와 두 수치 계산은 프로그램이 합니다. 사람은 기준을 한 번 확정합니다.' }; },
};
