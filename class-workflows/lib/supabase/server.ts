import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cookieDomainForHost } from "./cookieDomain";

// 공개 키: 새 이름 → 없거나 공백이면 기존 이름(DB 연동 지침). 서버 키를 대신 쓰지 않는다.
export function createClient() {
  const cookieStore = cookies();
  const headerStore = headers();
  const cookieDomain = cookieDomainForHost(headerStore.get("x-forwarded-host") ?? headerStore.get("host"));
  return createServerClient(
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
            // 서버 컴포넌트에서는 쿠키를 쓸 수 없다 — 무시
          }
        },
      },
    },
  );
}
