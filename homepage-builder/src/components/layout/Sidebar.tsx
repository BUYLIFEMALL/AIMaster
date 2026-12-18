"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, ChevronDown, KeyRound, LayoutDashboard, LayoutGrid, LayoutTemplate, LogOut, Menu, Star, X } from "lucide-react";
import { APP_NAME, APP_VERSION, MAIN_SITE } from "@/lib/version";
import { useBookmarks } from "@/lib/client/bookmarks";

export type SideNavData = {
  templateCats: { name: string; count: number }[];
  blockKinds: { name: string; count: number }[];
  templateTotal: number;
  blockTotal: number;
};

export function Sidebar({ userEmail, currentPath, nav }: { userEmail?: string; currentPath: string; nav: SideNavData }) {
  const sp = useSearchParams();
  const view = sp.get("view") ?? (currentPath.startsWith("/library/block") ? "blocks" : "templates");
  const cat = sp.get("cat") ?? "";
  const kind = sp.get("kind") ?? "";
  const onLibrary = currentPath.startsWith("/library");
  const [open, setOpen] = useState(false);
  const [openT, setOpenT] = useState(view === "templates" || !onLibrary);
  const [openB, setOpenB] = useState(view === "blocks");
  const [moreB, setMoreB] = useState(false);
  const [error, setError] = useState("");
  const { items: bookmarks } = useBookmarks(userEmail ?? "");

  async function logout() {
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error();
      window.location.assign("/login");
    } catch {
      setError("로그아웃에 실패했습니다. 다시 시도해 주세요.");
    }
  }

  const sub = (href: string, label: string, count: number | null, active: boolean) => (
    <a key={href} href={href} className="sub-item" aria-current={active ? "page" : undefined}>
      <span>{label}</span>{count !== null && <small>{count}</small>}
    </a>
  );
  const kinds = moreB ? nav.blockKinds : nav.blockKinds.slice(0, 12);

  const menu = (
    <>
      <div className="sidebar-brand">
        <a href="/dashboard" className="brand-row">
          <span className="brand-icon brand-emoji" aria-hidden="true">🖥️</span>
          <div className="brand-title-wrap">
            <strong className="brand-title-2line">
              <span>홈페이지 제작</span>
              <span>자동화</span>
            </strong>
            <span className="version-pill">{APP_VERSION}</span>
          </div>
        </a>
        <a className="other-programs" href={`${MAIN_SITE}/programs`}>← 다른 프로그램 보기</a>
      </div>
      <nav className="sidebar-nav" aria-label="프로그램 메뉴">
        <a className="nav-item dash-nav" aria-current={currentPath === "/dashboard" ? "page" : undefined} href="/dashboard">
          <LayoutDashboard size={17} /><span>대시보드</span>
        </a>
        <p className="nav-caption" style={{ marginTop: "12px" }}>만들기 흐름</p>
        <a className="flow-item" aria-current={onLibrary && view === "templates" ? "page" : undefined} href="/library">
          <span className="step-number">1</span><div><strong>템플릿 고르기</strong><small>업종 · 스타일 {nav.templateTotal}종</small></div>
        </a>
        <a className="flow-item" aria-current={onLibrary && view === "blocks" ? "page" : undefined} href="/library?view=blocks">
          <span className="step-number">2</span><div><strong>블록 서재</strong><small>디자이너 블록 {nav.blockTotal}개</small></div>
        </a>
        <a className="flow-item" aria-current={currentPath.startsWith("/projects") || currentPath.startsWith("/studio") ? "page" : undefined} href="/projects">
          <span className="step-number">3</span><div><strong>편집 · 공개</strong><small>내 프로젝트 · AI 문구 · 사진 · 공개</small></div>
        </a>

        <div className="utility-menu">
          <a className="nav-item bm-nav" aria-current={view === "bookmarks" ? "page" : undefined} href="/library?view=bookmarks">
            <Star size={17} /><span>북마크</span><small className="nav-count">{bookmarks.length}</small>
          </a>

          <button type="button" className="nav-item nav-group" aria-expanded={openT} onClick={() => setOpenT((v) => !v)}>
            <LayoutTemplate size={17} /><span>템플릿</span><ChevronDown size={15} className="chev" />
          </button>
          {openT && (
            <div className="sub-list">
              {sub("/library", "전체", nav.templateTotal, onLibrary && view === "templates" && !cat)}
              {nav.templateCats.map((c) => sub(`/library?cat=${encodeURIComponent(c.name)}`, c.name, c.count, view === "templates" && cat === c.name))}
            </div>
          )}

          <button type="button" className="nav-item nav-group" aria-expanded={openB} onClick={() => setOpenB((v) => !v)}>
            <LayoutGrid size={17} /><span>블록</span><ChevronDown size={15} className="chev" />
          </button>
          {openB && (
            <div className="sub-list">
              {sub("/library?view=blocks", "전체", nav.blockTotal, view === "blocks" && !kind)}
              {kinds.map((k) => sub(`/library?view=blocks&kind=${encodeURIComponent(k.name)}`, k.name, k.count, view === "blocks" && kind === k.name))}
              {nav.blockKinds.length > 12 && (
                <button type="button" className="sub-more" onClick={() => setMoreB((v) => !v)}>{moreB ? "접기" : `종류 더 보기 (${nav.blockKinds.length - 12})`}</button>
              )}
            </div>
          )}

          <a className="nav-item" aria-current={currentPath.startsWith("/settings") ? "page" : undefined} href="/settings"><KeyRound size={17} /><span>API키등록·플랫폼연동</span></a>
          <a className="nav-item guide-link" href="/docs"><BookOpen size={17} /><span>📖 연동 & 사용 매뉴얼</span></a>
        </div>
      </nav>
      <div className="sidebar-account">
        <p title={userEmail}>{userEmail || "로그인 계정"}</p>
        <button type="button" onClick={logout}><LogOut size={16} />로그아웃</button>
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </>
  );

  return (
    <>
      <aside className="desktop-sidebar">{menu}</aside>
      <div className="mobile-sidebar">
        <div className="mobile-header">
          <a href="/dashboard" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 800 }}>
            <span aria-hidden="true">🖥️</span>
            <strong>{APP_NAME}</strong>
            <span className="version-pill">{APP_VERSION}</span>
          </a>
          <button type="button" aria-label={open ? "메뉴 닫기" : "메뉴 열기"} onClick={() => setOpen((v) => !v)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
        {open && <div className="mobile-menu">{menu}</div>}
      </div>
    </>
  );
}
