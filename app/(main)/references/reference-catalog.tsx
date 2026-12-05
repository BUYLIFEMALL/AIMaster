"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

const references = [
  {
    name: "신화AI 중개실무",
    category: "교육 · 부동산",
    keywords: "신화AI shinhwa ai 부동산 공인중개사 중개실무 교육 강의 자료",
    description: "공인중개사를 위한 AI 실무 강의와 업무 자료를 제공하는 교육 사이트입니다.",
    href: "https://shinhwa.xyz/",
    image: "/references/shinhwa-ai.png",
    imageAlt: "햇빛이 드는 상담실 책상 위 아파트 모형과 설계 도면",
  },
];

export default function ReferenceCatalog() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("전체");
  const categories = ["전체", ...new Set(references.map((item) => item.category))];
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return references.filter((item) => {
      const categoryMatches = category === "전체" || item.category === category;
      const queryMatches = !normalized || `${item.name} ${item.category} ${item.keywords} ${item.description}`.toLocaleLowerCase().includes(normalized);
      return categoryMatches && queryMatches;
    });
  }, [category, query]);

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
              <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`min-h-11 rounded-full border px-4 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light ${category === item ? "border-gold/60 bg-gold/10 text-gold-light" : "border-white/20 text-gray-300 hover:border-gold/60"}`}>
                {item}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-300" aria-live="polite">{filtered.length}개 사이트</p>
        </div>

        {filtered.length ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article key={item.href} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface">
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
                  <p className="text-xs font-semibold text-gold-light">{item.category}</p>
                  <h3 className="mt-1 text-lg font-bold sm:text-xl">{item.name}</h3>
                  <p className="mb-4 mt-2 flex-1 text-sm leading-6 text-gray-300">{item.description}</p>
                  <a href={item.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} 실제운영 사이트`} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-gold/40 px-3 text-sm font-semibold text-gold-light transition hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light">
                    실제운영 사이트<span aria-hidden="true">↗</span>
                  </a>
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
