"use client";

// 좌측 메뉴 — v1.36(2026-11-24) AI 무료음악 자동화(free-music-studio) 좌측 메뉴와 같은 모양으로 맞춤(주인님 지시 「AI 무료음악 자동화와 같이 UI를 맞추어」).
// 기준: free-music-studio/src/components/layout/Sidebar.tsx · SidebarCollections.tsx. 기능(단계 이동·갤러리·자료함·설정·매뉴얼·로그아웃)은 그대로.
import { useEffect, useState } from "react";
import {
  Sparkles,
  Home,
  User,
  CalendarDays,
  Smile,
  ShoppingBag,
  Send,
  KeyRound,
  BookOpen,
  Images,
  UserRound,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ChevronDown,
} from "lucide-react";
import { APP_NAME, APP_VERSION } from "@/lib/version";

export type SidebarPersona = { id: string; name: string; photos: number };

interface SidebarProps {
  userEmail?: string | null;
  activeStep?: number;
  onSelectStep?: (step: number) => void;
  onOpenApiKeyModal?: () => void;
  onOpenHelpModal?: () => void;
  onOpenGallery?: () => void;
  onOpenLibrary?: () => void;
  /** 페르소나별 묶음(갤러리 사진 기준) — 누르면 그 페르소나만 보이는 갤러리가 열린다 */
  personas?: SidebarPersona[];
  onOpenPersona?: (id: string) => void;
  /** 갤러리에 저장된 사진 수 */
  galleryCount?: number;
  /** 페르소나·소재 페이지가 열려 있으면 true */
  libraryActive?: boolean;
  /** 갤러리 페이지가 열려 있으면 true */
  galleryActive?: boolean;
  /** 화면 안 매뉴얼이 열려 있으면 true — 매뉴얼 메뉴를 선택 상태로, 단계 메뉴는 선택 해제로 보여 준다. */
  guideActive?: boolean;
  /** 화면 안 API키등록·플랫폼연동이 열려 있으면 true */
  settingsActive?: boolean;
}

// 공식 표준 작업 흐름 (docs/SIDEBAR_LAYOUT_STANDARD.md): 번호는 실제 사용 순서와 같다.
const FLOW_STEPS = [
  { step: 1, id: "step-1-appearance", label: "외형 스타일링", description: "성별·국적·나이·헤어스타일", icon: User },
  { step: 2, id: "step-2-routine", label: "일과 & 앵글 기획", description: "인플루언서 하루 5대 타임라인", icon: CalendarDays },
  { step: 3, id: "step-3-styling", label: "표정·포즈 & 연출", description: "셀카 각도·의상·장소·조명·필름", icon: Smile },
  { step: 4, id: "step-4-admode", label: "광고/공구 모드", description: "PPL 제품 사진 1:1 합성 & 5대 광고", icon: ShoppingBag },
  { step: 5, id: "step-5-generate", label: "화보 & 캡션 생성", description: "고른 모델로 화보 & 3종 캡션", icon: Send },
];

const FOLD_KEY = "aif-sidebar-fold";

