import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { maskApiKey } from "@/lib/apiKeys";
import { CONNECT_APPS, checkAppValues, isConnectKey, type ConnectKey } from "@/lib/connectApps";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** GET — 본인 앱 등록 상태(앱 ID는 가려서, 시크릿은 있는지만) */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const keys = Object.keys(CONNECT_APPS) as ConnectKey[];
  const { data, error } = await createAdminClient()
    .from("user_api_keys")
    .select("provider, api_key")
    .eq("user_id", access.user.id)
    .in("provider", keys.flatMap((k) => [CONNECT_APPS[k].idKey, CONNECT_APPS[k].secretKey]));
  if (error) return NextResponse.json({ error: "앱 등록 상태를 불러오지 못했습니다." }, { status: 500 });
  const value = (name: string) => data?.find((r: { provider: string; api_key: string | null }) => r.provider === name)?.api_key?.trim();
  const apps = Object.fromEntries(keys.map((k) => {
    const id = value(CONNECT_APPS[k].idKey);
    return [k, { id: id ? maskApiKey(id) : null, hasSecret: !!value(CONNECT_APPS[k].secretKey) }];
  }));
  return NextResponse.json({ apps });
}

/** POST — { platform, id, secret } 본인 앱 값을 공용 키 표에 저장(빈 칸은 그대로) */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const userId = access.user.id;
  const body = (await request.json().catch(() => null)) as { platform?: unknown; id?: unknown; secret?: unknown } | null;
  if (!body || !isConnectKey(body.platform)) return NextResponse.json({ error: "플랫폼이 올바르지 않습니다." }, { status: 400 });
  const invalid = checkAppValues({ id: body.id, secret: body.secret });
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  const app = CONNECT_APPS[body.platform];
  const updated_at = new Date().toISOString();
  const rows = ([[app.idKey, body.id], [app.secretKey, body.secret]] as [string, string][])
    .filter(([, v]) => v)
    .map(([provider, api_key]) => ({ user_id: userId, provider, api_key, updated_at }));
  const { error } = await createAdminClient().from("user_api_keys").upsert(rows, { onConflict: "user_id,provider" });
  if (error) return NextResponse.json({ error: "앱 값을 저장하지 못했습니다." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
