// W-030 반복 행사 준비 일정 역산 — 오늘 10일 · 행사 24일 → 17일 · 발주 10일 전(14→7일) · 홍보 5일 전(19→12일) → 발주 3일 경과 긴급 검토 1 · 홍보 예정 1
import * as K from '../kit.js';

const TODAY = 10, OLD_EVENT = 24, STEPS = [{ id: 'od', name: '발주', lead: 10 }, { id: 'pr', name: '홍보', lead: 5 }], day = (d) => d + '일';
// 순수 계산(프로그램): 단계 날짜 = 행사일 − 준비 기간. 준비 기간이 빈칸이면 계산하지 않는다(0일 전으로 보지 않음).
// 판정: 오늘보다 앞이면 긴급 검토, 휴무일이면 조정 대기, 그 밖은 예정. 휴무 자료를 못 읽으면 판정하지 않고 초안으로 둔다.
function plan(s, c) {
  return STEPS.map((st) => { const lead = st.id === 'od' && s.noLead ? null : st.lead, was = OLD_EVENT - st.lead, d = lead == null ? null : c.eventDay - lead;
    const verdict = d == null ? 'hold' : !s.holOk ? 'draft' : d < TODAY ? 'urgent' : c.holiday12 && d === 12 ? 'holiday' : 'planned';
    return { ...st, lead, was, day: d, verdict, lateBy: d != null && d < TODAY ? TODAY - d : 0 }; });
}
const VW = { urgent: ['긴급 검토', 'bad'], holiday: ['휴무일 조정 대기', 'stop'], planned: ['예정', 'ok'], draft: ['초안 · 판정 전', 'wait'], hold: ['계산 보류', 'stop'] };
const cnt = (s, c, v) => (s.stage >= 3 ? plan(s, c).filter((x) => x.verdict === v).length : 0);
function phase(s, c) { if (!s.started) return 'ready'; if (s.stage < 3) return 'prep'; if (!s.holOk) return 'draft'; if (plan(s, c).some((x) => x.verdict === 'hold')) return 'need'; return s.adopt; }

