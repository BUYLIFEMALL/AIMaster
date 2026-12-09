import { NextResponse } from "next/server";
import { authorize } from "@/lib/cardnews/apiGuard";
import { getMemberInstagramAccount, INSTA_CONNECT_URL } from "@/lib/cardnews/instagram/memberAccount";
import { ALREADY_POSTED_NOTE, fetchRecentMedia, publishPaths, removeImages, removeImagesKeepThumb, validPaths } from "@/lib/cardnews/instagram/posts";
import { claimNowPublish, finishPublish } from "@/lib/cardnews/instagram/publishLock";
import { createAdminClient } from "@/lib/cardnews/supabase/admin";
import { FIRST_ATTEMPT_MARGIN_MS, findSameRecentPost, isTransientPublishError } from "@/lib/cardnews/schedule";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

const MAX_CAPTION = 2200; // 인스타그램 캡션 한도

/** POST — 회원 본인 인스타그램 계정에 카드뉴스를 바로 게시하고 게시 기록에 남긴다(1장=피드, 2~10장=캐러셀). 게시 뒤 임시 이미지는 지운다.
 *  v1.87: 게시 전에 기록(publishing)을 먼저 남겨 같은 프로젝트 동시 게시를 서버가 막고(publishLock.ts), 이미 게시한 카드뉴스는
 *  화면 「다시 게시」 확인(confirmRepublish)을 거친 요청만 새 기록 한 줄로 게시한다(예전 기록은 그대로). */
export async function POST(request: Request) {
  const gate = await authorize();
  if (!gate.ok) return gate.response;
  const userId = gate.auth.user.id;
  const startedAt = Date.now();
  const body = (await request.json().catch(() => ({}))) as { paths?: unknown; caption?: unknown; projectId?: unknown; title?: unknown; confirmRepublish?: unknown };
  const paths = Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === "string") : [];
  const caption = typeof body.caption === "string" ? body.caption.slice(0, MAX_CAPTION) : "";
  if (!validPaths(userId, paths)) return NextResponse.json({ error: "게시할 이미지 정보가 올바르지 않습니다. 다시 시도해주세요." }, { status: 400 });

  let keepThumb = false; // 게시 성공 + 기록 저장까지 됐을 때만 첫 장을 썸네일로 남긴다
  try {
    // 프로젝트 id가 왔으면 반드시 내 프로젝트여야 한다(다른 회원 프로젝트는 404). 오지 않았으면 묶음 확인 없이 기록만 남긴다.
    const rawProjectId = typeof body.projectId === "string" && /^[0-9a-f-]{36}$/i.test(body.projectId) ? body.projectId : null;
    const title = typeof body.title === "string" ? body.title : "";
    const admin = createAdminClient();
    const claim = await claimNowPublish(admin, { userId, projectId: rawProjectId, title, paths, caption, confirmRepublish: body.confirmRepublish === true });
    if (!claim.ok) {
      return NextResponse.json({ error: claim.error, busy: claim.busy ?? false, needConfirm: claim.needConfirm ?? false, lastPublishedAt: claim.lastPublishedAt ?? null }, { status: claim.status });
    }
    let out = await publishPaths(userId, paths, caption);
    if (!out.ok && out.needConnect) {
      await finishPublish(admin, { userId, postId: claim.postId, fields: { status: "failed", error_message: out.error } });
      return NextResponse.json({ error: out.error, connectUrl: INSTA_CONNECT_URL, needConnect: true }, { status: 400 });
    }
    // 일시 오류로 실패했으면 다시 누르기 전에 이미 올라갔는지 확인한다(v1.23) — 버튼을 누른 시각 이후 같은 캡션만 같은 글로 본다
    let alreadyPosted = false;
    if (!out.ok && isTransientPublishError(out.error)) {
      const same = findSameRecentPost((await fetchRecentMedia(userId)) ?? [], caption, Date.now(), startedAt + FIRST_ATTEMPT_MARGIN_MS);
      if (same) {
        out = { ok: true, permalink: same.permalink ?? "", username: (await getMemberInstagramAccount(userId))?.username ?? "" };
        alreadyPosted = true;
      }
    }
    // 선점한 내 기록에 결과를 적는다. 게시는 됐는데 기록을 못 적으면 「게시 중」으로 남겨(다시 게시로 보이지 않게) 정리 작업이 처리한다.
    const recorded = await finishPublish(admin, {
      userId,
      postId: claim.postId,
      fields: out.ok
        ? { status: "published", published_at: new Date().toISOString(), permalink: out.permalink || null, ig_username: out.username, error_message: alreadyPosted ? ALREADY_POSTED_NOTE : null }
        : { status: "failed", error_message: out.error },
    });
    if (recorded) keepThumb = out.ok;
    else console.error("insta post record error: finish update failed");
    if (!out.ok) return NextResponse.json({ error: out.error }, { status: 502 });
    return NextResponse.json({ success: true, permalink: out.permalink, username: out.username, alreadyPosted });
  } finally {
    await (keepThumb ? removeImagesKeepThumb : removeImages)(paths);
  }
}
