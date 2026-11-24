// 유튜브 예약 공개 시각 — 2026-11-24, CC-SNS-01. 공용 사본 client.ts는 이미 publishAt을 받는다(비공개로 올린 뒤 그 시각에 유튜브가 공개).
// 시각 규칙(5분 뒤~1년 안)은 블로그 예약과 같은 검사 함수를 그대로 쓴다(사본은 고치지 않고 불러다 쓰기만).
import { checkScheduledAt } from "../blog/publish/types";

/** 비었으면 바로 올리기(null). 값이 있으면 검사한 ISO 시각, 틀리면 회원에게 보일 문구 */
export function youtubePublishAt(v: unknown, now = Date.now()): { ok: true; value: string | null } | { ok: false; error: string } {
  if (v === undefined || v === null || v === "") return { ok: true, value: null };
  if (typeof v !== "string") return { ok: false, error: "예약 공개 시각 형식이 올바르지 않습니다." };
  try {
    return { ok: true, value: checkScheduledAt(v, now) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "예약 공개 시각을 확인해 주세요." };
  }
}
