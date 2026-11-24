"use client";

import { useState } from "react";
import { PHOTO_PROVIDERS, type Photo, type PhotoProvider } from "@/lib/photoSearch";
import { toEnglishKeywords } from "@/lib/photoKeywords";

/**
 * v1.29: 글 첨부 이미지에 무료 사진(회원 본인 Pixabay·Pexels 키). 고르면 서버(/api/photos)가 post-images/<회원>/ 에 저장한 주소를 넘긴다.
 * 이 컴포넌트는 글 작성 <form> 안에 들어가므로 검색어 Enter는 반드시 preventDefault(새 글 제출·AI 자동 생성 방지, INSTA v1.65 사고).
 */
export function FreePhotoPicker({ defaultQuery, disabled, remaining, onPicked }: { defaultQuery: string; disabled?: boolean; remaining: number; onPicked: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<PhotoProvider>("pixabay");
  const [query, setQuery] = useState("");
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; needKey?: boolean } | null>(null);
  const [translateNote, setTranslateNote] = useState("");
  const [aiTranslateCandidate, setAiTranslateCandidate] = useState("");
  // 「🔤 영어로」 바꾸기 전 한국어 검색어 — 영어 결과가 0장이면 「한국어로 다시 찾기」로 되돌린다
  const [koreanBefore, setKoreanBefore] = useState("");

  // 1단계: 무료 내장 사전으로 즉시 영어 변환 후 검색(AI 호출 0회). 사전에 없으면 명시 AI 번역 버튼을 제시한다.
  const toEnglish = async () => {
    const source = (query || defaultQuery).trim();
    if (!source || busy) return;
    setTranslateNote("");
    setAiTranslateCandidate("");
    setError(null);

    const english = toEnglishKeywords(source);
    if (english) {
      setKoreanBefore(/[가-힣]/.test(source) ? source : "");
      setQuery(english);
      setTranslateNote(`「${source}」 → 「${english}」 (무료 사전)로 바꿔 검색했습니다.`);
      await search(english);
    } else {
      setAiTranslateCandidate(source);
      setTranslateNote("내장 사전에 없는 말입니다. 직접 영어로 입력(예: coffee, office)하거나 아래 버튼으로 본인 AI 키를 1회 호출해 번역할 수 있습니다.");
    }
  };

  // 2단계: 사용자가 명시적으로 클릭했을 때만 회원 본인 키로 한 공급자 1회만 AI 번역 호출(자동 폴백 없음).
  const translateWithAi = async () => {
    const source = (aiTranslateCandidate || query || defaultQuery).trim();
    if (!source || busy) return;
    setBusy("translate");
    setError(null);
    try {
      const res = await call({ action: "translate", query: source, allowAi: true });
      const english = typeof res.english === "string" ? res.english.trim() : "";
      setAiTranslateCandidate("");
      if (english) {
        const providerName = res.source === "gemini" ? "Gemini" : res.source === "openai" ? "OpenAI" : "사전";
        setKoreanBefore(/[가-힣]/.test(source) ? source : "");
        setQuery(english);
        setTranslateNote(`「${source}」 → 「${english}」 (${providerName} 1회 번역)로 바꿔 검색했습니다.`);
        await search(english);
      } else if (res.failed) {
        const providerName = res.attemptedProvider === "gemini" ? "Gemini" : "OpenAI";
        setTranslateNote(`${providerName} 1회 번역 응답을 받지 못했습니다(추가 재호출 없음). 검색어를 직접 영어로 입력해 주세요(예: coffee, automation).`);
      } else {
        setTranslateNote("등록된 Gemini 또는 OpenAI 키가 없습니다. 검색어를 직접 영어로 입력해 주세요(예: coffee, automation).");
      }
    } catch {
      setAiTranslateCandidate("");
      setTranslateNote("AI 번역을 완료하지 못했습니다(추가 재호출 없음). 검색어를 직접 영어로 입력해 주세요(예: coffee, automation).");
    } finally {
      setBusy(null);
    }
  };

  const call = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/photos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "사진을 처리하지 못했습니다."), { needKey: !!data.needApiKey });
    return data;
  };

  const search = async (override?: string) => {
    const q = (override ?? (query || defaultQuery)).trim();
    if (!q || busy) return;
    if (!query) setQuery(q);
    setBusy("search");
    setError(null);
    try {
      setPhotos(((await call({ action: "search", provider, query: q })).photos as Photo[]) ?? []);
    } catch (e) {
      setError({ message: (e as Error).message, needKey: (e as { needKey?: boolean }).needKey });
    } finally {
      setBusy(null);
    }
  };

  const pick = async (photo: Photo) => {
    if (busy || remaining <= 0) return;
    setBusy(photo.id);
    setError(null);
    try {
      onPicked((await call({ action: "pick", url: photo.url })).url as string);
    } catch (e) {
      setError({ message: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  if (!open) {
    return (
      <button type="button" data-free-photo-open disabled={disabled || remaining <= 0} onClick={() => setOpen(true)} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50">
        📷 무료 사진으로 추가 (Pixabay·Pexels)
      </button>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3" data-free-photo>
      <div className="flex gap-2">
        <select aria-label="사진 제공처" value={provider} onChange={(e) => setProvider(e.target.value as PhotoProvider)} style={{ colorScheme: "light" }} className="w-28 shrink-0 rounded-lg border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-900">
          {PHOTO_PROVIDERS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <input
          aria-label="사진 검색어"
          value={query}
          maxLength={100}
          placeholder={defaultQuery ? `비워두면 「${defaultQuery.slice(0, 20)}」로 검색` : "예: 커피, AI자동화, office"}
          onChange={(e) => { setQuery(e.target.value); setKoreanBefore(""); setAiTranslateCandidate(""); }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void search();
          }}
          className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400"
        />
        <button type="button" data-photo-english disabled={!!busy || !(query || defaultQuery).trim()} onClick={() => void toEnglish()} className="shrink-0 whitespace-nowrap rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50">
          {busy === "translate" ? "번역 중…" : "🔤 영어로 검색"}
        </button>
        <button type="button" aria-label="사진 검색" disabled={!!busy || !(query || defaultQuery).trim()} onClick={() => void search()} className="shrink-0 whitespace-nowrap rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
          {busy === "search" ? "검색 중…" : "검색"}
        </button>
      </div>
      <p className="text-xs text-neutral-600">본인 {provider === "pixabay" ? "Pixabay" : "Pexels"} 키로 검색합니다(무료). 「🔤 영어로 검색」은 무료 내장 사전으로 즉시 변환·검색하며, 사전에 없는 단어는 원하실 때만 본인 AI 키로 1회 번역할 수 있습니다(남은 {remaining}장).</p>
      {translateNote && <p className="text-xs text-amber-700">{translateNote}</p>}
      {aiTranslateCandidate && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-photo-ai-translate
            disabled={!!busy}
            onClick={() => void translateWithAi()}
            className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
          >
            {busy === "translate" ? "AI 번역 중…" : `✨ 본인 AI 키로 1회 영어 번역 (요금 발생 가능): 「${aiTranslateCandidate.slice(0, 20)}」`}
          </button>
        </div>
      )}
      {error && (
        <p className="text-xs text-red-600">
          {error.message}
          {error.needKey && (
            <>
              {" "}
              <a href="/settings" className="underline">설정으로 가기</a>
            </>
          )}
        </p>
      )}
      {photos && photos.length === 0 && <p className="text-xs text-neutral-500">검색 결과가 없습니다. 다른 검색어로 찾아보세요.</p>}
      {photos && photos.length === 0 && koreanBefore && (
        <button
          type="button"
          data-photo-korean-retry
          onClick={() => {
            const k = koreanBefore;
            setKoreanBefore("");
            setQuery(k);
            void search(k);
          }}
          className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-700 hover:bg-neutral-100"
        >
          한국어로 다시 찾기 (「{koreanBefore.slice(0, 20)}」)
        </button>
      )}
      {photos && photos.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {photos.map((p) => (
            <button key={p.id} type="button" disabled={!!busy || remaining <= 0} onClick={() => void pick(p)} title={`${p.author} · ${p.source === "pixabay" ? "Pixabay" : "Pexels"}`} className="relative aspect-[4/5] overflow-hidden rounded-md border border-neutral-200 hover:border-neutral-900 disabled:opacity-60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
              <span data-photo-source className="absolute left-1 top-1 rounded bg-black/70 px-1 py-px text-[9px] font-bold text-white">{p.source === "pixabay" ? "Pixabay" : "Pexels"}</span>
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-[9px] text-white">{p.author}</span>
              {busy === p.id && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-bold text-white">추가 중…</span>}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => setOpen(false)} className="text-xs text-neutral-500 hover:text-neutral-900">
        접기
      </button>
    </div>
  );
}
