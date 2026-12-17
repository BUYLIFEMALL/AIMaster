// W-091 영수증과 지출 내역 연결 — 4월 2일 12,000원 영수증 1장, 같은 날 같은 금액 장부 2행(식당 A·B) → 후보 2 · 연결 0 · 보류 1
/* 설계
 (가) 작업물과 통: 영수증 사진 R1(휴대폰 사진 → 영수증함) · 날짜/금액 표찰 v-date·v-amt(사진 → AI 입력 칸, 원본 글자 “04.02”“₩12,000”은 옆에 그대로)
     · 장부 행 L1~L3(장부 표) · 후보 표찰 c-L1·c-L2(담당자 선택 창) · 연결 표찰 lk(연결 결과)
 (나) ① R1 이 사진첩→영수증함, v-date·v-amt 가 사진 아래 → 입력 칸(원본 열 → 표준 열)으로 이동
     ② 장부 L1·L2 상태 칩 “후보”, v-amt → row-L1·row-L2 연결선 두 줄(대기색)
     ③ 확정선 없음 · 선택 창에 c-L1·c-L2 등장 · 영수증 칩 “보류”
 (다) conds storeMatch(가맹점 대조) 켜면 후보가 L1 하나 → 담당자 확인(approve) 시 1건 연결. rows(같은 날 같은 금액 장부 행 1~3)로 후보 수가 바뀜
 (라) 기본 start → 후보 2·연결 0·보류 1 / 가맹점 대조+approve → 연결 1 / again → 영수증 1장 그대로 / missing(날짜 빈칸) → 후보 0·보완 대기
     / reject → 연결 0 / fail(금액 영역 판독 실패)+start → 후보 0 → retry(그 영역만 재판독) → 후보 2 / edge(금액 판독 불가) → 원본 확인 1장
     원고 밖 숫자: 원본 글자 꼴(“04.02”“₩12,000”) · 셋째 장부 행 식당 C
*/
import * as K from '../kit.js';

const RC = { date: '4월 2일', raw: '04.02', amt: 12000, rawAmt: '₩12,000', store: '식당 A' };
const ROWS = [{ id: 'L1', store: '식당 A' }, { id: 'L2', store: '식당 B' }, { id: 'L3', store: '식당 C' }];
const blankOf = (s) => s.noDate ? '날짜' : (s.amtUnread || s.readFail) ? '금액' : '';
const cands = (s, c) => !s.matched || blankOf(s) ? [] : ROWS.slice(0, c.rows).filter((r) => !c.storeMatch || r.store === RC.store);
const phase = (s, c) => !s.up ? 'ready' : s.linked ? 'linked' : s.rejected ? 'rejected' : blankOf(s) ? 'blank' : cands(s, c).length ? 'review' : 'none';

