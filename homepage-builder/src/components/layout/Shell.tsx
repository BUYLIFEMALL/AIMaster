"use client";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Sidebar, type SideNavData } from "./Sidebar";
import { OwnerProvider } from "./OwnerContext";

export function Shell({ email, nav, children }: { email?: string; nav: SideNavData; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <OwnerProvider value={email ?? ""}>
      <div className="app-shell">
        <Suspense fallback={<aside className="desktop-sidebar" />}><Sidebar userEmail={email} currentPath={pathname} nav={nav} /></Suspense>
        <main className="main-workspace"><div className={pathname.startsWith("/studio") ? "workspace-content is-wide" : "workspace-content"}>{children}</div></main>
      </div>
    </OwnerProvider>
  );
}
