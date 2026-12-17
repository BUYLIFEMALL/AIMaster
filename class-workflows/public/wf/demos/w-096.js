// W-096 정기 구독 갱신 점검 — 다음 주 갱신 A·B·C(월 1만·2만·3만), 사용 기록은 A·B만 → 갱신 대상 3 · 기록 미확인 1(C) · 해지·결제 0
/* 설계
 (가) 작업물과 통: 가상 달력(다음 주 12/14~12/20, 갱신일 막대 d-A·d-B·d-C) · 구독 카드 card-A·B·C(구독 목록 → 확인 목록)
     · 사용 기록 표찰 u-A·u-B(사용 기록 조회 → 카드 옆) · 확인 목록(유지 여부 칸) · 자동 해지·결제 통(항상 0)
 (나) ① 달력에 갱신일 세 곳(12/15·12/17·12/19) 막대가 켜짐
     ② u-A·u-B 가 조회 통 → 각 카드 옆으로 이동, C 옆은 “기록 없음” 빈칸
     ③ card-C 가 구독 목록 → 확인 목록 맨 위로 이동, “유지 여부: 선택 전” 칸이 열림
 (다) conds cUsage: C 최근 사용 기록 추가 → 기록 미확인 0, 갱신 대상 3 그대로
 (라) 기본 start → 대상 3·미확인 1·해지 0·결제 0 / cUsage → 미확인 0 / again(같은 주 점검 다시) → 확인 목록 1줄 / missing(B 금액 빈칸) → 주간 합계 확인 필요
     / reject → 채택 취소·해지 0 / fail(A 조회 실패)+start+approve → 조회 대기 1·미확인 1·C 유지 → retry(A만 재조회) → 조회 대기 0·C 유지 보존 / edge = fail+start
     원고 밖 숫자: 갱신일 12/15·17·19 · 최근 사용일 12/8·12/10(C 추가 시 12/9)
*/
import * as K from '../kit.js';

const SV = [{ id: 'A', fee: 10000, day: 15, used: 8 }, { id: 'B', fee: 20000, day: 17, used: 10 }, { id: 'C', fee: 30000, day: 19, used: null }];
const usedOf = (s, c, x) => x.id === 'C' ? (c.cUsage ? 9 : null) : x.used;
const feeOf = (s, x) => x.id === 'B' && s.noAmtB ? null : x.fee;
const waitOf = (s) => s.attached && s.failA ? ['A'] : [];
const noRec = (s, c) => !s.attached ? [] : SV.filter((x) => !(x.id === 'A' && s.failA) && usedOf(s, c, x) == null).map((x) => x.id);
const chkList = (s, c) => !s.listed ? [] : [...noRec(s, c), ...waitOf(s)];

