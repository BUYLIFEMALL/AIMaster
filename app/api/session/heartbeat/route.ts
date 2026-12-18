import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { cookieDomainForHost } from "@/lib/supabase/cookieDomain";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  if (!token) return NextResponse.json({ error: "세션 없음" }, { status: 401 });

  const service = createServiceClient();
  const { data, error } = await service
    .from("user_sessions")
    .update({ last_active: new Date().toISOString() })
    .eq("session_token", token)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "세션 확인을 잠시 할 수 없습니다" }, { status: 503 });
  }

  if (!data) {
    const response = NextResponse.json({ error: "세션이 만료되었습니다" }, { status: 401 });
    response.cookies.set("session_token", "", { maxAge: 0, path: "/", httpOnly: true, sameSite: "lax" });
    const domain = cookieDomainForHost(req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
    if (domain) {
      // 두 쿠키의 이름은 같고 범위가 다르므로 별도 Set-Cookie를 보낸다.
      response.headers.append("Set-Cookie", `session_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Domain=${domain}`);
    }
    return response;
  }

  return NextResponse.json({ success: true });
}
