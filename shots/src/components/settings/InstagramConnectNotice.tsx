"use client";

// 2026-11-20 MOV-SHOTS-IG-CONFIG-ID A2: 인스타 연결 콜백이 돌려준 실패 이유(?error=instagram_connect_failed&reason=…)를
// 정해진 한 줄 안내로 보여 준다. 주소의 다른 값은 화면에 쓰지 않는다(이유 코드는 허용 목록으로만 해석).
import { useSearchParams } from "next/navigation";
import { connectFailMessage, parseConnectFailReason } from "@/lib/instagram/connectError";

export function InstagramConnectNotice({ className }: { className?: string }) {
  const searchParams = useSearchParams();
  if (searchParams.get("error") !== "instagram_connect_failed") return null;
  const message = connectFailMessage(parseConnectFailReason(searchParams.get("reason")));
  return (
    <p role="alert" className={className ?? "mb-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs leading-relaxed text-red-700"}>
      ⚠️ 연결 실패 — {message}
    </p>
  );
}
