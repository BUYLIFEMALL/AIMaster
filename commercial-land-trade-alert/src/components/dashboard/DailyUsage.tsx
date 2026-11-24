"use client";

// 오늘 수집 사용량(2026-11-24) — 하루 상한에 닿으면 확장이 쉬는데 웹에서는 이유가 안 보이던 문제.
// 이 브라우저의 확장에 숫자만 물어본다(로그인 계정을 함께 보내 확장 연결 계정과 같을 때만 받음).
// 확장이 없음·연결 전·다른 계정·숫자 못 받음이면 아무것도 그리지 않는다(숫자를 지어내지 않음).
import { useEffect, useState } from "react";
import { askExtension } from "@/lib/extensionBridge";
import { readDailyUsage, type DailyUsageView, type UsagePing } from "@/lib/dailyUsage";

export function DailyUsage({ email }: { email: string }) {
  // 받은 결과에 물어본 계정을 붙여 둔다 — 화면 계정이 바뀌면 새 응답이 오기 전에도 이전 계정 숫자를 그리지 않는다(Mac 검수 msg_d8ff5b9621e5)
  const [answer, setAnswer] = useState<{ email: string; view: DailyUsageView } | null>(null);
  useEffect(() => {
    let alive = true;
    void askExtension<UsagePing>("ping", 2500, { email }).then((p) => {
      if (alive) setAnswer({ email, view: readDailyUsage(p) });
    });
    return () => {
      alive = false;
    };
  }, [email]);

  const view = answer && answer.email === email ? answer.view : null;
  if (!view || view.kind === "missing" || view.kind === "disconnected" || view.kind === "mismatch" || view.kind === "unavailable") return null;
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
          ? "오늘 한도에 닿아 쉬어요 — 날짜가 바뀐 뒤(한국 시간) 다음 예약 회차부터 다시 모아요"
          : "네이버 이용 제한을 막으려고 하루 상한을 둬요"}
      </span>
    </div>
  );
}
