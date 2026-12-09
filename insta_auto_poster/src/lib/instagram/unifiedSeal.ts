// 통합 로그인 연결 흐름의 무작위 값·봉인(암호화) 도구 — 2026-12-02 Master 보완.
// · state·참조값 = 무작위 256비트(회원 ID 아님). 저장·소비는 서버 저장소(unifiedFlow.ts / unifiedFlowStore.ts).
// · 확정 전 Meta 토큰·후보는 봉인문으로만 서버에 저장 — 브라우저는 참조값 쿠키(UNIFIED_REF_COOKIE)만 가진다.
// · 봉인 = AES-256-GCM(키는 서버 비밀값에서 HKDF로 이 용도 전용 키를 만든다). 키가 없거나 변조되면 열리지 않는다(fail closed).
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

export const STATE_PURPOSE = "insta_unified_connect_state";
export const PENDING_PURPOSE = "insta_unified_connect_pending";
/** 브라우저에 두는 유일한 값 — 확정 대기 무작위 참조(서버엔 그 해시만, 토큰 아님) */
export const UNIFIED_REF_COOKIE = "insta_unified_ref";
/** 연결 흐름 유효 시간(Meta 로그인~계정 확정) */
export const FLOW_TTL_MS = 10 * 60 * 1000;

const INFO = "aimaster-insta-unified-login-seal-v1";

function keyFrom(secret: string): Buffer {
  if (!secret) throw new Error("seal key missing");
  return Buffer.from(hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.alloc(0), Buffer.from(INFO, "utf8"), 32));
}

const b64url = (b: Buffer) => b.toString("base64url");

/** JSON → 봉인 문자열(iv.tag.ciphertext, base64url) */
export function sealJson(value: unknown, secret: string): string {
  const key = keyFrom(secret);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return `${b64url(iv)}.${b64url(c.getAuthTag())}.${b64url(body)}`;
}

/** 봉인 문자열 → JSON. 키 없음·형식 오류·변조면 null */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function openJson(sealed: string, secret: string): any | null {
  try {
    if (!secret || !sealed) return null;
    const [iv, tag, body] = sealed.split(".");
    if (!iv || !tag || !body) return null;
    const d = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    const plain = Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
    return JSON.parse(plain);
  } catch {
    return null;
  }
}

/** OAuth state로 보낼 무작위 일회용 값(256비트) */
export function newStateNonce(): string {
  return b64url(randomBytes(32));
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** 게시에 꼭 필요한 권한이 실제로 받은 권한에 모두 있는가(확인 실패=빈 목록은 통과 아님) */
export function hasPublishScopes(granted: readonly string[]): boolean {
  return ["instagram_basic", "instagram_content_publish"].every((s) => granted.includes(s));
}

export interface UnifiedPending {
  accessToken: string;
  candidates: { pageId: string; pageName: string; igUserId: string; igUsername: string }[];
  tokenExpiresAt: string | null;
  expirySource: string;
  clientBusinessId: string | null;
  configId: string | null;
  grantedScopes: string[];
}

/**
 * 확정 대기 정보(봉인 쿠키) 열기 — 같은 회원·용도·만료 전·게시 권한·후보가 모두 있을 때만.
 * 봉인되지 않은 일반 JSON 쿠키는 열리지 않으므로 신뢰하지 않는다(Master 보완 ①).
 */
export function readUnifiedPending(sealed: string, sessionUserId: string, secret: string, now = Date.now()): UnifiedPending | null {
  const o = openJson(sealed, secret);
  if (!o || typeof o !== "object") return null;
  if (o.purpose !== PENDING_PURPOSE || typeof o.userId !== "string" || !sameText(o.userId, sessionUserId)) return null;
  if (typeof o.exp !== "number" || o.exp <= now) return null;
  if (typeof o.accessToken !== "string" || !o.accessToken) return null;
  const scopes = Array.isArray(o.grantedScopes) ? o.grantedScopes.filter((s: unknown): s is string => typeof s === "string") : [];
  if (!hasPublishScopes(scopes)) return null;
  const candidates = Array.isArray(o.candidates)
    ? o.candidates.filter((c: unknown) => c && typeof c === "object" && typeof (c as { pageId?: unknown }).pageId === "string" && typeof (c as { igUserId?: unknown }).igUserId === "string")
    : [];
  if (candidates.length === 0) return null;
  return {
    accessToken: o.accessToken,
    candidates,
    tokenExpiresAt: typeof o.tokenExpiresAt === "string" ? o.tokenExpiresAt : null,
    expirySource: typeof o.expirySource === "string" ? o.expirySource : "response_no_expiry",
    clientBusinessId: typeof o.clientBusinessId === "string" ? o.clientBusinessId : null,
    configId: typeof o.configId === "string" ? o.configId : null,
    grantedScopes: scopes,
  };
}

/** 봉인 키 재료 — 서버 전용 비밀값(Supabase 서버 키)에서 이 용도 전용 키를 파생. 없으면 빈 문자열(→ 흐름 거부) */
export function sealSecret(): string {
  return (process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "");
}
