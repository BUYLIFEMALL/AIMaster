import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decideAccess, type AccessDecision } from "@/lib/accessRule";
import { APP_URL, MAIN_SITE_URL, PROGRAM_SLUG, loginUrl } from "@/lib/site";

type Row = Record<string, unknown> | null;
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/** 권한 판정에 필요한 사실을 서버 키로 읽는다(세션 쿠키 RLS 로 빈 값이 되는 사고 방지, 2026-10-06 규칙). */
async function loadDecision(userId: string): Promise<AccessDecision> {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("is_suspended, is_admin, phone, grade:member_grades(sort_order)")
    .eq("id", userId)
    .maybeSingle();
  const { data: program } = await admin
    .from("programs")
    .select("id, badges, required_grade_id, required_grade:member_grades!required_grade_id(sort_order)")
    .eq("slug", PROGRAM_SLUG)
    .eq("is_active", true)
    .maybeSingle();
  const p = profile as Row;
  const g = program as Row;
  let subscriptions: { status: string; expires_at: string | null }[] = [];
  let grant: { expires_at: string | null } | null = null;
  if (g?.id) {
    const [{ data: subs }, { data: gr }] = await Promise.all([
      admin.from("subscriptions").select("status, expires_at").eq("user_id", userId).eq("program_id", g.id),
      admin.from("user_program_access").select("expires_at").eq("user_id", userId).eq("program_id", g.id).maybeSingle(),
    ]);
    subscriptions = (subs ?? []) as typeof subscriptions;
    grant = (gr ?? null) as typeof grant;
  }
  return decideAccess({
    profile: p && {
      is_suspended: p.is_suspended as boolean | null,
      is_admin: p.is_admin as boolean | null,
      phone: p.phone as string | null,
      gradeOrder: (one(p.grade as { sort_order: number } | null) ?? null)?.sort_order ?? null,
    },
    program: g && {
      badges: g.badges as string[] | null,
      required_grade_id: g.required_grade_id as string | null,
      requiredGradeOrder: (one(g.required_grade as { sort_order: number } | null) ?? null)?.sort_order ?? null,
    },
    subscriptions,
    grant,
  });
}

const productPage = (reason?: string) => `${MAIN_SITE_URL}/programs/${PROGRAM_SLUG}${reason ? `?error=${reason}` : ""}`;

/** 페이지용: 로그인 + 이용 권한. 없으면 메인 사이트 로그인·핸드폰 등록·프로그램 소개로 보낸다. */
export async function requireProgramAccess(): Promise<User> {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) redirect(loginUrl(APP_URL));
  const decision = await loadDecision(user.id);
  if (decision === "ok") return user;
  if (decision === "need_phone") redirect(`${MAIN_SITE_URL}/settings?need_phone=1`);
  redirect(productPage(decision === "suspended" ? "suspended" : undefined));
}

/** API용: redirect 하지 않고 결과만 돌려준다(fetch 가 JSON 을 받아야 하므로). */
export async function checkProgramAccessApi(): Promise<
  { allowed: true; user: User } | { allowed: false; status: number; error: string }
> {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) return { allowed: false, status: 401, error: "로그인한 회원만 AI에게 물어볼 수 있어요." };
  const decision = await loadDecision(user.id);
  if (decision === "ok") return { allowed: true, user };
  if (decision === "need_phone") return { allowed: false, status: 403, error: "핸드폰 번호를 입력 후 사용해주세요!" };
  if (decision === "suspended") return { allowed: false, status: 403, error: "이용이 정지된 계정입니다." };
  return { allowed: false, status: 403, error: "이 프로그램 이용 권한이 없어요." };
}
