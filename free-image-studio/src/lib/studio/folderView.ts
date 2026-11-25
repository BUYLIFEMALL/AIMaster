// 엔진 모델 루트·그림 저장 폴더 화면 계산(엔진 0.8.9 계약 — free-music-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md §10~§13, 고정 6d25b6718).
// 주인님 결정(free-image-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md 8~10절): 기본은 루트 하나 아래 Image_Model·Music_Model·Image_Output·Music_Output(10절, 11-25 이름 변경),
// 원하면 각각 다른 폴더, 무료 이미지의 「모델 폴더 바꾸기」는 루트 통째로(그림·음악 함께).
// 격리 사이트라 화면에는 폴더 이름 한 칸·드라이브 글자와 **사이트가 정한 고정 문구**만 보인다 — 엔진이 보낸 문장(message·error)은 쓰지 않는다(Master msg_2b7ba1cf8004).
import { EngineError } from "../engine.ts";

export const MOVE_STATES = ["idle", "pending", "preparing", "copying", "renaming", "verifying", "committing", "cleaning", "recovering", "failed"] as const;
/** unknown = 엔진이 계약에 없는 상태를 보냄 → 화면은 쓰기를 막고 읽기 한 번으로 다시 확인 */
export type MoveState = (typeof MOVE_STATES)[number] | "unknown";
export type RootMove = { state: MoveState; kind: string; done: number; total: number; reason: string };
export type RootInfo = { name: string; drive: string; shown: string; modelsTogether: boolean; outputsUnderRoot: boolean; move: RootMove };
export type OutputInfo = { name: string; drive: string; shown: string; set: boolean; underRoot: boolean; exists: boolean };

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
/** 폴더 이름·드라이브에 경로 구분자가 섞여 오면 마지막 한 칸만(전체 경로가 화면에 새지 않게) */
const leaf = (v: unknown) => str(v).split(/[\\/]/).filter(Boolean).pop() ?? "";
// 드라이브 글자만 — 「E」「E:」「E:\」「E:/」 모두 받는다(0.8.8 pick-folder는 「E:\」로 보냄). 그 밖(경로 등)은 버림
const driveOf = (v: unknown) => (/^[A-Za-z](?::[\\/]?)?$/.test(str(v)) ? `${str(v).slice(0, 1).toUpperCase()}:` : "");

/**
 * 엔진이 보낸 「사용자 이름만 가린 전체 경로」(shown, 계약 free-music-studio PLAN_20261125_ENGINE_MODEL_ROOT 13-2 `213303880`) —
 * 윈도우(드라이브 글자로 시작)·맥(「/」로 시작, 계약 13-2 규칙 5·6) 경로만, 제어 글자 제거, 260자까지.
 * 사용자 이름이 가려지지 않은 「X:\Users\<이름>」·「/Users/<이름>」 모양이 오면 버린다(그때는 드라이브 … \ 이름). UNC(\\서버)는 받지 않음.
 */
export function shownPath(v: unknown): string {
  const s = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 260) : "";
  if (/^[A-Za-z]:\\/.test(s)) {
    if (/^[A-Za-z]:\\Users\\(?!…(\\|$))/i.test(s)) return "";
    return s;
  }
  if (/^\/(?!\/)/.test(s)) {
    if (/^\/Users\/(?!…(\/|$))/i.test(s)) return ""; // 맥 사용자 이름 미가림
    return s;
  }
  return "";
  return s;
}

