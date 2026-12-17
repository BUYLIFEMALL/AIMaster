import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieDomainForHost } from "@/lib/supabase/cookieDomain";

// 도메인 통일(SSO): *.vercel.app 주소로 들어온 화면 요청은 buylife.xyz 주소로 보낸다(로그인 쿠키는 .buylife.xyz에서만 공유).
const NEW_ORIGIN = "https://class-biz-prompts.buylife.xyz";

export async function middleware(request: NextRequest) {
  const reqHost = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  if (reqHost.endsWith(".vercel.app")) {
    return NextResponse.redirect(`${NEW_ORIGIN}${request.nextUrl.pathname}${request.nextUrl.search}`, 308);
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

  const protectedPath = pathname === "/";
  if (!user && (pathname === "/booking" || pathname === "/ledger")) {
    const login = new URL("/login", request.url);
    login.searchParams.set("redirect", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(login);
  }
  if (!user && protectedPath) return NextResponse.redirect(new URL("/login", request.url));
  // 이미 로그인한 회원이 로그인 화면을 열면 첫 화면으로. 로그인 전송(POST)은 넘기지 않는다(넘기면 POST / 가 되어 실패, UI사전 R7)
  if (user && pathname === "/login" && request.method === "GET") return NextResponse.redirect(new URL("/", request.url));
  return response;
}

export const config = { matcher: ["/", "/booking", "/ledger", "/logout", "/login"] };
