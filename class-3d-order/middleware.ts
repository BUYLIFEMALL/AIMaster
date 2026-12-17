import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieDomainForHost } from "@/lib/supabase/cookieDomain";
import { PAGES } from "@/lib/pages";

// 도메인 통일(SSO): *.vercel.app 주소로 들어온 화면 요청은 buylife.xyz 주소로 보낸다(로그인 쿠키는 .buylife.xyz에서만 공유).
const KEEP_QUERY = ["mode", "labels", "op"] as const;
const NEW_ORIGIN = "https://class-3d-order.buylife.xyz";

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

  const protectedPath = pathname === "/" || PAGES.has(pathname.replace(/^\/|\/$/g, ""));
  if (!user && protectedPath) {
    // 로그인 뒤 원래 보던 견본으로 돌아오게 한다(같은 출처 경로만, lib/safeRedirect 가 다시 거른다)
    const to = new URL("/login", request.url);
    // 쿼리는 화면이 실제로 읽는 것만 남긴다: 공용 3D 틀 public/kit/common-v1.js 의 mode=explode·labels=0·op=1(R1 검수 지적)
    const keep = new URLSearchParams();
    for (const k of KEEP_QUERY) { const v = request.nextUrl.searchParams.get(k); if (v !== null) keep.set(k, v); }
    const qs = keep.toString();
    const back = pathname + (qs ? `?${qs}` : "");
    if (back !== "/") to.searchParams.set("redirect", back);
    return NextResponse.redirect(to);
  }
  // 이미 로그인한 회원이 로그인 화면을 열면 첫 화면으로. 로그인 전송(POST)은 넘기지 않는다(넘기면 POST / 가 되어 실패, UI사전 R7)
  if (user && pathname === "/login" && request.method === "GET") return NextResponse.redirect(new URL("/", request.url));
  return response;
}

export const config = { matcher: ["/", "/logout", "/login", "/:page(assembly|engine|heart|magnet|multitap|nerve|order|pump|room|seasons|skeleton|spine|switch|tumbler)"] };
