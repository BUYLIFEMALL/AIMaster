"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type WorkbookTabKey = "connect" | "usage" | "faq";

interface WorkbookTabDef {
  key: WorkbookTabKey;
  label: string;
  node: ReactNode;
}

interface GuideWorkbookTabsProps {
  initialTab?: WorkbookTabKey;
  focusItemId?: string;
  focusBlock?: ScrollLogicalPosition;
  connectNode: ReactNode;
  usageNode: ReactNode;
  faqNode: ReactNode;
}

/**
 * `/guide` 1안 · 3탭 초간결 워크북 (`1. 연동 · API 키` | `2. 1분 사용법` | `3. FAQ (4)`).
 * W3C ARIA APG Tabs 키보드 이동(ArrowLeft/Right/Home/End)과 44px 터치 영역을 지원한다.
 * 서비스별 UUID(`focusItemId`)로 진입하면 해당 항목으로 자동 스크롤한다.
 */
export function GuideWorkbookTabs({
  initialTab = "connect",
  focusItemId,
  focusBlock = "center",
  connectNode,
  usageNode,
  faqNode,
}: GuideWorkbookTabsProps) {
  const tabs: WorkbookTabDef[] = [
    { key: "connect", label: "1. 연동 · API 키", node: connectNode },
    { key: "usage", label: "2. 1분 사용법", node: usageNode },
    { key: "faq", label: "3. FAQ (4)", node: faqNode },
  ];

  const [activeKey, setActiveKey] = useState<WorkbookTabKey>(initialTab);
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!focusItemId || activeKey !== "connect") return;
    const target = document.getElementById(`guide-item-${focusItemId}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: focusBlock });
    }
  }, [focusItemId, focusBlock, activeKey]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex: number | null = null;
      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        const next = tabs[nextIndex];
        if (next) {
          setActiveKey(next.key);
          tabRefs.current[nextIndex]?.focus();
        }
      }
    },
    [tabs],
  );

  return (
    <div id="platform-manual-tabs" className="min-w-0 max-w-full space-y-5">
      {/* 3탭 네비게이션 */}
      <div
        role="tablist"
        aria-label="매뉴얼 섹션 선택"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-[#262c3d] bg-[#131722] p-2"
      >
        {tabs.map((tab, idx) => {
          const selected = tab.key === activeKey;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${baseId}-tab-${tab.key}`}
              type="button"
              role="tab"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.key}`}
              onClick={() => setActiveKey(tab.key)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`inline-flex min-h-11 items-center justify-center rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                selected
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 shadow-xs"
                  : "border-transparent bg-transparent text-slate-400 hover:border-[#262c3d] hover:bg-[#1a2030] hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 탭 패널 */}
      {tabs.map((tab) => {
        const selected = tab.key === activeKey;
        return (
          <div
            key={tab.key}
            id={`${baseId}-panel-${tab.key}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${tab.key}`}
            hidden={!selected}
            className="min-w-0 space-y-5"
          >
            {tab.node}
          </div>
        );
      })}
    </div>
  );
}
