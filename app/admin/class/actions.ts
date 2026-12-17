"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/devDocs/admin";
import { createServiceClient } from "@/lib/supabase/service";
import { parseClassLayout, type ClassLayout } from "@/lib/class/catalog";
import { writeClassSettings } from "@/lib/class/settings";
import {
  executeClassProgramBadgesUpdate,
  executeClassProgramGradeUpdate,
  type ClassBadgeValue,
  type ClassProgramAtomicStore,
  type ClassProgramMutationResult,
} from "@/lib/class/adminMutations";
import type { Program } from "@/types/database.types";

type BadgeValue = Program["badges"][number];

export interface SaveClassLayoutResult {
  ok: boolean;
  error?: string;
  revision?: string;
  layout?: ClassLayout;
}

export type { ClassProgramMutationResult };

function createClassAtomicStore(): ClassProgramAtomicStore {
  const supabase = createServiceClient();

  return {
    async atomicUpdateBadges(programIds: string[], badges: ClassBadgeValue[]) {
      const { data, error } = await supabase.rpc("admin_update_class_program_badges", {
        p_program_ids: programIds,
        p_badges: badges,
      });
      if (error) {
        return { ok: false as const, code: error.message, message: error.message };
      }
      const updatedIds = Array.isArray(data) ? data.map((id) => String(id)) : [];
      return { ok: true as const, updatedIds };
    },

    async atomicUpdateGrade(programIds: string[], requiredGradeId: string | null) {
      const { data, error } = await supabase.rpc("admin_update_class_program_grade", {
        p_program_ids: programIds,
        p_required_grade_id: requiredGradeId,
      });
      if (error) {
        return { ok: false as const, code: error.message, message: error.message };
      }
      const updatedIds = Array.isArray(data) ? data.map((id) => String(id)) : [];
      return { ok: true as const, updatedIds };
    },
  };
}

export async function saveClassLayout(
  input: ClassLayout,
  expectedRevision: string | null
): Promise<SaveClassLayoutResult> {
  const admin = await requireAdmin();
  if ("error" in admin) {
    return { ok: false, error: admin.error };
  }

  const normalized = parseClassLayout(input);

  try {
    const { revision } = await writeClassSettings(normalized, expectedRevision);
    revalidatePath("/class");
    revalidatePath("/admin/class");
    return { ok: true, revision, layout: normalized };
  } catch (err) {
    const message = err instanceof Error ? err.message : "저장에 실패했습니다.";
    return { ok: false, error: message };
  }
}

export async function updateClassProgramBadges(
  programIds: string[],
  badges: BadgeValue[]
): Promise<ClassProgramMutationResult> {
  const admin = await requireAdmin();
  if ("error" in admin) {
    return { ok: false, error: admin.error };
  }

  try {
    const result = await executeClassProgramBadgesUpdate(
      createClassAtomicStore(),
      programIds,
      badges
    );
    if (!result.ok) return result;

    revalidatePath("/class");
    revalidatePath("/admin/class");
    revalidatePath("/admin/programs");
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "배지 변경 중 오류가 발생했습니다.";
    return { ok: false, error: message };
  }
}

export async function updateClassProgramGrade(
  programIds: string[],
  requiredGradeId: string | null
): Promise<ClassProgramMutationResult> {
  const admin = await requireAdmin();
  if ("error" in admin) {
    return { ok: false, error: admin.error };
  }

  try {
    const result = await executeClassProgramGradeUpdate(
      createClassAtomicStore(),
      programIds,
      requiredGradeId
    );
    if (!result.ok) return result;

    revalidatePath("/class");
    revalidatePath("/admin/class");
    revalidatePath("/admin/programs");
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "접근등급 변경 중 오류가 발생했습니다.";
    return { ok: false, error: message };
  }
}
