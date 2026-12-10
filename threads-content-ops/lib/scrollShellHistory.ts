// Threads v2.28 내부 스크롤 래퍼([data-v228-scroll-shell])의 방문별 스크롤 위치 관리 순수 로직
// - 새 탭 진입(push) 및 직접 진입(direct): 상단(scrollTop = 0)으로 이동
// - 뒤로/앞으로(popstate): 해당 history 항목의 저장된 scrollTop으로 복원

export const SCROLL_SHELL_SELECTOR = "[data-v228-scroll-shell]";
export const SCROLL_ID_KEY = "__tcoScrollId";
export const SCROLL_STORAGE_KEY = "tco:v228:scroll-positions";
export const MAX_SCROLL_ENTRIES = 50;

export type ScrollPositionMap = Record<string, number>;

export interface ScrollTransitionResult {
  scrollId: string;
  targetScrollTop: number;
  shouldReplaceState: boolean;
}

export function readScrollIdFromState(state: unknown): string | null {
  if (!state || typeof state !== "object") return null;
  const raw = (state as Record<string, unknown>)[SCROLL_ID_KEY];
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

export function mergeScrollIdIntoState(state: unknown, scrollId: string): Record<string, unknown> {
  if (state && typeof state === "object" && !Array.isArray(state)) {
    return { ...(state as Record<string, unknown>), [SCROLL_ID_KEY]: scrollId };
  }
  return { [SCROLL_ID_KEY]: scrollId };
}

export function sanitizeScrollTop(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

export function setScrollPosition(
  map: ScrollPositionMap,
  scrollId: string,
  scrollTop: number,
  maxEntries = MAX_SCROLL_ENTRIES,
): ScrollPositionMap {
  if (!scrollId) return map;
  const next: ScrollPositionMap = { ...map };
  // 최근 접근 항목을 뒤로 옮겨 오래된 항목부터 정리한다.
  if (scrollId in next) delete next[scrollId];
  next[scrollId] = sanitizeScrollTop(scrollTop);
  const keys = Object.keys(next);
  if (keys.length > maxEntries) {
    const excess = keys.length - maxEntries;
    for (let i = 0; i < excess; i += 1) {
      delete next[keys[i]];
    }
  }
  return next;
}

export function parseStoredPositions(raw: string | null | undefined): ScrollPositionMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: ScrollPositionMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (k && typeof v === "number" && Number.isFinite(v) && v >= 0) {
        out[k] = Math.round(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * 경로 전환 종류에 따라 사용할 scrollId와 목표 scrollTop을 결정한다.
 * - direct(최초 직접 진입): 기존 state에 scrollId가 있고 저장값이 있으면 복원(새로고침/bfcache), 없으면 새 ID + 상단(0)
 * - push(새 탭 클릭 등 전진 이동): 항상 새 ID 발급 + 상단(0)
 * - pop(브라우저 뒤로/앞으로): history.state의 scrollId로 저장된 위치 복원(없으면 새 ID + 상단 0)
 */
export function resolveScrollTransition(params: {
  kind: "direct" | "push" | "pop";
  stateScrollId: string | null;
  positions: ScrollPositionMap;
  createId: () => string;
}): ScrollTransitionResult {
  const { kind, stateScrollId, positions, createId } = params;

  if (kind === "push") {
    return {
      scrollId: createId(),
      targetScrollTop: 0,
      shouldReplaceState: true,
    };
  }

  if (stateScrollId && Object.prototype.hasOwnProperty.call(positions, stateScrollId)) {
    return {
      scrollId: stateScrollId,
      targetScrollTop: sanitizeScrollTop(positions[stateScrollId]),
      shouldReplaceState: false,
    };
  }

  if (stateScrollId) {
    return {
      scrollId: stateScrollId,
      targetScrollTop: 0,
      shouldReplaceState: false,
    };
  }

  return {
    scrollId: createId(),
    targetScrollTop: 0,
    shouldReplaceState: true,
  };
}

/**
 * Chromium Navigation API(navigation.currentEntry.key) 기반 전환 판정.
 * - 브라우저가 새 push마다 불변 고유 키를 발급하므로, 저장 맵에 이미 존재하는 키로의 이동은
 *   popstate 리스너 순서와 무관하게 항상 뒤로/앞으로/새로고침 복원이다.
 * - 저장 맵에 없는 새 키는 항상 신규 방문이므로 상단(0)으로 진입한다.
 */
export function resolveNavigationKeyTransition(
  navKey: string,
  positions: ScrollPositionMap,
): ScrollTransitionResult {
  const hasSaved = Object.prototype.hasOwnProperty.call(positions, navKey);
  return {
    scrollId: navKey,
    targetScrollTop: hasSaved ? sanitizeScrollTop(positions[navKey]) : 0,
    shouldReplaceState: false,
  };
}
