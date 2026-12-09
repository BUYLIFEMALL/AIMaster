"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { defaultProject } from "@/lib/cardnews/defaults";
import type { ProjectData } from "@/lib/cardnews/types";
import type { DirectInputSnapshot } from "@/lib/cardnews/candidateSource";
import { dropNewDraft, getDraft, moveNewDraft, setDraft, type DraftMap } from "@/lib/cardnews/directDraftStore";
import { defaultStyle } from "@/lib/cardnews/defaults";
import { projectSteps } from "@/lib/cardnews/projectStatus";

/** 왼쪽 메뉴 단계 ✓ 표시용(메뉴는 이 공급자 바깥이라 세션 저장소 + 창 이벤트로 알린다, v1.87) */
export const STEPS_STORAGE_KEY = "cns_steps_done";
export const STEPS_EVENT = "cns-steps-done";

export type SaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";
export type KeyState = Record<"gemini" | "openai" | "anthropic", boolean> | null;

interface Ctx {
  project: ProjectData;
  projectId: string | null;
  status: SaveStatus;
  saveError: string | null;
  hydrated: boolean;
  /** 등록된 AI 키(null이면 아직 확인 중) */
  keys: KeyState;
  update: (fn: (p: ProjectData) => ProjectData) => void;
  newProject: () => void;
  openProject: (id: string) => Promise<boolean>;
  /** 지금 저장한다. 저장이 성공했는지 돌려준다(저장 중이면 끝난 뒤 최신 내용으로 다시 저장, v1.87) */
  saveNow: () => Promise<boolean>;
  /** 💾 임시저장: 「게시 전」 표시를 붙여 저장하고 성공 여부를 돌려준다(v1.87) */
  markReady: () => Promise<boolean>;
  /** 저장 직후에도 맞는 현재 프로젝트 id(새 프로젝트를 처음 저장한 직후 화면 값보다 먼저 바뀜) */
  currentProjectId: () => string | null;
  /** 화면 왕복 복원: 덮어쓰기 직전 직접 입력 기억(이 프로젝트, 세션 동안만 — 저장 데이터에는 없음) */
  directDraft: DirectInputSnapshot | null;
  setDirectDraft: (snap: DirectInputSnapshot | null) => void;
}

const StudioContext = createContext<Ctx | null>(null);
const STORAGE_KEY = "cns_current_project";

