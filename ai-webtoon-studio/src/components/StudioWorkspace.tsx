"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sidebar, ActiveTab } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { ProjectSection } from "@/components/ProjectSection";
import { CharacterSection } from "@/components/CharacterSection";
import { ScriptEditorSection } from "@/components/ScriptEditorSection";
import { WebtoonCanvasSection } from "@/components/WebtoonCanvasSection";
import { ScheduledSummary } from "@/components/ScheduledSummary";
import { InstaWeekPosts } from "@/components/weekChart/InstaWeekPosts";
import { GuideSection } from "@/components/GuideSection";
import { SettingsModal } from "@/components/SettingsModal";
import {
  AppSettings,
  DEFAULT_SETTINGS,
  DEFAULT_PROJECT,
  getStoredSettings,
  setCurrentAccountId,
  revokeCurrentAccount,
  getStoredProject,
  saveStoredProject,
  exportProjectToJson,
} from "@/lib/storage";
import { WebtoonProject } from "@/lib/types";
import { mergeAndDownloadLongScrollJpg, downloadAllImagesAsZip } from "@/lib/canvasMerge";
import { APP_NAME } from "@/lib/version";
import { ProgramNoticeBanner } from "@/components/ProgramNoticeBanner";
import { createClient } from "@/lib/supabase/client";

interface StudioWorkspaceProps {
  userEmail: string;
  /** 서버가 인증한 로그인 회원 ID(v2, 2026-11-28) — 외부 대체 동의·무료 렌더러 선택을 이 계정 것만 인정 */
  userId?: string;
}

