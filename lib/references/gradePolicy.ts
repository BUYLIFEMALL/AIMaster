import type { DemoButtons } from "./demoButton";
import type { ReferenceCardPosition, ReferenceLayout } from "./catalog";

// demoAccess.ts의 고정 체험 진입 주소와 동일하게 유지(요청값으로 주소를 만들지 않음).
const FIXED_DEMO_TARGETS = {
  shinhwaHome: "https://shinhwa-demo.buylife.xyz/",
  dreamHome: "https://dream-demo.buylife.xyz/",
  edwardHome: "https://edward-demo.buylife.xyz/",
  edwardEntry: "https://edward-demo.buylife.xyz/admin",
} as const;

export interface ReferenceGradeRecord {
  id: string;
  name: string;
  color: string | null;
  sort_order: number;
}

export interface ReferenceViewerContext {
  loggedIn: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  userGradeSortOrder: number | null;
}

export type ReferenceGradeAccessReason =
  | "no_restriction"
  | "admin"
  | "grade_allowed"
  | "suspended"
  | "login_required"
  | "grade_insufficient"
  | "grade_unknown";

export interface ReferenceGradeAccessResult {
  allowed: boolean;
  reason: ReferenceGradeAccessReason;
}

export type ReferenceDetailDecision =
  | { status: "allow"; showExternalUrl: boolean; canEnterDemo: boolean }
  | { status: "not_found" }
  | { status: "unavailable" }
  | { status: "restricted"; reason: ReferenceGradeAccessReason; requiresLogin: boolean };

export type ReferenceDemoEntryDecision =
  | { status: "redirect"; target: string }
  | { status: "not_found" }
  | { status: "unavailable" }
  | { status: "login_required"; loginUrl: string }
  | { status: "denied"; reason: ReferenceGradeAccessReason | "demo_not_allowed"; fallbackUrl: string };

/**
 * 레퍼런스 카드의 실제 등급 제한 판정(목록 숨김 hidden과 완전히 분리).
 * - 기존 레코드(requiredGradeId 없음): 비로그인 포함 누구나 통과(기존 공개 흐름 100% 보존).
 * - 정지 계정: 거부.
 * - 관리자(is_admin): 항상 통과.
 * - 등급 지정 카드: 로그인 필수 + userGradeSortOrder >= requiredGradeSortOrder.
 */
export function evaluateReferenceGradeAccess(input: {
  requiredGradeId: string | null | undefined;
  requiredGradeSortOrder: number | null;
  viewer: ReferenceViewerContext;
}): ReferenceGradeAccessResult {
  if (!input.requiredGradeId) {
    return { allowed: true, reason: "no_restriction" };
  }
  if (input.viewer.isSuspended) {
    return { allowed: false, reason: "suspended" };
  }
  if (input.viewer.isAdmin) {
    return { allowed: true, reason: "admin" };
  }
  if (!input.viewer.loggedIn) {
    return { allowed: false, reason: "login_required" };
  }
  if (input.requiredGradeSortOrder === null) {
    return { allowed: false, reason: "grade_unknown" };
  }
  if (
    input.viewer.userGradeSortOrder !== null &&
    input.viewer.userGradeSortOrder >= input.requiredGradeSortOrder
  ) {
    return { allowed: true, reason: "grade_allowed" };
  }
  return { allowed: false, reason: "grade_insufficient" };
}

/**
 * /references 공개 목록에서 카드 노출 여부 (목록 숨김 hidden 전용).
 * 등급 제한이 걸려 있어도 hidden이 아니면 목록에는 표시하되 등급 배지·잠금 상태로 안내한다.
 */
export function isReferenceVisibleInList(card: Pick<ReferenceCardPosition, "hidden">): boolean {
  return card.hidden !== true;
}

/**
 * 체험 사이트 고정 URL 판정 (기존 demoButton + 에드워드 관리자 B안 100% 보존).
 */
export function resolveFixedDemoTarget(slug: string, demo: DemoButtons): string | null {
  if (slug === "shinhwa-ai" && demo.shinhwa === true) return FIXED_DEMO_TARGETS.shinhwaHome;
  if (slug === "dream-ai-studio" && demo.dream === true) return FIXED_DEMO_TARGETS.dreamHome;
  if (slug === "edward-parts-platform" && demo.edward === true) {
    return demo.edwardAdmin === true ? FIXED_DEMO_TARGETS.edwardEntry : FIXED_DEMO_TARGETS.edwardHome;
  }
  return null;
}

/**
 * /references 공개 목록에서 클라이언트(RSC)로 직렬화하기 전에
 * 1) hidden: true 카드를 목록에서 완전히 제거하고
 * 2) 등급 권한이 없는 카드(gradeAllowed === false)의 사용자 지정 href를 제거한다.
 */
