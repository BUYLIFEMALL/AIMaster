"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  SCROLL_SHELL_SELECTOR,
  SCROLL_STORAGE_KEY,
  mergeScrollIdIntoState,
  parseStoredPositions,
  readScrollIdFromState,
  resolveNavigationKeyTransition,
  resolveScrollTransition,
  setScrollPosition,
  type ScrollPositionMap,
} from "@/threads-content-ops/lib/scrollShellHistory";

const RESTORE_WINDOW_MS = 2500;

let seq = 0;
function createScrollId(): string {
  seq += 1;
  return `tco_${Date.now().toString(36)}_${seq}`;
}

function getNavigationEntryKey(): string | null {
  try {
    const nav = (window as unknown as { navigation?: { currentEntry?: { key?: unknown } } }).navigation;
    const key = nav?.currentEntry?.key;
    return typeof key === "string" && key.length > 0 ? `nav:${key}` : null;
  } catch {
    return null;
  }
}

function getCurrentLocationKey(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function loadPositions(): ScrollPositionMap {
  try {
    return parseStoredPositions(window.sessionStorage.getItem(SCROLL_STORAGE_KEY));
  } catch {
    return {};
  }
}

function persistPositions(map: ScrollPositionMap): void {
  try {
    window.sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // 프라이빗 모드 등 storage 제한 시 메모리 맵만 유지
  }
}

/**
 * v2.28/v2.29 내부 스크롤 래퍼([data-v228-scroll-shell])의 탭 전환 스크롤 복원 관리기.
 * - Chromium Navigation API(navigation.currentEntry.key)를 우선 사용해 Next.js history.replaceState 덮어쓰기에도 방문 ID를 보존한다.
 * - 전환 직후 짧은 Suspense 폴백 축소로 발생하는 scroll=0 이벤트가 직전 방문 위치를 덮어쓰지 않도록 URL·방문키·스크롤 가능 높이를 검사한다.
 * - DOM·포커스·저장공간 위젯 속성에 영향을 주지 않도록 null을 반환한다.
 */
export default function ScrollShellManager() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const routeKey = `${pathname}${search ? `?${search}` : ""}`;

  const positionsRef = useRef<ScrollPositionMap>({});
  const storageLoadedRef = useRef(false);
  const activeScrollIdRef = useRef<string | null>(null);
  const activeLocationRef = useRef<string>("");
  const activeNavKeyRef = useRef<string | null>(null);
  const lastRouteKeyRef = useRef<string | null>(null);
  const initializedRef = useRef(false);
  const pendingPopRef = useRef(false);
  const popStateScrollIdRef = useRef<string | null>(null);
  const pendingRestoreRef = useRef<{ scrollId: string; targetTop: number } | null>(null);

  // 1. 내부 스크롤 래퍼의 현재 scrollTop을 활성 방문 ID에 기록 + popstate 감지
  useEffect(() => {
    if (!storageLoadedRef.current) {
      positionsRef.current = { ...loadPositions(), ...positionsRef.current };
      storageLoadedRef.current = true;
    }

    const onScroll = () => {
      const shell = document.querySelector<HTMLElement>(SCROLL_SHELL_SELECTOR);
      const id = activeScrollIdRef.current;
      if (!id || !shell) return;

      // 스트리밍 복원 대기 중 짧은 폴백 높이로 인한 0 덮어쓰기를 방지한다.
      if (pendingRestoreRef.current && pendingRestoreRef.current.scrollId === id) return;

      // 이미 다른 URL이나 다른 history 항목으로 전환이 시작된 상태라면 직전 방문 ID에 기록하지 않는다.
      if (activeLocationRef.current && getCurrentLocationKey() !== activeLocationRef.current) return;
      const currentNavKey = getNavigationEntryKey();
      if (activeNavKeyRef.current && currentNavKey && currentNavKey !== activeNavKeyRef.current) return;

      // Suspense 폴백 등으로 컨테이너가 스크롤 불가능한 높이로 줄어든 순간의 강제 0 클램프는 무시한다.
      if (shell.scrollTop === 0 && shell.scrollHeight <= shell.clientHeight) return;

      // Navigation API가 없는 브라우저에서 Next.js가 history.state를 덮어썼다면 스크롤 시점에 ID를 재부착한다.
      if (!currentNavKey && readScrollIdFromState(window.history.state) !== id) {
        try {
          window.history.replaceState(
            mergeScrollIdIntoState(window.history.state, id),
            "",
            window.location.href,
          );
        } catch {
          // 무시
        }
      }

      positionsRef.current = setScrollPosition(positionsRef.current, id, shell.scrollTop);
      persistPositions(positionsRef.current);
    };

    const onPopState = (event: PopStateEvent) => {
      const shell = document.querySelector<HTMLElement>(SCROLL_SHELL_SELECTOR);
      const currentId = activeScrollIdRef.current;
      if (
        currentId &&
        shell &&
        !pendingRestoreRef.current &&
        !(shell.scrollTop === 0 && shell.scrollHeight <= shell.clientHeight)
      ) {
        positionsRef.current = setScrollPosition(positionsRef.current, currentId, shell.scrollTop);
        persistPositions(positionsRef.current);
      }
      pendingPopRef.current = true;
      popStateScrollIdRef.current =
        getNavigationEntryKey() ?? readScrollIdFromState(event.state ?? window.history.state);
    };

    const shell = document.querySelector<HTMLElement>(SCROLL_SHELL_SELECTOR);
    shell?.addEventListener("scroll", onScroll, { passive: true });
    // Next.js AppRouter(버블 단계)보다 먼저 popstate를 감지하도록 캡처 단계에 등록한다.
    window.addEventListener("popstate", onPopState, true);
    return () => {
      shell?.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPopState, true);
    };
  }, []);

  // 2. 라우트/탭 변경 시 useLayoutEffect로 즉시 전환 종류(direct / push / pop)에 따라 scrollTop 적용
  useLayoutEffect(() => {
    const shell = document.querySelector<HTMLElement>(SCROLL_SHELL_SELECTOR);
    if (!shell) return;

    // 첫 기록/판정 전에 sessionStorage의 기존 방문 위치 맵을 동기적으로 읽어 새로고침·재마운트 유실을 방지한다.
    if (!storageLoadedRef.current) {
      positionsRef.current = { ...loadPositions(), ...positionsRef.current };
      storageLoadedRef.current = true;
    }

    const isSameRouteReinvocation =
      initializedRef.current && lastRouteKeyRef.current === routeKey && !pendingPopRef.current;

    const kind: "direct" | "push" | "pop" =
      !initializedRef.current || isSameRouteReinvocation
        ? "direct"
        : pendingPopRef.current
          ? "pop"
          : "push";

    const navKey = getNavigationEntryKey();
    const stateScrollId = navKey
      ? navKey
      : kind === "pop"
        ? (readScrollIdFromState(window.history.state) ?? popStateScrollIdRef.current)
        : (readScrollIdFromState(window.history.state) ?? (isSameRouteReinvocation ? activeScrollIdRef.current : null));

    initializedRef.current = true;
    lastRouteKeyRef.current = routeKey;
    pendingPopRef.current = false;
    popStateScrollIdRef.current = null;
    pendingRestoreRef.current = null;

    let resolved: { scrollId: string; targetScrollTop: number; shouldReplaceState: boolean };
    if (navKey) {
      // Chromium Navigation API: 새 push는 항상 미저장 고유 키(0), 기존 키 재방문은 popstate 순서와 무관하게 복원
      resolved = resolveNavigationKeyTransition(navKey, positionsRef.current);
    } else {
      // history.state 폴백: 다른 저장된 __tcoScrollId로 돌아온 경우 popstate 타이밍과 무관하게 pop 복원 처리
      const inferredPop =
        kind === "push" &&
        stateScrollId !== null &&
        stateScrollId !== activeScrollIdRef.current &&
        Object.prototype.hasOwnProperty.call(positionsRef.current, stateScrollId);
      resolved = resolveScrollTransition({
        kind: inferredPop ? "pop" : kind,
        stateScrollId,
        positions: positionsRef.current,
        createId: createScrollId,
      });
    }

    activeScrollIdRef.current = resolved.scrollId;
    activeLocationRef.current = getCurrentLocationKey();
    activeNavKeyRef.current = navKey;

    if (resolved.shouldReplaceState) {
      try {
        window.history.replaceState(
          mergeScrollIdIntoState(window.history.state, resolved.scrollId),
          "",
          window.location.href,
        );
      } catch {
        // replaceState 불가 환경은 메모리 맵만 사용
      }
    }

    positionsRef.current = setScrollPosition(
      positionsRef.current,
      resolved.scrollId,
      resolved.targetScrollTop,
    );
    persistPositions(positionsRef.current);

    const targetId = resolved.scrollId;
    const targetTop = resolved.targetScrollTop;

    if (targetTop <= 0) {
      shell.scrollTop = 0;
      const rafId = window.requestAnimationFrame(() => {
        if (activeScrollIdRef.current === targetId) shell.scrollTop = 0;
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    // 복원할 위치가 0보다 크면 스트리밍 폴백 축소→재확장까지 포함해 안정화 구간 동안 추적 복원한다.
    let done = false;
    let rafId = 0;
    let maxTimerId = 0;
    let settleTimerId = 0;
    let mutationObserver: MutationObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const finish = () => {
      if (done) return;
      done = true;
      if (pendingRestoreRef.current?.scrollId === targetId) {
        pendingRestoreRef.current = null;
      }
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(maxTimerId);
      window.clearTimeout(settleTimerId);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      shell.removeEventListener("wheel", finish);
      shell.removeEventListener("touchstart", finish);
      shell.removeEventListener("pointerdown", finish);
      window.removeEventListener("keydown", onKeyCancel);
    };

    const onKeyCancel = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
        finish();
      }
    };

    const scheduleSettle = () => {
      window.clearTimeout(settleTimerId);
      settleTimerId = window.setTimeout(finish, 600);
    };

    const tryApply = () => {
      if (done || activeScrollIdRef.current !== targetId) {
        finish();
        return;
      }
      const maxScroll = Math.max(0, shell.scrollHeight - shell.clientHeight);
      if (maxScroll >= targetTop) {
        if (Math.abs(shell.scrollTop - targetTop) > 1) {
          shell.scrollTop = targetTop;
        }
        scheduleSettle();
      } else if (maxScroll > 0) {
        shell.scrollTop = maxScroll;
      }
    };

    pendingRestoreRef.current = { scrollId: targetId, targetTop };
    tryApply();

    if (!done) {
      rafId = window.requestAnimationFrame(tryApply);
      mutationObserver = new MutationObserver(tryApply);
      mutationObserver.observe(shell, { childList: true, subtree: true });
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(tryApply);
        resizeObserver.observe(shell);
        if (shell.firstElementChild) resizeObserver.observe(shell.firstElementChild);
      }
      shell.addEventListener("wheel", finish, { passive: true });
      shell.addEventListener("touchstart", finish, { passive: true });
      shell.addEventListener("pointerdown", finish, { passive: true });
      window.addEventListener("keydown", onKeyCancel);
      maxTimerId = window.setTimeout(finish, RESTORE_WINDOW_MS);
    }

    return finish;
  }, [routeKey]);

  return null;
}
