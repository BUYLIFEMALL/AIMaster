"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { Connection, ConnectionState } from "@/lib/connections";
import { isConnectKey } from "@/lib/connectApps";
import { ConnectForm, type AppState } from "./ConnectForm";

// 콘텐츠 올릴 플랫폼 — 연결 상태·연결하기(2026-11-23). 연결 화면은 각 전용 프로그램(새 탭), 돌아오면 다시 읽는다.
const STATE: Record<ConnectionState, { text: string; cls: string; action: string }> = {
  ok: { text: "연결됨", cls: "text-emerald-400", action: "연결 관리" },
  scope: { text: "게시 권한 추가 필요", cls: "text-amber-300", action: "권한 추가" },
  reconnect: { text: "다시 연결 필요", cls: "text-amber-300", action: "다시 연결" },
  none: { text: "연결 안 됨", cls: "text-red-300", action: "연결하기" },
};

export function ConnectionsPanel() {
  const [items, setItems] = useState<Connection[] | null>(null);
  const [error, setError] = useState("");
  const [apps, setApps] = useState<Record<string, AppState>>({});
  const loadApps = () =>
    fetch("/api/connect", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setApps(d.apps ?? {}))
      .catch(() => setError("앱 등록 상태를 불러오지 못했습니다."));
  useEffect(() => { void loadApps(); }, []);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/connections", { cache: "no-store" })
        .then(async (r) => ({ ok: r.ok, d: await r.json() }))
        .then(({ ok, d }) => {
          if (!alive) return;
          if (!ok) return setError(d.error || "연결 상태를 불러오지 못했습니다.");
          setError("");
          setItems(d.connections ?? []);
        })
        .catch(() => alive && setError("연결 상태를 불러오지 못했습니다."));
    void load();
    window.addEventListener("focus", load);
    return () => { alive = false; window.removeEventListener("focus", load); };
  }, []);

  return (
    <section className="space-y-2" data-connections>
      <h2 className="pt-1 text-sm font-bold text-if-text">콘텐츠 올릴 플랫폼 연동</h2>
      <p className="text-[11px] text-if-muted break-keep">회원 본인 계정을 한 번 연결하면 AIMaster 프로그램들이 함께 씁니다. 쓰레드·인스타·유튜브는 여기서 바로 연결하며, 동의 화면은 새 탭에서 열립니다.</p>
      {error && <p role="alert" className="text-[11px] text-red-300">{error}</p>}
      {!items && !error && <p className="text-[11px] text-if-muted">연결 상태를 확인하고 있어요...</p>}
      <div className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items?.map((c) => (
          <div key={c.key} data-connection={c.key} className="space-y-1.5 rounded-2xl border border-if-border bg-if-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-if-text">{c.label}</h3>
              <span className={`text-[11px] font-bold ${STATE[c.state].cls}`}>{STATE[c.state].text}</span>
            </div>
            {c.username && <p className="truncate text-[11px] text-if-muted">{c.username}</p>}
            <p className="text-[11px] text-if-muted">{c.canPost ? (c.key === "threads" || c.key === "youtube" ? "이 프로그램에서 바로 게시 가능 · 예약은 준비 중" : "이 프로그램에서 바로 게시·예약 가능") : "연결 확인만 가능 · 여기서 올리기는 준비 중"}</p>
            {isConnectKey(c.key) ? (
              <ConnectForm platform={c.key} app={apps[c.key]} connected={c.state !== "none"} programUrl={c.connectUrl} onSaved={() => void loadApps()} />
            ) : c.connectUrl && (
              <a href={c.connectUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:underline">
                {STATE[c.state].action} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ))}
      </div>
      <p className="text-[11px] text-if-muted break-keep">네이버 블로그·티스토리는 공식 게시 API가 없어 크롬 확장 방식이 필요하며, 이 프로그램에서는 아직 준비 중입니다.</p>
    </section>
  );
}
