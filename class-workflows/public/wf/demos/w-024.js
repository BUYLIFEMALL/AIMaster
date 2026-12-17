// W-024 월간 실적 증감 보고 — 전월 이용 80건 · 당월 100건 → 행 맞추기 → 100−80=20건, 20÷80×100=25% → AI 요약 1문장(계산표 근거) → 수치 확인 뒤 채택
import * as K from '../kit.js';

const CUR = 100, PM = '10월', CM = '11월';
// 순수 계산(프로그램): 지표·단위가 같을 때만 뺀다. 전월 빈칸은 0으로 보지 않는다. 전월이 진짜 0이면 증감률은 계산하지 않는다.
function calc(s, c) {
  const prev = s.noPrev ? null : c.prev;
  if (c.unit !== '건') return { prev, hold: 'unit', why: '단위 불일치(건 ↔ 명)' };
  if (prev == null) return { prev, hold: 'blank', why: '전월 값 빈칸' };
  const diff = CUR - prev;
  return { prev, diff, rate: prev === 0 ? null : Math.round(diff / prev * 1000) / 10 };
}
const diffWord = (d) => d > 0 ? `${d}건 증가` : d < 0 ? `${-d}건 감소` : '변동 없음';
const sentence = (r) => `이용 건수는 ${r.diff > 0 ? `전월보다 ${r.diff}건 늘었습니다` : r.diff < 0 ? `전월보다 ${-r.diff}건 줄었습니다` : '전월과 같습니다'}.${r.rate == null ? ' 전월이 0건이라 증감률은 계산하지 않았습니다.' : r.diff ? ` (${r.rate > 0 ? '증가율' : '감소율'} ${Math.abs(r.rate)}%)` : ''}`;
function phase(s, c) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; if (calc(s, c).hold) return 'hold'; if (s.sum === 'fail') return 'sumfail'; return s.adopt; }

