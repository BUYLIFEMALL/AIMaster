"use client";

import { useCallback, useRef, useState } from "react";
import { Play, RotateCcw, X, Check } from "lucide-react";

import type { FeatureScene } from "@/lib/references/aimaster-class";

// 범용 "적용 전/후" 데모 렌더러.
// scene 대본(initial·action·before·steps·after·edge)만으로 백엔드 없이 브라우저 안에서 시뮬레이션한다.
// [동작 실행]을 누르면 적용 전(문제)은 즉시, 적용 후(해결)는 steps를 순서대로 밝힌 뒤 결과를 보여 준다.
export default function DemoStage({ scene }: { scene: FeatureScene }) {
  const [ran, setRan] = useState(false);
  const [revealed, setRevealed] = useState(0); // 밝혀진 step 수
  const [done, setDone] = useState(false);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const run = useCallback(() => {
    clearTimers();
    setRan(true);
    setRevealed(0);
    setDone(false);
    scene.steps.forEach((_, i) => {
      timers.current.push(
        window.setTimeout(() => setRevealed(i + 1), 500 * (i + 1)),
      );
    });
    timers.current.push(
      window.setTimeout(() => setDone(true), 500 * (scene.steps.length + 1)),
    );
  }, [scene.steps]);

  const reset = useCallback(() => {
    clearTimers();
    setRan(false);
    setRevealed(0);
    setDone(false);
  }, []);

  return (
    <div className="rounded-xl border border-white/10 bg-dark/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-gold-light">직접 눌러 보세요</p>
        {ran ? (
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs text-gray-200 transition hover:bg-white/10"
          >
            <RotateCcw size={13} aria-hidden="true" /> 다시
          </button>
        ) : null}
      </div>

      {/* 시작 상태 + 조작 */}
      <div className="mt-3 rounded-lg border border-white/10 bg-surface px-3 py-2">
        <p className="text-xs text-gray-400">
          <span className="text-gray-500">시작 · </span>
          {scene.initial}
        </p>
        <p className="mt-1 text-xs text-gray-300">
          <span className="text-gray-500">조작 · </span>
          {scene.action}
        </p>
      </div>

      {!ran ? (
        <button
          type="button"
          onClick={run}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-gold bg-gold/15 px-4 py-2 text-sm font-bold text-gold-light transition hover:bg-gold/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
        >
          <Play size={15} aria-hidden="true" /> 동작 실행
        </button>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {/* 적용 전 */}
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-red-300">
              <X size={14} aria-hidden="true" /> 적용 전
            </p>
            <p className="mt-2 text-sm leading-6 text-red-200/90">{scene.before}</p>
          </div>

          {/* 적용 후 */}
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Check size={14} aria-hidden="true" /> 적용 후
            </p>
            <ol className="mt-2 space-y-1.5">
              {scene.steps.map((step, i) => {
                const shown = revealed > i;
                return (
                  <li
                    key={i}
                    className={`flex items-start gap-2 text-xs leading-5 transition-opacity duration-300 ${
                      shown ? "opacity-100" : "opacity-25"
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        shown ? "bg-emerald-500/30 text-emerald-200" : "bg-white/10 text-gray-500"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className={shown ? "text-gray-200" : "text-gray-500"}>{step}</span>
                  </li>
                );
              })}
            </ol>
            <p
              className={`mt-2 border-t border-emerald-500/20 pt-2 text-sm font-semibold leading-6 text-emerald-200 transition-opacity duration-300 ${
                done ? "opacity-100" : "opacity-0"
              }`}
            >
              {scene.after}
            </p>
          </div>
        </div>
      )}

      {/* 예외 확인 */}
      <p className="mt-3 text-[11px] leading-5 text-gray-400">
        <span className="text-gray-500">예외 · </span>
        {scene.edge}
      </p>
    </div>
  );
}
