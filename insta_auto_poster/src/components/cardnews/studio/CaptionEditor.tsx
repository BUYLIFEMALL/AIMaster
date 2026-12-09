"use client";

// 캡션 하나(v1.87 후보) — 예전에는 「AI 캡션 패키지」와 「게시 문구」 두 칸이라 다시 만들어도 게시 문구가 안 바뀌었다.
// 이제 프로젝트 캡션(project.caption.fullCaption) 한 칸만 쓴다: AI 생성·다시 생성이 이 칸을 채우고, 직접 고친 내용은 그대로 저장되며
// 게시·예약도 이 칸의 글을 올린다. 직접 고친 뒤 AI로 다시 만들면 덮기 전에 확인한다.
import { useState } from "react";
import { Check, Copy, Hash, Loader2, MessageSquareText, Sparkles } from "lucide-react";
import { useStudio } from "./ProjectProvider";
import { Card, ErrorNote, INPUT } from "./ui";

export const CAPTION_MAX = 2200; // 인스타그램 캡션 한도

/** 글에 든 해시태그(#…)를 순서대로 중복 없이 */
export function hashtagsIn(text: string): string[] {
  return Array.from(new Set(text.match(/#[^\s#]+/g) ?? []));
}

export function CaptionEditor() {
  const { project, update } = useStudio();
  const { plan, pages, engine, caption } = project;
  const text = caption?.fullCaption ?? "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askOverwrite, setAskOverwrite] = useState(false);
  const [copied, setCopied] = useState<"all" | "tags" | null>(null);
  const tags = hashtagsIn(text);

  const setText = (v: string) =>
    update((p) => ({
      ...p,
      caption: { headlineHook: p.caption?.headlineHook ?? "", body: p.caption?.body ?? "", cta: p.caption?.cta ?? "", hashtags: p.caption?.hashtags ?? [], fullCaption: v, edited: true },
    }));

  async function generate() {
    setAskOverwrite(false);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/cardnews/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          engine,
          pages: pages.map((p) => ({ headline: p.headline, sub: p.sub })),
          // 데이터 전달 보완(2026-12-03): 수집 주제의 해시태그를 캡션 맨 앞에(화면 변경 없음)
          ...(project.startMode !== "remake" && project.source?.hashtags?.length ? { source: { hashtags: project.source.hashtags } } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "인스타그램 캡션 생성에 실패했습니다.");
      if (data.caption) update((p) => ({ ...p, caption: { ...data.caption, fullCaption: String(data.caption.fullCaption ?? "").slice(0, CAPTION_MAX), edited: false } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "캡션을 생성하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  // 직접 고친 캡션이 있으면 덮기 전에 확인
  const onGenerate = () => (caption?.edited && text.trim() ? setAskOverwrite(true) : void generate());

  function copy(kind: "all" | "tags") {
    const value = kind === "all" ? text : tags.join(" ");
    if (!value) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <MessageSquareText className="h-4 w-4 text-pink-300" /> 캡션(게시 문구)
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={onGenerate}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-violet-500 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-amber-300" />}
          {text.trim() ? "AI로 캡션 다시 만들기" : "✨ AI로 캡션·해시태그 만들기"}
        </button>
      </div>
      <p className="text-[11px] text-slate-400">AI가 후킹 첫 줄·본문 요약·참여 유도 문구·해시태그를 이 칸에 채웁니다. 직접 고쳐도 되고, 고친 내용이 그대로 저장·게시됩니다.</p>

      {askOverwrite && (
        <div role="alertdialog" aria-label="캡션 덮어쓰기 확인" className="space-y-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-100">
          <p>직접 고친 캡션이 있습니다. AI가 새로 만든 캡션으로 바꾸면 지금 글은 사라집니다. 바꿀까요?</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={() => void generate()} className="min-h-11 rounded-lg bg-amber-500 px-3 py-2 font-bold text-slate-950 hover:bg-amber-400">새 캡션으로 바꾸기</button>
            <button type="button" onClick={() => setAskOverwrite(false)} className="min-h-11 rounded-lg border border-amber-400/40 px-3 py-2 font-bold text-amber-100 hover:bg-amber-500/10">지금 글 그대로 두기</button>
          </div>
        </div>
      )}
      {error && <ErrorNote message={error} />}

      <label className="block">
        <span className="mb-1 flex justify-between text-xs font-bold text-slate-200">
          게시할 캡션 <span className={text.length > CAPTION_MAX ? "text-red-300" : "text-slate-400"}>{text.length}/{CAPTION_MAX}</span>
        </span>
        <textarea
          className={`${INPUT} min-h-40 leading-relaxed`}
          value={text}
          maxLength={CAPTION_MAX}
          placeholder="위 버튼으로 AI 캡션을 만들거나 직접 써 주세요."
          onChange={(e) => setText(e.target.value)}
        />
      </label>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="캡션의 해시태그">
          {tags.map((tag) => (
            <span key={tag} className="rounded-md bg-[#0d0f17] px-2 py-0.5 text-[11px] font-medium text-slate-300">{tag}</span>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={!tags.length} onClick={() => copy("tags")} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#262c3d] bg-[#161922] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-[#1e2230] disabled:opacity-50">
          {copied === "tags" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Hash className="h-3.5 w-3.5 text-slate-400" />}
          {copied === "tags" ? "해시태그 복사됨!" : "해시태그만 복사"}
        </button>
        <button type="button" disabled={!text.trim()} onClick={() => copy("all")} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-white disabled:opacity-50">
          {copied === "all" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied === "all" ? "전체 캡션 복사됨!" : "전체 캡션 복사"}
        </button>
      </div>
    </Card>
  );
}
