// 쓰레드·릴스 예약 게시 실행 규칙(순수 — 의존성은 호출부가 넘김) — 2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_THREADS_REELS_SCHEDULE.md.
// 인스타 예약과 같은 원칙: 한 번만 가져가기(claim) · 24시간 넘게 밀리면 안 올림 · 실행 시각에 권한 재확인 · 결과가 불확실하면 다시 올리지 않음(재시도 0).
import { isTooLate, TOO_LATE_MESSAGE } from "./instagram/schedule";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** 예약 글 길이 상한(예약 줄은 text_excerpt에 글 전체를 둔다 — 실행 때 그대로 올림) */
const MAX_TEXT = { threads: 500, reels: 2200 } as const;
export type SchedulablePlatform = keyof typeof MAX_TEXT;
export const SCHEDULABLE: readonly SchedulablePlatform[] = ["threads", "reels"];

export type DueRow = { id: string; user_id: string; platform: string; media_paths: string[] | null; text_excerpt: string | null; scheduled_at: string | null };
export type PublishOut = { ok: true; postUrl: string | null; account: string | null } | { ok: false; error: string };
export type RunDeps = {
  now: () => number;
  due: () => Promise<DueRow[]>;
  claim: (id: string) => Promise<boolean>;
  finish: (id: string, fields: Record<string, unknown>) => Promise<void>;
  removeMedia: (paths: string[]) => Promise<void>;
  hasAccess: (userId: string) => Promise<boolean>;
  publish: (row: DueRow) => Promise<PublishOut>;
};

const UNSURE = "게시 중 응답을 받지 못했습니다. 올라갔을 수 있으니 플랫폼에서 확인한 뒤 필요하면 다시 올려 주세요.";
const NO_ACCESS = "예약 시각에 프로그램 이용 권한(또는 핸드폰 등록)이 확인되지 않아 게시하지 않았습니다.";

/** 시각이 된 예약을 처리한다. failWithMessage가 있으면(실행 방식 꺼짐 등) 올리지 않고 그 사유로 실패 처리 */
export async function runDuePlatformPosts(d: RunDeps, failWithMessage?: string): Promise<{ id: string; status: string }[]> {
  const results: { id: string; status: string }[] = [];
  for (const row of await d.due()) {
    if (!(await d.claim(row.id))) continue;
    const media = row.media_paths ?? [];
    const fail = async (error: string) => {
      await d.finish(row.id, { status: "failed", error_message: error.slice(0, 300) });
      await d.removeMedia(media);
      results.push({ id: row.id, status: "failed" });
    };
    const skip = failWithMessage ?? (isTooLate(row.scheduled_at, d.now()) ? TOO_LATE_MESSAGE : null);
    if (skip) { await fail(skip); continue; }
    if (!(await d.hasAccess(row.user_id))) { await fail(NO_ACCESS); continue; }
    let out: PublishOut;
    try {
      out = await d.publish(row);
    } catch {
      out = { ok: false, error: UNSURE };
    }
    if (!out.ok) { await fail(out.error); continue; }
    await d.finish(row.id, { status: "published", published_at: new Date(d.now()).toISOString(), post_url: out.postUrl, account_name: out.account, error_message: null });
    await d.removeMedia(media);
    results.push({ id: row.id, status: "published" });
  }
  return results;
}

/** 예약 한 줄(표 aif_platform_posts). 플랫폼이 예약 대상이 아니면 null */
export function buildScheduledRow(userId: string, o: { platform: unknown; text: string; mediaPaths: string[]; personaId?: unknown; at: Date }) {
  const platform = SCHEDULABLE.find((p) => p === o.platform);
  if (!platform) return null;
  return {
    user_id: userId,
    platform,
    persona_id: typeof o.personaId === "string" && UUID.test(o.personaId) ? o.personaId : null,
    status: "scheduled",
    text_excerpt: o.text.trim().slice(0, MAX_TEXT[platform]),
    media_paths: o.mediaPaths,
    scheduled_at: o.at.toISOString(),
  };
}
