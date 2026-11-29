import "server-only";
// 쓰레드·릴스 예약 게시 — 등록·취소·실행(2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_THREADS_REELS_SCHEDULE.md).
// 실행은 인스타 예약과 같은 회원 cron-job.org(1분)·Vercel(5분) 경로가 schedulerConfig.dispatchProgramExtras로 부른다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkProgramAccess } from "@/lib/programAccess";
import { getMemberAccount } from "@/lib/memberIntegrations";
import { validInstaPaths } from "@/lib/instagram/feedImage";
import { getMemberInstagramAccount } from "@/lib/instagram/memberAccount";
import { fetchRecentMedia, INSTA_BUCKET, removeImages } from "@/lib/instagram/posting";
import { graphBaseFor } from "@/lib/instagram/publish";
import { findSameRecentPost, MAX_PENDING_PER_USER, validateScheduleTime } from "@/lib/instagram/schedule";
import { SCHEDULER_PROGRAM_SLUG } from "@/lib/instagram/schedulerConfig";
import { ensureMemberSchedulerRunning, memberCronjobKey, memberSchedulerMode, platformSchedulerEnabled } from "@/lib/instagram/memberScheduler";
import { validReelPath } from "@/lib/shorts/plan";
import { publishReelOnce } from "@/lib/shorts/reels";
import { publishThreadsOnce } from "@/lib/threads/publish";
import { THREADS_MAX_TEXT, threadsTextLength } from "@/lib/threads/text";
import { PLATFORM_POSTS_TABLE, buildPlatformPostRow } from "./platformPosts";
import { buildScheduledRow, runDuePlatformPosts, type DueRow, type PublishOut } from "./platformScheduleCore";
import { CLEANUP_RECORD_ERROR, DAILY_MAX_DAYS, checkDailyReels, cleanupNotice, clearableRows, cronFailMessage, dailyItemOk, judgeSave, leftoverAfterRemove, makeReelCopies, matchSavedRows, onlyReelCopies, saveUnknownNotice, splitCronFailRows, type DailyPlatform, type DailyReelItem } from "./dailySchedule";
import { VIDEO_BUCKET } from "@/lib/video/videoLibrary";
import { POSTS_TABLE as INSTA_POSTS_TABLE } from "@/lib/instagram/posting";

const THREADS_SCOPES = ["threads_basic", "threads_content_publish"];
type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Result => ({ status, body: { error, ...extra } });

