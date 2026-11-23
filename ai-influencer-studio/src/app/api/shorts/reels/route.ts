import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { MAX_INSTA_CAPTION } from "@/lib/instagram/feedImage";
import { getMemberInstagramAccount } from "@/lib/instagram/memberAccount";
import { fetchRecentMedia, INSTA_BUCKET, removeImages } from "@/lib/instagram/posting";
import { graphBaseFor } from "@/lib/instagram/publish";
import { findSameRecentPost } from "@/lib/instagram/schedule";
import { validReelPath } from "@/lib/shorts/plan";
import { publishReelOnce } from "@/lib/shorts/reels";
import { recordPlatformPost } from "@/lib/platformPostsStore";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

/** POST — { action: "upload" } 영상 올릴 주소 / { action: "publish", path, caption } 본인 계정 릴스로 게시(영상은 끝나면 지움) */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const userId = access.user.id;
  const body = (await request.json().catch(() => null)) as { action?: unknown; path?: unknown; caption?: unknown; personaId?: unknown } | null;
  const storage = createAdminClient().storage.from(INSTA_BUCKET);

  if (body?.action === "upload") {
    const path = `${userId}/influencer-insta/${crypto.randomUUID()}/reel.mp4`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data) return NextResponse.json({ error: "영상 올릴 준비를 하지 못했습니다." }, { status: 500 });
    return NextResponse.json({ path, token: data.token });
  }

  const path = body?.path;
  if (body?.action !== "publish" || !validReelPath(userId, path)) return NextResponse.json({ error: "올릴 영상 정보가 올바르지 않습니다." }, { status: 400 });
  try {
    const caption = typeof body.caption === "string" ? body.caption.trim() : "";
    if (!caption || caption.length > MAX_INSTA_CAPTION) return NextResponse.json({ error: "릴스 글은 1~2200자로 적어 주세요." }, { status: 400 });
    const account = await getMemberInstagramAccount(userId);
    if (!account || account.expired) return NextResponse.json({ error: "인스타그램 연결이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요." }, { status: 400 });

    const startedAt = Date.now();
    const out = await publishReelOnce(
      { base: graphBaseFor(account.authMethod), igUserId: account.igUserId, accessToken: account.accessToken, videoUrl: storage.getPublicUrl(path).data.publicUrl, caption },
      {
        // 10분 안에 같은 글이 있으면 다시 올리지 않는다
        findSame: async () => {
          const recent = await fetchRecentMedia(userId);
          if (!recent) throw new Error("최근 게시물을 확인하지 못했습니다.");
          return findSameRecentPost(recent, caption, Date.now(), startedAt);
        },
      },
    );
    // 게시 기록(2026-11-23). 실패도 남긴다. 기록 실패는 결과를 바꾸지 않는다
    await recordPlatformPost(userId, { platform: "reels", personaId: body.personaId, text: caption, accountName: account.username, ...("error" in out ? { status: "failed", error: out.error } : { status: "published", postUrl: out.permalink }) });
    if ("error" in out) return NextResponse.json({ error: out.error, state: out.state }, { status: 502 });
    return NextResponse.json({ state: out.state, permalink: out.permalink });
  } finally {
    await removeImages([path]);
  }
}
