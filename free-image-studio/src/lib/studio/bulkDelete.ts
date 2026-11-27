// 작업 결과 갤러리 일괄 삭제(2026-11-28 주인님 「전체선택/카테고리별/선택한 것만 삭제」, 플랜 docs/PLAN_20261128_JOBS_BULK_DELETE.md)
// 판정만 하는 순수 함수 — 실제 지우기는 화면이 줄마다 기존 「지우기」·「기록에서 지우기」와 같은 길로 한다.
import type { Phase, Row } from "./jobsView";

/** dismiss = 엔진 목록과 기록에서 지움(끝난 작업) · discard = 이 브라우저 기록에서만 지움(받았는지 모름·접수 안 됨·목록에 없음) */
export type DeleteKind = "dismiss" | "discard";

/** 이 줄을 지금 지울 수 있는가 — 카드에 보이는 버튼과 같은 기준(대기·그리는 중·보내는 중은 null) */
export function deleteKind(r: Pick<Row, "actions">): DeleteKind | null {
  if (r.actions.includes("dismiss")) return "dismiss";
  if (r.actions.includes("discard")) return "discard";
  return null;
}

/** 지울 수 있는 줄의 접수 번호(화면 순서 그대로) */
export function deletableIds(rows: readonly Pick<Row, "requestId" | "actions">[]): string[] {
  return rows.filter((r) => deleteKind(r) !== null).map((r) => r.requestId);
}

/** 상태별 빠른 선택 — 카드의 상태 표시와 같은 묶음 */
export const STATUS_PICKS: readonly { id: "done" | "failed" | "check"; label: string; phases: readonly Phase[] }[] = [
  { id: "done", label: "완료만", phases: ["done"] },
  { id: "failed", label: "실패·취소만", phases: ["failed", "cancelled", "interrupted"] },
  { id: "check", label: "확인 필요만", phases: ["unknown", "rejected", "gone"] },
];

/** 그 상태 묶음에서 지울 수 있는 줄의 접수 번호 */
export function idsByStatus(rows: readonly Pick<Row, "requestId" | "actions" | "phase">[], pick: (typeof STATUS_PICKS)[number]["id"]): string[] {
  const phases = STATUS_PICKS.find((p) => p.id === pick)?.phases ?? [];
  return deletableIds(rows.filter((r) => phases.includes(r.phase)));
}

/** 묶음·전체 「모두 선택」 단추: 대상이 모두 골라져 있으면 그 대상만 빼고, 아니면 대상을 모두 더한다 */
export function toggleMany(selected: ReadonlySet<string>, ids: readonly string[]): Set<string> {
  const next = new Set(selected);
  const all = ids.length > 0 && ids.every((id) => next.has(id));
  for (const id of ids) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** 골라 둔 것 가운데 지금도 화면에 있고 지울 수 있는 것만 남긴다(목록이 3초마다 바뀌므로) */
export function keepDeletable(selected: ReadonlySet<string>, rows: readonly Pick<Row, "requestId" | "actions">[]): Set<string> {
  const ok = new Set(deletableIds(rows));
  return new Set([...selected].filter((id) => ok.has(id)));
}

/** 끝난 뒤 알림 한 줄 */
export function bulkDeleteMessage(r: { deleted: number; skipped: number; failed: number }): string {
  const parts = [`${r.deleted}개를 지웠습니다`];
  if (r.skipped) parts.push(`그사이 진행 중이 되었거나 이미 없는 ${r.skipped}개는 건너뜀`);
  if (r.failed) parts.push(`${r.failed}개는 지우지 못했습니다(그 카드의 「지우기」를 다시 눌러 주세요)`);
  return `${parts.join(" · ")}. 저장해 둔 그림 파일은 PC 폴더에 그대로 있습니다.`;
}
