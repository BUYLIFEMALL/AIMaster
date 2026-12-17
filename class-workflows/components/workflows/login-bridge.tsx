"use client";

// 비로그인 방문자를 메인 로그인으로 보낸다. 돌아올 곳은 이 앱 안의 안전한 경로(목록 "/" 또는 상세 "/w-###")뿐이다.
import { useEffect } from "react";
import { APP_URL, loginUrl } from "@/lib/site";

export default function LoginBridge({ returnTo }: { returnTo: string }) {
  const safe = /^\/(?:w-\d{3})?$/.test(returnTo) ? returnTo : "/";
  const target = loginUrl(`${APP_URL}${safe}`);
  useEffect(() => {
    window.location.replace(target);
  }, [target]);
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#ffffff] p-6 text-center text-sm text-[#475569]">
      <p>
        로그인 화면으로 이동합니다.{" "}
        <a href={target} className="font-semibold text-[#2563eb] underline">
          이동하지 않으면 여기를 눌러 주세요
        </a>
      </p>
    </main>
  );
}
