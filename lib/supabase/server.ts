import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cookieDomainForHost } from "./cookieDomain";
import { getSupabasePublicKey } from "./env";
import { getSupabaseSecretKey } from "./serverEnv";
import { createRequestTimeoutFetch } from "./requestTimeout";

export async function createClient(options: { requestTimeoutMs?: number } = {}) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieDomain = cookieDomainForHost(headerStore.get("x-forwarded-host") ?? headerStore.get("host"));

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    getSupabasePublicKey(),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, cookieDomain ? { ...options, domain: cookieDomain } : options)
            );
          } catch {
            // Server Component에서는 쿠키 설정 불가 — 무시
          }
        },
      },
      ...(options.requestTimeoutMs
        ? { global: { fetch: createRequestTimeoutFetch(options.requestTimeoutMs) } }
        : {}),
    }
  );
}

/** 서비스 롤 (RLS 우회 — 서버/API 전용) */
export function createServiceClient() {
  const { createClient } = require("@supabase/supabase-js");
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    getSupabaseSecretKey(),
    {
      auth: { persistSession: false },
      // Next.js가 Server Component/Route Handler 안의 fetch 호출을 라우트 설정(dynamic
      // = "force-dynamic")과 무관하게 캐시하는 경우가 있어(관리자 화면에서 변경 직후에도
      // 예전 데이터가 보이던 버그의 원인 — lib/supabase/service.ts와 동일 수정), 이
      // 클라이언트가 만드는 모든 요청에 명시적으로 no-store를 강제한다.
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          fetch(input, { ...init, cache: "no-store" }),
      },
    }
  );
}
