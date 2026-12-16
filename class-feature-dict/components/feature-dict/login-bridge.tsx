"use client";

// 비로그인 방문자를 메인 로그인으로 보내기 전에, 서버가 볼 수 없는 위치 표시(#feat-F-###)를 ?f= 로 옮긴다.
// 목적지는 항상 메인 로그인이고, 돌아올 곳은 이 앱 첫 화면(+ 검사한 기능 번호)뿐이다.
import { useEffect } from "react";

import { featureIdFromHash, returnPath } from "@/lib/returnState";
import { APP_URL, loginUrl } from "@/lib/site";

export default function LoginBridge({ initialFeatureId, knownIds }: { initialFeatureId: string | null; knownIds: string[] }) {
  const fallback = loginUrl(`${APP_URL}${returnPath(initialFeatureId, new Set(knownIds))}`);
  useEffect(() => {
    const id = initialFeatureId ?? featureIdFromHash(window.location.hash);
    window.location.replace(loginUrl(`${APP_URL}${returnPath(id, new Set(knownIds))}`));
  }, [initialFeatureId, knownIds]);
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#ffffff] p-6 text-center text-sm text-[#475569]">
      <p>
        로그인 화면으로 이동합니다.{" "}
        <a href={fallback} className="font-semibold text-[#2563eb] underline">
          이동하지 않으면 여기를 눌러 주세요
        </a>
      </p>
    </main>
  );
}
