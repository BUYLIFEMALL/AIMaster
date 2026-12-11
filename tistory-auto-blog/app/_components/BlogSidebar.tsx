"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { APP_VERSION } from "@/utils/version";
import { extensionStatus } from "@/utils/extensionStatus";
import { useExtensionPing } from "@/utils/useExtensionPing";
import extensionManifest from "../../extension/manifest.json";

// 2026-12-10 (IMPROVEMENTS 130): 사이드바 확장 상태 배지. 설정 화면과 같은 기준 버전·같은 판정 함수를 쓴다.
const EXTENSION_VERSION = extensionManifest.version_name ?? `v${extensionManifest.version}`;

// 이 브라우저의 확장에 ping만 물어 본 결과다. 무응답은 미설치·꺼짐을 구분할 수 없고 계정 연동 여부도 알 수 없으므로 단정하지 않는다.
// 조회·탭 복귀 규칙은 설정 화면과 같은 훅(utils/useExtensionPing.ts): 최신 조회 결과만 반영한다.
function ExtensionBadge({ onClick }: { onClick: () => void }) {
  const { ping, checking } = useExtensionPing();

  const status = extensionStatus(ping, EXTENSION_VERSION);
  const view = checking
    ? { dot: "bg-zinc-300", text: "확장 확인 중…" }
    : status.state === "latest" || status.state === "newer"
      ? { dot: "bg-emerald-500", text: `확장 응답 있음 · ${status.installed}` }
      : status.state === "update"
        ? { dot: "bg-red-500", text: `확장 업데이트 필요 · ${status.installed} → ${EXTENSION_VERSION}` }
        : status.state === "unknown-version"
          ? { dot: "bg-amber-400", text: "확장 응답 있음 · 버전 미확인" }
          : { dot: "bg-zinc-300", text: "확장 응답 확인 안 됨" };

  return (
    <Link
      href="/settings"
      onClick={onClick}
      title="이 브라우저의 확장 프로그램에 물어본 결과입니다. 설치·업데이트는 「API키·플랫폼연동」 화면에서 확인하세요."
      className="mx-1 mb-2 flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
    >
      <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full ${view.dot}`} />
      <span role="status" aria-live="polite" className="min-w-0 break-keep">{view.text}</span>
    </Link>
  );
}

const MAIN_SITE_URL = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.buylife.xyz";

const OVERVIEW_ITEM = { href: "/dashboard", icon: "🏠", label: "대시보드" };

const FLOW_STEPS = [
  {
    step: 1,
    href: "/candidates",
    icon: "🔍",
    label: "게시글 주제 수집",
    description: "트렌드·쇼츠·키워드 글감 수집",
  },
  {
    step: 2,
    href: "/write/ai-form",
    icon: "✏️",
    label: "AI 글쓰기",
    description: "프롬프트·이미지 포함 초안 생성",
  },
  {
    step: 3,
    href: "/",
    icon: "📝",
    label: "게시글 관리",
    description: "글 편집 및 티스토리 원스톱 전송",
  },
];

const UTILITY_ITEMS = [
  { href: "/settings", icon: "🔑", label: "API키·플랫폼연동" },
  { href: "/guide", icon: "📖", label: "연동 & 사용 매뉴얼" },
];

function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

interface BlogSidebarProps {
  onNavigate?: () => void;
}

export default function BlogSidebar({ onNavigate }: BlogSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUserEmail(data.user?.email ?? null));
  }, []);

  const handleLogout = async () => {
    await createClient().auth.signOut({ scope: "local" });
    if (onNavigate) onNavigate();
    router.push("/auth");
    router.refresh();
  };

  const handleItemClick = () => {
    if (onNavigate) onNavigate();
  };

  return (
    <aside className="flex h-full w-full flex-col justify-between bg-white p-4 text-slate-800">
      <div>
        {/* 상단 브랜드 헤더 */}
        <div className="mb-5 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3 px-1 mb-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 via-amber-500 to-orange-600 text-white font-black text-lg shadow-sm shadow-orange-500/20">
              T
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-bold text-slate-900 tracking-tight">
                티스토리 포스팅 자동화
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center rounded-md bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 ring-1 ring-inset ring-orange-600/20">
                  {APP_VERSION}
                </span>
                <span className="text-[11px] font-medium text-slate-400">플로우 위저드</span>
              </div>
            </div>
          </div>

          <a
            href={`${MAIN_SITE_URL}/programs`}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 hover:text-orange-600 transition-colors rounded-lg hover:bg-orange-50/50"
          >
            <span>←</span> AIMaster 프로그램 목록
          </a>
        </div>

        {/* 내비게이션 메뉴 */}
        <nav className="flex flex-col space-y-1">
          {/* 대시보드 */}
          <Link
            href={OVERVIEW_ITEM.href}
            onClick={handleItemClick}
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
              pathname === OVERVIEW_ITEM.href
                ? "bg-orange-50 text-orange-600 shadow-sm border border-orange-200/60"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            )}
          >
            <span className="text-base">{OVERVIEW_ITEM.icon}</span>
            <span>{OVERVIEW_ITEM.label}</span>
          </Link>

          {/* 파이프라인 단계 헤더 */}
          <div className="pt-3 pb-1 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            글작성 파이프라인
          </div>

          {/* 플로우 스텝퍼 */}
          <div className="relative flex flex-col pt-1">
            {FLOW_STEPS.map((item, idx) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/posts") || pathname.startsWith("/my-posts")
                  : pathname.startsWith(item.href);
              const isLast = idx === FLOW_STEPS.length - 1;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={handleItemClick}
                  className="group relative flex gap-3 pb-2.5"
                >
                  {/* 스텝 번호 원형 + 연결 선 */}
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition-all",
                        isActive
                          ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-sm ring-4 ring-orange-100"
                          : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-800"
                      )}
                    >
                      {item.step}
                    </span>
                    {!isLast && (
                      <span
                        className={cn(
                          "mt-1.5 w-0.5 flex-1 transition-colors",
                          isActive ? "bg-orange-200" : "bg-slate-200"
                        )}
                      />
                    )}
                  </div>

                  {/* 라벨 + 설명 */}
                  <div
                    className={cn(
                      "min-w-0 flex-1 rounded-xl px-2.5 py-1.5 transition-all border",
                      isActive
                        ? "bg-orange-50/70 border-orange-200/80 shadow-xs"
                        : "border-transparent group-hover:bg-slate-50"
                    )}
                  >
                    <p
                      className={cn(
                        "text-sm font-bold flex items-center gap-1.5",
                        isActive ? "text-orange-950" : "text-slate-800 group-hover:text-slate-900"
                      )}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </p>
                    <p
                      className={cn(
                        "text-[11px] leading-relaxed line-clamp-1 mt-0.5",
                        isActive ? "text-orange-700/80" : "text-slate-400 group-hover:text-slate-500"
                      )}
                    >
                      {item.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* 유틸리티 영역 */}
          <div className="pt-3 pb-1 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            도구 및 매뉴얼
          </div>

          {/* 좌측 사이드바 3D 에메랄드 확장 다운로드 버튼 (2026-10-25 주인님 지시) */}
          <a
            className="nav-download"
            href="/downloads/tistory-auto-blog-extension-latest.zip"
            download
            onClick={handleItemClick}
            title="티스토리 자동 포스팅 크롬 확장 프로그램 최신버전 다운로드"
          >
            ⬇ 확장 프로그램 받기 ({APP_VERSION})
          </a>
          <ExtensionBadge onClick={handleItemClick} />


          <div className="flex flex-col space-y-1">
            {UTILITY_ITEMS.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={handleItemClick}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all",
                    isActive
                      ? "bg-orange-50 text-orange-600 shadow-sm border border-orange-200/60"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  <span className="text-base">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>

      {/* 하단 사용자 정보 및 로그아웃 */}
      <div className="mt-6 border-t border-slate-100 pt-3">
        <div className="mb-2 px-2 py-1 rounded-lg bg-slate-50 border border-slate-100">
          <p className="text-[10px] font-medium text-slate-400">접속 계정</p>
          <p className="truncate text-xs font-semibold text-slate-700">{userEmail ?? "확인 중..."}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-center text-xs font-semibold text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 hover:border-red-100 border border-transparent"
        >
          <span>🚪</span> 로그아웃
        </button>
      </div>
    </aside>
  );
}
