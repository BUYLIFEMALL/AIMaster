import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieDomainForHost } from "@/lib/supabase/cookieDomain";

// 도메인 통일(SSO): *.vercel.app 주소로 들어온 화면 요청은 buylife.xyz 주소로 보낸다(로그인 쿠키는 .buylife.xyz에서만 공유).
// AI Class 이관(2026-12-16 docs/AI_CLASS_PROGRAM_POLICY.md): 새 주소 class-ui-dict. 옛 주소 screen-word-note 는 화면만 새 주소로 넘긴다.
const NEW_ORIGIN = "https://class-ui-dict.buylife.xyz";
const OLD_HOST = "screen-word-note.buylife.xyz";

export async function middleware(request: NextRequest) {
  const reqHost = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const { pathname: path, search } = request.nextUrl;
  if (reqHost.endsWith(".vercel.app")) {
    return NextResponse.redirect(`${NEW_ORIGIN}${path}${search}`, 308);
  }
  // 옛 주소: 최초 전환은 화면(GET·HEAD)만 임시 307 + 캐시 금지(되돌릴 때 브라우저·중간 캐시에 이동이 남지 않게).
  // /api/*·/logout 은 넘기지 않는다(열린 옛 탭의 즐겨찾기 저장·로그아웃 유지, 다른 주소로 넘기면 저장 요청이 막힘).
  // 옛 주소 /sync 는 남긴다(R4): 그 브라우저에 남은 저장 못 한 즐겨찾기를 회원이 열어서 다시 보내는 좁은 경로. 새 주소의 /sync 는 첫 화면으로
  if (reqHost !== OLD_HOST && path === "/sync") return NextResponse.redirect(new URL("/", request.url), 307);
  if (reqHost === OLD_HOST && (request.method === "GET" || request.method === "HEAD") && !path.startsWith("/api/") && path !== "/logout" && path !== "/sync") {
    const res = NextResponse.redirect(`${NEW_ORIGIN}${path}${search}`, 307);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  }
  const cookieDomain = cookieDomainForHost(reqHost);
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim())!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, cookieDomain ? { ...options, domain: cookieDomain } : options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;

  const protectedPath = pathname === "/" || pathname === "/guide" || pathname === "/sync" || pathname.startsWith("/u/");
  if (!user && protectedPath) return NextResponse.redirect(new URL("/login", request.url));
  // 이미 로그인한 회원이 로그인 화면을 열면 첫 화면으로. 로그인 전송(POST)은 넘기지 않는다(넘기면 POST / 가 되어 실패)
  if (user && pathname === "/login" && request.method === "GET") return NextResponse.redirect(new URL("/", request.url));
  return response;
}

export const config = { matcher: ["/", "/guide", "/sync", "/u/:path*", "/logout", "/login", "/api/favorites"] };
