"use client";

// 프롬프트 탭의 도우미(2026-11-23): AI로 만들기 + 상황별 템플릿. 어느 쪽이든 「바로 사용」·「고쳐서 저장」.
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { PROMPT_TEMPLATES, TEMPLATE_CATEGORIES } from "@/data/promptTemplates";
import { TOPIC_MAX, ideaModel, type Idea } from "@/lib/promptIdeas";
import { findTextChoice } from "@/lib/textChoice";

type Props = {
  persona?: { name?: string; note?: string };
  onUse: (idea: Idea) => void;
  onEdit: (idea: Idea) => void;
  onOpenSettings: () => void;
};
const CARD = "space-y-3 rounded-2xl border border-if-border bg-if-surface p-4";

function IdeaGrid({ ideas, onUse, onEdit }: { ideas: readonly Idea[]; onUse: (idea: Idea) => void; onEdit: (idea: Idea) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {ideas.map((idea, i) => (
        <article key={`${i}-${idea.name}`} data-prompt-idea className="flex flex-col gap-2 rounded-xl border border-if-border bg-if-raised p-3">
          <h3 className="text-xs font-bold text-if-text">{idea.name}</h3>
          <p className="flex-1 text-[11px] leading-relaxed text-if-muted break-keep">{idea.note}</p>
          <div className="flex gap-1.5">
            <button type="button" data-idea-use onClick={() => onUse(idea)} className="rounded-lg if-gradient px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer">바로 사용</button>
            <button type="button" data-idea-edit onClick={() => onEdit(idea)} className="rounded-lg border border-if-border px-2.5 py-1.5 text-[11px] font-bold text-if-text cursor-pointer">고쳐서 저장</button>
          </div>
        </article>
      ))}
    </div>
  );
}

export function PromptHelper({ persona, onUse, onEdit, onOpenSettings }: Props) {
  const [topic, setTopic] = useState("");
  const [model, setModel] = useState("");
  useEffect(() => {
    fetch("/api/text-model", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setModel(d.model ?? ideaModel(undefined)))
      .catch(() => undefined);
  }, []);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; needKey: boolean } | null>(null);
  const [category, setCategory] = useState(TEMPLATE_CATEGORIES[0]);

  async function make() {
    if (busy || !topic.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/prompt-ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, personaName: persona?.name, personaNote: persona?.note }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setIdeas(data.ideas ?? []);
      else setError({ text: data.error || "만들지 못했습니다.", needKey: !!data.needApiKey });
    } catch {
      setError({ text: "응답이 끊겼습니다. 사용량은 차감됐을 수 있습니다.", needKey: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section data-prompt-ai className={CARD}>
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-if-text"><Sparkles className="h-4 w-4 text-emerald-400" /> AI로 프롬프트 만들기</h2>
        <div className="flex flex-col gap-2 md:flex-row">
          <input value={topic} maxLength={TOPIC_MAX} disabled={busy} aria-label="주제나 키워드" placeholder="주제나 키워드 — 예: 겨울 캠핑, 신상 립 공동구매, 월요일 출근"
            onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) void make(); }}
            className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-raised px-3 py-2 text-xs text-if-text" />
          <button type="button" data-prompt-model onClick={onOpenSettings} className="rounded-lg border border-if-border px-3 py-2 text-[11px] font-bold text-if-text cursor-pointer">
            {findTextChoice(model)?.name ?? "텍스트·분석 모델"} · 바꾸기
          </button>
          <button type="button" data-prompt-make onClick={() => void make()} disabled={busy || !topic.trim()} className="rounded-xl if-gradient px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer">{busy ? "만드는 중..." : "프롬프트 5개 만들기"}</button>
        </div>
        <p className="text-[11px] text-if-muted break-keep">
          고른 모델의 회원 본인 키로 한 번 호출하며 요금이 청구됩니다.{persona?.name ? ` 지금 쓰는 페르소나 「${persona.name}」에 맞춰 만듭니다.` : ""}
        </p>
        {error && (
          <p role="alert" className="text-xs text-red-300">
            {error.text} {error.needKey && <button type="button" onClick={onOpenSettings} className="font-bold underline cursor-pointer">키 넣으러 가기</button>}
          </p>
        )}
        {ideas.length > 0 && <IdeaGrid ideas={ideas} onUse={onUse} onEdit={onEdit} />}
      </section>

      <section data-prompt-templates className={CARD}>
        <h2 className="text-sm font-bold text-if-text">상황별 템플릿 {PROMPT_TEMPLATES.length}개</h2>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATE_CATEGORIES.map((c) => (
            <button key={c} type="button" data-template-category aria-pressed={category === c} onClick={() => setCategory(c)}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${category === c ? "border-emerald-500 bg-emerald-500 text-white" : "border-if-border text-if-muted"}`}>
              {c}
            </button>
          ))}
        </div>
        <IdeaGrid ideas={PROMPT_TEMPLATES.filter((t) => t.category === category)} onUse={onUse} onEdit={onEdit} />
        <p className="text-[11px] text-if-muted break-keep">장소·의상을 따로 골라 두었다면 그 선택이 함께 들어갑니다.</p>
      </section>
    </>
  );
}
