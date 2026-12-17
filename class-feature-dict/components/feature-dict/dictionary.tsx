"use client";

// 프로그램 기능 사전 — AGY 1안 「UI사전 통일 2단 라이트」(주인님 확정 2026-12-16 19:28).
// 명세: D:/PDS/_tmp/AGY-CLASSDESIGN-FEATDICT-LIGHT-1OPT-SPEC-20261216/SPEC.md
// 이 화면은 색을 #값으로 직접 쓴다. 체험·맞춤 명령·AI 질문 컴포넌트는 tailwind.config.ts 의 색 연결로 밝게 맞춘다.
// 저작권 귀속: BUYLIFE.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Copy, Check, Menu, X, Star } from "lucide-react";

import { AIMASTER_CLASS, type FeatureItem, type FeatureProblem, type ScenesMap } from "@/lib/feature-dict";
import { APP_VERSION } from "@/lib/version";
import { CLASS_URL, MAIN_SITE_URL, PROGRAMS_URL } from "@/lib/site";
import { featureIdFromHash } from "@/lib/returnState";
import { favoritesStorageKey, parseFavorites } from "@/lib/favorites";
import { createClient } from "@/lib/supabase/client";
import DemoStage from "./demo-stage";
import OrderCustomizer from "./order-customizer";
import AskAi from "./ask-ai";
import { getSimulation } from "./simulations";

function buildOrder(item: FeatureItem): string {
  const lines = [
    `# 명령 프롬프트 — ${item.name} (${item.english})`,
    "",
    `문제: ${item.problem}`,
    `원하는 기능: ${item.description}`,
    "",
    "정할 항목:",
    ...item.fields.map((f) => `- ${f}: (여기에 적어 주세요)`),
    "",
    "참고 예시:",
    ...item.more.map((m) => `- ${m}`),
    "",
    `확인 방법: ${item.example}`,
  ];
  return lines.join("\n");
}

type View = "problem" | "all" | "fav";

