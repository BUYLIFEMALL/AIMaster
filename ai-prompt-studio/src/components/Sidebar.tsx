"use client";

import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  LayoutDashboard,
  Layers,
  Sliders,
  FileCheck2,
  KeyRound,
  BookOpen,
  FolderOpen,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import { PromptMode } from "@/types/prompt";

interface SidebarProps {
  currentTab: "mode" | "build" | "result" | "guide" | "templates";
  setTab: (tab: "mode" | "build" | "result" | "guide" | "templates") => void;
  selectedMode: PromptMode;
  hasResult: boolean;
  onOpenApiKey: () => void;
  onOpenHelp: () => void;
  userEmail?: string | null;
}

// 공식 표준 작업 흐름 (docs/SIDEBAR_LAYOUT_STANDARD.md)
const FLOW_STEPS = [
  {
    step: 1,
    id: "mode" as const,
    label: "모드 선택 & 프리셋",
    description: "5대 프로 모드 · 50종 실전 예제",
    icon: Layers,
  },
  {
    step: 2,
    id: "build" as const,
    label: "정밀 엔지니어링",
    description: "Role · Task · Structure · Chain",
    icon: Sliders,
  },
  {
    step: 3,
    id: "result" as const,
    label: "메타 프롬프트 완성",
    description: "실행문 복사 · 설계 논리 · 피드백",
    icon: FileCheck2,
  },
];

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isElementVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  return el.getClientRects().length > 0;
}

function lockBackground(overlay: HTMLElement | null): () => void {
  if (!overlay) return () => {};
  const locked: HTMLElement[] = [];
  let current: HTMLElement | null = overlay;
  while (current && current !== document.body) {
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) break;
    for (const child of Array.from(parent.children)) {
      if (child === current || !(child instanceof HTMLElement)) continue;
      const count = Number(child.dataset.a11yModalInertCount || "0");
      if (count === 0) {
        child.dataset.a11yPrevInert = child.hasAttribute("inert") ? "1" : "0";
        child.dataset.a11yPrevAriaHidden = child.getAttribute("aria-hidden") ?? "__none__";
        child.inert = true;
        child.setAttribute("inert", "");
        child.setAttribute("aria-hidden", "true");
      }
      child.dataset.a11yModalInertCount = String(count + 1);
      locked.push(child);
    }
    current = parent;
  }
  return () => {
    for (const child of locked) {
      const next = Number(child.dataset.a11yModalInertCount || "1") - 1;
      if (next <= 0) {
        const hadInert = child.dataset.a11yPrevInert === "1";
        child.inert = hadInert;
        if (!hadInert) child.removeAttribute("inert");
        const prevAria = child.dataset.a11yPrevAriaHidden;
        if (!prevAria || prevAria === "__none__") {
          child.removeAttribute("aria-hidden");
        } else {
          child.setAttribute("aria-hidden", prevAria);
        }
        delete child.dataset.a11yModalInertCount;
        delete child.dataset.a11yPrevInert;
        delete child.dataset.a11yPrevAriaHidden;
      } else {
        child.dataset.a11yModalInertCount = String(next);
      }
    }
  };
}

