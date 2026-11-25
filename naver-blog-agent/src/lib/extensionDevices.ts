// 2026-11-25 (CC-BLOG-01, EXT-DEVICE-STATUS 1안 · Master msg_3b58d9fe0c78): 설정 화면 「연결된 확장」 목록.
// 기존 nba_extension_tokens 데이터만 쓴다. 본인(서버 로그인 user_id)의 연결 완료 행(pair_code null)만 읽고,
// 토큰·연결 번호·저장된 기기 이름은 읽지도 보내지도 않는다 — 이름은 연결 순서대로 「연결 1, 2…」.
// last_ping_at은 첫 연결과 확장 알람이 남긴 마지막 확인 시각일 뿐이라 「최근 확인 / 오래 전 확인 / 기록 없음」으로만 말한다.

export type DeviceState = "recent" | "old" | "none";
export interface PublicDevice { label: string; connectedAt: string | null; lastSeenAt: string | null; state: DeviceState }

/** 이 시간 안에 확인 기록이 있으면 「최근 확인」. */
export const RECENT_MS = 24 * 60 * 60 * 1000;
export const MAX_DEVICES = 20;
const COLUMNS = "created_at, last_ping_at";

const iso = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

function stateOf(lastSeenAt: string | null, now: number): DeviceState {
  if (!lastSeenAt) return "none";
  return now - Date.parse(lastSeenAt) <= RECENT_MS ? "recent" : "old";
}

/** 표 행 → 화면용 목록. 연결 완료 행만, 연결한 순서대로 번호를 붙이고 정해진 네 칸만 남긴다. */
export function toPublicDevices(rows: unknown, now: number): PublicDevice[] {
  if (!Array.isArray(rows)) return [];
  const done = rows
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r) && r.pair_code == null)
    .map((r) => ({ connectedAt: iso(r.created_at), lastSeenAt: iso(r.last_ping_at) }))
    .sort((a, b) => (a.connectedAt ? Date.parse(a.connectedAt) : Infinity) - (b.connectedAt ? Date.parse(b.connectedAt) : Infinity))
    .slice(0, MAX_DEVICES);
  return done.map((d, i) => ({ label: `연결 ${i + 1}`, connectedAt: d.connectedAt, lastSeenAt: d.lastSeenAt, state: stateOf(d.lastSeenAt, now) }));
}

/** 서버 전용: 서비스 롤 클라이언트로 읽되 반드시 세션 회원 user_id와 연결 완료 조건을 건다. */
type DeviceQuery = {
  select(cols: string): DeviceQuery;
  eq(col: string, val: string): DeviceQuery;
  is(col: string, val: null): DeviceQuery;
  order(col: string, opts: { ascending: boolean }): DeviceQuery;
  limit(n: number): PromiseLike<{ data: unknown; error: unknown }>;
};
type DeviceAdmin = { from(table: string): DeviceQuery };

export async function loadExtensionDevices(adminClient: unknown, userId: string, now: number): Promise<{ ok: true; devices: PublicDevice[] } | { ok: false }> {
  if (!userId) return { ok: false };
  const admin = adminClient as DeviceAdmin;
  const { data, error } = await admin
    .from("nba_extension_tokens")
    .select(COLUMNS)
    .eq("user_id", userId)
    .is("pair_code", null)
    .order("created_at", { ascending: true })
    .limit(MAX_DEVICES);
  if (error) return { ok: false };
  return { ok: true, devices: toPublicDevices(data, now) };
}
