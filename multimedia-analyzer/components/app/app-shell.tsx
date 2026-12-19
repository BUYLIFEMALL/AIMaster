"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AccountMenu } from "@/components/auth/account-menu";
import { ProtectedContent, SessionBoundary } from "@/components/auth/session-boundary";
import { BrandMark } from "@/components/ui/brand-logo";
import { MENU, PATHS, PROGRAMS_URL } from "@/lib/app-paths";
import { appConfig } from "@/lib/config/app";
import { APP_VERSION } from "@/lib/version";
import s from "./app-shell.module.css";

export type AnalyzerTheme = "image" | "audio" | "video";

// 모든 화면이 함께 쓰는 틀: 위쪽 이름·메뉴·계정 + 본문. 세 작업 화면은 끼운 모드(embedded)로 본문에 들어온다.
// 본문은 ProtectedContent가 가린다(로그인이 끝나거나 계정이 바뀌면). guard는 본문이 사라져도 남아 있어야 하는 정리 컴포넌트 자리.
export function AppShell({ account, path, theme, guard, children }: {
  account: string; path: string; theme?: AnalyzerTheme; guard?: ReactNode; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  return <SessionBoundary account={account}>
    {guard}
    <div className={s.console}>
      <header className={s.header}>
        <div className={s.top}>
          <Link className={s.brand} href={PATHS.home} prefetch={false} aria-current={path === PATHS.home ? "page" : undefined}>
            <BrandMark size={32} /><span>{appConfig.name}</span><span className={s.version}>{APP_VERSION}</span>
          </Link>
          <button ref={toggle} type="button" className={s.toggle} aria-expanded={open} aria-controls={menuId}
            aria-label={open ? "메뉴 닫기" : "메뉴 열기"} onClick={() => setOpen(value => !value)}>
            <span aria-hidden="true">{open ? "✕" : "☰"}</span>
          </button>
        </div>
        <div id={menuId} className={s.bar} data-open={open || undefined}>
          <nav className={s.menu} aria-label={`${appConfig.name} 메뉴`}>
            {MENU.map(item => <Link key={item.href} href={item.href} prefetch={false} aria-current={path === item.href ? "page" : undefined}
              onClick={() => setOpen(false)}><span aria-hidden="true">{item.icon}</span>{item.label}</Link>)}
          </nav>
          <div className={s.side}>
            <AccountMenu email={account} showEmailOnMobile />
            <a className={s.more} href={PROGRAMS_URL}>← 다른 프로그램 보기</a>
          </div>
        </div>
      </header>
      <main id="main-content" className={s.main} data-analyzer-theme={theme}>
        <ProtectedContent>{children}</ProtectedContent>
      </main>
    </div>
  </SessionBoundary>;
}
