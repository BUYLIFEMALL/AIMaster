// 매일 같은 시각 반복 예약(A안, 쓰레드) — 2026-11-24, CC-SNS-01, 주인님 결정 「A안, 게시물마다 다른 글, 14일」.
// 플랜 docs/PLAN_20261124_DAILY_REPEAT_SCHEDULE.md. 같은 글을 매일 반복하지 않고, 고른 사진 N장을 하루 하나씩 같은 시각에 올린다.
// 화면·서버가 함께 쓰는 순수 함수만 둔다. 시각 규칙은 기존 예약(lib/instagram/schedule validateScheduleTime: 10분 뒤~60일 안)과 같다.
import { THREADS_MAX_TEXT, threadsTextLength } from "./threads/text";

export const DAILY_MAX_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_LEAD_MS = 10 * 60 * 1000;
const MAX_AHEAD_MS = 60 * DAY_MS;

/** 시작 날짜(YYYY-MM-DD)·매일 시각(HH:MM, 한국 시간)·일수 → 예약 시각 ISO 목록. 하나라도 규칙 밖이면 회원에게 보일 문구 */
export function dailySlots(startDate: unknown, time: unknown, days: unknown, now = Date.now()): { ok: true; slots: string[] } | { ok: false; error: string } {
  if (typeof startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { ok: false, error: "시작 날짜를 골라 주세요." };
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, error: "매일 올릴 시각을 골라 주세요." };
  const n = Number(days);
  if (!Number.isInteger(n) || n < 1 || n > DAILY_MAX_DAYS) return { ok: false, error: `한 번에 1~${DAILY_MAX_DAYS}일까지 예약할 수 있습니다.` };
  const first = Date.parse(`${startDate}T${time}:00+09:00`);
  if (!Number.isFinite(first) || new Date(first + 9 * 3600_000).toISOString().slice(0, 10) !== startDate) return { ok: false, error: "시작 날짜가 올바르지 않습니다." };
  if (first < now + MIN_LEAD_MS) return { ok: false, error: "첫 예약은 지금부터 10분 뒤 이후로 정해 주세요." };
  const last = first + (n - 1) * DAY_MS;
  if (last > now + MAX_AHEAD_MS) return { ok: false, error: "마지막 예약이 60일 안에 들어오도록 시작 날짜를 앞당겨 주세요." };
  return { ok: true, slots: Array.from({ length: n }, (_, i) => new Date(first + i * DAY_MS).toISOString()) };
}

/** 쓰레드 글 길이(500, 이모지는 바이트 수)에 맞게 자른다 — 글자를 반쯤 자르지 않게 한 글자씩 */
export function fitThreadsText(text: unknown): string {
  let s = typeof text === "string" ? text.trim() : "";
  while (s && threadsTextLength(s) > THREADS_MAX_TEXT) s = Array.from(s).slice(0, -1).join("").trimEnd();
  return s;
}

/** 사진별 글: 그 사진을 만들 때 저장된 캡션(첫 번째). 없으면 빈 글(화면이 「AI로 만들기」를 보여 준다) */
export function photoCaption(captions: unknown): string {
  const first = Array.isArray(captions) ? captions.find((c) => typeof c === "string" && c.trim()) : undefined;
  return fitThreadsText(first ?? "");
}

/** 묶음 예약 플랫폼(2026-11-24: 쓰레드 → 인스타 피드 추가). 릴스는 사진이 아니라 보관된 AI 영상이라 아래 릴스 전용 함수로 따로 검사한다(2026-11-29) */
export type DailyPlatform = "threads" | "insta";
export const DAILY_PLATFORMS: readonly DailyPlatform[] = ["threads", "insta"];
/** 인스타 캡션 상한(공용 schedulerConfig MAX_INSTA_CAPTION과 같은 값) */
export const INSTA_MAX_TEXT = 2200;

export function dailyTextLength(platform: DailyPlatform, text: string): number {
  return platform === "threads" ? threadsTextLength(text) : Array.from(text).length;
}
export function dailyTextMax(platform: DailyPlatform): number {
  return platform === "threads" ? THREADS_MAX_TEXT : INSTA_MAX_TEXT;
}
/** 플랫폼 글 상한에 맞게 자른다 */
export function fitDailyText(platform: DailyPlatform, text: unknown): string {
  if (platform === "threads") return fitThreadsText(text);
  const s = typeof text === "string" ? text.trim() : "";
  return Array.from(s).slice(0, INSTA_MAX_TEXT).join("").trimEnd();
}

