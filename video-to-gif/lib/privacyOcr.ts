import { clampRect, type Rect } from "./eraseRegion.ts";

export type PrivacyKind = "phone" | "email" | "identity" | "card";
type Word = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };
type Size = { width: number; height: number };
type Finding = { kind: PrivacyKind; rect: Rect };
export type PrivacyCandidate = Finding & { time: number; lastTime: number };

export const PRIVACY_LABELS: Record<PrivacyKind, string> = {
  phone: "전화번호",
  email: "이메일",
  identity: "주민번호 형식",
  card: "카드번호 형식",
};

const patterns: [PrivacyKind, RegExp][] = [
  ["email", /(?<![\w.+-])[a-z0-9._%+-]+\s*@\s*[a-z0-9-]+(?:\s*\.\s*[a-z0-9-]+)*\s*\.\s*[a-z]{2,}(?![\w-])/gi],
  ["phone", /(?<![\d-])(?:01[016789]|02|0[3-6][1-5]|070)\s*[-. ]\s*\d{3,4}\s*[-. ]\s*\d{4}(?!\d|\s*[-.]\s*\d)/g],
  ["identity", /(?<![\d-])\d{6}\s*[- ]\s*\d{7}(?!\d|\s*-\s*\d)/g],
  ["card", /(?<![\d-])\d{4}(?:\s*[- ]\s*\d{4}){3}(?!\d|\s*[- ]\s*\d)/g],
];

export function privacyFrameTimes(duration: number): number[] {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const count = Math.min(30, Math.ceil(duration));
  return Array.from({ length: count }, (_, index) => duration * (index + 0.5) / count);
}

export function findPrivacyInLines(lines: readonly (readonly Word[])[], canvas: Size, source: Size): Finding[] {
  if (!(canvas.width > 0 && canvas.height > 0 && source.width > 0 && source.height > 0)) return [];
  const sx = source.width / canvas.width;
  const sy = source.height / canvas.height;
  const findings: Finding[] = [];
  for (const line of lines) {
    let text = "";
    const offsets = line.map(({ text: word, bbox }) => {
      const start = text.length;
      text += word.normalize("NFKC").replace(/[−–—]/g, "-");
      const end = text.length;
      text += " ";
      return { start, end, bbox };
    });
    for (const [kind, pattern] of patterns) {
      for (const match of Array.from(text.matchAll(pattern))) {
        const finish = match.index + match[0].length;
        const boxes = offsets
          .filter(({ start, end }) => start < finish && end > match.index)
          .map(({ bbox }) => bbox)
          .filter(({ x0, y0, x1, y1 }) => [x0, y0, x1, y1].every(Number.isFinite) && x1 > x0 && y1 > y0);
        if (!boxes.length) continue;
        const x = Math.min(...boxes.map((box) => box.x0)) - 4;
        const y = Math.min(...boxes.map((box) => box.y0)) - 4;
        const right = Math.max(...boxes.map((box) => box.x1)) + 4;
        const bottom = Math.max(...boxes.map((box) => box.y1)) + 4;
        const rect = clampRect({ x: x * sx, y: y * sy, w: (right - x) * sx, h: (bottom - y) * sy }, source.width, source.height, 0);
        if (rect) findings.push({ kind, rect });
      }
    }
  }
  return findings;
}

export function mergePrivacyFrame(candidates: PrivacyCandidate[], findings: Finding[], time: number, previousTime?: number) {
  for (const finding of findings) {
    const rect = finding.rect;
    const match = candidates.find((candidate) => {
      if (candidate.lastTime !== previousTime || candidate.kind !== finding.kind) return false;
      const other = candidate.rect;
      const overlap = Math.max(0, Math.min(rect.x + rect.w, other.x + other.w) - Math.max(rect.x, other.x))
        * Math.max(0, Math.min(rect.y + rect.h, other.y + other.h) - Math.max(rect.y, other.y));
      return overlap >= 0.55 * (rect.w * rect.h + other.w * other.h - overlap);
    });
    if (match) {
      const x = Math.min(match.rect.x, rect.x);
      const y = Math.min(match.rect.y, rect.y);
      match.rect = {
        x, y,
        w: Math.max(match.rect.x + match.rect.w, rect.x + rect.w) - x,
        h: Math.max(match.rect.y + match.rect.h, rect.y + rect.h) - y,
      };
      match.lastTime = time;
    } else {
      candidates.push({ ...finding, time, lastTime: time });
    }
  }
}
