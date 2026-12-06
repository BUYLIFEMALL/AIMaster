import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/devDocs/admin";
import { readReferenceSettings } from "@/lib/references/settings";
import ReferenceManager from "./reference-manager";

export const metadata = { title: "레퍼런스 관리" };
export const dynamic = "force-dynamic";

export default async function AdminReferencesPage() {
  const admin = await requireAdmin();
  if ("error" in admin) redirect(admin.status === 401 ? "/login" : "/dashboard");

  const settings = await readReferenceSettings().catch(() => null);
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">레퍼런스 관리</h1>
        <Link href="/references" className="rounded-lg border border-gold/40 px-3 py-2 text-sm font-semibold text-gold-light">
          공개 페이지 보기
        </Link>
      </header>
      {settings
        ? <ReferenceManager initialLayout={settings.layout} initialRevision={settings.revision} />
        : <p role="alert" className="text-red-300">현재 설정을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</p>}
    </div>
  );
}
