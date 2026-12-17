// W-070 실사 수량과 장부 대조 — 18:00 기준 품목 A 실사 18 · 장부 20 → 차이 −2 + 17:30 출고 기록 → 원인 확인 요청 1건 (장부 20 유지)
// 설계
// (가) 작업물: 실사표 칸(cnt-1~18) · 장부 칸 20 · 18:00 포개기 판(빈 칸 gap-19·gap-20) · 최근 입출고 기록(mv-1 17:30 출고) · 품목별 대조표(A·B)
//      · 조정 요청서(차이·첨부) · 장부 막대(20 고정) · 담당자 검토 관문
// (나) ① 실사 칸 cnt-1~18 이 실사표에서 18:00 포개기 판으로 이동해 장부 20칸 위에 겹침 → 19·20 칸이 gap-19·gap-20 “장부만”으로 드러남
//      ② 빈 두 칸 옆에서 최근 입출고 기록 mv-1(17:30 출고)이 “접힘”에서 펼쳐짐
//      ③ gap-19·20 과 mv-1 이 조정 요청서로 이동, 차이 −2 표시 · 장부 막대 20 그대로 → 검토 대기
// (다) 직접 바꿔 보기: count 21 → 부족 2 가 초과 1 로(gap 대신 “실사만” 칸 1) / 고유 예외 base=false(기준 시각 지움) → 차이 확정 중단·기준 확인 1건
// (라) 기본 start·approve → 차이 −2·요청 1·장부 20 / again → 요청 1 / missing(실사 수량 빈칸) → 차이 미정·장부 20 / reject → 요청 0·장부 20
//      fail(품목 A 장부 조회 실패)·start → A 미정·실패 1(B 는 대조 끝) → retry A만 18:00 기준 재조회 → −2, B 조회 1회 그대로
import * as K from '../kit.js';

const sg = (d) => (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d);
const LEDGER = 20, BASE = '18:00', B = { count: 12, ledger: 12 };
const calc = (s, c) => {
  if (!c.base) return { stop: '기준 시각 없음' };
  if (s.noCount) return { stop: '실사 수량 빈칸' };
  if (!s.aOk) return { stop: '장부 조회 실패' };
  const diff = c.count - LEDGER; return { diff, kind: diff < 0 ? '부족' : diff > 0 ? '초과' : '일치' };
};

