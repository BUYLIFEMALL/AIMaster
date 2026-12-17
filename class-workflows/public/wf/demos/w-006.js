// W-006 출석 기록 대조 — 1회차 등록 20명 · 기록 21건(05번 두 번 누름) → “회차+번호”가 같은 도장만 중복 → 출석부 20명, 중복 1건 따로 보관
import * as K from '../kit.js';

const pad = (n) => String(n).padStart(2, '0');
const ROSTER = { 1: Array.from({ length: 20 }, (_, i) => pad(i + 1)), 2: ['05'] };   // 05번은 2회차에도 등록
const LAST = { dup: { id: '05', round: 1 }, r2: { id: '05', round: 2 }, x99: { id: '99', round: 1 } };
// 순수 계산: 원기록을 순번대로 보며 회차 빈칸 → 보완 / 명단에 없음 → 미등록 / 회차+번호 같음 → 중복 / 나머지 → 유효
function sort(s) {
  const out = { valid: [], dup: [], unreg: [], hold: [], first: {} }, seen = {};
  for (const r of s.recs) { if (r.fresh) continue; const key = r.round + ':' + r.id;
    if (r.round == null) out.hold.push(r); else if (!ROSTER[r.round].includes(r.id)) out.unreg.push(r);
    else if (seen[key]) { out.dup.push(r); out.first[r.n] = seen[key]; } else { seen[key] = r.n; out.valid.push(r); } }
  return out;
}
const inRound = (v, k) => v.valid.filter((r) => r.round === k);
const status = (s) => !s.started ? '시작 전' : !s.rosterOk ? '집계 보류' : s.stage < 3 ? '대조 중' : { review: '검토 대기', adopted: '채택', rejected: '반려' }[s.adopt];

