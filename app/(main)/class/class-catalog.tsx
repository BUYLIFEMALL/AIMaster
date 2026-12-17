"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GraduationCap, Search, Settings2 } from "lucide-react";
import ProgramCard from "@/components/programs/ProgramCard";
import { FAVORITES_EVENT, readFavorites } from "@/lib/favorites/client";
import type { ClassLayout } from "@/lib/class/catalog";
import type { Program } from "@/types/database.types";

// 정렬 — 메인 프로그램(/programs) 목록과 같은 이름(2026-12-16 주인님 지시)
const SORT_OPTIONS = [
  { value: "default", label: "기본순" },
  { value: "newest", label: "최신순" },
  { value: "likes", label: "좋아요" },
  { value: "bookmarks", label: "북마크순" },
] as const;
type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export interface ClassCatalogItem {
  program: Program;
  categoryId: string | null;
  hasAccess: boolean;
  liked: boolean;
}

interface ClassCatalogProps {
  layout: ClassLayout;
  items: ClassCatalogItem[];
  isAdmin: boolean;
  loggedIn: boolean;
}

export default function ClassCatalog({
  layout,
  items,
  isAdmin,
  loggedIn,
}: ClassCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("default");
  // 북마크(즐겨찾기 ☆)는 카드와 같은 공용 저장소를 읽는다 — 카드에서 누르면 바로 다시 정렬
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setFavorites(readFavorites());
    sync();
    window.addEventListener(FAVORITES_EVENT, sync);
    return () => window.removeEventListener(FAVORITES_EVENT, sync);
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (item.categoryId) {
        counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
      }
    }
    return counts;
  }, [items]);

  const visibleCategories = useMemo(
    () => layout.categories.filter((cat) => (categoryCounts.get(cat.id) ?? 0) > 0),
    [layout.categories, categoryCounts]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (selectedCategory !== "all" && item.categoryId !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.program.name} ${item.program.short_desc ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
    if (sort === "default") return filtered; // 관리자가 정한 카드 순서
    const order = new Map(items.map((item, i) => [item.program.id, i]));
    const byDefault = (a: ClassCatalogItem, b: ClassCatalogItem) =>
      (order.get(a.program.id) ?? 0) - (order.get(b.program.id) ?? 0);
    const time = (item: ClassCatalogItem) => new Date(item.program.created_at).getTime() || 0;
    const fav = new Set(favorites);
    return [...filtered].sort((a, b) => {
      if (sort === "newest") return time(b) - time(a) || byDefault(a, b);
      if (sort === "likes") return (b.program.like_count ?? 0) - (a.program.like_count ?? 0) || byDefault(a, b);
      return Number(fav.has(b.program.id)) - Number(fav.has(a.program.id)) || byDefault(a, b);
    });
  }, [items, selectedCategory, query, sort, favorites]);

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Hero */}
        <section className="rounded-3xl border border-gold/25 bg-gradient-to-br from-white/[0.06] via-white/[0.02] to-gold/[0.06] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-semibold text-gold-light">
                <GraduationCap className="w-3.5 h-3.5" />
                {layout.heroBadge}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                {layout.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
                {layout.heroDescription}
              </p>
            </div>
            {isAdmin && (
              <Link
                href="/admin/class"
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/10 px-3.5 py-2 text-xs font-semibold text-gold-light hover:bg-gold/20 transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5" />
                AI Class 관리
              </Link>
            )}
          </div>
        </section>

        {/* Search & Sub-category filter */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="AI Class 프로그램 검색..."
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-gold/50 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1" role="group" aria-label="정렬">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSort(opt.value)}
                    aria-pressed={sort === opt.value}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      sort === opt.value ? "bg-gold text-black" : "text-gray-300 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="whitespace-nowrap text-sm text-gray-400">
                총 <span className="font-semibold text-gold-light">{filteredItems.length}</span>개
              </p>
            </div>
          </div>

          {visibleCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                  selectedCategory === "all"
                    ? "bg-gold text-black shadow-sm"
                    : "border border-white/10 bg-white/[0.04] text-gray-300 hover:border-gold/40 hover:text-white"
                }`}
              >
                전체 ({items.length})
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                    selectedCategory === cat.id
                      ? "bg-gold text-black shadow-sm"
                      : "border border-white/10 bg-white/[0.04] text-gray-300 hover:border-gold/40 hover:text-white"
                  }`}
                >
                  {cat.name} ({categoryCounts.get(cat.id) ?? 0})
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Program Grid */}
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <ProgramCard
                key={item.program.id}
                program={item.program}
                hasAccess={item.hasAccess}
                isAdmin={isAdmin}
                liked={item.liked}
                loggedIn={loggedIn}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center space-y-2">
            <p className="text-base font-medium text-gray-300">
              {items.length === 0
                ? "등록된 AI Class 프로그램이 아직 없습니다."
                : "조건에 맞는 AI Class 프로그램이 없습니다."}
            </p>
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("all");
                }}
                className="text-sm text-gold-light hover:underline"
              >
                필터 초기화
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
