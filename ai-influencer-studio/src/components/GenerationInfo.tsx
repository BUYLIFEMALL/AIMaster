"use client";

// 작업 갤러리 「생성 정보」 — 사진·AI 영상에 쓰인 모델과 프롬프트(2026-11-23, SNS 담당 CC-SNS-01, 주인님 지시).
import { useState } from "react";
import { Copy } from "lucide-react";
import { imageGenInfo, videoGenInfo } from "@/lib/generationInfo";

function PromptBox({ prompt, note }: { prompt: string; note?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  };
  return (
    <details className="rounded-lg border border-if-border bg-if-canvas p-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-if-text">프롬프트 보기 {note && <span className="font-normal text-amber-300">· {note}</span>}</summary>
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-if-muted">{prompt}</pre>
      <button type="button" onClick={() => void copy()} className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
        <Copy className="h-3 w-3" /> {copied ? "복사했습니다" : "프롬프트 복사"}
      </button>
    </details>
  );
}

/** 사진 상세 아래 */
export function ImageGenerationInfo({ config }: { config: Record<string, unknown> | null | undefined }) {
  const info = imageGenInfo(config);
  return (
    <section data-gen-info="image" className="space-y-2 rounded-xl border border-if-border bg-if-surface p-3">
      <h3 className="text-xs font-bold text-if-text">생성 정보</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
        <dt className="text-if-muted">이미지 모델</dt><dd data-gen-model className="text-if-text">{info.model}</dd>
        <dt className="text-if-muted">화질·비율</dt><dd className="text-if-text">{info.quality} · {info.ratio}</dd>
      </dl>
      {info.prompt
        ? <PromptBox prompt={info.prompt} note={info.promptSaved ? undefined : "예전 사진이라 저장된 설정으로 다시 만든 참고용"} />
        : <p className="text-[11px] text-if-muted">프롬프트를 확인할 수 없습니다.</p>}
    </section>
  );
}

/** AI 영상 한 개 아래 */
export function VideoGenerationInfo({ item }: { item: { model: string; seconds: number; prompt?: string; motion?: string } }) {
  const info = videoGenInfo(item);
  return (
    <div data-gen-info="video" className="space-y-1 text-[10px]">
      <p data-gen-model className="truncate font-semibold text-if-text" title={info.model}>{info.model} · {info.seconds}초</p>
      {info.motion && <p className="truncate text-if-muted" title={info.motion}>움직임: {info.motion}</p>}
      <PromptBox prompt={info.prompt} note={info.promptSaved ? undefined : "예전 영상이라 기본 틀로 다시 만든 참고용"} />
    </div>
  );
}
