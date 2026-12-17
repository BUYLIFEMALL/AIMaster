"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/devDocs/admin";
import { createServiceClient } from "@/lib/supabase/server";
import { hasEveryReferenceCard, parseReferenceLayoutForSave } from "@/lib/references/catalog";
import { validateReferenceLayoutGrades } from "@/lib/references/adminValidation";
import { readReferenceSnapshotForSave, writeReferenceSettings } from "@/lib/references/settings";
import { writePublicSwitch } from "@/lib/references/publicSwitch";
import { isPublicSwitchSlug, parsePublicSwitchHours } from "@/lib/references/publicSwitchRules";

export async function saveReferenceLayout(input: unknown, revision: string | null) {
  const admin = await requireAdmin();
  if ("error" in admin) return { ok: false as const, message: "관리자 권한이 필요합니다." };
  if (revision !== null && (typeof revision !== "string" || !Number.isFinite(Date.parse(revision)))) {
    return { ok: false as const, message: "카테고리 이름, 카드 분류와 운영 사이트 주소를 확인해 주세요." };
  }

  try {
    // 직전 저장본(같은 스냅샷의 원본·revision)을 기준으로 기존 이름 충돌·주소를 보존한다.
    const snap = await readReferenceSnapshotForSave();
    // revision 은 불투명 토큰: 받은 글자 그대로 비교하고(밀리초로 합치지 않음), DB 조건 저장에도 그대로 넘긴다.
    if (snap.revision !== revision) return { ok: false as const, message: "다른 관리자가 먼저 저장했습니다. 새로고침 후 다시 시도해 주세요." };

    const parsed = parseReferenceLayoutForSave(input, snap.previous);
    if (!parsed.ok) {
      if (parsed.newConflict) {
        return { ok: false as const, message: "같은 이름으로 보이는 카테고리가 있습니다. 한쪽 이름을 바꿔 주세요." };
      }
      return { ok: false as const, message: "카테고리 이름, 카드 분류와 운영 사이트 주소를 확인해 주세요." };
    }
    const layout = parsed.layout;
    if (!hasEveryReferenceCard(layout)) {
      return { ok: false as const, message: "카테고리 이름, 카드 분류와 운영 사이트 주소를 확인해 주세요." };
    }
    // 숨김·접근등급은 체험 앱 세 곳 검증 뒤(서버 잠금 해제)에만 저장할 수 있다. DB 저장 함수도 같은 조건으로 거부한다.
    if (!snap.accessControlsEnabled && layout.cards.some((c) => c.hidden || c.requiredGradeId)) {
      return { ok: false as const, message: "목록 숨김·접근등급은 아직 사용할 수 없습니다. 체험 사이트 검증이 끝나면 열립니다." };
    }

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

    const written = await writeReferenceSettings(layout, revision, parsed.nameStatus);
    if (!written.ok) {
      return {
        ok: false as const,
        message: written.reason === "locked"
          ? "목록 숨김·접근등급은 아직 사용할 수 없습니다. 체험 사이트 검증이 끝나면 열립니다."
          : "다른 관리자가 먼저 저장했습니다. 새로고침 후 다시 시도해 주세요.",
      };
    }
    revalidatePath("/references");
    revalidatePath("/admin/references");
    return { ok: true as const, revision: written.revision };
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