// ── 매일 예약 릴스(2026-11-29, CC-SNS-01, 주인님 결정 「이미 만든 영상 사용」, Master msg_855bf39d9819) ──
// 작업 갤러리에 보관된 AI 영상(aif-history/{회원}/videos/<번호>.mp4)을 하루 하나씩 릴스로 예약한다. 새 영상을 만들지 않는다(비용 0).
// 예약할 때 게시용 사본(insta-post-images/{회원}/influencer-insta/<새 번호>/reel.mp4)을 만들어 두고 기존 릴스 예약 행과 같은 모양으로 저장 →
// 실행·취소는 기존 경로 그대로(취소하면 게시용 사본만 지우고 원본 영상은 남는다).
export const REELS_MAX_TEXT = 2200;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export type DailyReelItem = { videoId?: unknown; text?: unknown; personaId?: unknown };

/** 릴스 한 줄: 영상 번호(uuid)·글 1~2200자 */
export function dailyReelItemOk(item: DailyReelItem): boolean {
  if (!item || typeof item.videoId !== "string" || !UUID_RE.test(item.videoId)) return false;
  const text = typeof item.text === "string" ? item.text.trim() : "";
  return !!text && Array.from(text).length <= REELS_MAX_TEXT;
}

/** 릴스 묶음 검사(서버·화면 공용): 1~14일, 시각 수 = 영상 수, 같은 영상 두 번 금지. 통과면 null, 아니면 회원에게 보일 문구 */
export function checkDailyReels(items: unknown, slots: unknown): string | null {
  const list = Array.isArray(items) ? (items as DailyReelItem[]) : [];
  const times = Array.isArray(slots) ? slots : [];
  if (!list.length || list.length > DAILY_MAX_DAYS || times.length !== list.length) return `한 번에 1~${DAILY_MAX_DAYS}일까지 예약할 수 있습니다.`;
  if (!list.every(dailyReelItemOk)) return `예약할 영상이나 글이 올바르지 않습니다. 글은 1~${REELS_MAX_TEXT}자여야 합니다.`;
  if (new Set(list.map((i) => i.videoId)).size !== list.length) return "같은 영상을 두 번 예약할 수 없습니다.";
  return null;
}

/** 보관된 원본 영상 경로(회원 번호는 서버가 정한다) */
export function reelSourcePath(userId: string, videoId: string): string {
  return `${userId}/videos/${videoId}.mp4`;
}
/** 게시용 사본 경로 — 기존 릴스 예약 검사(validReelPath)와 같은 모양 */
export function reelCopyPath(userId: string, copyId: string): string {
  return `${userId}/influencer-insta/${copyId}/reel.mp4`;
}

export type ReelCopyDeps = {
  newId: () => string;
  /** 원본(aif-history) → 게시용 사본(insta-post-images). 성공이면 true */
  copy: (from: string, to: string) => Promise<boolean>;
  /** 게시용 사본 지우기(원본은 건드리지 않는다). 지우지 못한(또는 확인 못 한) 경로를 돌려준다 */
  remove: (paths: string[]) => Promise<string[]>;
};
export type ReelCopyResult = { ok: true; copies: string[] } | { ok: false; leftover: string[] };
/** 고른 순서대로 게시용 사본을 만든다. 하나라도 실패하면 만든 사본을 지우고, 지우지 못한 사본(leftover)을 돌려준다(원본 영상은 그대로) */
export async function makeReelCopies(userId: string, videoIds: readonly string[], deps: ReelCopyDeps): Promise<ReelCopyResult> {
  const made: string[] = [];
  for (const id of videoIds) {
    const to = reelCopyPath(userId, deps.newId());
    let ok = false;
    try { ok = await deps.copy(reelSourcePath(userId, id), to); } catch { ok = false; }
    if (!ok) {
      let leftover: string[];
      try { leftover = made.length ? await deps.remove(made) : []; } catch { leftover = [...made]; }
      return { ok: false, leftover };
    }
    made.push(to);
  }
  return { ok: true, copies: made };
}

