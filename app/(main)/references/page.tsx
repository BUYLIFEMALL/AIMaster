import type { Metadata } from "next";
import {
  evaluateReferenceGradeAccess,
  sanitizePublicReferenceLayout,
} from "@/lib/references/gradePolicy";
import { readReferenceGrades, readReferenceViewerAndDemo } from "@/lib/references/serverPolicy";
import { readReferenceSettings } from "@/lib/references/settings";
import ReferenceCatalog, { type ReferencePublicGrade } from "./reference-catalog";

export const metadata: Metadata = {
  title: "레퍼런스 사이트",
  description: "BUYLIFE가 제작한 공개 사이트의 기능과 실제 화면을 확인해 보세요.",
  openGraph: {
    title: "레퍼런스 사이트 | AI Master",
    description: "BUYLIFE가 제작한 공개 사이트의 기능과 실제 화면을 확인해 보세요.",
    type: "website",
  },
};

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function ReferencesPage() {
  const [settingsResult, { viewer, demo }, grades] = await Promise.all([
    readReferenceSettings()
      .then((settings) => ({ ok: true as const, settings }))
      .catch(() => ({ ok: false as const })),
    readReferenceViewerAndDemo(),
    readReferenceGrades(),
  ]);

  // 설정 조회 실패(DB 오류/손상)와 정상 미설정(defaultReferenceLayout)을 엄격히 구분 — Fail-Closed.
  if (!settingsResult.ok) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-dark px-4 py-20 text-center text-white sm:px-6">
        <div className="mx-auto max-w-lg rounded-2xl border border-white/15 bg-surface p-8">
          <h1 className="text-xl font-bold">레퍼런스 설정을 불러오지 못했습니다</h1>
          <p className="mt-2 text-sm text-gray-300">
            접근 권한을 확인하는 중 일시적인 오류가 발생했습니다. 잠시 후 새로고침해 주세요.
          </p>
        </div>
      </div>
    );
  }

  const layout = settingsResult.settings.layout;
  const gradeSortOrderById = new Map(grades.map((g) => [g.id, g.sort_order]));
  const gradeAllowedBySlug: Record<string, boolean> = {};
  for (const card of layout.cards) {
    const reqSortOrder = card.requiredGradeId ? (gradeSortOrderById.get(card.requiredGradeId) ?? null) : null;
    gradeAllowedBySlug[card.slug] = evaluateReferenceGradeAccess({
      requiredGradeId: card.requiredGradeId,
      requiredGradeSortOrder: reqSortOrder,
      viewer,
    }).allowed;
  }

  // 클라이언트(RSC) 직렬화 전 숨김 카드 제거 및 권한 없는 카드의 사용자 지정 URL 제거
  const safeLayout = sanitizePublicReferenceLayout(layout, gradeAllowedBySlug);

  const publicGrades: ReferencePublicGrade[] = grades.map((g) => ({
    id: g.id,
    name: g.name,
    color: g.color ?? "#6366f1",
  }));

  return (
    <ReferenceCatalog
      canOpenDemo={demo.shinhwa}
      canOpenDreamDemo={demo.dream}
      canOpenEdwardDemo={demo.edward}
      edwardAdmin={demo.edwardAdmin}
      layout={safeLayout}
      grades={publicGrades}
      gradeAllowedBySlug={gradeAllowedBySlug}
    />
  );
}
