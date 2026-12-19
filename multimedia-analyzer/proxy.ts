import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_MESSAGES, authReady, supabasePublicConfig } from "@/lib/auth/config";
import { aimasterLoginUrl, cookieDomainFor, demoAccess, DEMO_FORBIDDEN_HTML } from "@/lib/auth/aimaster-access";

// 멀티미디어 분석 자동화 (2026-12-18): 모든 화면·API는 AIMaster 메인 로그인 + 이 프로그램 사용권한 뒤에만 열린다.
// 401 → 메인 로그인(돌아올 곳 = 이 프로그램 고정 주소 + 같은 경로), 403 → 안내 화면, API는 JSON.
function deny(request: NextRequest, status: 401 | 403 | 503, code: string, message: string, carry?: NextResponse) {
  const { pathname, search } = request.nextUrl;
  let response: NextResponse;
  if (pathname.startsWith("/api/")) response = NextResponse.json({ error: message, code }, { status });
  else if (status === 503) response = new NextResponse(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
  else response = status === 401
    ? NextResponse.redirect(aimasterLoginUrl(`${pathname}${search}`), 307)
    : new NextResponse(DEMO_FORBIDDEN_HTML, { status, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });
  carry?.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  response.headers.set("cache-control", "no-store");
  return response;
}

export async function proxy(request: NextRequest) {
  const config = supabasePublicConfig();
  if (!config || !authReady()) return deny(request, 503, "AUTH_UNAVAILABLE", AUTH_MESSAGES.unavailable);

  let response = NextResponse.next({ request });
  // 메인 로그인 쿠키와 같은 .buylife.xyz 범위로 갱신(호스트 전용 사본 쿠키를 만들지 않음).
  const cookieDomain = cookieDomainFor(request.headers.get("host"));
  const supabase = createServerClient(config.url, config.anonKey, {
    ...(cookieDomain && { cookieOptions: { domain: cookieDomain } }),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return deny(request, 401, "AUTH_REQUIRED", AUTH_MESSAGES.required, response);
  const access = await demoAccess(user.id);
  if (access === "unavailable") return deny(request, 503, "AUTH_UNAVAILABLE", AUTH_MESSAGES.unavailable, response);
  if (access !== "allowed") return deny(request, 403, "AUTH_FORBIDDEN", AUTH_MESSAGES.forbidden, response);
  return response;
}

export const config = {
  // api/cron/files는 회원 화면이 아니라 예약 호출이다. 로그인 대신 라우트가 CRON_SECRET을 확인한다.
  matcher: ["/((?!api/cron/files$|_next/static|_next/image|favicon.ico|robots\\.txt$|ai\\.txt$|brand-mark\\.svg$|fonts/).*)"],
};
