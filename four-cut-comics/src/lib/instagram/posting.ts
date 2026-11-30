import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkProgramAccess } from "@/lib/programAccess";
import { dispatchProgramExtras, SCHEDULER_POSTS_TABLE, SCHEDULER_PROGRAM_SLUG } from "./schedulerConfig";
import { getMemberInstagramAccount } from "./memberAccount";
import { graphBaseFor, publishInstagramCarousel, publishInstagramPost } from "./publish";
import { findSameRecentPost, isTooLate, isTransientPublishError, RETRY_DELAY_MS, TOO_LATE_MESSAGE, type RecentMedia } from "./schedule";

// 인스타그램 API는 공개 이미지 주소만 받는다. INSTA 포스팅 자동화의 공개 게시용 저장소를 함께 쓰되,
// 회원 폴더 아래 `<프로그램>-insta/`(각 upload 라우트가 정함)에 게시 직후까지만(예약이면 예약 시각까지) 두고 지운다.
// INSTA가 이 저장소를 정리하는 기능을 만들면 이 폴더를 고려할 것.
// 게시 기록·예약 게시 — 공용 기준 코드 `insta-posting`(기준 ai-webtoon-studio, 사본 인플루언서·4컷; 원본 cardnews-studio posts.ts v1.24).
// 사본은 직접 고치지 않는다 — 기준만 고치고 `node scripts/check-shared-modules.mjs --sync`. 프로그램 값은 각 폴더 schedulerConfig.ts.
// 즉시 게시와 예약 실행이 같은 함수(publishPaths)를 쓴다. 게시 기록 표(SCHEDULER_POSTS_TABLE) — 회원 본인만 읽기(RLS), 쓰기는 이 서버 코드만. 생성 30일 뒤 삭제(cleanupOldPosts).
export const INSTA_BUCKET = "insta-post-images";
export const POSTS_TABLE = SCHEDULER_POSTS_TABLE;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const STUCK_MS = 30 * 60 * 1000;

export function removeImages(paths: string[]) {
  if (!paths.length) return Promise.resolve();
  return createAdminClient().storage.from(INSTA_BUCKET).remove(paths).then(() => undefined).catch(() => undefined);
}

/** 게시 성공 뒤: 첫 장은 그날 게시 목록 썸네일로 남기고 나머지만 지운다(남긴 장은 30일 정리 cleanupOldPosts가 행과 함께 지움). 실패·취소는 removeImages로 전부 지운다 */
export function removeImagesKeepThumb(paths: string[]) {
  return removeImages(paths.slice(1));
}

/** 「포스팅됨」 표식 2단계(2026-11-30, CC-SNS-01, Master msg_ef834bcb7854) — 게시 성공 뒤 남길 첫 장만 기록한다.
 *  운영 함수 member_record_posted(insta-post-images 전용, 1단계 마이그레이션 20261130111204). 버킷 게이트가 꺼져 있는 동안은 기록만 쌓이고 보관·삭제는 바뀌지 않는다.
 *  기록이 실패해도 게시 결과·사본 처리는 그대로(오류는 로그만). 반환: 호출했으면 1, 넘길 경로가 없으면 0 */
export async function recordPostedInsta(userId: string, paths: unknown[], permalink: string | null | undefined, postedAt: string | undefined): Promise<number> {
  const first = paths[0];
  if (typeof first !== "string" || !first) return 0;
  try {
    const { error } = await createAdminClient().rpc("member_record_posted", {
      p_user: userId, p_bucket: INSTA_BUCKET, p_names: [first], p_program: SCHEDULER_PROGRAM_SLUG, p_url: permalink || null, p_posted_at: postedAt,
    });
    if (error) console.error("[recordPostedInsta]", String(error.message ?? error).slice(0, 200));
  } catch (err) {
    console.error("[recordPostedInsta]", String((err as Error)?.message ?? err).slice(0, 200));
  }
  return 1;
}

export type PublishOutcome ={ ok: true; permalink: string; username: string } | { ok: false; error: string; needConnect?: boolean };

/** 회원 본인 연결값(공용 insta_accounts)으로 사진들을 게시한다(1장=피드, 2~10장=캐러셀). 사진 삭제는 호출부가 한다. */
export async function publishPaths(userId: string, paths: string[], caption: string): Promise<PublishOutcome> {
  const account = await getMemberInstagramAccount(userId);
  if (!account) return { ok: false, error: "연결된 인스타그램 계정이 없습니다. INSTA 포스팅 자동화에서 한 번 연결하면 여기서도 바로 쓸 수 있어요.", needConnect: true };
  if (account.expired) return { ok: false, error: "인스타그램 연결이 만료되었습니다. INSTA 포스팅 자동화에서 다시 연결해 주세요.", needConnect: true };
  const storage = createAdminClient().storage.from(INSTA_BUCKET);
  const imageUrls = paths.map((p) => storage.getPublicUrl(p).data.publicUrl);
  try {
    const base = { graphBase: graphBaseFor(account.authMethod), accessToken: account.accessToken, igUserId: account.igUserId, caption };
    const result = imageUrls.length === 1
      ? await publishInstagramPost({ ...base, imageUrl: imageUrls[0] })
      : await publishInstagramCarousel({ ...base, imageUrls });
    return { ok: true, permalink: result.permalink, username: account.username };
  } catch (err) {
    const msg = String((err as Error)?.message ?? "").split(account.accessToken).join("***").slice(0, 300);
    return { ok: false, error: `인스타그램 게시에 실패했습니다. ${msg}` };
  }
}

