// 오늘 수집 사용량(2026-11-24) — 확장 ping 응답에서 숫자만 꺼내 화면 상태로 바꾼다.
// 「값을 모름」(확장 없음·연결 안 됨·옛 확장)과 「실제 0페이지」를 섞지 않는다. 한도 판정은 확장이 하고 여기서는 표시만.

export type UsagePing = { ok?: boolean; connected?: boolean; usage?: unknown } | null | undefined;

export type DailyUsageView =
  | { kind: "missing" } // 확장 응답 없음(설치 안 함·꺼짐)
  | { kind: "disconnected" } // 확장은 있으나 연결 안 됨
  | { kind: "unknown" } // 연결됐지만 사용량을 알려 주지 않음(옛 확장) — 0으로 보이면 안 됨
  | { kind: "ok"; pagesToday: number; maxPages: number; limitToday: boolean; percent: number };

const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

export function readDailyUsage(ping: UsagePing): DailyUsageView {
  if (!ping || ping.ok !== true) return { kind: "missing" };
  if (!ping.connected) return { kind: "disconnected" };
  const u = ping.usage as { pagesToday?: unknown; maxPages?: unknown; limitToday?: unknown } | null | undefined;
  if (!u || typeof u !== "object") return { kind: "unknown" };
  const pagesToday = count(u.pagesToday);
  const maxPages = count(u.maxPages);
  if (pagesToday === null || maxPages === null || maxPages === 0 || typeof u.limitToday !== "boolean") return { kind: "unknown" };
  return { kind: "ok", pagesToday, maxPages, limitToday: u.limitToday, percent: Math.min(100, Math.round((pagesToday / maxPages) * 100)) };
}