export default function StudioWorkspace({ userEmail, userId }: StudioWorkspaceProps) {
  // 설정을 읽는 효과보다 먼저 현재 계정을 등록한다(렌더마다 같은 값, 메모리에만). 화면을 떠나면 계정 미확인으로 되돌린다.
  setCurrentAccountId(userId);
  useEffect(() => () => setCurrentAccountId(null), []);
  // v3(Master msg_17220537c65d): 인증 이벤트·탭 복귀는 이 화면 계정을 **무효화**할 때만 쓴다(허용·등록에는 쓰지 않음).
  //   다른 탭 로그아웃(SIGNED_OUT)·다른 사용자 세션 → 무효화. 탭으로 돌아올 때 인증 서버(getUser)가 같은 사용자가 아니면 무효화.
  //   외부 전송 허용은 여전히 전송 직전 getUser 확인(imageGen → aiModels.verifyExternalNow)으로만.
  useEffect(() => {
    const supabase = createClient();
    const revoke = () => revokeCurrentAccount(userId ?? null);
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session?.user?.id && session.user.id !== userId)) revoke();
    });
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void supabase.auth.getUser().then(({ data: u, error }) => {
        if (error || u?.user?.id !== userId) revoke();
      }).catch(revoke);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);
  const [activeTab, setActiveTab] = useState<ActiveTab>("concept");
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  // 브라우저 저장 실패(저장 공간 가득 참 등) 안내 — 2026-11-24. 다음 저장이 성공하면 사라진다
  const [saveFailed, setSaveFailed] = useState(false);
  const saveAndReport = (p: WebtoonProject) => {
    const ok = saveStoredProject(p);
    queueMicrotask(() => setSaveFailed(!ok));
  };

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hasKey, setHasKey] = useState(false);
  const [project, setProject] = useState<WebtoonProject>(DEFAULT_PROJECT);

  const importFileRef = useRef<HTMLInputElement>(null);

  // 1. Load initial storage data & check URL params
  useEffect(() => {
    const localSettings = getStoredSettings();
    setSettings(localSettings);
    setProject(getStoredProject());

    // 키 등록 여부만 서버에 묻는다(v1.27 — 키 원문은 브라우저로 받지 않고, AI 호출은 서버가 본인 키로 한다)
    fetch("/api/user/key")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setHasKey(Boolean(data?.hasKey)))
      .catch(() => {});

    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const stepParam = sp.get("step") as ActiveTab;
      if (["concept", "character", "script", "canvas", "guide"].includes(stepParam)) {
        setActiveTab(stepParam);
      }
      if (sp.get("modal") === "settings") {
        setIsSettingsOpen(true);
      }
    }
  }, []);

  // Update project helper
  const handleUpdateProject = (updated: Partial<WebtoonProject>) => {
    setProject((prev) => {
      const merged = { ...prev, ...updated };
      saveAndReport(merged);
      return merged;
    });
  };

  // Export JSON
  const handleExportProject = () => {
    exportProjectToJson(project);
  };

  // Import JSON
  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        if (parsed.title || parsed.synopsis || parsed.cuts) {
          const merged = { ...DEFAULT_PROJECT, ...parsed };
          setProject(merged);
          saveAndReport(merged);
          alert(`'${merged.title}' 프로젝트를 성공적으로 불러왔습니다!`);
        } else {
          alert(`올바른 ${APP_NAME} 프로젝트 파일이 아닙니다.`);
        }
      } catch (err) {
        alert("JSON 파일을 파싱하는 데 실패했습니다.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Header quick downloads
  const handleHeaderDownloadZip = () => {
    downloadAllImagesAsZip(
      project.cuts || [],
      project.includeCover ? project.coverImageUrl : undefined,
      project.title,
      project.scriptText
    );
  };

  const handleHeaderDownloadMergedJpg = () => {
    mergeAndDownloadLongScrollJpg(
      project.cuts || [],
      project.includeCover ? project.coverImageUrl : undefined,
      project.title
    );
  };

  return (
    <div className="flex min-h-screen bg-[#0a0d14] text-slate-100">
      {/* 1. 좌측 표준 사이드바 */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onExportProject={handleExportProject}
        onImportProjectClick={() => importFileRef.current?.click()}
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
        userEmail={userEmail}
      />

      {/* 숨겨진 JSON 불러오기 input */}
      <input
        type="file"
        ref={importFileRef}
        onChange={handleImportFileChange}
        accept=".json"
        className="hidden"
      />

      {/* 2. 우측 메인 영역 */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* 상단 헤더 */}
        <Header
          hasApiKey={hasKey}
          onDownloadZip={handleHeaderDownloadZip}
          onDownloadMergedJpg={handleHeaderDownloadMergedJpg}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          hasCutsToDownload={(project.cuts || []).some((c) => Boolean(c.imageUrl))}
        />

        {/* 본문 메인 컨텐츠 */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* v1.24 메인 사이트 공지 중 이 프로그램이 연결된 최근 공지 1건 */}
          <ProgramNoticeBanner programSlug="ai-webtoon-studio" />
          {saveFailed && (
            <div role="alert" data-save-failed className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              <span>
                ⚠️ 이 브라우저의 저장 공간이 가득 차 최근 변경을 저장하지 못했습니다(컷 그림이 많으면 생깁니다). 지금 「프로젝트 저장 (JSON)」으로 내려받아 두시면 나중에 불러와 이어서 작업할 수 있습니다.
              </span>
              <button type="button" onClick={handleExportProject} className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-amber-400">
                지금 내려받기
              </button>
            </div>
          )}
          {/* STEP 1: 기획 & 시놉시스 */}
          {/* v1.17 인스타 예약 대기 요약 — 컷이 없는 새 원고에서도 지난 예약을 알아볼 수 있게 */}
          {activeTab === "concept" && (
            <ScheduledSummary
              onOpen={() => {
                setActiveTab("canvas");
                // 게시 칸은 페이지 맨 아래라 위쪽 맞춤이 안 되고, 부드러운 이동은 다시 그려지는 중에 끊긴다 → 바로 이동해 칸 아래쪽(게시 기록)을 화면 아래에 맞춘다
                setTimeout(() => document.getElementById("insta-publish")?.scrollIntoView({ block: "end" }), 400);
              }}
            />
          )}

          {/* 2026-10-22 최근 7일 게시(공용 기준 코드 `insta-week-posts`, 접힌 한 줄 → 펼치기) */}
          {activeTab === "concept" && (
            <InstaWeekPosts
              postsUrl="/api/instagram/posts"
              cardClassName="rounded-2xl border border-[#232b3e] bg-[#121620] px-4 py-3 text-slate-100"
              classes={{ border: "border-[#232b3e]", item: "bg-[#0a0d14]", muted: "text-slate-400", danger: "text-red-400" }}
            />
          )}

          {activeTab === "concept" && (
            <ProjectSection
              project={project}
              onChangeProject={handleUpdateProject}
              hasKey={hasKey}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onNextStep={() => setActiveTab("character")}
              onExportProject={handleExportProject}
              onImportProjectClick={() => importFileRef.current?.click()}
            />
          )}

          {/* STEP 2: 캐릭터 시트 설정 */}
          {activeTab === "character" && (
            <CharacterSection
              project={project}
              onChangeProject={handleUpdateProject}
              hasKey={hasKey}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onNextStep={() => setActiveTab("script")}
              onPrevStep={() => setActiveTab("concept")}
            />
          )}

          {/* STEP 3: 시나리오 콘티 생성 */}
          {activeTab === "script" && (
            <ScriptEditorSection
              project={project}
              onChangeProject={handleUpdateProject}
              hasKey={hasKey}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onNextStep={() => setActiveTab("canvas")}
              onPrevStep={() => setActiveTab("character")}
            />
          )}

          {/* STEP 4: 웹툰 제작 & 뷰어 */}
          {activeTab === "canvas" && (
            <WebtoonCanvasSection
              project={project}
              onChangeProject={handleUpdateProject}
              hasKey={hasKey}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onPrevStep={() => setActiveTab("script")}
            />
          )}

          {/* 📖 연동 & 사용 매뉴얼 */}
          {activeTab === "guide" && (
            <GuideSection
              onGoToStep={(step) => {
                setActiveTab(step);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          )}
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-[#232b3e] bg-[#121620] py-6 text-center text-xs text-slate-400">
          <p>© 2026 AIMaster · {APP_NAME} · 사용자 개인 API 키 격리 보관 원칙 준수</p>
        </footer>
      </div>

      {/* API 키 설정 모달 */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        hasKey={hasKey}
        onSaveSettings={setSettings}
        onKeySaved={() => setHasKey(true)}
      />
    </div>
  );
}
