"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/devDocs/admin";
import { createServiceClient } from "@/lib/supabase/server";
import { hasEveryReferenceCard, parseReferenceLayout } from "@/lib/references/catalog";
import { validateReferenceLayoutGrades } from "@/lib/references/adminValidation";
import { writeReferenceSettings } from "@/lib/references/settings";
import { writePublicSwitch } from "@/lib/references/publicSwitch";
import { isPublicSwitchSlug, parsePublicSwitchHours } from "@/lib/references/publicSwitchRules";

export async function saveReferenceLayout(input: unknown, revision: string | null) {
  const admin = await requireAdmin();
  if ("error" in admin) return { ok: false as const, message: "관리자 권한이 필요합니다." };

  const layout = parseReferenceLayout(input);
  if (!layout || !hasEveryReferenceCard(layout) || (revision !== null &&
      (typeof revision !== "string" || !Number.isFinite(Date.parse(revision))))) {
    return { ok: false as const, message: "카테고리 이름, 카드 분류와 운영 사이트 주소를 확인해 주세요." };
  }

  try {
    const gradeCheck = await validateReferenceLayoutGrades(layout, async (gradeIds) => {
      const { data, error } = await createServiceClient()
        .from("member_grades")
        .select("id")
        .in("id", gradeIds);
      if (error) throw new Error("접근등급을 확인하지 못했습니다.");
      return ((data ?? []) as Array<{ id: string }>).map((row) => String(row.id));
    });
    if (!gradeCheck.ok) {
      return { ok: false as const, message: gradeCheck.message };
    }

    const updated = await writeReferenceSettings(layout, revision);
    if (!updated) return { ok: false as const, message: "다른 관리자가 먼저 저장했습니다. 새로고침 후 다시 시도해 주세요." };
    revalidatePath("/references");
    revalidatePath("/admin/references");
    return { ok: true as const, revision: updated };
  } catch {
    return { ok: false as const, message: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}

// 체험 사이트 「외부 접속 허용」 켜기·끄기(Claude-dev CC-REF-01, 2026-12-13, 플랜 3-5절·결정 6 가-1). hours = null이면 끄기.
export async function savePublicSwitch(slug: unknown, hours: unknown) {
  const admin = await requireAdmin();
  if ("error" in admin) return { ok: false as const, message: "관리자 권한이 필요합니다." };
  const parsed = parsePublicSwitchHours(hours);
  if (!isPublicSwitchSlug(slug) || parsed === undefined) return { ok: false as const, message: "체험 사이트와 자동 꺼짐 시간을 확인해 주세요." };
  try {
    const expiresAt = await writePublicSwitch(slug, parsed, admin.userId);
    revalidatePath("/references");
    revalidatePath("/admin/references");
    return { ok: true as const, expiresAt };
  } catch {
    return { ok: false as const, message: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}
