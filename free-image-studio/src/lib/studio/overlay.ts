// 완성 그림 위에 한글 문구 넣기(플랜 docs/PLAN_20261125_TEXT_OVERLAY.md) — 브라우저 캔버스에서만, 서버·AI 호출 없음.
// 줄 나누기(wrapLines)와 글자 크기 자동 줄이기 규칙은 같은 저장소의 감성 글귀
// (emotion-writer/src/lib/studio/render.ts wrapLines·drawQuote)에서 옮겨 왔다. 배경 자르기는 하지 않는다(그림 크기 그대로).
import { fileNameFor } from "./saveStore.ts";

export const OVERLAY_TEXT_LIMIT = 200;
export const OVERLAY_SUB_LIMIT = 60;
/** 앱에 함께 실린 무료 한글 글꼴(@fontsource, OFL 1.1) — layout.tsx에서 불러온다 */
export const OVERLAY_FONTS = [
  { id: "Gowun Dodum", label: "고운돋움" },
  { id: "Nanum Myeongjo", label: "나눔명조" },
  { id: "Nanum Pen Script", label: "나눔손글씨" },
] as const;
export const OVERLAY_COLORS = [
  { value: "#ffffff", label: "흰색" },
  { value: "#111111", label: "검정" },
  { value: "#ffd84d", label: "노랑" },
] as const;
export type OverlayPosition = "top" | "center" | "bottom";
export type OverlayDesign = {
  font: string;
  /** 글자 크기 = 그림 너비의 몇 % (3~12) */
  sizePct: number;
  color: string;
  position: OverlayPosition;
  /** 그림 전체를 어둡게 하는 정도(0~60%) */
  dim: number;
  shadow: boolean;
};
export const DEFAULT_OVERLAY: OverlayDesign = { font: OVERLAY_FONTS[0].id, sizePct: 6, color: "#ffffff", position: "bottom", dim: 25, shadow: true };

const WIDTH_RATIO = 0.82;
const LINE_GAP = 1.45;
const BLOCK_MAX = 0.7;

export class OverlayError extends Error {}

/** 입력 검사 — 문제가 있으면 안내 문장, 없으면 null */
export function checkOverlayInput(text: string, sub: string, design: OverlayDesign): string | null {
  if (!text.trim()) return "넣을 문구를 적어 주세요.";
  if (Array.from(text).length > OVERLAY_TEXT_LIMIT) return `문구는 ${OVERLAY_TEXT_LIMIT}자까지 적을 수 있습니다.`;
  if (Array.from(sub).length > OVERLAY_SUB_LIMIT) return `둘째 줄은 ${OVERLAY_SUB_LIMIT}자까지 적을 수 있습니다.`;
  if (!OVERLAY_FONTS.some((f) => f.id === design.font)) return "글꼴을 다시 골라 주세요.";
  if (!/^#[0-9a-f]{6}$/i.test(design.color)) return "글자 색을 다시 골라 주세요.";
  return null;
}

/** 한 글자씩 재어 너비를 넘으면 줄을 바꾼다(감성 글귀 wrapLines 그대로 — 한글은 띄어쓰기가 없어도 나뉜다) */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const char of Array.from(paragraph)) {
      if (line && measure(line + char) > maxWidth) {
        result.push(line.trimEnd());
        line = char.trimStart();
      } else line += char;
    }
    result.push(line.trimEnd());
  }
  return result;
}

export type OverlayLayout = { size: number; lines: string[]; lineHeight: number; y: number; subSize: number; subY: number };

/**
 * 글자 크기·줄·세로 위치를 정한다. measure(글자, 크기)는 그 크기에서 잰 너비.
 * 글 덩어리가 그림 높이 70%를 넘으면 2px씩 줄이고, 최소 크기보다 작아져야 하면 오류를 낸다(감성 글귀 drawQuote 규칙).
 */
