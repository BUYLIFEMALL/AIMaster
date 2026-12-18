"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/devDocs/admin";
import { readClassSettings, writeClassSettings } from "@/lib/class/settings";
import {
  readReferenceSettings,
  readReferenceSnapshotForSave,
  writeReferenceSettings,
} from "@/lib/references/settings";
import { parseReferenceLayoutForSave } from "@/lib/references/catalog";

export async function updateDedicatedProgramCategory(
  scope: "class" | "reference",
  slug: string,
  categoryId: string | null,
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();

  if (scope === "class") {
    const { layout, revision } = await readClassSettings();
    const validCat =
      categoryId && layout.categories.some((c) => c.id === categoryId) ? categoryId : null;
    const exists = layout.cards.some((c) => c.slug === slug);
    const nextCards = exists
      ? layout.cards.map((c) => (c.slug === slug ? { ...c, categoryId: validCat } : c))
      : [...layout.cards, { slug, categoryId: validCat }];
    await writeClassSettings({ ...layout, cards: nextCards }, revision);
    revalidatePath("/admin/class");
    revalidatePath("/class");
    return { ok: true };
  }

  // 레퍼런스 관리 화면(app/admin/references/actions.ts)과 같은 저장 순서:
  // 직전 저장본 기준으로 이름 상태(nameStatus)를 계산하고, 저장 결과(충돌·잠김)를 확인한다.
  const snap = await readReferenceSnapshotForSave();
  const { layout, revision } = await readReferenceSettings();
  if (snap.revision !== revision) {
    return { ok: false, message: "다른 관리자가 먼저 수정했습니다. 새로고침 후 다시 시도해 주세요." };
  }
  const validCat =
    categoryId && layout.categories.some((c) => c.id === categoryId) ? categoryId : null;
  const exists = layout.cards.some((c) => c.slug === slug);
  const nextCards = exists
    ? layout.cards.map((c) => (c.slug === slug ? { ...c, categoryId: validCat } : c))
    : [...layout.cards, { slug, categoryId: validCat }];
  const parsed = parseReferenceLayoutForSave({ ...layout, cards: nextCards }, snap.previous);
  if (!parsed.ok) {
    return { ok: false, message: "카테고리 이름, 카드 분류와 운영 사이트 주소를 확인해 주세요." };
  }
  const written = await writeReferenceSettings(parsed.layout, revision, parsed.nameStatus);
  if (!written.ok) {
    return {
      ok: false,
      message:
        written.reason === "locked"
          ? "목록 숨김·접근등급은 아직 사용할 수 없습니다. 체험 사이트 검증이 끝나면 열립니다."
          : "다른 관리자가 먼저 수정했습니다. 새로고침 후 다시 시도해 주세요.",
    };
  }
  revalidatePath("/admin/references");
  revalidatePath("/references");
  return { ok: true };
}
