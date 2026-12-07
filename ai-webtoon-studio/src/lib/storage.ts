import type { AppSettings, WebtoonProject } from "./types";
export type { AppSettings, WebtoonProject };

const SETTINGS_KEY = "ai_webtoon_studio_settings_v1";
const PROJECT_KEY = "ai_webtoon_studio_project_v1";

export const DEFAULT_SETTINGS: AppSettings = {
  textModel: "gemini-3.8-flash",
  imageModel: "nano-banana-2",
  allowExternalFallback: false,
};

export const DEFAULT_PROJECT: WebtoonProject = {
  id: "project-default",
  title: "2026 AI 마스터의 각성",
  author: "웹툰작가",
  synopsis: "2026년 대한민국, 평범한 웹툰 지망생이 우연히 차원 너머의 AI 스타일러스 펜을 손에 쥐게 되며 현실을 웹툰으로 바꾸는 신비한 사건에 휘말린다.",
  artStyle: "modern_korean_webtoon",
  layout: "webtoon_vertical",
  balloonStyle: "round_smooth",
  includeCover: true,
  characters: [
    {
      id: "char-1",
      name: "",
      description: "19세 고등학생 소년, 단정한 검은 숏컷 머리, 네이비 교복 셔츠와 슬랙스, 호기심 가득하고 결단력 있는 눈빛",
    },
  ],
  chapterCount: 1,
  cutCount: 4,
  storyPrompt: "우연히 손에 쥔 AI 펜에서 신비로운 푸른 빛이 뿜어져 나오며 첫 번째 사건이 시작되는 도입부.",
  scriptText: "",
  cuts: [],
  updatedAt: new Date().toISOString(),
};

// ── 외부 대체 동의 v2(2026-11-28, Master msg_c14f3ed45a35): 설정의 외부 관련 선택은 저장한 계정에만 유효 ──
// 현재 계정은 서버가 인증한 회원 ID를 작업 화면(StudioWorkspace)이 메모리에만 등록한다(브라우저 저장소에 두지 않음).
// 저장할 때 settingsOwner로 소유 계정을 기록하고, 읽을 때 소유 계정이 지금 계정과 다르면(계정 미확인·예전 저장값 포함)
// 「무료 대체 그림 사용」은 꺼짐, 「무료 대체 렌더러 직접 선택」은 기본 유료 모델로 보인다 — 같은 브라우저의 다른 계정 선택을 승계하지 않는다.
const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
let currentAccountId: string | null = null;
// v3: 인증 이벤트(로그아웃·다른 사용자)로 무효화된 계정. 같은 화면이 다시 렌더돼도 이 계정은 되살리지 않는다(페이지를 새로 열면 초기화)
let revokedAccountId: string | null = null;

/** 작업 화면이 서버에서 받은 로그인 회원 ID를 등록한다. 정규 UUID가 아니거나 무효화된 계정이면 계정 미확인(null) */
export function setCurrentAccountId(id: unknown): void {
  const ok = typeof id === "string" && ACCOUNT_ID.test(id) && id !== revokedAccountId;
  currentAccountId = ok ? (id as string) : null;
}
/** 인증 이벤트로 지금 계정을 무효화한다(허용에는 쓰지 않는다). null을 넘기면 무효화 기록만 지운다(시험용) */
export function revokeCurrentAccount(id: string | null): void {
  revokedAccountId = typeof id === "string" && ACCOUNT_ID.test(id) ? id : null;
  if (revokedAccountId) currentAccountId = null;
}
/**
 * 설정 저장 합치기(v3): 설정 창에서 회원이 동의 칸을 직접 건드리지 않았으면 지금 저장값의 동의를 그대로 둔다
 * (늦게 불러온 화면·숨은 칸 때문에 동의가 지워지지 않게). 나머지 칸은 화면 값.
 */
export function settingsForSave(fresh: AppSettings, edits: Pick<AppSettings, "textModel" | "imageModel" | "allowExternalFallback">, opts: { consentTouched: boolean }): AppSettings {
  return {
    ...fresh,
    textModel: edits.textModel,
    imageModel: edits.imageModel,
    allowExternalFallback: opts.consentTouched ? edits.allowExternalFallback === true : fresh.allowExternalFallback === true,
  };
}
export function getCurrentAccountId(): string | null {
  return currentAccountId;
}

