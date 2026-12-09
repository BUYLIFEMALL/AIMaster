import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { resolveApiKey } from "@/lib/apiKeys";
import { expectedMemberBlocked } from "@/lib/expectedMember";
import { createClient } from "@/lib/supabase/server";
import { searchYoutubeShorts, YouTubeSearchError, type ShortsOrder } from "@/lib/youtube/youtubeShorts";

export const maxDuration = 120;

const ORDERS = new Set<ShortsOrder>(["viewCount", "relevance", "date"]);
const RESPONSE_HEADERS = { "Cache-Control": "private, no-store" };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: RESPONSE_HEADERS });
}

function validDay(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day;
}

export async function POST(request: Request) {
  try {
    const access = await checkProgramAccessApi();
    if (!access.allowed) return json({ error: access.error }, access.status);
    if (expectedMemberBlocked(request, access.user.id, true)) return json({ code: "member_mismatch" }, 409);

    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query || query.length > 100) return json({ error: "검색어를 1~100자로 입력해 주세요." }, 400);

    const from = body?.dateFrom;
    const to = body?.dateTo;
    const dateFrom = validDay(from) ? from : undefined;
    const dateTo = validDay(to) ? to : undefined;
    if ((from != null && from !== "" && !dateFrom) || (to != null && to !== "" && !dateTo)
      || (dateFrom && dateTo && dateFrom > dateTo)) {
      return json({ error: "게시 시작일과 종료일을 확인해 주세요." }, 400);
    }
    const requestedOrder = body?.order as ShortsOrder;
    const order = ORDERS.has(requestedOrder) ? requestedOrder : "viewCount";
    const supabase = await createClient();
    const key = await resolveApiKey(supabase, access.user.id, "youtube_api_key");
    if (!key) return json({ error: "본인의 YouTube Data API 키를 등록해 주세요.", needKey: true }, 400);

    const videos = await searchYoutubeShorts({ query, dateFrom, dateTo, order }, key);
    return json({ videos: videos.filter(({ id }) => /^[\w-]{11}$/.test(id)) });
  } catch (error) {
    if (error instanceof YouTubeSearchError) {
      const status = error.status === 429 ? 429 : error.status >= 500 ? 502 : 400;
      return json({ error: error.message, needKey: error.invalidKey }, status);
    }
    return json({ error: "유튜브 검색을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 502);
  }
}