/** 남은 쓰레드·릴스 예약 수(회원 cron-job.org 작업을 끌지 정할 때 인스타 예약 수에 더함) */
export async function countScheduledPlatformPosts(service: SupabaseClient, userId: string): Promise<number> {
  const { count } = await service.from(PLATFORM_POSTS_TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled").in("platform", ["threads", "reels"]);
  return count ?? 0;
}

/** 예약 전 확인: 회원이 고른 실행 방식이 준비됐는가(인스타 예약 등록과 같은 규칙). 「내 cron-job.org」면 키를 돌려준다 */
async function scheduleReady(userId: string): Promise<{ error?: string; cronjobKey: string | null }> {
  const service = createAdminClient() as unknown as SupabaseClient;
  if ((await memberSchedulerMode(service, userId)) === "cronjob") {
    const key = await memberCronjobKey(service, userId);
    if (!key) return { cronjobKey: null, error: "「내 cron-job.org」 방식은 API 키가 필요합니다. 🔑 API키등록·플랫폼연동 → ⏰ 예약 발행에서 키를 등록해 주세요." };
    return { cronjobKey: key };
  }
  if (!platformSchedulerEnabled()) return { cronjobKey: null, error: "이 사이트는 Vercel 예약 호출이 꺼져 있습니다. 🔑 API키등록·플랫폼연동 → ⏰ 예약 발행에서 「내 cron-job.org」를 선택해 주세요." };
  return { cronjobKey: null };
}

/** 예약 등록. body: { platform: "threads"|"reels", paths(쓰레드 사진)|path(릴스 영상), text, personaId, scheduledAt } */
export async function schedulePlatformPost(userId: string, body: Record<string, unknown>): Promise<Result> {
  const platform = body.platform;
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const media = platform === "threads"
    ? (Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === "string") : [])
    : typeof body.path === "string" ? [body.path] : [];
  const drop = async (r: Result) => { await removeImages(media.filter((p) => p.startsWith(`${userId}/`))); return r; };
  if (platform === "threads") {
    if (!validInstaPaths(userId, media)) return fail(400, "예약할 사진 정보가 올바르지 않습니다.");
    if (!text || threadsTextLength(text) > THREADS_MAX_TEXT) return drop(fail(400, "쓰레드 글은 1~500자로 적어 주세요."));
    const found = await getMemberAccount(createAdminClient(), userId, "threads", { needScopes: THREADS_SCOPES });
    if (found.status !== "ok" || found.account.needsReconnect) return drop(fail(400, "쓰레드 연결과 게시 권한이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요."));
  } else if (platform === "reels") {
    if (!validReelPath(userId, media[0])) return fail(400, "예약할 영상 정보가 올바르지 않습니다.");
    if (!text || text.length > 2200) return drop(fail(400, "릴스 글은 1~2200자로 적어 주세요."));
    const account = await getMemberInstagramAccount(userId);
    if (!account || account.expired) return drop(fail(400, "인스타그램 연결이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요."));
  } else {
    return fail(400, "예약할 수 있는 곳은 쓰레드와 릴스입니다.");
  }
  const when = validateScheduleTime(body.scheduledAt);
  if (!when.ok) return drop(fail(400, when.error));
  const ready = await scheduleReady(userId);
  if (ready.error) return drop(fail(400, ready.error));
  const admin = createAdminClient();
  const { count } = await admin.from(PLATFORM_POSTS_TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled").in("platform", ["threads", "reels"]);
  if ((count ?? 0) >= MAX_PENDING_PER_USER) return drop(fail(400, `대기 중인 쓰레드·릴스 예약이 ${MAX_PENDING_PER_USER}건이라 더 예약할 수 없습니다.`));
  const row = buildScheduledRow(userId, { platform, text, mediaPaths: media, personaId: body.personaId, at: when.at });
  if (!row) return drop(fail(400, "예약할 수 있는 곳은 쓰레드와 릴스입니다."));
  const { data, error } = await admin.from(PLATFORM_POSTS_TABLE).insert(row).select("id").single();
  if (error || !data) return drop(fail(500, "예약을 저장하지 못했습니다."));
  if (ready.cronjobKey) {
    try {
      await ensureMemberSchedulerRunning(admin as unknown as SupabaseClient, userId, ready.cronjobKey);
    } catch {
      // 켜지 못하면 「예약됐는데 안 올라가는」 상태를 만들지 않도록 취소한다
      await admin.from(PLATFORM_POSTS_TABLE).update({ status: "canceled", updated_at: new Date().toISOString() }).eq("id", data.id).eq("status", "scheduled");
      return drop(fail(502, "내 cron-job.org 예약 작업을 켜지 못해 예약을 취소했습니다. 키를 확인한 뒤 다시 예약해 주세요."));
    }
  }
  return { status: 200, body: { id: data.id, scheduledAt: when.at.toISOString() } };
}

/**
 * 매일 같은 시각 묶음 예약(쓰레드, A안 — 2026-11-24 주인님 결정, 플랜 docs/PLAN_20261124_DAILY_REPEAT_SCHEDULE.md).
 * body: { items: [{ path, text, personaId? }], slots: [ISO…] } — 줄 i가 slots[i]에 올라간다(하루 하나, 게시물마다 다른 글).
 * 전부 검사한 뒤 한 번의 insert로 저장한다(모두 아니면 0). 어느 단계든 실패하면 올려 둔 사진을 모두 지운다.
 */
type DailyItem = { path?: unknown; text?: unknown; personaId?: unknown };
/** 묶음 공통 검사(쓰레드·인스타 피드): 개수·사진 경로·글·시각 순서. 실패면 올린 사진을 모두 지운다 */
async function checkDailyBatch(userId: string, body: Record<string, unknown>, platform: DailyPlatform):
  Promise<{ ok: false; result: Result } | { ok: true; items: DailyItem[]; times: Date[]; drop: (r: Result) => Promise<Result> }> {
  const items = Array.isArray(body.items) ? (body.items as DailyItem[]) : [];
  const slots = Array.isArray(body.slots) ? body.slots : [];
  const media = items.map((i) => (typeof i?.path === "string" ? i.path : "")).filter(Boolean);
  const drop = async (r: Result) => { await removeImages(media.filter((p) => p.startsWith(`${userId}/`))); return r; };
  const no = async (r: Result) => ({ ok: false as const, result: await drop(r) });
  if (!items.length || items.length > DAILY_MAX_DAYS || slots.length !== items.length) return no(fail(400, `한 번에 1~${DAILY_MAX_DAYS}일까지 예약할 수 있습니다.`));
  if (!items.every((i) => i && dailyItemOk(i, platform)) || !validInstaPaths(userId, media) || new Set(media).size !== media.length) {
    return no(fail(400, `예약할 사진이나 글이 올바르지 않습니다. 글은 1~${platform === "threads" ? 500 : 2200}자여야 합니다.`));
  }
  const times: Date[] = [];
  for (const slot of slots) {
    const when = validateScheduleTime(slot);
    if (!when.ok) return no(fail(400, when.error));
    if (times.length && when.at.getTime() <= times[times.length - 1].getTime()) return no(fail(400, "예약 시각이 날짜 순서가 아닙니다."));
    times.push(when.at);
  }
  return { ok: true, items, times, drop };
}

/** 묶음 예약 입구: body.platform 「insta」면 인스타 피드, 「reels」면 보관된 AI 영상 릴스(2026-11-29), 그 밖(없음 포함)은 쓰레드 */
export async function scheduleDaily(userId: string, body: Record<string, unknown>): Promise<Result> {
  if (body.platform === "reels") return scheduleDailyReels(userId, body);
  return body.platform === "insta" ? scheduleDailyInsta(userId, body) : scheduleDailyThreads(userId, body);
}

/**
 * 매일 예약 릴스(2026-11-29, CC-SNS-01): body { platform: "reels", items: [{ videoId, text, personaId? }], slots: [ISO…] }.
 * 영상은 이 회원 보관함(aif-history/{회원}/videos/<번호>.mp4)에서만 고른다 — 회원 번호는 서버가 정하고, 없는 영상이면 복사가 실패해 0건 저장.
 * 검사를 모두 통과한 뒤 게시용 사본을 만들고 한 번의 insert로 저장(모두 아니면 0). 어느 단계든 실패하면 만든 사본을 지운다(원본 영상은 그대로).
 * 실행·취소는 기존 릴스 예약 행과 같은 경로(publishRow·cancelPlatformPost). 대기 상한은 쓰레드·릴스 합계 20건을 함께 쓴다.
 */
export async function scheduleDailyReels(userId: string, body: Record<string, unknown>): Promise<Result> {
  const bad = checkDailyReels(body.items, body.slots);
  if (bad) return fail(400, bad);
  const items = body.items as DailyReelItem[];
  const times: Date[] = [];
  for (const slot of body.slots as unknown[]) {
    const when = validateScheduleTime(slot);
    if (!when.ok) return fail(400, when.error);
    if (times.length && when.at.getTime() <= times[times.length - 1].getTime()) return fail(400, "예약 시각이 날짜 순서가 아닙니다.");
    times.push(when.at);
  }
  const account = await getMemberInstagramAccount(userId);
  if (!account || account.expired) return fail(400, "인스타그램 연결이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요.");
  const ready = await scheduleReady(userId);
  if (ready.error) return fail(400, ready.error);
  const admin = createAdminClient();
  const { count } = await admin.from(PLATFORM_POSTS_TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled").in("platform", ["threads", "reels"]);
  if ((count ?? 0) + items.length > MAX_PENDING_PER_USER) {
    return fail(400, `대기 중인 쓰레드·릴스 예약이 ${count ?? 0}건이라 ${items.length}일을 더하면 한도(${MAX_PENDING_PER_USER}건)를 넘습니다.`);
  }
  const source = admin.storage.from(VIDEO_BUCKET);
  const made = await makeReelCopies(userId, items.map((i) => String(i.videoId)), {
    newId: () => crypto.randomUUID(),
    copy: async (from, to) => !(await source.copy(from, to, { destinationBucket: INSTA_BUCKET })).error,
    remove: (paths) => removeReelCopiesStrict(userId, paths),
  });
  if (!made.ok) {
    return withCleanup(fail(400, "작업 갤러리에서 찾을 수 없는 영상이 있어 예약하지 않았습니다. 영상 목록을 새로 불러와 다시 골라 주세요."), made.leftover, await recordCleanupPending(userId, made.leftover));
  }
  const copies = made.copies;
  /** 실패 정리(미저장 확정 때만): 엄격 정리 → 남으면 정리 대상 기록 한 줄(30일 정리 조건에 따라 지워질 수 있음, 보장 아님) */
  const drop = async (r: Result) => {
    const left = await removeReelCopiesStrict(userId, copies);
    return withCleanup(r, left, await recordCleanupPending(userId, left));
  };
  const rows = items.map((i, n) => buildScheduledRow(userId, { platform: "reels", text: String(i.text).trim(), mediaPaths: [copies[n]], personaId: i.personaId, at: times[n] }));
  const valid = rows.filter((r): r is NonNullable<typeof r> => !!r);
  if (valid.length !== rows.length) return drop(fail(400, "예약을 만들지 못했습니다."));
  // v4: insert 예외도 불명으로 잡고, 응답·다시 읽기 모두 사본별로 정확한 예약 줄 1개씩을 대조한다(요청 순서 보존).
  // 미저장은 DB 거절 코드 + 다시 읽기 0건일 때만 확정 → 그때만 사본을 지운다. 그 밖은 사본 보존·불명 안내
  let ins: "threw" | { error?: unknown; data?: unknown };
  try {
    ins = await admin.from(PLATFORM_POSTS_TABLE).insert(valid).select("id, scheduled_at, media_paths");
  } catch {
    ins = "threw";
  }
  let saved = matchSavedRows(copies, ins);
  if (!saved) {
    let found: "threw" | { error?: unknown; data?: unknown };
    try {
      found = await admin.from(PLATFORM_POSTS_TABLE).select("id, scheduled_at, media_paths").eq("user_id", userId).eq("platform", "reels").overlaps("media_paths", copies);
    } catch {
      found = "threw";
    }
    const v = judgeSave(copies, ins, found);
    if (v.state === "not_saved") return drop(fail(500, "예약을 저장하지 못했습니다."));
    if (v.state === "unknown") return fail(500, saveUnknownNotice(copies.length), { saveUncertain: true, copiesKept: copies.length });
    saved = v.rows;
  }
  if (ready.cronjobKey) {
    try {
      await ensureMemberSchedulerRunning(admin as unknown as SupabaseClient, userId, ready.cronjobKey);
    } catch {
      // v3: 취소가 확인된 줄의 사본만 지운다. 확인 안 된 줄은 아직 예약일 수 있어 사본을 남기고 재예약을 권하지 않는다.
      // 취소된 줄은 media_paths를 그대로 남겨 정리 대상 기록이 되고, 실제로 다 지워진 줄만 비운다
      const ids = saved.map((d) => d.id);
      let canceled: "threw" | { error?: unknown; data?: unknown };
      try {
        canceled = await admin.from(PLATFORM_POSTS_TABLE).update({ status: "canceled", updated_at: new Date().toISOString() }).in("id", ids).eq("user_id", userId).eq("status", "scheduled").select("id");
      } catch {
        canceled = "threw";
      }
      const split = splitCronFailRows(saved, canceled);
      const left = await removeReelCopiesStrict(userId, split.removePaths);
      const clearedIds = clearableRows(saved, split.canceledIds, left);
      if (clearedIds.length) {
        try {
          await admin.from(PLATFORM_POSTS_TABLE).update({ media_paths: [] }).in("id", clearedIds).eq("user_id", userId).eq("status", "canceled");
        } catch { /* 비우지 못해도 그 줄은 이미 지운 경로만 가리킨다 */ }
      }
      const extra = split.uncertainIds.length ? { cancelUncertain: split.uncertainIds.length, copiesKept: split.keptPaths.length } : {};
      return withCleanup(fail(502, cronFailMessage(ids.length, split.uncertainIds.length), extra), left, true);
    }
  }
  return { status: 200, body: { ids: saved.map((d) => d.id), slots: saved.map((d) => d.scheduled_at) } };
}

/** 릴스 게시용 사본 엄격 정리: 게시용 버킷 고정 + 이 회원 사본 모양만 → 지우고, 지우지 못한(확인 못 한) 경로를 돌려준다. 던지지 않는다 */
async function removeReelCopiesStrict(userId: string, paths: readonly string[]): Promise<string[]> {
  const asked = onlyReelCopies(userId, paths);
  if (!asked.length) return [];
  try {
    const r = await createAdminClient().storage.from(INSTA_BUCKET).remove(asked);
    return leftoverAfterRemove(asked, r);
  } catch {
    return leftoverAfterRemove(asked, "threw");
  }
}

/** 남은 사본을 정리 대상 기록 한 줄(failed)로 남긴다 — 30일 정리(listPlatformPosts: 열외 아닌 회원·30일 지난 줄·최대 200줄)가 지울 수 있는 근거일 뿐 삭제 보장은 아니다. 남은 게 없으면 할 일 없음 → true */
async function recordCleanupPending(userId: string, left: readonly string[]): Promise<boolean> {
  if (!left.length) return true;
  const row = buildPlatformPostRow(userId, { platform: "reels", status: "failed", error: CLEANUP_RECORD_ERROR, text: "매일 예약 릴스 사본 정리 대기" });
  if (!row) return false;
  try {
    const { error } = await createAdminClient().from(PLATFORM_POSTS_TABLE).insert({ ...row, media_paths: [...left] });
    if (!error) return true;
  } catch { /* 아래 */ }
  console.error("[daily-reels] cleanup record failed", { userId, pending: left.length });
  return false;
}

/** 응답에 정리 결과를 붙인다. 남은 게 있으면 오류 문구 뒤에 안내(기록했을 때만 「다시 지운다」) */
function withCleanup(r: Result, left: readonly string[], recorded: boolean): Result {
  if (!left.length) return r;
  const error = typeof r.body.error === "string" ? `${r.body.error} ${cleanupNotice(left.length, recorded)}` : cleanupNotice(left.length, recorded);
  return { status: r.status, body: { ...r.body, error, cleanupPending: left.length, cleanupRecorded: recorded } };
}

/**
 * 인스타 피드 묶음 예약(2026-11-24): 공용 사본 insta-posts-route(직접 수정 금지)와 같은 표·같은 행 모양(insertPost)으로
 * 한 번에 넣는다 → 기존 인스타 예약 실행(dispatchDuePosts)이 그대로 올린다. 검사·한도·실행 방식 확인은 그 라우트와 같은 규칙.
 */
export async function scheduleDailyInsta(userId: string, body: Record<string, unknown>): Promise<Result> {
  const c = await checkDailyBatch(userId, body, "insta");
  if (!c.ok) return c.result;
  const { items, times, drop } = c;
  const account = await getMemberInstagramAccount(userId);
  if (!account || account.expired) return drop(fail(400, "인스타그램 연결이 필요합니다. INSTA 포스팅 자동화에서 연결해 주세요."));
  const ready = await scheduleReady(userId);
  if (ready.error) return drop(fail(400, ready.error));
  const admin = createAdminClient();
  const { count } = await admin.from(INSTA_POSTS_TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled");
  if ((count ?? 0) + items.length > MAX_PENDING_PER_USER) {
    return drop(fail(400, `대기 중인 인스타 예약이 ${count ?? 0}건이라 ${items.length}일을 더하면 한도(${MAX_PENDING_PER_USER}건)를 넘습니다.`));
  }
  const rows = items.map((i, n) => {
    const caption = String(i.text).trim();
    return {
      user_id: userId, title: caption.split("\n").find((l) => l.trim())?.trim().slice(0, 120) ?? "", image_paths: [String(i.path)], page_count: 1, caption,
      status: "scheduled", scheduled_at: times[n].toISOString(), ig_username: account.username,
    };
  });
  const { data, error } = await admin.from(INSTA_POSTS_TABLE).insert(rows).select("id, scheduled_at");
  if (error || !data || data.length !== items.length) return drop(fail(500, "예약을 저장하지 못했습니다."));
  if (ready.cronjobKey) {
    try {
      await ensureMemberSchedulerRunning(admin as unknown as SupabaseClient, userId, ready.cronjobKey);
    } catch {
      await admin.from(INSTA_POSTS_TABLE).update({ status: "canceled", updated_at: new Date().toISOString() }).in("id", data.map((d) => d.id)).eq("status", "scheduled");
      return drop(fail(502, "내 cron-job.org 예약 작업을 켜지 못해 예약을 모두 취소했습니다. 키를 확인한 뒤 다시 예약해 주세요."));
    }
  }
  return { status: 200, body: { ids: data.map((d) => d.id), slots: data.map((d) => d.scheduled_at) } };
}

export async function scheduleDailyThreads(userId: string, body: Record<string, unknown>): Promise<Result> {
  const c = await checkDailyBatch(userId, body, "threads");
  if (!c.ok) return c.result;
  const { items, times, drop } = c;
  const found = await getMemberAccount(createAdminClient(), userId, "threads", { needScopes: THREADS_SCOPES });
  if (found.status !== "ok" || found.account.needsReconnect) return drop(fail(400, "쓰레드 연결과 게시 권한이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요."));
  const ready = await scheduleReady(userId);
  if (ready.error) return drop(fail(400, ready.error));
  const admin = createAdminClient();
  const { count } = await admin.from(PLATFORM_POSTS_TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled").in("platform", ["threads", "reels"]);
  if ((count ?? 0) + items.length > MAX_PENDING_PER_USER) {
    return drop(fail(400, `대기 중인 쓰레드·릴스 예약이 ${count ?? 0}건이라 ${items.length}일을 더하면 한도(${MAX_PENDING_PER_USER}건)를 넘습니다.`));
  }
  const rows = items.map((i, n) => buildScheduledRow(userId, { platform: "threads", text: String(i.text), mediaPaths: [String(i.path)], personaId: i.personaId, at: times[n] }));
  const valid = rows.filter((r): r is NonNullable<typeof r> => !!r);
  if (valid.length !== rows.length) return drop(fail(400, "예약을 만들지 못했습니다."));
  const { data, error } = await admin.from(PLATFORM_POSTS_TABLE).insert(valid).select("id, scheduled_at");
  if (error || !data || data.length !== items.length) return drop(fail(500, "예약을 저장하지 못했습니다."));
  if (ready.cronjobKey) {
    try {
      await ensureMemberSchedulerRunning(admin as unknown as SupabaseClient, userId, ready.cronjobKey);
    } catch {
      await admin.from(PLATFORM_POSTS_TABLE).update({ status: "canceled", updated_at: new Date().toISOString() }).in("id", data.map((d) => d.id)).eq("status", "scheduled");
      return drop(fail(502, "내 cron-job.org 예약 작업을 켜지 못해 예약을 모두 취소했습니다. 키를 확인한 뒤 다시 예약해 주세요."));
    }
  }
  return { status: 200, body: { ids: data.map((d) => d.id), slots: data.map((d) => d.scheduled_at) } };
}

/** 우리 서버가 예약 시각에 직접 올리는 것만 취소할 수 있다. 워드프레스·구글 블로그 예약은 그 플랫폼에 걸려 있어 우리 기록만 바꾸면 글은 그대로 공개된다(2026-11-24 발견) */
export const CANCELABLE_PLATFORMS = ["threads", "reels"];

/** 예약 취소(본인·예약 상태·쓰레드/릴스만). 보관한 사진·영상도 지운다 */
export async function cancelPlatformPost(userId: string, id: unknown): Promise<Result> {
  if (typeof id !== "string") return fail(400, "취소할 예약을 찾지 못했습니다.");
  const admin = createAdminClient();
  const { data } = await admin.from(PLATFORM_POSTS_TABLE).update({ status: "canceled", updated_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", userId).eq("status", "scheduled").in("platform", CANCELABLE_PLATFORMS).select("media_paths").maybeSingle();
  if (!data) return fail(404, "이미 게시됐거나 취소된 예약입니다. 블로그 예약은 그 블로그 관리 화면에서 취소해 주세요.");
  await removeImages(data.media_paths ?? []);
  return { status: 200, body: { ok: true } };
}

async function publishRow(row: DueRow): Promise<PublishOut> {
  const admin = createAdminClient();
  const storage = admin.storage.from(INSTA_BUCKET);
  const media = row.media_paths ?? [];
  const text = row.text_excerpt ?? "";
  if (row.platform === "threads") {
    const found = await getMemberAccount(admin, row.user_id, "threads", { needScopes: THREADS_SCOPES });
    if (found.status !== "ok") return { ok: false, error: "쓰레드 연결과 게시 권한이 없어 올리지 않았습니다. 다시 연결한 뒤 예약해 주세요." };
    const { externalId, accessToken, needsReconnect, tokenExpiresAt, username } = found.account;
    if (needsReconnect || (tokenExpiresAt && Date.parse(tokenExpiresAt) <= Date.now())) return { ok: false, error: "쓰레드 연결이 만료되어 올리지 않았습니다. 다시 연결해 주세요." };
    const out = await publishThreadsOnce({ userId: externalId, accessToken, text, imageUrls: media.map((p) => storage.getPublicUrl(p).data.publicUrl) });
    return "error" in out ? { ok: false, error: out.error } : { ok: true, postUrl: out.permalink ?? null, account: username ?? null };
  }
  const account = await getMemberInstagramAccount(row.user_id);
  if (!account || account.expired) return { ok: false, error: "인스타그램 연결이 만료되어 올리지 않았습니다. 다시 연결해 주세요." };
  const startedAt = Date.now();
  const out = await publishReelOnce(
    { base: graphBaseFor(account.authMethod), igUserId: account.igUserId, accessToken: account.accessToken, videoUrl: storage.getPublicUrl(media[0]).data.publicUrl, caption: text },
    {
      findSame: async () => {
        const recent = await fetchRecentMedia(row.user_id);
        if (!recent) throw new Error("최근 게시물을 확인하지 못했습니다.");
        return findSameRecentPost(recent, text, Date.now(), startedAt);
      },
    },
  );
  return "error" in out ? { ok: false, error: out.error } : { ok: true, postUrl: out.permalink ?? null, account: account.username ?? null };
}

/** 시각이 된 쓰레드·릴스 예약 실행(인스타 예약 실행 경로가 함께 부름) */
export async function dispatchDuePlatformPosts(options: { userId?: string; excludeUserIds?: string[]; failWithMessage?: string } = {}) {
  const admin = createAdminClient();
  return runDuePlatformPosts({
    now: Date.now,
    due: async () => {
      let q = admin.from(PLATFORM_POSTS_TABLE).select("id, user_id, platform, media_paths, text_excerpt, scheduled_at")
        .eq("status", "scheduled").in("platform", ["threads", "reels"]).lte("scheduled_at", new Date().toISOString()); // 워드프레스·블로거 예약은 각 플랫폼이 직접 올림
      if (options.userId) q = q.eq("user_id", options.userId);
      if (options.excludeUserIds?.length) q = q.not("user_id", "in", `(${options.excludeUserIds.join(",")})`);
      const { data } = await q.order("scheduled_at", { ascending: true }).limit(5);
      return (data ?? []) as DueRow[];
    },
    claim: async (id) => !!(await admin.from(PLATFORM_POSTS_TABLE).update({ status: "publishing", updated_at: new Date().toISOString() }).eq("id", id).eq("status", "scheduled").select("id").maybeSingle()).data,
    finish: async (id, fields) => { await admin.from(PLATFORM_POSTS_TABLE).update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id); },
    removeMedia: (paths) => removeImages(paths),
    hasAccess: async (userId) => (await checkProgramAccess(admin as unknown as Parameters<typeof checkProgramAccess>[0], userId, SCHEDULER_PROGRAM_SLUG)).allowed,
    publish: publishRow,
  }, options.failWithMessage);
}