/** 소유 계정이 지금 계정과 다르면 외부 관련 선택을 기본값으로 */
function scopeToAccount(s: AppSettings): AppSettings {
  if (currentAccountId && s.settingsOwner === currentAccountId) return s;
  return { ...s, allowExternalFallback: false, imageModel: s.imageModel === "pollinations-flux" ? DEFAULT_SETTINGS.imageModel : s.imageModel };
}

export function getStoredSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    // v1.27: 예전 버전이 저장한 회원 키 원문을 이 브라우저에서 지운다(키는 서버에만 둔다).
    if (parsed && typeof parsed === "object" && "geminiApiKey" in parsed) {
      delete parsed.geminiApiKey;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(parsed));
    }
    // 2026-11-03: 종료되는 옛 글 모델(Gemini 2.5, 12-01)로 저장된 설정은 새 모델 이름으로 바꿔 보여 준다.
    const textModel = parsed?.textModel === "gemini-2.5-flash-lite" ? "gemini-3.5-flash-lite" : parsed?.textModel === "gemini-2.5-flash" ? "gemini-3.8-flash" : parsed?.textModel;
    return scopeToAccount({ ...DEFAULT_SETTINGS, ...parsed, ...(textModel ? { textModel } : {}) });
  } catch (e) {
    console.warn("Failed to load settings:", e);
    return DEFAULT_SETTINGS;
  }
}

export function saveStoredSettings(settings: AppSettings): void {
  if (typeof window === "undefined") return;
  try {
    // v2: 저장한 계정을 함께 기록(계정 미확인이면 null → 다음에 읽을 때 외부 관련 선택은 기본값)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, settingsOwner: currentAccountId }));
  } catch (e) {
    console.error("Failed to save settings:", e);
  }
}

export function getStoredProject(): WebtoonProject {
  if (typeof window === "undefined") return DEFAULT_PROJECT;
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (!raw) return DEFAULT_PROJECT;
    const parsed = JSON.parse(raw);
    // 상황판 보완(2026-12-07): 깨지거나 옛 형식인 저장값은 기본 작품으로 보여 주고(저장값은 그대로 둠), 상황판이 복구 안내를 띄운다
    if (!isPlainObject(parsed)) return DEFAULT_PROJECT;
    const { projectOwner: _owner, ...rest } = parsed as Record<string, unknown>;
    void _owner;
    const project: WebtoonProject = { ...DEFAULT_PROJECT, ...(rest as Partial<WebtoonProject>) };
    if (!Array.isArray(project.characters)) project.characters = DEFAULT_PROJECT.characters;
    if (!Array.isArray(project.cuts)) project.cuts = [];
    const character = Array.isArray(project.characters) ? project.characters[0] : undefined;
    const starterFields: (keyof WebtoonProject)[] = [
      "id", "title", "author", "synopsis", "artStyle", "layout", "balloonStyle",
      "includeCover", "chapterCount", "cutCount", "storyPrompt",
    ];
    // Clear only the untouched legacy starter, preserving authored characters and artwork.
    if (
      character && project.characters.length === 1 &&
      character.id === DEFAULT_PROJECT.characters[0].id && character.name === "강민우" &&
      character.description === DEFAULT_PROJECT.characters[0].description &&
      !character.referenceImageUrl && !character.characterSheetUrl &&
      !project.coverImageUrl && !project.scriptText && project.cuts?.length === 0 &&
      starterFields.every((field) => project[field] === DEFAULT_PROJECT[field])
    ) {
      return { ...project, characters: [{ ...character, name: "" }] };
    }
    return project;
  } catch (e) {
    console.warn("Failed to load project:", e);
    return DEFAULT_PROJECT;
  }
}

