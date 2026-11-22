// 콘텐츠 올릴 플랫폼의 연결 상태 — 2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_PLATFORM_PUBLISH.md 1단계.
// 연결은 각 전용 프로그램에서 한 번(공용 member_platform_accounts). 여기서는 토큰을 읽지 않고 상태만 판정한다.

export const CONNECTION_PLATFORMS = ["instagram", "threads", "wordpress", "blogger", "youtube"] as const;
export type ConnectionKey = (typeof CONNECTION_PLATFORMS)[number];
/** 토큰·extra를 뺀 칸만 */
export const CONNECTION_COLUMNS = "platform, username, granted_scopes, token_expires_at, needs_reconnect";

const G = "https://www.googleapis.com/auth/";
type Rule = {
  label: string;
  /** 하나라도 있으면 게시할 수 있는 권한 묶음 */
  scopes: string[][];
  /** 접근 토큰 만료가 곧 끊김인가(갱신 토큰을 쓰는 곳은 아님) */
  expiryEnds: boolean;
  /** 이 프로그램에서 지금 올릴 수 있는가 */
  canPost: boolean;
};
const RULES: Record<ConnectionKey, Rule> = {
  instagram: { label: "인스타그램", scopes: [], expiryEnds: true, canPost: true },
  threads: { label: "쓰레드", scopes: [["threads_basic", "threads_content_publish"]], expiryEnds: true, canPost: false },
  wordpress: { label: "워드프레스", scopes: [], expiryEnds: false, canPost: false },
  blogger: { label: "구글 블로그", scopes: [[G + "blogger"]], expiryEnds: false, canPost: false },
  youtube: { label: "유튜브", scopes: [[G + "youtube.upload"], [G + "youtube"], [G + "youtube.force-ssl"]], expiryEnds: false, canPost: false },
};

type Row = { platform: string; username: string | null; granted_scopes: string[] | null; token_expires_at: string | null; needs_reconnect: boolean };
export type ConnectionState = "ok" | "scope" | "reconnect" | "none";
export type Connection = { key: ConnectionKey; label: string; state: ConnectionState; username: string; connectUrl: string | null; canPost: boolean };

/** rows는 기본 계정 → 최근 갱신 순. 인스타는 게시 경로와 같은 판정(getMemberInstagramAccount)을 받는다 */
export function buildConnections(
  rows: Row[],
  catalog: { key: string; connect_program_url: string | null }[],
  instagram: { connected: boolean; username: string; expired: boolean },
  now = Date.now(),
): Connection[] {
  return CONNECTION_PLATFORMS.map((key) => {
    const rule = RULES[key];
    const url = catalog.find((c) => c.key === key)?.connect_program_url;
    const base = { key, label: rule.label, canPost: rule.canPost, connectUrl: url?.startsWith("https://") ? url : null };
    if (key === "instagram") {
      return { ...base, username: instagram.username, state: !instagram.connected ? "none" : instagram.expired ? "reconnect" : "ok" };
    }
    const row = rows.find((r) => r.platform === key);
    if (!row) return { ...base, username: "", state: "none" };
    const have = new Set(row.granted_scopes ?? []);
    const allowed = !rule.scopes.length || rule.scopes.some((set) => set.every((s) => have.has(s)));
    const expired = rule.expiryEnds && !!row.token_expires_at && Date.parse(row.token_expires_at) <= now;
    return { ...base, username: row.username ?? "", state: row.needs_reconnect || expired ? "reconnect" : allowed ? "ok" : "scope" };
  });
}
