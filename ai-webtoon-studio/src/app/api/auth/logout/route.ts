import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }); // 이 기기만(다른 기기 로그인 유지) — docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md
  const mainSiteUrl = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://buylife.xyz";
  return NextResponse.redirect(`${mainSiteUrl}/login`);
}
