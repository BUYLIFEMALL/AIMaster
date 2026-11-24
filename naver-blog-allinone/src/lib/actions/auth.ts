"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }); // 2026-11-24: 이 기기만 로그아웃(공통 로그인 정책 2-1)
  redirect("https://www.buylife.xyz/login");
}