export const def = {
  id: 'W-091',
  ask: '같은 날 같은 금액이 장부에 두 줄 있으면, 영수증은 어느 줄에 붙어야 할까요?',
  hint: '“영수증 사진 등록하기”를 누르면 AI가 날짜와 금액을 읽어 장부와 대조합니다.',
  cond0: { storeMatch: false, rows: 2 },
  conds: [
    { key: 'storeMatch', type: 'toggle', label: '가맹점도 함께 대조하기' },
    { key: 'rows', type: 'range', label: '같은 날 같은 금액 장부 행', min: 1, max: 3, step: 1, unit: '행' },
  ],
  metrics: [['receipts', '영수증', '장'], ['candidates', '연결 후보', '행'], ['linked', '연결', '건'], ['held', '보류 영수증', '장'], ['originalCheck', '원본 확인', '장'], ['status', '상태', '']],
  actions: [
    { key: 'start', role: 'event', label: '영수증 사진 등록하기' },
    { key: 'approve', role: 'human', label: (s, c) => cands(s, c).length > 1 ? '가맹점 근거로 식당 A 행을 골라 연결' : '후보 1행을 확인하고 연결', tone: 'ok' },
    { key: 'reject', role: 'human', label: '근거가 부족해 연결하지 않음(반려)', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '원본을 다시 보고 후보 재검토 올리기' },
    { key: 'fill', role: 'fix', label: '원본 영수증 보고 빈 칸 입력' },
    { key: 'retry', role: 'fix', label: '판독 실패한 금액 영역만 다시 읽기' },
    { key: 'again', role: 'test', label: '같은 영수증 사진 또 올리기' },
    { key: 'missing', role: 'test', label: '날짜가 잘린 사진으로 바꾸기' },
    { key: 'fail', role: 'test', label: '다음 판독에서 금액 영역 실패시키기' },
    { key: 'edge', role: 'test', label: '금액이 번져 판독 불가로 바꾸기' },
  ],
  script: ['start', 'approve'],
  init() { return { up: false, read: false, matched: false, shown: false, linked: null, rejected: false, noDate: false, amtUnread: false, readFail: false, failNext: false, dup: 0, log: [], clock: 9 * 60 }; },
  can(s, key, c) {
    const p = phase(s, c);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: s.up && !s.linked && (s.noDate || s.amtUnread), retry: s.up && s.readFail,
      again: s.up, missing: s.up && !s.linked && !s.noDate, fail: p === 'ready' && !s.failNext, edge: s.up && !s.linked && !s.amtUnread && !s.readFail })[key];
  },
  apply(s, key, c) {
    const match = (n, why) => { n.matched = true; n.shown = true; n.rejected = false; const b = blankOf(n), k = cands(n, c);
      K.log(n, '프로그램', b ? `${b} 칸 비어 있음 → 후보 조회 멈춤` : `날짜·금액${c.storeMatch ? '·가맹점' : ''} 기준 후보 ${k.length}행${k.length > 1 ? ' → 영수증 연결 보류' : ''}`, b ? '보류' : k.length > 1 ? '보류' : '대조', 'R1'); if (why) K.log(n, '프로그램', why, '대기', 'R1'); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.up = true; K.log(n, '프로그램', '영수증 사진 R1 등록', '접수', 'R1'); });
      const b = K.step(a, (n) => { n.read = true; if (n.failNext) { n.failNext = false; n.readFail = true; K.log(n, 'AI', '날짜 “04.02” 읽음 · 금액 영역 판독 실패 → 빈칸', '실패', 'R1'); }
        else K.log(n, 'AI', `“${RC.raw}” → ${RC.date}, “${RC.rawAmt}” → ${K.won(RC.amt)} 제안 (원본 글자 보존)`, '제안', 'R1'); });
      const m = K.step(b, (n) => { n.matched = true; const k = cands(n, c); K.log(n, '프로그램', blankOf(n) ? `${blankOf(n)} 칸이 비어 후보를 찾지 않음` : `장부에서 같은 날·같은 금액 ${k.length}행 찾음`, '대조', 'R1'); });
      const z = K.step(m, (n) => { n.shown = true; const k = cands(n, c); K.log(n, '프로그램', blankOf(n) ? '영수증 R1 보류 — 연결 0건' : k.length > 1 ? `후보 ${k.length}행 모두 선택 창으로 · 확정 연결 0건` : '후보 1행 — 담당자 확인 대기', k.length === 1 && !blankOf(n) ? '대기' : '보류', 'R1'); });
      const k = cands(m, c), bl = blankOf(b);
      return [
        K.frame(a, '영수증 사진 1장이 등록됐어요', '사진 속 글자는 아직 장부와 연결되지 않았습니다.'),
        K.frame(b, bl ? '① 날짜만 입력 칸으로 옮겨졌어요' : '① 날짜와 금액이 입력 칸으로 옮겨졌어요', bl ? '금액 영역을 읽지 못해 빈칸으로 남겼습니다. 짐작해서 채우지 않습니다.' : 'AI가 원본 글자를 표준 칸(날짜·금액)으로 옮겨 제안합니다. 원래 글자는 옆에 그대로 둡니다.', [['rcpt', 'v-date', '원본 → 표준 칸', 'ai']]),
        K.frame(m, bl ? '② 금액 칸이 비어 장부를 뒤지지 않았어요' : `② 장부 ${k.length}행에 동시에 선이 그어졌어요`, bl ? '빈 금액으로 아무 행이나 맞추지 않습니다.' : `날짜와 금액이 같은 행이 ${k.length}개라 어느 한쪽으로 정하지 않고 모두 후보로 남깁니다.`, bl ? [] : k.map((r) => ['v-amt', 'row-' + r.id, '후보', 'wait'])),
        K.frame(z, bl ? '③ 영수증은 보류, 연결 0건' : k.length > 1 ? '③ 확정선 없이 담당자 선택 창으로' : '③ 후보 1행, 담당자 확인을 기다려요', bl ? '빈 칸이 채워지기 전에는 후보도 연결도 만들지 않습니다.' : k.length > 1 ? '프로그램은 임의의 한 줄에 붙이지 않습니다. 가맹점·거래번호 같은 추가 근거는 사람이 봅니다.' : '추가 기준으로 후보가 하나로 좁혀졌습니다. 확정은 담당자가 합니다.', [['rcpt', 'pick', '보류', 'stop']]),
      ];
    }
    if (key === 'approve') { const k = cands(s, c), r = k.find((x) => x.store === RC.store) || k[0];
      return [K.frame(K.step(s, (n) => { n.linked = r.id; K.log(n, '사람', `영수증 가맹점 ${RC.store} = 장부 ${r.id}(${r.store}) 확인 → 연결`, '연결', 'R1'); }), `영수증 R1이 장부 ${r.id}에 연결됐어요`, `연결은 1건, 다른 ${k.length - 1}행은 그대로 남습니다.`, [['rcpt', 'row-' + r.id, '확정 연결', 'ok']])]; }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.rejected = true; K.log(n, '사람', '추가 근거 부족 — 연결하지 않음', '반려', 'R1'); }), '반려 — 연결 0건, 영수증은 보류', '후보 목록과 원본 사진은 그대로 남습니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.rejected = false; K.log(n, '프로그램', '원본 재확인 요청 → 후보 다시 검토 대기', '대기', 'R1'); }), '후보를 다시 검토에 올렸어요', '이전 판단은 쓰지 않고 지금 후보로 다시 봅니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 사진(R1) 다시 올라옴 → 기존 영수증에 묶음', '제외', 'R1'); }), '같은 영수증 사진이 또 올라왔어요', `영수증은 1장, 연결은 ${s.linked ? 1 : 0}건 그대로입니다.`, [['dup', 'rcpt', '같은 사진', 'stop']])];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noDate = true; K.log(n, 'AI', '날짜 영역이 잘려 날짜 빈칸', '제안', 'R1'); match(n); }), '사진에 날짜가 잘려 있어요', '빈 날짜를 오늘로 짐작하지 않습니다. 후보 0, 보완 대기.')];
    if (key === 'edge') return [K.frame(K.step(s, (n) => { n.amtUnread = true; K.log(n, 'AI', '금액 글자가 번져 판독 불가 → 빈칸', '제안', 'R1'); match(n, '원본 영수증 확인 요청 1장'); }), '금액이 판독 불가예요 — 후보 확정 중단', '원본 확인 1장이 생겼습니다. 금액을 모르면 장부와 맞추지 않습니다.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { K.log(n, '사람', `원본 보고 ${blankOf(n)} 입력(${n.noDate ? RC.date : K.won(RC.amt)})`, '보완', 'R1'); n.noDate = false; n.amtUnread = false; match(n); }), '사람이 빈 칸을 채워 후보를 다시 찾았어요', '보완한 칸에는 “사람 입력” 표시가 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 다음 판독에서 금액 영역이 실패합니다', '날짜는 읽히고 금액만 비게 됩니다.')];
    if (key === 'retry') { const a = K.step(s, (n) => { n.readFail = false; K.log(n, 'AI', `금액 영역만 다시 읽음 → ${K.won(RC.amt)} (날짜는 그대로)`, '제안', 'R1'); match(n); });
      return [K.frame(a, '금액 영역만 다시 읽고 후보를 재조회했어요', `날짜 칸은 다시 읽지 않았습니다. 수정된 금액으로 후보 ${cands(a, c).length}행.`, [['v-amt', 'tbl', '재조회', 'ai']])]; }
    return [];
  },
  facts(s, c) {
    const k = cands(s, c), p = phase(s, c);
    return { receipts: s.up ? 1 : 0, candidates: k.length, linked: s.linked ? 1 : 0, held: s.up && !s.linked ? 1 : 0, originalCheck: s.amtUnread ? 1 : 0, reread: s.readFail ? 1 : 0, blank: blankOf(s) || '-', dup: s.dup,
      status: { ready: '-', blank: '보완 대기', none: s.matched ? '후보 없음' : '판독 중', review: k.length > 1 ? '보류' : '확인 대기', rejected: '반려', linked: '연결' }[p] };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    if (!s.up) return '영수증이 아직 등록되지 않았습니다.';
    if (f.blank !== '-') return `${f.blank} 칸이 비어 후보 조회를 멈췄습니다. 연결 0건.`;
    return `후보 ${f.candidates}행, 연결 ${f.linked}건, 보류 영수증 ${f.held}장.`;
  },
  render(s, c) {
    const p = phase(s, c), k = cands(s, c), bl = blankOf(s);
    const val = (fid, txt, tone) => K.tag({ fid, text: txt, tone, sub: fid === 'v-date' ? '날짜' : '금액' });
    const vDate = val('v-date', s.noDate ? '빈칸' : RC.date, s.noDate ? 'stop' : s.read ? 'ai' : ''), vAmt = val('v-amt', s.amtUnread || s.readFail ? '빈칸' : K.won(RC.amt), s.amtUnread || s.readFail ? 'stop' : s.read ? 'ai' : '');
    const photo = K.doc({ fid: 'rcpt', title: '영수증 R1', tag: s.linked ? '연결' : s.shown ? '보류' : s.up ? '등록' : '사진', tone: s.linked ? 'ok' : s.shown ? 'stop' : '', small: true,
      lines: [['날짜', s.noDate ? '' : RC.raw, s.noDate ? 'miss' : ''], ['금액', s.amtUnread ? '(번짐)' : RC.rawAmt, s.amtUnread ? 'miss' : ''], ['가맹점', RC.store]], foot: s.dup ? `같은 사진 ${s.dup}번 더 → 1장으로 유지` : '' });
    const left = K.tray(s.up ? '영수증함' : '휴대폰 사진', photo + (s.read ? '' : vDate + vAmt) + (s.dup ? K.tag({ fid: 'dup', text: '같은 사진', tone: 'dim', sub: '묶음' }) : ''), { count: s.up ? 1 : 0, unit: '장', row: true });
    const conv = s.read ? K.aiBox('영수증 항목 추출 — 원본 열 → 표준 열', K.table({ cap: '입력 칸', cols: ['원본 글자', '표준 칸', '값'], rows: [{ cells: [s.noDate ? '(잘림)' : RC.raw, '날짜', K.h(vDate)] }, { cells: [s.amtUnread ? '(번짐)' : s.readFail ? '(실패)' : RC.rawAmt, '금액', K.h(vAmt)] }] })
      + K.note(bl ? `${bl} 칸은 비워 둠 — ${s.readFail ? '그 영역만 다시 읽기' : '사람 확인'} 필요` : '제안값입니다. 원본 글자와 비교해 주세요', bl ? 'stop' : 'ai')) : '';
    const rowTone = (r) => s.linked === r.id ? 'ok' : k.some((x) => x.id === r.id) ? 'wait' : '';
    const ledger = K.table({ cap: '지출 장부', id: 'tbl', cols: ['행', '날짜·금액', '가맹점', '상태'], rows: ROWS.slice(0, c.rows).map((r) => ({ ln: 'row-' + r.id, tone: rowTone(r), cells: [r.id, '4/2 · 12,000', r.store, K.h(s.linked === r.id ? K.chip('연결', 'ok') : k.some((x) => x.id === r.id) ? K.chip('후보', 'wait') : K.chip(s.matched && !bl && c.storeMatch && r.store !== RC.store ? '가맹점 다름' : '-', 'dim'))] })) });
    const pick = K.tray('담당자 선택 창', s.shown && !s.linked ? k.map((r) => K.tag({ fid: 'c-' + r.id, text: r.id, sub: r.store, tone: 'wait' })).join('') : '', { id: 'pick', row: true, count: s.shown && !s.linked ? k.length : 0, unit: '행', tone: s.shown && !s.linked && k.length ? 'wait' : '', empty: !s.shown ? '아직 열리지 않음' : bl ? `${bl} 칸 비어 후보 없음` : s.linked ? '선택 끝' : '후보 없음' });
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : p === 'linked' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? (k.length > 1 ? '가맹점·거래번호로 한 행을 골라 주세요' : '후보 1행 확인') : p === 'linked' ? '연결 확정 1건' : p === 'rejected' ? '반려 — 연결 0건' : bl ? '빈 칸 보완 전 — 결정할 것 없음' : undefined });
    const out = K.tray('연결 결과', s.linked ? K.tag({ fid: 'lk', text: `R1 → ${s.linked}`, sub: '연결됨', tone: 'ok' }) : '', { count: s.linked ? 1 : 0, tone: s.linked ? 'ok' : '', empty: s.amtUnread ? '원본 확인 1장 대기' : '연결 0건' });
    return K.cols(K.rowsOf(left, conv), K.rowsOf(ledger, s.failNext ? K.note('시험 중: 다음 판독에서 금액 영역 실패', 'stop') : ''), K.rowsOf(pick, g, out));
  },
  manual(c) { return { before: [{ n: 1, what: '영수증 사진을 보고 날짜·금액 옮겨 적기' }, { n: c.rows, what: '장부에서 같은 날·같은 금액 행 찾기' }, { n: 1, what: '어느 행인지 가맹점으로 가려 연결' }], after: [{ n: 1, what: '추출값과 원본 글자 비교' }, { n: 1, what: '후보 중 한 행을 근거로 확정' }], note: '교육용 가정: 글자 읽기는 AI가 제안하고 후보 찾기는 프로그램이 합니다. 사람은 추출값 확인과 연결 확정만 합니다.' }; },
};
