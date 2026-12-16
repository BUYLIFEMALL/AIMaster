"use client";

import { useMemo, useState } from "react";
import { Copy, Check } from "lucide-react";

import type { FeatureItem, FeatureSceneEntry } from "@/lib/references/aimaster-class";

// 맞춤 주문서 — 칸을 적으면 basePrompt의 [확인 필요] 자리가 실시간으로 채워지고, 그대로 복사한다.
// 원본 상세의 "✨ 내 프로그램에 맞추기" 기능.
const PLACEHOLDER = "[확인 필요]";

function fillPrompt(basePrompt: string, fields: string[], values: Record<string, string>): string {
  let out = basePrompt;
  for (const f of fields) {
    const v = (values[f] || "").trim();
    if (!v) continue;
    // "• {field} — [확인 필요]" 를 "• {field} — {값}" 으로 교체
    out = out.replace(`• ${f} — ${PLACEHOLDER}`, `• ${f} — ${v}`);
  }
  return out;
}

export default function OrderCustomizer({
  item,
  entry,
}: {
  item: FeatureItem;
  entry: FeatureSceneEntry | undefined;
}) {
  const basePrompt = entry?.basePrompt ?? "";
  const fields = item.fields;
  const samples = entry?.sample ?? [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const prompt = useMemo(
    () => (basePrompt ? fillPrompt(basePrompt, fields, values) : ""),
    [basePrompt, fields, values],
  );

  const filledCount = fields.filter((f) => (values[f] || "").trim()).length;

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  if (!basePrompt) return null;

  return (
    <div className="rounded-xl border border-white/10 bg-dark/60 p-4">
      <p className="text-sm font-bold text-gold-light">내 프로그램에 맞추기</p>
      <p className="mt-1 text-[11px] text-gray-400">
        적고 싶은 칸만 적으세요. 적는 즉시 아래 주문서에 반영됩니다. 빈 칸은 {PLACEHOLDER}로 남아 AI가 되물어 봅니다.
      </p>

      {fields.length ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {fields.map((f, i) => (
            <label key={f} className="block">
              <span className="text-xs text-gray-300">{f}</span>
              <input
                type="text"
                value={values[f] ?? ""}
                onChange={(e) => setValues((cur) => ({ ...cur, [f]: e.target.value }))}
                placeholder={samples[i] ? `예) ${samples[i]}` : "예) 자유롭게 적기"}
                className="mt-1 min-h-10 w-full rounded-lg border border-white/15 bg-surface px-3 py-2 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-gold/50"
              />
            </label>
          ))}
        </div>
      ) : null}

      <div className="mt-3 max-h-48 overflow-auto rounded-lg border border-white/10 bg-surface p-3">
        <pre className="whitespace-pre-wrap break-words font-sans text-[11px] leading-5 text-gray-300">{prompt}</pre>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-gold bg-gold/15 px-3 py-2 text-sm font-bold text-gold-light transition hover:bg-gold/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
        >
          {copied ? (
            <>
              <Check size={15} aria-hidden="true" /> 복사됨
            </>
          ) : (
            <>
              <Copy size={15} aria-hidden="true" /> 맞춤 주문서 복사
            </>
          )}
        </button>
        <span className="text-[11px] text-gray-400">
          {filledCount}/{fields.length} 칸 채움
        </span>
      </div>
    </div>
  );
}
