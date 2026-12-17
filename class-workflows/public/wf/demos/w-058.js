// W-058 상담 종료 후 만족도 확인 — 종료 카드 10장 → 재접수 2장은 처리 중 칸으로 → 담당자 확인·마지막 상태 조회 뒤 8장만 가상 설문 봉투로
// 설계 (규칙 사례 · AI 없음)
// (가) 작업물: 상담 카드 s01~s10(종료 기록 → 설문 발송대 → 처리 중 칸 / 보완 대기 / 가상 수신함 봉투 / 결과 미상 칸) · 담당자 관문 · 발송 이력
// (나) ① s01~s10 이 종료 기록에서 설문 발송대로 놓임
//      ② 재접수 표식이 있는 s03·s07 이 처리 중 칸으로 되돌아감(발송대 8장)
//      ③ 8장이 담당자 확인 앞에서 멈춤(확인 전 발송 0) → approve: 마지막 상태 조회 뒤 8장이 봉투가 되어 가상 수신함으로
// (다) conds: reopen(재접수 건수 0~4) — 3이면 s05 도 되돌아가 후보 7건
// (라) 기본 start→approve: 제외 2·설문 8 / 고유 예외: 같은 종료 기록 다시 가져오기 → 추가 0 / 실패: 마지막 2통 결과 미상 → lookup(s09·s10 미발송, s10 은 그새 재접수) → retry s09 만 → 7
import * as K from '../kit.js';

const IDS = Array.from({ length: 10 }, (_, i) => 's' + String(i + 1).padStart(2, '0')), REOPEN_ORDER = ['s03', 's07', 's05', 's09'], HOLD = 's10';
const reopened = (s, c) => REOPEN_ORDER.slice(0, c.reopen).concat(s.late);
const where = (s, c, id) => !s.started ? 'rec' : s.res[id] ? s.res[id] : s.stage >= 2 && reopened(s, c).includes(id) ? 'back' : s.stage >= 2 && s.noEnd && id === HOLD ? 'hold' : 'desk';
const list = (s, c, w) => IDS.filter((id) => where(s, c, id) === w);
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · sent · rejected · unknown · checked

