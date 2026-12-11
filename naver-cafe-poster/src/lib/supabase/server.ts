import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cookieDomainForHost } from "./cookieDomain";
import type { Database } from "@/types/database.types";

// 로그인한 사용자의 세션 쿠키를 사용하는 서버 전용 클라이언트.
// RLS가 적용되므로 항상 auth.uid()에 해당하는 사용자의 데이터만 접근할 수 있습니다.
export async function createClient() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieDomain = cookieDomainForHost(headerStore.get("x-forwarded-host") ?? headerStore.get("host"));

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim())!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, cookieDomain ? { ...options, domain: cookieDomain } : options),
            );
          } catch {
            // Server Component에서 호출된 경우 setAll은 무시해도 됩니다.
          }
        },
      },
      // 2026-12-09: 서버가 대신 로그인할 때 브라우저 기기 정보를 넘긴다(공통 로그인 정책 2-2, naver-blog-agent와 같은 방식).
      global: { headers: { "User-Agent": headerStore.get("user-agent") ?? "" } },
    },
  );
}