export function Sidebar({
  currentTab,
  setTab,
  selectedMode,
  hasResult,
  onOpenApiKey,
  onOpenHelp,
  userEmail,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const mql = window.matchMedia("(min-width: 768px)");
    if (mql.matches) {
      setMobileOpen(false);
      return;
    }
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : mobileTriggerRef.current;
    const drawer = mobileDrawerRef.current;
    const isDrawerVisible = () => !mql.matches && isElementVisible(drawer);
    if (!isDrawerVisible()) {
      setMobileOpen(false);
      return;
    }
    const unlockBackground = lockBackground(drawer);
    const focusables = () =>
      Array.from(drawer?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(isElementVisible);
    (focusables()[0] ?? drawer)?.focus();

    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!drawer || !isDrawerVisible()) {
        setMobileOpen(false);
        return;
      }
      const target = e.target instanceof Node ? e.target : null;
      if (target && !drawer.contains(target)) {
        e.stopImmediatePropagation();
        (focusables()[0] ?? drawer).focus();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!drawer || !isDrawerVisible()) {
        setMobileOpen(false);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setMobileOpen(false);
        return;
      }
      const target = e.target instanceof Node ? e.target : null;
      const active = document.activeElement;
      if ((e.key === "Enter" || e.key === " ") && ((target && !drawer.contains(target)) || (active && !drawer.contains(active)))) {
        e.preventDefault();
        e.stopPropagation();
        (focusables()[0] ?? drawer).focus();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        drawer.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (!drawer.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === drawer)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    mql.addEventListener("change", onMediaChange);
    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      mql.removeEventListener("change", onMediaChange);
      document.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("keydown", onKeyDown, true);
      unlockBackground();
      if (mql.matches) return;
      const anotherModal = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (anotherModal && anotherModal !== drawer) return;
      if (isElementVisible(prev)) {
        prev.focus();
      } else if (isElementVisible(mobileTriggerRef.current)) {
        mobileTriggerRef.current.focus();
      }
    };
  }, [mobileOpen]);

  const handleStepClick = (tabId: "mode" | "build" | "result" | "guide" | "templates") => {
    setTab(tabId);
    setMobileOpen(false);
  };

  const renderNavContent = () => (
    <div className="flex flex-col min-h-0 shrink select-none">
      {/* 1. 프로그램명 & 버전 & 다른 프로그램 보기 */}
      <div className="border-b border-neutral-200 p-4 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white shadow-xs">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-neutral-900 leading-tight">
              {APP_NAME}
            </p>
            <p className="text-[11px] text-violet-600 font-bold font-mono mt-0.5">
              {APP_VERSION}
            </p>
          </div>
        </div>
        <a
          className="mt-2.5 block text-xs text-neutral-500 hover:text-violet-600 transition-colors font-medium"
          href="https://www.buylife.xyz/programs"
        >
          ← 다른 프로그램 보기
        </a>
      </div>

      {/* 2. 네비게이션 메뉴 본문 */}
      <nav aria-label="프롬프트 스튜디오 메뉴" className="overflow-y-auto p-3 space-y-3 min-h-0 shrink">
        {/* 대시보드 진입점 */}
        <button
          type="button"
          aria-current={currentTab === "mode" ? "page" : undefined}
          onClick={() => handleStepClick("mode")}
          className={`w-full min-h-11 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-all text-left ${
            currentTab === "mode"
              ? "bg-violet-50 text-violet-700 font-black shadow-2xs"
              : "text-neutral-700 hover:bg-neutral-100"
          }`}
        >
          <LayoutDashboard size={14} className={currentTab === "mode" ? "text-violet-600" : "text-neutral-500"} />
          <span>대시보드 홈</span>
        </button>

        {/* 3. 번호형 3단계 작업 흐름 (docs/SIDEBAR_LAYOUT_STANDARD.md 규격) */}
        <div className="space-y-1 pt-1">
          <p className="px-3 text-[10px] font-black uppercase tracking-wider text-neutral-400">
            핵심 작업 흐름
          </p>

          {FLOW_STEPS.map(({ step, id, label, description }) => {
            const isActive = currentTab === id;

            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => handleStepClick(id)}
                className={`group w-full min-h-11 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-left cursor-pointer transition-all ${
                  isActive
                    ? "bg-violet-600 text-white shadow-xs"
                    : "text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                {/* 원형 단계 번호 */}
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black transition-colors ${
                    isActive
                      ? "bg-white text-violet-700"
                      : "bg-neutral-200 text-neutral-600 group-hover:bg-neutral-300"
                  }`}
                >
                  {step}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className={`font-bold truncate ${isActive ? "text-white" : "text-neutral-800"}`}>
                      {label}
                    </p>
                    {id === "mode" && (
                      <span className={`px-1.5 py-0.2 text-[9px] font-bold rounded-full ${
                        isActive ? "bg-violet-500 text-white" : "bg-violet-100 text-violet-700"
                      }`}>
                        {selectedMode}
                      </span>
                    )}
                    {id === "result" && hasResult && (
                      <span className={`px-1.5 py-0.2 text-[9px] font-bold rounded-full ${
                        isActive ? "bg-emerald-500 text-white" : "bg-emerald-100 text-emerald-700"
                      }`}>
                        완성
                      </span>
                    )}
                  </div>
                  <p className={`mt-0.5 text-[10px] leading-tight truncate ${
                    isActive ? "text-violet-100" : "text-neutral-500"
                  }`}>
                    {description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* 📁 내 템플릿 보관함 (2026-10-21 병합 C — 옛 AI 프롬프트 템플릿 자동화) */}
        <button
          type="button"
          aria-current={currentTab === "templates" ? "page" : undefined}
          onClick={() => handleStepClick("templates")}
          className={`w-full min-h-11 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-all text-left cursor-pointer ${
            currentTab === "templates" ? "bg-violet-600 text-white shadow-xs" : "text-neutral-700 hover:bg-neutral-100"
          }`}
        >
          <FolderOpen size={14} className={currentTab === "templates" ? "text-white" : "text-violet-600"} />
          <span>📁 내 템플릿 보관함</span>
        </button>

        {/* 4. 구분선 아래: 연동 및 유틸리티 */}
        <div className="border-t border-neutral-200 pt-2.5 space-y-1">
          {/* 📖 연동 & 사용 매뉴얼 (표준 지침 7번 준수) */}
          <button
            type="button"
            aria-current={currentTab === "guide" ? "page" : undefined}
            onClick={() => handleStepClick("guide")}
            className={`w-full min-h-11 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-all text-left cursor-pointer ${
              currentTab === "guide"
                ? "bg-violet-600 text-white shadow-xs"
                : "text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            <BookOpen size={14} className={currentTab === "guide" ? "text-white" : "text-violet-600"} />
            <span>📖 연동 & 사용 매뉴얼</span>
          </button>

          {/* API키등록·플랫폼연동 (정확한 표준 명칭 준수) */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenApiKey();
            }}
            className="w-full min-h-11 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 transition-all text-left cursor-pointer"
          >
            <KeyRound size={14} className="text-emerald-600" />
            <span className="font-bold">🔑 API키등록·플랫폼연동</span>
          </button>

          {/* 퀵 도움말 팝업 */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenHelp();
            }}
            className="w-full min-h-11 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 transition-all text-left cursor-pointer"
          >
            <Sparkles size={14} className="text-amber-500" />
            <span>💡 퀵 도움말 모달</span>
          </button>
        </div>

        {/* 5. 계정 이메일·로그아웃 (2026-10-12 주인님 확정: 마지막 메뉴 바로 아래 8~16px 간격으로 바짝 밀착) */}
        <div className="border-t border-neutral-200 pt-2.5 space-y-1 shrink-0">
          <p
            className="truncate px-2 py-1 text-[11px] text-neutral-500 font-mono"
            title={userEmail || undefined}
          >
            {userEmail || "로그인 계정"}
          </p>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-neutral-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
            >
              <LogOut size={14} />
              <span>로그아웃</span>
            </button>
          </form>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* 데스크톱: 표준 고정 좌측 바 (md:w-60) */}
      <aside className="hidden md:flex h-screen w-60 shrink-0 flex-col border-r border-neutral-200 bg-white sticky top-0 z-30 shadow-2xs">
        {renderNavContent()}
      </aside>

      {/* 모바일: 상단 바 + 펼침 드로어 메뉴 */}
      <div className="md:hidden sticky top-0 z-40 border-b border-neutral-200 bg-white px-4 py-2.5 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 text-white">
            <Sparkles size={14} />
          </div>
          <div>
            <span className="text-xs font-bold text-neutral-900">{APP_NAME}</span>
            <span className="ml-1 text-[10px] text-violet-600 font-mono font-bold">
              {APP_VERSION}
            </span>
          </div>
        </div>
        <button
          ref={mobileTriggerRef}
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
          aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-prompt-drawer"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* 모바일 펼침 메뉴 모달 */}
      {mobileOpen && (
        <div id="mobile-prompt-drawer" ref={mobileDrawerRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="모바일 메뉴" className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex outline-none">
          <div className="w-72 bg-white h-full shadow-xl flex flex-col">
            <div className="flex justify-end p-2 border-b border-neutral-100">
              <button
                type="button"
                aria-label="메뉴 닫기"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"
              >
                <X size={18} />
              </button>
            </div>
            {renderNavContent()}
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}