export const def = {
  id: 'W-070',
  ask: '창고에서 센 수가 장부보다 2개 적으면, 장부를 18개로 고치면 될까요?',
  hint: '“실사표 등록”을 누르면 실사표와 장부를 같은 시각에 맞춰 포갭니다.',
  cond0: { count: 18, base: true },
  conds: [
    { key: 'count', type: 'range', label: '품목 A 실사 수량', min: 15, max: 23, step: 1, unit: '개' },
    { key: 'base', type: 'toggle', label: `실사표에 기준 시각 ${BASE} 적혀 있음` },
  ],
  metrics: [['diff', '차이(실사−장부)', '개'], ['kind', '판정', ''], ['requests', '원인 확인 요청', '건'], ['ledger', '장부', '개'], ['baseChecks', '기준 확인', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '실사표 등록' },
    { key: 'approve', role: 'human', label: '최근 이동 보고 원인 확인 요청 확정', tone: 'ok' },
    { key: 'reject', role: 'human', label: '요청서 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '요청서 고쳐 다시 올리기' },
    { key: 'fill', role: 'fix', label: '실사 수량 다시 세어 넣기' },
    { key: 'retry', role: 'fix', label: `실패한 품목 A만 ${BASE} 기준으로 재조회` },
    { key: 'again', role: 'test', label: '같은 실사표 다시 등록' },
    { key: 'missing', role: 'test', label: '실사 수량 칸 비우기' },
    { key: 'fail', role: 'test', label: '품목 A 장부 조회 실패로 만들기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, failA: false, aOk: false, qB: 0, noCount: false, decide: 'none', again: 0, log: [], clock: 1079 }; },
  can(s, key, c) {
    const done = s.stage === 3, r = calc(s, c);
    return ({ start: s.stage === 0, approve: done && !r.stop && s.decide === 'wait', reject: done && !r.stop && s.decide === 'wait', revise: s.decide === 'no', fill: s.noCount,
      retry: done && !s.aOk && c.base, again: done, missing: done && !s.noCount && s.decide !== 'ok', fail: s.stage === 0 && !s.failA })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const r = calc(n, c); n.decide = r.stop ? 'none' : 'wait';
      K.log(n, '프로그램', r.stop ? `품목 A ${r.stop} → 차이 확정 중단 · 장부 ${LEDGER} 그대로` : `품목 A 차이 ${r.diff}개(${r.kind}) · 요청서 초안 · 장부는 바꾸지 않음`, r.stop ? '보류' : '대기', '품목 A'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; n.aOk = !n.failA; if (c.base) n.qB++;
        K.log(n, '프로그램', c.base ? `실사표 ${BASE} 기준 등록 · 품목 B ${B.count}/${B.ledger} 일치` : '실사표에 기준 시각 없음', c.base ? '대조' : '보류', '실사표');
        if (c.base) K.log(n, '프로그램', n.aOk ? `품목 A 실사 ${c.count} · 장부 ${LEDGER} 포갬` : '품목 A 장부 조회 실패', n.aOk ? '대조' : '실패', '품목 A'); });
      const b = K.step(a, (n) => { n.stage = 2; if (!calc(n, c).stop) K.log(n, '프로그램', '빈 칸 옆에 최근 입출고 펼침: 17:30 출고 1건', '조회', '품목 A'); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); });
      const r = calc(z, c);
      if (r.stop) return [K.frame(a, c.base ? '① 품목 B는 맞췄는데 A 장부를 못 불러왔어요' : '① 실사표에 기준 시각이 없어요', c.base ? '실패한 품목만 따로 둡니다. 맞춘 B는 그대로입니다.' : '언제 센 수인지 모르면 장부의 어느 시점과 비교할지 정할 수 없습니다.'), K.frame(b, '② 최근 기록도 펼치지 않았어요', '비교 기준이 없으니 원인도 찾지 않습니다.'), K.frame(z, c.base ? '③ 품목 A 차이 미정 — 다시 조회 대기' : '③ 차이 확정 중단 — 기준 확인 1건', `장부는 ${LEDGER}개 그대로입니다.`)];
      const gaps = Math.max(0, -r.diff);
      return [
        K.frame(a, `① 실사 ${c.count}칸과 장부 ${LEDGER}칸을 ${BASE}에 맞춰 포갰어요`, gaps ? `장부에만 있는 칸이 ${gaps}개 드러납니다.` : r.diff ? `실사에만 있는 칸이 ${r.diff}개입니다.` : '칸이 모두 겹칩니다.', [['countT', 'overlay', `${BASE} 기준`, 'info']]),
        K.frame(b, gaps ? `② 비어 있는 ${gaps}칸에서 최근 입출고 기록을 펼쳤어요` : '② 다른 칸 옆에서 최근 입출고 기록을 펼쳤어요', '17:30 출고 1건이 기준 시각 바로 전에 있었습니다. 원인 후보입니다.', [['overlay', 'mv', '가까운 이동', 'stop']]),
        K.frame(z, `③ 차이 ${sg(r.diff)}개와 출고 기록을 요청서에 붙였어요`, `장부는 ${LEDGER}개 그대로입니다. 고칠지는 담당자가 원인을 보고 정합니다.`, [['req', 'gate', '검토 대기', 'wait'], ['req', 'ledger', '장부 그대로', 'info']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.decide = 'ok'; K.log(n, '사람', '17:30 출고·누락 여부 확인 → 원인 확인 요청 확정(장부 변경 없음)', '확인', '요청서'); }), '원인 확인 요청 1건을 확정했어요', `장부 ${LEDGER}개는 그대로입니다. 조정은 원인을 찾은 뒤 따로 합니다.`)];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '요청서 반려 — 장부 변경 없음', '반려', '요청서'); }), '요청서를 반려했어요', `요청 0건, 장부 ${LEDGER}개 그대로입니다.`)];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '고친 요청서 — 이전 검토 쓰지 않음', '대기', '요청서'); settle(n); }), '고친 요청서가 다시 검토를 기다려요', '최신 요청서만 봅니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', `같은 ${BASE} 실사표 재등록 → 기존 요청서에 묶음`, '제외', '실사표'); }), '같은 실사표가 또 등록됐어요', '같은 기준 시각·같은 품목이라 요청서를 하나 더 만들지 않습니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noCount = true; K.log(n, '프로그램', '품목 A 실사 수량 빈칸 → 0개로 보지 않음', '보류', '품목 A'); settle(n); }), '실사 수량이 비었어요', '빈칸을 0으로 치면 20개가 사라진 것처럼 보입니다. 차이 미정.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noCount = false; K.log(n, '사람', `품목 A 다시 세어 ${c.count}개 입력`, '보완', '품목 A'); settle(n); }), '실사 수량을 넣어 다시 대조했어요', '같은 기준 시각으로만 비교합니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failA = true; }), '시험: 품목 A 장부 조회가 실패합니다', '품목 B는 정상으로 조회됩니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.aOk = true; n.failA = false; K.log(n, '프로그램', `품목 A만 ${BASE} 기준 재조회 → 장부 ${LEDGER} · 실사 ${c.count}`, '복구', '품목 A'); K.log(n, '프로그램', '빈 칸 옆 최근 입출고 펼침: 17:30 출고 1건', '조회', '품목 A'); settle(n); }), `품목 A만 ${BASE} 기준으로 다시 조회했어요`, '품목 B는 다시 조회하지 않았습니다. 요청서를 갱신했습니다.', [['items', 'req', '갱신', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = calc(s, c), on = s.stage >= 1;
    return { diff: !on ? '-' : r.stop ? '미정' : r.diff, kind: !on ? '-' : r.stop ? '미정' : r.kind, requests: s.decide === 'ok' && !r.stop && r.diff ? 1 : 0, ledger: LEDGER,
      baseChecks: s.stage === 3 && !c.base ? 1 : 0, failed: on && c.base && !s.aOk ? 1 : 0, queryB: s.qB,
      status: !on ? '-' : s.stage < 3 ? '대조 중' : r.stop ? '확정 중단' : { wait: '검토 대기', ok: '요청 확정', no: '반려', none: '-' }[s.decide] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.stage) return `실사표 등록 전입니다. 장부 ${LEDGER}개.`;
    return `차이 ${f.diff}${typeof f.diff === 'number' ? '개' : ''}(${f.kind}). 원인 확인 요청 ${f.requests}건, 장부 ${LEDGER}개 유지.`;
  },
  render(s, c) {
    const st = s.stage, r = calc(s, c), ok = !r.stop, n = s.noCount ? 0 : c.count;
    const cell = (k, tone, sub) => K.tag({ fid: 'cnt-' + k, text: String(k), sub, tone });
    const lay = st >= 1 && ok;
    const countT = K.tray(`실사표 · 품목 A${c.base ? ' · ' + BASE : ' · 시각 빈칸'}`, !lay ? Array.from({ length: n }, (_, i) => cell(i + 1, '', '실사')).join('') : '', { id: 'countT', row: true, count: s.noCount ? '?' : c.count, unit: '칸', tone: st && !c.base ? 'stop' : '', empty: s.noCount ? '수량 빈칸' : '포개기 판으로' });
    const gapN = ok ? Math.max(0, -r.diff) : 0, gapTags = Array.from({ length: gapN }, (_, i) => K.tag({ fid: 'gap-' + (c.count + i + 1), text: String(c.count + i + 1), sub: '장부만', tone: 'stop' })).join('');
    const over = lay ? Array.from({ length: Math.max(c.count, LEDGER) }, (_, i) => i + 1).filter((k) => k <= c.count).map((k) => cell(k, k <= LEDGER ? 'ok' : 'wait', k <= LEDGER ? '겹침' : '실사만')).join('') + (st < 3 ? gapTags : '') : '';
    const overlay = K.tray(`${BASE} 포개기 판 · 장부 ${LEDGER}칸 위`, over, { id: 'overlay', row: true, empty: st && !ok ? r.stop + ' — 포개지 않음' : '아직 등록 전' });
    const items = K.table({ cap: '품목별 대조', id: 'items', cols: ['품목', '실사', '장부', '상태'], empty: '아직 없음', rows: st && c.base ? [{ tone: ok ? '' : 'bad', cells: ['A', s.noCount ? '빈칸' : c.count, s.aOk ? LEDGER : '?', ok ? r.kind : r.stop] }, { cells: ['B', B.count, B.ledger, '일치'] }] : [] });
    const mvDoc = K.doc({ fid: 'mv-1', small: true, title: '17:30 출고 O-17', tag: '최근 이동', tone: 'stop', lines: [['품목', 'A'], ['수량', '2개'], ['기준 시각 전', '30분']] });
    const mv = K.tray('최근 입출고 기록', st === 2 && ok ? mvDoc : st < 2 || !ok ? K.note('접힘 — 차이가 생기면 펼침') : '', { id: 'mv', empty: '요청서에 붙임' });
    const req = K.tray('조정 요청서', st === 3 && ok ? K.sheet({ title: '원인 확인 요청 · 품목 A', tag: { wait: '검토 대기', ok: '확정', no: '반려', none: '' }[s.decide], tone: s.decide === 'ok' ? 'ok' : s.decide === 'no' ? 'bad' : 'wait', rows: [['기준 시각', BASE], ['실사 / 장부', `${c.count} / ${LEDGER}`], ['판정', r.kind]], total: `${sg(r.diff)}개`, totalLabel: '차이' }) + gapTags + (r.diff ? mvDoc : '') : st === 3 && !c.base ? K.note('기준 시각 확인 요청 1건 — 차이 확정 중단', 'stop') : '', { id: 'req', row: false, empty: st === 3 ? '차이 미정 — 요청서 없음' : '아직 없음' });
    const ledger = K.meter({ id: 'ledger', label: '재고 장부 · 품목 A', value: LEDGER, max: 23, unit: '개', text: `${LEDGER}개 (그대로)` });
    const g = K.gate({ who: '창고 담당자', state: st < 3 || !ok ? 'off' : { wait: 'wait', ok: 'ok', no: 'no', none: 'off' }[s.decide], label: s.decide === 'wait' ? '최근 이동·누락 보고 조정 판단' : s.decide === 'ok' ? '요청 확정 — 장부 수정은 원인 확인 뒤' : undefined });
    return K.cols(K.rowsOf(countT, overlay), K.rowsOf(items, mv), K.rowsOf(req, ledger, g, s.failA && !st ? K.note('시험 중: 품목 A 장부 조회 실패', 'stop') : ''));
  },
  manual() { return { before: [{ n: 2, what: '품목마다 장부 수량 찾기' }, { n: 2, what: '실사표와 한 줄씩 비교' }, { n: 1, what: '입출고 내역 뒤져 원인 찾기' }, { n: 1, what: '조정 요청서 새로 쓰기' }], after: [{ n: 1, what: '최근 이동 보고 원인 확인 요청 확정' }], note: '교육용 가정: 품목 2개 기준입니다. 같은 시각 비교와 기록 찾기는 프로그램이, 원인 판단은 사람이 합니다.' }; },
};