/** 회원 본인 계정의 최근 게시물(최대 10개). 조회 실패는 null — 호출부는 그때 평소대로 진행한다 */
export async function fetchRecentMedia(userId: string): Promise<RecentMedia[] | null> {
  const account = await getMemberInstagramAccount(userId);
  if (!account || account.expired) return null;
  try {
    const url = `${graphBaseFor(account.authMethod)}/${account.igUserId}/media?fields=caption,timestamp,permalink&limit=10&access_token=${encodeURIComponent(account.accessToken)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: RecentMedia[] };
    return Array.isArray(body.data) ? body.data : null;
  } catch {
    return null;
  }
}

/** 게시된 기록에 남기는 안내 — 응답은 실패였지만 인스타에 이미 올라간 것을 확인해 다시 올리지 않은 경우 */
export const ALREADY_POSTED_NOTE = "응답이 늦었지만 인스타그램에 이미 올라간 것을 확인해 다시 올리지 않았습니다.";

export async function insertPost(rec: { userId: string; paths: string[]; caption: string }, fields: Record<string, unknown>) {
  const title = rec.caption.split("\n").find((l) => l.trim())?.trim().slice(0, 120) ?? "";
  const { data, error } = await createAdminClient()
    .from(POSTS_TABLE)
    .insert({ user_id: rec.userId, title, image_paths: rec.paths, page_count: rec.paths.length, caption: rec.caption, ...fields })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export interface DispatchOptions {
  /** 이 회원의 글만(회원 cron-job.org 실행) */
  userId?: string;
  /** 운영자(Vercel) 실행에서 제외할 회원: cron-job.org를 고른 회원·일시정지 회원 */
  excludeUserIds?: string[];
  /** Vercel 방식이 꺼진 사이트에서 운영자 실행이 Vercel 회원 글을 만나면 게시하지 않고 이 안내로 실패 처리 */
  failWithMessage?: string;
}

/** 예약 시각이 지난 글을 한 건씩 잠그고(scheduled→publishing) 게시한다. 같은 글이 두 번 올라가지 않게 조건부로 잠근다. */
export async function dispatchDuePosts(limit = 10, options: DispatchOptions = {}): Promise<{ id: string; status: string }[]> {
  const admin = createAdminClient();
  let query = admin
    .from(POSTS_TABLE)
    .select("id, user_id, image_paths, caption, error_message, updated_at, scheduled_at")
    .eq("status", "scheduled")
    .lte("scheduled_at", new Date().toISOString());
  if (options.userId) query = query.eq("user_id", options.userId);
  if (options.excludeUserIds?.length) query = query.not("user_id", "in", `(${options.excludeUserIds.join(",")})`);
  const { data: due } = await query.order("scheduled_at", { ascending: true }).limit(limit);
  const results: { id: string; status: string }[] = [];
  for (const post of due ?? []) {
    const { data: claimed } = await admin
      .from(POSTS_TABLE)
      .update({ status: "publishing", updated_at: new Date().toISOString() })
      .eq("id", post.id)
      .eq("status", "scheduled")
      .select("id")
      .maybeSingle();
    if (!claimed) continue; // 다른 실행이 먼저 가져감
    const finish = (fields: Record<string, unknown>) => admin.from(POSTS_TABLE).update({ ...fields, updated_at: new Date().toISOString() }).eq("id", post.id);
    // 실행 방식이 준비 안 됐거나(failWithMessage) 24시간 넘게 밀린 예약은 올리지 않는다
    const skipMessage = options.failWithMessage ?? (isTooLate(post.scheduled_at) ? TOO_LATE_MESSAGE : null);
    if (skipMessage) {
      await finish({ status: "failed", error_message: skipMessage });
      await removeImages(post.image_paths ?? []);
      results.push({ id: post.id, status: "failed" });
      continue;
    }
    const access = await checkProgramAccess(admin as unknown as Parameters<typeof checkProgramAccess>[0], post.user_id, SCHEDULER_PROGRAM_SLUG);
    if (!access.allowed) {
      await finish({ status: "failed", error_message: "예약 시각에 프로그램 이용 권한(또는 핸드폰 등록)이 확인되지 않아 게시하지 않았습니다." });
      await removeImages(post.image_paths ?? []);
      results.push({ id: post.id, status: "failed" });
      continue;
    }
    // 다시 시도하는 차례면, 1차 시도가 실제로는 올라갔는데 응답만 늦었던 경우를 먼저 확인해 중복 게시를 막는다
    if (post.error_message) {
      const same = findSameRecentPost((await fetchRecentMedia(post.user_id)) ?? [], post.caption ?? "", Date.now(), post.updated_at ? Date.parse(post.updated_at) : undefined);
      if (same) {
        const publishedAt = same.timestamp ? new Date(same.timestamp).toISOString() : new Date().toISOString();
        await finish({ status: "published", published_at: publishedAt, permalink: same.permalink ?? null, error_message: ALREADY_POSTED_NOTE });
        await recordPostedInsta(post.user_id, post.image_paths ?? [], same.permalink, publishedAt);
        await removeImagesKeepThumb(post.image_paths ?? []);
        results.push({ id: post.id, status: "already_published" });
        continue;
      }
    }
    const out = await publishPaths(post.user_id, post.image_paths ?? [], post.caption ?? "");
    // 일시 오류는 한 번만 10분 뒤 다시 시도. 예약 상태로 되돌리고 실패 사유를 남겨 두면, 그 사유가 「이미 한 번 다시 시도했다」는 표시가 된다(사진은 보관).
    if (!out.ok && !out.needConnect && !post.error_message && isTransientPublishError(out.error)) {
      await finish({ status: "scheduled", scheduled_at: new Date(Date.now() + RETRY_DELAY_MS).toISOString(), error_message: `1차 실패 — 10분 뒤 한 번 더 시도합니다. ${out.error}`.slice(0, 400) });
      results.push({ id: post.id, status: "retry" });
      continue;
    }
    const publishedAt = new Date().toISOString();
    await finish(out.ok ? { status: "published", published_at: publishedAt, permalink: out.permalink, ig_username: out.username, error_message: null } : { status: "failed", error_message: out.error });
    if (out.ok) await recordPostedInsta(post.user_id, post.image_paths ?? [], out.permalink, publishedAt);
    await (out.ok ? removeImagesKeepThumb : removeImages)(post.image_paths ?? []);
    results.push({ id: post.id, status: out.ok ? "published" : "failed" });
  }
  // 2026-11-23 프로그램 추가 실행(예: AI 인플루언서의 쓰레드·릴스 예약). 값 파일 schedulerConfig.ts가 정한다. 실패해도 인스타 결과는 그대로
  try {
    results.push(...(await dispatchProgramExtras(options)));
  } catch (error) {
    console.error("[dispatchProgramExtras]", error instanceof Error ? error.message : error);
  }
  return results;
}

/** 30일 자동 삭제 예외 회원(관리자·시험 계정·보관 연장 — profiles.retention_exempt = true) id. 읽지 못하면 null(그때는 아무것도 지우지 않음) */
async function loadExemptUserIds(admin: ReturnType<typeof createAdminClient>): Promise<string[] | null> {
  const { data, error } = await admin.from("profiles").select("id").eq("retention_exempt", true);
  if (error || !Array.isArray(data)) return null;
  const ids = data.map((r: { id?: unknown }) => r?.id);
  return ids.every((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)) ? ids : null;
}

/** 30일 지난 기록·남은 사진 정리(예외 회원 제외, 2026-11-23 주인님 지시), 30분 넘게 「게시 중」에 멈춘 글은 실패 처리 */
export async function cleanupOldPosts(): Promise<{ deleted: number; unstuck: number }> {
  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
  const exempt = await loadExemptUserIds(admin);
  const old = exempt
    ? (await admin.from(POSTS_TABLE).select("id, user_id, image_paths").lt("created_at", cutoff)
        .not("user_id", "in", `(${exempt.length ? exempt.join(",") : "00000000-0000-0000-0000-000000000000"})`).limit(200)).data
    : [];
  for (const o of old ?? []) await removeImages(o.image_paths ?? []);
  if (old?.length) await admin.from(POSTS_TABLE).delete().in("id", old.map((o) => o.id));
  const { data: stuck } = await admin
    .from(POSTS_TABLE)
    .update({ status: "failed", error_message: "게시 처리가 너무 오래 걸려 중단했습니다. 인스타그램에서 올라갔는지 확인한 뒤 다시 시도해 주세요.", updated_at: new Date().toISOString() })
    .eq("status", "publishing")
    .lt("updated_at", new Date(Date.now() - STUCK_MS).toISOString())
    .select("id");
  return { deleted: old?.length ?? 0, unstuck: stuck?.length ?? 0 };
}
