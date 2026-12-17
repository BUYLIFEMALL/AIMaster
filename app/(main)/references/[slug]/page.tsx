import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import Badge, { sortBadges } from "@/components/ui/Badge";
import { defaultReferenceLayout, referenceSites, type ReferenceBadgeKey } from "@/lib/references/catalog";
import { evaluateReferenceDetailAccess } from "@/lib/references/gradePolicy";
import { readReferenceGrades, readReferenceViewerAndDemo } from "@/lib/references/serverPolicy";
import { readReferenceSettings } from "@/lib/references/settings";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const DEMO_CARD_SLUGS = new Set(["shinhwa-ai", "dream-ai-studio", "edward-parts-platform"]);

export default async function ReferenceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const site = referenceSites.find((item) => item.slug === slug);
  if (!site) notFound();

  const [settingsResult, { viewer, demo }, grades] = await Promise.all([
    readReferenceSettings()
      .then((settings) => ({ ok: true as const, settings }))
      .catch(() => ({ ok: false as const })),
    readReferenceViewerAndDemo(),
    readReferenceGrades(),
  ]);

  const layout = settingsResult.ok ? settingsResult.settings.layout : defaultReferenceLayout;
  const card = layout.cards.find((c) => c.slug === slug) ?? {
    slug: site.slug,
    categoryId: site.categoryId,
  };
  const gradeRecord = card.requiredGradeId
    ? grades.find((g) => g.id === card.requiredGradeId) ?? null
    : null;

  const decision = evaluateReferenceDetailAccess({
    card,
    requiredGradeSortOrder: gradeRecord?.sort_order ?? null,
    viewer,
    demo,
    settingsUnavailable: !settingsResult.ok,
  });

  if (decision.status === "not_found") notFound();

  if (decision.status === "unavailable") {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-dark px-4 py-16 text-white sm:px-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-white/15 bg-surface p-8 text-center">
          <h1 className="text-xl font-bold">접근 권한을 확인할 수 없습니다</h1>
          <p className="mt-3 text-sm text-gray-300">
            레퍼런스 설정 조회 중 일시적인 오류가 발생해 접근을 제한했습니다. 잠시 후 다시 시도해 주세요.
          </p>
          <div className="mt-6">
            <Link
              href="/references"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 px-5 text-sm font-semibold text-gray-200 hover:bg-white/10"
            >
              레퍼런스 목록으로
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const categoryName =
    (card.categoryId && layout.categories.find((c) => c.id === card.categoryId)?.name) || "미분류";
  const externalHref = card.href ?? site.href;
  const badges = card.badges ?? [];

  if (decision.status === "restricted") {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-dark px-4 py-16 text-white sm:px-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-white/15 bg-surface p-8 text-center">
          <div className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full bg-gold/15 text-gold-light">
            <Lock size={22} aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold text-gold-light">{categoryName}</p>
          <h1 className="mt-1 text-2xl font-bold">{site.name}</h1>
          <p className="mt-3 text-sm text-gray-300">
            {decision.requiresLogin
              ? "이 레퍼런스는 지정 등급 회원 전용입니다. 로그인 후 접근 권한을 확인해 주세요."
              : `이 레퍼런스는 ${gradeRecord?.name ?? "지정 등급"} 이상 회원에게 열람·체험이 허용됩니다.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {decision.requiresLogin ? (
              <Link
                href={`/login?redirect=${encodeURIComponent(`/references/${slug}`)}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-gold px-5 text-sm font-bold text-dark hover:bg-gold-light"
              >
                로그인하기
              </Link>
            ) : (
              <Link
                href="/custom"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-gold px-5 text-sm font-bold text-dark hover:bg-gold-light"
              >
                등급·체험 문의하기
              </Link>
            )}
            <Link
              href="/references"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 px-5 text-sm font-semibold text-gray-200 hover:bg-white/10"
            >
              레퍼런스 목록으로
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-dark px-4 py-12 text-white sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link href="/references" className="inline-flex text-sm text-gray-400 hover:text-gold-light">
          ← 레퍼런스 목록으로
        </Link>
        <article className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
          <div className="relative aspect-[16/9] w-full">
            <Image src={site.image} alt={site.imageAlt} fill className="object-cover" />
            {badges.length > 0 && (
              <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-1.5">
                {sortBadges(badges).map((b) => (
                  <Badge key={b} variant={b as ReferenceBadgeKey} />
                ))}
              </div>
            )}
          </div>
          <div className="space-y-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-gold-light">{categoryName}</span>
              {gradeRecord && (
                <span
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium"
                  style={{
                    borderColor: `${gradeRecord.color ?? "#6366f1"}66`,
                    backgroundColor: `${gradeRecord.color ?? "#6366f1"}22`,
                    color: "#ffffff",
                  }}
                >
                  <Lock size={11} aria-hidden="true" />
                  {gradeRecord.name}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">{site.name}</h1>
            <p className="text-base leading-7 text-gray-300">{site.description}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              {decision.showExternalUrl && (
                <a
                  href={externalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-gold/50 px-5 text-sm font-semibold text-gold-light hover:bg-gold/10"
                >
                  운영 사이트 ↗
                </a>
              )}
              {DEMO_CARD_SLUGS.has(site.slug) &&
                (decision.canEnterDemo ? (
                  <a
                    href={`/references/${site.slug}/demo`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-gold px-5 text-sm font-bold text-dark hover:bg-gold-light"
                  >
                    체험 사이트 ↗
                  </a>
                ) : (
                  <Link
                    href="/custom"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 px-5 text-sm font-semibold text-gray-200 hover:bg-white/10"
                  >
                    체험 문의
                  </Link>
                ))}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
