"use client";

// 오늘 수집 사용량(2026-11-24) — 하루 상한에 닿으면 확장이 쉬는데 웹에서는 이유가 안 보이던 문제.
// 이 브라우저의 확장에 숫자만 물어본다. 확장이 없거나 연결 전이면 아무것도 그리지 않는다(다른 안내가 이미 있음).
import { useEffect, useState } from "react";
import { askExtension } from "@/lib/extensionBridge";
import { readDailyUsage, type DailyUsageView, type UsagePing } from "@/lib/dailyUsage";

export function DailyUsage() {
  const [view, setView] = useState<DailyUsageView | null>(null);
  useEffect(() => {
    let alive = true;
    void askExtension<UsagePing>("ping", 2500).then((p) => {
      if (alive) setView(readDailyUsage(p));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!view || view.kind === "missing" || view.kind === "disconnected") return null;
  if (view.kind === "unknown") {
    return (
      <div className="rounded-xl border border-[#1E293B] bg-[#0E1420] px-4 py-3 text-xs text-gray-400">
        📶 오늘 수집 사용량은 확장을 최신으로 바꾸면 여기에 보여요(지금 확장은 숫자를 알려 주지 않아요).
      </div>
    );
  }
  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center sm:gap-4 ${
        view.limitToday ? "border-amber-500/50 bg-amber-500/10 text-amber-200" : "border-[#1E293B] bg-[#0E1420] text-gray-300"
      }`}
    >
      <span className="shrink-0">
        📶 오늘 수집 사용량 <b className="font-mono text-white">{view.pagesToday}/{view.maxPages}페이지</b>
      </span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E293B] sm:max-w-[200px]" aria-hidden="true">
        <i className={`block h-full ${view.limitToday ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${view.percent}%` }} />
      </span>
      <span>
        {view.limitToday
          ? "오늘 한도에 닿아 쉬어요 — 내일 0시에 다시 시작해요"
          : "네이버 이용 제한을 막으려고 하루 상한을 둬요"}
      </span>
    </div>
  );
}
