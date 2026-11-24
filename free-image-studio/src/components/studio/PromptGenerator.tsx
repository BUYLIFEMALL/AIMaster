"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PROMPT_STYLES, findStyle } from "@/lib/prompts/styles";
import { ENGINE_PROMPT_LIMIT, fitForEngine, type PresetPrompt } from "@/lib/prompts/board";
import { loadPromptBoard } from "@/lib/prompts/client";
import { findConvertModel } from "@/lib/convert/models";
import { fetchConvertStatus, singleFlight, type ConvertStatus } from "@/lib/convert/client";
import { ENHANCE_PROVIDER, IDEA_LIMIT } from "@/lib/enhance/protocol";
import { loadEnhanceSettings, requestEnhance, saveEnhanceSettings, type EnhanceResult } from "@/lib/enhance/client";

// ✨ AI 프롬프트 생성기 — AI 이미지 스튜디오 「AI 프롬프트 최적화 생성기」를 이 프로그램에 맞게 옮긴 것(2026-11-25 주인님 지시).
// - 화풍 16가지 + 그 화풍의 추천 예시(화풍 프롬프트 게시판의 기본 예시·나만의 프롬프트): 누르면 AI 호출 없이 바로 결과 칸에(비용 0)
// - 아이디어(한글 가능) → 회원 본인 키로 글 모델 한 번 → 영문 프롬프트 1개(재시도 0, 동의한 뒤에만)
// - 결과는 「이미지 생성 칸에 넣기」로 설명 칸 맨 아래 한 줄로 들어간다(onInsert)
const MAIN_SITE_URL = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.buylife.xyz";
const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";
const button = "rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-xl border border-[var(--line)] px-3 py-2 text-xs disabled:opacity-40";
const chip = (on: boolean) => `rounded-xl border px-3 py-2 text-left text-xs ${on ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]" : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"}`;

export function PromptGenerator({ memberId, disabled, onInsert }: { memberId: string; disabled: boolean; onInsert: (line: string) => void }) {
  const [opened, setOpened] = useState(false);
  const [styleId, setStyleId] = useState("photorealistic");
  const [idea, setIdea] = useState("");
  const [examples, setExamples] = useState<PresetPrompt[] | null>(null);
  const [status, setStatus] = useState<ConvertStatus | null>(null);
  const [statusError, setStatusError] = useState("");
  const [settings, setSettings] = useState(() => loadEnhanceSettings(window.localStorage, memberId));
  const [result, setResult] = useState<(EnhanceResult & { from: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gate = useRef(singleFlight()).current;

  // 카드를 처음 펼칠 때 한 번: 등록된 키(있음·없음만)와 화풍별 예시
  const onOpen = (open: boolean) => {
    setOpened(open);
    if (!open || status || statusError) return;
    void fetchConvertStatus(fetch)
      .then((s) => setStatus(s))
      .catch((e: unknown) => setStatusError(e instanceof Error ? e.message : "등록된 키를 확인하지 못했습니다."));
    void loadPromptBoard(fetch).then((b) => setExamples([...(b.personal ?? []), ...(b.defaults ?? [])]));
  };

  const tags = useMemo(() => (examples ?? []).filter((p) => p.style_id === styleId).slice(0, 12), [examples, styleId]);
  // Claude 모델만(회원 본인 Claude 키가 있을 때). 기본은 Claude 가성비 모델
  const models = (status?.models ?? []).filter((m) => m.provider === ENHANCE_PROVIDER);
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
    <details className={card} open={opened} onToggle={(e) => onOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer select-none">
        <span className="font-bold">✨ AI 프롬프트 생성기</span>
        <span className="ml-2 text-xs text-[var(--muted)]">화풍을 고르고 아이디어를 적으면 내 PC 그림 모델에 맞는 영문 프롬프트를 만들어 줍니다(선택)</span>
      </summary>

      <div className="mt-4 space-y-4">
        <div>
          <p className="mb-2 text-sm font-bold">화풍 고르기</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {PROMPT_STYLES.map((s) => (
              <button key={s.id} type="button" aria-pressed={styleId === s.id} onClick={() => setStyleId(s.id)} className={chip(styleId === s.id)}>
                <span className="block font-bold">
                  {s.icon} {s.name}
                </span>
                <span className="block truncate opacity-80">{s.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-bold">
            🏷 {style?.name} 추천 예시 <span className="font-normal text-[var(--muted)]">(누르면 바로 결과 칸에 — AI 호출 없음)</span>
          </p>
          {examples === null ? (
            <p className="text-xs text-[var(--muted)]">예시를 불러오는 중…</p>
          ) : tags.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              이 화풍의 예시가 없습니다. <Link href="/prompts" className="underline">화풍 프롬프트 게시판</Link>에서 볼 수 있습니다.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((p) => (
                <button key={p.id} type="button" onClick={() => pickExample(p)} className="rounded-full border border-[var(--line)] px-3 py-1.5 text-xs font-bold hover:border-[var(--accent)] hover:text-[var(--accent)]">
                  {p.label}
                </button>
              ))}
            </div>
          )}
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
              (추천 예시는 키 없이도 쓸 수 있습니다)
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

        <button type="button" onClick={() => void generate()} disabled={disabled || busy || !model || !settings.consent || !idea.trim()} className={button}>
          {busy ? "만드는 중…" : "✨ AI로 영문 프롬프트 만들기"}
        </button>
        {error && (
          <p role="alert" className="text-sm text-[var(--warn)]">
            {error}
          </p>
        )}

        {result && (
          <div className="space-y-2 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent)]/5 p-3" role="status">
            <p className="text-xs text-[var(--muted)]">결과 — {result.from === "AI" ? "AI가 만든 프롬프트" : `추천 예시 ${result.from}`}</p>
            <p className="font-mono text-xs leading-5">{result.prompt}</p>
            {(result.truncated || result.removedNonAscii) && (
              <p className="text-[11px] text-[var(--warn)]">⚠️ {[result.truncated && `한 줄 상한 ${ENGINE_PROMPT_LIMIT}자에 맞춰 뒷부분을 줄였습니다`, result.removedNonAscii && "영문이 아닌 글자를 뺐습니다"].filter(Boolean).join(" · ")}.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={disabled} onClick={() => onInsert(result.prompt)} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-black disabled:opacity-40">
                🎨 이미지 생성 칸에 넣기
              </button>
              <button type="button" onClick={() => void navigator.clipboard?.writeText(result.prompt).catch(() => {})} className={ghost}>
                📋 복사
              </button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
