// 엔진 모델 루트·그림 저장 폴더 화면 계산(엔진 0.8.9 계약 — free-music-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md §10, 고정 464b46000).
// 주인님 결정(free-image-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md 8·9절): 기본은 루트 하나 아래 ImageModels·MusicModels·그림·노래,
// 원하면 각각 다른 폴더, 무료 이미지의 「모델 폴더 바꾸기」는 루트 통째로(그림·음악 함께).
// 격리 사이트라 엔진은 전체 경로를 보내지 않는다 — 여기서도 폴더 이름·드라이브 글자만 다루고, 다른 칸이 와도 쓰지 않는다.

export const MOVE_STATES = ["idle", "pending", "preparing", "copying", "renaming", "verifying", "committing", "cleaning", "recovering", "failed"] as const;
export type MoveState = (typeof MOVE_STATES)[number];
export type RootMove = { state: MoveState; kind: string; done: number; total: number; reason: string; message: string };
export type RootInfo = { name: string; drive: string; modelsTogether: boolean; outputsUnderRoot: boolean; move: RootMove };
export type OutputInfo = { name: string; drive: string; set: boolean; underRoot: boolean; exists: boolean };

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
/** 폴더 이름·드라이브에 경로 구분자가 섞여 오면 마지막 한 칸만(전체 경로가 화면에 새지 않게) */
const leaf = (v: unknown) => str(v).split(/[\\/]/).filter(Boolean).pop() ?? "";
const driveOf = (v: unknown) => (/^[A-Za-z]:?$/.test(str(v)) ? `${str(v).slice(0, 1).toUpperCase()}:` : "");

/** move 칸 — 모르는 state는 idle로 보지 않고 failed로(진행 중인데 버튼이 열리는 일을 막음) */
export function parseMove(v: unknown): RootMove {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s = str(o.state, 20);
  const state: MoveState = !s ? "idle" : (MOVE_STATES as readonly string[]).includes(s) ? (s as MoveState) : "failed";
  return { state, kind: str(o.kind, 20), done: num(o.done), total: num(o.total), reason: str(o.reason, 40), message: str(o.message, 200) };
}

/** GET /image-models 의 root 칸(없으면 null = 0.8.8 이하 또는 기능 없음) */
export function parseRoot(models: unknown): RootInfo | null {
  const r = (models as { root?: unknown } | null)?.root;
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  return { name: leaf(o.name), drive: driveOf(o.drive), modelsTogether: o.modelsTogether === true, outputsUnderRoot: o.outputsUnderRoot === true, move: parseMove(o.move) };
}

/** GET /image-output */
export function parseOutput(v: unknown): OutputInfo | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  return { name: leaf(o.name), drive: driveOf(o.drive), set: o.set === true, underRoot: o.underRoot === true, exists: o.exists !== false };
}

/** 화면에 보이는 폴더 이름 — 「D: … \ AIMaster」(전체 경로 없음) */
export const folderLabel = (f: { name: string; drive: string } | null) => (f && (f.name || f.drive) ? `${f.drive || "?:"} … \\ ${f.name || "(이름 없음)"}` : "확인 전");

const MOVE_LABEL: Record<MoveState, string> = {
  idle: "",
  pending: "크기·남은 공간 확인 대기",
  preparing: "옮길 준비 중",
  copying: "복사 중",
  renaming: "이름 바꾸는 중",
  verifying: "확인 중",
  committing: "새 폴더로 설정 저장 중",
  cleaning: "예전 폴더 정리 중",
  recovering: "멈췄던 옮기기 되돌리는 중",
  failed: "옮기지 못함",
};
/** 진행 중이면(대기·실패·idle 제외) 폴더 버튼과 그림 맡기기를 막는다 */
export const moveBusy = (m: RootMove | null | undefined) => !!m && !["idle", "failed", "pending"].includes(m.state);

/** 진행·실패 한 줄(경로·파일 이름 없이 엔진 문구와 단계·퍼센트만) */
export function moveLine(m: RootMove | null | undefined): string {
  if (!m || m.state === "idle") return "";
  const pct = m.total > 0 ? ` ${Math.min(100, Math.round((m.done / m.total) * 100))}%` : "";
  const what = m.kind === "image" ? "그림 모델 " : m.kind === "music" ? "음악 모델 " : "";
  const base = `${what}${MOVE_LABEL[m.state]}${["copying", "verifying"].includes(m.state) ? pct : ""}`;
  if (m.state === "failed") return `${base}${m.message ? ` — ${m.message}` : ""}. 원래 폴더는 그대로이며 다시 시도할 수 있습니다.`;
  if (m.state === "pending") return `${base}${m.message ? ` — ${m.message}` : ""}.`;
  if (m.state === "recovering") return `${base}. 끝날 때까지 그림 맡기기와 폴더 바꾸기를 잠시 쉬어 주세요.`;
  return `${base}. 끝날 때까지 그림 맡기기와 폴더 바꾸기를 잠시 쉬어 주세요.`;
}

/** 모델·결과 상태를 따로(「모델만 합쳐짐, 결과는 따로」를 그대로) */
export function rootSummary(r: RootInfo): { models: string; outputs: string } {
  return {
    models: r.modelsTogether ? "그림·음악 모델이 이 루트 아래에 함께 있습니다" : "그림·음악 모델이 다른 폴더에 나뉘어 있습니다",
    outputs: r.outputsUnderRoot ? "완성 그림·노래도 이 루트 아래에 저장됩니다" : "완성 그림·노래는 루트 밖 폴더에 저장됩니다",
  };
}

export type SavedInfo = { kind: "saved"; name: string } | { kind: "failed"; reason: string; message: string } | null;
const SAVE_REASON: Record<string, string> = {
  "no-space": "저장 폴더 공간이 모자랍니다",
  "no-permission": "저장 폴더에 쓸 권한이 없습니다",
  missing: "저장 폴더를 찾지 못했습니다",
  "name-taken": "같은 이름의 파일을 피하지 못했습니다",
  failed: "저장하지 못했습니다",
};
/** 그림 작업 결과의 saved / saveError(경로 없음). 결과 파일은 엔진에 남아 지금처럼 받을 수 있다 */
export function parseSaved(result: unknown): SavedInfo {
  const o = (result && typeof result === "object" ? result : {}) as Record<string, unknown>;
  const s = o.saved as Record<string, unknown> | undefined;
  if (s && typeof s === "object" && s.ok === true) return { kind: "saved", name: leaf(s.name) };
  const e = o.saveError as Record<string, unknown> | undefined;
  if (e && typeof e === "object") {
    const reason = str(e.reason, 40);
    return { kind: "failed", reason, message: str(e.message, 200) || SAVE_REASON[reason] || SAVE_REASON.failed };
  }
  return null;
}
