"use client";

// 프로그램 기능 사전 — AGY 1안 「UI사전 통일 2단 라이트」(주인님 확정 2026-12-16 19:28).
// 명세: D:/PDS/_tmp/AGY-CLASSDESIGN-FEATDICT-LIGHT-1OPT-SPEC-20261216/SPEC.md
// 이 화면은 색을 #값으로 직접 쓴다. 체험·맞춤 명령·AI 질문 컴포넌트는 tailwind.config.ts 의 색 연결로 밝게 맞춘다.
// 저작권 귀속: BUYLIFE.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Copy, Check, Menu, X, Star } from "lucide-react";

import { AIMASTER_CLASS, type FeatureItem, type FeatureProblem, type ScenesMap } from "@/lib/feature-dict";
import { APP_VERSION } from "@/lib/version";
import { CLASS_URL, MAIN_SITE_URL } from "@/lib/site";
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

const OTHER_CLASS_LINKS = [
  { href: "https://class-vibe-terms.buylife.xyz/", label: "📚 바이브코딩 용어 바이블" },
  { href: "https://class-claude-code.buylife.xyz/", label: "🤖 Claude Code 바이블" },
  { href: "https://class-codex.buylife.xyz/", label: "💻 Codex 바이블" },
  { href: "https://class-feature-dict.buylife.xyz/", label: "🧩 바이브코딩 프로그램 바이블", cur: true },
  { href: "https://class-ui-dict.buylife.xyz/", label: "🎨 바이브코딩 디자인/UI 바이블" },
  { href: "https://class-design-style.buylife.xyz/", label: "🖌️ 바이브코딩 디자인 스타일 바이블" },
  { href: "https://class-code-anim.buylife.xyz/", label: "✨ 바이브코딩 애니메이션 바이블" },
  { href: "https://class-video-order.buylife.xyz/", label: "🎬 바이브코딩 영상편집 바이블" },
  { href: "https://class-video-effects.buylife.xyz/", label: "🎞️ 바이브코딩 영상효과 바이블" },
  { href: "https://class-motion-order.buylife.xyz/", label: "🌀 바이브코딩 모션그래픽 바이블" },
  { href: "https://class-3d-order.buylife.xyz/", label: "🧊 바이브코딩 3D 바이블" },
  { href: "https://class-workflows.buylife.xyz/", label: "⚡ 바이브코딩 업무자동화 바이블" },
  { href: "https://class-work-tools.buylife.xyz/", label: "🛠️ 바이브코딩 업무 도구 바이블" },
  { href: "https://class-biz-prompts.buylife.xyz/", label: "📱 업종별 디바이스 목업 바이블" },
];

