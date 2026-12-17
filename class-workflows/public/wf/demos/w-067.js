// W-067 송장 번호와 주문 연결 — 가상 송장 30행 중 출고 번호가 맞는 29행만 연결 · 빈칸 1행은 수정함 → 승인 뒤 가상 등록 29건
// 설계
// (가) 작업물: 출고표(S-01~S-30 표찰) · 송장표(송장 칩 iv-1~iv-30 = 송장번호 T-xx → 출고 번호) · 연결된 쌍 통 · 승인 대기 묶음 · 수정함(사유 칩)
//      · 가상 등록 통(도장) · 결과 미상 통 · 실패 확인 통 · 승인 관문
// (나) ① 출고표와 송장표가 좌우로 펼쳐지고 송장 칩 iv-1~30 이 공통 번호 순서로 정렬
//      ② iv-1~29 가 “연결된 쌍” 통으로 이동(출고표 칩 S-01~29 가 “연결” 칩으로), iv-30 은 “출고 번호 빈칸” 사유와 함께 수정함으로
//      ③ 연결 29쌍이 승인 대기 묶음으로 이동, 등록 0 → approve 뒤 가상 등록 통으로 이동(도장), 수정함은 그대로
// (다) 직접 바꿔 보기: fillBlank(빈칸에 검증된 S-30) → 일치 30·보류 0 / 고유 예외 dupInv(28·29행에 같은 송장 T-28) → 충돌 2 + 누락 1 보류, 등록 27
// (라) 기본 start·approve → 일치 29·보류 1·등록 29 / again(같은 송장 파일) → 등록 29 / missing(5행 출고 번호 빈칸) → 일치 28·보류 2
//      reject → 등록 0 / start·fail·approve → 등록 26·미상 3 → lookup(송장·출고 번호 쌍으로 조회: 1건 이미 등록, 2건 실패) → retry 실패 2건만 → 29
import * as K from '../kit.js';

const N = 30, p2 = (k) => String(k).padStart(2, '0');
const rowsOf = (s, c) => Array.from({ length: N }, (_, i) => { const k = i + 1;
  return { k, fid: 'iv-' + k, tr: 'T-' + p2(c.dupInv && k === 29 ? 28 : k), ship: (k === N && !c.fillBlank) || (k === 5 && s.noRow5) ? '' : 'S-' + p2(k) }; });
const matchOf = (s, c) => {
  const rows = rowsOf(s, c), cnt = {}; rows.forEach((r) => { cnt[r.tr] = (cnt[r.tr] || 0) + 1; });
  const ok = [], held = [];
  for (const r of rows) { if (!r.ship) held.push({ ...r, why: '출고 번호 빈칸' }); else if (cnt[r.tr] > 1) held.push({ ...r, why: `송장 ${r.tr} 겹침` }); else ok.push(r); }
  return { ok, held, conflict: held.filter((r) => r.why.includes('겹침')).length };
};

