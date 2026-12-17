"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/devDocs/admin";
import { readClassSettings, writeClassSettings } from "@/lib/class/settings";
import { readReferenceSettings, writeReferenceSettings } from "@/lib/references/settings";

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

  const { layout, revision } = await readReferenceSettings();
  const validCat =
    categoryId && layout.categories.some((c) => c.id === categoryId) ? categoryId : null;
  const exists = layout.cards.some((c) => c.slug === slug);
  const nextCards = exists
    ? layout.cards.map((c) => (c.slug === slug ? { ...c, categoryId: validCat } : c))
    : [...layout.cards, { slug, categoryId: validCat }];
  const nextRev = await writeReferenceSettings({ ...layout, cards: nextCards }, revision);
  if (!nextRev) {
    return { ok: false, message: "다른 관리자가 먼저 수정했습니다. 새로고침 후 다시 시도해 주세요." };
  }
  revalidatePath("/admin/references");
  revalidatePath("/references");
  return { ok: true };
}