function getCategoryEmoji(cat: string): string {
  if (!cat) return "🗂️";
  if (cat.includes("회원") || cat.includes("로그인") || cat.includes("인증") || cat.includes("권한")) return "🔐";
  if (cat.includes("결제") || cat.includes("주문") || cat.includes("정산") || cat.includes("구독")) return "💳";
  if (cat.includes("예약") || cat.includes("일정") || cat.includes("캘린더")) return "📅";
  if (cat.includes("알림") || cat.includes("문자") || cat.includes("메일") || cat.includes("채팅")) return "🔔";
  if (cat.includes("검색") || cat.includes("필터") || cat.includes("정렬")) return "🔍";
  if (cat.includes("파일") || cat.includes("이미지") || cat.includes("업로드") || cat.includes("문서")) return "📁";
  if (cat.includes("표") || cat.includes("데이터") || cat.includes("엑셀") || cat.includes("통계") || cat.includes("차트")) return "📊";
  if (cat.includes("AI") || cat.includes("자동") || cat.includes("봇")) return "🤖";
  if (cat.includes("보안") || cat.includes("안전") || cat.includes("오류") || cat.includes("방지")) return "🛡️";
  if (cat.includes("성능") || cat.includes("속도") || cat.includes("캐시")) return "⚡";
  if (cat.includes("게시") || cat.includes("댓글") || cat.includes("콘텐츠")) return "📝";
  if (cat.includes("관리") || cat.includes("운영") || cat.includes("설정")) return "⚙️";
  if (cat.includes("연동") || cat.includes("API") || cat.includes("공유")) return "🔗";
  if (cat.includes("화면") || cat.includes("UI") || cat.includes("디자인") || cat.includes("모바일")) return "🎨";
  return "🧩";
}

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
    <nav aria-label={`${AIMASTER_CLASS.title} 메뉴`} className="flex h-full flex-col overflow-y-auto bg-[#FFFDF9]">
      <div className="shrink-0 border-b border-[#EFECE4] px-3.5 pb-3.5 pt-4">
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#D97706] to-[#B45309] text-[18px] text-white shadow-sm"
          >
            🧩
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-1.5">
              <p className="flex flex-col text-[14.5px] font-extrabold leading-[1.25] tracking-tight text-[#1C1917] [word-break:keep-all]">
                {AIMASTER_CLASS.titleLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </p>
              <span className="shrink-0 rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#92400E]">
                {APP_VERSION}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-[#E7E1D6] bg-[#F3EFE6] p-2.5">
          <p className="px-1 pb-1.5 text-[11px] font-extrabold text-[#78716C]">다른 AI Class 프로그램</p>
          <a
            href={CLASS_URL}
            className="mb-1.5 flex items-center gap-1.5 rounded-lg border border-[#E7E1D6] bg-[#FFFDF9] px-2.5 py-1.5 text-[12px] font-bold text-[#1C1917] transition hover:border-[#D97706] hover:bg-[#FEF3C7] hover:text-[#92400E]"
          >
            ← AI Class 전체 목록
          </a>
          <div className="flex max-h-[156px] flex-col gap-0.5 overflow-y-auto pr-0.5">
            {OTHER_CLASS_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`truncate rounded-md px-2 py-1 text-[12px] transition ${
                  item.cur
                    ? "bg-[#FEF3C7] font-extrabold text-[#92400E]"
                    : "font-semibold text-[#44403C] hover:bg-[#FFFDF9] hover:text-[#92400E]"
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="shrink-0 space-y-1 border-b border-[#EFECE4] px-3 py-2.5">
        {(
          [
            ["problem", "🔎 문제로 찾기", null],
            ["all", "🗂️ 전체 기능 둘러보기", items.length],
            ["fav", "⭐ 즐겨찾기", favorites.length],
          ] as const
        ).map(([key, label, badge]) => (
          <button
            key={key}
            type="button"
            onClick={() => pickView(key)}
            aria-current={view === key ? "true" : undefined}
            className={`flex min-h-10 w-full items-center justify-between rounded-[9px] border px-3 text-left text-[13.5px] transition ${
              view === key
                ? "border-[#FDE68A] bg-[#FEF3C7] font-extrabold text-[#92400E]"
                : "border-transparent font-semibold text-[#44403C] hover:bg-[#F5F1E8] hover:text-[#1C1917]"
            }`}
          >
            <span>{label}</span>
            {badge !== null ? (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${view === key ? "bg-[#B45309]/15 text-[#92400E]" : "bg-[#78716C]/10 text-[#78716C]"}`}>
                {badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-initial overflow-y-auto px-3 py-2.5">
        <p className="px-2 pb-1.5 text-[11px] font-extrabold text-[#78716C]">분류 {categories.length}</p>
        {["", ...categories].map((c) => (
          <button
            key={c || "_all"}
            type="button"
            onClick={() => pickCategory(c)}
            aria-current={category === c ? "true" : undefined}
            className={`flex min-h-9 w-full items-center justify-between rounded-[9px] border px-2.5 text-left text-[13px] transition ${
              category === c
                ? "border-[#FDE68A] bg-[#FEF3C7] font-extrabold text-[#92400E]"
                : "border-transparent font-semibold text-[#44403C] hover:bg-[#F5F1E8] hover:text-[#1C1917]"
            }`}
          >
            <span className="truncate">
              <span className="mr-1.5" aria-hidden="true">{getCategoryEmoji(c)}</span>
              {c || "전체"}
            </span>
            <span className={`ml-1 shrink-0 text-[11px] font-bold ${category === c ? "text-[#92400E]" : "text-[#78716C]"}`}>
              {c ? countByCategory.get(c) ?? 0 : items.length}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-2 shrink-0 border-t border-[#EFECE4] px-3.5 pb-4 pt-3">
        <div className="rounded-xl border border-[#E7E1D6] bg-[#FAF7F2] p-3">
          <p className="text-[11px] font-bold text-[#78716C]">로그인 계정</p>
          <p className="mt-0.5 truncate text-[12.5px] font-extrabold text-[#1C1917]" title={userEmail}>
            {userEmail}
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-2.5 flex min-h-8 w-full items-center justify-center gap-1 rounded-lg border border-[#E7E1D6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#57534E] transition hover:border-[#D97706] hover:text-[#92400E]"
          >
            ↪ 로그아웃
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] md:flex">
      {/* 데스크톱: 왼쪽 고정 사이드바 */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-[#E7E1D6] bg-[#FFFDF9] md:block">{sidebar}</aside>

      {/* 모바일: 위쪽 고정 바 + ☰ 서랍 */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E7E1D6] bg-[#FFFDF9] px-4 md:hidden">
        <p className="flex items-center gap-2 text-sm font-extrabold text-[#1C1917]">
          <span aria-hidden="true">🧩</span>
          {AIMASTER_CLASS.title}
          <span className="rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#92400E]">{APP_VERSION}</span>
        </p>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="메뉴 열기"
          aria-expanded={drawerOpen}
          className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[#1C1917] hover:bg-[#F5F1E8]"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" aria-label="메뉴 닫기" onClick={() => closeDrawer()} className="absolute inset-0 bg-[#1C1917]/35" />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${AIMASTER_CLASS.title} 메뉴`}
            className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-[#FFFDF9] shadow-xl"
          >
            <button
              type="button"
              onClick={() => closeDrawer()}
              aria-label="메뉴 닫기"
              className="absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-[10px] text-[#57534E] hover:bg-[#F5F1E8]"
            >
              <X size={20} aria-hidden="true" />
            </button>
            {sidebar}
          </div>
        </div>
      ) : null}

      {/* 오른쪽 본문 */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-8 sm:px-6 md:pt-10">
          <section className="mx-auto max-w-4xl rounded-2xl border border-[#E7E1D6] bg-gradient-to-br from-[#FFFDF9] to-[#FBF5E8] px-6 py-7 text-center">
            <p className="mb-2.5 inline-block rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E]">
              {AIMASTER_CLASS.brand}
            </p>
            <h1 className="whitespace-nowrap text-[clamp(1rem,4.2vw,2.5rem)] md:text-[min(2.5rem,calc((100vw-340px)/19))] font-black leading-tight tracking-tight text-[#1C1917]">
              내가 원하는 프로그램 기능 구현 요청하기
            </h1>
            <p className="mx-auto mt-3 max-w-2xl break-keep text-[15.5px] leading-7 text-[#57534E]">{AIMASTER_CLASS.tagline}</p>

            <label className="mx-auto mt-6 flex w-full max-w-2xl items-center gap-2 rounded-[10px] border-[1.5px] border-[#D6CFC2] bg-[#FFFFFF] py-1.5 pl-4 pr-1.5 focus-within:border-[#D97706]">
              <Search size={18} aria-hidden="true" className="shrink-0 text-[#78716C]" />
              <span className="sr-only">기능 검색</span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="예) 신청을 두 번 눌렀어요"
                className="min-h-9 min-w-0 flex-1 bg-transparent text-sm text-[#1C1917] outline-none placeholder:text-[#A8A29E]"
              />
              <button
                type="button"
                onClick={() => document.getElementById("feature-list")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="min-h-9 shrink-0 rounded-[9px] bg-gradient-to-br from-[#D97706] to-[#B45309] px-4 text-sm font-bold text-[#FFFDF9] hover:brightness-105"
              >
                검색
              </button>
            </label>

            {problems.length ? (
              <div id="problem-chips" className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-2" aria-label="자주 찾는 문제">
                <span className="text-xs font-bold text-[#78716C]">자주 찾는 예시</span>
                {problems.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setProblemKey((cur) => (cur === p.key ? "" : p.key))}
                    aria-pressed={problemKey === p.key}
                    className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition ${
                      problemKey === p.key
                        ? "border-[#B45309] bg-[#B45309] text-[#FFFDF9]"
                        : "border-[#E7E1D6] bg-[#FFFDF9] text-[#57534E] hover:border-[#D97706] hover:text-[#92400E]"
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section id="feature-list" className="mt-8 scroll-mt-20">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E1D6] pb-3">
              <p className="text-sm font-extrabold text-[#1C1917]">
                {view === "fav" ? `⭐ 즐겨찾기${category ? ` · ${category}` : ""}` : category ? `${getCategoryEmoji(category)} ${category}` : "🗂️ 전체 기능"}
              </p>
              <p className="text-sm font-semibold text-[#78716C]" aria-live="polite">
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
                      className="flex min-w-0 scroll-mt-20 flex-col rounded-[14px] border border-[#E7E1D6] bg-[#FFFFFF] p-5 transition hover:border-[#D97706] hover:shadow-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="rounded-md border border-[#FDE68A] bg-[#FEF3C7] px-2 py-0.5 text-[11.5px] font-bold text-[#92400E]">
                          {getCategoryEmoji(item.category)} {item.category}
                        </p>
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] font-semibold text-[#A8A29E]">{item.id}</span>
                          <button
                            type="button"
                            onClick={() => toggleFavorite(item.id)}
                            aria-pressed={favoriteSet.has(item.id)}
                            aria-label={favoriteSet.has(item.id) ? `${item.name} 즐겨찾기 해제` : `${item.name} 즐겨찾기 추가`}
                            title={favoriteSet.has(item.id) ? "즐겨찾기 해제" : "즐겨찾기 추가"}
                            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-[10px] transition hover:bg-[#FAF7F2]"
                          >
                            <Star
                              size={18}
                              aria-hidden="true"
                              className={favoriteSet.has(item.id) ? "fill-[#D97706] text-[#D97706]" : "text-[#D6CFC2]"}
                            />
                          </button>
                        </div>
                      </div>
                      <h3 className="mt-2 text-lg font-extrabold text-[#1C1917]">{item.name}</h3>
                      <p className="text-xs text-[#78716C]">{item.english}</p>

                      <p className="mt-3 text-sm font-bold text-[#1C1917]">“{item.problem}”</p>
                      <p className="mt-2 text-sm leading-6 text-[#57534E]">{item.description}</p>

                      {item.fields.length ? (
                        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="정할 항목">
                          {item.fields.map((f) => (
                            <span key={f} className="rounded-full border border-[#EFECE4] bg-[#FAF7F2] px-2.5 py-0.5 text-xs text-[#57534E]">
                              {f}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {isOpen ? (
                        <div className="mt-3 space-y-3 border-t border-[#EFECE4] pt-3">
                          {Sim ? <Sim /> : scene ? <DemoStage scene={scene} /> : null}
                          <OrderCustomizer item={item} entry={scenes[item.id]} />
                          <div id={`ask-${item.id}`} className="scroll-mt-20">
                            <AskAi id={item.id} name={item.name} />
                          </div>
                          {scenes[item.id]?.relatedIds?.length ? (
                            <div aria-label="함께 쓰면 좋은 기능">
                              <p className="mb-1.5 text-xs text-[#78716C]">함께 쓰면 좋은 기능</p>
                              <div className="flex flex-wrap gap-1.5">
                                {scenes[item.id].relatedIds
                                  .filter((rid) => nameById.has(rid))
                                  .map((rid) => (
                                    <button
                                      key={rid}
                                      type="button"
                                      onClick={() => goTo(rid)}
                                      className="min-h-8 rounded-full border border-[#E7E1D6] bg-[#FAF7F2] px-2.5 text-xs text-[#57534E] transition hover:border-[#D97706] hover:text-[#92400E]"
                                    >
                                      {nameById.get(rid)} <span className="text-[#A8A29E]">{rid}</span>
                                    </button>
                                  ))}
                              </div>
                            </div>
                          ) : null}
                          <p className="text-xs leading-6 text-[#57534E]">
                            <span className="text-[#78716C]">확인 방법 · </span>
                            {item.example}
                          </p>
                          {item.more.length ? (
                            <ul className="list-disc space-y-1 pl-4 text-xs leading-6 text-[#57534E]">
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
                          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-gradient-to-br from-[#D97706] to-[#B45309] px-3 py-2 text-sm font-bold text-[#FFFDF9] transition hover:brightness-105"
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
                          className="min-h-11 rounded-[10px] border border-[#E7E1D6] bg-[#FFFDF9] px-3 py-2 text-sm font-bold text-[#1C1917] transition hover:border-[#D97706] hover:text-[#92400E]"
                        >
                          {isOpen ? "접기" : Sim || scene ? "기능확인" : "더 보기"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="py-16 text-center text-[#78716C]">
                {view === "fav" && !favorites.length
                  ? "아직 즐겨찾기한 기능이 없습니다. 카드 오른쪽 위 ☆를 누르면 여기에 모입니다."
                  : "검색 조건에 맞는 기능이 없습니다."}
              </p>
            )}

            <p className="mt-10 text-center text-xs text-[#A8A29E]">
              © {new Date().getFullYear()} {AIMASTER_CLASS.owner} · {AIMASTER_CLASS.brand}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
