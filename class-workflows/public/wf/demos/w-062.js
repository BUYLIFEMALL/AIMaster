// W-062 여러 판매처 주문 취합 — 판매처 가·나 파일의 17번 주문 2행 → 열·옵션 변환(파랑·BL → B) → 통합 주문표 2행(중복 제외 0)
// 설계
// (가) 작업물: 판매처 가 파일 표(주문번호·옵션·수량) · 판매처 나 파일 표(옵션·수량·주문No, 열 순서 다름) · 공통 코드표 · 변환대(공통 열 순서)
//      · 통합 주문표(판매처 꼬리표+주문+코드) · 확인 대기 목록(원래 값 보존) · 중복 제외 칸 · 파일별 처리 기록
// (나) ① 두 파일이 좌우에 펼쳐짐: 행 r-ga 는 가 파일, r-na 는 나 파일 안에 있음
//      ② r-ga·r-na 가 원본 표(흐리게 남음)에서 변환대로 이동, 옵션 칸이 “파랑→B”, “BL→B”로 바뀜
//      ③ 두 행이 통합 주문표로 이동, 같은 17번 옆에 “판매처 가”, “판매처 나” 꼬리표 → 검토 대기
// (다) 직접 바꿔 보기: dupB(나 파일 한 번 더) 켜면 r-na-d1 이 “판매처+주문+품목행” 키로 중복 제외 칸에 감 → 통합 2행 유지
//      고유 예외: naOpt=Z(미등록) → 통합 1행 + 원래 값 Z 를 가진 확인 대기 1행
// (라) 기본 start·approve → 원본 2·통합 2·중복 제외 0 / dupB → 3·2·1 / again → 중복 제외 1 / missing(나 주문번호 빈칸) → 통합 1·확인 대기 1
//      reject → 채택 0(통합표 초안 보존) / fail(나 파일 읽기 실패)·start → 통합 1·실패 1 → retry 나 파일만 다시 변환 → 2, 가 변환 1회 그대로
import * as K from '../kit.js';

const MAP = { 파랑: 'B', BL: 'B' };
const listOf = (s, c) => {
  const out = []; if (s.stage < 1) return out;
  out.push({ fid: 'r-ga', ch: '가', no: '17', raw: '파랑' });
  if (!s.naRead) return out;
  const no = s.noNo ? '' : '17';
  out.push({ fid: 'r-na', ch: '나', no, raw: c.naOpt });
  const d = (c.dupB ? 1 : 0) + s.again;
  for (let i = 1; i <= d; i++) out.push({ fid: 'r-na-d' + i, ch: '나', no, raw: c.naOpt, copy: true });
  return out;
};
const sortOf = (s, c) => {                    // 판매처+주문번호+품목행을 함께 본다
  const seen = new Set(), r = { merged: [], dup: [], pend: [] };
  for (const x of listOf(s, c)) {
    const key = `${x.ch}|${x.no}|1`;
    if (x.copy && (seen.has(key) || !x.no)) { r.dup.push(x); continue; }
    if (!x.no) { r.pend.push({ ...x, why: '주문번호 빈칸' }); continue; }
    if (seen.has(key)) { r.dup.push(x); continue; }
    seen.add(key);
    if (!MAP[x.raw]) { r.pend.push({ ...x, why: `미등록 옵션 ${x.raw}` }); continue; }
    r.merged.push({ ...x, code: MAP[x.raw] });
  }
  return r;
};

