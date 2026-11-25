// 2026-11-25 (CC-BLOG-01, EXT-DEVICE-STATUS 1안 · Master msg_3b58d9fe0c78 → 보완 msg_d454f6704d03): 설정 화면 「연결된 확장」 목록.
// 기존 nba_extension_tokens 데이터만 쓴다. 본인(서버 로그인 user_id)의 연결 완료 행(pair_code null)만 읽고,
// 토큰·연결 번호·저장된 기기 이름은 읽지도 보내지도 않는다 — 이름은 보여 주는 순서대로 「연결 1, 2…」.
// created_at은 연결 번호를 발급한 시각(auth GET)이라 「연결한 날」로 쓰지 않고 읽지도 않는다.
// last_ping_at은 첫 연결과 확장 알람이 남긴 마지막 확인 시각일 뿐이라 「최근 확인 / 오래 전 확인 / 기록 없음」으로만 말한다.

export type DeviceState = "recent" | "old" | "none";
/** minutesAgo: 서버 시각 기준 몇 분 전에 확인됐는지(미래 시각·기록 없음은 null — 화면이 「방금」으로 만들지 않게). */
export interface PublicDevice { label: string; lastSeenAt: string | null; minutesAgo: number | null; state: DeviceState }
export interface DeviceList { devices: PublicDevice[]; more: boolean }

/** 이 시간 안에 확인 기록이 있으면 「최근 확인」. */
export const RECENT_MS = 24 * 60 * 60 * 1000;
export const MAX_DEVICES = 20;
const COLUMNS = "last_ping_at";

const iso = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

function describe(lastSeenAt: string | null, now: number): Pick<PublicDevice, "minutesAgo" | "state"> {
  if (!lastSeenAt) return { minutesAgo: null, state: "none" };
  const diff = now - Date.parse(lastSeenAt);
  if (diff < 0) return { minutesAgo: null, state: "recent" }; // 시계 오차로 미래 시각
  return { minutesAgo: Math.floor(diff / 60000), state: diff <= RECENT_MS ? "recent" : "old" };
}

/** 표 행 → 화면용 목록. 연결 완료 행만, 마지막 확인 최신순(기록 없음은 뒤, 같으면 받은 순서), 최대 20개. */
export function toPublicDevices(rows: unknown, now: number): DeviceList {
  if (!Array.isArray(rows)) return { devices: [], more: false };
  const done = rows
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r) && r.pair_code == null)
    .map((r) => iso(r.last_ping_at))
    .sort((a, b) => (a && b ? Date.parse(b) - Date.parse(a) : a ? -1 : b ? 1 : 0));
  const devices = done.slice(0, MAX_DEVICES).map((lastSeenAt, i) => ({ label: `연결 ${i + 1}`, lastSeenAt, ...describe(lastSeenAt, now) }));
  return { devices, more: done.length > MAX_DEVICES };
}

type DeviceQuery = {
  select(cols: string): DeviceQuery;
  eq(col: string, val: string): DeviceQuery;
  is(col: string, val: null): DeviceQuery;
  order(col: string, opts: { ascending: boolean; nullsFirst?: boolean }): DeviceQuery;
  limit(n: number): PromiseLike<{ data: unknown; error: unknown }>;
};
type DeviceAdmin = { from(table: string): DeviceQuery };

/** 서버 전용: 서비스 롤 클라이언트로 읽되 반드시 세션 회원 user_id와 연결 완료 조건을 건다. 21개를 읽어 넘치는지 안다. */
export async function loadExtensionDevices(adminClient: unknown, userId: string, now: number): Promise<({ ok: true } & DeviceList) | { ok: false }> {
  if (!userId) return { ok: false };
  const admin = adminClient as DeviceAdmin;
  const { data, error } = await admin
    .from("nba_extension_tokens")
    .select(COLUMNS)
    .eq("user_id", userId)
    .is("pair_code", null)
    .order("last_ping_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .limit(MAX_DEVICES + 1);
  if (error) return { ok: false };
  return { ok: true, ...toPublicDevices(data, now) };
}
