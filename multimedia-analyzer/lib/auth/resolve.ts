import "server-only";
import { authReady } from "./config";
import { demoAccess } from "./aimaster-access";
import { createSupabaseServer } from "./server";

// 서버 인증 공통 판별. 저장·조회의 주인(owner)은 이 결과의 verified.userId만 쓴다(요청 본문·머리글의 id는 믿지 않는다).
export type ServerAuthDeniedCode = "AUTH_REQUIRED" | "AUTH_FORBIDDEN" | "AUTH_UNAVAILABLE";
export type ServerAuthResult =
  | { kind: "local" } // 실제로는 나오지 않는다(로그인 없는 모드 없음). 시험이 막히는지 확인할 때만 쓴다.
  | { kind: "verified"; userId: string; email: string }
  | { kind: "denied"; status: 401 | 403 | 503; code: ServerAuthDeniedCode };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const denied = (status: 401 | 403 | 503, code: ServerAuthDeniedCode): ServerAuthResult => ({ kind: "denied", status, code });

// 순서: 설정 → getUser 1회 → 오류/사용자 없음 → UUID 형식 → AIMaster 공용 권한 판정. 결과를 모듈 전역에 저장하지 않는다.
export async function resolveServerAuth(): Promise<ServerAuthResult> {
  if (!authReady()) return denied(503, "AUTH_UNAVAILABLE");
  try {
    const supabase = await createSupabaseServer();
    if (!supabase) return denied(503, "AUTH_UNAVAILABLE");
    const { data, error } = await supabase.auth.getUser();
    const user = data?.user ?? null;
    if (error) {
      // 인증 서버 장애는 503, 그 밖의 오류(만료·위조 등)는 401. user가 같이 와도 믿지 않는다.
      const unavailable = (error.status !== undefined && error.status >= 500) || error.name === "AuthRetryableFetchError";
      return unavailable ? denied(503, "AUTH_UNAVAILABLE") : denied(401, "AUTH_REQUIRED");
    }
    if (!user) return denied(401, "AUTH_REQUIRED");
    if (typeof user.email !== "string") return denied(403, "AUTH_FORBIDDEN");
    if (typeof user.id !== "string" || !UUID.test(user.id)) return denied(503, "AUTH_UNAVAILABLE");
    const access = await demoAccess(user.id);
    if (access === "unavailable") return denied(503, "AUTH_UNAVAILABLE");
    if (access !== "allowed") return denied(403, "AUTH_FORBIDDEN");
    return { kind: "verified", userId: user.id.toLowerCase(), email: user.email };
  } catch {
    return denied(503, "AUTH_UNAVAILABLE");
  }
}
