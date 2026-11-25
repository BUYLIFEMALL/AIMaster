import { NextResponse, type NextRequest } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { expectedMemberBlocked } from "@/lib/expectedMember";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

type Topic = Database["public"]["Tables"]["kakao_topics"]["Row"];
export type TopicsSnapshot = {
  topics: Pick<Topic, "id" | "topic_name" | "keywords" | "is_active" | "lookback_days" | "schedule_enabled" |
    "interval_minutes" | "active_hour_start" | "active_hour_end" | "notify_channels" | "target_group_id" | "text_model">[];
  groups: { id: string; name: string }[];
};
const NO_STORE = { "Cache-Control": "private, no-store" };

function mismatch() {
  return NextResponse.json({ code: "member_mismatch" }, { status: 409, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ code: "login_required" }, { status: 401, headers: NO_STORE });
    if (expectedMemberBlocked(request, user.id, true)) return mismatch();

    const access = await checkProgramAccessApi();
    if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status, headers: NO_STORE });
    if (access.user.id !== user.id) return mismatch();

    const [topics, groups] = await Promise.all([
      supabase.from("kakao_topics")
        .select("id, topic_name, keywords, is_active, lookback_days, schedule_enabled, interval_minutes, active_hour_start, active_hour_end, notify_channels, target_group_id, text_model")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.from("kakao_broadcast_groups").select("id, name").eq("user_id", user.id).order("created_at"),
    ]);
    if (topics.error || groups.error) throw new Error("Topics unavailable");
    const snapshot: TopicsSnapshot = { topics: topics.data ?? [], groups: groups.data ?? [] };
    return NextResponse.json(snapshot, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "등록한 주제를 불러오지 못했습니다." }, { status: 500, headers: NO_STORE });
  }
}
