// threads-auto(boksajang/threads-auto, MIT, 커밋 bd2fec7) src/main/services/coupang-product-selection.ts 및 threads-affiliate-poster 이식본 기준.
// 여러 경로(키워드·골드박스·카테고리 베스트·쿠팡 PL) 결과를 상품 번호로 합치고, 이미 등록한 상품·로켓 조건으로 거른 뒤
// 골드박스 4 · 로켓프레시 3 · 로켓 2 · 키워드 포함 1점 순으로 정렬한다(순수 함수, DB·네트워크 없음).
import type { CoupangProduct } from "../affiliate-clients/coupangApi";

export type CoupangSourceKind = "SEARCH" | "GOLDBOX" | "CATEGORY_BEST" | "COUPANG_PL";

export interface CoupangCandidate extends CoupangProduct {
  sourceKey: string;
  isRocketFresh: boolean;
  isGoldBox: boolean;
  isCategoryBest: boolean;
  isCoupangPl: boolean;
  sourceKinds: CoupangSourceKind[];
}

export function toCoupangCandidates(products: CoupangProduct[], kind: CoupangSourceKind): CoupangCandidate[] {
  return products.map((p) => ({
    ...p,
    sourceKey: String(p.productId),
    isRocketFresh: p.isRocketFresh === true,
    isGoldBox: kind === "GOLDBOX",
    isCategoryBest: kind === "CATEGORY_BEST",
    isCoupangPl: kind === "COUPANG_PL",
    sourceKinds: [kind],
  }));
}

export interface CoupangSelectionOptions {
  keywords: string[];
  rocketOnly: boolean;
  rocketFreshOnly: boolean;
  limit?: number;
  excludedSourceKeys?: ReadonlySet<string>;
}

export function selectCoupangProductCandidates(
  candidates: CoupangCandidate[],
  options: CoupangSelectionOptions,
): CoupangCandidate[] {
  const normalizedTerms = options.keywords.map((v) => v.trim().toLocaleLowerCase("ko-KR")).filter(Boolean);
  const unique = new Map<string, CoupangCandidate>();

  for (const candidate of candidates) {
    const current = unique.get(candidate.sourceKey);
    if (!current) {
      unique.set(candidate.sourceKey, candidate);
      continue;
    }
    unique.set(candidate.sourceKey, {
      ...current,
      ...candidate,
      isRocket: current.isRocket || candidate.isRocket,
      isRocketFresh: current.isRocketFresh || candidate.isRocketFresh,
      isGoldBox: current.isGoldBox || candidate.isGoldBox,
      isCategoryBest: current.isCategoryBest || candidate.isCategoryBest,
      isCoupangPl: current.isCoupangPl || candidate.isCoupangPl,
      sourceKinds: [...new Set([...current.sourceKinds, ...candidate.sourceKinds])],
    });
  }

  const filtered = [...unique.values()].filter((item) => {
    if (options.excludedSourceKeys?.has(item.sourceKey)) return false;
    if (options.rocketOnly && item.isRocket !== true) return false;
    if (options.rocketFreshOnly && item.isRocketFresh !== true && item.isRocket !== true) return false;
    return true;
  });

  const relevance = (item: CoupangCandidate) =>
    normalizedTerms.some((term) => item.productName.toLocaleLowerCase("ko-KR").includes(term));
  const score = (item: CoupangCandidate) =>
    Number(item.isGoldBox) * 4 + Number(item.isRocketFresh) * 3 + Number(item.isRocket) * 2 + Number(relevance(item));

  return filtered
    .sort((left, right) => score(right) - score(left) || left.productName.localeCompare(right.productName, "ko-KR"))
    .slice(0, options.limit ?? 50);
}

/** 이미 등록한 소스(metadata.product_id 또는 source_url의 pageKey / /vp/products/번호)에서 상품 번호 추출 */
export function coupangSourceKeyOf(row: {
  source_url?: string | null;
  metadata?: Record<string, unknown> | null;
}): string | null {
  const metaId = row.metadata?.product_id ?? row.metadata?.productId;
  if (metaId !== undefined && metaId !== null && /^\d+$/.test(String(metaId).trim())) {
    return String(metaId).trim();
  }
  const url = String(row.source_url ?? "");
  try {
    const parsed = new URL(url);
    const pageKey = parsed.searchParams.get("pageKey");
    if (pageKey && /^\d+$/.test(pageKey)) return pageKey;
    const match = /\/vp\/products\/(\d+)/.exec(parsed.pathname);
    if (match) return match[1];
  } catch {
    // 주소가 아니면 번호 없음
  }
  return null;
}
