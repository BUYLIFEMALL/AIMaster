"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/devDocs/admin";
import { hasEveryReferenceCard, parseReferenceLayout } from "@/lib/references/catalog";
import { writeReferenceSettings } from "@/lib/references/settings";

export async function saveReferenceLayout(input: unknown, revision: string | null) {
  const admin = await requireAdmin();
  if ("error" in admin) return { ok: false as const, message: "관리자 권한이 필요합니다." };

  const layout = parseReferenceLayout(input);
  if (!layout || !hasEveryReferenceCard(layout) || (revision !== null &&
      (typeof revision !== "string" || !Number.isFinite(Date.parse(revision))))) {
    return { ok: false as const, message: "카테고리 이름, 카드 분류와 운영 사이트 주소를 확인해 주세요." };
  }
  try {
    const updated = await writeReferenceSettings(layout, revision);
    if (!updated) return { ok: false as const, message: "다른 관리자가 먼저 저장했습니다. 새로고침 후 다시 시도해 주세요." };
    revalidatePath("/references");
    revalidatePath("/admin/references");
    return { ok: true as const, revision: updated };
  } catch {
    return { ok: false as const, message: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}
