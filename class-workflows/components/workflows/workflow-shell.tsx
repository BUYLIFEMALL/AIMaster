"use client";

import { memo, useEffect, useRef, useState } from "react";
import { CLASS_URL } from "@/lib/site";
import { APP_VERSION } from "@/lib/version";
import { InquiryCta, InquiryDialog } from "./inquiry";

type Props = {
  fragment: string; // 검수된 본문 조각(HTML)
  page: string; // "list" | "item"
  ai: string; // "live" 등
  inqmode: string; // "live" 등
  userEmail: string;
};

declare global {
  interface Window {
    __wfBoot?: () => void;
  }
}

const OTHER_CLASS_PROGRAMS = [
  { label: "AI Class 전체 목록", href: CLASS_URL, isBack: true },
  { label: "⚡ 바이브코딩 업무자동화 바이블", href: "https://class-workflows.buylife.xyz/", isCurrent: true },
  { label: "🛠️ 바이브코딩 업무 도구 바이블", href: "https://class-work-tools.buylife.xyz/" },
  { label: "📱 업종별 디바이스 목업 바이블", href: "https://class-biz-prompts.buylife.xyz/" },
];

const WORKFLOW_CATEGORIES = [
  { id: 0, label: "📚 전체", count: 100 },
  { id: 1, label: "📝 신청 접수·참가자 관리", count: 10 },
  { id: 2, label: "📅 일정·현장 준비", count: 10 },
  { id: 3, label: "📄 문서·업무 보고", count: 10 },
  { id: 4, label: "🎪 행사·참여자 운영", count: 10 },
  { id: 5, label: "💼 영업·견적", count: 10 },
  { id: 6, label: "💬 고객 지원", count: 10 },
  { id: 7, label: "📦 주문·재고·배송", count: 10 },
  { id: 8, label: "🛠️ 맞춤 제작·생산", count: 10 },
  { id: 9, label: "📣 콘텐츠 제작·홍보", count: 10 },
  { id: 10, label: "💰 경비·정산", count: 10 },
];

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * AIMaster AI Class 1안(에디토리얼 화이트 + 틸) 좌측 고정 메뉴 프레임 (R2).
 * - 기존 wf.js의 DOM ID·data-* 인터랙션과 sessionStorage(wf_list) 상태를 100% 보존
 * - 모바일 서랍 포커스 트랩 + Esc/닫기 복귀 + 공용 저장 위젯 공식 hide-attr 연동
 */
// 본문 조각 칸: 껍데기(선택된 분야·서랍 상태)가 다시 그려져도 이 칸은 다시 쓰지 않는다.
// 다시 쓰면 wf.js가 붙잡은 목록 칸(#wf-grid)이 화면에서 떨어져 나가 분야·검색 결과가 보이지 않는다(v1.11).
const FragmentHost = memo(function FragmentHost({ html }: { html: string }) {
  return <div className="aim-main-inner" dangerouslySetInnerHTML={{ __html: html }} />;
});