export function layoutOverlay(text: string, sub: string, width: number, height: number, design: OverlayDesign, measure: (s: string, size: number) => number): OverlayLayout {
  const min = Math.max(12, Math.round(width * 0.02));
  let size = Math.max(min, Math.round((width * Math.min(12, Math.max(3, design.sizePct))) / 100));
  const subSizeOf = (s: number) => Math.max(10, Math.round(s * 0.55));
  const blockOf = (s: number, n: number) => n * s * LINE_GAP + (sub.trim() ? subSizeOf(s) * 1.8 : 0);
  let lines: string[] = [];
  for (;;) {
    const s = size;
    lines = wrapLines(text.trim(), width * WIDTH_RATIO, (l) => measure(l, s));
    if (blockOf(size, lines.length) <= height * BLOCK_MAX) break;
    if (size - 2 < min) throw new OverlayError("문구가 그림에 비해 너무 깁니다. 줄 수나 글자 수를 줄여 주세요.");
    size -= 2;
  }
  const lineHeight = size * LINE_GAP;
  const block = blockOf(size, lines.length);
  const y = design.position === "top" ? height * 0.08 : design.position === "bottom" ? height * 0.92 - block : (height - block) / 2;
  const subSize = subSizeOf(size);
  return { size, lines, lineHeight, y, subSize, subY: y + lines.length * lineHeight + subSize * 0.6 };
}

/** 그림 위에 글자를 그린다(원본 그림 크기 그대로). 캔버스 문맥은 호출하는 쪽이 준비한다 */
export function drawOverlay(ctx: CanvasRenderingContext2D, image: CanvasImageSource, width: number, height: number, text: string, sub: string, design: OverlayDesign) {
  const font = (s: number) => `${s}px "${design.font}"`;
  const layout = layoutOverlay(text, sub, width, height, design, (l, s) => {
    ctx.font = font(s);
    return ctx.measureText(l).width;
  });
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  if (design.dim > 0) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(60, design.dim) / 100})`;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = design.color;
  ctx.shadowColor = design.shadow ? (design.color === "#111111" ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.6)") : "transparent";
  ctx.shadowBlur = design.shadow ? Math.max(4, layout.size * 0.15) : 0;
  ctx.font = font(layout.size);
  layout.lines.forEach((line, i) => ctx.fillText(line, width / 2, layout.y + i * layout.lineHeight));
  if (sub.trim()) {
    ctx.font = font(layout.subSize);
    ctx.fillText(sub.trim(), width / 2, layout.subY, width * WIDTH_RATIO);
  }
  ctx.shadowBlur = 0;
  return layout;
}

/** 입력 한 벌(문구·둘째 줄·설정)의 열쇠값 — 캔버스에 무엇을 그렸는지 표시한다 */
export function overlayKey(text: string, sub: string, design: OverlayDesign): string {
  return JSON.stringify([text, sub, design.font, design.sizePct, design.color, design.position, design.dim, design.shadow]);
}
export type DrawnState = { key: string; ok: boolean; error: string | null };
/**
 * 저장 가능 판정 — 캔버스에 마지막으로 그린 입력이 **지금 입력과 같고** 그 그리기가 성공했을 때만.
 * 문구·옵션을 바꾸면 열쇠값이 달라져 새 그림이 끝날 때까지(글꼴 불러오는 중 포함) 직전 캔버스는 저장되지 않는다(Master msg_0fd4c31ae08c).
 */
export function canSaveOverlay(drawn: DrawnState | null, currentKey: string, inputError: string | null, busy: boolean): boolean {
  return !busy && !inputError && !!drawn && drawn.ok && drawn.key === currentKey;
}

/** 내려받을 파일 이름 — 원래 저장 이름 뒤에 「-문구」(원본 파일과 겹치지 않음) */
export function overlayFileName(row: { requestId: string; title: string; width?: number; height?: number }, format: "png" | "jpeg"): string {
  return fileNameFor(row).replace(/\.png$/, `-문구.${format === "jpeg" ? "jpg" : "png"}`);
}