export const def = {
  id: 'W-096',
  ask: '안 쓰는 프로그램이 다음 주에 또 결제된다면, 미리 알 수 있을까요?',
  hint: '“갱신 1주 전 점검 시각 되기”를 누르면 다음 주 달력이 켜집니다.',
  cond0: { cUsage: false },
  conds: [{ key: 'cUsage', type: 'toggle', label: 'C 최근 사용 기록 있음' }],
  metrics: [['renewals', '갱신 대상', '건'], ['unverified', '기록 미확인', '건'], ['queryWait', '조회 대기', '건'], ['weekTotal', '다음 주 갱신액', ''], ['cancels', '자동 해지', '건'], ['payments', '실제 결제', '건']],
  actions: [
    { key: 'start', role: 'event', label: '갱신 1주 전 점검 시각 되기' },
    { key: 'approve', role: 'human', label: (s, c) => noRec(s, c).includes('C') ? '확인 목록 검토 — C는 ‘유지’로 표시' : '점검표 검토 확인(채택)', tone: 'ok' },
    { key: 'reject', role: 'human', label: '점검표 채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '청구서 보고 B 금액 입력' },
    { key: 'retry', role: 'fix', label: '조회 실패한 A만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 주 점검 다시 실행' },
    { key: 'missing', role: 'test', label: 'B 구독료 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 점검에서 A 기록 조회 실패시키기' },
  ],
  script: ['start'],
  init() { return { run: false, attached: false, listed: false, choiceC: '-', adopt: 'none', failA: false, failNext: false, noAmtB: false, runs: 0, log: [], clock: 9 * 60 }; },
  can(s, key) {
    return ({ start: !s.run, approve: s.listed && s.adopt === 'review', reject: s.listed && s.adopt === 'review', revise: s.adopt === 'rejected', fill: s.noAmtB, retry: s.failA,
      again: s.listed, missing: s.listed && !s.noAmtB, fail: !s.run && !s.failNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.run = true; K.log(n, '프로그램', '12/14 09:00 점검 — 다음 주 갱신 A·B·C 3건 찾음', '수집', '다음 주'); });
      const b = K.step(a, (n) => { n.attached = true; if (n.failNext) { n.failNext = false; n.failA = true; K.log(n, '프로그램', 'A 사용 기록 조회 실패 → 조회 대기', '실패', 'A'); }
        for (const x of SV) if (!(x.id === 'A' && n.failA)) K.log(n, '프로그램', usedOf(n, c, x) == null ? `${x.id} 최근 사용 기록 없음 → 빈칸 그대로` : `${x.id} 최근 사용 12/${usedOf(n, c, x)} 연결`, usedOf(n, c, x) == null ? '보류' : '대조', x.id); });
      const z = K.step(b, (n) => { n.listed = true; n.adopt = 'review'; K.log(n, '프로그램', `확인 목록 ${chkList(n, c).length}줄 · 자동 해지·결제 0건`, '작성', '점검표'); });
      const nr = noRec(z, c);
      return [
        K.frame(a, '① 가상 달력이 다음 주 갱신일 세 곳을 비췄어요', '12월 15·17·19일에 A·B·C가 자동 갱신됩니다.'),
        K.frame(b, `② 카드마다 금액과 사용 기록이 붙었어요${nr.includes('C') ? ' — C는 빈칸' : ''}`, b.failA ? 'A는 조회가 실패해 “기록 없음”과 다르게 “조회 대기”로 둡니다.' : '사용 기록이 없으면 빈칸으로 둡니다. 안 썼다고 단정하지 않습니다.', SV.filter((x) => usedOf(b, c, x) != null && !(x.id === 'A' && b.failA)).map((x) => ['u-' + x.id, 'card-' + x.id, '최근 사용', 'ok'])),
        K.frame(z, nr.includes('C') ? '③ C 카드가 확인 목록 맨 위로 올라갔어요' : `③ 기록 미확인 0건${z.failA ? ' · A 조회 대기 1건' : ''}`, nr.includes('C') ? '유지 여부 선택 칸이 열렸습니다. 해지도 결제도 자동으로 하지 않습니다.' : '갱신 대상 3건은 그대로 목록에 남습니다. 해지·결제 0건.', nr.includes('C') ? [['d-C', 'card-C', '12/19 갱신', 'stop']] : []),
      ];
    }
    if (key === 'approve') { const hasC = noRec(s, c).includes('C');
      return [K.frame(K.step(s, (n) => { if (hasC) n.choiceC = '유지'; n.adopt = waitOf(n).length ? 'partial' : 'adopted'; K.log(n, '사람', hasC ? 'C 사용처 확인 → ‘유지’ 선택' + (waitOf(n).length ? ' · A는 조회 뒤 다시' : '') : '점검표 확인', '선택', '점검표'); }), hasC ? 'C는 ‘유지’로 표시됐어요' : '점검표를 채택했어요', `해지·결제는 0건입니다. 실제 갱신은 서비스 쪽에서 그대로 진행됩니다.${waitOf(s).length ? ' A 조회 대기는 남아 있습니다.' : ''}`)]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '점검표 채택 취소 — 목록·선택값 보존', '반려', '점검표'); }), '채택 취소 — 점검표는 남아 있어요', '목록과 선택값은 지우지 않습니다. 해지·결제 0건.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.adopt = 'review'; K.log(n, '프로그램', '구독·사용 기록 다시 대조 → 검토 대기', '대기', '점검표'); }), '다시 검토를 기다려요', '이전 채택은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.runs++; K.log(n, '프로그램', '같은 주(12/14~20) 점검 다시 실행 → 기존 점검표 갱신 · 줄 추가 0', '제외', '점검표'); }), '같은 주 점검이 또 돌았어요', `확인 목록은 ${chkList(s, c).length}줄 그대로입니다. 같은 갱신을 두 번 올리지 않습니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noAmtB = true; K.log(n, '프로그램', 'B 구독료 빈칸 → 주간 갱신액 확인 필요', '보류', 'B'); }), 'B 구독료가 비었어요', '빈 금액을 0원으로 더하지 않습니다. 다음 주 갱신액은 “확인 필요”.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noAmtB = false; K.log(n, '사람', 'B 청구서 확인 → 월 2만 원 입력', '보완', 'B'); }), 'B 금액을 채웠어요', '다음 주 갱신액을 다시 더했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 점검에서 A 기록 조회가 실패합니다', 'A는 기록이 없는 것이 아니라 아직 못 읽은 상태가 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.failA = false; if (n.adopt === 'partial') n.adopt = 'review'; K.log(n, '프로그램', 'A 사용 기록만 다시 조회 → 최근 사용 12/8', '복구', 'A'); K.log(n, '프로그램', `점검표 갱신 · 선택값 보존(C ${n.choiceC})`, '갱신', '점검표'); });
      return [K.frame(a, 'A만 다시 읽어 점검표를 고쳤어요', `B·C는 다시 조회하지 않았고, C에 고른 ‘${a.choiceC}’ 표시도 그대로입니다.`, [['u-A', 'card-A', '다시 읽음', 'ok']])]; }
    return [];
  },
  facts(s, c) {
    const fees = SV.map((x) => feeOf(s, x));
    return { renewals: s.run ? 3 : 0, unverified: noRec(s, c).length, queryWait: waitOf(s).length, amountBlank: s.noAmtB ? 1 : 0, weekTotal: !s.run ? '-' : fees.includes(null) ? '확인 필요' : K.won(fees.reduce((t, v) => t + v, 0)), cancels: 0, payments: 0, choiceC: s.choiceC, listRows: chkList(s, c).length, runs: s.runs,
      adopt: { none: '-', review: '검토 대기', adopted: '채택', partial: '선택 저장 · 조회 대기', rejected: '채택 취소' }[s.adopt] };
  },
  observe(s, c) { const f = def.facts(s, c); return !s.run ? '점검 전입니다.' : `갱신 대상 ${f.renewals}건, 기록 미확인 ${f.unverified}건, 조회 대기 ${f.queryWait}건. 해지·결제 0건.`; },
  render(s, c) {
    const L = chkList(s, c);
    const cal = K.timeline({ start: 14, end: 21, tick: 1, fmt: (d) => d < 21 ? `${d}일` : '', cap: '다음 주 12월 14~20일', rows: [{ label: '갱신일', bars: s.run ? SV.map((x) => ({ fid: 'd-' + x.id, from: x.day, to: x.day + 1, text: x.id, tone: L.includes(x.id) ? 'stop' : 'info' })) : [] }] });
    const card = (x) => { const u = usedOf(s, c, x), w = x.id === 'A' && s.failA && s.attached;
      return K.doc({ fid: 'card-' + x.id, title: `구독 ${x.id}`, small: true, tag: w ? '조회 대기' : L.includes(x.id) ? '기록 없음' : s.attached ? '사용 확인' : '갱신 예정', tone: w ? 'wait' : L.includes(x.id) ? 'stop' : s.attached ? 'ok' : '',
        lines: [['월 금액', feeOf(s, x) == null ? '' : K.won(x.fee), feeOf(s, x) == null ? 'miss' : ''], ['갱신일', `12/${x.day}`], ['최근 사용', !s.attached ? '-' : w ? '조회 실패' : u == null ? '' : `12/${u}`, s.attached && u == null && !w ? 'miss' : '']] })
        + (s.attached && u != null && !w ? K.tag({ fid: 'u-' + x.id, text: `사용 12/${u}`, sub: '기록', tone: 'ok' }) : ''); };
    const pend = SV.filter((x) => usedOf(s, c, x) != null && !(s.attached && !(x.id === 'A' && s.failA)));
    const src = K.tray('사용 기록 조회', pend.map((x) => { const bad = s.attached && x.id === 'A' && s.failA; return K.tag({ fid: 'u-' + x.id, text: bad ? `${x.id} 기록` : `사용 12/${usedOf(s, c, x)}`, sub: bad ? '못 읽음' : x.id + ' 기록', tone: bad ? 'stop' : '' }); }).join(''), { row: true, empty: s.attached ? '카드에 모두 붙음' : '점검 전' });
    const main = K.tray('구독 목록', SV.filter((x) => !L.includes(x.id)).map(card).join(''), { grid: true, count: SV.filter((x) => !L.includes(x.id)).length, empty: '모두 확인 목록으로' });
    const chk = K.tray('확인 목록', L.map((id) => card(SV.find((x) => x.id === id)) + (id === 'C' ? K.chip(`유지 여부: ${s.choiceC === '-' ? '선택 전' : s.choiceC}`, s.choiceC === '-' ? 'wait' : 'human') : K.chip('기록 없음과 다름 — 다시 조회', 'wait'))).join(''), { id: 'chk', count: L.length, unit: '줄', tone: L.length ? 'stop' : '', empty: s.listed ? '기록 미확인 0건' : '아직 없음' });
    const safe = K.tray('자동 해지·결제', '', { count: 0, empty: '실행 0건 — 사람이 결정' });
    const g = K.gate({ who: '구독 담당자', state: s.adopt === 'review' ? 'wait' : ['adopted', 'partial'].includes(s.adopt) ? 'ok' : s.adopt === 'rejected' ? 'no' : 'off', label: s.adopt === 'review' ? '기록 사각지대와 갱신 필요성 확인' : s.adopt === 'partial' ? 'C 선택 저장 · A 조회 대기' : undefined });
    return K.rowsOf(cal, K.cols(K.rowsOf(src, main), K.rowsOf(chk, g, safe)), s.noAmtB ? K.note('B 구독료 빈칸 — 다음 주 갱신액 확인 필요', 'stop') : s.failNext ? K.note('시험 중: 다음 점검에서 A 조회 실패', 'stop') : '');
  },
  manual() { return { before: [{ n: 3, what: '카드 명세서에서 구독 결제일 찾기' }, { n: 3, what: '서비스마다 들어가 최근 사용 확인' }, { n: 1, what: '안 쓰는 것 목록 따로 적기' }], after: [{ n: 1, what: '확인 목록을 보고 유지 여부 선택' }], note: '교육용 가정: 갱신일과 사용 기록 대조는 프로그램이 하고, 사람은 확인 목록에서 유지 여부만 정합니다. 해지·결제는 자동으로 하지 않습니다.' }; },
};
