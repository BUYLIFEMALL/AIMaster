import type { ReferenceLayout } from "./catalog";

export async function validateReferenceLayoutGrades(
  layout: ReferenceLayout,
  findExistingGradeIds: (gradeIds: string[]) => Promise<string[]>
): Promise<{ ok: true } | { ok: false; message: string }> {
  const uniqueGradeIds = Array.from(
    new Set(
      layout.cards
        .map((card) => card.requiredGradeId)
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    )
  );

  if (uniqueGradeIds.length === 0) {
    return { ok: true };
  }

  const existing = new Set(await findExistingGradeIds(uniqueGradeIds));
  const missing = uniqueGradeIds.filter((id) => !existing.has(id));
  if (missing.length > 0) {
    return {
      ok: false,
      message: "존재하지 않는 접근등급이 포함되어 저장할 수 없습니다. 새로고침 후 다시 확인해 주세요.",
    };
  }

  return { ok: true };
}
