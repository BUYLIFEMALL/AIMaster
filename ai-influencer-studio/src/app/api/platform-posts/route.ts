import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { listPlatformPosts, recordPlatformPost } from "@/lib/platformPostsStore";
import { cancelPlatformPost, scheduleDaily, schedulePlatformPost } from "@/lib/platformSchedule";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 쓰레드·유튜브·릴스 게시 기록 — 2026-11-23, CC-SNS-01. 쓰레드·릴스는 게시 경로가 서버에서 바로 기록한다.

/** GET — 내 게시 기록(최신 100건, 30일) */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const posts = await listPlatformPosts(access.user.id);
  if (!posts) return NextResponse.json({ error: "게시 기록을 불러오지 못했습니다." }, { status: 500 });
  return NextResponse.json({ posts });
}

/** POST — 유튜브 업로드를 화면이 끝낸 뒤 결과를 남긴다(유튜브는 화면이 직접 올리므로). 본인 기록만 쌓인다 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  // 2026-11-23 쓰레드·릴스 예약 등록·취소(플랜 docs/PLAN_20261123_THREADS_REELS_SCHEDULE.md)
  if (b?.action === "schedule" || b?.action === "cancel") {
    const r = b.action === "schedule" ? await schedulePlatformPost(access.user.id, b) : await cancelPlatformPost(access.user.id, b.id);
    return NextResponse.json(r.body, { status: r.status });
  }
  // 2026-11-24 매일 같은 시각 묶음 예약(쓰레드, 플랜 docs/PLAN_20261124_DAILY_REPEAT_SCHEDULE.md)
  if (b?.action === "schedule_daily") {
    const r = await scheduleDaily(access.user.id, b); // platform: threads(기본) | insta(피드)
    return NextResponse.json(r.body, { status: r.status });
  }
  if (!b || b.platform !== "youtube") return NextResponse.json({ error: "기록할 정보가 올바르지 않습니다." }, { status: 400 });
  await recordPlatformPost(access.user.id, {
    platform: "youtube", personaId: b.personaId, status: b.status, privacy: b.privacy, text: b.text,
    postUrl: b.postUrl, externalId: b.externalId, accountName: b.accountName, error: b.error, scheduledAt: b.scheduledAt,
  });
  return NextResponse.json({ ok: true });
}
