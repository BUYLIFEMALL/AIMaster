"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";

export interface SettingsManualItem {
  id: string;
  shortLabel: string;
  title: string;
  summary?: string;
  steps?: string[];
  tip?: string;
  consoleUrl?: string;
  consoleLabel?: string;
  fullGuideUrl?: string;
}

interface SettingsManualContextValue {
  activeGuideId: string;
  selectGuide: (guideId: string) => void;
}

const SettingsManualContext = createContext<SettingsManualContextValue | null>(null);

export function useSettingsManual() {
  return useContext(SettingsManualContext);
}

interface SettingsManualShellProps {
  items: SettingsManualItem[];
  defaultGuideId: string;
  instagramGuideId: string;
  instagramManualNode: ReactNode;
  children: ReactNode;
}

export function SettingsManualShell({
  items,
  defaultGuideId,
  instagramGuideId,
  instagramManualNode,
  children,
}: SettingsManualShellProps) {
  const [activeGuideId, setActiveGuideId] = useState<string>(defaultGuideId);
  const panelBaseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectGuide = useCallback((guideId: string) => {
    setActiveGuideId(guideId);
    // 모바일(세로 스택)에서는 우측 매뉴얼 영역으로 부드럽게 이동
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      const el = document.getElementById("settings-right-manual");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (items.length === 0) return;
      let nextIndex: number | null = null;
      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % items.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + items.length) % items.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = items.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        const nextItem = items[nextIndex];
        if (nextItem) {
          setActiveGuideId(nextItem.id);
          tabRefs.current[nextIndex]?.focus();
        }
      }
    },
    [items],
  );

  const ctxValue = useMemo(
    () => ({ activeGuideId, selectGuide }),
    [activeGuideId, selectGuide],
  );

  const activeItem = items.find((it) => it.id === activeGuideId) ?? items[0];

  return (
    <SettingsManualContext.Provider value={ctxValue}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] lg:items-start">
        {/* 좌측: API 키 등록 · Meta 앱 등록 · 연동 계정 · 예약 발행 */}
        <div className="min-w-0 space-y-5">{children}</div>

        {/* 우측: 팝업 없는 상시 고정 매뉴얼 페이지 (1안 · 58:42 Sticky Split) */}
        <aside
          id="settings-right-manual"
          aria-label="연동 및 API 키 발급 매뉴얼"
          className="min-w-0 max-w-full rounded-2xl border border-emerald-500/35 bg-[#131722] shadow-sm lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100vh-3rem)] lg:flex-col"
        >
          {/* 상단 헤더 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262c3d] px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                <span>📖</span> 연동 · 발급 매뉴얼
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                좌측에서 입력하면서 오른쪽 매뉴얼을 바로 보고 따라 하세요.
              </p>
            </div>
            <Link
              href="/guide"
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-pink-500/40 bg-pink-500/10 px-3.5 py-2 text-xs font-bold text-pink-300 hover:bg-pink-500/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
            >
              전체 매뉴얼 →
            </Link>
          </div>

          {/* 플랫폼 탭 목록 (W3C ARIA APG Tabs 키보드 탐색 + 44px 터치 영역) */}
          <div
            role="tablist"
            aria-label="매뉴얼 항목 선택"
            className="flex flex-wrap gap-1.5 border-b border-[#262c3d] bg-[#0f131d] px-4 py-2.5"
          >
            {items.map((item, idx) => {
              const selected = item.id === activeItem?.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`${panelBaseId}-tab-${item.id}`}
                  type="button"
                  role="tab"
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  aria-controls={`${panelBaseId}-panel-${item.id}`}
                  onClick={() => setActiveGuideId(item.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    selected
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-[#262c3d] bg-[#161922] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 매뉴얼 본문 영역 */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {items.map((item) => {
              const selected = item.id === activeItem?.id;
              return (
                <div
                  key={item.id}
                  id={`${panelBaseId}-panel-${item.id}`}
                  role="tabpanel"
                  aria-labelledby={`${panelBaseId}-tab-${item.id}`}
                  hidden={!selected}
                  className="space-y-4 break-words"
                >
                  {item.id === instagramGuideId ? (
                    instagramManualNode
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1.5 border-b border-[#262c3d] pb-3">
                        <h3 className="text-sm font-bold text-slate-100">{item.title}</h3>
                        {item.summary && (
                          <p className="text-xs leading-relaxed text-slate-400">{item.summary}</p>
                        )}
                      </div>

                      {item.steps && item.steps.length > 0 && (
                        <ol className="space-y-2.5 text-xs leading-relaxed text-slate-200">
                          {item.steps.map((step, stepIdx) => (
                            <li
                              key={stepIdx}
                              className="flex items-start gap-2.5 rounded-xl border border-[#262c3d] bg-[#0d0f17]/80 p-3"
                            >
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-[11px] font-bold text-emerald-300">
                                {stepIdx + 1}
                              </span>
                              <span className="min-w-0 flex-1 break-words">{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}

                      {item.tip && (
                        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-100">
                          💡 {item.tip}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {item.consoleUrl && (
                          <a
                            href={item.consoleUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          >
                            🔑 {item.consoleLabel ?? "공식 콘솔 바로가기"} ↗
                          </a>
                        )}
                        {item.fullGuideUrl && (
                          <a
                            href={item.fullGuideUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#262c3d] bg-[#0d0f17] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 hover:bg-[#1b2030] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
                          >
                            📖 상세 스크린샷 매뉴얼 열기 ↗
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </SettingsManualContext.Provider>
  );
}

interface PlatformManualTabsProps {
  items: SettingsManualItem[];
  defaultGuideId: string;
  instagramGuideId: string;
  instagramManualNode: ReactNode;
}

/**
 * `/guide` 페이지에서 사용하는 단독 탭 매뉴얼 패널.
 * W3C ARIA APG Tabs 키보드 이동(ArrowLeft/Right/Home/End)과 44px 터치 영역을 지원한다.
 */
export function PlatformManualTabs({
  items,
  defaultGuideId,
  instagramGuideId,
  instagramManualNode,
}: PlatformManualTabsProps) {
  const initialId = items.some((it) => it.id === defaultGuideId)
    ? defaultGuideId
    : (items[0]?.id ?? instagramGuideId);
  const [activeGuideId, setActiveGuideId] = useState<string>(initialId);
  const panelBaseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (items.length === 0) return;
      let nextIndex: number | null = null;
      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % items.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + items.length) % items.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = items.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        const nextItem = items[nextIndex];
        if (nextItem) {
          setActiveGuideId(nextItem.id);
          tabRefs.current[nextIndex]?.focus();
        }
      }
    },
    [items],
  );

  const activeItem = items.find((it) => it.id === activeGuideId) ?? items[0];

  return (
    <section
      id="platform-manual-tabs"
      aria-label="연동 및 API 키 발급 매뉴얼"
      className="min-w-0 max-w-full rounded-2xl border border-emerald-500/35 bg-[#131722] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262c3d] px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
            <span>📖</span> 연동 · API 키 발급 매뉴얼
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            인스타그램 Meta 계정 연동과 AI · 무료 사진 API 키 발급 방법을 탭별로 바로 확인하세요.
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
        >
          🔑 API 키 & 계정 연동으로 이동 →
        </Link>
      </div>

      <div
        role="tablist"
        aria-label="매뉴얼 항목 선택"
        className="flex flex-wrap gap-1.5 border-b border-[#262c3d] bg-[#0f131d] px-5 py-3"
      >
        {items.map((item, idx) => {
          const selected = item.id === activeItem?.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${panelBaseId}-tab-${item.id}`}
              type="button"
              role="tab"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls={`${panelBaseId}-panel-${item.id}`}
              onClick={() => setActiveGuideId(item.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`inline-flex min-h-11 items-center rounded-lg border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                selected
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                  : "border-[#262c3d] bg-[#161922] text-slate-400 hover:border-slate-500 hover:text-slate-200"
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-6">
        {items.map((item) => {
          const selected = item.id === activeItem?.id;
          return (
            <div
              key={item.id}
              id={`${panelBaseId}-panel-${item.id}`}
              role="tabpanel"
              aria-labelledby={`${panelBaseId}-tab-${item.id}`}
              hidden={!selected}
              className="space-y-4 break-words"
            >
              {item.id === instagramGuideId ? (
                instagramManualNode
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5 border-b border-[#262c3d] pb-3">
                    <h3 className="text-sm font-bold text-slate-100">{item.title}</h3>
                    {item.summary && (
                      <p className="text-xs leading-relaxed text-slate-400">{item.summary}</p>
                    )}
                  </div>

                  {item.steps && item.steps.length > 0 && (
                    <ol className="space-y-2.5 text-xs leading-relaxed text-slate-200">
                      {item.steps.map((step, stepIdx) => (
                        <li
                          key={stepIdx}
                          className="flex items-start gap-2.5 rounded-xl border border-[#262c3d] bg-[#0d0f17]/80 p-3"
                        >
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-[11px] font-bold text-emerald-300">
                            {stepIdx + 1}
                          </span>
                          <span className="min-w-0 flex-1 break-words">{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}

                  {item.tip && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-100">
                      💡 {item.tip}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.consoleUrl && (
                      <a
                        href={item.consoleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        🔑 {item.consoleLabel ?? "공식 콘솔 바로가기"} ↗
                      </a>
                    )}
                    {item.fullGuideUrl && (
                      <a
                        href={item.fullGuideUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#262c3d] bg-[#0d0f17] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 hover:bg-[#1b2030] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
                      >
                        📖 상세 스크린샷 매뉴얼 열기 ↗
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
