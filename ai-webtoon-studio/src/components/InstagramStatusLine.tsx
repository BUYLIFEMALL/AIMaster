"use client";
// 설정 창(「API키등록·플랫폼연동」) 안의 인스타그램 연결 상태 한 줄 — 2026-11-24, CC-SNS-01.
// 왜: 연결 여부가 STEP 4 게시 칸에서야 보여, 설정 창을 열어도 연결됐는지 알 수 없었다(2026-11-13 점검 「설정 창에 인스타그램 연결 상태가 없음」).
// 조회는 게시 칸과 같은 /api/instagram(공용 insta_accounts, INSTA 포스팅 자동화에서 한 번 연결한 값). 연결은 여기서 하지 않고 INSTA로 안내한다.
import React, { useEffect, useState } from "react";

import { INSTA_CONNECT_FALLBACK, instaStatusText, type InstaStatus as Status } from "@/lib/instaStatus";

export function InstagramStatusLine() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/instagram", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setStatus(d))
      .catch(() => alive && setStatus({ connected: false, username: "", expired: false, connectUrl: INSTA_CONNECT_FALLBACK }));
    return () => { alive = false; };
  }, []);
  const { tone, text } = instaStatusText(status);
  return (
    <div className="space-y-1.5" data-insta-status={tone}>
      <label className="block font-bold text-slate-200">인스타그램 연결</label>
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span className={tone === "ok" ? "font-bold text-emerald-300" : tone === "warn" ? "text-amber-300" : "text-slate-400"}>{text}</span>
        {tone === "warn" && (
          <a href={status?.connectUrl || INSTA_CONNECT_FALLBACK} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-pink-500 px-2.5 py-1 text-[11px] font-bold text-white">
            INSTA에서 연결하기
          </a>
        )}
      </div>
    </div>
  );
}
