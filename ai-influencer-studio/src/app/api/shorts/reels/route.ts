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
import { checkStoredReel, REEL_READ_TIMEOUT_MS } from "@/lib/shorts/reelRangeReader";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

/** 서버 환경 변수 이름. 값이 정확히 "observe"일 때만 관찰한다(기본 꺼짐, 요청 본문으로 켤 수 없음) */
const REEL_CHECK_ENV = "AIF_REEL_CHECK";

type ReelStorage = { createSignedUrl(path: string, expiresIn: number): Promise<{ data: { signedUrl: string } | null }> };

/**
 * PLAN6 릴스 영상 머리 관찰(2026-11-24, Master msg_6b6eef3b9fa9). 판정은 버린다 — 게시를 막거나 저장·기록·정리·재시도하지 않는다.
 * 어떤 결과·예외도 기존 흐름과 응답을 바꾸지 않는다. 토큰·주소·회원 정보를 남기지 않는다.
 */
async function observeReel(userId: string, path: string, storage: ReelStorage): Promise<void> {
  if (process.env[REEL_CHECK_ENV] !== "observe") return;
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!origin) return;
  // 관찰 한 번 전체(서명~최대 2 Range)의 앱 마감 = 요청 하나의 기본 시간(10초). 마감 신호는 어댑터까지 전파되어
  // 서명 대기·진행 중 읽기를 멈추고 다음 요청을 보내지 않는다. 마감이든 끝났든 신호를 끊어 남은 작업이 이어지지 않게 한다.
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve();
    }, REEL_READ_TIMEOUT_MS);
  });
  try {
    const run = checkStoredReel({
      userId,
      path,
      storageOrigin: origin,
      fetch,
      signUrl: async (p) => (await storage.createSignedUrl(p, 60)).data?.signedUrl ?? null,
      signal: controller.signal,
    }).then(() => undefined, () => undefined); // 관찰 실패·늦은 거부는 무시(게시 흐름에 영향 없음)
    await Promise.race([run, deadline]);
  } catch {
    // 무시
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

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

    // PLAN6 관찰(기본 꺼짐): 권한·경로·글·연결 확인 뒤, 게시 직전에 한 번. 결과는 쓰지 않는다
    await observeReel(userId, path, storage);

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