function readStoredId(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
/** 다른 화면(게시글 관리)에서 이 프로젝트를 카드뉴스 스튜디오로 열 때 — 스튜디오가 열리면서 이 id를 불러온다(v1.87) */
export function rememberProjectForStudio(id: string) {
  storeId(id);
}

function storeId(id: string | null) {
  try {
    if (id) sessionStorage.setItem(STORAGE_KEY, id);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 저장소를 쓸 수 없어도 동작에는 영향 없음 */
  }
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [project, setProject] = useState<ProjectData>(defaultProject);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [keys, setKeys] = useState<KeyState>(null);
  const [drafts, setDrafts] = useState<DraftMap>({});

  const projectRef = useRef(project);
  projectRef.current = project;
  const idRef = useRef<string | null>(null);
  const editVersion = useRef(0);
  const savingRef = useRef(false);

  const openProject = useCallback(async (id: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/projects/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.data) return false;
      idRef.current = id;
      setProjectId(id);
      storeId(id);
      setProject({ ...defaultProject(), ...data.data });
      setStatus("saved");
      setSaveError(null);
      return true;
    } catch {
      return false;
    }
  }, []);

  // 새로고침해도 작업 중이던 프로젝트로 돌아온다.
  useEffect(() => {
    const id = readStoredId();
    if (!id) {
      setHydrated(true);
      return;
    }
    openProject(id).then((ok) => {
      if (!ok) storeId(null);
      setHydrated(true);
    });
  }, [openProject]);

  // 등록된 키 확인(문구 AI 선택·배경 이미지 안내에 쓴다)
  useEffect(() => {
    let alive = true;
    fetch("/api/settings/api-keys", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        const k = d?.keys ?? {};
        setKeys({ gemini: !!k.gemini?.registered, openai: !!k.openai?.registered, anthropic: !!k.anthropic?.registered });
      })
      .catch(() => alive && setKeys({ gemini: false, openai: false, anthropic: false }));
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    // 다른 저장이 진행 중이면 끝날 때까지 기다렸다가 최신 내용으로 저장한다(임시저장·게시 직전 저장이 건너뛰어지지 않게)
    for (let i = 0; savingRef.current && i < 300; i++) await new Promise((r) => setTimeout(r, 100));
    if (savingRef.current) return false;
    const p = projectRef.current;
    if (!p.plan.topic.trim() && p.pages.length === 0) return false; // 아직 아무것도 입력하지 않은 빈 프로젝트는 저장하지 않는다
    savingRef.current = true;
    const startedAt = editVersion.current;
    setStatus("saving");
    try {
      const init = { headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) };
      const res = idRef.current
        ? await fetch(`/api/projects/${idRef.current}`, { method: "PUT", ...init })
        : await fetch("/api/projects", { method: "POST", ...init });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "저장하지 못했습니다.");
      if (!idRef.current) {
        idRef.current = data.id;
        setProjectId(data.id);
        setDrafts((m) => moveNewDraft(m, data.id));
        storeId(data.id);
      }
      setSaveError(null);
      setStatus(editVersion.current === startedAt ? "saved" : "dirty");
      return true;
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "저장하지 못했습니다.");
      setStatus("error");
      return false;
    } finally {
      savingRef.current = false;
    }
  }, []);

  // 변경이 멈추고 1.5초 뒤 자동 저장
  useEffect(() => {
    if (status !== "dirty") return;
    const t = setTimeout(() => void save(), 1500);
    return () => clearTimeout(t);
  }, [status, project, save]);

  const update = useCallback((fn: (p: ProjectData) => ProjectData) => {
    editVersion.current += 1;
    setProject((p) => fn(p));
    setStatus("dirty");
  }, []);

  const newProject = useCallback(() => {
    idRef.current = null;
    setProjectId(null);
    storeId(null);
    editVersion.current = 0;
    setDrafts((m) => dropNewDraft(m));
    setProject(defaultProject());
    setStatus("idle");
    setSaveError(null);
  }, []);

  const markReady = useCallback(async (): Promise<boolean> => {
    const next = { ...projectRef.current, readyAt: new Date().toISOString() };
    projectRef.current = next;
    editVersion.current += 1;
    setProject(next);
    return save();
  }, [save]);

  const currentProjectId = useCallback(() => idRef.current, []);

  // 왼쪽 메뉴 단계 ✓ — 프로젝트 데이터가 바뀔 때마다 알린다
  useEffect(() => {
    if (!hydrated) return;
    const done = projectId || project.plan.topic.trim() || project.pages.length ? projectSteps(project, defaultStyle()).done : [false, false, false, false, false];
    try {
      sessionStorage.setItem(STEPS_STORAGE_KEY, JSON.stringify(done));
    } catch {
      /* 저장소를 쓸 수 없어도 메뉴 표시만 빠진다 */
    }
    window.dispatchEvent(new CustomEvent(STEPS_EVENT, { detail: done }));
  }, [project, projectId, hydrated]);

  const directDraft = getDraft(drafts, projectId);
  const setDirectDraft = useCallback((snap: DirectInputSnapshot | null) => setDrafts((m) => setDraft(m, idRef.current, snap)), []);

  const value = useMemo<Ctx>(
    () => ({ project, projectId, status, saveError, hydrated, keys, update, newProject, openProject, saveNow: save, markReady, currentProjectId, directDraft, setDirectDraft }),
    [project, projectId, status, saveError, hydrated, keys, update, newProject, openProject, save, markReady, currentProjectId, directDraft, setDirectDraft]
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): Ctx {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error("ProjectProvider 안에서만 사용할 수 있습니다.");
  return ctx;
}
