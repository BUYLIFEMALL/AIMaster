import { NextResponse } from "next/server";
import { defaultReferenceLayout, referenceSites } from "@/lib/references/catalog";
import { evaluateReferenceDemoEntry } from "@/lib/references/gradePolicy";
import { readReferenceGrades, readReferenceViewerAndDemo } from "@/lib/references/serverPolicy";
import { readReferenceSettings } from "@/lib/references/settings";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
} as const;

function noStoreRedirect(target: string | URL) {
  const res = NextResponse.redirect(target, { status: 302 });
  res.headers.set("Cache-Control", NO_STORE_HEADERS["Cache-Control"]);
  res.headers.set("Vary", NO_STORE_HEADERS.Vary);
  return res;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const site = referenceSites.find((item) => item.slug === slug);
  if (!site) {
    return new NextResponse("Not Found", { status: 404, headers: NO_STORE_HEADERS });
  }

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

  const decision = evaluateReferenceDemoEntry({
    card,
    requiredGradeSortOrder: gradeRecord?.sort_order ?? null,
    viewer,
    demo,
    settingsUnavailable: !settingsResult.ok,
  });

  if (decision.status === "not_found") {
    return new NextResponse("Not Found", { status: 404, headers: NO_STORE_HEADERS });
  }
  if (decision.status === "unavailable") {
    return new NextResponse("Service Unavailable", { status: 503, headers: NO_STORE_HEADERS });
  }
  if (decision.status === "login_required") {
    return noStoreRedirect(new URL(decision.loginUrl, request.url));
  }
  if (decision.status === "denied") {
    return noStoreRedirect(new URL(decision.fallbackUrl, request.url));
  }

  return noStoreRedirect(decision.target);
}
