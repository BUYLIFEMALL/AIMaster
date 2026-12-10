"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { setScheduledPublishingMode } from "./web-actions";

// 예약 발행 실행 방식 선택(v2.08, 2026-10-19 주인님 지시) — 두 방식 모두 선택 가능. 기본값: 운영 Vercel, 설치 키트(배포판) cron-job.org. 지침: 루트 docs/SCHEDULER_POLICY.md
type Mode = "vercel" | "cronjob";

export default function SchedulerModePicker({ initialMode, defaultMode, platformAvailable, hasKey }: { initialMode: Mode; defaultMode: Mode; platformAvailable: boolean; hasKey: boolean }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const btnRefs = useRef<Record<Mode, HTMLButtonElement | null>>({ vercel: null, cronjob: null });

  const vercelDisabled = !platformAvailable && mode !== "vercel";
  const cronjobDisabled = !hasKey && mode !== "cronjob";

  async function choose(next: Mode, focusAfter = false) {
    if (next === mode || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await setScheduledPublishingMode(next);
    setBusy(false);
    if (!result.ok) { setMessage({ ok: false, text: result.error }); return; }
    setMode(next);
    setMessage({ ok: true, text: next === "vercel" ? "Vercel 예약 호출로 바꿨습니다. 예약만 하면 자동으로 발행됩니다." : "내 cron-job.org로 바꿨습니다. 예약하면 내 cron-job.org에 작업이 자동으로 켜집니다." });
    if (focusAfter) {
      requestAnimationFrame(() => btnRefs.current[next]?.focus());
    }
  }

  function handleRadioKeyDown(current: Mode, e: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const other: Mode = current === "vercel" ? "cronjob" : "vercel";
    const otherDisabled = other === "vercel" ? vercelDisabled : cronjobDisabled;
    if (otherDisabled || busy) return;
    btnRefs.current[other]?.focus();
    void choose(other, true);
  }

  const option = (value: Mode, title: string, desc: string, disabled: boolean) => {
    const selected = mode === value;
    return <button ref={(el) => { btnRefs.current[value] = el; }} type="button" role="radio" aria-checked={selected} aria-busy={busy} tabIndex={selected ? 0 : -1} disabled={disabled || busy} onClick={() => void choose(value)} onKeyDown={(e) => handleRadioKeyDown(value, e)}
      className={`min-h-11 w-full rounded-xl border-2 p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-1 ${selected ? "border-amber-500 bg-amber-50" : "border-neutral-200 bg-white hover:border-neutral-300"} disabled:cursor-not-allowed disabled:opacity-50`}>
      <span className="flex items-center gap-2 text-sm font-bold text-neutral-900"><span aria-hidden="true" className={`inline-block h-3.5 w-3.5 rounded-full border-2 ${selected ? "border-amber-500 bg-amber-500" : "border-neutral-400"}`} />{title}</span>
      <span className="mt-1 block text-xs text-neutral-600">{desc}</span>
    </button>;
  };

  return <div className="mb-4">
    <p className="mb-2 text-xs font-semibold text-neutral-800">실행 방식 선택</p>
    <div role="radiogroup" aria-label="예약 발행 실행 방식" className="grid gap-2 sm:grid-cols-2">
      {option("cronjob", `내 cron-job.org (본인 계정)${defaultMode === "cronjob" ? " · 기본값" : ""}`, hasKey ? "본인 무료 cron-job.org가 1분마다 확인합니다. 예약하면 자동으로 켜지고, 예약이 없으면 자동으로 멈춥니다." : "아래에 본인 cron-job.org API 키를 먼저 저장하면 선택할 수 있습니다.", cronjobDisabled)}
      {option("vercel", `${defaultMode === "cronjob" ? "Vercel 예약 호출" : "AIMaster 기본 (Vercel)"}${defaultMode === "vercel" ? " · 기본값" : ""}`, platformAvailable ? "키 없이 예약만 하면 됩니다. 사이트의 Vercel 예약 호출이 1분마다 확인해 발행합니다." : "Vercel 무료(Hobby)는 자동 실행이 하루 1번뿐이라 쓸 수 없습니다. Vercel 유료(Pro)라면 설치 키트의 KIT/enable-vercel-cron으로 켠 뒤 선택하세요.", vercelDisabled)}
    </div>
    {message && <p className={`mt-2 text-xs ${message.ok ? "text-neutral-700" : "text-rose-700"}`} role={message.ok ? "status" : "alert"} aria-live="polite">{message.text}</p>}
  </div>;
}
