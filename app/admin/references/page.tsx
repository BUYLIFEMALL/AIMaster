import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/devDocs/admin";
import { createServiceClient } from "@/lib/supabase/server";
import { readReferenceSettings } from "@/lib/references/settings";
import { readPublicSwitches } from "@/lib/references/publicSwitch";
import PublicSwitchPanel from "./public-switch-panel";
import ReferenceManager, { type ReferenceGradeOption } from "./reference-manager";

export const metadata = { title: "레퍼런스 관리" };
export const dynamic = "force-dynamic";

async function readMemberGrades(): Promise<ReferenceGradeOption[]> {
  try {
    const supabase = createServiceClient();
    const { data } = await supabase
      .from("member_grades")
      .select("id, name, sort_order, color")
      .order("sort_order", { ascending: true });
    return ((data ?? []) as Array<{ id: string; name: string; sort_order: number; color: string | null }>).map((g) => ({
      id: g.id,
      name: g.name,
      sort_order: g.sort_order,
      color: g.color ?? "#6366f1",
    }));
  } catch {
    return [];
  }
}

export default async function AdminReferencesPage() {
  const admin = await requireAdmin();
  if ("error" in admin) redirect(admin.status === 401 ? "/login" : "/dashboard");

  const [settings, switches, grades] = await Promise.all([
    readReferenceSettings().catch(() => null),
    readPublicSwitches().catch(() => null),
    readMemberGrades(),
  ]);
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">레퍼런스 관리</h1>
          <p className="mt-1 text-sm text-gray-400">
            체험 사이트 외부 접속, 상단 소개 문구, 카테고리, 목록 숨김, 접근등급 제한 및 추천 뱃지를 관리합니다.
          </p>
        </div>
        <Link href="/references" className="rounded-lg border border-gold/40 px-3 py-2 text-sm font-semibold text-gold-light hover:bg-gold/10">
          공개 페이지 보기
        </Link>
      </header>
      {switches
        ? <PublicSwitchPanel sites={switches.sites} logs={switches.logs} />
        : <p role="alert" className="text-red-300">외부 접속 허용 상태를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</p>}
      {settings
        ? <ReferenceManager initialLayout={settings.layout} initialRevision={settings.revision} grades={grades} initialPublicSwitches={switches?.sites ?? []} />
        : <p role="alert" className="text-red-300">현재 설정을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</p>}
    </div>
  );
}
