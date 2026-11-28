"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import { signOutAction } from "@/lib/actions/auth";
import { useDismiss } from "@/components/studio/useDismiss";
import { queueBadgeText, useQueueCount } from "@/components/studio/useQueueCount";
import { useEngine } from "@/components/studio/useEngine";

// 메뉴는 화면이 생길 때마다 여기에 한 줄씩 넣는다(데스크톱과 위쪽 접는 메뉴가 같은 목록을 쓴다).
// 묶음 제목 + 아이콘 + 제목 + 한 줄 설명 — AI 이미지 스튜디오와 같은 좌측 메뉴 방식(2026-11-25 주인님 지시).
const MENU_GROUPS = [
  {
    title: "이미지 작업",
    items: [
      { href: "/create", icon: "🎨", label: "이미지 생성", desc: "그림 설명 입력 & 내 PC로 그리기" },
      { href: "/queue", icon: "📋", label: "작업 대기열", desc: "맡긴 그림을 차례로 그리는 순서" },
      { href: "/jobs", icon: "🖼", label: "작업 결과 갤러리", desc: "진행 확인 및 완성 그림 저장" },
      { href: "/prompts", icon: "📝", label: "화풍 프롬프트 게시판", desc: "기본 예시와 나만의 프롬프트" },
      { href: "/engine", icon: "💻", label: "내 PC 엔진", desc: "엔진 연결·설치 & 모델 관리" },
    ],
  },
  {
    title: "도움말 & 설정",
    items: [
      { href: "/guide", icon: "📖", label: "연동 & 사용 매뉴얼", desc: "" },
      { href: "/settings", icon: "🔑", label: "API키등록·플랫폼연동", desc: "" },
    ],
  },
];

export function Sidebar({ email, memberId }: { email: string; memberId: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // 「작업 대기열」 옆 숫자 — 대기·진행 중인 그림 개수(무료음악 사이드바와 같은 방식, 0이면 숨김)
  // 회원별 엔진 연결 계층은 화면들과 같은 것(useEngine)을 쓰고, 회원이 바뀌면 숫자가 바로 비워진다(useQueueCount)
  const queued = useQueueCount(useEngine(memberId));
  const badge = queueBadgeText(queued);
  // 위쪽 접는 메뉴: Esc로 닫고, 닫히면 메뉴 버튼으로 초점이 돌아간다(키보드만으로 여닫을 수 있게).
  const menuButton = useDismiss(open, () => setOpen(false));

  const nav = (
    <div className="flex h-full flex-col overflow-y-auto p-4">
      <div className="border-b border-[var(--line)] pb-4">
        <Link href="/engine" onClick={() => setOpen(false)} className="flex items-center gap-3 text-[var(--ink)]">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0891b2] via-[#22d3ee] to-[#a3e635] text-xl text-[#082f49] shadow-sm shadow-cyan-500/20">
            🎨
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold">{APP_NAME}</span>
            <span className="mt-1 inline-block rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/12 px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">{APP_VERSION}</span>
          </span>
        </Link>
        <a href="https://www.buylife.xyz/programs" className="mt-3 block text-xs text-[var(--muted)] transition-colors hover:text-[var(--accent)]">
          ← 다른 프로그램 보기
        </a>
      </div>

      {/* 메뉴만 늘어나고 줄어든다. 계정은 마지막 메뉴 바로 아래에 붙인다(SIDEBAR_LAYOUT_STANDARD). */}
      <nav aria-label="주 메뉴" className="mt-3 min-h-0 overflow-y-auto">
        {MENU_GROUPS.map((g, gi) => (
          <div key={g.title} className={gi > 0 ? "mt-3 border-t border-[var(--line)] pt-3" : ""}>
            <p className="px-2 pb-1.5 text-xs font-semibold text-[var(--muted)]">{g.title}</p>
            <div className="space-y-1">
              {g.items.map((m) => (
                <Link
                  key={m.href}
                  href={m.href}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === m.href ? "page" : undefined}
                  className={`flex min-h-11 items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                    pathname === m.href ? "border-[var(--accent)]/35 bg-[var(--accent)]/12 shadow-xs" : "border-transparent hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <span aria-hidden="true" className="mt-0.5 w-5 shrink-0 text-center text-base leading-5">
                    {m.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-bold leading-5 ${pathname === m.href ? "text-[var(--accent)]" : "text-[var(--ink)]"}`}>{m.label}</span>
                    {m.desc && <span className="mt-0.5 block text-xs leading-4 text-[var(--muted)]">{m.desc}</span>}
                  </span>
                  {m.href === "/queue" && badge && (
                    <span data-testid="queue-badge" className="ml-auto mt-0.5 shrink-0 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-black" aria-label={`대기·진행 ${queued}개`}>
                      {badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-3 shrink-0 border-t border-[var(--line)] pt-3">
        <p className="truncate px-2 text-xs text-[var(--muted)]" title={email}>
          {email || "로그인 계정"}
        </p>
        <form action={signOutAction} className="mt-1">
          <button type="submit" className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[15px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]">
            <span aria-hidden="true" className="w-5 text-center">
              ↪
            </span>
            로그아웃
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)] md:flex">{nav}</aside>

      <div className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/engine" className="flex items-center gap-2 text-sm font-extrabold text-[var(--ink)]">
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