export default function WorkflowShell({ fragment, page, ai, inqmode, userEmail }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<number>(0);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const firstLinkRef = useRef<HTMLAnchorElement | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);
  const mobbarRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const b = document.body;
    b.dataset.page = page;
    b.dataset.assets = "/wf/";
    if (ai) b.dataset.ai = ai;
    else delete b.dataset.ai;
    if (inqmode) b.dataset.inqmode = inqmode;
    else delete b.dataset.inqmode;

    if (!document.getElementById("wf-main-script")) {
      const s = document.createElement("script");
      s.id = "wf-main-script";
      s.type = "module";
      s.src = "/wf/wf.js";
      document.body.appendChild(s);
    } else if (typeof window.__wfBoot === "function") {
      window.__wfBoot();
    }
  }, [page, ai, inqmode, fragment]);

  // 목록 페이지에서는 sessionStorage(wf_list)와 #wf-side button[data-cat]의 aria-pressed 상태를 양방향 동기화하고,
  // wf.js 도착 전(지연·차단) #wf-form 제출 시에도 URL 노출 없이 sessionStorage(wf_list)에 검색어를 보존한다.
  useEffect(() => {
    if (page !== "list") return;

    try {
      const raw = window.sessionStorage.getItem("wf_list");
      if (raw) {
        const parsed = JSON.parse(raw) as { cat?: unknown; q?: unknown; qt?: unknown };
        if (typeof parsed.cat === "number" && Number.isFinite(parsed.cat)) {
          setActiveCat(parsed.cat);
        }
        const savedQ =
          typeof parsed.qt === "string" && parsed.qt.trim()
            ? parsed.qt
            : typeof parsed.q === "string"
              ? parsed.q
              : "";
        const qInput = document.getElementById("wf-q") as HTMLInputElement | null;
        if (qInput && savedQ && !qInput.value && document.activeElement !== qInput) {
          qInput.value = savedQ;
        }
      }
    } catch {
      // sessionStorage 접근 불가 환경 무시
    }

    const form = document.getElementById("wf-form") as HTMLFormElement | null;
    const onLateSubmit = (e: SubmitEvent) => {
      if (typeof window.__wfBoot === "function") return;
      e.preventDefault();
      const qInput = document.getElementById("wf-q") as HTMLInputElement | null;
      const v = (qInput?.value || "").trim();
      try {
        const raw = window.sessionStorage.getItem("wf_list");
        const prev = raw ? JSON.parse(raw) : {};
        window.sessionStorage.setItem(
          "wf_list",
          JSON.stringify({ ...prev, q: v, qt: v, prob: "" })
        );
      } catch {
        // sessionStorage 접근 불가 환경 무시
      }
    };
    form?.addEventListener("submit", onLateSubmit);

    const syncFromDom = () => {
      const pressed = document.querySelector<HTMLButtonElement>(
        '#wf-side button[data-cat][aria-pressed="true"]'
      );
      if (pressed && pressed.dataset.cat !== undefined) {
        const parsed = Number(pressed.dataset.cat);
        if (Number.isFinite(parsed)) setActiveCat(parsed);
      }
    };

    syncFromDom();
    const timer = window.setTimeout(syncFromDom, 150);
    const side = document.getElementById("wf-side");
    let observer: MutationObserver | null = null;
    if (side) {
      observer = new MutationObserver(syncFromDom);
      observer.observe(side, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
    }
    return () => {
      form?.removeEventListener("submit", onLateSubmit);
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [page, fragment]);

  // 모바일 서랍: 공용 저장공간 위젯 공식 hide-attr 연동 + 닫힌 서랍 inert + 본문 inert + Tab 포커스 트랩 + Esc/회전 복귀
  useEffect(() => {
    const html = document.documentElement;
    const mainEl = mainRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    const mobEl = mobbarRef.current as (HTMLElement & { inert?: boolean }) | null;
    const sbEl = sidebarRef.current as (HTMLElement & { inert?: boolean }) | null;
    const mq = window.matchMedia("(max-width: 1024px)");

    const syncSidebarInert = (open: boolean) => {
      if (!sbEl) return;
      const shouldHideSidebar = mq.matches && !open;
      sbEl.inert = shouldHideSidebar;
      if (shouldHideSidebar) sbEl.setAttribute("aria-hidden", "true");
      else sbEl.removeAttribute("aria-hidden");
    };

    const restoreVisibleFocus = (force = false) => {
      const active = document.activeElement as HTMLElement | null;
      const inSidebar = Boolean(sbEl && active && sbEl.contains(active));
      if (!force && !inSidebar) return;
      if (inSidebar) active?.blur();
      const focusNow = () => {
        if (mq.matches && toggleBtnRef.current) {
          toggleBtnRef.current.focus();
        } else {
          const fallback =
            (document.getElementById("wf-q") as HTMLElement | null) ||
            (mainEl?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ?? null);
          fallback?.focus();
        }
      };
      focusNow();
      window.requestAnimationFrame(() => {
        const cur = document.activeElement as HTMLElement | null;
        if (!cur || cur === document.body || (sbEl && sbEl.contains(cur))) {
          focusNow();
        }
      });
    };

    if (!drawerOpen) {
      html.removeAttribute("data-aimaster-storage-hide");
      if (mainEl) {
        mainEl.inert = false;
        mainEl.removeAttribute("aria-hidden");
      }
      if (mobEl) {
        mobEl.inert = false;
        mobEl.removeAttribute("aria-hidden");
      }
      syncSidebarInert(false);
      if (mq.matches) restoreVisibleFocus();

      const onViewportChange = () => {
        syncSidebarInert(false);
        if (mq.matches) restoreVisibleFocus();
      };
      window.addEventListener("resize", onViewportChange);
      window.addEventListener("orientationchange", onViewportChange);
      return () => {
        window.removeEventListener("resize", onViewportChange);
        window.removeEventListener("orientationchange", onViewportChange);
      };
    }

    syncSidebarInert(true);
    html.setAttribute("data-aimaster-storage-hide", "1");
    if (mainEl) {
      mainEl.inert = true;
      mainEl.setAttribute("aria-hidden", "true");
    }
    if (mobEl) {
      mobEl.inert = true;
      mobEl.setAttribute("aria-hidden", "true");
    }

    firstLinkRef.current?.focus();
    let hadSidebarFocus = Boolean(
      sbEl && document.activeElement && sbEl.contains(document.activeElement)
    );
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as Node | null;
      if (sbEl && target) {
        hadSidebarFocus = sbEl.contains(target);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDrawerOpen(false);
        toggleBtnRef.current?.focus();
        return;
      }

      if (e.key === "Tab") {
        const sb = sidebarRef.current;
        if (!sb) return;
        const focusables = Array.from(sb.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!active || !sb.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const openedWidth = window.innerWidth;
    const closeAndRestoreFocus = () => {
      const active = document.activeElement as HTMLElement | null;
      const shouldRestore = Boolean(
        (sbEl && active && sbEl.contains(active)) ||
          (hadSidebarFocus && (!active || active === document.body))
      );
      if (mainEl) {
        mainEl.inert = false;
        mainEl.removeAttribute("aria-hidden");
      }
      if (mobEl) {
        mobEl.inert = false;
        mobEl.removeAttribute("aria-hidden");
      }
      syncSidebarInert(false);
      if (shouldRestore) {
        restoreVisibleFocus(true);
      }
      setDrawerOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth !== openedWidth || window.innerWidth > 1024) {
        closeAndRestoreFocus();
      }
    };
    const onOrientationChange = () => {
      closeAndRestoreFocus();
    };

    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientationChange);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientationChange);
      html.removeAttribute("data-aimaster-storage-hide");
      if (mainEl) {
        mainEl.inert = false;
        mainEl.removeAttribute("aria-hidden");
      }
      if (mobEl) {
        mobEl.inert = false;
        mobEl.removeAttribute("aria-hidden");
      }
    };
  }, [drawerOpen]);

  const closeDrawer = (restoreFocus = false) => {
    setDrawerOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => toggleBtnRef.current?.focus());
    }
  };

  const handleSelectCategory = (catId: number) => {
    setActiveCat(catId);
    setDrawerOpen(false);

    if (page === "list") {
      const target = document.querySelector<HTMLButtonElement>(
        `#wf-side button[data-cat="${catId}"]`
      );
      if (target) {
        target.click();
        document.getElementById("wf-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    // 상세 페이지에서 업무 분야를 누르면 wf.js가 읽는 sessionStorage(wf_list)에 저장하고 목록으로 이동한다.
    try {
      const raw = window.sessionStorage.getItem("wf_list");
      const prev = raw ? JSON.parse(raw) : {};
      window.sessionStorage.setItem("wf_list", JSON.stringify({ ...prev, cat: catId, prob: "" }));
    } catch {
      // sessionStorage 접근 불가 환경에서는 기본 목록으로 이동
    }
    window.location.href = "/";
  };

  return (
    <div className={`aim-app ${drawerOpen ? "aim-drawer-open" : ""}`} data-page-kind={page}>
      {/* 모바일/태블릿 상단 헤더 */}
      <header ref={mobbarRef} className="aim-mobbar">
        <button
          ref={toggleBtnRef}
          id="aim-menu-toggle"
          type="button"
          className="aim-mobbtn"
          aria-expanded={drawerOpen}
          aria-controls="aim-sidebar"
          onClick={() => setDrawerOpen((v) => !v)}
        >
          <span aria-hidden="true">☰</span> 메뉴
        </button>
        <div className="aim-mobtitle">
          <strong>⚙️ 바이브코딩 업무자동화 바이블</strong>
          <span className="aim-ver">{APP_VERSION}</span>
        </div>
        <a className="aim-mobback" href={CLASS_URL}>
          AI Class
        </a>
      </header>

      {/* 모바일 서랍 배경 */}
      {drawerOpen && (
        <div
          className="aim-backdrop"
          aria-hidden="true"
          onClick={() => closeDrawer(true)}
        />
      )}

      {/* 좌측 고정 AIMaster AI Class 사이드바 */}
      <aside
        ref={sidebarRef}
        id="aim-sidebar"
        className="aim-sb"
        aria-label="AI Class 메뉴 및 업무 분야"
      >
        <div className="aim-sb-top">
          <div className="aim-brand-row">
            <div className="aim-brand-left">
              <span className="aim-brand-ico" aria-hidden="true">⚙️</span>
              <a href="/" className="aim-title-link">
                <span className="aim-title-line">바이브코딩</span>
                <span className="aim-title-line">업무자동화 바이블</span>
              </a>
            </div>
            <div className="aim-brand-right">
              <span className="aim-ver">{APP_VERSION}</span>
              <button
                id="aim-menu-close"
                type="button"
                className="aim-close"
                aria-label="메뉴 닫기"
                onClick={() => closeDrawer(true)}
              >
                ✕
              </button>
            </div>
          </div>
          <p className="aim-sub">반복 업무 100가지 사례 · 가상 체험 · AI 프롬프트</p>
        </div>

        <a className="aim-main-progs" href="https://www.buylife.xyz/programs">← AI자동화 전체 목록</a>

        <nav className="aim-sb-nav" aria-label="다른 AI Class 프로그램">
          <div className="aim-sb-sec">업무자동화 · AI Class</div>
          <ul className="aim-sb-list">
            {OTHER_CLASS_PROGRAMS.map((item, idx) => (
              <li key={item.href}>
                <a
                  ref={idx === 0 ? firstLinkRef : undefined}
                  href={item.href}
                  className={`aim-sb-link ${item.isBack ? "is-back" : item.isCurrent ? "is-active" : ""}`}
                >
                  <span>{item.isBack ? `← ${item.label}` : item.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="aim-sb-cats" aria-label="업무 분야별 분류">
          <div className="aim-sb-sec">업무 분야 (10)</div>
          <ul className="aim-sb-list">
            {WORKFLOW_CATEGORIES.map((cat) => {
              const isCurrent = page === "list" && activeCat === cat.id;
              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    className={`aim-sb-catbtn ${isCurrent ? "is-active" : ""}`}
                    aria-pressed={isCurrent}
                    onClick={() => handleSelectCategory(cat.id)}
                  >
                    <span className="aim-cat-label">{cat.label}</span>
                    <em className="aim-cat-cnt">{cat.count}</em>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="aim-sb-inq">
          <button type="button" className="aim-sb-catbtn" data-inq="consulting" onClick={() => closeDrawer()}>
            <span className="aim-cat-label">💁 강의·컨설팅 문의</span>
          </button>
        </div>

        <div className="aim-sb-foot">
          <div className="aim-acct-card">
            <span className="aim-acct-lbl">로그인 계정</span>
            <span className="aim-acc" title={userEmail || "AIMaster 회원"}>
              {userEmail || "AIMaster 회원"}
            </span>
            <form method="post" action="/logout" className="aim-out-form">
              <button type="submit" className="aim-out">
                ↪ 로그아웃
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* 우측 메인 작업 영역 */}
      <div ref={mainRef} className="aim-main">
        <FragmentHost html={fragment} />
        <InquiryCta />
      </div>
      <InquiryDialog />
    </div>
  );
}
