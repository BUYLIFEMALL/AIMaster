// W-052 중복 문의 통합 — 고객 C-12의 주문 Q7 배송 조회가 채팅 C1·메일 E1로 → 번호 맞물림 → AI 요지 → 담당자 병합 확인 → 대표 문의 R-1 밑에 원문 탭 2개, 응대 창 1개
// 설계
// (가) 작업물: 채팅 말풍선 c1(채팅창) · 메일 말풍선 e1(편지함) · 주문 번호 표찰 o-c1/o-e1(각 채널 → 대조 칸 → 대표 문의 R-1 탭) · AI 요지 줄(가상 분석) · 응대 창 표찰 w-*(응대 창 통)
// (나) 도착: c1·e1 이 각 채널에 들어옴 → ① o-c1·o-e1 이 대조 칸으로 옮겨 “Q7 = Q7” 맞물림 → ② AI 요지 두 줄 + “병합 후보” 칩(담당자 확인 대기)
//      → approve(③): o-c1·o-e1 이 R-1 밑 원문 탭으로 이동, 응대 창 2개 → 1개. 원문 말풍선 c1·e1 은 채널에 그대로
// (다) conds: e1(E1 내용: 배송 조회/환불 요청) — 환불이면 같은 주문이어도 병합 후보 0, 두 건 따로 응대
// (라) 기본 start→approve: 원본 2·묶음 1·응대 창 1 / 환불: 후보 0·창 2 / 반려(=고유 예외): 원본 2 독립 응대 / 실패: 연결 1 → retry 빠진 연결만 추가(쓰기 합계 2)
import * as K from '../kit.js';

const E1 = { track: ['주문 Q7 배송 조회 부탁드립니다. 아직 못 받았어요.', '배송 조회 요청'], refund: ['주문 Q7 환불 요청합니다. 이제 필요 없어졌어요.', '환불 요청'] };
const same = (s, c) => !s.noOrder && c.e1 === 'track';
const phase = (s) => !s.started ? 'ready' : s.st;   // prep · review · split · merged · partial · rejected · need
const linked = (s, ch) => s.linked.includes(ch);

