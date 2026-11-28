// 받는 곳별 「못 보낸 변동」 다시 보내기(2026-11-24, 주인님 「권장안대로 진행해」 — docs/IMPROVEMENTS.md 맨 위 항목).
// 상가 결함 C와 같은 틈: 회차 상태를 먼저 저장하므로 한 받는 곳만 실패한 변동은 다음 회차에 다시 고르지 않았다.
// 규칙: 확실한 실패(429·5xx)만 모아 두고(24시간·받는 곳마다 50건), 다음 회차에 그 받는 곳으로 이번 변동과 한 통으로 보낸다.
// 결과가 불확실한 네트워크 오류(응답 코드 없음)와 다시 보내도 실패할 오류(401·403·400 등)는 모으지 않고 비운다(재실행 금지 지침).
// 회원 PC 확장 저장소에만 둔다(관리자 지정 1년 보관 범위 안, 계정별 칸 — lib/ownership.js ACCOUNT_KEYS).

export const RESEND_KEY = "resendPending";
export const RESEND_HOURS = 24;
export const RESEND_MAX = 50;
export const CHANNELS = ["telegram", "kakao", "email"];

/** 다시 보낼 만한 확실한 실패인가: 한도(429)·서버 오류(5xx)만 */
export function isRetryable(status) {
  return status === 429 || (status >= 500 && status < 600);
}

/** 오류 객체의 응답 코드(없으면 0 = 네트워크·결과 불확실) */
export function errStatus(e) {
  return Number.isInteger(e?.status) ? e.status : 0;
}

/** 24시간 안 · 최근 RESEND_MAX건만 */
export function freshPending(list, now = Date.now()) {
  const cut = now - RESEND_HOURS * 3600e3;
  return (Array.isArray(list) ? list : []).filter((p) => p && p.e && Date.parse(p.at) >= cut).slice(-RESEND_MAX);
}

const keyOf = (name, e) => `${name}|${e.type}|${e.item?.no ?? ""}`;

/** 이번 회차 perTarget에 못 보낸 변동을 앞에 붙인다(같은 단지 이름이면 합치고, 없으면 새 줄). 같은 매물·같은 종류는 한 번만.
 *  반환 { perTarget, count } — count는 실제로 붙은 못 보낸 변동 수 */
export function mergePending(perTarget, pending) {
  const out = perTarget.map((t) => ({ ...t, events: [...(t.events || [])] }));
  const seen = new Map(); // 키 → { t, ev } (이번 회차 변동과 이미 붙인 못 보낸 변동)
  for (const t of out) for (const ev of t.events) seen.set(keyOf(t.name, ev), { t, ev });
  let count = 0;
  for (const p of pending || []) {
    const k = keyOf(p.name, p.e);
    const hit = seen.get(k);
    if (hit) {
      // 같은 변동이 다시 나왔으면 더 이른 처음 실패 시각을 옮겨 24시간 상한을 지킨다(2026-11-28 REALTY-RESEND-DUPLICATE-FIX).
      // 원본 변동 객체는 다른 받는 곳과 같이 쓰므로 고치지 않고 이 받는 곳 사본만 바꾼다.
      if (!hit.ev._at || Date.parse(p.at) < Date.parse(hit.ev._at)) {
        const i = hit.t.events.indexOf(hit.ev);
        const ev = { ...hit.ev, _at: p.at };
        if (i >= 0) hit.t.events[i] = ev;
        hit.ev = ev;
      }
      continue;
    }
    let t = out.find((x) => x.name === p.name);
    if (!t) { t = { name: p.name, total: p.total ?? 0, events: [], firstRun: false }; out.push(t); }
    const ev = { ...p.e, _at: p.at };
    t.events.unshift(ev);
    seen.set(k, { t, ev });
    count++;
  }
  return { perTarget: out, count };
}

/** 확실한 실패 뒤 다음 회차에 보낼 목록 — 이 받는 곳으로 보내려던 변동 전부(처음 실패 시각 유지) */
export function remember(perTarget, now = Date.now()) {
  const at = new Date(now).toISOString();
  const list = [];
  const seen = new Set();
  for (const t of perTarget) {
    for (const ev of t.events || []) {
      const k = keyOf(t.name, ev);
      if (seen.has(k)) continue;
      seen.add(k);
      const { _at, ...e } = ev;
      list.push({ at: _at || at, name: t.name, total: t.total ?? 0, e });
    }
  }
  return freshPending(list, now);
}

/** 보낸 결과 → 다음 회차 목록. ok면 비움, 확실한 실패면 기억, 그 밖(불확실·다시 해도 실패)은 비움 */
export function nextPending(ok, status, perTargetForChannel, now = Date.now()) {
  if (ok) return [];
  return isRetryable(status) ? remember(perTargetForChannel, now) : [];
}

/** 요약 맨 위 한 줄 */
export function pendingLine(count) {
  return count ? `⏪ 지난 회차에 이 받는 곳으로 못 보낸 변동 ${count}건을 함께 보내요.` : "";
}

/** 저장된 목록에서 한 받는 곳 칸만 바꾼 새 값(받는 곳마다 결과가 정해지는 즉시 저장할 때) */
export function withChannel(stored, ch, list) {
  const base = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  return { ...base, [ch]: list };
}
