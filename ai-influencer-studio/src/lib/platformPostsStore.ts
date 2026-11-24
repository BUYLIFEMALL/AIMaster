import "server-only";
// 게시 기록 저장·조회(표 aif_platform_posts) — 2026-11-23, CC-SNS-01. 순수 규칙은 platformPosts.ts.
// 기록 실패는 게시 결과를 바꾸지 않는다(이미 올라간 글을 「실패」로 보이게 하지 않음). 30일 정리는 예외 회원을 빼고, 확인 못 하면 안 지운다.
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET } from "@/lib/historyStore";
import { listLibrary } from "@/lib/library/store";
import { loadRetentionExemptIdsStrict } from "@/lib/retentionExempt";
import { INSTA_BUCKET } from "@/lib/instagram/posting";
import { buildPlatformPostRow, PLATFORM_POSTS_TABLE, postRowExpired, shouldCleanup, type PlatformPostInput, type PostRetentionRow } from "./platformPosts";

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 회원 본인 페르소나 이름(화면이 보낸 이름은 믿지 않는다). 없으면 null */
async function personaName(userId: string, personaId: unknown): Promise<string | null> {
  if (typeof personaId !== "string" || !UUID.test(personaId)) return null;
  try {
    const r = await listLibrary({ bucket: createAdminClient().storage.from(BUCKET), userId } as Parameters<typeof listLibrary>[0]);
    const items = (r.body as { items?: { id: string; name: string; kind: string }[] }).items ?? [];
    return items.find((i) => i.id === personaId && i.kind === "persona")?.name ?? null;
  } catch {
    return null;
  }
}

/** 게시 기록 한 줄 남기기. 어떤 오류도 밖으로 던지지 않는다 */
export async function recordPlatformPost(userId: string, input: Omit<PlatformPostInput, "personaName">): Promise<void> {
  try {
    const row = buildPlatformPostRow(userId, { ...input, personaName: await personaName(userId, input.personaId) });
    if (row) await createAdminClient().from(PLATFORM_POSTS_TABLE).insert(row);
  } catch {
    // 기록만 실패 — 게시는 그대로
  }
}

const COLUMNS = "id, platform, persona_id, persona_name, status, privacy, text_excerpt, post_url, account_name, error_message, published_at, scheduled_at, created_at";

/** 내 게시 기록(최신 100건). 먼저 예외가 아닌 회원의 30일 지난 기록을 지운다 */
export async function listPlatformPosts(userId: string) {
  const admin = createAdminClient();
  let exempt: "exempt" | "not_exempt" | "unknown" = "unknown";
  try {
    exempt = (await loadRetentionExemptIdsStrict(admin)).has(userId) ? "exempt" : "not_exempt";
  } catch {
    exempt = "unknown";
  }
  if (shouldCleanup(exempt)) {
    // 30일 지난 줄 중 지울 때가 된 것만(구글 블로그 사진 글은 발행+1년, 2026-11-24). 아직 올라가지 않은 예약·게시 중은 지우지 않는다
    const { data: old } = await admin.from(PLATFORM_POSTS_TABLE).select("id, platform, status, media_paths, created_at, published_at, scheduled_at")
      .eq("user_id", userId).lt("created_at", new Date(Date.now() - RETENTION_MS).toISOString()).limit(200);
    const expired = ((old ?? []) as (PostRetentionRow & { id: string })[]).filter((r) => postRowExpired(r));
    let gone = expired;
    const media = expired.flatMap((r) => r.media_paths ?? []).filter((p) => p.startsWith(`${userId}/`));
    if (media.length) {
      const removed = await admin.storage.from(INSTA_BUCKET).remove(media);
      if (removed.error) gone = expired.filter((r) => !(r.media_paths ?? []).length); // 사진을 못 지웠으면 그 줄은 남겨 다음에 다시
    }
    if (gone.length) await admin.from(PLATFORM_POSTS_TABLE).delete().eq("user_id", userId).in("id", gone.map((r) => r.id));
  }
  const { data, error } = await admin.from(PLATFORM_POSTS_TABLE).select(COLUMNS).eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
  return error ? null : data ?? [];
}