export function Sidebar({
  userEmail,
  activeStep = 0,
  onSelectStep,
  onOpenApiKeyModal,
  onOpenHelpModal,
  onOpenGallery,
  onOpenLibrary,
  personas = [],
  onOpenPersona,
  galleryCount,
  libraryActive = false,
  galleryActive = false,
  guideActive = false,
  settingsActive = false,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fold, setFold] = useState(false);
  useEffect(() => {
    try {
      setFold(localStorage.getItem(FOLD_KEY) === "1");
    } catch {}
  }, []);
  const toggleFold = () =>
    setFold((f) => {
      try {
        localStorage.setItem(FOLD_KEY, f ? "0" : "1");
      } catch {}
      return !f;
    });

  const overlay = guideActive || settingsActive || galleryActive || libraryActive;

  const handleStepClick = (stepNum: number, elementId: string) => {
    if (onSelectStep) onSelectStep(stepNum);
    setMobileOpen(false);
    // 홈에서 오면 작업 화면이 그려진 뒤에 그 단계로 내려간다
    setTimeout(() => document.getElementById(elementId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const handleHomeClick = () => {
    if (onSelectStep) onSelectStep(0);
    setMobileOpen(false);
  };

  const close = (fn?: () => void) => () => {
    setMobileOpen(false);
    fn?.();
  };

  const Brand = (
    <div className="border-b border-[#1e293b] p-5 shrink-0">
      <button type="button" onClick={handleHomeClick} className="flex w-full items-center gap-3 text-left group cursor-pointer">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-500 via-teal-600 to-cyan-500 text-white shadow-lg shadow-emerald-500/20 transition-transform group-hover:scale-105">
          <Sparkles size={20} className="text-white" />
          <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-[8px] font-bold text-black ring-2 ring-[#0a0e1a]">
            ✦
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white leading-snug truncate tracking-tight">{APP_NAME}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="inline-flex items-center rounded-md bg-emerald-400 px-2 py-0.5 text-xs font-mono font-extrabold text-[#062018] shadow-sm shadow-emerald-500/30">
              {APP_VERSION}
            </span>
            <span className="text-[10px] text-teal-400 font-mono tracking-wider">AI MODEL STUDIO</span>
          </div>
        </div>
      </button>
      <a
        className="mt-3 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-300 transition-colors"
        href="https://www.buylife.xyz/programs"
      >
        <span>← 다른 프로그램 보기</span>
        <ExternalLink size={11} className="opacity-70" />
      </a>
    </div>
  );

  const utilityClass = (active: boolean) =>
    `flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all text-left cursor-pointer ${
      active
        ? "bg-gradient-to-r from-teal-950/60 to-emerald-950/40 border border-teal-500/40 text-teal-200 font-bold shadow-xs"
        : "text-slate-400 hover:bg-[#0e1424] hover:text-slate-200"
    }`;

  const renderNavContent = () => (
    <div className="flex flex-col min-h-0 shrink select-none">
      {Brand}
      <nav className="min-h-0 shrink overflow-y-auto p-3 flex flex-col">
        <div>
          {/* 네온 콘솔 헤더 라벨 */}
          <div className="px-2 pt-1 pb-2 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Influencer Pipeline</p>
            <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shadow-xs shadow-emerald-400" />
          </div>

          {/* 홈 */}
          <button
            type="button"
            onClick={handleHomeClick}
            data-nav-home
            className={`mb-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-all text-left cursor-pointer ${
              activeStep === 0 && !overlay
                ? "border border-emerald-500/30 bg-gradient-to-r from-emerald-950/40 to-teal-950/30 text-emerald-200"
                : "text-slate-200 hover:bg-[#0e1424]"
            }`}
          >
            <Home size={15} className={activeStep === 0 && !overlay ? "text-emerald-400" : "text-slate-400"} />
            <span>홈</span>
          </button>

          {/* 핵심 작업 흐름: 번호 칸 + 세로 연결선 */}
          <div className="relative space-y-1">
            {FLOW_STEPS.map(({ step, id, label, description, icon: Icon }, index) => {
              const active = activeStep === step && !overlay;
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => handleStepClick(step, id)}
                  className="group relative flex w-full gap-3 p-2 rounded-xl transition-all text-left cursor-pointer"
                >
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold font-mono transition-all ${
                        active
                          ? "bg-gradient-to-tr from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/30 ring-2 ring-emerald-400/40"
                          : "bg-[#0e1424] text-slate-400 border border-[#1e293b] group-hover:border-emerald-500/40 group-hover:text-slate-200"
                      }`}
                    >
                      0{step}
                    </span>
                    {index < FLOW_STEPS.length - 1 && <span className="mt-1 h-5 w-px bg-[#1e293b]" />}
                  </div>
                  <div
                    className={`flex-1 rounded-xl px-2.5 py-1.5 transition-all ${
                      active
                        ? "bg-gradient-to-r from-emerald-950/40 to-teal-950/30 border border-emerald-500/30 text-white shadow-xs"
                        : "group-hover:bg-[#0e1424] text-slate-300"
                    }`}
                  >
                    <p className={`flex items-center gap-1.5 text-xs font-bold ${active ? "text-emerald-200" : "text-slate-200"}`}>
                      <Icon size={14} className={active ? "text-emerald-400" : "text-slate-400"} />
                      <span>{label}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 보관함: 작업 갤러리·페르소나·소재 + 페르소나별 접기 목록 */}
          <div className="mt-4 space-y-1 border-t border-[#1e293b] pt-3">
            <button type="button" onClick={close(onOpenGallery)} data-nav-gallery className={utilityClass(galleryActive)}>
              <Images size={15} className={galleryActive ? "text-teal-400" : "text-emerald-400"} />
              <span className="flex-1">🖼️ 작업 갤러리</span>
              {galleryCount !== undefined && <span className="font-mono text-[10px] text-slate-500">{galleryCount}</span>}
            </button>
            <button type="button" onClick={close(onOpenLibrary)} data-nav-library className={utilityClass(libraryActive)}>
              <UserRound size={15} className={libraryActive ? "text-teal-400" : "text-violet-300"} />
              <span>👤 페르소나·소재</span>
            </button>
            <button
              type="button"
              onClick={toggleFold}
              aria-expanded={!fold}
              className="mt-1 flex w-full items-center gap-1.5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <ChevronDown size={12} className={`transition-transform ${fold ? "-rotate-90" : ""}`} />
              페르소나
              <span className="ml-auto font-mono normal-case text-slate-500">{personas.length}</span>
            </button>
            {!fold && (
              <div className="pb-1" data-nav-personas>
                {personas.length === 0 && <p className="px-3 py-1 text-[11px] text-slate-600">아직 없습니다</p>}
                {personas.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={close(() => onOpenPersona?.(p.id))}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-300 hover:bg-[#0e1424] hover:text-white text-left cursor-pointer"
                  >
                    <UserRound size={13} className="shrink-0 text-amber-300" />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="font-mono text-[10px] text-slate-500">{p.photos}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 구분선 아래: 연동/유틸리티 */}
          <div className="mt-4 border-t border-[#1e293b] pt-3">
            <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Settings</p>
            <div className="space-y-1">
              <button type="button" onClick={close(onOpenApiKeyModal)} className={utilityClass(settingsActive)}>
                <KeyRound size={15} className={settingsActive ? "text-teal-400" : "text-slate-400"} />
                <span>🔑 API키등록·플랫폼연동</span>
              </button>
              <button type="button" onClick={close(onOpenHelpModal)} className={utilityClass(guideActive)}>
                <BookOpen size={15} className={guideActive ? "text-teal-400" : "text-slate-400"} />
                <span>📖 연동 &amp; 사용 매뉴얼</span>
              </button>
            </div>
          </div>
        </div>

        {/* 하단: 사용자 이메일과 로그아웃(메뉴 끝에 바짝) */}
        <div className="mt-6 border-t border-[#1e293b] pt-3 shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#080c14] border border-[#1e293b] mb-2">
            <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shadow-xs shadow-emerald-400" />
            <p className="truncate text-[11px] text-slate-400 font-mono" title={userEmail || undefined}>
              {userEmail || "로그인 계정"}
            </p>
          </div>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:bg-red-950/30 hover:text-red-300 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>로그아웃</span>
            </button>
          </form>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* 데스크톱: 고정 좌측 네온 콘솔 사이드바 (w-64) */}
      <aside className="hidden md:flex h-screen w-64 shrink-0 flex-col border-r border-[#1e293b] bg-[#0a0e1a] sticky top-0 z-30">
        {renderNavContent()}
      </aside>

      {/* 모바일: 상단 바 + 펼침 드로어 메뉴 */}
      <div className="md:hidden sticky top-0 z-40 border-b border-[#1e293b] bg-[#0a0e1a] px-4 py-2.5 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-600 text-white shadow-xs">
            <Sparkles size={14} />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-100">{APP_NAME}</span>
            <span className="ml-1 rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] text-[#062018] font-mono font-extrabold">{APP_VERSION}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 rounded-lg text-slate-400 hover:bg-[#0e1424] cursor-pointer"
          aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* 모바일 펼침 메뉴 */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex">
          <div className="w-72 bg-[#0a0e1a] h-full shadow-2xl flex flex-col border-r border-[#1e293b]">
            <div className="flex justify-end p-2 border-b border-[#1e293b]">
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-[#0e1424] cursor-pointer" aria-label="메뉴 닫기">
                <X size={18} />
              </button>
            </div>
            {renderNavContent()}
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}
