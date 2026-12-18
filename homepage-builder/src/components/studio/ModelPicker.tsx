"use client";
import { useEffect, useState } from "react";
import { DEFAULT_TEXT_MODEL, PROVIDER_LABEL, TEXT_MODELS, findTextModel } from "@/lib/ai/models";

const KEY = "hb:text-model";

/** OpenAI·Claude·Gemini 최신 모델 고르기. 기본 Claude Sonnet 5.5, 고른 값은 이 브라우저에 기억. */
export function useTextModel(): [string, (v: string) => void] {
  const [m, setM] = useState(DEFAULT_TEXT_MODEL);
  useEffect(() => { const v = localStorage.getItem(KEY); if (v) setM(findTextModel(v).id); }, []);
  return [m, (v: string) => { setM(v); localStorage.setItem(KEY, v); }];
}

export function ModelPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const cur = findTextModel(value);
  return (
    <label className="model-picker">
      <span>AI 모델</span>
      <select value={cur.id} onChange={(e) => onChange(e.target.value)}>
        {(["anthropic", "openai", "gemini"] as const).map((p) => (
          <optgroup key={p} label={PROVIDER_LABEL[p]}>
            {TEXT_MODELS.filter((m) => m.provider === p).map((m) => <option key={m.id} value={m.id}>{m.label} · {m.tier}{m.id === DEFAULT_TEXT_MODEL ? " (기본)" : ""}</option>)}
          </optgroup>
        ))}
      </select>
      <small>{cur.price} · 회원 본인 {PROVIDER_LABEL[cur.provider]} 키 사용</small>
    </label>
  );
}
