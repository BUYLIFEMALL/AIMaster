import "server-only";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { DEMO_BUTTON_TIMEOUT_MS, canShowDemoButtons, type DemoButtons } from "./demoButton";
import type { ReferenceGradeRecord, ReferenceViewerContext } from "./gradePolicy";

const DEFAULT_VIEWER: ReferenceViewerContext = {
  loggedIn: false,
  isAdmin: false,
  isSuspended: false,
  userGradeSortOrder: null,
};

const DEFAULT_DEMO: DemoButtons = {
  shinhwa: false,
  dream: false,
  edward: false,
  edwardAdmin: false,
};

export async function readReferenceGrades(): Promise<ReferenceGradeRecord[]> {
  try {
    const { data } = await createServiceClient()
      .from("member_grades")
      .select("id, name, color, sort_order")
      .order("sort_order", { ascending: true });
    return ((data ?? []) as Array<{ id: string; name: string; color: string | null; sort_order: number }>).map(
      (g) => ({
        id: g.id,
        name: g.name,
        color: g.color,
        sort_order: g.sort_order,
      })
    );
  } catch {
    return [];
  }
}

export async function readReferenceViewerAndDemo(): Promise<{
  viewer: ReferenceViewerContext;
  demo: DemoButtons;
}> {
  try {
    const supabase = await createClient({ requestTimeoutMs: DEMO_BUTTON_TIMEOUT_MS });
    const [demo, userRes] = await Promise.all([
      canShowDemoButtons(supabase).catch(() => DEFAULT_DEMO),
      supabase.auth.getUser().catch(() => ({ data: { user: null } })),
    ]);

    const user = userRes?.data?.user;
    if (!user?.id) {
      return { viewer: DEFAULT_VIEWER, demo };
    }

    const { data: profile } = await createServiceClient()
      .from("profiles")
      .select("is_admin, is_suspended, grade:member_grades(sort_order)")
      .eq("id", user.id)
      .maybeSingle();

    const rawGrade = (profile as { grade?: { sort_order?: number } | Array<{ sort_order?: number }> | null } | null)?.grade;
    const gradeObj = Array.isArray(rawGrade) ? rawGrade[0] : rawGrade;
    const userGradeSortOrder = typeof gradeObj?.sort_order === "number" ? gradeObj.sort_order : null;

    return {
      viewer: {
        loggedIn: true,
        isAdmin: (profile as { is_admin?: boolean } | null)?.is_admin === true,
        isSuspended: (profile as { is_suspended?: boolean } | null)?.is_suspended === true,
        userGradeSortOrder,
      },
      demo,
    };
  } catch {
    return { viewer: DEFAULT_VIEWER, demo: DEFAULT_DEMO };
  }
}
