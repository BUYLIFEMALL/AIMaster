"use client";

// 영상 생성 플랫폼(2026-11-23): AI 영상 스튜디오 공용 모델. 누르면 바로 저장된다.
import { useEffect, useState } from "react";
import { VIDEO_CHOICES, findVideoChoice, videoCost } from "@/lib/video/videoChoices";
import { PROVIDER_NAME, wonLabel } from "@/lib/video/videoModels";
import type { MaskedKeys } from "./KeyInput";

export function VideoModelBox({ keys }: { keys: MaskedKeys | null }) {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/video-ai?view=model", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setSaved(d.model))
      .catch(() => setMessage({ ok: false, text: "저장한 영상 모델을 불러오지 못했습니다." }));
  }, []);

  async function choose(id: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/video-ai", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "저장하지 못했습니다.");
      setSaved(data.model);
      setMessage({ ok: true, text: "저장했습니다." });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "저장하지 못했습니다." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
        <p className="text-[11px] text-if-muted">지금 쓰는 AI 영상 모델</p>
        <p data-current-video-model className="text-sm font-bold text-amber-200">{saved === undefined ? "확인 중..." : findVideoChoice(saved)?.name ?? "아직 고르지 않음"}</p>
        {message && <p role="status" className={`mt-1 text-[11px] ${message.ok ? "text-emerald-400" : "text-rose-300"}`}>{message.text}</p>}
      </div>
      <div role="radiogroup" aria-label="AI 영상 모델" className="grid items-stretch gap-2 md:grid-cols-3">
        {VIDEO_CHOICES.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={saved === m.id} data-video-model={m.id} disabled={busy} onClick={() => void choose(m.id)}
            className={`space-y-1 rounded-2xl border p-3 text-left cursor-pointer ${saved === m.id ? "border-amber-400 bg-amber-500/15" : "border-if-border bg-if-surface hover:border-if-muted"}`}>
            <span className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-if-text">{m.name}</span>
              {keys && <span className={`shrink-0 text-[11px] font-bold ${keys[m.provider] ? "text-emerald-400" : "text-rose-300"}`}>{PROVIDER_NAME[m.provider]} {keys[m.provider] ? "등록됨" : "키 필요"}</span>}
            </span>
            <span className="block text-[11px] text-if-muted break-keep">{m.note}</span>
            <span className="block text-[11px] text-amber-200">5초 약 ${videoCost(m.id, 5).toFixed(2)} · {wonLabel(videoCost(m.id, 5))}</span>
          </button>
        ))}
      </div>
      <p className="text-[11px] text-if-muted break-keep">Gemini 키는 파란 박스, Replicate·fal 키는 분홍 박스에서 등록합니다. 만들기는 「올리기 → 쇼츠·릴스」에서 하고, 요금은 본인 계정에 청구됩니다.</p>
    </>
  );
}
