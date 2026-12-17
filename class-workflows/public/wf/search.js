// 찾기 · 프롬프트 조합 · 통합 프롬프트 — 전부 브라우저 안에서만 돈다(바깥 요청 0). 화면과 시험(tools/search-test.mjs)이 같은 함수를 쓴다.
//   지시서 examples/local.mjs 의 규칙을 그대로 옮기고, 넓은 낱말 좁히기·민감정보 의심 검사를 더했다.
export const clean = (v) => String(v ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** rows: 목록용 경량 자료 [{id,title,en,kw,problem,flow,patternNames,category,categoryNo,tags}] */
export function search(rows, input, filter = {}) {
  const q = clean(input);
  if (!q && String(input ?? '').trim()) return [];
  const terms = String(input ?? '').trim().split(/\s+/u).map(clean).filter((t) => t.length > 1);
  return rows.flatMap((row) => {
    if ((filter.categoryNo && filter.categoryNo !== row.categoryNo) || (filter.tag && !row.tags.includes(filter.tag))) return [];
    const names = [row.id, row.title, row.en, row.aka || ''].map(clean), words = row.kw.map(clean);   // aka = 12/12 바꾸기 전 이름(옛 이름으로 찾아도 나오게)
    const body = clean([row.problem, row.flow, ...row.patternNames, row.category].join(' '));
    let score = 0, why = '';
    if (!q) { score = 1; }
    else if (names.includes(q)) { score = 100; why = '번호·이름이 같아요'; }
    else if (words.includes(q)) { score = 95; why = `“${row.kw[words.indexOf(q)]}”로 찾는 사례예요`; }
    else if (names.some((x) => x.includes(q))) { score = 80; why = '이름에 들어 있어요'; }
    else if (words.some((x) => x.includes(q))) { score = 72; why = `“${row.kw[words.findIndex((x) => x.includes(q))]}”와 가까워요`; }
    else if (body.includes(q)) { score = 52; why = '문제·순서 설명에 들어 있어요'; }
    else if (terms.length > 1 && terms.every((t) => [...names, ...words, body].some((x) => x.includes(t)))) { score = 35; why = '적은 낱말이 모두 들어 있어요'; }
    else if (terms.length > 1) { const hit = terms.filter((t) => [...names, ...words, body].some((x) => x.includes(t))).length; if (hit >= Math.ceil(terms.length / 2)) { score = 10 + hit; why = `적은 낱말 ${terms.length}개 중 ${hit}개가 들어 있어요`; } }
    return score ? [{ id: row.id, title: row.title, score, why }] : [];
  }).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

/** 여러 뜻으로 읽히는 넓은 낱말 → 좁히는 보기. [글, 찾을 말] */
export const BROAD = {
  일정: [['이동 여유', '이동시간'], ['행사 정리', '공간 대관'], ['장비 배정', '장비 예약']],
  보고: [['보고서 합치기', '주간보고 합치기'], ['제출 현황', '제출 현황'], ['결과 보고 자료', '결과보고']],
  중복: [['신청서 두 번', '신청서 두 번'], ['같은 문의', '중복 문의'], ['두 번 출고', '재고 차감']],
  문자: [['신청 안내', '신청자 명단 문자'], ['전날 참석 확인', '참석 확인'], ['미납 안내', '미납']],
  견적: [['견적서 만들기', '단가표'], ['견적 수정본', '견적 수정'], ['원가 계산', '원가']],
};
export const broadOf = (input) => BROAD[String(input ?? '').trim()] || null;

/** 이름·전화·메일·주민번호·키로 보이는 글자가 있으면 그 종류 이름을 돌려준다(완전한 익명화는 아님). */
export function sensitive(text) {
  const t = String(text ?? ''), hit = [];
  if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(t)) hit.push('이메일 주소');
  if (/01[016789][ .-]?\d{3,4}[ .-]?\d{4}/.test(t) || /0\d{1,2}[ .-]\d{3,4}[ .-]\d{4}/.test(t)) hit.push('전화번호');
  if (/\d{6}[- ]?[1-8]\d{6}/.test(t)) hit.push('주민등록번호');
  if (/(?:sk-|AIza)[\w-]{12,}/.test(t)) hit.push('인증 키');
  if (/\d{3,6}-\d{2,6}-\d{4,}/.test(t) && !hit.includes('전화번호')) hit.push('계좌·카드로 보이는 번호');
  return hit;
}

const LABELS = (row) => ({ context: '현재 업무', c1: row.conditions[0], c2: row.conditions[1], tools: '사용 도구', owner: '담당자', approval: '승인 조건', format: '결과 형식', limits: '제외할 일' });
/** 맞춤 프롬프트. 적은 칸만 반영하고, 아무것도 안 적으면 기본 프롬프트 그대로. */
export function compose(row, x = {}) {
  const labels = LABELS(row);
  const selected = Object.entries(labels).flatMap(([k, l]) => (typeof x[k] === 'string' && x[k].trim() ? ['- ' + l + '  ' + x[k].trim()] : []));
  return selected.length ? [row.prompt, '', '[내가 입력한 조건]', ...selected, '입력한 조건이 안전 기준 또는 서로 다른 조건과 충돌하면 작업 전에 차이를 표로 보여 주고 확인해 주세요.'].join('\n') : row.prompt;
}
/** 켜져 있는 조건 이름표(상세를 닫아도 보이게). */
export const activeOf = (row, x = {}) => Object.entries(LABELS(row)).filter(([k]) => typeof x[k] === 'string' && x[k].trim()).map(([k, l]) => [k, l]);
/** 기본 규칙과 부딪치는 선택(임의로 덮어쓰지 않고 나란히 보여 준다). */
export function conflicts(row, x = {}) {
  const out = [], has = (k, re) => typeof x[k] === 'string' && re.test(x[k]);
  if (has('approval', /(없이|생략|안 ?받|자동 ?승인|필요 ?없)/) || has('limits', /(승인|검토|확인)/)) out.push({ base: `사람이 맡을 일: ${row.human}`, mine: `${x.approval && /(없이|생략|안 ?받|자동 ?승인|필요 ?없)/.test(x.approval) ? '승인 조건' : '제외할 일'}: ${(x.approval && /(없이|생략|안 ?받|자동 ?승인|필요 ?없)/.test(x.approval) ? x.approval : x.limits).trim()}` });
  if (!row.usesAI && (has('tools', /(AI|인공지능|GPT|클로드|제미나이)/i))) out.push({ base: 'AI: 규칙으로 처리 가능(별도 AI 없이 구현)', mine: `사용 도구: ${x.tools.trim()}` });
  if (has('limits', /(실제 ?(발송|전송|결제|출고)|바로 ?보내)/)) out.push({ base: '우선 가상 자료로 설계하고 실제 전송이나 원본 변경은 하지 않음', mine: `제외할 일: ${x.limits.trim()}` });
  return out;
}
/** 고른 사례를 순서대로 잇는 통합 프롬프트(1~8개 · 중복 없음). options: { 'W-001': {context…} }, gaps: ['추가 설계 필요한 일'] */
export function combine(rows, options = {}, gaps = []) {
  if (!rows.length || rows.length > 8 || new Set(rows.map((r) => r.id)).size !== rows.length) throw Error('선택한 단계를 확인해 주세요.');
  const head = '하나의 업무 흐름으로 설계해 주세요. 선행 작업과 입력·출력 연결, 승인 책임, 분기, 복구 지점을 먼저 표로 보여 주세요. 각 단계에서 이미 처리한 외부 동작을 반복하지 마세요.';
  const tail = gaps.length ? ['[확인 필요] 아래 일은 사례에 없어 추가 설계가 필요합니다. 지어내지 말고 먼저 물어봐 주세요.', ...gaps.map((g) => '- ' + g)].join('\n') : '';
  return [head, ...rows.map((r, i) => (i + 1) + '. ' + r.title + '\n' + compose(r, options[r.id])), tail].filter(Boolean).join('\n\n');
}
/** 월 직접 작업시간(분) 전후 — 지시서 4.4. 빈칸이면 null(표시 숨김). */
export function monthlyMinutes(v) {
  const n = (x) => (x === '' || x == null || isNaN(Number(x)) ? null : Number(x));
  const one = (cnt, per, batchN, batchMin, exc) => { const a = [cnt, per].map(n); if (a.some((z) => z == null)) return null; return a[0] * a[1] + (n(batchN) || 0) * (n(batchMin) || 0) + (n(exc) || 0); };
  const before = one(v.count, v.perBefore, 0, 0, v.excBefore), after = one(v.count, v.perAfter, v.batchN, v.batchMin, v.excAfter);
  if (before == null || after == null) return null;
  return { before, after, diff: before - after, ratio: before > 0 ? Math.round((before - after) / before * 100) : null };
}
