"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

const references = [
  {
    name: "신화AI 중개실무",
    category: "교육 · 부동산",
    keywords: "신화AI shinhwa ai 부동산 공인중개사 중개실무 교육 강의 자료",
    description: "공인중개사를 위한 AI 실무 강의와 업무 자료를 제공하는 교육 사이트입니다.",
    href: "https://shinhwa-ai.vercel.app/",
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

  const featured = references[0];

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-dark text-white">
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 md:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-sm font-semibold text-gold-light">레퍼런스</p>
          <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl md:text-6xl">
            만든 경험을<br />직접 확인하세요
          </h1>
          <p className="mt-4 text-base leading-7 text-gray-300">
            분야별 프로젝트와 실제 공개 사이트를 소개합니다.
          </p>
        </div>
        <div className="relative isolate mt-9 flex min-h-[17rem] items-end overflow-hidden rounded-2xl border border-white/10 sm:min-h-[22rem] sm:items-center md:mt-11">
          <Image
            src={featured.image}
            alt={featured.imageAlt}
            fill
            priority
            sizes="(max-width: 1152px) 100vw, 1104px"
            className="object-cover object-[center_58%]"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10 sm:bg-gradient-to-r sm:from-black/95 sm:via-black/55 sm:to-transparent" />
          <div className="relative px-6 pb-7 sm:p-10 md:p-14">
            <p className="mb-2 text-sm font-semibold text-gold-light">대표 프로젝트</p>
            <h2 className="text-2xl font-bold sm:text-4xl">{featured.name}</h2>
            <p className="mt-2 text-sm text-gray-200">{featured.category}</p>
          </div>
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
          <div>
            {filtered.map((item) => (
              <article key={item.href} className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b border-white/10 py-5 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-5">
                <Image src={item.image} alt={item.imageAlt} width={1536} height={1024} sizes="(min-width: 640px) 144px, 80px" className="aspect-[4/3] w-full rounded-lg object-cover" />
                <div>
                  <p className="text-xs font-semibold text-gold-light">{item.category}</p>
                  <h3 className="mt-1 text-lg font-bold sm:text-xl">{item.name}</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-300">{item.description}</p>
                </div>
                <a href={item.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} 공개 사이트 보기`} className="col-start-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-gold/40 px-3 text-sm font-semibold text-gold-light transition hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light sm:col-start-3">
                  공개 사이트 보기<span aria-hidden="true">↗</span>
                </a>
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
