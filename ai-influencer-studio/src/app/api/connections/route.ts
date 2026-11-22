import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { CONNECTION_COLUMNS, CONNECTION_PLATFORMS, buildConnections } from "@/lib/connections";
import { getMemberInstagramAccount } from "@/lib/instagram/memberAccount";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** GET — 회원 본인의 플랫폼 연결 상태(토큰 없음). 연결은 각 전용 프로그램에서 한 번 */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });

  const admin = createAdminClient();
  const keys = [...CONNECTION_PLATFORMS];
  const [accounts, catalog, instagram] = await Promise.all([
    admin.from("member_platform_accounts").select(CONNECTION_COLUMNS).eq("user_id", access.user.id).in("platform", keys)
      .order("is_default", { ascending: false }).order("updated_at", { ascending: false }),
    admin.from("integration_catalog").select("key, connect_program_url").in("key", keys),
    getMemberInstagramAccount(access.user.id),
  ]);
  if (accounts.error || catalog.error) return NextResponse.json({ error: "연결 상태를 불러오지 못했습니다." }, { status: 500 });

  const connections = buildConnections(accounts.data ?? [], catalog.data ?? [], {
    connected: !!instagram,
    username: instagram?.username ?? "",
    expired: instagram?.expired ?? false,
  });
  return NextResponse.json({ connections });
}