/** 이 브라우저에 저장된 작품이 있는지(상황판 v1.38 — 없으면 「새 웹툰 시작하기」, 기본 예시 작품을 진행 중으로 세지 않음) */
export function hasStoredProject(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(localStorage.getItem(PROJECT_KEY));
  } catch {
    return false;
  }
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * 이 브라우저 저장 작품의 상태(상황판 보완 2026-12-07, Master msg_9fee4afe5dbb·msg_48a4819592da).
 * stored = 저장값 있음, corrupt = 읽을 수 없음(깨진 JSON·옛 형식), owner = 저장한 회원 ID(소유 표시 없는 옛 저장값은 null),
 * updatedAt = 저장값의 마지막 수정 시각. 저장할 때마다 다시 읽어 상황판이 새로고침 없이 맞춘다.
 */
export type StoredProjectMeta = { stored: boolean; corrupt: boolean; owner: string | null; updatedAt: string | null };

/** 저장 원문 → 상태(순수 함수, 시험 대상) */
export function parseStoredProjectMeta(raw: string | null): StoredProjectMeta {
  if (!raw) return { stored: false, corrupt: false, owner: null, updatedAt: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { stored: true, corrupt: true, owner: null, updatedAt: null };
  }
  const bad =
    !isPlainObject(parsed) ||
    ("characters" in parsed && !Array.isArray(parsed.characters)) ||
    ("cuts" in parsed && !Array.isArray(parsed.cuts)) ||
    ("title" in parsed && parsed.title != null && typeof parsed.title !== "string");
  if (bad) return { stored: true, corrupt: true, owner: null, updatedAt: null };
  const obj = parsed as Record<string, unknown>;
  const owner = typeof obj.projectOwner === "string" && ACCOUNT_ID.test(obj.projectOwner) ? obj.projectOwner : null;
  const updatedAt = typeof obj.updatedAt === "string" && !Number.isNaN(Date.parse(obj.updatedAt)) ? obj.updatedAt : null;
  return { stored: true, corrupt: false, owner, updatedAt };
}

export function readStoredProjectMeta(): StoredProjectMeta {
  if (typeof window === "undefined") return parseStoredProjectMeta(null);
  try {
    return parseStoredProjectMeta(localStorage.getItem(PROJECT_KEY));
  } catch {
    return { stored: false, corrupt: false, owner: null, updatedAt: null };
  }
}

/** 저장 원문 그대로(깨진 저장값 백업 내려받기용) */
export function readRawStoredProject(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(PROJECT_KEY);
  } catch {
    return null;
  }
}

/** 저장 작품 지우기 — 회원이 「새로 시작」을 확인했을 때만 부른다(자동으로 부르지 않음) */
export function discardStoredProject(): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.removeItem(PROJECT_KEY);
    return true;
  } catch {
    return false;
  }
}

/** 원고를 이 브라우저에 저장한다. 성공 true, 실패(저장 공간 가득 참 등) false — 2026-11-24부터 화면이 실패를 회원에게 알린다 */
export function saveStoredProject(project: WebtoonProject): boolean {
  if (typeof window === "undefined") return true;
  try {
    // 2026-12-07: 저장한 회원(projectOwner)을 함께 기록 — 같은 브라우저에서 계정을 바꾸면 상황판이 다른 계정 작품의 제목·시각을 보이지 않는다(계정 미확인이면 null)
    const { projectOwner: _prev, ...rest } = project as WebtoonProject & { projectOwner?: unknown };
    void _prev;
    const toSave = { ...rest, updatedAt: new Date().toISOString(), projectOwner: currentAccountId };
    localStorage.setItem(PROJECT_KEY, JSON.stringify(toSave));
    return true;
  } catch (e) {
    console.error("Failed to save project:", e);
    return false;
  }
}

export function exportProjectToJson(project: WebtoonProject): void {
  // 내보내는 파일에는 회원 ID(projectOwner)를 넣지 않는다
  const { projectOwner: _owner, ...exported } = project as WebtoonProject & { projectOwner?: unknown };
  void _owner;
  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
    JSON.stringify(exported, null, 2)
  )}`;
  const downloadAnchor = document.createElement("a");
  downloadAnchor.setAttribute("href", jsonString);
  const cleanTitle = (project.title || "webtoon").replace(/[^a-zA-Z0-9가-힣_-]/g, "_");
  downloadAnchor.setAttribute("download", `${cleanTitle}_project.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}
