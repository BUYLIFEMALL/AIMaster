// 오늘 수집 사용량(2026-11-24) — 확장 ping 응답에서 숫자만 꺼내 화면 상태로 바꾼다.
// 「값을 모름」(확장 없음·연결 안 됨·다른 계정·옛 확장)과 「실제 0페이지」를 섞지 않는다. 한도 판정은 확장이 하고 여기서는 표시만.
// 숫자는 확장 연결 계정과 지금 로그인 계정이 같을 때만 쓴다(확장 web-bridge가 대조, 화면은 usageAccount "same"만 믿는다).

export type UsagePing = { ok?: boolean; connected?: boolean; usage?: unknown; usageAccount?: unknown } | null | undefined;

export type DailyUsageView =
  | { kind: "missing" } // 확장 응답 없음(설치 안 함·꺼짐)
  | { kind: "disconnected" } // 확장은 있으나 연결 안 됨
  | { kind: "mismatch" } // 확장 연결 계정 ≠ 로그인 계정(또는 대조 불가) — 숫자를 보이지 않는다
  | { kind: "unavailable" } // 같은 계정인데 숫자를 못 받음 — 숫자를 보이지 않는다
  | { kind: "unknown" } // 옛 확장(사용량을 알려 주지 않음) — 0으로 보이면 안 됨
  | { kind: "ok"; pagesToday: number; maxPages: number; limitToday: boolean; percent: number };

const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

export function readDailyUsage(ping: UsagePing): DailyUsageView {
  if (!ping || ping.ok !== true) return { kind: "missing" };
  if (!ping.connected) return { kind: "disconnected" };
  // 옛 확장은 usage·usageAccount 칸 자체가 없다
  if (!("usage" in ping) && !("usageAccount" in ping)) return { kind: "unknown" };
  if (ping.usageAccount !== "same") return { kind: "mismatch" };
  const u = ping.usage as { pagesToday?: unknown; maxPages?: unknown; limitToday?: unknown } | null | undefined;
  if (!u || typeof u !== "object") return { kind: "unavailable" };
  const pagesToday = count(u.pagesToday);
  const maxPages = count(u.maxPages);
  if (pagesToday === null || maxPages === null || maxPages === 0 || typeof u.limitToday !== "boolean") return { kind: "unavailable" };
  return { kind: "ok", pagesToday, maxPages, limitToday: u.limitToday, percent: Math.min(100, Math.round((pagesToday / maxPages) * 100)) };
}
