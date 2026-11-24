"use client";

// 페르소나 → 생성 → 글 → 올리기 그림 카드(2026-11-23). 그림은 화면 모양을 단순하게 그린 SVG.
import { useState, type ReactNode } from "react";
import { GUIDE_FLOW, type GuideTarget } from "@/lib/guideFlow";

const EXAMPLE = "성수동 카페 창가에서 따뜻한 라떼를 들고 자연스럽게 웃는 오후, 폰으로 찍은 듯한 스냅";

function Face({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-22 10C-24-30 24-30 22 10L24 30H-24Z" fill="#4a2f3f" />
      <path d="M-30 58C-28 34 28 34 30 58Z" fill="#f472b6" />
      <rect x="-6" y="18" width="12" height="18" fill="#e8b99f" />
      <circle cy="4" r="18" fill="#f5cdb6" />
      <path d="M-18 0C-12-16 14-18 18 2C6 0-2-6-4-11C-8-4-12 0-18 0Z" fill="#4a2f3f" />
      <circle cx="-7" cy="6" r="2" fill="#33222b" />
      <circle cx="7" cy="6" r="2" fill="#33222b" />
      <path d="M-5 13Q0 17 5 13" fill="none" stroke="#c2556f" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

const ART: Record<(typeof GUIDE_FLOW)[number]["key"], ReactNode> = {
  persona: (
    <>
      <rect width="240" height="140" fill="#2a2048" />
      <rect x="22" y="18" width="196" height="104" rx="14" fill="#3b2d63" stroke="#8b5cf6" />
      <Face x={70} y={55} />
      <text x="120" y="52" fill="#fff" fontSize="18" fontWeight="700">하린</text>
      <text x="120" y="75" fill="#c4b5fd" fontSize="12">20대 · 긴 머리</text>
      <text x="120" y="96" fill="#c4b5fd" fontSize="12">다정한 말투</text>
    </>
  ),
  create: (
    <>
      <rect width="240" height="140" fill="#43203a" />
      {["#f59e0b", "#38bdf8", "#34d399"].map((color, i) => (
        <g key={color} transform={`translate(${14 + i * 74} 22)`}>
          <rect width="64" height="96" rx="10" fill={color} />
          <Face x={32} y={51} s={0.78} />
        </g>
      ))}
    </>
  ),
  write: (
    <>
      <rect width="240" height="140" fill="#123247" />
      <rect x="14" y="26" width="62" height="88" rx="10" fill="#f59e0b" />
      <Face x={45} y={67} s={0.76} />
      <path d="M82 70H96M90 64L97 70L90 76" fill="none" stroke="#fff" strokeWidth="2" />
      {["쓰레드", "블로그", "유튜브"].map((name, i) => (
        <g key={name} transform={`translate(104 ${16 + i * 38})`}>
          <rect width="122" height="32" rx="8" fill="#1e4d6b" />
          <text x="10" y="20" fill="#bae6fd" fontSize="12" fontWeight="700">{name}</text>
          <rect x="54" y="9" width="58" height="4" rx="2" fill="#7dd3fc" />
          <rect x="54" y="19" width="40" height="4" rx="2" fill="#7dd3fc" opacity="0.6" />
        </g>
      ))}
    </>
  ),
  post: (
    <>
      <rect width="240" height="140" fill="#123a30" />
      <rect x="16" y="14" width="66" height="112" rx="12" fill="#0b1f1a" stroke="#34d399" />
      <rect x="22" y="22" width="54" height="78" rx="6" fill="#38bdf8" />
      <Face x={49} y={57} s={0.68} />
      <rect x="25" y="106" width="48" height="13" rx="6" fill="#ec4899" />
      <text x="49" y="116" fill="#fff" fontSize="9" fontWeight="700" textAnchor="middle">올리기</text>
      {["쓰레드", "인스타그램", "쇼츠·릴스"].map((name, i) => (
        <g key={name} transform={`translate(102 ${20 + i * 36})`}>
          <rect width="124" height="28" rx="14" fill="#1b5c4a" />
          <path d="M14 14L18 18L26 9" fill="none" stroke="#6ee7b7" strokeWidth="3" />
          <text x="36" y="19" fill="#d1fae5" fontSize="12" fontWeight="700">{name}</text>
        </g>
      ))}
    </>
  ),
};

export function GuideFlow({ onGo }: { onGo: (target: GuideTarget) => void }) {
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EXAMPLE);
      setCopied("복사 완료");
    } catch {
      setCopied("직접 선택해 복사해 주세요");
    }
  };
  return (
    <section data-guide-flow className="if-card space-y-3">
      <h2 className="if-section-title">🚀 캐릭터 하나로 계속 운영하기 4단계</h2>
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GUIDE_FLOW.map((s, i) => (
          <li key={s.key} data-guide-step={s.key} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-if-border bg-if-raised">
            <svg viewBox="0 0 240 140" role="img" aria-label={s.title} className="block w-full">{ART[s.key]}</svg>
            <div className="flex flex-1 flex-col p-3">
              <p className="text-[11px] font-bold text-emerald-300">STEP {i + 1} · 약 {s.minutes}분</p>
              <h3 className="mt-1 text-sm font-extrabold text-if-text">{s.title}</h3>
              <p className="mt-1 flex-1 text-xs text-if-muted break-keep">{s.summary}</p>
              <button type="button" onClick={() => onGo(s.go)} className="mt-3 w-full rounded-lg if-gradient px-2 py-2 text-[11px] font-bold text-white cursor-pointer">{s.button}</button>
            </div>
          </li>
        ))}
      </ol>
      <div className="grid gap-3 md:grid-cols-2">
        {GUIDE_FLOW.map((s, i) => (
          <div key={s.key} className="min-w-0 rounded-xl border border-if-border bg-if-surface p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-if-text">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg if-gradient text-xs text-white">{i + 1}</span>
              {s.title}
            </h3>
            <ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-relaxed text-if-muted break-keep">
              {s.details.map((line) => <li key={line}>{line}</li>)}
            </ol>
            {s.key === "create" && (
              <div className="mt-2 rounded-lg border border-if-border bg-if-raised p-2">
                <p className="font-mono text-xs text-if-text break-keep">{EXAMPLE}</p>
                <button type="button" onClick={() => void copy()} className="mt-1 text-[11px] font-bold text-sky-300 cursor-pointer">{copied || "예시 프롬프트 복사"}</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
