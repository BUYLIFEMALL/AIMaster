import { NextResponse, type NextRequest } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getRegisteredProviders } from "@/lib/apiKeys";
import { fetchNewsblurFeeds, newsblurLogin, type NewsblurFeedSummary } from "@/lib/ai/collector";
import { expectedMemberBlocked } from "@/lib/expectedMember";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

type Candidate = Database["public"]["Tables"]["shorts_candidates"]["Row"];
export type CandidateSnapshot = {
  candidates: Pick<Candidate, "id" | "source_type" | "source_input" | "title" | "hook" | "content" | "keywords" | "created_at">[];
  videos: { id: string; candidate_id: string }[];
  missingProviders: ("openai" | "perplexity")[];
  newsblur: { username: string | null; feeds: NewsblurFeedSummary[]; error: string | null };
};

const REQUIRED_PROVIDERS = ["openai", "perplexity"] as const;
const RESPONSE_HEADERS = { "Cache-Control": "private, no-store" };

function memberMismatch() {
  return NextResponse.json({ code: "member_mismatch" }, { status: 409, headers: RESPONSE_HEADERS });
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ code: "login_required" }, { status: 401, headers: RESPONSE_HEADERS });
    }
    if (expectedMemberBlocked(request, user.id, true)) return memberMismatch();

    const access = await checkProgramAccessApi();
    if (!access.allowed) {
      return NextResponse.json({ error: access.error }, { status: access.status, headers: RESPONSE_HEADERS });
    }
    if (access.user.id !== user.id) return memberMismatch();

    const [candidates, videos, accounts, providers] = await Promise.all([
      supabase.from("shorts_candidates")
        .select("id,source_type,source_input,title,hook,content,keywords,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.from("shorts_videos").select("id,candidate_id").eq("user_id", user.id),
      supabase.from("newsblur_accounts").select("username,password").eq("user_id", user.id).maybeSingle(),
      getRegisteredProviders(supabase, user.id),
    ]);
    if (candidates.error || videos.error) throw new Error();

    const account = accounts.data;
    const newsblur: CandidateSnapshot["newsblur"] = {
      username: account?.username ?? null,
      feeds: [],
      error: accounts.error ? "NewsBlur 연결 상태를 확인하지 못했습니다." : null,
    };
    if (account) {
      try {
        const cookie = await newsblurLogin(account.username, account.password);
        newsblur.feeds = await fetchNewsblurFeeds(cookie);
      } catch {
        newsblur.error = "NewsBlur 구독 피드를 불러오지 못했습니다. 연결 상태를 확인해 주세요.";
      }
    }

    const snapshot: CandidateSnapshot = {
      candidates: candidates.data ?? [],
      videos: videos.data ?? [],
      missingProviders: REQUIRED_PROVIDERS.filter((provider) => !providers.has(provider)),
      newsblur,
    };
    return NextResponse.json(snapshot, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: "쇼츠 주제를 불러오지 못했습니다." }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