export const def = {
  id: 'W-058',
  ask: '아직 처리 중인 고객에게 “상담은 어떠셨나요?”가 가면 어떻게 될까요?',
  hint: '“오늘 종료 기록 10건 가져오기”를 누르면 상담 카드가 발송대에 놓입니다.',
  cond0: { reopen: 2 },
  conds: [{ key: 'reopen', type: 'range', label: '다시 열린(재접수) 상담', min: 0, max: 4, step: 1, unit: '건' }],
  metrics: [['closed', '종료 기록', '건'], ['excluded', '재접수 제외', '건'], ['candidates', '발송 후보', '건'], ['sent', '가상 설문', '건'], ['unknown', '결과 미상', '건']],
  actions: [
    { key: 'start', role: 'event', label: '오늘 종료 기록 10건 가져오기' },
    { key: 'approve', role: 'human', label: '최신 종료 여부·제외 기준 확인 → 발송', tone: 'ok' },
    { key: 'reject', role: 'human', label: '발송 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '제외 기준 다시 보고 확인 올리기' },
    { key: 'fill', role: 'fix', label: 'S10 종료 시각 기록에서 넣기' },
    { key: 'lookup', role: 'fix', label: '발송 결과부터 조회' },
    { key: 'retry', role: 'fix', label: '미발송·여전히 종료인 건만 다시' },
    { key: 'again', role: 'test', label: '같은 종료 기록 다시 가져오기' },
    { key: 'missing', role: 'test', label: 'S10 종료 시각 지우기' },
    { key: 'unknown', role: 'test', label: '마지막 2통 응답 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', res: {}, late: [], noEnd: false, unkNext: false, imports: 0, log: [], clock: 18 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review' && list(s, c, 'desk').length > 0, reject: p === 'review', revise: p === 'rejected', fill: p === 'review' && s.noEnd, lookup: p === 'unknown', retry: p === 'checked',
      again: s.started, missing: p === 'review' && !s.noEnd, unknown: p === 'review' && !s.unkNext })[key];
  },
  apply(s, key, c) {
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; n.imports = 1; K.log(n, '프로그램', `상담 종료 기록 ${IDS.length}건 가져옴 · 기존 발송 0`, '접수'); });
      const b = K.step(a, (n) => { n.stage = 2; const r = reopened(n, c); K.log(n, '프로그램', r.length ? `재접수 ${r.map((x) => x.toUpperCase()).join('·')} → 처리 중으로 되돌림` : '재접수 0건', '제외'); });
      const z = K.step(b, (n) => { n.stage = 3; n.st = 'review'; K.log(n, '프로그램', `발송 후보 ${list(n, c, 'desk').length}건 · 담당자 확인 대기(발송 0)`, '대기'); });
      const r = reopened(b, c);
      return [
        K.frame(a, `① 종료된 상담 카드 ${IDS.length}장이 설문 발송대에 놓여요`, '아직 아무것도 보내지 않았습니다.'),
        K.frame(b, r.length ? `② 재접수 표식이 있는 ${r.length}장이 처리 중 칸으로 되돌아가요` : '② 되돌아갈 카드가 없어요', '다시 열린 상담은 끝난 상담이 아닙니다.', r.length ? [[r[0], 'back', '재접수', 'stop']] : []),
        K.frame(z, `③ 나머지 ${list(z, c, 'desk').length}장이 담당자 확인 앞에서 멈춰요`, '확인 전 발송은 0건입니다. 확인하면 마지막 상태를 한 번 더 조회합니다.', [['desk', 'gate', '확인 대기', 'wait']]),
      ];
    }
    if (key === 'approve') {
      const z = K.step(s, (n) => { const d = list(n, c, 'desk'); K.log(n, '사람', `최신 종료 여부·제외 기준 확인 → ${d.length}건 발송`, '승인'); K.log(n, '프로그램', `마지막 상태 조회 → ${d.length}건 여전히 종료`, '조회');
        const cut = n.unkNext ? d.slice(-2) : []; n.unkNext = false;
        for (const id of d) n.res[id] = cut.includes(id) ? 'unk' : 'sent';
        K.log(n, '프로그램', `가상 설문 ${d.length - cut.length}통 수신함 등록${cut.length ? ` · ${cut.map((x) => x.toUpperCase()).join('·')} 응답 없음` : ''}`, cut.length ? '일부 미상' : '성공'); n.st = cut.length ? 'unknown' : 'sent'; });
      return [K.frame(z, z.st === 'sent' ? `확인 뒤 ${list(z, c, 'sent').length}통만 가상 수신함으로 움직여요` : `${list(z, c, 'unk').length}통은 보냈는지 알 수 없어요`, z.st === 'sent' ? '재접수 건에는 설문이 가지 않았습니다.' : '다시 보내기 전에 발송 결과부터 조회합니다.', [['gate', 'inbox', '가상 발송', 'ok']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '발송 반려 — 후보 목록은 보관', '반려'); }), '발송 반려 — 보낸 설문 0통', '후보 카드는 발송대에 그대로 있습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.st = 'review'; K.log(n, '프로그램', `제외 기준 다시 적용 → 후보 ${list(n, c, 'desk').length}건 확인 요청`, '대기'); }), '다시 확인을 기다려요', '이전 확인은 쓰지 않습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.imports++; K.log(n, '프로그램', `같은 종료 기록 ${IDS.length}건 다시 가져옴 → 이미 있는 번호, 새 카드·추가 발송 0`, '제외'); }), '같은 종료 기록을 다시 가져왔어요', `추가 발송 0건 — 가상 설문은 ${list(s, c, 'sent').length}통 그대로입니다.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noEnd = true; K.log(n, '프로그램', 'S10 종료 시각 빈칸 → 종료 판정 보류', '보류', 'S10'); }), 'S10의 종료 시각이 비어 있어요', '끝났다고 짐작하지 않고 보완 대기 칸으로 뺍니다.', [['s10', 'hold', '보완 대기', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noEnd = false; K.log(n, '사람', 'S10 종료 시각 상담 기록에서 확인해 입력', '보완', 'S10'); }), 'S10 종료 시각을 넣었어요', '발송대로 돌아갑니다.')];
    if (key === 'unknown') return [K.frame(K.step(s, (n) => { n.unkNext = true; }), '시험: 마지막 2통의 응답이 끊깁니다', '발송하면 2통이 “결과 미상”이 됩니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { const u = list(n, c, 'unk'), late = u[u.length - 1];
      for (const id of u) n.res[id] = 'miss'; delete n.res[late]; n.late.push(late); n.st = 'checked';
      K.log(n, '프로그램', `발송 결과 조회 → ${u.map((x) => x.toUpperCase()).join('·')} 미발송 확인`, '조회'); K.log(n, '프로그램', `그사이 ${late.toUpperCase()} 재접수 → 재시도 제외`, '제외', late.toUpperCase()); }),
      '발송 결과를 조회했어요', '미발송 2통 중 1통은 그새 다시 열려 처리 중 칸으로 갑니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { const m = list(n, c, 'miss'); for (const id of m) n.res[id] = 'sent'; n.st = 'sent'; K.log(n, '프로그램', `미발송·종료 상태 ${m.map((x) => x.toUpperCase()).join('·')}만 다시 → 가상 설문 등록`, '성공'); }),
      '여전히 종료인 미발송 건만 다시 보냈어요', '이미 간 설문은 다시 보내지 않았습니다.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s), on = s.stage >= 2;
    return { closed: s.started ? IDS.length : 0, excluded: on ? IDS.filter((id) => where(s, c, id) === 'back').length : 0, hold: on ? list(s, c, 'hold').length : 0,
      candidates: on ? IDS.filter((id) => ['desk', 'sent', 'unk', 'miss'].includes(where(s, c, id))).length : 0, sent: list(s, c, 'sent').length, unknown: list(s, c, 'unk').length, imports: s.imports, phase: p };
  },
  observe(s, c) { const f = def.facts(s, c); return f.phase === 'ready' ? '종료 기록을 가져오기 전입니다.' : `종료 ${f.closed}건 중 재접수 제외 ${f.excluded}건, 후보 ${f.candidates}건, 가상 설문 ${f.sent}통${f.unknown ? `, 결과 미상 ${f.unknown}통` : ''}.`; },
  render(s, c) {
    const p = phase(s), r = reopened(s, c);
    const card = (id) => { const w = where(s, c, id), ID = id.toUpperCase();
      if (w === 'sent') return K.env({ fid: id, to: ID, sub: '가상 설문', tone: 'ok' });
      return K.tag({ fid: id, text: ID, sub: { rec: '종료', desk: s.stage >= 3 ? '확인 대기' : '종료', back: '재접수', hold: '종료 시각 빈칸', unk: '결과 미상', miss: '미발송 확인' }[w], tone: { rec: '', desk: s.stage >= 3 ? 'wait' : '', back: 'stop', hold: 'stop', unk: 'stop', miss: 'bad' }[w] }); };
    const tr = (title, w, o = {}) => K.tray(title, list(s, c, w).map(card).join(''), { row: true, count: list(s, c, w).length, ...o });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : ['sent', 'unknown', 'checked'].includes(p) ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '최신 종료 여부와 제외 기준 확인' : p === 'rejected' ? '반려 — 보낸 설문 0통' : undefined });
    const left = s.started ? tr('설문 발송대', 'desk', { id: 'desk', empty: '비어 있음' }) : K.tray('상담 종료 기록', IDS.map(card).join(''), { row: true, count: 10 });
    return K.cols(K.rowsOf(left, s.imports > 1 ? K.note(`같은 기록 ${s.imports}번 가져옴 → 카드 ${IDS.length}장 그대로`) : ''),
      K.rowsOf(tr('처리 중(재접수)', 'back', { id: 'back', tone: r.length ? 'stop' : '', empty: '없음' }), tr('보완 대기', 'hold', { id: 'hold', empty: '없음' }), tr('결과 미상 · 확인', 'unk', { empty: '없음' }) + (list(s, c, 'miss').length ? tr('미발송 확인', 'miss') : '')),
      K.rowsOf(g, tr('가상 수신함', 'sent', { id: 'inbox', tone: list(s, c, 'sent').length ? 'ok' : '', empty: '보낸 설문 없음' }), s.unkNext ? K.note('시험 중: 마지막 2통 응답 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 10, what: '종료 건마다 지금도 종료인지 열어 확인' }, { n: 1, what: '이미 보냈는지 발송 기록 뒤지기' }, { n: 8, what: '설문 문자 한 통씩 보내기' }], after: [{ n: 1, what: '제외 기준 보고 한 번에 발송 확인' }], note: '교육용 가정: 재접수·중복 대조와 마지막 상태 조회는 프로그램이 규칙으로 합니다. 사람은 묶음 확인 한 번만 합니다.' }; },
};