export const def = {
  id: 'W-030',
  ask: '행사가 일주일 당겨지면, 이미 지나 버린 발주 마감은 어떻게 표시될까요?',
  hint: '“행사일 바꾸기”를 누르면 달력의 행사 표식이 움직입니다.',
  cond0: { eventDay: 17, holiday12: false },
  conds: [
    { key: 'eventDay', type: 'range', label: '바뀐 행사일', min: 15, max: 24, step: 1, unit: '일' },
    { key: 'holiday12', type: 'toggle', label: '12일을 휴무일로 지정' },
  ],
  metrics: [['orderDayText', '새 발주일', ''], ['promoDayText', '새 홍보일', ''], ['late', '지난 기한', '개'], ['urgent', '긴급 검토', '건'], ['planned', '예정', '건'], ['holWait', '휴무 조정 대기', '건']],
  actions: [
    { key: 'start', role: 'event', label: (s, c) => `행사일 바꾸기 (${OLD_EVENT}일 → ${c.eventDay}일)` },
    { key: 'approve', role: 'human', label: '지난 발주·휴무 대체 일정 정하고 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '대체 일정이 맞지 않아 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '날짜를 다시 검사해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '발주 준비 기간(10일 전) 넣기' },
    { key: 'retry', role: 'fix', label: '휴무 자료 복구 뒤 휴무·경과만 재검사' },
    { key: 'again', role: 'test', label: '같은 날짜 변경을 한 번 더 넣기' },
    { key: 'missing', role: 'test', label: '발주 준비 기간 칸 비우기' },
    { key: 'fail', role: 'test', label: '휴무일 자료를 못 읽게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, holOk: true, failNext: false, adopt: 'review', noLead: false, calcRuns: 0, checks: 0, ver: 0, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.stage >= 3 && s.noLead, retry: p === 'draft', again: s.stage >= 3, missing: p === 'review' && !s.noLead, fail: p === 'ready' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { n.checks++; const pl = plan(n, c); for (const x of pl) K.log(n, '프로그램', x.day == null ? `${x.name}: 준비 기간 빈칸 → 계산 보류` : x.verdict === 'urgent' ? `${x.name} ${day(x.day)}: 오늘(${day(TODAY)})보다 ${x.lateBy}일 지남 → 긴급 검토` : x.verdict === 'holiday' ? `${x.name} ${day(x.day)}: 휴무일 → 조정 대기` : `${x.name} ${day(x.day)}: 예정`, VW[x.verdict][0], x.id); };
    const backcalc = (n) => { n.calcRuns++; n.ver++; for (const x of plan(n, c)) K.log(n, '프로그램', x.day == null ? `${x.name}: 준비 기간 빈칸 → 역산 안 함` : `${x.name}: ${c.eventDay} − ${x.lead} = ${day(x.day)} (전 ${day(x.was)})`, x.day == null ? '보류' : '계산', `일정표 ${n.ver}판`); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `행사일 변경 접수: ${day(OLD_EVENT)} → ${day(c.eventDay)} (${OLD_EVENT - c.eventDay}일 앞당김)`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; backcalc(n); });
      const z = K.step(b, (n) => { n.stage = 3; n.holOk = !n.failNext; n.failNext = false; if (n.holOk) judge(n); else K.log(n, '프로그램', '휴무일 자료 읽기 실패 → 역산일은 초안으로 보관 · 판정 안 함', '실패'); });
      const pl = plan(z, c), ur = pl.filter((x) => x.verdict === 'urgent'), hw = pl.filter((x) => x.verdict === 'holiday'), ok = pl.filter((x) => x.verdict === 'planned');
      return [
        K.frame(a, c.eventDay === OLD_EVENT ? '① 행사일은 그대로예요' : `① 행사 표식이 ${day(OLD_EVENT)}에서 ${day(c.eventDay)}로 옮겨졌어요`, '행사일 하나가 바뀌면 거기에 매달린 준비 날짜가 전부 달라집니다.', c.eventDay === OLD_EVENT ? [] : [['ev-old', 'ev', `${OLD_EVENT - c.eventDay}일 앞당김`, 'info']]),
        K.frame(b, `② 발주는 ${day(pl[0].was)}→${day(pl[0].day)}, 홍보는 ${day(pl[1].was)}→${day(pl[1].day)}`, '행사일에서 준비 기간을 뺍니다. 사람이 달력을 세지 않고 프로그램이 같은 식으로 계산합니다.', [['ev', 'od', '10일 전', 'info'], ['ev', 'pr', '5일 전', 'info']]),
        !z.holOk ? K.frame(z, '③ 휴무일 자료를 못 읽었어요 — 역산일은 초안으로', '휴무인지 모르는 날짜를 “예정”으로 확정하지 않습니다. 계산한 날짜는 초안으로 남겨 둡니다.')
          : K.frame(z, ur.length ? `③ 오늘 선을 넘은 ${ur.map((x) => x.name).join('·')}만 긴급 검토함으로${hw.length ? `, ${hw[0].name}는 휴무 조정 대기` : ok.length ? `, ${ok.map((x) => x.name).join('·')}는 예정 칸에` : ''}` : hw.length ? `③ ${hw[0].name} ${day(hw[0].day)}은 휴무일 — 조정 대기` : '③ 지난 기한 0개 — 모두 예정 칸에', ur.length ? `${ur[0].name} ${day(ur[0].day)}은 이미 ${ur[0].lateBy}일 지났습니다. 지난 날짜를 정상 예정일처럼 적지 않고, 사람이 대체 일정을 정하게 합니다.` : hw.length ? '휴무일에 걸린 일정은 앞으로 당길지 뒤로 미룰지 사람이 정합니다.' : '새 날짜가 모두 오늘 이후입니다.', ur.length ? [['today', 'c-' + ur[0].id, `${ur[0].lateBy}일 경과`, 'stop']] : []),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'adopted'; K.log(n, '사람', `긴급 검토 ${cnt(n, c, 'urgent')}건 · 휴무 조정 ${cnt(n, c, 'holiday')}건의 대체 일정 결정 → 수정 일정표 채택`, '채택'); }), '담당자가 대체 일정을 정하고 일정표를 채택했어요', '지난 발주를 어떻게 할지와 휴무일 대체 날짜는 사람이 정했습니다. 실제 발주·홍보 발송은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '대체 일정이 맞지 않다고 판단 → 반려', '반려'); }), '반려 — 채택된 일정표 없음', '역산한 날짜와 판정은 초안으로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; judge(n); K.log(n, '프로그램', '검토 재요청', '대기'); }), '날짜를 다시 검사해 검토 대기', '반려 전 채택은 다시 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', `같은 변경(${day(c.eventDay)}) 다시 접수 → 일정표 ${n.ver}판 그대로 · 행 추가 0개`, '제외'); }), '같은 날짜 변경이 또 들어왔어요', `일정표는 2행, ${s.ver}판 그대로입니다. 날짜가 한 번 더 당겨지지 않았습니다.`)];
    if (key === 'missing') { const a = K.step(s, (n) => { n.noLead = true; n.adopt = 'review'; backcalc(n); }); return [K.frame(a, '발주 준비 기간 칸이 비었어요', '며칠 전인지 모르면 날짜를 만들지 않습니다. 행사 당일로도, 오늘로도 잡지 않고 계산을 보류합니다.')]; }
    if (key === 'fill') { const a = K.step(s, (n) => { n.noLead = false; n.adopt = 'review'; K.log(n, '사람', '발주 준비 기간 “10일 전” 입력', '보완', 'od'); backcalc(n); if (n.holOk) judge(n); }); return [K.frame(a, '준비 기간을 받아 다시 역산했어요', `발주 ${day(plan(a, c)[0].day)}. 일정표는 다시 검토받습니다.`)]; }
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 휴무일 자료를 읽지 못합니다', '행사일을 바꾸면 역산한 날짜가 어떻게 되는지 보세요.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.holOk = true; n.adopt = 'review'; K.log(n, '프로그램', `휴무일 자료 복구 · 역산은 다시 하지 않음(일정표 ${n.ver}판 유지)`, '복구'); judge(n); });
      return [K.frame(a, '휴무와 경과 여부만 다시 검사했어요', `역산은 ${a.calcRuns}번뿐입니다. 초안이던 날짜에 판정만 붙였습니다.`)]; }
    return [];
  },
  facts(s, c) {
    const pl = plan(s, c), on = s.stage >= 2, p = phase(s, c), d = (x) => (!on ? '-' : x.day == null ? '보류' : x.day);
    const t = (v) => (typeof v === 'number' ? day(v) : v);   // 위 숫자 칸용 «7일» 표기(계산값 orderDay·promoDay 는 숫자 그대로)
    return { orderDay: d(pl[0]), promoDay: d(pl[1]), orderDayText: t(d(pl[0])), promoDayText: t(d(pl[1])), late: s.stage >= 3 && s.holOk ? pl.filter((x) => x.lateBy > 0).length : 0, lateBy: s.stage >= 3 && s.holOk ? pl[0].lateBy : 0, urgent: cnt(s, c, 'urgent'), planned: cnt(s, c, 'planned'), holWait: cnt(s, c, 'holiday'), draft: cnt(s, c, 'draft'), hold: cnt(s, c, 'hold'),
      rows: on ? 2 : 0, calcRuns: s.calcRuns, ver: s.ver, phase: p, status: { ready: '-', prep: '역산 중', draft: '초안(휴무 미확인)', need: '보완 대기', review: '검토 대기', adopted: '채택', rejected: '반려' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c), u = (v) => (typeof v === 'number' ? day(v) : v);
    if (f.phase === 'ready') return `오늘은 ${day(TODAY)}, 행사는 ${day(OLD_EVENT)}로 잡혀 있습니다.`;
    if (s.stage < 2) return `행사일이 ${day(c.eventDay)}로 바뀌었습니다.`;
    return `발주 ${u(f.orderDay)}, 홍보 ${u(f.promoDay)}. 긴급 검토 ${f.urgent}건, 예정 ${f.planned}건, 휴무 조정 대기 ${f.holWait}건${f.draft ? `, 판정 전 초안 ${f.draft}건` : ''}. 일정표는 ${f.status}.`;
  },
  render(s, c) {
    const p = phase(s, c), pl = plan(s, c), ev = s.stage >= 1 ? c.eventDay : OLD_EVENT, at = (d) => ({ from: d - 1.1, to: d + 1.1 }), judged = s.stage >= 3;
    const stepBar = (x) => { const d = s.stage >= 2 ? x.day : x.was; return d == null ? [] : [{ fid: x.id, ...at(d), text: String(d), tone: judged ? VW[x.verdict][1] : '' }]; };
    const cal = K.timeline({ cap: '이번 달 준비 달력', start: 3, end: 27, tick: 3, fmt: (d) => String(d), rows: [
      { label: '오늘', bars: [{ ln: 'today', ...at(TODAY), text: String(TODAY), tone: 'wait' }, ...(c.holiday12 ? [{ ...at(12), text: '휴', tone: 'stop', dashed: true }] : [])] },
      { label: '행사', bars: [...(s.stage >= 1 && ev !== OLD_EVENT ? [{ ln: 'ev-old', ...at(OLD_EVENT), text: String(OLD_EVENT), dashed: true }] : []), { fid: 'ev', ...at(ev), text: String(ev), tone: 'ok' }] },
      ...pl.map((x) => ({ label: `${x.name} (${x.lead == null ? '? ' : x.lead}일 전)`, bars: stepBar(x) }))] });
    const card = (x) => K.tag({ fid: 'c-' + x.id, big: true, text: `${x.name} ${x.day == null ? '?' : day(x.day)}`, sub: x.verdict === 'urgent' ? `${x.lateBy}일 경과` : x.verdict === 'holiday' ? '12일 휴무' : x.verdict === 'hold' ? '준비 기간 빈칸' : x.verdict === 'draft' ? '판정 전' : `전 ${day(x.was)}`, tone: judged ? VW[x.verdict][1] : 'wait' });
    const box = (title, vs, tone, empty) => { const xs = judged ? pl.filter((x) => vs.includes(x.verdict)) : []; return K.tray(title, xs.map(card).join(''), { count: xs.length, row: true, tone: xs.length ? tone : '', empty }); };
    const draftBox = s.stage === 2 ? K.tray('역산 결과 (초안)', pl.map(card).join(''), { count: 2, row: true }) : judged && pl.some((x) => ['draft', 'hold'].includes(x.verdict)) ? box('초안 · 보류', ['draft', 'hold'], 'stop', '') : '';
    const tbl = K.table({ cap: `수정 일정표${s.ver ? ` ${s.ver}판` : ''}`, cols: ['단계', '전', '새 날짜', '판정'], empty: '아직 역산 전', rows: s.stage >= 2 ? pl.map((x) => ({ tone: judged && x.verdict !== 'planned' ? VW[x.verdict][1] : '', cells: [x.name, day(x.was), x.day == null ? '보류' : day(x.day), K.h(judged ? K.chip(VW[x.verdict][0], VW[x.verdict][1]) : K.chip('판정 전', 'wait'))] })) : [] });
    const g = K.gate({ who: '담당자', state: { ready: 'off', prep: 'off', draft: 'off', need: 'off', review: 'wait', adopted: 'ok', rejected: 'no' }[p], label: { draft: '휴무 자료가 복구되면 판정 뒤 확인', need: '준비 기간을 채운 뒤 확인', review: '지난 발주와 휴무일의 대체 일정 결정', adopted: '일정표 채택 · 실제 발주·홍보 0건', rejected: '반려 — 채택된 일정표 없음' }[p] });
    return K.rowsOf(K.cols(K.clock(`오늘 ${day(TODAY)}`, s.stage >= 1 ? `행사 ${day(OLD_EVENT)} → ${day(c.eventDay)}` : `행사 ${day(OLD_EVENT)} 예정`), K.note(s.failNext ? '시험 중: 휴무일 자료 읽기 실패' : s.dup ? `같은 변경 ${s.dup}번 더 접수 → 일정표 그대로` : c.holiday12 ? '휴무일: 12일' : '예시 휴무 없음', s.failNext ? 'stop' : 'info')), cal,
      K.cols(K.rowsOf(draftBox, box('긴급 검토함', ['urgent'], 'bad', '지난 기한 없음'), box('휴무일 조정 대기', ['holiday'], 'stop', '없음')), K.rowsOf(box('예정 칸', ['planned'], 'ok', judged ? '예정 없음' : '아직 판정 전'), tbl), g));
  },
  manual() { return { before: [{ n: 2, what: '달력에서 단계마다 날짜를 거꾸로 세기' }, { n: 2, what: '새 날짜가 지났는지·휴무인지 살피기' }, { n: 1, what: '일정표를 고쳐 쓰기' }, { n: 1, what: '지난 기한의 대체 일정 정하기' }], after: [{ n: 1, what: '지난 발주·휴무일의 대체 일정 정하고 채택' }],
    note: '교육용 가정: 역산과 경과·휴무 검사는 프로그램이 규칙으로 합니다. 사람은 지난 기한과 휴무일의 대체 일정만 한 번 정합니다.' }; },
};
