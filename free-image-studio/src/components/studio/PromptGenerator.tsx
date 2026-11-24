"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PROMPT_STYLES, findStyle } from "@/lib/prompts/styles";
import { ENGINE_PROMPT_LIMIT, fitForEngine, type CustomPrompt, type PresetPrompt } from "@/lib/prompts/board";
import { loadPromptBoard } from "@/lib/prompts/client";
import { findConvertModel } from "@/lib/convert/models";
import { singleFlight } from "@/lib/convert/client";
import { IDEA_LIMIT } from "@/lib/enhance/protocol";
import { fetchEnhanceStatus, loadEnhanceSettings, requestEnhance, saveEnhanceSettings, type EnhanceResult, type EnhanceStatus } from "@/lib/enhance/client";

// Step 1 · AI 프롬프트 최적화 생성기 — AI 이미지 스튜디오 「이미지 생성 작업실」 Step 1(components/Step1PromptEnhancer.tsx)과 같은 배치
// (2026-11-25 주인님 지시 「이미지 생성 작업실 기능 추가해 줘」, 캡처 기준): 핵심 원칙 상자 · 화풍 프리셋 격자 · [화풍] 전용 추천 아이디어 · 나만의 [화풍] 프롬프트.
// - 추천 아이디어·나만의 프롬프트: 누르면 AI 호출 없이 바로 결과 칸에(비용 0)
// - 아이디어(한글 가능) → 회원 본인 Claude 키로 한 번(재시도 0, 동의한 뒤에만) → 영문 프롬프트 1개
// - 결과는 「Step 2 최종 프롬프트 칸에 넣기」로 설명 칸 맨 아래 한 줄로(onInsert)
const MAIN_SITE_URL = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.buylife.xyz";
const button = "rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-xl border border-[var(--line)] px-3 py-2 text-xs disabled:opacity-40";
const tile = (on: boolean) => `rounded-xl border p-3 text-left transition-colors ${on ? "border-[var(--accent)] bg-[var(--accent)]/12" : "border-[var(--line)] hover:border-[var(--accent)]/50"}`;

/** 내 PC 그림 모델에 맞춘 핵심 원칙(이미지 스튜디오 「AI 마스터 프롬프트 생성 5대 핵심 레퍼런스 원칙」을 이 프로그램 조건에 맞게) */
const PRINCIPLES = [
  { k: "1. 카메라/광학", v: "렌즈·구도·심도(예: 50mm, f/2.0)" },
  { k: "2. 라이팅", v: "빛의 방향·분위기(예: 45° 골든아워)" },
  { k: "3. 인물/배경", v: "사람은 기본 한국인, 구체적 장소" },
  { k: "4. 제외", v: "글자·로고·워터마크 없음(끝 문장)" },
] as const;