/** 이동 실패·대기 사유별 고정 문구(계약 §13 SCOPED_MESSAGES 중 이동에 쓰는 것) — 목록에 없는 사유는 failed/pending */
const MOVE_REASON: Record<string, string> = {
  rejected: "고를 수 없는 폴더입니다.",
  "sources-overlap": "그림·음악 모델 폴더가 서로 겹쳐 있어 한 번에 옮길 수 없습니다.",
  "targets-overlap": "고른 곳의 그림·음악 모델 폴더가 실제로 같은 곳을 가리킵니다.",
  "target-not-empty": "고른 곳에 이미 내용이 있는 폴더가 있습니다.",
  pending: "확인하는 중입니다.",
  "size-unknown": "옮길 크기를 아직 재는 중입니다.",
  "free-unknown": "드라이브 남은 공간을 확인하지 못했습니다.",
  busy: "다른 작업이 진행 중입니다.",
  missing: "폴더를 찾을 수 없습니다(분리된 드라이브일 수 있음).",
  "no-space": "드라이브 남은 공간이 모자랍니다.",
  "no-permission": "그 폴더에 쓸 권한이 없습니다.",
  "needs-check": "폴더 상태를 확인해야 합니다.",
  failed: "처리하지 못했습니다.",
};

/** move 칸 — 비어 있으면 idle, 계약에 없는 상태는 unknown(쓰기 보류), 사유는 목록에 있는 것만 */
export function parseMove(v: unknown): RootMove {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s = str(o.state, 20);
  const state: MoveState = !s ? "idle" : (MOVE_STATES as readonly string[]).includes(s) ? (s as MoveState) : "unknown";
  const r = str(o.reason, 40);
  const reason = state === "failed" || state === "pending" ? (Object.hasOwn(MOVE_REASON, r) ? r : state) : "";
  const kind = o.kind === "image" || o.kind === "music" ? o.kind : "";
  return { state, kind, done: num(o.done), total: num(o.total), reason };
}

/** GET /image-models 의 root 칸(없으면 null = 0.8.8 이하 또는 기능 없음) */
export function parseRoot(models: unknown): RootInfo | null {
  const r = (models as { root?: unknown } | null)?.root;
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  return { name: leaf(o.name), drive: driveOf(o.drive), shown: shownPath(o.shown), modelsTogether: o.modelsTogether === true, outputsUnderRoot: o.outputsUnderRoot === true, move: parseMove(o.move) };
}

/** GET /image-output */
export function parseOutput(v: unknown): OutputInfo | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  return { name: leaf(o.name), drive: driveOf(o.drive), shown: shownPath(o.shown), set: o.set === true, underRoot: o.underRoot === true, exists: o.exists !== false };
}

/** 화면에 보이는 폴더 이름 — 「D: … \ AIMaster」. 엔진이 고른 결과(pick)를 그대로 넘겨도 여기서 한 칸·드라이브 글자만 남긴다 */
export function folderLabel(f: { name: string; drive: string; shown?: string } | null): string {
  if (!f) return "확인 전";
  const full = shownPath(f.shown);
  if (full) return full; // 엔진 0.8.9+ 가린 전체 경로(주인님 「전체 경로, 사용자 이름만 가림」)
  const n = leaf(f.name);
  const d = driveOf(f.drive);
  // 엔진은 폴더 이름에 사용자 이름이 드러나면 name 칸을 빼고 보낸다(d92d6b35d) — 그때는 드라이브만
  if (!n) return d ? `${d} … (폴더 이름 숨김)` : "확인 전";
  return `${d || "?:"} … \\ ${n}`;
}

const STEP: Record<string, string> = {
  pending: "크기·남은 공간 확인 대기",
  preparing: "옮길 준비 중",
  copying: "복사 중",
  renaming: "이름 바꾸는 중",
  verifying: "확인 중",
  committing: "새 폴더로 설정 저장 중",
  cleaning: "예전 폴더 정리 중",
  recovering: "폴더 옮기기 상태 확인 중", // 엔진은 옮기기 기록이 있으면 진행·복구 구분 없이 recovering — 원인·동작을 단정하지 않음(Master msg_ab08dbf1a76d)
};
/** 진행 중(진행 보기 폴링 대상) — 알려진 진행 단계만 */
export const moveBusy = (m: RootMove | null | undefined) => !!m && ["preparing", "copying", "renaming", "verifying", "committing", "cleaning", "recovering"].includes(m.state);
/** 쓰기 보류 — 모르는 상태 또는 「확인 필요」 실패. 폴링은 하지 않고 「상태 다시 읽기」 한 번으로 확인 */
export const moveHold = (m: RootMove | null | undefined) => !!m && (m.state === "unknown" || (m.state === "failed" && m.reason === "needs-check"));

