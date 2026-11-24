"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import { signOutAction } from "@/lib/actions/auth";
import { useDismiss } from "@/components/studio/useDismiss";

// 메뉴는 화면이 생길 때마다 여기에 한 줄씩 넣는다(데스크톱과 위쪽 접는 메뉴가 같은 목록을 쓴다).
const MENU = [
  { href: "/start", label: "🚀 시작하기" },
  { href: "/create", label: "🎨 만들기" },
  { href: "/jobs", label: "🖼 내 그림" },
  { href: "/engine", label: "💻 내 PC 엔진" },
  { href: "/settings", label: "⚙ API키등록·플랫폼연동" },
  { href: "/guide", label: "📖 연동 & 사용 매뉴얼" },
];

export function Sidebar({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // 위쪽 접는 메뉴: Esc로 닫고, 닫히면 메뉴 버튼으로 초점이 돌아간다(키보드만으로 여닫을 수 있게).
  const menuButton = useDismiss(open, () => setOpen(false));

  const nav = (
    <div className="flex h-full flex-col overflow-y-auto p-4">
      <div className="border-b border-[var(--line)] pb-3.5">
        <Link href="/start" onClick={() => setOpen(false)} className="flex items-center gap-2.5 text-sm font-extrabold text-[var(--ink)]">
          <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0891b2] via-[#22d3ee] to-[#a3e635] text-sm text-[#082f49] shadow-sm shadow-cyan-500/20">
            🎨
          </span>
          <span className="min-w-0 truncate">{APP_NAME}</span>
        </Link>
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
          <span className="rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/12 px-2 py-0.5 font-bold text-[var(--accent)]">{APP_VERSION}</span>
          <span>GPU Forge HUD</span>
        </div>
        <a href="https://www.buylife.xyz/programs" className="mt-2.5 block text-[11px] text-[var(--muted)] transition-colors hover:text-[var(--accent)]">
          ← 다른 프로그램 보기
        </a>
      </div>

      {/* 메뉴만 늘어나고 줄어든다. 계정은 마지막 메뉴 바로 아래에 붙인다(SIDEBAR_LAYOUT_STANDARD). */}
      <nav aria-label="주 메뉴" className="mt-3 min-h-0 space-y-1 overflow-y-auto">
        {MENU.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            onClick={() => setOpen(false)}
            aria-current={pathname === m.href ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-xl border px-3 py-2 text-sm transition-colors ${
              pathname === m.href
                ? "border-[var(--accent)]/35 bg-[var(--accent)]/12 font-bold text-[var(--accent)] shadow-xs"
                : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            }`}
          >
            {m.label}
          </Link>
        ))}
      </nav>

      <div className="mt-3 flex shrink-0 items-center justify-between gap-2 border-t border-[var(--line)] pt-3 text-[11px] text-[var(--muted)]">
        <span className="truncate" title={email}>
          {email || "로그인 계정"}
        </span>
        <form action={signOutAction}>
          <button type="submit" className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 py-1 font-semibold hover:bg-[var(--surface-2)] hover:text-[var(--ink)]">
            로그아웃
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)] md:flex">{nav}</aside>

      <div className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/start" className="flex items-center gap-2 text-sm font-extrabold text-[var(--ink)]">
            <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-xs text-[#082f49]">🎨</span>
            <span>{APP_NAME}</span>
          </Link>
          <button type="button" ref={menuButton} aria-label={open ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={open} aria-controls="top-menu" onClick={() => setOpen((v) => !v)} className="inline-flex h-10 w-10 min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--bg)] text-lg text-[var(--ink)]">
            {open ? "✕" : "☰"}
          </button>
        </div>
        {open && (
          <div id="top-menu" className="max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-[var(--line)]">
            {nav}
          </div>
        )}
      </div>
    </>
  );
}
