import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/devDocs/admin";
import { createServiceClient } from "@/lib/supabase/service";
import { readClassSettings } from "@/lib/class/settings";
import type { MemberGrade } from "@/types/database.types";
import ClassManager, { type ClassAdminProgram } from "./class-manager";

export const metadata = { title: "AI Class 관리" };
export const dynamic = "force-dynamic";

export default async function AdminClassPage() {
  const admin = await requireAdmin();
  if ("error" in admin) redirect(admin.status === 401 ? "/login" : "/dashboard");

  const supabase = createServiceClient();

  const [settings, { data: classCategory }, { data: grades }] = await Promise.all([
    readClassSettings().catch(() => null),
    supabase.from("categories").select("id").eq("slug", "class").maybeSingle(),
    supabase.from("member_grades").select("*").order("sort_order"),
  ]);

  let programs: ClassAdminProgram[] = [];
  if (classCategory?.id) {
    const { data } = await supabase
      .from("programs")
      .select(
        "id, slug, name, short_desc, version, app_url, is_active, required_grade_id, badges, like_count"
      )
      .eq("category_id", classCategory.id)
      .eq("is_active", true)
      .order("sort_order");
    programs = ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      short_desc: typeof row.short_desc === "string" ? row.short_desc : null,
      version: typeof row.version === "string" ? row.version : null,
      app_url: typeof row.app_url === "string" ? row.app_url : null,
      is_active: Boolean(row.is_active),
      required_grade_id: typeof row.required_grade_id === "string" ? row.required_grade_id : null,
      badges: Array.isArray(row.badges) ? (row.badges as ClassAdminProgram["badges"]) : [],
      like_count: typeof row.like_count === "number" ? row.like_count : 0,
    }));
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">AI Class 관리</h1>
          <p className="text-sm text-gray-400 mt-1">
            바이브코딩 교육용 자동화 프로그램(/class) 상단 소개, 소분류, 배지, 접근등급, 노출 순서를 관리합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/programs"
            className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-gray-200 hover:border-white/30"
          >
            프로그램 관리
          </Link>
          <Link
            href="/class"
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm font-semibold text-gold-light hover:bg-gold/10"
          >
            공개 페이지 보기
          </Link>
        </div>
      </header>

      {settings ? (
        <ClassManager
          initialLayout={settings.layout}
          initialRevision={settings.revision}
          programs={programs}
          grades={(grades ?? []) as MemberGrade[]}
        />
      ) : (
        <p role="alert" className="text-red-300">
          현재 AI Class 설정을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.
        </p>
      )}
    </div>
  );
}
