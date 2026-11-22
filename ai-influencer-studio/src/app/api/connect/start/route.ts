import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { CONNECT_APPS, authorizeUrl, isConnectKey } from "@/lib/connectApps";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** GET ?platform= — 본인 앱으로 플랫폼 동의 화면을 연다(새 탭). 저장은 기준 프로그램의 콜백이 같은 회원인지 확인한 뒤 한다 */
export async function GET(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const platform = new URL(request.url).searchParams.get("platform");
  if (!isConnectKey(platform)) return NextResponse.json({ error: "플랫폼이 올바르지 않습니다." }, { status: 400 });
  const { data } = await createAdminClient().from("user_api_keys").select("provider, api_key")
    .eq("user_id", access.user.id).in("provider", [CONNECT_APPS[platform].idKey, CONNECT_APPS[platform].secretKey]);
  const value = (name: string) => data?.find((r: { provider: string; api_key: string | null }) => r.provider === name)?.api_key?.trim();
  const id = value(CONNECT_APPS[platform].idKey);
  if (!id || !value(CONNECT_APPS[platform].secretKey)) return NextResponse.json({ error: "본인 앱 ID와 시크릿을 먼저 저장해 주세요." }, { status: 400 });
  return NextResponse.redirect(authorizeUrl(platform, id, access.user.id), 302);
}