export const def = {
  id: 'W-024',
  ask: '지난달이 0건이었다면, 이번 달 증가율은 몇 %라고 써야 할까요?',
  hint: '“월 마감하기”를 누르면 두 달 표에서 같은 지표를 나란히 놓습니다.',
  cond0: { prev: 80, unit: '건' },
  conds: [
    { key: 'prev', type: 'range', label: '전월 이용 건수', min: 0, max: 160, step: 20, unit: '건' },
    { key: 'unit', type: 'select', label: '당월 표의 단위', options: [['건', '건 (전월과 같음)'], ['명', '명 (전월과 다름)']] },
  ],
  metrics: [['prevText', '전월', ''], ['curText', '당월', ''], ['diffText', '증감량', ''], ['rateText', '증감률', ''], ['summaries', '근거 연결 요약', '문장'], ['adopt', '보고 상태', '']],
  actions: [
    { key: 'start', role: 'event', label: `${CM} 월 마감하기` },
    { key: 'approve', role: 'human', label: '집계 기준·요약 수치 확인하고 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '요약 수치가 표와 달라 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '같은 계산표로 문장만 다시 만들기' },
    { key: 'fill', role: 'fix', label: '전월 값 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '끊긴 요약 문장만 다시 만들기' },
    { key: 'again', role: 'test', label: '같은 달 마감을 한 번 더 돌리기' },
    { key: 'missing', role: 'test', label: '전월 값 칸 비우기' },
    { key: 'fail', role: 'test', label: '마감 때 요약을 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, sum: 'none', sumVer: 0, tableVer: 0, calcRuns: 0, adopt: 'review', noPrev: false, failNext: false, dup: 0, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noPrev, retry: p === 'sumfail', again: s.stage >= 3, missing: p === 'review' && !s.noPrev, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const compute = (n) => { const r = calc(n, c); n.calcRuns++; n.tableVer++;
      K.log(n, '프로그램', r.hold ? `${r.why} → 증감량·증감률 보류` : `${CUR} − ${r.prev} = ${r.diff}건${r.rate == null ? ' · 전월 0건이라 증감률 계산 안 함' : ` · ${r.diff} ÷ ${r.prev} × 100 = ${r.rate}%`}`, r.hold ? '보류' : '계산', `계산표 ${n.tableVer}판`); };
    const write = (n) => { const r = calc(n, c); if (r.hold) { n.sum = 'none'; return; } if (n.failNext) { n.failNext = false; n.sum = 'fail'; K.log(n, 'AI', '요약 문장 생성 중 끊김', '실패', `계산표 ${n.tableVer}판`); return; }
      n.sum = 'ok'; n.sumVer++; K.log(n, 'AI', `계산표 ${n.tableVer}판 수치로 요약 제안: “${sentence(r)}”`, '제안', `계산표 ${n.tableVer}판`); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `${CM} 마감 — ${PM}·${CM} 표에서 “이용” 행을 찾아 나란히 맞춤`, '대조'); if (c.unit !== '건') K.log(n, '프로그램', '단위가 다름: 건 ↔ 명', '보류'); });
      const b = K.step(a, (n) => { n.stage = 2; compute(n); });
      const z = K.step(b, (n) => { n.stage = 3; write(n); n.adopt = 'review'; if (n.sum === 'ok') K.log(n, '프로그램', '요약 1문장 검토 대기', '대기'); });
      const r = calc(z, c);
      return [
        K.frame(a, '① 두 달 표의 “이용” 행이 나란히 놓였어요', c.unit !== '건' ? '지표 이름은 같지만 단위가 다릅니다(건 ↔ 명). 이대로는 뺄 수 없습니다.' : '지표 이름과 단위가 같은 행끼리만 맞춥니다. 다른 지표는 건드리지 않습니다.', [['v-prev', 'v-cur', c.unit === '건' ? '같은 지표·같은 단위' : '단위가 다름', c.unit === '건' ? 'ok' : 'stop']]),
        K.frame(b, r.hold ? `② ${r.why} — 계산을 보류했어요` : r.rate == null ? `② ${CUR} − 0 = ${r.diff}건, 증감률은 “계산 불가”` : `② ${r.prev}과 ${CUR} 사이 ${Math.abs(r.diff)}칸 — ${r.diff} ÷ ${r.prev} × 100 = ${r.rate}%`, r.hold ? '맞지 않는 값을 억지로 빼지 않습니다. 증감량과 증감률 모두 보류합니다.' : r.rate == null ? '0으로 나눌 수 없습니다. 숫자를 지어내지 않고 “계산 불가”라고 적습니다.' : '뺄셈과 나눗셈은 프로그램이 합니다. 산식이 계산표에 그대로 남습니다.'),
        K.frame(z, r.hold ? '③ 요약 문장은 만들지 않았어요' : z.sum === 'fail' ? '③ 요약 문장이 끊겼어요 — 계산표는 그대로' : '③ AI가 계산표를 근거로 문장을 붙였어요', r.hold ? '수치가 없으니 문장도 없습니다. 원인을 고치면 다시 계산합니다.' : z.sum === 'fail' ? '확정된 계산표는 다시 만들지 않습니다. 문장만 다시 만들면 됩니다.' : 'AI는 계산하지 않습니다. 계산표의 숫자를 문장으로 옮길 뿐이고, 채택은 사람이 합니다.', z.sum === 'ok' ? [['calc', 'sum', '계산표 → 문장', 'ai']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', '두 달의 집계 기준과 요약 속 수치 확인 → 채택', '채택'); }), '담당자가 증감표와 요약을 채택했어요', '문장 속 숫자가 계산표와 같은지 사람이 확인했습니다. 실제 보고 전송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '요약 문장이 표와 다르다고 판단 → 반려', '반려'); }), '반려 — 채택된 보고 0건', '계산표와 두 달 원본 표는 그대로 남습니다.')];
    if (key === 'revise') { const a = K.step(s, (n) => { write(n); n.adopt = 'review'; }); return [K.frame(a, '같은 계산표로 문장만 다시 만들었어요', `계산표는 ${a.tableVer}판 그대로, 요약은 ${a.sumVer}번째 안입니다. 다시 사람이 확인합니다.`, [['calc', 'sum', '같은 판 수치', 'ai']])]; }
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 달·같은 입력 → 계산표 ${n.tableVer}판 그대로 · 새 행 0개`, '제외'); }), '같은 달 마감이 한 번 더 들어왔어요', `증감표는 1행, 계산은 ${s.calcRuns}번 그대로입니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noPrev = true; n.sum = 'none'; n.adopt = 'review'; compute(n); }); return [K.frame(a, '전월 값 칸이 비었어요', '빈칸을 0건으로 보지 않습니다. 0건이면 “100건 증가”가 되지만, 빈칸은 모르는 값이라 증감량도 보류합니다.')]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noPrev = false; K.log(n, '사람', `전월 이용 ${c.prev}건 확인해 입력`, '보완'); compute(n); write(n); n.adopt = 'review'; }); return [K.frame(a, '전월 값을 받아 다시 계산했어요', '새 계산표 판으로 문장도 다시 만들고, 사람 확인을 다시 받습니다.')]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 마감 때 요약 문장이 끊깁니다', '계산표가 어떻게 되는지 보세요.')];
    if (key === 'retry') { const a = K.step(s, (n) => { write(n); K.log(n, '프로그램', `계산표 ${n.tableVer}판 유지 · 다시 계산 0번`, '복구'); }); return [K.frame(a, '문장만 다시 만들었어요', `계산표는 ${a.tableVer}판 그대로, 계산은 ${a.calcRuns}번뿐입니다.`, [['calc', 'sum', '같은 판 수치', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage >= 2, p = phase(s, c);
    return { prevText: r.prev == null ? '빈칸' : r.prev + '건', curText: CUR + c.unit, diff: !on ? null : r.hold ? '보류' : r.diff, rate: !on ? null : r.hold ? '보류' : r.rate == null ? '계산 불가' : r.rate,
      diffText: !on ? '-' : r.hold ? '보류' : diffWord(r.diff), rateText: !on ? '-' : r.hold ? '보류' : r.rate == null ? '계산 불가' : r.rate + '%', summaries: s.sum === 'ok' ? 1 : 0, rows: on ? 1 : 0, tableVer: s.tableVer, calcRuns: s.calcRuns, sumVer: s.sumVer, phase: p,
      adopt: { ready: '-', prep: '계산 중', hold: '보류', sumfail: '요약 대기', review: '검토 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (f.phase === 'ready') return '월 마감 전입니다.';
    if (s.stage < 2) return '두 달 표에서 같은 지표를 맞췄습니다.';
    return `전월 ${f.prevText}, 당월 ${f.curText}. 증감량 ${f.diffText}, 증감률 ${f.rateText}, 요약 ${f.summaries}문장. 보고는 ${f.adopt}.`;
  },
  render(s, c) {
    const p = phase(s, c), r = calc(s, c), aligned = s.stage >= 1, pv = r.prev == null ? '빈칸' : r.prev + '건';
    const vp = K.tag({ fid: 'v-prev', text: pv, sub: `${PM} 이용`, tone: r.prev == null ? 'stop' : aligned ? 'ok' : '', big: true }), vc = K.tag({ fid: 'v-cur', text: CUR + c.unit, sub: `${CM} 이용`, tone: aligned ? (c.unit === '건' ? 'ok' : 'stop') : '', big: true });
    const month = (name, mine, other) => K.tray(`${name} 마감표`, (aligned ? '' : mine) + K.tag({ text: other, sub: '상담', tone: 'dim' }), { row: true, count: aligned ? 1 : 2, unit: '행' });
    const pair = aligned ? K.tray('나란히 맞춘 행 — 이용', vp + vc + K.chip(c.unit === '건' ? '지표·단위 같음' : '단위 불일치', c.unit === '건' ? 'ok' : 'stop'), { row: true, tone: c.unit === '건' ? '' : 'stop' }) : '';
    const max = Math.max(CUR, r.prev || 0, 1) * 1.1;
    const bars = s.stage >= 2 && !r.hold ? K.rowsOf(K.meter({ label: `${PM} 이용`, value: r.prev, max, unit: '건', tone: 'dim' }), K.meter({ label: `${CM} 이용`, value: CUR, max, unit: '건', mark: r.prev, markText: `전월 ${r.prev}`, tone: 'ok' })) : '';
    const sheet = s.stage >= 2 ? K.sheet({ ln: 'calc', title: '증감 계산표', tag: `${s.tableVer}판`, tone: r.hold ? 'stop' : '', rows: r.hold ? [['증감량', '보류', 'miss'], ['증감률', '보류', 'miss'], ['멈춘 이유', r.why]] : [['증감량', `${CUR} − ${r.prev} = ${r.diff}건`, 'hit'], ['증감률', r.rate == null ? '계산 불가 (전월 0건)' : `${r.diff} ÷ ${r.prev} × 100 = ${r.rate}%`, r.rate == null ? 'miss' : 'hit']], total: r.hold ? '보류' : diffWord(r.diff), totalLabel: '증감표 1행' }) : K.tray('증감 계산표', '', { empty: '아직 계산 전' });
    const ai = s.stage >= 3 && !r.hold ? K.aiBox('증감 요약 — 계산표에서 옮긴 문장', `<div data-ln="sum">${s.sum === 'fail' ? K.note('요약 끊김 — 문장만 다시 만들면 됩니다', 'bad') : s.sum === 'ok' ? K.bubble({ who: 'ai', name: `근거: 계산표 ${s.tableVer}판 · ${s.sumVer}번째 안`, text: sentence(r) }) : K.note('요약 없음', 'stop')}</div>`) : '';
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', hold: 'off', sumfail: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { hold: `${r.why || ''} — 채택할 수치 없음`, sumfail: '요약이 다시 만들어지면 확인', review: '두 달의 집계 기준과 문장 속 수치 확인', adopted: '채택 · 실제 보고 전송 0건', rejected: '반려 — 채택된 보고 0건' }[p] });
    return K.cols(K.rowsOf(month(PM, vp, '30건'), month(CM, vc, '35건'), s.dup ? K.note(`같은 마감 ${s.dup}번 더 → 증감표 1행 유지`) : ''), K.rowsOf(pair, bars, sheet), K.rowsOf(ai, g, s.failNext ? K.note('시험 중: 요약 문장 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 2, what: '두 달 표를 열어 같은 지표 찾기' }, { n: 2, what: '증감량과 증감률을 계산기로 구하기' }, { n: 1, what: '숫자를 문장으로 옮겨 쓰기' }, { n: 1, what: '문장 속 숫자 검산하기' }], after: [{ n: 1, what: '집계 기준과 요약 속 수치 확인하고 채택' }],
    note: '교육용 가정: 행 맞추기와 계산은 프로그램이, 문장 제안은 AI가 합니다. 사람은 두 달의 집계 기준이 같은지와 문장 속 숫자를 한 번 확인합니다.' }; },
};
