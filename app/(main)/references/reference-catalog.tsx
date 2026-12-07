"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { defaultReferenceLayout, referenceSites, type ReferenceLayout } from "@/lib/references/catalog";
import { DREAM_DEMO_ENTRY, EDWARD_DEMO_ENTRY, SHINHWA_DEMO_ENTRY } from "@/lib/references/demoAccess";

const sitesBySlug = new Map(referenceSites.map((item) => [item.slug, item]));

const siteActionClass =
  "inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light";

// 체험 프로그램이 있는 카드. 권한이 없으면 「체험 문의」(제작 의뢰 화면)로 바꿔 보여 준다(운영지침 2절, 2026-12-06 주인님 결정).
const DEMO_CARD_SLUGS = new Set(["shinhwa-ai", "dream-ai-studio", "edward-parts-platform"]);
const DEMO_INQUIRY_HREF = "/custom";

// 카드별 체험 주소: 권한 판정이 true인 체험만(주소는 고정값, 요청값으로 만들지 않음).
function demoHref(slug: string, shinhwa: boolean, dream: boolean, edward: boolean): string | null {
  if (shinhwa === true && slug === "shinhwa-ai") return SHINHWA_DEMO_ENTRY;
  if (dream === true && slug === "dream-ai-studio") return DREAM_DEMO_ENTRY;
  if (edward === true && slug === "edward-parts-platform") return EDWARD_DEMO_ENTRY;
  return null;
}

export default function ReferenceCatalog({ canOpenDemo = false, canOpenDreamDemo = false, canOpenEdwardDemo = false, layout = defaultReferenceLayout }: {
  canOpenDemo?: boolean;
  canOpenDreamDemo?: boolean;
  canOpenEdwardDemo?: boolean;
  layout?: ReferenceLayout;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const categories = [
    { id: "", name: "전체" },
    ...layout.categories,
    ...(layout.cards.some((card) => card.categoryId === null) ? [{ id: "_uncategorized", name: "미분류" }] : []),
  ];
  const selectedCategory = categories.some((item) => item.id === category) ? category : "";
  const filtered = useMemo(() => {
    const names = new Map(layout.categories.map((item) => [item.id, item.name]));
    const normalized = query.trim().toLocaleLowerCase();
    return layout.cards.flatMap(({ slug, categoryId, href }) => {
      const item = sitesBySlug.get(slug);
      const categoryFilter = categoryId ?? "_uncategorized";
      if (!item || (selectedCategory && selectedCategory !== categoryFilter)) return [];
      const categoryName = (categoryId && names.get(categoryId)) || "미분류";
      const search = `${item.name} ${categoryName} ${item.keywords} ${item.description}`.toLocaleLowerCase();
      return !normalized || search.includes(normalized) ? [{ ...item, href: href ?? item.href, categoryName }] : [];
    });
  }, [layout, selectedCategory, query]);

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-dark text-white">
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 md:pt-20">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-sm font-semibold text-gold-light">레퍼런스</p>
          <h1 className="break-keep text-4xl font-black leading-tight tracking-tight sm:text-5xl md:text-6xl">
            AI 자동화로 구축되는 나만의 비즈니스 사이트를 경험해 보세요
          </h1>
          <p className="mx-auto mt-4 max-w-2xl break-keep text-base leading-7 text-gray-300">
            기획부터 디자인·운영 자동화까지, 실제 구축되어 운영 중인 레퍼런스 사이트를 직접 둘러보세요.
          </p>
          <Link href="/custom" className="mt-6 inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-lg border border-gold/40 px-4 py-2 text-sm font-semibold text-gold-light transition hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light">
            내 사이트 제작 의뢰하기 <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section id="references" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 md:py-16">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <h2 className="text-3xl font-bold tracking-tight">공개 사이트</h2>
          <label className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-white/20 bg-surface px-4 py-2 text-gray-300 transition focus-within:ring-2 focus-within:ring-gold-light focus-within:ring-offset-2 focus-within:ring-offset-dark sm:max-w-xs">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">사이트 검색</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="사이트 이름 또는 기능 검색" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-gray-400" />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex flex-wrap gap-2" aria-label="사이트 분류">
            {categories.map((item) => (
              <button key={item.id} type="button" onClick={() => setCategory(item.id)} aria-pressed={selectedCategory === item.id} className={`min-h-11 rounded-full border px-4 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light ${selectedCategory === item.id ? "border-gold/60 bg-gold/10 text-gold-light" : "border-white/20 text-gray-300 hover:border-gold/60"}`}>
                {item.name}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-300" aria-live="polite">{filtered.length}개 사이트</p>
        </div>

        {filtered.length ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article key={item.slug} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface">
                <div className="relative aspect-[3/2] w-full">
                  <Image
                    src={item.image}
                    alt={item.imageAlt}
                    fill
                    sizes="(min-width: 1152px) 352px, (min-width: 1024px) 31vw, (min-width: 640px) 46vw, calc(100vw - 2rem)"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col items-start px-5 pb-5 pt-4">
                  <p className="text-xs font-semibold text-gold-light">{item.categoryName}</p>
                  <h3 className="mt-1 text-lg font-bold sm:text-xl">{item.name}</h3>
                  <p className="mb-4 mt-2 flex-1 text-sm leading-6 text-gray-300">{item.description}</p>
                  <div className={`grid w-full gap-2 ${DEMO_CARD_SLUGS.has(item.slug) ? "grid-cols-2" : "grid-cols-1"}`}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${item.name} 운영 사이트`}
                      className={`${siteActionClass} border-gold/50 text-gold-light hover:bg-gold/10`}
                    >
                      <span>운영 사이트</span><span aria-hidden="true">↗</span>
                    </a>
                    {demoHref(item.slug, canOpenDemo, canOpenDreamDemo, canOpenEdwardDemo) ? (
                      <a
                        href={demoHref(item.slug, canOpenDemo, canOpenDreamDemo, canOpenEdwardDemo)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${item.name} 체험 사이트`}
                        className={`${siteActionClass} border-gold bg-gold text-dark hover:bg-gold-light`}
                      >
                        <span>체험 사이트</span><span aria-hidden="true">↗</span>
                      </a>
                    ) : DEMO_CARD_SLUGS.has(item.slug) ? (
                      <Link
                        href={DEMO_INQUIRY_HREF}
                        aria-label={`${item.name} 체험 문의`}
                        className={`${siteActionClass} border-white/20 text-gray-200 hover:bg-white/10`}
                      >
                        <span>체험 문의</span>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="py-16 text-center text-gray-300">검색 조건에 맞는 사이트가 없습니다.</p>
        )}
      </section>
    </div>
  );
}