export function sanitizePublicReferenceLayout(
  layout: ReferenceLayout,
  gradeAllowedBySlug: Record<string, boolean>
): ReferenceLayout {
  const safeCards: ReferenceCardPosition[] = [];
  for (const card of layout.cards) {
    if (card.hidden === true) continue;
    if (gradeAllowedBySlug[card.slug] === false) {
      const { href: _omitted, ...rest } = card;
      void _omitted;
      safeCards.push(rest);
    } else {
      safeCards.push(card);
    }
  }
  return {
    ...layout,
    cards: safeCards,
  };
}

/**
 * /references/[slug] 서버 상세 직접 접근 판정.
 * - 설정 조회 오류(settingsUnavailable): Fail-Closed (unavailable) — 기본값으로 권한이 풀리지 않게 차단.
 * - hidden 카드: 비관리자는 404 (목록 숨김과 상세 직접 접근 우회 차단 일치), 관리자는 열람 가능.
 * - 등급 제한 카드: evaluateReferenceGradeAccess 미충족 시 외부 운영 URL·체험 링크 미노출(restricted).
 */
export function evaluateReferenceDetailAccess(input: {
  card: Pick<ReferenceCardPosition, "slug" | "hidden" | "requiredGradeId">;
  requiredGradeSortOrder: number | null;
  viewer: ReferenceViewerContext;
  demo: DemoButtons;
  settingsUnavailable?: boolean;
}): ReferenceDetailDecision {
  if (input.settingsUnavailable === true) {
    return { status: "unavailable" };
  }
  if (input.card.hidden === true && !input.viewer.isAdmin) {
    return { status: "not_found" };
  }
  const gradeCheck = evaluateReferenceGradeAccess({
    requiredGradeId: input.card.requiredGradeId,
    requiredGradeSortOrder: input.requiredGradeSortOrder,
    viewer: input.viewer,
  });
  if (!gradeCheck.allowed) {
    return {
      status: "restricted",
      reason: gradeCheck.reason,
      requiresLogin: gradeCheck.reason === "login_required",
    };
  }
  const demoTarget = resolveFixedDemoTarget(input.card.slug, input.demo);
  return {
    status: "allow",
    showExternalUrl: true,
    canEnterDemo: demoTarget !== null,
  };
}

/**
 * /references/[slug]/demo 서버 직접 체험 진입 게이트 판정.
 * 0) 설정 조회 오류(settingsUnavailable): Fail-Closed (unavailable, 503)
 * 1) hidden 카드(비관리자) → 404
 * 2) 지정 등급 제한(evaluateReferenceGradeAccess) → 비로그인 /login, 등급 미달 /custom
 * 3) 기존 공개 스위치·체험 허용 계정·자동 종료 타이머·에드워드 관리자 B안(demo) → 통과 시에만 고정 체험 URL로 302
 */
export function evaluateReferenceDemoEntry(input: {
  card: Pick<ReferenceCardPosition, "slug" | "hidden" | "requiredGradeId">;
  requiredGradeSortOrder: number | null;
  viewer: ReferenceViewerContext;
  demo: DemoButtons;
  settingsUnavailable?: boolean;
}): ReferenceDemoEntryDecision {
  if (input.settingsUnavailable === true) {
    return { status: "unavailable" };
  }
  if (input.card.hidden === true && !input.viewer.isAdmin) {
    return { status: "not_found" };
  }
  const gradeCheck = evaluateReferenceGradeAccess({
    requiredGradeId: input.card.requiredGradeId,
    requiredGradeSortOrder: input.requiredGradeSortOrder,
    viewer: input.viewer,
  });
  if (!gradeCheck.allowed) {
    if (gradeCheck.reason === "login_required") {
      return {
        status: "login_required",
        loginUrl: `/login?redirect=${encodeURIComponent(`/references/${input.card.slug}/demo`)}`,
      };
    }
    return {
      status: "denied",
      reason: gradeCheck.reason,
      fallbackUrl: `/custom?ref=${encodeURIComponent(input.card.slug)}&reason=${gradeCheck.reason}`,
    };
  }

  if (!input.viewer.loggedIn) {
    return {
      status: "login_required",
      loginUrl: `/login?redirect=${encodeURIComponent(`/references/${input.card.slug}/demo`)}`,
    };
  }

  const target = resolveFixedDemoTarget(input.card.slug, input.demo);
  if (!target) {
    return {
      status: "denied",
      reason: "demo_not_allowed",
      fallbackUrl: `/custom?ref=${encodeURIComponent(input.card.slug)}&reason=demo_not_allowed`,
    };
  }
  return { status: "redirect", target };
}
