// 「작업 대기열」 화면 계산(무료음악 /queue 와 같은 구성 — 주인님 2026-11-25 「무료 이미지에도 작업 대기열 메뉴」).
// 갤러리와 같은 줄(Row)을 그대로 쓰고, 대기·진행 / 끝난 작업으로 나누기만 한다(엔진 호출·저장 없음).
import type { Phase, Row } from "./jobsView.ts";

/** 아직 끝나지 않은 작업 — 위 「대기·진행」 칸 */
export const ACTIVE_PHASES: readonly Phase[] = ["sending", "unknown", "waiting", "queued", "running"];
/** 끝난 작업은 최근 이만큼만 보여 준다(무료음악과 같음) */
export const DONE_LIMIT = 100;

export function splitQueue(rows: Row[]): { active: Row[]; done: Row[]; doneTotal: number } {
  const active = rows.filter((r) => ACTIVE_PHASES.includes(r.phase)).sort((a, b) => a.at - b.at); // 먼저 넣은 것부터(차례)
  const finished = rows.filter((r) => !ACTIVE_PHASES.includes(r.phase)).sort((a, b) => b.at - a.at); // 최근 것부터
  return { active, done: finished.slice(0, DONE_LIMIT), doneTotal: finished.length };
}

/** 「걸린 시간 1분 30초」 — 엔진이 알려 준 초가 없으면 빈 글자 */
export function elapsedLabel(seconds: unknown): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  return m > 0 ? `걸린 시간 ${m}분 ${s % 60}초` : `걸린 시간 ${s}초`;
}

/** 「11. 25. 오후 3:07」 */
export const timeLabel = (at: number) => new Date(at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" });
