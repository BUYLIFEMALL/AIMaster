import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { IS_STANDALONE } from "@/lib/deployment";

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut(IS_STANDALONE ? undefined : { scope: "local" });
  // 독립 운영(배포 키트): 메인 사이트가 없으므로 내 사이트 로그인 화면으로
  if (IS_STANDALONE) return NextResponse.redirect(new URL("/login", request.url), 303);
  const mainSiteUrl = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://buylife.xyz";
  return NextResponse.redirect(`${mainSiteUrl}/login`);
}