export function PromptGenerator({ memberId, disabled, onInsert }: { memberId: string; disabled: boolean; onInsert: (line: string) => void }) {
  const [styleId, setStyleId] = useState("photorealistic");
  const [idea, setIdea] = useState("");
  const [defaults, setDefaults] = useState<PresetPrompt[] | null>(null);
  const [personal, setPersonal] = useState<CustomPrompt[]>([]);
  const [status, setStatus] = useState<EnhanceStatus | null>(null);
  const [statusError, setStatusError] = useState("");
  const [settings, setSettings] = useState(() => loadEnhanceSettings(window.localStorage, memberId));
  const [result, setResult] = useState<(EnhanceResult & { from: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gate = useRef(singleFlight()).current;

  // 처음 한 번: 회원 Claude 키(있음·없음만 — 다른 플랫폼 키는 조회하지 않음)와 화풍별 예시·나만의 프롬프트. AI 호출 아님
  useEffect(() => {
    let live = true;
    void fetchEnhanceStatus(fetch)
      .then((s) => {
        if (live) setStatus(s);
      })
      .catch((e: unknown) => {
        if (live) setStatusError(e instanceof Error ? e.message : "등록된 Claude 키를 확인하지 못했습니다.");
      });
    void loadPromptBoard(fetch).then((b) => {
      if (!live) return;
      setDefaults(b.defaults ?? []);
      setPersonal(b.personal ?? []);
    });
    return () => {
      live = false;
    };
  }, []);

  const tags = useMemo(() => (defaults ?? []).filter((p) => p.style_id === styleId).slice(0, 12), [defaults, styleId]);
  const mine = useMemo(() => personal.filter((p) => p.style_id === styleId), [personal, styleId]);
  // Claude 모델만(회원 본인 Claude 키가 있을 때). 기본은 Claude 가성비 모델
  const models = status?.hasKey ? status.models : [];
  const modelId = settings.model && models.some((m) => m.id === settings.model) ? settings.model : ((models.find((m) => m.tier === "low") ?? models[0])?.id ?? null);
  const model = findConvertModel(modelId);
  const update = (next: typeof settings) => {
    setSettings(next);
    saveEnhanceSettings(window.localStorage, memberId, next);
  };

  const generate = async () => {
    if (!model || !settings.consent || !idea.trim() || busy) return;
    await gate.run(async () => {
      setBusy(true);
      setError("");
      try {
        const r = await requestEnhance(fetch, { model: model.id, idea, styleId });
        setResult({ ...r, from: "AI" });
      } catch (e) {
        setError(e instanceof Error ? e.message : "프롬프트를 만들지 못했습니다.");
      } finally {
        setBusy(false);
      }
    });
  };
  const pickExample = (p: PresetPrompt) => {
    const f = fitForEngine(p.prompt);
    setResult({ prompt: f.text, truncated: f.truncated, removedNonAscii: f.removedNonAscii, from: p.label });
    setError("");
  };

  const style = findStyle(styleId);
  return (
    <section aria-labelledby="step1-title" className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="shrink-0 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-3 py-2 text-sm font-bold text-[var(--accent)]">Step 1</span>
          <div className="min-w-0">
            <h2 id="step1-title" className="text-lg font-extrabold">
              🪄 AI 프롬프트 최적화 생성기
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">원하는 아이디어를 자유롭게 적거나 추천 태그를 눌러 보세요. AI가 내 PC 그림 모델에 맞는 영문 프롬프트를 만들어 Step 2 최종 프롬프트 칸에 넣어 줍니다.</p>
          </div>
        </div>
        <Link href="/prompts" className="shrink-0 rounded-xl border border-[var(--accent)]/50 px-3 py-2 text-xs font-bold text-[var(--accent)] hover:bg-[var(--accent)]/10">
          📝 프롬프트 게시판 관리(추가·수정·삭제)
        </Link>
      </div>

      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
        <p className="text-sm font-bold text-amber-300">✨ 🎨 AI 마스터 프롬프트 생성 핵심 원칙</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map((p) => (
            <div key={p.k} className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono text-xs">
              <b className="text-amber-300">{p.k}:</b> {p.v}
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-bold">화풍 / 화법 프리셋 선택</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {PROMPT_STYLES.map((s) => (
            <button key={s.id} type="button" aria-pressed={styleId === s.id} onClick={() => setStyleId(s.id)} className={tile(styleId === s.id)}>
              <span className={`block text-sm font-bold ${styleId === s.id ? "text-[var(--accent)]" : ""}`}>
                {s.icon} {s.name}
              </span>
              <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{s.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-bold">
          🏷 <span className="text-[var(--accent)]">[{style?.name}]</span> 전용 추천 아이디어 <span className="font-normal text-[var(--muted)]">(누르면 바로 결과 칸에 — AI 호출 없음)</span>
        </p>
        {defaults === null ? (
          <p className="text-xs text-[var(--muted)]">추천 아이디어를 불러오는 중…</p>
        ) : tags.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">이 화풍의 추천 아이디어가 없습니다.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((p) => (
              <button key={p.id} type="button" onClick={() => pickExample(p)} className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold hover:border-[var(--accent)] hover:text-[var(--accent)]">
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
        <p className="text-sm font-bold text-emerald-300">나만의 {style?.name} 프롬프트</p>
        {mine.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            저장한 개인 프롬프트가 없습니다.{" "}
            <Link href="/prompts" className="text-emerald-300 underline">
              게시판에서 만들기
            </Link>
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {mine.map((p) => (
              <button key={p.id} type="button" onClick={() => pickExample(p)} className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-bold hover:bg-emerald-500/10">
                {p.label}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] text-[var(--muted)]">본인에게만 보이며 처음 저장한 날부터 30일간 사용할 수 있습니다.</p>
      </div>

      <label className="block">
        <span className="text-sm font-bold">아이디어 (한글로 적어도 됩니다)</span>
        <textarea
          value={idea}
          maxLength={IDEA_LIMIT}
          rows={3}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="예: 비 오는 날 창가에서 커피를 마시는 30대 여성, 따뜻한 조명"
          className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm"
        />
        <span className="text-[11px] text-[var(--muted)]">
          {idea.length}/{IDEA_LIMIT}자
        </span>
      </label>

      <div className="space-y-2 rounded-xl border border-[var(--line)] p-3 text-xs">
        {statusError ? (
          <p className="text-[var(--warn)]">{statusError}</p>
        ) : !status ? (
          <p className="text-[var(--muted)]">등록된 AI 키를 확인하는 중…</p>
        ) : models.length === 0 ? (
          <p>
            AI로 만들려면 회원님 본인의 Claude API 키가 필요합니다.{" "}
            <a href={`${MAIN_SITE_URL}/api-settings`} target="_blank" rel="noreferrer" className="font-bold text-[var(--accent)] underline">
              Claude 키 등록하러 가기
            </a>{" "}
            (추천 아이디어·나만의 프롬프트는 키 없이도 쓸 수 있습니다)
          </p>
        ) : (
          <>
            <label className="flex flex-wrap items-center gap-2">
              <span className="font-bold">AI 모델</span>
              <select value={modelId ?? ""} onChange={(e) => update({ ...settings, model: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5">
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              {model && <span className="text-[var(--muted)]">{model.tier === "low" ? "한 번에 대략 1원 안팎" : "한 번에 대략 수 원"}</span>}
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={settings.consent} onChange={(e) => update({ ...settings, consent: e.target.checked })} className="mt-0.5" />
              <span>「AI로 만들기」를 누를 때마다 회원님 본인 키로 고른 모델을 한 번 부르고, 그 비용은 회원님 키의 계정에 청구됩니다. 자동으로 다시 부르지 않습니다.</span>
            </label>
          </>
        )}
      </div>

      <button type="button" onClick={() => void generate()} disabled={disabled || busy || !model || !settings.consent || !idea.trim()} className={`${button} w-full sm:w-auto`}>
        {busy ? "만드는 중…" : "✨ AI로 영문 마스터 프롬프트 만들기"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-[var(--warn)]">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-2 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent)]/5 p-3" role="status">
          <p className="text-xs text-[var(--muted)]">결과 — {result.from === "AI" ? "AI가 만든 프롬프트" : `추천·나만의 프롬프트 ${result.from}`}</p>
          <p className="font-mono text-xs leading-5">{result.prompt}</p>
          {(result.truncated || result.removedNonAscii) && (
            <p className="text-[11px] text-[var(--warn)]">⚠️ {[result.truncated && `한 줄 상한 ${ENGINE_PROMPT_LIMIT}자에 맞춰 뒷부분을 줄였습니다`, result.removedNonAscii && "영문이 아닌 글자를 뺐습니다"].filter(Boolean).join(" · ")}.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={disabled} onClick={() => onInsert(result.prompt)} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-black disabled:opacity-40">
              ⬇ Step 2 최종 프롬프트 칸에 넣기
            </button>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(result.prompt).catch(() => {})} className={ghost}>
              📋 복사
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
