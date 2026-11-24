// 마스크 편집기 단축키 판정(순수 함수 — 브라우저 없이 시험)
// [ = 브러시 작게, ] = 브러시 크게, Ctrl/⌘+Z = 마지막 붓질 되돌리기
// 글 입력 칸에 커서가 있을 때·한글 조합 중·처리 중에는 아무것도 하지 않는다(그 칸의 기본 동작을 빼앗지 않음).

export type MaskShortcut = "smaller" | "bigger" | "undo" | null;

export interface KeyLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
  targetTag?: string; // 대문자 태그 이름(INPUT·TEXTAREA·SELECT 등)
  targetType?: string; // INPUT의 type(range·checkbox 등 글을 쓰지 않는 칸은 허용)
  targetEditable?: boolean; // contenteditable
}

const NON_TEXT_INPUTS = new Set(["range", "checkbox", "radio", "button", "submit", "reset", "color"]);

export const BRUSH_MIN = 1;
export const BRUSH_MAX = 15;

export function maskShortcut(e: KeyLike, busy = false): MaskShortcut {
  if (busy || e.isComposing) return null;
  const tag = (e.targetTag ?? "").toUpperCase();
  const nonTextInput = tag === "INPUT" && NON_TEXT_INPUTS.has((e.targetType ?? "").toLowerCase());
  if (e.targetEditable || (tag === "INPUT" && !nonTextInput) || tag === "TEXTAREA" || tag === "SELECT") return null;
  if (e.altKey) return null;
  const mod = !!(e.ctrlKey || e.metaKey);
  // 한글 자판 상태에서도 같은 자리 키가 되도록 key와 code를 함께 본다
  const isZ = e.key === "z" || e.key === "Z" || e.code === "KeyZ";
  if (mod && isZ && !e.shiftKey) return "undo";
  if (mod) return null;
  if (e.key === "[" || e.code === "BracketLeft") return "smaller";
  if (e.key === "]" || e.code === "BracketRight") return "bigger";
  return null;
}

export function nextBrush(current: number, action: "smaller" | "bigger"): number {
  const n = current + (action === "bigger" ? 1 : -1);
  return Math.min(BRUSH_MAX, Math.max(BRUSH_MIN, n));
}
