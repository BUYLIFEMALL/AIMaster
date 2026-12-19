import { PROGRAM_ORIGIN } from "./login-url";

// 로그인 설정 판단. proxy와 서버 코드가 함께 쓰므로 Node 전용 모듈을 가져오지 않는다.
// 멀티미디어 분석 자동화는 항상 AIMaster 메인 로그인 + 공용 권한 판정이다. 로그인 없이 여는 모드는 없다(게스트 우회 금지).
type Env = Record<string, string | undefined>;

export function supabasePublicConfig(env: Env = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  // 공개 키는 새 이름 우선, 비었을 때만 옛 이름(AIMaster DB 연동 지침).
  const anonKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && anonKey ? { url, anonKey } : null;
}

// 권한 판정은 서버 키 연결로 읽으므로 공개 설정과 서버 키가 모두 있어야 연다. 하나라도 없으면 모든 요청을 막는다.
export function authReady(env: Env = process.env) {
  return !!supabasePublicConfig(env) && !!(env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

// 이 사이트로 인정하는 주소: 프로그램 고정 주소 + Vercel이 넣어 주는 배포 주소.
export function trustedOrigins(env: Env = process.env) {
  const origins = [PROGRAM_ORIGIN];
  for (const host of [env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_URL]) if (host?.trim()) origins.push(`https://${host.trim()}`);
  // 시험·이 PC 실행에서 주소를 더 넣을 때(쉼표로 여러 개).
  for (const item of (env.DREAM_SITE_URL ?? "").split(",").map(value => value.trim()).filter(Boolean)) {
    try { const url = new URL(item); if (url.protocol === "https:" || url.protocol === "http:") origins.push(url.origin); } catch { /* 잘못된 값은 건너뛴다 */ }
  }
  return [...new Set(origins)];
}

const LOOPBACK_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/;

// 상태를 바꾸는 요청은 이 사이트 화면에서 보낸 것만 받는다. 요청 머리글만으로 주소를 믿지 않는다.
export function allowedRequestOrigins(request: Request, env: Env = process.env) {
  const origins = new Set(trustedOrigins(env));
  const host = (request.headers.get("host") ?? "").trim().toLowerCase();
  if (!env.VERCEL && LOOPBACK_HOST.test(host)) origins.add(`http://${host}`);
  return origins;
}

export function rejectCrossSite(request: Request, { json }: { json: boolean }, env: Env = process.env): Response | null {
  const headers = { "cache-control": "no-store" };
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if ((fetchSite && fetchSite !== "same-origin") || !origin || !allowedRequestOrigins(request, env).has(origin)) {
    return Response.json({ error: "이 사이트 화면에서 보낸 요청만 받을 수 있어요. 화면을 새로 고친 뒤 다시 시도해 주세요.", code: "AUTH_ORIGIN_REJECTED" }, { status: 403, headers });
  }
  if (json) {
    const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (type !== "application/json") return Response.json({ error: "요청 형식이 올바르지 않아요.", code: "UNSUPPORTED_MEDIA_TYPE" }, { status: 415, headers });
  }
  return null;
}

export const AUTH_MESSAGES = {
  required: "로그인이 필요해요. 다시 로그인해 주세요.",
  forbidden: "이 프로그램을 쓸 권한이 없어요.",
  unavailable: "지금은 로그인을 확인할 수 없어요. 잠시 뒤 다시 시도해 주세요.",
} as const;
