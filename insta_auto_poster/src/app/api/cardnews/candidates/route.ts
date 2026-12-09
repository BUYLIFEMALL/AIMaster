// 📥 수집 주제로 카드뉴스(v1.79 후보) — 회원 본인이 「게시글 주제 수집」으로 모은 글 목록/한 건.
// /api/candidates/snapshot은 NewsBlur 로그인까지 해서 무거우므로 카드뉴스 기획 화면은 이 가벼운 조회를 쓴다.
import { NextResponse } from "next/server";
import { authorize } from "@/lib/cardnews/apiGuard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const HEADERS = { "Cache-Control": "private, no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const gate = await authorize();
  if (!gate.ok) return gate.response;
  const userId = gate.auth.user.id;

  try {
    const supabase = await createClient();
    const id = new URL(request.url).searchParams.get("id");
    if (id !== null) {
      if (!UUID.test(id)) return NextResponse.json({ error: "잘못된 주제 번호입니다." }, { status: 400, headers: HEADERS });
      const { data, error } = await supabase
        .from("insta_candidates")
        .select("id,title,caption,source_type,keywords,hashtags,source_input,created_at")
        .eq("user_id", userId)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: "수집한 주제를 찾지 못했습니다. 삭제되었을 수 있습니다." }, { status: 404, headers: HEADERS });
      return NextResponse.json({ candidate: data }, { headers: HEADERS });
    }
    const { data, error } = await supabase
      .from("insta_candidates")
      .select("id,title,caption,source_type,keywords,hashtags,source_input,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw error;
    return NextResponse.json({ candidates: data ?? [] }, { headers: HEADERS });
  } catch {
    return NextResponse.json({ error: "수집한 주제를 불러오지 못했습니다." }, { status: 500, headers: HEADERS });
  }
}
