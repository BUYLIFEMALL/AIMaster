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

/** 묶음 예약 플랫폼(2026-11-24: 쓰레드 → 인스타 피드 추가. 릴스는 하루 영상 하나가 필요해 다음 단계) */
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

/** 묶음 예약 한 줄이 서버로 보낼 만한가(사진 하나·글 1자~플랫폼 상한) */
export function dailyItemOk(item: { path?: unknown; text?: unknown }, platform: DailyPlatform = "threads"): boolean {
  if (typeof item.path !== "string" || !item.path) return false;
  const text = typeof item.text === "string" ? item.text.trim() : "";
  return !!text && dailyTextLength(platform, text) <= dailyTextMax(platform);
}
