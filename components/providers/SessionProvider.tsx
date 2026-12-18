"use client";

import { useEffect } from "react";

export default function SessionProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let stopped = false;
    const heartbeat = async () => {
      try {
        const res = await fetch("/api/session/heartbeat", { method: "POST" });
        if (res.status === 401 && !stopped) {
          stopped = true;
          clearInterval(interval);
          const params = new URLSearchParams({
            session_expired: "true",
            redirect: window.location.pathname + window.location.search,
          });
          window.location.replace(`/login?${params}`);
        }
      } catch {
        // 네트워크 오류 — 무시 (다음 heartbeat에서 재시도)
      }
    };

    const interval = setInterval(heartbeat, 60 * 1000);
    void heartbeat();

    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, []);

  return <>{children}</>;
}
