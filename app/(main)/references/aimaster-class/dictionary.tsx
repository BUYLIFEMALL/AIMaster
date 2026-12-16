"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Copy, Check } from "lucide-react";

import { AIMASTER_CLASS, type FeatureItem, type FeatureProblem, type ScenesMap } from "@/lib/references/aimaster-class";
import DemoStage from "./demo-stage";
import OrderCustomizer from "./order-customizer";
import AskAi from "./ask-ai";
import { getSimulation } from "./simulations";

function buildOrder(item: FeatureItem): string {
  const lines = [
    `# 주문서 — ${item.name} (${item.english})`,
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

export default function FeatureDictionary({
  items,
  categories,
  problems,
  scenes,
}: {
  items: FeatureItem[];
  categories: string[];
  problems: FeatureProblem[];
  scenes: ScenesMap;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [problemKey, setProblemKey] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string>("");
  const [jumpTo, setJumpTo] = useState<string>("");
  const nameById = useMemo(() => new Map(items.map((i) => [i.id, i.name])), [items]);

  // 연관 기능 바로가기: 필터를 풀고 대상 카드를 펼친 뒤 그 자리로 이동한다.
  function goTo(id: string) {
    setQuery("");
    setCategory("");
    setProblemKey("");
    setExpanded((cur) => ({ ...cur, [id]: true }));
    setJumpTo(id);
  }
  useEffect(() => {
    if (!jumpTo) return;
    const el = document.getElementById(`feat-${jumpTo}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setJumpTo("");
  }, [jumpTo, expanded]);

  const activeProblem = problems.find((p) => p.key === problemKey) ?? null;

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("ko");
    const problemIds = activeProblem ? new Set(activeProblem.ids.map((id) => id.toUpperCase())) : null;
    return items.filter((item) => {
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
  }, [items, query, category, activeProblem]);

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

  const chips = ["", ...categories];

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-dark text-white">
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 md:pt-20">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-sm font-semibold text-gold-light">{AIMASTER_CLASS.brand}</p>
          <h1 className="break-keep text-4xl font-black leading-tight tracking-tight sm:text-5xl md:text-6xl">
            만든 프로그램, 어디가 불편하세요?
          </h1>
          <p className="mx-auto mt-4 max-w-2xl break-keep text-base leading-7 text-gray-300">
            {AIMASTER_CLASS.tagline}
          </p>
        </div>

        <label className="mx-auto mt-8 flex min-h-11 w-full max-w-2xl items-center gap-3 rounded-xl border border-white/20 bg-surface px-4 py-2 text-gray-300 transition focus-within:ring-2 focus-within:ring-gold-light focus-within:ring-offset-2 focus-within:ring-offset-dark">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">기능 검색</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="예) 신청을 두 번 눌렀어요"
            className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-gray-400"
          />
        </label>

        {problems.length ? (
          <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-2" aria-label="자주 찾는 문제">
            <span className="text-sm text-gray-400">자주 찾는 예시</span>
            {problems.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setProblemKey((cur) => (cur === p.key ? "" : p.key))}
                aria-pressed={problemKey === p.key}
                className={`min-h-9 rounded-full border px-3 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light ${
                  problemKey === p.key
                    ? "border-gold/60 bg-gold/10 text-gold-light"
                    : "border-white/20 text-gray-300 hover:border-gold/60"
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      <section className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 md:py-16">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex flex-wrap gap-2" aria-label="기능 분류">
            {chips.map((item) => (
              <button
                key={item || "_all"}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className={`min-h-11 rounded-full border px-4 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light ${
                  category === item
                    ? "border-gold/60 bg-gold/10 text-gold-light"
                    : "border-white/20 text-gray-300 hover:border-gold/60"
                }`}
              >
                {item || "전체"}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-300" aria-live="polite">
            {filtered.length}개 기능
          </p>
        </div>

        {filtered.length ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const isOpen = !!expanded[item.id];
              const scene = scenes[item.id]?.scene ?? null;
              const Sim = getSimulation(item.id);
              return (
                <article
                  key={item.id}
                  id={`feat-${item.id}`}
                  className="flex min-w-0 flex-col rounded-2xl border border-white/10 bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-gold-light">{item.category}</p>
                    <span className="rounded-md border border-white/10 px-2 py-0.5 text-[11px] text-gray-400">{item.id}</span>
                  </div>
                  <h3 className="mt-1 text-lg font-bold sm:text-xl">{item.name}</h3>
                  <p className="text-xs text-gray-400">{item.english}</p>

                  <p className="mt-3 text-sm font-semibold text-gray-100">“{item.problem}”</p>
                  <p className="mt-2 text-sm leading-6 text-gray-300">{item.description}</p>

                  {item.fields.length ? (
                    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="정할 항목">
                      {item.fields.map((f) => (
                        <span key={f} className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-gray-300">
                          {f}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {isOpen ? (
                    <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                      {Sim ? <Sim /> : scene ? <DemoStage scene={scene} /> : null}
                      <OrderCustomizer item={item} entry={scenes[item.id]} />
                      <AskAi id={item.id} name={item.name} />
                      {scenes[item.id]?.relatedIds?.length ? (
                        <div aria-label="함께 쓰면 좋은 기능">
                          <p className="mb-1.5 text-xs text-gray-400">함께 쓰면 좋은 기능</p>
                          <div className="flex flex-wrap gap-1.5">
                            {scenes[item.id].relatedIds
                              .filter((rid) => nameById.has(rid))
                              .map((rid) => (
                                <button
                                  key={rid}
                                  type="button"
                                  onClick={() => goTo(rid)}
                                  className="min-h-8 rounded-full border border-white/20 px-2.5 text-xs text-gray-200 transition hover:border-gold/60 hover:text-gold-light"
                                >
                                  {nameById.get(rid)} <span className="text-gray-500">{rid}</span>
                                </button>
                              ))}
                          </div>
                        </div>
                      ) : null}
                      <p className="text-xs leading-6 text-gray-300">
                        <span className="text-gray-400">확인 방법 · </span>
                        {item.example}
                      </p>
                      {item.more.length ? (
                        <ul className="list-disc space-y-1 pl-4 text-xs leading-6 text-gray-300">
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
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-gold/50 px-3 py-2 text-sm font-semibold text-gold-light transition hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
                    >
                      {copied === item.id ? (
                        <>
                          <Check size={15} aria-hidden="true" /> 복사됨
                        </>
                      ) : (
                        <>
                          <Copy size={15} aria-hidden="true" /> 주문서 복사
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpanded((cur) => ({ ...cur, [item.id]: !cur[item.id] }))}
                      aria-expanded={isOpen}
                      className="min-h-11 rounded-lg border border-white/20 px-3 py-2 text-sm text-gray-200 transition hover:bg-white/10"
                    >
                      {isOpen ? "접기" : Sim || scene ? "눌러 보기" : "더 보기"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="py-16 text-center text-gray-300">검색 조건에 맞는 기능이 없습니다.</p>
        )}

        <p className="mt-10 text-center text-xs text-gray-500">
          © {new Date().getFullYear()} {AIMASTER_CLASS.owner} · {AIMASTER_CLASS.brand}
        </p>
      </section>
    </div>
  );
}