export const def = {
  id: 'W-052',
  ask: '같은 고객이 채팅과 메일로 같은 걸 물으면, 답은 몇 번 나가야 할까요?',
  hint: '“두 채널로 문의 받기”를 누르면 채팅 C1과 메일 E1이 들어옵니다.',
  cond0: { e1: 'track' },
  conds: [{ key: 'e1', type: 'select', label: '메일 E1의 내용', options: [['track', '배송 조회 (채팅과 같음)'], ['refund', '환불 요청 (채팅과 다름)']] }],
  metrics: [['originals', '원본 문의', '건'], ['candidates', '병합 후보', '건'], ['bundles', '응대 묶음', '개'], ['windows', '열린 응대 창', '개'], ['links', '대표 번호 연결', '건']],
  actions: [
    { key: 'start', role: 'event', label: '두 채널로 문의 받기' },
    { key: 'approve', role: 'human', label: '고객·주문·요청 목적이 같은지 확인하고 병합', tone: 'ok' },
    { key: 'reject', role: 'human', label: '병합 거절 — 따로 응대', tone: 'bad' },
    { key: 'revise', role: 'fix', label: '다시 대조해 병합 확인 올리기' },
    { key: 'fill', role: 'fix', label: 'E1 고객에게 받은 주문 번호 넣기' },
    { key: 'retry', role: 'fix', label: '연결 상태를 읽고 빠진 연결만 추가' },
    { key: 'again', role: 'test', label: '같은 메일 E1 다시 들어오기' },
    { key: 'missing', role: 'test', label: 'E1을 주문 번호 없는 메일로 바꾸기' },
    { key: 'fail', role: 'test', label: '병합 도중 끊기게 하기' },
  ],
  script: ['start', 'approve'],
  init() { return { started: false, stage: 0, st: 'none', noOrder: false, failNext: false, linked: [], writes: 0, dup: 0, log: [], clock: 10 * 60 }; },
  can(s, key, c) {
    const p = phase(s);
    return ({ start: p === 'ready', approve: p === 'review', reject: p === 'review', revise: p === 'rejected', fill: p === 'need', retry: p === 'partial',
      again: s.started, missing: p === 'review' && !s.noOrder, fail: p === 'review' && !s.failNext })[key];
  },
  apply(s, key, c) {
    const judge = (n) => { n.st = same(n, c) ? 'review' : n.noOrder ? 'need' : 'split'; };
    const link = (n, ch) => { n.linked.push(ch); n.writes++; K.log(n, '프로그램', `${ch} → 대표 문의 R-1 연결`, '연결', ch); };
    if (key === 'start') {
      const a = K.step(s, (n) => { n.started = true; n.stage = 1; n.st = 'prep'; K.log(n, '프로그램', '채팅 C1 접수 · 원문 보존', '접수', 'C1'); K.log(n, '프로그램', '메일 E1 접수 · 원문 보존', '접수', 'E1'); });
      const b = K.step(a, (n) => { n.stage = 2; K.log(n, '프로그램', '고객 C-12 · 주문 번호 Q7 = Q7 대조', '대조', 'Q7'); });
      const z = K.step(b, (n) => { n.stage = 3; judge(n); K.log(n, 'AI', `요지: C1 “배송 위치 문의” · E1 “${E1[c.e1][1]}”${same(n, c) ? ' → 같은 내용, 병합 후보' : ' → 요청이 달라 후보 아님'}`, '제안');
        if (n.st === 'split') K.log(n, '프로그램', '같은 주문이지만 요청 목적이 다름 → 두 건 따로 응대', '분리'); });
      return [
        K.frame(a, '채팅 C1과 메일 E1이 따로 들어왔어요', '두 채널의 원문은 각자 자리에 그대로 보관합니다.'),
        K.frame(b, '① 채팅과 메일의 주문 번호가 나란히 맞물려요', '같은 고객 C-12, 같은 주문 Q7입니다. 번호만 같다고 바로 합치지는 않습니다.', [['o-c1', 'o-e1', 'Q7 = Q7', 'info']]),
        K.frame(z, z.st === 'review' ? '② AI가 요지를 한 줄씩 보여 주고 “병합 후보”를 붙였어요' : '② 요지가 달라 병합 후보가 아니에요', z.st === 'review' ? '합칠지는 담당자가 고객·주문·목적까지 보고 정합니다.' : '같은 주문이어도 환불 요청은 따로 답해야 합니다. 응대 창 2개를 유지합니다.', z.st === 'review' ? [['ai', 'gate', '병합 후보 1건', 'wait']] : []),
      ];
    }
    if (key === 'approve') {
      const z = K.step(s, (n) => { K.log(n, '사람', '고객·주문·요청 목적 같음 확인 → 병합 승인', '승인', 'R-1'); link(n, 'C1');
        if (n.failNext) { n.failNext = false; n.st = 'partial'; K.log(n, '프로그램', 'E1 연결 도중 끊김 — 연결 1건만 기록', '중단', 'E1'); } else { link(n, 'E1'); n.st = 'merged'; } });
      return [K.frame(z, z.st === 'merged' ? '③ 대표 문의 R-1 밑에 원문 탭 2개, 응대 창은 하나' : '③ 연결 도중 끊겼어요 — C1만 연결됨', z.st === 'merged' ? '원본 C1·E1은 지우지 않고, 답은 R-1 한 창에서 한 번만 합니다.' : '다시 할 때는 연결 상태부터 읽고 빠진 것만 더합니다.', [['o-c1', 'rep', '원문 탭', 'ok']])];
    }
    if (key === 'reject') return [K.frame(K.step(s, (n) => { n.st = 'rejected'; K.log(n, '사람', '병합 거절 → C1·E1 각각 독립 응대', '반려'); }), '병합 거절 — 두 건이 각자 응대돼요', '원본 2건은 그대로, 응대 창 2개. 대표 번호 연결은 0건입니다.')];
    if (key === 'revise') return [K.frame(K.step(s, (n) => { n.st = 'review'; K.log(n, '프로그램', 'C1·E1 다시 대조 → 병합 확인 다시 요청', '대기'); }), '다시 담당자 확인을 기다려요', '이전 거절은 그대로 기록에 남습니다.')];
    if (key === 'again') return [K.frame(K.step(s, (n) => { n.dup++; K.log(n, '프로그램', '같은 메일 E1 재전달 → 접수 번호가 같아 새 문의 0건', '제외', 'E1'); }), '같은 메일 E1이 또 들어왔어요', '원본 문의는 2건 그대로입니다.')];
    if (key === 'missing') return [K.frame(K.step(s, (n) => { n.noOrder = true; judge(n); K.log(n, '프로그램', 'E1 주문 번호 빈칸 → 대조 불가 · 보완 대기', '보류', 'E1'); }), 'E1에 주문 번호가 없어요 — 대조를 멈춰요', '같은 주문이라고 짐작하지 않습니다. 병합 후보 0건.')];
    if (key === 'fill') return [K.frame(K.step(s, (n) => { n.noOrder = false; judge(n); K.log(n, '사람', 'E1 고객 확인 → 주문 번호 Q7 입력', '보완', 'E1'); }), 'E1의 주문 번호를 받아 다시 대조했어요', '사람이 넣은 번호라는 기록이 남습니다.')];
    if (key === 'fail') return [K.frame(K.step(s, (n) => { n.failNext = true; }), '시험: 병합 도중 끊깁니다', '승인하면 첫 연결만 기록되고 멈춥니다.')];
    if (key === 'retry') return [K.frame(K.step(s, (n) => { K.log(n, '프로그램', '연결 상태 조회: C1 연결됨 · E1 없음', '조회', 'R-1'); for (const ch of ['C1', 'E1']) if (!linked(n, ch)) link(n, ch); n.st = 'merged'; }), '빠진 E1 연결만 더했어요', 'C1은 이미 연결돼 있어 다시 쓰지 않았습니다. 응대 창 1개.')];
    return [];
  },
  facts(s, c) {
    const p = phase(s);
    return { originals: s.started ? 2 : 0, candidates: s.stage >= 3 && same(s, c) ? 1 : 0, bundles: p === 'merged' ? 1 : 0, windows: !s.started ? 0 : p === 'merged' ? 1 : 2, links: s.linked.length, linkWrites: s.writes, phase: p };
  },
  observe(s, c) {
    const f = def.facts(s, c);
    return ({ ready: '문의가 오기 전입니다.', prep: '두 채널 문의를 대조하는 중입니다.', review: '병합 후보 1건이 담당자 확인을 기다립니다.', split: '요청이 달라 두 건 따로 응대합니다.', merged: `원본 ${f.originals}건 보존, 응대 묶음 1개, 응대 창 1개.`,
      partial: '연결 1건에서 끊겼습니다. 빠진 연결만 더하면 됩니다.', rejected: '병합 거절. 원본 2건이 각각 응대됩니다.', need: 'E1 주문 번호 빈칸으로 보완 대기.' })[f.phase];
  },
  render(s, c) {
    const p = phase(s), at = (ch) => linked(s, ch) ? 'rep' : s.stage >= 2 ? 'cmp' : 'ch';
    const otag = (ch) => K.tag({ fid: 'o-' + ch.toLowerCase(), text: ch === 'E1' && s.noOrder ? '번호 없음' : '주문 Q7', sub: linked(s, ch) ? `${ch} 원문 탭` : ch === 'C1' ? 'C1 · 채팅' : 'E1 · 메일', tone: linked(s, ch) ? 'ok' : ch === 'E1' && s.noOrder ? 'stop' : '' });
    const chat = K.tray('채팅창', s.started ? K.bubble({ fid: 'c1', name: '고객 C-12 · C1', text: '주문 Q7 배송이 어디쯤인지 알 수 있을까요?' }) + (at('C1') === 'ch' ? otag('C1') : '') : '', { empty: '대화 없음' });
    const mail = K.tray('편지함', s.started ? K.bubble({ fid: 'e1', name: '고객 C-12 · E1', text: s.noOrder ? '주문한 물건 배송 조회 부탁드립니다.' : E1[c.e1][0] }) + (at('E1') === 'ch' ? otag('E1') : '') + (s.dup ? K.note(`같은 메일 ${s.dup}번 더 → 새 문의 0건`) : '') : '', { empty: '메일 없음' });
    const cmp = K.tray('번호 대조', ['C1', 'E1'].filter((ch) => s.started && at(ch) === 'cmp').map(otag).join('') + (s.stage >= 2 && !s.linked.length ? K.chip(s.noOrder ? '대조 불가' : 'Q7 = Q7', s.noOrder ? 'stop' : 'info') : ''), { row: true, empty: s.linked.length ? '대표 문의로 옮김' : '아직 없음' });
    const ai = s.stage >= 3 ? K.aiBox('문의 요지 한 줄', K.table({ cap: '요지 비교', cols: ['원문', 'AI 요지', '판단'], rows: [{ cells: ['C1', '배송 위치 문의', K.h(K.chip(same(s, c) ? '병합 후보' : '따로', same(s, c) ? 'ai' : 'dim'))] }, { cells: ['E1', s.noOrder ? '주문 확인 필요' : E1[c.e1][1], K.h(K.chip(same(s, c) ? '병합 후보' : s.noOrder ? '보류' : '따로', same(s, c) ? 'ai' : s.noOrder ? 'stop' : 'dim'))] }] })) : '';
    const rep = K.tray('대표 문의 R-1', ['C1', 'E1'].filter((ch) => at(ch) === 'rep').map(otag).join('') + (p === 'partial' ? K.note('E1 탭 연결 전 끊김', 'stop') : ''), { id: 'rep', row: true, tone: p === 'merged' ? 'ok' : p === 'partial' ? 'stop' : '', empty: '아직 묶음 없음' });
    const wins = !s.started ? '' : p === 'merged' ? K.tag({ fid: 'w-r1', text: 'R-1', sub: '답 한 번', tone: 'ok' }) : ['C1', 'E1'].map((ch) => K.tag({ fid: 'w-' + ch.toLowerCase(), text: ch, sub: p === 'split' || p === 'rejected' ? '독립 응대' : '대기', tone: p === 'split' || p === 'rejected' ? 'human' : 'wait' })).join('');
    const g = K.gate({ who: '담당자', state: p === 'review' ? 'wait' : p === 'merged' || p === 'partial' ? 'ok' : p === 'rejected' ? 'no' : 'off', label: p === 'review' ? '고객·주문·요청 목적이 같은지 확인' : p === 'rejected' ? '병합 거절 — 연결 0건' : p === 'split' ? '요청이 달라 병합 확인 없음' : undefined });
    return K.cols(K.rowsOf(chat, mail), K.rowsOf(cmp, ai), K.rowsOf(g, rep, K.tray('열린 응대 창', wins, { row: true, count: def.facts(s, c).windows, unit: '개' }), s.failNext ? K.note('시험 중: 병합 도중 끊김', 'stop') : ''));
  },
  manual() { return { before: [{ n: 2, what: '채팅·메일을 각자 열어 읽기' }, { n: 2, what: '두 사람이 따로 답 쓰기' }, { n: 1, what: '나중에 중복 답변 발견해 사과' }], after: [{ n: 1, what: '요지·주문 보고 병합 승인' }], note: '교육용 가정: 번호 대조와 연결은 프로그램, 요지는 AI가 제안합니다. 사람은 같은 요청인지 한 번 확인합니다.' }; },
};
