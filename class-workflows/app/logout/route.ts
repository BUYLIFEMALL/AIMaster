import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { APP_URL, loginUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = createClient();
  await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL(loginUrl(APP_URL)), 303);
}