// ── 사본 정리 실패 드러내기(2026-11-29, Master msg_176d33f8c4bb, 설계 .ai/results/SNS-AIF-DAILY-REELS-CC-SNS-01/DESIGN_CLEANUP.md) ──
// 공용 removeImages는 실패를 숨긴다(11곳 공용이라 그대로 둠). 릴스 사본은 아래 엄격 판정으로 「남은 사본」을 계산해 호출자에게 돌려준다.
const REEL_COPY_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/influencer-insta\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/reel\.mp4$/;
/** 이 회원의 게시용 릴스 사본 모양만 남긴다 — 원본(…/videos/…), 다른 회원, 상대 경로(../)는 지우기에 넘기지 않는다 */
export function onlyReelCopies(userId: string, paths: readonly unknown[]): string[] {
  return paths.filter((p): p is string => typeof p === "string" && REEL_COPY_RE.exec(p)?.[1] === userId);
}
/** 저장소 지우기 결과로 「남은 경로」 계산: 예외·오류면 전부, 아니면 응답 목록(name)에 없는 경로. 결과를 확인할 수 없으면 남은 것으로 본다 */
export function leftoverAfterRemove(asked: readonly string[], outcome: "threw" | { error?: unknown; data?: unknown }): string[] {
  if (outcome === "threw" || outcome.error || !Array.isArray(outcome.data)) return [...asked];
  const done = new Set((outcome.data as { name?: unknown }[]).map((o) => (o && typeof o.name === "string" ? o.name : "")));
  return asked.filter((p) => !done.has(p));
}
// v3(Master msg_62bc33ed32c7): 30일 정리는 회원이 활동 기록을 열 때, 보관 열외가 아닌 회원의 30일 지난 기록(최대 200줄)만 지운다 →
// 「정리 대상 기록」일 뿐 삭제를 보장하지 않는다. 문구도 그렇게 쓴다.
export const CLEANUP_RECORD_ERROR = "예약 실패 뒤 남은 게시용 영상 사본 — 정리 대상 기록(30일 정리 조건에 따라 지워질 수 있음)";
/** 회원에게 보일 정리 안내. 기록을 남긴 경우에도 「정리 대상 기록」까지만 말하고 삭제를 장담하지 않는다 */
export function cleanupNotice(pending: number, recorded: boolean): string {
  if (pending <= 0) return "";
  return recorded
    ? `정리하지 못한 게시용 사본 ${pending}개는 정리 대상으로 기록해 두었습니다. 활동 기록을 열 때 30일이 지난 기록부터 정리되며, 보관 열외 회원이거나 정리 조건에 맞지 않으면 지워지지 않을 수 있습니다.`
    : `정리하지 못한 게시용 사본 ${pending}개가 남았을 수 있고 기록도 남기지 못했습니다. 관리자에게 알려 주세요.`;
}

// ── v4(Master msg_aeec11b8756a): 저장 판정 — 사본별 정확 대조, 미저장은 확정 근거가 있을 때만 ──
export type SavedReelRow = { id: string; scheduled_at: string; media_paths: string[] | null };
type DbOutcome = "threw" | { error?: unknown; data?: unknown };
/** 요청한 사본마다 media_paths가 정확히 [그 사본]인 예약 줄이 딱 1개씩이고 남는 줄·같은 번호가 없을 때만, 요청 순서대로 돌려준다. 아니면 null */
export function matchSavedRows(copies: readonly string[], outcome: DbOutcome): SavedReelRow[] | null {
  if (outcome === "threw" || outcome.error || !Array.isArray(outcome.data)) return null;
  const rows = outcome.data as SavedReelRow[];
  if (!copies.length || rows.length !== copies.length || new Set(copies).size !== copies.length) return null;
  const out: SavedReelRow[] = [];
  for (const c of copies) {
    const hit = rows.filter((r) => r && typeof r.id === "string" && Array.isArray(r.media_paths) && r.media_paths.length === 1 && r.media_paths[0] === c);
    if (hit.length !== 1) return null;
    out.push(hit[0]);
  }
  return new Set(out.map((r) => r.id)).size === out.length ? out : null;
}
/** DB가 확실히 거절한 insert인가: PostgreSQL 오류 코드 22(값)·23(제약)·42(형식·권한) 계열이면 그 insert 문 전체가 되돌려진다. 예외·응답 끊김·그 밖의 오류는 아님 */
export function insertDefinitelyRejected(outcome: DbOutcome): boolean {
  if (outcome === "threw" || !outcome.error) return false;
  const code = (outcome.error as { code?: unknown }).code;
  return typeof code === "string" && /^(22|23|42)[0-9A-Z]{3}$/.test(code);
}
/** insert 응답이 불명확할 때 같은 회원·같은 사본으로 다시 읽은 결과로 판정. 다시 읽기 0건만으로는 늦은 반영 가능성이 있어 미저장을 확정하지 않는다 */
export function judgeSave(copies: readonly string[], insert: DbOutcome, recheck: DbOutcome): { state: "saved"; rows: SavedReelRow[] } | { state: "not_saved" } | { state: "unknown" } {
  const rows = matchSavedRows(copies, recheck);
  if (rows) return { state: "saved", rows };
  const empty = recheck !== "threw" && !recheck.error && Array.isArray(recheck.data) && recheck.data.length === 0;
  return empty && insertDefinitelyRejected(insert) ? { state: "not_saved" } : { state: "unknown" };
}
/** 저장 결과를 모를 때: 사본은 지우지 않고, 확인 전 재예약을 막는 안내 */
export function saveUnknownNotice(kept: number): string {
  return `예약 저장 결과를 확인하지 못했습니다. 게시용 영상 사본 ${kept}개는 지우지 않고 남겨 두었습니다. 활동 기록에서 예약이 저장됐는지 먼저 확인하고, 확인 전에는 다시 예약하지 마세요.`;
}