const WAIT = " 끝날 때까지 그림 맡기기와 폴더 바꾸기를 잠시 쉬어 주세요.";
const HELD = " 확인될 때까지 폴더 바꾸기와 모델 지우기를 막아 두었습니다. 완성한 그림 파일과 내려받기는 그대로입니다.";
/** 진행·실패 한 줄 — 단계·퍼센트·고정 문구만(엔진 문장·경로·파일 이름 없음) */
export function moveLine(m: RootMove | null | undefined): string {
  if (!m || m.state === "idle") return "";
  if (m.state === "unknown") return `엔진이 알려 준 옮기기 상태를 알 수 없습니다.${HELD} 「🔄 상태 다시 읽기」로 한 번 확인해 주세요.`;
  const what = m.kind === "image" ? "그림 모델 " : m.kind === "music" ? "음악 모델 " : "";
  if (m.state === "failed" && m.reason === "needs-check") return `폴더 상태를 확인해야 합니다. 엔진 창에서 폴더를 확인해 주세요.${HELD}`;
  if (m.state === "failed") return `${what}옮기지 못함 — ${MOVE_REASON[m.reason] ?? MOVE_REASON.failed} 원래 폴더는 그대로이며 다시 시도할 수 있습니다.`;
  if (m.state === "pending") return `${STEP.pending} — ${MOVE_REASON[m.reason] ?? MOVE_REASON.pending}`;
  const pct = m.total > 0 && (m.state === "copying" || m.state === "verifying") ? ` ${Math.min(100, Math.round((m.done / m.total) * 100))}%` : "";
  return `${what}${STEP[m.state]}${pct}.${WAIT}`;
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
/** 그림 작업 결과의 saved / saveError — 사유별 고정 문구만(엔진 message 무시). 결과 파일은 엔진에 남아 지금처럼 받을 수 있다 */
export function parseSaved(result: unknown): SavedInfo {
  const o = (result && typeof result === "object" ? result : {}) as Record<string, unknown>;
  const s = o.saved as Record<string, unknown> | undefined;
  if (s && typeof s === "object" && s.ok === true) return { kind: "saved", name: leaf(s.name) };
  const e = o.saveError as Record<string, unknown> | undefined;
  if (e && typeof e === "object") {
    const r = str(e.reason, 40);
    const reason = Object.hasOwn(SAVE_REASON, r) ? r : "failed";
    return { kind: "failed", reason, message: SAVE_REASON[reason] };
  }
  return null;
}

const FAIL_BY_STATUS: Record<number, string> = {
  400: "고를 수 없는 폴더이거나 번호가 맞지 않습니다. 폴더를 다시 골라 주세요.",
  409: "지금은 바꿀 수 없습니다(다른 작업 중이거나 이미 쓴·만료된 번호). 상태를 확인한 뒤 폴더를 다시 골라 주세요.",
};
/**
 * 폴더 동작(고르기·바꾸기·열기)의 오류를 고정 문구로 바꾼다 — 엔진이 보낸 오류 문장은 버린다.
 * 화면 자신이 만든 오류(번호 모양 검사 kind invalid·status 0)와 화면 이탈(stale)만 그대로 둔다.
 */
export function folderError(e: unknown): unknown {
  if (e instanceof EngineError && (e.kind === "stale" || (e.kind === "invalid" && e.status === 0))) return e;
  if (!(e instanceof EngineError)) return new Error("처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  const text =
    e.kind === "offline"
      ? "내 PC 엔진이 응답하지 않습니다. 엔진이 켜져 있는지 확인해 주세요."
      : e.status === 401
        ? "엔진 연결이 풀렸습니다. 다시 연결해 주세요."
        : (FAIL_BY_STATUS[e.status] ?? "처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  const out = new EngineError(e.kind, text, e.status);
  out.beforeSend = e.beforeSend;
  return out;
}