export default function FeatureDictionary({
  items,
  categories,
  problems,
  scenes,
  userEmail,
  favoritesOwnerId = null,
  initialFeatureId = null,
}: {
  items: FeatureItem[];
  categories: string[];
  problems: FeatureProblem[];
  scenes: ScenesMap;
  userEmail: string;
  /** 서버 세션이 확인한 회원 id. 즐겨찾기 저장 칸을 회원마다 나누는 데만 쓴다. */
  favoritesOwnerId?: string | null;
  initialFeatureId?: string | null;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [problemKey, setProblemKey] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string>("");
  const [jumpTo, setJumpTo] = useState<string>("");
  const [view, setView] = useState<View>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const nameById = useMemo(() => new Map(items.map((i) => [i.id, i.name])), [items]);
  const countByCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return m;
  }, [items]);

  // 즐겨찾기: 이 회원 전용 칸에서만 읽고 쓴다(알려진 기능 번호만). 새 회원은 빈 목록으로 시작한다.
  // 회원 id가 없으면 저장하지 않고 이번 화면에서만 유지한다. 예전 공용 칸(v1)은 건드리지 않는다.
  const favoritesKey = useMemo(() => favoritesStorageKey(favoritesOwnerId), [favoritesOwnerId]);
  const knownIds = useMemo(() => new Set(items.map((i) => i.id)), [items]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favLoadedFor, setFavLoadedFor] = useState<string | null>(null);
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = favoritesKey ? window.localStorage.getItem(favoritesKey) : null;
    } catch {
      raw = null;
    }
    setFavorites(parseFavorites(raw, knownIds));
    setFavLoadedFor(favoritesKey);
  }, [favoritesKey, knownIds]);
  useEffect(() => {
    if (!favoritesKey || favLoadedFor !== favoritesKey) return;
    try {
      window.localStorage.setItem(favoritesKey, JSON.stringify(favorites));
    } catch {
      // 저장 공간을 쓸 수 없는 브라우저면 이번 화면에서만 유지한다.
    }
  }, [favorites, favoritesKey, favLoadedFor]);
  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  function toggleFavorite(id: string) {
    setFavorites((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  // 대상 카드를 펼친 뒤 그 자리로 이동한다(연관 기능 바로가기·로그인 복귀 공용).
  const openCard = useCallback((id: string) => {
    setExpanded((cur) => ({ ...cur, [id]: true }));
    setJumpTo(`feat-${id}`);
  }, []);
  function goTo(id: string) {
    setQuery("");
    setCategory("");
    setProblemKey("");
    setView("all");
    openCard(id);
  }
  useEffect(() => {
    if (!jumpTo) return;
    const el = document.getElementById(jumpTo);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setJumpTo("");
  }, [jumpTo, expanded]);

  // 처음 열릴 때 ?f=F-### 또는 #feat-F-### 가 알려진 기능이면 그 카드를 펼쳐 그 자리로 이동한다(로그인 왕복 복귀).
  useEffect(() => {
    const id = initialFeatureId ?? featureIdFromHash(window.location.hash);
    if (id && nameById.has(id)) openCard(id);
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeProblem = problems.find((p) => p.key === problemKey) ?? null;

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("ko");
    const problemIds = activeProblem ? new Set(activeProblem.ids.map((id) => id.toUpperCase())) : null;
    return items.filter((item) => {
      if (view === "fav" && !favoriteSet.has(item.id)) return false;
      if (category && item.category !== category) return false;
      if (problemIds && !problemIds.has(item.id.toUpperCase())) return false;
      if (!normalized) return true;
      const haystack = [
        item.id,
        item.name,
        item.english,
        item.category,
        item.problem,
        item.description,
        item.example,
        ...item.searchTerms,
      ]
        .join(" ")
        .toLocaleLowerCase("ko");
      return haystack.includes(normalized);
    });
  }, [items, query, category, activeProblem, view, favoriteSet]);

  async function copyOrder(item: FeatureItem) {
    try {
      const text = scenes[item.id]?.basePrompt ?? buildOrder(item);
      await navigator.clipboard.writeText(text);
      setCopied(item.id);
      window.setTimeout(() => setCopied((cur) => (cur === item.id ? "" : cur)), 1600);
    } catch {
      setCopied("");
    }
  }

  // 모바일 서랍: Esc 로 닫고 ☰ 로 포커스를 돌려준다. 열려 있는 동안 저장공간 위젯을 숨긴다(위젯은 <html> 의 data-hide-attr 속성만 감시).
  // returnFocus=false: 데스크톱 폭으로 바뀌어 닫을 때(☰ 가 숨겨져 포커스를 줄 수 없음).
  const closeDrawer = useCallback((returnFocus = true) => {
    setDrawerOpen(false);
    if (returnFocus) window.setTimeout(() => menuButtonRef.current?.focus(), 0);
  }, []);
  useEffect(() => {
    if (!drawerOpen) return;
    document.documentElement.setAttribute("data-aimaster-storage-hide", "");
    const focusables = () =>
      Array.from(drawerRef.current?.querySelectorAll<HTMLElement>("a[href],button:not([disabled])") ?? []).filter(
        (el) => el.offsetParent !== null,
      );
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeDrawer();
        return;
      }
      // aria-modal 서랍: Tab·Shift+Tab 이 서랍 밖(배경)으로 빠지지 않게 처음↔끝을 잇는다.
      if (e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = !!active && !!drawerRef.current?.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    // 서랍이 열린 채 데스크톱 폭(768px 이상)이 되면 서랍을 닫아 위젯 숨김도 함께 푼다.
    const desktop = window.matchMedia("(min-width: 768px)");
    const onWide = () => {
      if (desktop.matches) closeDrawer(false);
    };
    onWide();
    desktop.addEventListener("change", onWide);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onWide);
      document.documentElement.removeAttribute("data-aimaster-storage-hide");
    };
  }, [drawerOpen, closeDrawer]);

  function pickView(next: View) {
    setView(next);
    if (drawerOpen) closeDrawer();
    if (next === "problem") {
      document.getElementById("problem-chips")?.scrollIntoView({ behavior: "smooth", block: "center" });
      searchRef.current?.focus({ preventScroll: true });
    } else {
      // 전체 둘러보기·즐겨찾기: 검색·분류·예시 거름을 풀고 목록 맨 위로 간다.
      setQuery("");
      setCategory("");
      setProblemKey("");
      document.getElementById("feature-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function pickCategory(next: string) {
    setCategory(next);
    if (drawerOpen) closeDrawer();
  }

  async function signOut() {
    try {
      await createClient().auth.signOut({ scope: "local" });
    } finally {
      window.location.href = MAIN_SITE_URL;
    }
  }

  const sidebar = (
    <nav aria-label={`${AIMASTER_CLASS.title} 메뉴`} className="flex h-full flex-col">
      <div className="shrink-0 border-b border-[#e2e8f0] px-5 pb-4 pt-5">
        <p className="flex flex-col items-start gap-1.5 whitespace-nowrap text-2xl font-bold tracking-tight text-[#0f172a]">
          <span className="flex flex-col leading-tight">
            {AIMASTER_CLASS.titleLines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </span>
          <span className="rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] font-semibold text-[#2563eb]">{APP_VERSION}</span>
        </p>
        <a href={CLASS_URL} className="mt-3 block text-sm font-semibold text-[#2563eb] hover:text-[#1d4ed8]">
          ← AI Class 보기
        </a>
        <a href={PROGRAMS_URL} className="mt-1.5 block text-sm text-[#64748b] hover:text-[#0f172a]">
          ← 다른 프로그램 보기
        </a>
      </div>

      <div className="shrink-0 space-y-1 border-b border-[#e2e8f0] px-3 py-3">
        {(
          [
            ["problem", "🔎 문제로 찾기", null],
            ["all", "▦ 전체 기능 둘러보기", items.length],
            ["fav", "⭐ 즐겨찾기", favorites.length],
          ] as const
        ).map(([key, label, badge]) => (
          <button
            key={key}
            type="button"
            onClick={() => pickView(key)}
            aria-current={view === key ? "true" : undefined}
            className={`flex min-h-11 w-full items-center justify-between rounded-[10px] px-3 text-left text-sm transition ${
              view === key ? "bg-[#eff6ff] font-bold text-[#2563eb]" : "text-[#475569] hover:bg-[#f8fafc]"
            }`}
          >
            <span>{label}</span>
            {badge !== null ? <span className="text-xs text-[#94a3b8]">{badge}</span> : null}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <p className="px-3 pb-2 text-xs font-semibold text-[#94a3b8]">분류 {categories.length}</p>
        {["", ...categories].map((c) => (
          <button
            key={c || "_all"}
            type="button"
            onClick={() => pickCategory(c)}
            aria-current={category === c ? "true" : undefined}
            className={`flex min-h-10 w-full items-center justify-between rounded-[10px] px-3 text-left text-sm transition ${
              category === c ? "bg-[#eff6ff] font-bold text-[#2563eb]" : "text-[#475569] hover:bg-[#f8fafc]"
            }`}
          >
            <span>{c || "전체"}</span>
            <span className="text-xs text-[#94a3b8]">{c ? countByCategory.get(c) ?? 0 : items.length}</span>
          </button>
        ))}
      </div>

      <div className="shrink-0 border-t border-[#e2e8f0] px-5 pb-14 pt-3">
        <p className="truncate text-xs text-[#64748b]" title={userEmail}>
          {userEmail}
        </p>
        <button type="button" onClick={signOut} className="mt-1 min-h-9 text-sm text-[#475569] hover:text-[#0f172a]">
          로그아웃
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#0f172a] md:flex">
      {/* 데스크톱: 왼쪽 고정 사이드바 */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-r border-[#e2e8f0] bg-[#ffffff] md:block">{sidebar}</aside>

      {/* 모바일: 위쪽 고정 바 + ☰ 서랍 */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#e2e8f0] bg-[#ffffff] px-4 md:hidden">
        <p className="flex items-center gap-2 text-sm font-bold">
          {AIMASTER_CLASS.title}
          <span className="rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] font-semibold text-[#2563eb]">{APP_VERSION}</span>
        </p>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="메뉴 열기"
          aria-expanded={drawerOpen}
          className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[#0f172a] hover:bg-[#f8fafc]"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" aria-label="메뉴 닫기" onClick={() => closeDrawer()} className="absolute inset-0 bg-[#0f172a]/30" />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${AIMASTER_CLASS.title} 메뉴`}
            className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-[#ffffff] shadow-xl"
          >
            <button
              type="button"
              onClick={() => closeDrawer()}
              aria-label="메뉴 닫기"
              className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-[10px] text-[#475569] hover:bg-[#f8fafc]"
            >
              <X size={20} aria-hidden="true" />
            </button>
            {sidebar}
          </div>
        </div>
      ) : null}

      {/* 오른쪽 본문 */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-8 sm:px-6 md:pt-12">
          <section className="mx-auto max-w-4xl text-center">
            <p className="mb-3 inline-block rounded-full bg-[#eff6ff] px-3 py-1 text-xs font-semibold text-[#2563eb]">
              {AIMASTER_CLASS.brand}
            </p>
            <h1 className="whitespace-nowrap text-[clamp(1rem,4.6vw,3rem)] md:text-[min(3rem,calc((100vw-300px)/19))] font-black leading-tight tracking-tight">
              내가 원하는 프로그램 기능 구현 요청하기
            </h1>
            <p className="mx-auto mt-4 max-w-2xl break-keep text-base leading-7 text-[#475569]">{AIMASTER_CLASS.tagline}</p>

            <label className="mx-auto mt-8 flex w-full max-w-2xl items-center gap-2 rounded-[10px] border-[1.5px] border-[#cbd5e1] bg-[#ffffff] py-1.5 pl-4 pr-1.5 focus-within:border-[#2563eb]">
              <Search size={18} aria-hidden="true" className="shrink-0 text-[#94a3b8]" />
              <span className="sr-only">기능 검색</span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="예) 신청을 두 번 눌렀어요"
                className="min-h-9 min-w-0 flex-1 bg-transparent text-sm text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
              />
              <button
                type="button"
                onClick={() => document.getElementById("feature-list")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="min-h-9 shrink-0 rounded-[10px] bg-[#2563eb] px-4 text-sm font-semibold text-[#ffffff] hover:bg-[#1d4ed8]"
              >
                검색
              </button>
            </label>

            {problems.length ? (
              <div id="problem-chips" className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-2" aria-label="자주 찾는 문제">
                <span className="text-sm text-[#64748b]">자주 찾는 예시</span>
                {problems.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setProblemKey((cur) => (cur === p.key ? "" : p.key))}
                    aria-pressed={problemKey === p.key}
                    className={`min-h-9 rounded-full border px-3 text-xs transition ${
                      problemKey === p.key
                        ? "border-[#2563eb] bg-[#2563eb] text-[#ffffff]"
                        : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:border-[#2563eb]"
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section id="feature-list" className="mt-10 scroll-mt-20">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0] pb-3">
              <p className="text-sm font-semibold text-[#0f172a]">
                {view === "fav" ? `즐겨찾기${category ? ` · ${category}` : ""}` : category || "전체 기능"}
              </p>
              <p className="text-sm text-[#64748b]" aria-live="polite">
                {filtered.length}개 기능
              </p>
            </div>

            {filtered.length ? (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((item) => {
                  const isOpen = !!expanded[item.id];
                  const scene = scenes[item.id]?.scene ?? null;
                  const Sim = getSimulation(item.id);
                  return (
                    <article
                      key={item.id}
                      id={`feat-${item.id}`}
                      className="flex min-w-0 scroll-mt-20 flex-col rounded-[14px] border border-[#e2e8f0] bg-[#ffffff] p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#2563eb]">{item.category}</p>
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-[#94a3b8]">{item.id}</span>
                          <button
                            type="button"
                            onClick={() => toggleFavorite(item.id)}
                            aria-pressed={favoriteSet.has(item.id)}
                            aria-label={favoriteSet.has(item.id) ? `${item.name} 즐겨찾기 해제` : `${item.name} 즐겨찾기 추가`}
                            title={favoriteSet.has(item.id) ? "즐겨찾기 해제" : "즐겨찾기 추가"}
                            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-[10px] transition hover:bg-[#f8fafc]"
                          >
                            <Star
                              size={18}
                              aria-hidden="true"
                              className={favoriteSet.has(item.id) ? "fill-[#f59e0b] text-[#f59e0b]" : "text-[#cbd5e1]"}
                            />
                          </button>
                        </div>
                      </div>
                      <h3 className="mt-1 text-lg font-bold text-[#0f172a]">{item.name}</h3>
                      <p className="text-xs text-[#64748b]">{item.english}</p>

                      <p className="mt-3 text-sm font-semibold text-[#0f172a]">“{item.problem}”</p>
                      <p className="mt-2 text-sm leading-6 text-[#475569]">{item.description}</p>

                      {item.fields.length ? (
                        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="정할 항목">
                          {item.fields.map((f) => (
                            <span key={f} className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-xs text-[#475569]">
                              {f}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {isOpen ? (
                        <div className="mt-3 space-y-3 border-t border-[#e2e8f0] pt-3">
                          {Sim ? <Sim /> : scene ? <DemoStage scene={scene} /> : null}
                          <OrderCustomizer item={item} entry={scenes[item.id]} />
                          <div id={`ask-${item.id}`} className="scroll-mt-20">
                            <AskAi id={item.id} name={item.name} />
                          </div>
                          {scenes[item.id]?.relatedIds?.length ? (
                            <div aria-label="함께 쓰면 좋은 기능">
                              <p className="mb-1.5 text-xs text-[#64748b]">함께 쓰면 좋은 기능</p>
                              <div className="flex flex-wrap gap-1.5">
                                {scenes[item.id].relatedIds
                                  .filter((rid) => nameById.has(rid))
                                  .map((rid) => (
                                    <button
                                      key={rid}
                                      type="button"
                                      onClick={() => goTo(rid)}
                                      className="min-h-8 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs text-[#475569] transition hover:border-[#2563eb] hover:text-[#2563eb]"
                                    >
                                      {nameById.get(rid)} <span className="text-[#94a3b8]">{rid}</span>
                                    </button>
                                  ))}
                              </div>
                            </div>
                          ) : null}
                          <p className="text-xs leading-6 text-[#475569]">
                            <span className="text-[#64748b]">확인 방법 · </span>
                            {item.example}
                          </p>
                          {item.more.length ? (
                            <ul className="list-disc space-y-1 pl-4 text-xs leading-6 text-[#475569]">
                              {item.more.map((m, i) => (
                                <li key={i}>{m}</li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="mt-4 flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => copyOrder(item)}
                          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[#2563eb] px-3 py-2 text-sm font-semibold text-[#ffffff] transition hover:bg-[#1d4ed8]"
                        >
                          {copied === item.id ? (
                            <>
                              <Check size={15} aria-hidden="true" /> 복사됨
                            </>
                          ) : (
                            <>
                              <Copy size={15} aria-hidden="true" /> 명령 프롬프트 복사
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpanded((cur) => ({ ...cur, [item.id]: !cur[item.id] }))}
                          aria-expanded={isOpen}
                          className="min-h-11 rounded-[10px] border border-[#cbd5e1] bg-[#ffffff] px-3 py-2 text-sm text-[#0f172a] transition hover:bg-[#f8fafc]"
                        >
                          {isOpen ? "접기" : Sim || scene ? "기능확인" : "더 보기"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="py-16 text-center text-[#64748b]">
                {view === "fav" && !favorites.length
                  ? "아직 즐겨찾기한 기능이 없습니다. 카드 오른쪽 위 ☆를 누르면 여기에 모입니다."
                  : "검색 조건에 맞는 기능이 없습니다."}
              </p>
            )}

            <p className="mt-10 text-center text-xs text-[#94a3b8]">
              © {new Date().getFullYear()} {AIMASTER_CLASS.owner} · {AIMASTER_CLASS.brand}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