export const def = {
  id: 'W-006',
  ask: '05번이 출석을 두 번 눌렀습니다. 2회차에도 등록한 사람인데, 어느 도장을 지워야 할까요?',
  hint: '“1회차 종료”를 누르면 출석 도장 21개가 명단 위에 모입니다.',
  cond0: { last: 'dup' },
  conds: [{ key: 'last', type: 'select', label: '21번째 기록의 내용', options: [['dup', '05번 · 1회차 (두 번 누름)'], ['r2', '05번 · 2회차 (회차가 다름)'], ['x99', '99번 · 1회차 (명단에 없는 번호)']] }],
  metrics: [['records', '출석 기록', '건'], ['r1', '1회차 출석', '명'], ['r2', '2회차 출석', '명'], ['dup', '중복 보관', '건'], ['unreg', '미등록', '건'], ['status', '출석부', '']],
  actions: [
    { key: 'start', role: 'event', label: '1회차 종료 — 출석 기록 모으기' },
    { key: 'approve', role: 'human', label: '중복·미등록 번호 검토하고 출석부 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '회차 오기가 의심돼 채택 안 함', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원기록부터 다시 대조해 검토 올리기' },
    { key: 'fill', role: 'fix', label: '12번 기록의 회차 보완하기' },
    { key: 'retry', role: 'fix', label: '등록 명단을 확보해 원기록부터 재대조' },
    { key: 'again', role: 'test', label: '08번 출석 한 번 더 누르기' },
    { key: 'missing', role: 'test', label: '12번 기록의 회차 칸 비우기' },
    { key: 'fail', role: 'test', label: '등록 명단 11~20번 불러오기 실패시키기' },
  ],
  script: ['start', 'approve'],
  init(c) { return { started: false, stage: 0, rosterOk: true, failNext: false, adopt: 'none', recs: [...ROSTER[1].map((id, i) => ({ n: i + 1, id, round: 1 })), { n: 21, ...LAST[c.last] }], log: [], clock: 12 * 60 }; },
  can(s, key) {
    const on = s.stage >= 3 && s.rosterOk, v = sort(s);
    return ({ start: !s.started, approve: on && s.adopt === 'review' && !v.hold.length, reject: on && s.adopt === 'review', revise: on && s.adopt === 'rejected', fill: on && v.hold.length > 0, retry: s.started && !s.rosterOk,
      again: on && !s.recs.some((r) => r.fresh), missing: on && !v.hold.length && s.adopt !== 'adopted', fail: !s.started && !s.failNext })[key];
  },
  apply(s, key) {
    const tally = (n) => { const v = sort(n); n.stage = 3; n.adopt = 'review'; K.log(n, '프로그램', `1회차 출석부 ${inRound(v, 1).length}명${inRound(v, 2).length ? ` · 2회차 ${inRound(v, 2).length}명` : ''} 작성 → 검토 대기`, '집계'); };
    const split = (n) => { const v = sort(n); n.stage = 2; K.log(n, '프로그램', `회차+번호 대조: 유효 ${v.valid.length} · 중복 ${v.dup.length} · 미등록 ${v.unreg.length}${v.hold.length ? ` · 회차 빈칸 ${v.hold.length}` : ''}`, '대조');
      v.dup.forEach((r) => K.log(n, '프로그램', `기록 ${r.n}(${r.id}번 ${r.round}회차)은 기록 ${v.first[r.n]}과 같음 → 중복 칸에 보관`, '제외', r.id)); v.unreg.forEach((r) => K.log(n, '프로그램', `기록 ${r.n}의 ${r.id}번은 ${r.round}회차 명단에 없음 → 미등록 칸`, '보류', r.id)); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; K.log(n, '프로그램', `1회차 종료 — 출석 기록 ${n.recs.length}건 수집`, '수집'); });
      if (s.failNext) { const b = K.step(a, (n) => { n.rosterOk = false; n.failNext = false; K.log(n, '프로그램', '등록 명단 11~20번 불러오기 실패 → 집계 보류', '실패'); });
        const z = K.step(b, (n) => { n.stage = 2; K.log(n, '프로그램', '출석부 작성 안 함 — 원기록 21건은 그대로 보관', '보류'); });
        return [K.frame(a, '① 출석 도장 21개가 모였어요', '누른 순서대로 번호가 붙은 원기록입니다.'), K.frame(b, '등록 명단 절반을 불러오지 못했어요', '명단이 반쪽이면 11~20번이 전부 “미등록”으로 보입니다. 그렇게 세지 않고 집계를 멈춥니다.'), K.frame(z, '집계 보류 — 출석부는 비워 둡니다', '불러온 10명만으로 “10명 출석”이라고 쓰지 않습니다. 명단을 확보한 뒤 처음부터 다시 대조합니다.')]; }
      const b = K.step(a, split), z = K.step(b, tally), v = sort(b), d = v.dup[0], u = v.unreg[0];
      return [K.frame(a, '① 출석 도장 21개가 명단 위에 모였어요', '누른 순서대로 번호가 붙은 원기록입니다. 아직 아무것도 지우지 않았습니다.'),
        d ? K.frame(b, `② ${d.id}번 도장 두 개가 겹쳐 하나가 중복 칸으로`, `회차와 번호가 모두 같은 기록 ${v.first[d.n]}·${d.n}만 중복입니다. 지우지 않고 따로 보관합니다.`, [['s-' + v.first[d.n], 's-' + d.n, '회차·번호 같음', 'stop']])
          : u ? K.frame(b, `② ${u.id}번은 명단에 없어 미등록 칸으로`, '중복은 0건입니다. 명단에 없는 번호는 출석으로도 중복으로도 세지 않고 사람이 확인합니다.', [['s-' + u.n, 'book-1', '명단에 없음', 'stop']])
            : K.frame(b, '② 05번 도장 두 개 — 회차가 달라 둘 다 남겨요', '번호가 같아도 회차가 다르면 서로 다른 출석입니다. 중복 0건.', [['s-5', 's-21', '회차가 다름', 'ok']]),
        K.frame(z, `③ 도장 ${inRound(v, 1).length}개가 1회차 출석부에 찍혔어요`, `이름 옆에 한 사람 한 개씩.${inRound(v, 2).length ? ' 2회차 도장 1개는 2회차 출석부로 갑니다.' : ''} 담당자가 중복·미등록을 검토하면 채택됩니다.`)];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { const v = sort(n); n.adopt = 'adopted'; K.log(n, '사람', `중복 ${v.dup.length}건 · 미등록 ${v.unreg.length}건 검토 → 출석부 채택`, '채택'); }), '담당자가 출석부를 채택했어요', '원기록은 한 건도 지우지 않았습니다. 실제 시스템 등록은 0건입니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'rejected'; K.log(n, '사람', '회차 오기 의심 — 출석부 채택 안 함', '반려'); }), '채택하지 않았어요 — 출석부는 초안', '원기록과 분류 결과는 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { split(n); tally(n); }), '원기록 1번부터 다시 대조했어요', '앞서 한 검토는 다시 쓰지 않습니다. 같은 기록이면 결과도 같습니다.')];
    if (key === 'retry') {
      const a = K.step(s, (n) => { n.rosterOk = true; n.stage = 1; K.log(n, '프로그램', '1회차 등록 명단 20명 전체 확보', '조회'); });
      const b = K.step(a, (n) => { split(n); tally(n); }), v = sort(b);
      return [K.frame(a, '등록 명단 20명을 모두 확보했어요', '부분 결과를 이어 붙이지 않고 원기록 1번부터 다시 봅니다.'), K.frame(b, `원기록부터 재대조 — 1회차 ${inRound(v, 1).length}명`, `중복 ${v.dup.length}건 · 미등록 ${v.unreg.length}건. 이제 담당자 검토로 넘어갑니다.`)];
    }
    if (key === 'again') {
      const a = K.step(s, (n) => { n.recs.push({ n: n.recs.length + 1, id: '08', round: 1, fresh: true }); K.log(n, '프로그램', `기록 ${n.recs.length} 추가: 08번 1회차`, '수집', '08'); });
      const b = K.step(a, (n) => { const r = n.recs[n.recs.length - 1]; delete r.fresh; K.log(n, '프로그램', `기록 ${r.n}은 기록 8과 회차·번호 같음 → 중복 칸`, '제외', '08'); });
      return [K.frame(a, '08번이 출석을 한 번 더 눌렀어요', '기록은 한 건 늘었습니다. 출석 인원이 늘어나는지 보세요.'), K.frame(b, '중복 칸으로 — 출석 인원은 그대로', `1회차 ${inRound(sort(b), 1).length}명. 중복 보관은 ${sort(b).dup.length}건이 됩니다.`, [['s-8', 's-' + b.recs.length, '회차·번호 같음', 'stop']])];
    }
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.recs[11].round = null; n.adopt = 'review'; K.log(n, '프로그램', '기록 12(12번) 회차 빈칸 → 보완 대기 · 어느 회차에도 세지 않음', '보류', '12'); }), '12번 기록의 회차가 비었어요', '“아마 1회차겠지” 하고 넣지 않습니다. 결석으로 적지도 않고, 보완 대기로 둡니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.recs[11].round = 1; K.log(n, '사람', '기록 12의 회차 “1회차” 보완', '보완', '12'); tally(n); }), '12번 도장이 출석부로 돌아갔어요', '보완한 한 건만 다시 대조했습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 등록 명단 11~20번을 불러오지 못합니다', '회차가 끝나면 명단이 반쪽만 열립니다.')];
    return [];
  },
  facts(s) {
    const v = sort(s), on = s.stage >= 2 && s.rosterOk;
    return { records: s.started ? s.recs.length : 0, r1: s.started && !s.rosterOk ? '보류' : on ? inRound(v, 1).length : 0, r2: on ? inRound(v, 2).length : 0, dup: on ? v.dup.length : 0, unreg: on ? v.unreg.length : 0, hold: on ? v.hold.length : 0, kept: s.recs.length, status: status(s) };
  },
  observe(s) {
    const f = def.facts(s);
    if (!s.started) return '1회차가 끝나기 전입니다.';
    if (!s.rosterOk) return `출석 기록 ${f.records}건은 모였지만 등록 명단을 다 불러오지 못해 집계를 보류했습니다.`;
    if (s.stage < 2) return `출석 기록 ${f.records}건이 모였습니다.`;
    return `기록 ${f.records}건 중 1회차 출석 ${f.r1}명${f.r2 ? `, 2회차 ${f.r2}명` : ''}, 중복 ${f.dup}건, 미등록 ${f.unreg}건${f.hold ? `, 회차 빈칸 ${f.hold}건` : ''}. 출석부는 ${f.status}.`;
  },
  render(s) {
    const v = sort(s), placed = s.stage >= 3 && s.rosterOk, split = s.stage >= 2 && s.rosterOk;
    const stamp = (r, sub, tone) => K.tag({ fid: 's-' + r.n, text: r.id, sub: sub || (r.round ? r.round + '회차' : '회차 빈칸'), tone, hint: '기록 ' + r.n });
    const loose = !s.started ? [] : !split ? s.recs : s.recs.filter((r) => r.fresh || (!placed && v.valid.includes(r)));
    const colA = K.rowsOf(!s.started ? K.tray('출석 기록 파일', K.doc({ small: true, title: '출석 기록', tag: '1회차', lines: [['기록', '21건'], ['등록자', '20명']] }), { count: 21 })
      : K.tray('출석 도장 (원기록 순서)', loose.map((r) => stamp(r, '', r.fresh ? 'wait' : '')).join(''), { count: loose.length, unit: '개', row: true, empty: '모두 분류함' }),
      K.note('중복 기준: 회차와 수강생 번호가 모두 같을 때만'));
    const box = (title, arr, tone, sub, id) => K.tray(title, arr.map((r) => stamp(r, sub(r), tone)).join(''), { id, count: split ? arr.length : 0, tone: split && arr.length ? tone : '', row: true, empty: split ? '없음' : '대조 전' });
    const colB = K.rowsOf(box('중복 칸 (지우지 않고 보관)', split ? v.dup : [], 'dim', (r) => `기록 ${v.first[r.n]}과 같음`, 'dupbox'), box('미등록 칸', split ? v.unreg : [], 'stop', () => '명단에 없음', 'unreg'),
      split && (v.hold.length || s.log.some((l) => l.state === '보완')) ? box('보완 대기', v.hold, 'stop', () => '회차 빈칸') : '',
      K.gate({ who: '담당자', state: !placed ? 'off' : s.adopt === 'adopted' ? 'ok' : s.adopt === 'rejected' ? 'no' : 'wait', label: !s.rosterOk ? '집계 보류 — 검토할 출석부 없음' : !placed ? '' : s.adopt === 'adopted' ? '출석부 채택 · 실제 등록 0건(가상)' : s.adopt === 'rejected' ? '채택 안 함 — 원기록부터 다시 대조' : v.hold.length ? '회차 빈칸을 보완해야 채택 가능' : '중복·미등록·회차 오기 검토 뒤 채택' }),
      s.failNext ? K.note('시험 중: 등록 명단 11~20번을 불러오지 못합니다.', 'stop') : '');
    const book = (k) => { const ids = k === 1 && !s.rosterOk ? ROSTER[1].slice(0, 10) : ROSTER[k], here = inRound(v, k);
      return K.tray(`${k}회차 출석부`, ids.map((id) => { const r = placed && here.find((x) => x.id === id); return r ? stamp(r, '출석', 'ok') : K.tag({ text: id, sub: '도장 없음', tone: 'dim' }); }).join('') + (k === 1 && !s.rosterOk ? K.tag({ text: '11~20', sub: '명단 못 불러옴', tone: 'bad' }) : ''),
        { id: 'book-' + k, count: placed ? `${here.length} / ${ROSTER[k].length}` : `등록 ${ids.length}`, unit: '명', row: true, tone: !s.rosterOk && k === 1 ? 'bad' : placed && here.length ? 'ok' : '' }); };
    return K.cols(colA, colB, K.rowsOf(book(1), book(2)));
  },
  manual() {
    return { before: [{ n: 21, what: '출석 기록을 한 건씩 명단과 대조' }, { n: 1, what: '같은 사람이 두 번 누른 기록 찾기' }, { n: 20, what: '출석부 이름 옆에 표시' }], after: [{ n: 1, what: '중복·미등록 번호를 검토하고 출석부 채택' }],
      note: '교육용 가정: 회차와 번호 대조는 프로그램이 하고, 사람은 걸러진 기록만 보고 출석부를 채택합니다. 미등록 번호가 있으면 그 확인 횟수를 더합니다.' };
  },
};