// ── v3: cron 켜기 실패 — 취소가 확인된 줄의 사본만 지운다 ──
type CronRow = { id: string; media_paths?: unknown };
const rowPaths = (r: CronRow): string[] => (Array.isArray(r.media_paths) ? r.media_paths.filter((p): p is string => typeof p === "string") : []);
/** 취소 update 결과로 줄을 나눈다. 결과가 오류·예외·응답 없음이면 어떤 줄도 취소된 것으로 보지 않는다(사본 보존) */
export function splitCronFailRows(rows: readonly CronRow[], outcome: "threw" | { error?: unknown; data?: unknown }) {
  const ok = outcome !== "threw" && !outcome.error && Array.isArray(outcome.data);
  const done = new Set(ok ? (outcome.data as unknown[]).map((d) => (d && typeof (d as { id?: unknown }).id === "string" ? (d as { id: string }).id : "")) : []);
  const canceled = rows.filter((r) => done.has(r.id));
  const uncertain = rows.filter((r) => !done.has(r.id));
  return { canceledIds: canceled.map((r) => r.id), uncertainIds: uncertain.map((r) => r.id), removePaths: canceled.flatMap(rowPaths), keptPaths: uncertain.flatMap(rowPaths) };
}
/** media_paths를 비워도 되는 줄: 취소가 확인됐고 그 줄의 사본이 모두 지워진 줄만 */
export function clearableRows(rows: readonly CronRow[], canceledIds: readonly string[], left: readonly string[]): string[] {
  const ids = new Set(canceledIds);
  return rows.filter((r) => ids.has(r.id) && rowPaths(r).every((p) => !left.includes(p))).map((r) => r.id);
}
/** cron 실패 안내: 모두 취소가 확인될 때만 다시 예약을 권한다 */
export function cronFailMessage(total: number, uncertain: number): string {
  if (uncertain <= 0) return "내 cron-job.org 예약 작업을 켜지 못해 예약을 모두 취소했습니다. 키를 확인한 뒤 다시 예약해 주세요.";
  return `내 cron-job.org 예약 작업을 켜지 못했습니다. 예약 ${total}건 중 ${uncertain}건은 취소됐는지 확인하지 못해 그 예약의 게시용 사본을 남겨 두었습니다. 다시 예약하지 말고 활동 기록에서 예약 상태를 먼저 확인해 주세요.`;
}

/** 묶음 예약 한 줄이 서버로 보낼 만한가(사진 하나·글 1자~플랫폼 상한) */
export function dailyItemOk(item: { path?: unknown; text?: unknown }, platform: DailyPlatform = "threads"): boolean {
  if (typeof item.path !== "string" || !item.path) return false;
  const text = typeof item.text === "string" ? item.text.trim() : "";
  return !!text && dailyTextLength(platform, text) <= dailyTextMax(platform);
}