export const def = {
  id: 'W-062',
  ask: '두 판매처에 똑같이 17번 주문이 있으면, 하나를 중복으로 지워도 될까요?',
  hint: '“주문 파일 두 개 등록”을 누르면 판매처 가·나의 파일이 펼쳐집니다.',
  cond0: { dupB: false, naOpt: 'BL' },
  conds: [
    { key: 'dupB', type: 'toggle', label: '판매처 나 파일을 한 번 더 넣기' },
    { key: 'naOpt', type: 'select', label: '판매처 나의 옵션 값', options: [['BL', 'BL (코드표에 있음)'], ['Z', 'Z (코드표에 없음)']] },
  ],
  metrics: [['rows', '읽은 행', '행'], ['merged', '통합 주문표', '행'], ['dupOut', '중복 제외', '행'], ['pending', '확인 대기', '행'], ['failed', '읽기 실패', '파일'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '주문 파일 두 개 등록' },
    { key: 'approve', role: 'human', label: '통합표·확인 대기 검토하고 결과 채택', tone: 'ok' },
    { key: 'reject', role: 'human', label: '채택 취소', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '대응표를 고쳐 다시 검토 올리기' },
    { key: 'fill', role: 'fix', label: '판매처 나에 주문번호 확인해 넣기' },
    { key: 'retry', role: 'fix', label: '실패한 나 파일만 다시 변환' },
    { key: 'again', role: 'test', label: '같은 판매처 나 파일 다시 올리기' },
    { key: 'missing', role: 'test', label: '판매처 나 주문번호 칸 비우기' },
    { key: 'fail', role: 'test', label: '판매처 나 파일 읽기 실패로 만들기' },
  ],
  script: ['start', 'approve'],
  init() { return { stage: 0, failNa: false, naRead: false, noNo: false, again: 0, adopt: 'none', conv: { ga: 0, na: 0 }, log: [], clock: 540 }; },
  can(s, key, c) {
    const done = s.stage === 3, r = sortOf(s, c);
    return ({ start: s.stage === 0, approve: done && s.adopt === 'wait' && r.merged.length > 0, reject: done && s.adopt === 'wait', revise: s.adopt === 'no',
      fill: s.noNo, retry: done && !s.naRead, again: done && s.naRead, missing: done && s.naRead && !s.noNo, fail: s.stage === 0 && !s.failNa })[key];
  },
  apply(s, key, c) {
    const wrap = (n) => { const r = sortOf(n, c); n.adopt = 'wait'; K.log(n, '프로그램', `통합 ${r.merged.length}행 · 중복 제외 ${r.dup.length}행 · 확인 대기 ${r.pend.length}행`, '대기', '통합표'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.stage = 1; n.naRead = !n.failNa; K.log(n, '프로그램', '판매처 가 파일 1행 읽음', '접수', '가');
        K.log(n, '프로그램', n.naRead ? `판매처 나 파일 ${1 + (c.dupB ? 1 : 0)}번 읽음` : '판매처 나 파일 읽기 실패', n.naRead ? '접수' : '실패', '나'); });
      const b = K.step(a, (n) => { n.stage = 2; n.conv.ga++; if (n.naRead) n.conv.na++;
        K.log(n, '프로그램', '열 순서를 판매처·주문·코드·수량으로 맞춤', '변환', '가·나'); K.log(n, '프로그램', n.naRead ? `옵션 파랑→B, ${c.naOpt}→${MAP[c.naOpt] || '없음'}` : '옵션 파랑→B (나 파일 없음)', '변환', '코드표'); });
      const z = K.step(b, (n) => { n.stage = 3; wrap(n); });
      const r = sortOf(z, c);
      return [
        K.frame(a, a.naRead ? '① 열 순서가 다른 파일 두 장이 펼쳐졌어요' : '① 판매처 나 파일을 읽지 못했어요', a.naRead ? '가는 주문번호가 맨 앞, 나는 옵션이 맨 앞입니다. 원본은 그대로 둡니다.' : '읽은 가 파일만 다음 단계로 갑니다. 나 파일은 실패로 기록합니다.', a.naRead ? [['f-ga', 'f-na', '열 순서 다름', 'info']] : []),
        K.frame(b, '② 공통 열 순서로 맞추고 옵션을 코드로 바꿨어요', `코드표에 있는 이름만 바꿉니다.${c.naOpt === 'Z' && b.naRead ? ' Z는 코드표에 없어 그대로 둡니다.' : ''}`, [['codes', 'conv', '코드표 대조', MAP[c.naOpt] ? 'ok' : 'stop']]),
        K.frame(z, `③ 통합 주문표 ${r.merged.length}행 — 판매처 꼬리표가 남아요`, r.merged.length > 1 ? '주문번호가 같아도 판매처가 다르면 다른 주문입니다. 지우지 않습니다.' : '바꾸지 못한 행은 원래 값과 함께 확인 대기로 갑니다.', [['merged', 'gate', '검토 대기', 'wait']]),
      ];
    }
    if (key === 'approve') return [K.frame(K.step(s, (n) => { n.adopt = 'ok'; K.log(n, '사람', '판매처별 품목 대응 확인 → 통합표 채택', '채택', '통합표'); }), '통합표를 채택했어요', '확인 대기 행은 채택에 들어가지 않고 목록에 남습니다.')];
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.adopt = 'no'; K.log(n, '사람', '통합표 채택 취소 — 초안 보존', '취소', '통합표'); }), '채택을 취소했어요', '통합표 초안과 원본 파일은 그대로 남습니다. 채택 0행.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '대응표 수정본으로 다시 대조 — 이전 결정 쓰지 않음', '대기', '통합표'); wrap(n); }), '다시 검토를 기다려요', '최신 대조 결과만 검토합니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.again++; K.log(n, '프로그램', '판매처 나 파일 재등록 → 같은 판매처·주문·품목행이라 중복 제외 · 통합표·채택 그대로', '제외', '나'); }), '같은 나 파일이 또 들어왔어요', `판매처·주문·품목행이 모두 같아 중복으로 뺍니다. 통합 ${sortOf(s, c).merged.length}행, 앞선 결정도 그대로.`, [['dup', 'merged', '이미 있는 행', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noNo = true; K.log(n, '프로그램', '판매처 나 주문번호 빈칸 → 확인 대기', '보류', '나'); wrap(n); }), '판매처 나 주문번호가 비었어요', '번호를 짐작하지 않습니다. 원래 값과 함께 확인 대기로 보냅니다.', [['pend', 'f-na', '원본 행', 'stop']])];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noNo = false; n.conv.na++; K.log(n, '사람', '판매처 나 주문번호 17 확인해 입력', '보완', '나'); wrap(n); }), '번호를 받아 나 파일만 다시 변환했어요', '가 파일 처리 기록은 그대로입니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNa = true; }), '시험: 판매처 나 파일을 읽지 못합니다', '등록하면 가 파일만 반영되고 나 파일은 실패로 남습니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { n.naRead = true; n.failNa = false; n.conv.na++; K.log(n, '프로그램', `가 파일 기록(변환 ${n.conv.ga}회) 보존 · 나 파일만 다시 읽고 변환`, '복구', '나'); wrap(n); }), '실패한 나 파일만 다시 변환했어요', '가 파일은 다시 변환하지 않았습니다. 이제 통합 후 검토합니다.', [['f-na', 'merged', '나 파일만 추가', 'ok']])];
    return [];
  },
  facts(s, c) {
    const r = sortOf(s, c), on = s.stage >= 3;
    return { rows: listOf(s, c).length, merged: on ? r.merged.length : 0, dupOut: on ? r.dup.length : 0, pending: on ? r.pend.length : 0, pendRaw: on && r.pend.length ? r.pend[0].raw || '빈칸' : '-',
      failed: s.stage >= 1 && !s.naRead ? 1 : 0, convGa: s.conv.ga, adopted: s.adopt === 'ok' ? r.merged.length : 0,
      status: s.stage === 0 ? '-' : s.stage < 3 ? '변환 중' : { wait: '검토 대기', ok: '채택', no: '채택 취소' }[s.adopt] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (s.stage === 0) return '주문 파일이 오기 전입니다.';
    if (s.stage < 3) return `읽은 행 ${f.rows}개를 공통 형식으로 맞추는 중입니다.`;
    return `통합 ${f.merged}행, 중복 제외 ${f.dupOut}행, 확인 대기 ${f.pending}행. ${f.status}.`;
  },
  render(s, c) {
    const L = listOf(s, c), r = sortOf(s, c), st = s.stage, src = (ch) => L.filter((x) => x.ch === ch && (x.copy ? x.fid === 'r-na-d1' && c.dupB : true));
    // 원본 행은 지우지 않는다(취소선 ✕) — «처리» 칸에 어디로 넘어갔는지만 적는다. 움직이는 조각(fid)은 1단계에만 원본 자리에.
    const live = (x) => (st === 1 ? { fid: x.fid } : {});
    const went = (x) => (st < 2 ? '원본' : st === 2 ? '변환 중' : r.merged.some((y) => y.fid === x.fid) ? '통합표로 옮김' : r.pend.some((y) => y.fid === x.fid) ? '확인 대기로' : r.dup.some((y) => y.fid === x.fid) ? '중복 제외' : '원본');
    const ga = K.table({ cap: '판매처 가 파일', id: 'f-ga', cols: ['주문번호', '옵션', '수량', '처리'], empty: '아직 없음', rows: src('가').map((x) => ({ ...live(x), cells: [x.no, x.raw, '1', went(x)] })) });
    const naFail = st >= 1 && !s.naRead;
    const na = naFail ? K.tray('판매처 나 파일', '', { tone: 'bad', empty: '읽기 실패 — 반영 0행', id: 'f-na' }) : K.table({ cap: '판매처 나 파일', id: 'f-na', cols: ['옵션', '수량', '주문No', '처리'], empty: '아직 없음', rows: src('나').map((x) => ({ ...live(x), cells: [x.raw, '1', x.no, went(x)] })) });
    const rec = K.table({ cap: '파일별 처리 기록', cols: ['파일', '읽기', '변환'], rows: [{ cells: ['가', st ? '성공' : '-', s.conv.ga + '회'] }, { tone: naFail ? 'bad' : '', cells: ['나', !st ? '-' : s.naRead ? '성공' : '실패', s.conv.na + '회'] }] });
    const codes = K.table({ cap: '공통 코드표', id: 'codes', cols: ['원래 값', '판매처', '코드'], rows: [{ cells: ['파랑', '가', 'B'] }, { cells: ['BL', '나', 'B'] }] });
    const conv = K.table({ cap: '변환대 · 공통 열 순서', id: 'conv', cols: ['판매처', '주문', '옵션', '수량'], empty: st < 2 ? '변환 전' : '모두 넘김',
      rows: st === 2 ? L.filter((x) => !x.copy || r.dup.indexOf(x) < 0).map((x) => ({ fid: x.fid, tone: MAP[x.raw] && x.no ? '' : 'stop', cells: [x.ch, x.no || '빈칸', `${x.raw}→${MAP[x.raw] || '?'}`, '1'] })) : [] });
    const merged = K.table({ cap: '통합 주문표', id: 'merged', cols: ['판매처', '주문', '코드', '수량'], empty: '아직 합치기 전', rows: st === 3 ? r.merged.map((x) => ({ fid: x.fid, tone: s.adopt === 'ok' ? 'ok' : '', cells: [K.h(K.chip('판매처 ' + x.ch, 'info')), x.no, x.code, '1'] })) : [] });
    const pend = K.tray('확인 대기 · 원래 값 보존', st === 3 ? r.pend.map((x) => K.doc({ fid: x.fid, small: true, title: `판매처 ${x.ch}`, tag: x.why, tone: 'stop', lines: [['주문번호', x.no, x.no ? '' : 'miss'], ['원래 옵션', x.raw]] })).join('') : '', { count: st === 3 ? r.pend.length : 0, unit: '행', id: 'pend', empty: '0행' });
    const dup = K.tray('중복 제외', st === 3 ? r.dup.map((x) => K.tag({ fid: x.fid, text: `나 ${x.no || '번호 없음'}`, sub: '같은 행', tone: 'dim' })).join('') : '', { count: st === 3 ? r.dup.length : 0, unit: '행', row: true, id: 'dup', empty: '0행' });
    const g = K.gate({ who: '담당자', state: st < 3 ? 'off' : { wait: 'wait', ok: 'ok', no: 'no' }[s.adopt], label: st === 3 && s.adopt === 'wait' ? '모르는 옵션과 품목 대응 검토' : s.adopt === 'ok' ? '결과 채택됨' : s.adopt === 'no' ? '채택 취소 — 초안 보존' : undefined });
    return K.cols(K.rowsOf(ga, na, rec), K.rowsOf(codes, conv), K.rowsOf(merged, pend, dup, g, s.failNa && st === 0 ? K.note('시험 중: 판매처 나 파일을 읽지 못함', 'stop') : ''));
  },
  manual() { return { before: [{ n: 2, what: '판매처마다 열 순서 맞추기' }, { n: 2, what: '옵션 이름을 코드표에서 찾아 바꾸기' }, { n: 1, what: '주문번호 눈으로 중복 확인' }, { n: 2, what: '통합표에 한 줄씩 옮겨 적기' }], after: [{ n: 1, what: '통합표와 확인 대기 목록 검토' }], note: '교육용 가정: 파일 두 개, 행 두 개 기준입니다. 열·코드 변환과 대조는 프로그램이, 모르는 옵션 판단과 채택은 사람이 합니다.' }; },
};
