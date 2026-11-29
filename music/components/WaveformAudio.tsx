"use client";

// 2026-11-29 파형 재생 바(주인님 지시, docs/PLAN_20261129_WAVEFORM_PLAYER.md).
// 브라우저 기본 재생기는 그대로 두고(키보드·속도·다운로드·다른 컴포넌트가 id로 현재 위치를 읽음 — ReplaceSectionButton),
// 그 위에 파형 막대를 붙인다. 처음에는 장식 막대, 한 번 재생하면 실제 소리 막대(AI 음악 스튜디오 v1.12 방식 그대로).
// 막대를 누르면 그 위치로 이동. 파형 값은 이 탭 메모리 + sessionStorage에만(서버 저장 없음), 실패하면 장식 막대 유지.
import { useEffect, useRef, useState } from "react";
import { peaksFromChannels, peakToHeight } from "@/lib/peaks";

const MAX_BYTES = 30 * 1024 * 1024;
const STORE_PREFIX = "music-peaks:";
const memory = new Map<string, number[]>();
const pending = new Map<string, Promise<number[] | null>>();

function readStored(key: string): number[] | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE_PREFIX + key) ?? "null");
    return Array.isArray(v) && v.every((x) => typeof x === "number") ? v : null;
  } catch {
    return null;
  }
}

async function compute(key: string, url: string, bars: number): Promise<number[] | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return null;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    try {
      const audio = await ctx.decodeAudioData(buf);
      const channels = Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, c) => audio.getChannelData(c));
      const peaks = peaksFromChannels(channels, bars);
      if (!peaks.length) return null;
      memory.set(key, peaks);
      try {
        sessionStorage.setItem(STORE_PREFIX + key, JSON.stringify(peaks));
      } catch {
        /* 저장 못 해도 계속 */
      }
      return peaks;
    } finally {
      void ctx.close().catch(() => undefined);
    }
  } catch {
    return null;
  }
}

/** enabled가 true가 된 뒤(= 한 번 재생한 뒤) 실제 막대 값. 그 전·실패 시 null. 키는 서명 주소가 아니라 변주 번호(주소는 매번 바뀜). */
function usePeaks(key: string, url: string, enabled: boolean, bars: number): number[] | null {
  const [peaks, setPeaks] = useState<number[] | null>(() => memory.get(key) ?? null);
  useEffect(() => {
    const known = memory.get(key) ?? readStored(key);
    if (known) {
      memory.set(key, known);
      setPeaks(known);
      return;
    }
    if (!enabled) return;
    let alive = true;
    let job = pending.get(key);
    if (!job) {
      job = compute(key, url, bars).finally(() => pending.delete(key));
      pending.set(key, job);
    }
    void job.then((p) => {
      if (alive && p) setPeaks(p);
    });
    return () => {
      alive = false;
    };
  }, [key, url, enabled, bars]);
  return peaks;
}

/** 실제 값이 없을 때 쓰는 장식 막대 — 번호로 정해지는 높이(가운데가 높은 모양), 소리 분석 아님. */
function decorativeBars(seed: string, bars: number): number[] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return Array.from({ length: bars }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const wave = Math.sin(((i + 0.5) / bars) * Math.PI);
    return Math.min(1, 0.15 + ((h % 1000) / 1000) * 0.5 * wave + 0.3 * wave);
  });
}

export function WaveformAudio({
  id,
  src,
  peaksKey,
  bars = 64,
  className = "",
}: {
  id?: string;
  src: string;
  peaksKey: string;
  bars?: number;
  className?: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [played, setPlayed] = useState(false);
  const [progress, setProgress] = useState(0);
  const peaks = usePeaks(peaksKey, src, played, bars);
  const heights = peaks && peaks.length ? peaks : decorativeBars(peaksKey, bars);
  const real = Boolean(peaks && peaks.length);
  const done = progress * heights.length;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onPlay = () => setPlayed(true);
    const onTime = () => {
      const d = el.duration;
      setProgress(Number.isFinite(d) && d > 0 ? Math.min(1, el.currentTime / d) : 0);
    };
    el.addEventListener("play", onPlay);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("seeked", onTime);
    el.addEventListener("ended", onTime);
    return () => {
      el.removeEventListener("play", onPlay);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("seeked", onTime);
      el.removeEventListener("ended", onTime);
    };
  }, []);

  function seekTo(e: React.MouseEvent<HTMLButtonElement>) {
    const el = audioRef.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = rect.width > 0 ? Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) : 0;
    const d = el.duration;
    if (Number.isFinite(d) && d > 0) {
      el.currentTime = frac * d;
      setProgress(frac);
    }
    if (el.paused) void el.play().catch(() => undefined);
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      <button
        type="button"
        onClick={seekTo}
        title={real ? "누른 위치로 이동" : "재생하면 실제 파형이 나타납니다 · 누른 위치로 이동"}
        aria-label="파형 — 누른 위치로 재생 이동"
        data-real-wave={real ? "true" : "false"}
        className="flex h-10 w-full items-center gap-[2px] rounded-lg bg-[#14141f] px-2 cursor-pointer hover:bg-[#1b1b2a] transition-colors"
      >
        {heights.map((v, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`w-full max-w-[4px] rounded-full ${i < done ? "bg-orange-500" : real ? "bg-orange-500/35" : "bg-zinc-600/40"}`}
            style={{ height: `${peakToHeight(v)}%` }}
          />
        ))}
      </button>
      <audio ref={audioRef} id={id} controls src={src} className="w-full opacity-90 hover:opacity-100" />
    </div>
  );
}
