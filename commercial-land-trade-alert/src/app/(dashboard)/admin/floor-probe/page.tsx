import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireProgramAccess } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { FloorProbeCard } from "@/components/admin/FloorProbeCard";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "층 진단 (관리자)", robots: { index: false, follow: false } };

// 관리자 전용 층 진단 요약 카드(2026-11-24, docs/PLAN_20261124_FLOOR_PROBE_CARD.md).
// 메뉴에 넣지 않고, 관리자가 아니면 주소를 직접 열어도 404. API(/api/admin/floor-probe)도 따로 관리자를 확인한다.
export default async function FloorProbePage() {
  const user = await requireProgramAccess();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any;
  const { data: profile } = await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
  if (!profile?.is_admin) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-4 text-white">
      <header>
        <h1 className="text-xl font-bold">🧱 층 진단 (관리자)</h1>
        <p className="mt-1 text-sm text-mx-muted">
          층이 빈 집합 상가 최근 거래를 건축물대장 전유부와 맞춰 「층을 채울 수 있는 비율」을 잽니다. 공공데이터를 많이 부르므로 하루 1번만 돌려 주세요. DB는 읽기만 하고 결과는 저장하지 않습니다.
        </p>
      </header>
      <FloorProbeCard />
    </div>
  );
}
