import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { validInstaPaths } from "@/lib/instagram/feedImage";
import { INSTA_BUCKET, removeImages } from "@/lib/instagram/posting";
import { getMemberAccount } from "@/lib/memberIntegrations";
import { recordPlatformPost } from "@/lib/platformPostsStore";
import { createAdminClient } from "@/lib/supabase/admin";
import { publishThreadsOnce } from "@/lib/threads/publish";
import { THREADS_MAX_TEXT, threadsTextLength } from "@/lib/threads/text";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

const SCOPES = ["threads_basic", "threads_content_publish"];

/** POST — 회원 본인 쓰레드 계정에 바로 올린다. 임시 사진은 인스타와 같은 본인 폴더를 쓰고 끝나면 모두 지운다. */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const userId = access.user.id;
  const body = (await request.json().catch(() => null)) as { paths?: unknown; text?: unknown; personaId?: unknown } | null;
  const paths = Array.isArray(body?.paths) ? body.paths.filter((p): p is string => typeof p === "string") : [];
  if (!validInstaPaths(userId, paths)) return NextResponse.json({ error: "올릴 사진 정보가 올바르지 않습니다." }, { status: 400 });

  try {
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text || threadsTextLength(text) > THREADS_MAX_TEXT) {
      return NextResponse.json({ error: "쓰레드 글은 1~500자로 적어 주세요(이모지는 여러 글자로 셉니다)." }, { status: 400 });
    }
    const admin = createAdminClient();
    const found = await getMemberAccount(admin, userId, "threads", { needScopes: SCOPES });
    if (found.status !== "ok") return NextResponse.json({ error: "쓰레드 연결과 게시 권한이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요." }, { status: 400 });
    const { externalId, accessToken, needsReconnect, tokenExpiresAt, username } = found.account;
    if (needsReconnect || (tokenExpiresAt && Date.parse(tokenExpiresAt) <= Date.now())) {
      return NextResponse.json({ error: "쓰레드 연결이 만료되었습니다. 다시 연결해 주세요." }, { status: 400 });
    }

    const storage = admin.storage.from(INSTA_BUCKET);
    const out = await publishThreadsOnce({ userId: externalId, accessToken, text, imageUrls: paths.map((p) => storage.getPublicUrl(p).data.publicUrl) });
    // 게시 기록(2026-11-23). 실패도 남긴다. 기록 실패는 결과를 바꾸지 않는다
    await recordPlatformPost(userId, { platform: "threads", personaId: body?.personaId, text, accountName: username, ...("error" in out ? { status: "failed", error: out.error } : { status: "published", postUrl: out.permalink }) });
    if ("error" in out) return NextResponse.json({ error: out.error, state: out.state }, { status: 502 });
    return NextResponse.json({ state: out.state, permalink: out.permalink, username });
  } finally {
    await removeImages(paths);
  }
}
