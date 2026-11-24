"use client";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { stepNav } from "@/lib/steps";

export function Shell({ email, children }: { email?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  // 단계 화면 위 「n/8 · 다음 단계 →」 막대(2026-11-24 IMP-03, 휴대폰에서 메뉴가 접혀 있어도 다음 단계로 바로 이동)
  const nav = stepNav(pathname);
  return (
    <div className="app-shell">
      <Sidebar userEmail={email} currentPath={pathname} />
      <main className="main-workspace"><div className="workspace-content">
        {nav && <nav className="step-bar" aria-label="작업 단계 이동">
          {nav.prev ? <a className="link-button" href={nav.prev.href}>← {nav.prev.name}</a> : <span />}
          <span className="step-bar-now"><b>{nav.index + 1}/{nav.total}</b> {nav.current.name}</span>
          {nav.next ? <a className="link-button" href={nav.next.href}>다음: {nav.next.name} →</a> : <span className="muted">마지막 단계입니다</span>}
        </nav>}
        {children}
      </div></main>
    </div>
  );
}
