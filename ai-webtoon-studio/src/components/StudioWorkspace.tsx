"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sidebar, ActiveTab } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { ProjectSection } from "@/components/ProjectSection";
import { CharacterSection } from "@/components/CharacterSection";
import { ScriptEditorSection } from "@/components/ScriptEditorSection";
import { WebtoonCanvasSection } from "@/components/WebtoonCanvasSection";
import { StatusBoard } from "@/components/StatusBoard";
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
  getCurrentAccountId,
  readStoredProjectMeta,
  readRawStoredProject,
  migrateLegacyProjectForAccount,
  claimOwnerlessLegacyProject,
  discardStoredProject,
  type StoredProjectMeta,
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
  // R4: 효과 안에서도 다시 등록한다(개발 모드의 이중 실행·재마운트 때 정리 함수가 계정을 지운 뒤 원고 불러오기가 계정 미확인으로 도는 것을 막음)
  useEffect(() => {
    setCurrentAccountId(userId);
    return () => setCurrentAccountId(null);
  }, [userId]);
  // v3(Master msg_17220537c65d): 인증 이벤트·탭 복귀는 이 화면 계정을 **무효화**할 때만 쓴다(허용·등록에는 쓰지 않음).
  //   다른 탭 로그아웃(SIGNED_OUT)·다른 사용자 세션 → 무효화. 탭으로 돌아올 때 인증 서버(getUser)가 같은 사용자가 아니면 무효화.
  //   외부 전송 허용은 여전히 전송 직전 getUser 확인(imageGen → aiModels.verifyExternalNow)으로만.
  // 계정 무효화 뒤 상황판이 다시 그려지도록(다른 계정 작품의 제목·시각을 계속 보이지 않게)
  const [, setAuthTick] = useState(0);
  // R4: 계정이 무효화되면 화면 원고를 기본 상태로 되돌리고(다른 회원 원고를 메모리에 남기지 않음) 저장·내보내기를 멈춘다
  const [accountLost, setAccountLost] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    const revoke = () => {
      revokeCurrentAccount(userId ?? null);
      setAuthTick((n) => n + 1);
      setAccountLost(true);
      setProject(DEFAULT_PROJECT);
      setProjectMeta(readStoredProjectMeta());
    };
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
  const [activeTab, setActiveTab] = useState<ActiveTab>("board"); // v1.38: 접속하면 상황판
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  // 브라우저 저장 실패(저장 공간 가득 참 등) 안내 — 2026-11-24. 다음 저장이 성공하면 사라진다
  const [saveFailed, setSaveFailed] = useState(false);
  // 이 브라우저 저장값 상태(있음·깨짐·소유 계정·마지막 수정) — 저장할 때마다 다시 읽어 상황판이 새로고침 없이 맞춘다(2026-12-07)
  const [projectMeta, setProjectMeta] = useState<StoredProjectMeta | null>(null);
  // 설정 창을 닫거나 키를 저장하면 상황판 준비 상태를 다시 읽는다
  const [readyRefresh, setReadyRefresh] = useState(0);
  const saveAndReport = (p: WebtoonProject) => {
    const ok = saveStoredProject(p);
    queueMicrotask(() => setSaveFailed(!ok));
    queueMicrotask(() => setProjectMeta(readStoredProjectMeta()));
  };

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hasKey, setHasKey] = useState(false);
  const [project, setProject] = useState<WebtoonProject>(DEFAULT_PROJECT);

  const importFileRef = useRef<HTMLInputElement>(null);

  // 1. Load initial storage data & check URL params
  useEffect(() => {
    const localSettings = getStoredSettings();
    setSettings(localSettings);
    // R4: 회원별 키 우선. 예전 단일 키는 소유가 지금 회원일 때만 회원 키로 복사(단일 키는 그대로 둠)
    migrateLegacyProjectForAccount();
    setProject(getStoredProject());
    setProjectMeta(readStoredProjectMeta());
    // R6: 소유 표시 없는 v1.37 원고는 탭 사이 잠금 안에서 이 계정이 한 번 가져간다(가져가면 잠금 안에서 화면에 바로 담음)
    void claimOwnerlessLegacyProject(() => {
      setProject(getStoredProject());
      setProjectMeta(readStoredProjectMeta());
    });

    // 키 등록 여부만 서버에 묻는다(v1.27 — 키 원문은 브라우저로 받지 않고, AI 호출은 서버가 본인 키로 한다)
    fetch("/api/user/key")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setHasKey(Boolean(data?.hasKey)))
      .catch(() => {});

    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const stepParam = sp.get("step") as ActiveTab;
      if (["board", "concept", "character", "script", "canvas", "guide"].includes(stepParam)) {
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

  // R4: 화면 원고는 지금 회원 것 또는 기본 작품만 담기지만, 내보내기(JSON·ZIP·JPG)는 계정 확인이 살아 있을 때만 한 번 더 확인한다
  const canExport = () => {
    if (getCurrentAccountId()) return true;
    alert("로그인 계정을 확인할 수 없어 내려받기를 멈췄습니다. 페이지를 새로 열어 다시 로그인해 주세요.");
    return false;
  };

  // Export JSON
  const handleExportProject = () => {
    if (!canExport()) return;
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

  // 화면 전환 뒤 목적지로 키보드 포커스를 옮긴다(2026-12-07, 화면 읽기 프로그램·키보드 사용자). 포커스만 옮기고 스크롤은 각 동작이 맡는다
  const focusTarget = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };
  const goToStep = (step: ActiveTab) => {
    setActiveTab(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => focusTarget("studio-main"), 50);
  };

  // STEP 4 아래 게시 칸(게시 기록·예약)으로 이동 — 게시 칸은 페이지 맨 아래라 위쪽 맞춤이 안 되고, 부드러운 이동은 다시 그려지는 중에 끊긴다 → 바로 이동해 칸 아래쪽을 화면 아래에 맞춘다
  const openInstaPublish = () => {
    setActiveTab("canvas");
    setTimeout(() => {
      document.getElementById("insta-publish")?.scrollIntoView({ block: "end" });
      focusTarget("insta-publish");
    }, 400);
  };

  // 깨진 저장값: 원문 백업 내려받기 / 회원이 확인했을 때만 지우고 새로 시작
  const handleDownloadRaw = () => {
    // R4: 지금 회원 키의 원문만(소유 확인된 손상값). 없으면 내려받지 않는다
    const raw = readRawStoredProject();
    if (raw === null) return;
    const a = document.createElement("a");
    a.href = `data:text/plain;charset=utf-8,${encodeURIComponent(raw)}`;
    a.download = "webtoon_saved_backup.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const handleDiscardCorrupt = () => {
    if (!getCurrentAccountId()) return;
    if (!window.confirm("이 브라우저에 저장된(읽을 수 없는) 작품을 지우고 새로 시작할까요? 지운 저장값은 되돌릴 수 없습니다. 먼저 「저장값 백업 내려받기」를 권합니다.")) return;
    discardStoredProject();
    setProject(DEFAULT_PROJECT);
    setProjectMeta(readStoredProjectMeta());
  };

  // Header quick downloads
  const handleHeaderDownloadZip = () => {
    if (!canExport()) return;
    downloadAllImagesAsZip(
      project.cuts || [],
      project.includeCover ? project.coverImageUrl : undefined,
      project.title,
      project.scriptText
    );
  };

  const handleHeaderDownloadMergedJpg = () => {
    if (!canExport()) return;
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
        <main id="studio-main" tabIndex={-1} className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 outline-none">
          {/* v1.24 메인 사이트 공지 중 이 프로그램이 연결된 최근 공지 1건 */}
          <ProgramNoticeBanner programSlug="ai-webtoon-studio" />
          {accountLost && (
            <div role="alert" data-account-lost className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              ⚠️ 로그인 계정이 바뀌었거나 로그아웃되어 화면의 원고를 닫았습니다. 이 상태에서는 저장·내려받기를 하지 않습니다. 페이지를 새로 열어 다시 로그인해 주세요.
            </div>
          )}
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
          {/* v1.38 상황판(첫 화면) — 작품 진행·숫자·준비 상태·최근 7일 게시·예약·최근 게시. 예전 STEP 1 위의 예약 요약·7일 게시 줄은 여기로 옮김 */}
          {activeTab === "board" && (
            <StatusBoard
              project={project}
              meta={projectMeta}
              accountId={getCurrentAccountId()}
              hasKey={hasKey}
              refreshKey={readyRefresh}
              onGoToStep={goToStep}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenSchedule={openInstaPublish}
              onImportProject={() => importFileRef.current?.click()}
              onDownloadRaw={handleDownloadRaw}
              onDiscardCorrupt={handleDiscardCorrupt}
            />
          )}

          {/* STEP 1: 기획 & 시놉시스 */}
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
        onClose={() => {
          setIsSettingsOpen(false);
          setReadyRefresh((n) => n + 1);
        }}
        settings={settings}
        hasKey={hasKey}
        onSaveSettings={setSettings}
        onKeySaved={() => {
          setHasKey(true);
          setReadyRefresh((n) => n + 1);
        }}
      />
    </div>
  );
}
