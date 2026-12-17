// 편집 효과 사전 — «AI에게 이렇게 말하세요» 요청 문장 조립 한 곳 (2026-10-10)
//   build.mjs(7.58)가 import 해서 «아무것도 안 채운» 기본 문장을 카드에 정적으로 새기고,
//   edit.js 가 import 해서 «✏️ 내 내용 넣기» 칸을 채울 때마다 같은 규칙으로 다시 조립한다. → 규칙은 이 파일 하나뿐.
//
//   칸(fields): [[key, label, example], …] — key 끝에 ? 가 붙으면 «선택 칸»
//   문장(tpl) 속 자리표시: {이름} 또는 {이름?} — 이름 = key 에서 ? 를 뺀 것(한글·영문 모두 됨: {파일} {대사?} {file} {at})
//   [[ … ]] 구간: 안에 든 선택 칸이 «모두» 비어 있으면 구간을 통째로 뺌 · 하나라도 채웠으면 괄호만 벗김(남은 빈 칸은 점선 예시)
//                 (10/10 점검: 칸 2개짜리 구간 A11·C11·C19 에서 하나만 채우면 채운 값까지 문장·복사 글에서 사라지던 것)
//   구간 밖 빈 칸: 예시 값으로 채움 — HTML 은 점선 <span class="ph">예시</span>, 복사 글에는 예시 그대로
//   채운 칸: HTML 은 <mark class="fv">내 값</mark>(어디가 바뀌었는지 보이게), 복사 글은 값 그대로
//
//   쓰는 법: parseFields(item) → [{k, opt, label, ex}] · compose(item, values) → {text, html, ex}
//            item = {tpl, fields} (edit.json 항목 그대로) · values = {이름: 값} · ex = 예시가 들어간 칸 수

const PH = /\{([^{}?\s]+)(\?)?\}/g;          // {이름} · {이름?}
const SEG = /\[\[([\s\S]*?)\]\]/g;            // [[ … ]] (겹쳐 쓰지 않음)

const escH = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function parseFields(item) {
  return ((item && item.fields) || []).map((f) => {
    const key = String((f && f[0]) || '');
    const opt = /\?$/.test(key);
    return { k: opt ? key.slice(0, -1) : key, opt, label: String((f && f[1]) || ''), ex: String((f && f[2]) == null ? '' : f[2]) };
  }).filter((f) => f.k);
}

// item: {tpl, fields} · values: {이름: 값}
export function compose(item, values) {
  const fields = parseFields(item);
  const fm = new Map(fields.map((f) => [f.k, f]));
  const vals = values || {};
  const val = (k) => String(vals[k] == null ? '' : vals[k]).trim();
  const isOpt = (k, q) => !!q || !!(fm.get(k) && fm.get(k).opt);

  // 1) [[ … ]] 구간 — 안의 선택 칸이 모두 비었으면 통째로 빼고, 하나라도 채웠으면 괄호만 벗김(빈 칸은 2)에서 예시로)
  const tpl = String((item && item.tpl) || '').replace(SEG, (m, seg) => {
    const opts = [...seg.matchAll(PH)].filter((x) => isOpt(x[1], x[2]));
    return opts.length && !opts.some((x) => val(x[1])) ? '' : seg;
  });

  // 2) 자리표시 → 조각 [{s, k}] (k: t 글자 · v 채운 값 · ex 예시)
  const parts = [];
  let last = 0, ex = 0;
  for (const m of tpl.matchAll(PH)) {
    if (m.index > last) parts.push({ s: tpl.slice(last, m.index), k: 't' });
    const name = m[1], f = fm.get(name), v = val(name);
    if (v) parts.push({ s: v, k: 'v' });
    else if (f) { parts.push({ s: f.ex, k: 'ex' }); ex++; }
    else parts.push({ s: m[0], k: 't' });            // 칸 목록에 없는 자리표시 — 글자 그대로(빌드가 경고)
    last = m.index + m[0].length;
  }
  if (last < tpl.length) parts.push({ s: tpl.slice(last), k: 't' });

  // 3) 구간을 빼서 생긴 두 칸 띄어쓰기만 정리(글자 조각에서만 — 사용자 값·작성한 문장은 그대로)
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.k !== 't') continue;
    p.s = p.s.replace(/ {2,}/g, ' ');
    const prev = parts[i - 1];
    if (prev && / $/.test(prev.s) && p.s[0] === ' ') p.s = p.s.slice(1);
    if (i === 0) p.s = p.s.replace(/^ +/, '');
  }
  if (parts.length && parts[parts.length - 1].k === 't') parts[parts.length - 1].s = parts[parts.length - 1].s.replace(/ +$/, '');

  const text = parts.map((p) => p.s).join('');
  const html = parts.map((p) => p.k === 'v' ? `<mark class="fv">${escH(p.s)}</mark>`
    : p.k === 'ex' ? `<span class="ph">${escH(p.s)}</span>`
    : escH(p.s)).join('');
  return { text, html, ex };
}

// 빌드 검사용 — 문장 속 자리표시 중 칸 목록에 없는 이름, 문장에 안 쓰인 칸 이름
export function checkItem(item) {
  const fields = parseFields(item);
  const names = new Set(fields.map((f) => f.k));
  const used = new Set([...String((item && item.tpl) || '').matchAll(PH)].map((m) => m[1]));
  return { unknown: [...used].filter((k) => !names.has(k)), unused: [...names].filter((k) => !used.has(k)) };
}