export const def = {
  id: 'W-067',
  ask: '송장 30건이 왔는데, 출고 번호가 없는 한 건은 어디에 붙이면 될까요?',
  hint: '“송장 파일 받기”를 누르면 출고표와 송장표가 나란히 펼쳐집니다.',
  cond0: { fillBlank: false, dupInv: false },
  conds: [
    { key: 'fillBlank', type: 'toggle', label: '빈칸에 검증된 남은 번호 S-30 넣기' },
    { key: 'dupInv', type: 'toggle', label: '서로 다른 두 출고에 같은 송장 넣기' },
  ],
  metrics: [['matched', '일치', '건'], ['held', '보류(수정함)', '건'], ['conflict', '충돌', '건'], ['registered', '가상 등록', '건'], ['unknown', '결과 미상', '건'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '송장 파일 받기' },
    { key: 'approve', role: 'human', label: (s, c) => `연결 ${matchOf(s, c).ok.length}쌍 확인하고 등록 승인`, tone: 'ok' },
    { key: 'reject', role: 'human', label: '등록 반려', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '연결을 고쳐 다시 승인 올리기' },
    { key: 'fill', role: 'fix', label: (s) => (s.noRow5 ? '5행 출고 번호 확인해 넣기' : '“5행 비우기” 시험 뒤 — 5행 번호 다시 넣기') },   // 기본 이야기의 보류 행(30행)은 수정함에서 사람이 확인
    { key: 'lookup', role: 'fix', label: '송장·출고 번호 쌍으로 결과 조회' },
    { key: 'retry', role: 'fix', label: '실패 확인된 승인 건만 다시 등록' },
    { key: 'again', role: 'test', label: '같은 송장 파일 다시 받기' },
    { key: 'missing', role: 'test', label: '5행 출고 번호 칸 비우기' },
    { key: 'fail', role: 'test', label: '다음 등록에서 3건 응답 끊기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, noRow5: false, failNext: false, decide: 'none', reg: [], unk: [], bad: [], again: 0, log: [], clock: 900 }; },
  can(s, key, c) {
    const done = s.stage === 3, wait = done && s.decide === 'wait';
    return ({ start: s.stage === 0, approve: wait && matchOf(s, c).ok.length > 0, reject: wait, revise: s.decide === 'no', fill: s.noRow5,
      lookup: s.unk.length > 0, retry: s.bad.length > 0 && !s.unk.length, again: done, missing: wait && !s.noRow5, fail: wait && !s.failNext })[key];
  },
  apply(s, key, c) {
    const settle = (n) => { const m = matchOf(n, c); n.decide = 'wait'; K.log(n, '프로그램', `연결 ${m.ok.length}쌍 승인 대기 · 보류 ${m.held.length}행 수정함`, '대기', '송장표'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; K.log(n, '프로그램', `가상 송장 파일 ${N}행 받음 · 출고표 ${N}건과 번호순 정렬`, '접수', '송장표'); });
      const b = K.step(a, (n) => { n.stage = 2; const m = matchOf(n, c); K.log(n, '프로그램', `출고 번호 대조 → 일치 ${m.ok.length}쌍`, '대조', '송장표');
        for (const h of m.held) K.log(n, '프로그램', `${h.k}행 ${h.tr} → ${h.why}`, '보류', h.tr); });
      const z = K.step(b, (n) => { n.stage = 3; settle(n); });
      const m = matchOf(z, c);
      return [
        K.frame(a, `① 출고표와 송장표 ${N}행이 나란히 정렬됐어요`, '공통 번호인 출고 번호 순서로 줄을 맞춥니다.', [['ship', 'inv', '출고 번호로 정렬', 'info']]),
        K.frame(b, `② 일치 ${m.ok.length}쌍은 이어지고 ${m.held.length}행은 수정함으로`, m.held.map((h) => `${h.k}행: ${h.why}`).join(' · ') || '모든 행이 하나씩 맞았습니다.', [['ship', 'pairs', `${m.ok.length}쌍 연결`, 'ok']].concat(m.held.length ? [['inv', 'fix', '사유와 함께', 'stop']] : [])),
        K.frame(z, `③ ${m.ok.length}쌍이 승인을 기다려요 — 등록 0건`, '승인 전에는 바깥 시스템에 아무것도 올리지 않습니다. 수정함 행은 승인 묶음에 없습니다.', [['pairs', 'gate', '승인 대기', 'wait']]),
      ];
    }
    const send = (n, list) => { for (const k of list) { if (n.failNext && list.length - list.indexOf(k) <= 3) n.unk.push(k); else n.reg.push(k); } if (n.failNext) { n.failNext = false; K.log(n, '프로그램', `가상 등록 ${n.reg.length}건 · 응답 없음 ${n.unk.length}건`, '미상', '등록'); } else K.log(n, '프로그램', `가상 등록 ${list.length}건 (바깥 요청 0)`, '성공', '등록'); };
    if (key === 'approve') {
      const a = K.step(s, (n) => { n.decide = 'ok'; K.log(n, '사람', `연결 ${matchOf(n, c).ok.length}쌍과 수정함 확인 → 등록 승인`, '승인', '송장표'); });
      const b = K.step(a, (n) => send(n, matchOf(n, c).ok.map((r) => r.k).filter((k) => !n.reg.includes(k))));
      return [K.frame(a, '승인 — 연결된 쌍만 올려요', '수정함 행은 승인 대상이 아닙니다.'), K.frame(b, b.unk.length ? `등록 ${b.reg.length}건, ${b.unk.length}건은 결과를 몰라요` : `가상 등록 도장 ${b.reg.length}건`, b.unk.length ? '다시 보내기 전에 송장·출고 번호 쌍으로 결과부터 조회합니다.' : '보류 행은 수정함에 그대로 남습니다.', [['pairs', 'reg', '등록', b.unk.length ? 'stop' : 'ok']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.decide = 'no'; K.log(n, '사람', '등록 반려 — 올린 것 0건', '반려', '송장표'); }), '등록을 반려했어요', '연결 결과는 남지만 가상 등록은 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '고친 연결표 — 이전 승인 쓰지 않음', '대기', '송장표'); settle(n); }), '고친 연결표가 다시 승인을 기다려요', '최신 연결만 승인합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '같은 송장 파일 재수신 → 송장·출고 쌍이 모두 이미 있음', '제외', '송장표'); }), '같은 송장 파일이 또 왔어요', `같은 쌍은 다시 등록하지 않습니다. 가상 등록 ${s.reg.length}건 그대로.`)];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noRow5 = true; K.log(n, '프로그램', '5행 출고 번호 빈칸 → 수정함', '보류', 'T-05'); settle(n); }), '5행 출고 번호가 비었어요', '비슷한 번호에 붙이지 않습니다. 사유와 함께 수정함으로.', [['inv', 'fix', '번호 빈칸', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noRow5 = false; K.log(n, '사람', '5행 출고 번호 S-05 확인해 입력', '보완', 'T-05'); settle(n); }), '5행 번호를 넣어 다시 연결했어요', '다시 승인을 받습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 등록에서 3건 응답이 끊깁니다', '승인한 뒤 마지막 3건의 결과를 모르게 됩니다.')];
    if (key === 'lookup') return [K.frame(K.step(s, (n) => { const [found, ...rest] = n.unk; n.reg.push(found); n.bad = n.bad.concat(rest); n.unk = [];
      K.log(n, '프로그램', `쌍 조회: T-${p2(found)}·S-${p2(found)} 이미 등록 / ${rest.map((k) => 'T-' + p2(k)).join('·')} 실패 확인`, '조회', '등록'); }), '조회해 보니 1건은 이미 올라가 있었어요', '그 1건을 다시 보냈다면 두 번 등록될 뻔했습니다. 실패가 확인된 건만 남깁니다.', [['unk', 'reg', '이미 등록', 'ok']])];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { const list = n.bad; n.bad = []; n.reg = n.reg.concat(list); K.log(n, '프로그램', `실패 확인 ${list.length}건만 다시 등록 → 합계 ${n.reg.length}건`, '복구', '등록'); }), '실패가 확인된 건만 다시 등록했어요', '성공한 건은 건드리지 않았습니다.')];
    return [];
  },
  facts(s, c) {
    const m = matchOf(s, c), on = s.stage >= 2;
    return { rows: s.stage ? N : 0, matched: on ? m.ok.length : 0, held: on ? m.held.length : 0, conflict: on ? m.conflict : 0, registered: s.reg.length, unknown: s.unk.length, failed: s.bad.length,
      status: !s.stage ? '-' : s.stage < 3 ? '대조 중' : s.unk.length ? '결과 미상' : s.bad.length ? '실패 확인' : { wait: '승인 대기', ok: on && m.held.length ? `${s.reg.length}건 등록 · ${m.held.length}건 보류` : '등록 완료', no: '반려' }[s.decide] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.stage) return '송장 파일이 오기 전입니다.';
    return `일치 ${f.matched}건, 보류 ${f.held}건, 가상 등록 ${f.registered}건${f.unknown ? `, 결과 미상 ${f.unknown}건` : ''}.`;
  },
  render(s, c) {
    const st = s.stage, m = matchOf(s, c), okSet = new Set(m.ok.map((r) => r.k)), R = rowsOf(s, c);
    const ships = K.tray('출고표', st ? Array.from({ length: N }, (_, i) => K.tag({ text: 'S-' + p2(i + 1), tone: st >= 2 ? (okSet.has(i + 1) ? 'ok' : 'stop') : '' })).join('') : '', { id: 'ship', row: true, count: st ? N : 0, empty: '아직 없음' });
    const tagOf = (r, tone, sub) => K.tag({ fid: r.fid, text: r.tr, sub: sub || (r.ship ? '→' + r.ship : '번호 없음'), tone });
    const where = (k) => s.reg.includes(k) ? 'reg' : s.unk.includes(k) ? 'unk' : s.bad.includes(k) ? 'bad' : st === 1 ? 'inv' : okSet.has(k) ? (st === 2 ? 'pairs' : 'wait') : 'fix';
    const box = (w) => R.filter((r) => st && where(r.k) === w);
    const inv = K.tray('송장표 (가상)', box('inv').map((r) => tagOf(r)).join(''), { id: 'inv', row: true, count: st ? N : 0, unit: '행', empty: st ? '모두 대조함' : '아직 없음' });
    const pairs = K.tray(st === 3 && s.decide === 'wait' ? '승인 대기 묶음' : '연결된 쌍', box('pairs').concat(box('wait')).map((r) => tagOf(r, s.decide === 'no' ? 'bad' : st === 3 ? 'wait' : 'info')).join(''), { id: 'pairs', row: true, count: box('pairs').length + box('wait').length, unit: '쌍', empty: s.reg.length ? '등록으로 넘김' : '아직 없음' });
    const fix = K.tray('수정함', st >= 2 ? m.held.map((h) => K.doc({ fid: h.fid, small: true, title: `${h.k}행 ${h.tr}`, tag: h.why, tone: 'stop', lines: [['출고 번호', h.ship, h.ship ? '' : 'miss']] })).join('') : '', { id: 'fix', count: st >= 2 ? m.held.length : 0, unit: '행', tone: st >= 2 && m.held.length ? 'stop' : '', empty: '없음' });
    const reg = K.tray('가상 등록 · 도장', box('reg').map((r) => tagOf(r, 'ok', '등록됨')).join(''), { id: 'reg', row: true, count: s.reg.length, tone: s.reg.length ? 'ok' : '', empty: '등록 0건' });
    const unk = K.tray(s.bad.length ? '실패 확인' : '결과 미상', box('unk').concat(box('bad')).map((r) => tagOf(r, s.bad.includes(r.k) ? 'bad' : 'stop', s.bad.includes(r.k) ? '실패 확인' : '미상')).join(''), { id: 'unk', row: true, count: s.unk.length + s.bad.length, empty: '없음' });
    const g = K.gate({ who: '출고 담당자', state: st < 3 ? 'off' : { wait: 'wait', ok: 'ok', no: 'no' }[s.decide], label: s.decide === 'wait' ? '중복 송장·연결 주문 확인 뒤 승인' : undefined });
    return K.cols(K.rowsOf(ships, inv), K.rowsOf(pairs, fix), K.rowsOf(g, reg, unk, s.failNext ? K.note('시험 중: 다음 등록에서 3건 응답 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: N, what: '송장마다 출고 번호 찾아 붙이기' }, { n: 1, what: '번호 없는 송장 따로 적기' }, { n: 1, what: '택배 화면에 한 번에 올리기' }], after: [{ n: 1, what: '연결 쌍과 수정함 보고 등록 승인' }], note: '교육용 가정: 송장 30행 기준입니다. 번호 대조와 분리는 프로그램이, 등록 대상 승인은 사람이 한 번 합니다.' }; },
};
