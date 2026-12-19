import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cookieDomainFor } from "./aimaster-access";
import { supabasePublicConfig } from "./config";

// 서버 컴포넌트·라우트에서 쓰는 Supabase 연결(로그인 세션 쿠키 사용, 비밀키 없음).
export async function createSupabaseServer(options?: Readonly<{
  fetch?: typeof fetch;
  cookieWrites?: "disabled" | Readonly<{ onError: () => void; onWritten: () => void }>;
}>) {
  const config = supabasePublicConfig();
  if (!config) return null;
  const store = await cookies();
  // 메인 로그인 쿠키와 같은 .buylife.xyz 범위로 쓴다(로그아웃이 공용 쿠키를 실제로 지우게).
  const domain = cookieDomainFor((await headers()).get("host"));
  return createServerClient(config.url, config.anonKey, {
    ...(domain && { cookieOptions: { domain } }),
    ...(options?.fetch && { global: { fetch: options.fetch } }),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy가 맡는다.
        const policy = options?.cookieWrites;
        if (policy === "disabled") return;
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
          if (list.length) policy?.onWritten();
        } catch { policy?.onError(); }
      },
    },
  });
}
