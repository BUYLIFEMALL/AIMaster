// 프로젝트 문서 모델과 블록 덮어쓰기(순수 함수 — 서버·화면 공용).
// 원본 블록은 그대로 두고, 회원이 바꾼 글 조각·그림 자리만 번호로 저장한다(원본 한 벌 공유, 회원 공간 절약).

export type Area = "header" | "content" | "footer";
export type ProjectBlock = {
  uid: string;
  blockId: number;
  area: Area;
  /** 글 조각 번호 → 새 글 */
  texts?: Record<string, string>;
  /** 그림 자리 번호 → 새 그림(외부 https 주소 또는 obj:<bucket>/<user_id>/... 회원 파일) */
  images?: Record<string, string>;
};
export type ProjectDoc = { v: 1; title: string; blocks: ProjectBlock[] };

export const MAX_PROJECTS = 50;
export const MAX_BLOCKS = 40;
export const MAX_TEXT = 4000;

export const EMPTY_DOC: ProjectDoc = { v: 1, title: "새 홈페이지", blocks: [] };

const AREAS: Area[] = ["header", "content", "footer"];

function cleanMap(input: unknown, allow: (v: string) => boolean): Record<string, string> | undefined {
  if (!input || typeof input !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!/^\d{1,4}$/.test(k) || typeof v !== "string") continue;
    if (v.length > MAX_TEXT || !allow(v)) continue;
    out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function isImageRef(v: string): boolean {
  return /^https:\/\/[^\s"'<>()]+$/.test(v) || /^obj:[a-z0-9_-]+\/[0-9a-f-]{36}\/[\w./-]+$/i.test(v);
}

/** 화면에서 받은 문서를 검사해 안전한 모양으로만 돌려준다(모르는 칸·잘못된 값은 버림). */
export function sanitizeDoc(input: unknown): ProjectDoc | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as { title?: unknown; blocks?: unknown };
  if (!Array.isArray(raw.blocks)) return null;
  const blocks: ProjectBlock[] = [];
  const seen = new Set<string>();
  for (const b of raw.blocks.slice(0, MAX_BLOCKS)) {
    if (!b || typeof b !== "object") continue;
    const r = b as Record<string, unknown>;
    const blockId = Number(r.blockId);
    const area = r.area as Area;
    const uid = typeof r.uid === "string" && /^[\w-]{1,40}$/.test(r.uid) ? r.uid : "";
    if (!Number.isInteger(blockId) || blockId <= 0 || !AREAS.includes(area) || !uid || seen.has(uid)) continue;
    seen.add(uid);
    const texts = cleanMap(r.texts, () => true);
    const images = cleanMap(r.images, isImageRef);
    blocks.push({ uid, blockId, area, ...(texts ? { texts } : {}), ...(images ? { images } : {}) });
  }
  const title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 80) : EMPTY_DOC.title;
  return { v: 1, title, blocks };
}

export function newUid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/** 헤더 → 본문 → 푸터 순서로 정렬(같은 영역 안에서는 들어온 순서 유지). */
export function orderBlocks<T extends { area: Area }>(blocks: T[]): T[] {
  return AREAS.flatMap((a) => blocks.filter((b) => b.area === a));
}

// ── 글 조각 ──
// 태그 사이 글 가운데 글자(한글·영문·숫자)가 있는 것. script·style 안은 건너뛴다.
type Piece = { at: number; text: string };

function splitPieces(html: string): { parts: string[]; pieces: Piece[] } {
  const parts = html.split(/(<[^>]*>)/);
  const pieces: Piece[] = [];
  let skip: string | null = null;
  parts.forEach((p, i) => {
    if (p.startsWith("<")) {
      const open = /^<(script|style|textarea)\b/i.exec(p);
      if (open && !p.endsWith("/>")) skip = open[1].toLowerCase();
      else if (skip && new RegExp(`^</${skip}\\b`, "i").test(p)) skip = null;
      return;
    }
    if (skip) return;
    if (/[0-9A-Za-z가-힣]/.test(p) && p.trim()) pieces.push({ at: i, text: p });
  });
  return { parts, pieces };
}

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const encode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 블록 HTML의 글 조각(앞뒤 공백 뺀 읽기용 글) 목록. */
export function extractTexts(html: string): string[] {
  return splitPieces(html).pieces.map((p) => decode(p.text).replace(/\s+/g, " ").trim());
}

// ── 그림 자리 ──
// <img src="…"> 와 style 안 url(…). 나타나는 순서대로 번호를 매긴다.
const IMG_RE = /(<img\b[^>]*?\ssrc=")([^"]+)(")|(url\(\s*['"]?)([^'")]+?)(['"]?\s*\))/g;

export function extractImages(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(IMG_RE)) out.push(m[2] ?? m[5]);
  return out;
}

/** 글·그림 덮어쓰기를 블록 HTML에 적용한다. resolveImage는 저장값(obj:… 등)을 실제 주소로 바꾼다. */
export function applyOverrides(html: string, texts?: Record<string, string>, images?: Record<string, string>, resolveImage: (v: string) => string = (v) => v): string {
  let out = html;
  if (texts && Object.keys(texts).length) {
    const { parts, pieces } = splitPieces(out);
    pieces.forEach((p, n) => {
      const v = texts[String(n)];
      if (v === undefined) return;
      const lead = /^\s*/.exec(p.text)![0];
      const tail = /\s*$/.exec(p.text)![0];
      parts[p.at] = lead + encode(v.replace(/\s*\n\s*/g, " ")) + tail; // 줄바꿈을 <br>로 넣으면 조각이 쪼개져 번호가 밀린다
    });
    out = parts.join("");
  }
  if (images && Object.keys(images).length) {
    let n = 0;
    out = out.replace(IMG_RE, (whole, a, _s, c, d, _u, f) => {
      const v = images[String(n++)];
      if (v === undefined) return whole;
      const url = resolveImage(v).replace(/["'()<>\s]/g, encodeURIComponent);
      return a !== undefined ? `${a}${url}${c}` : `${d}${url}${f}`;
    });
  }
  return out;
}

/** 회원 파일 참조 obj:<bucket>/<path> 를 나눈다. */
export function parseObjRef(v: string): { bucket: string; path: string } | null {
  const m = /^obj:([a-z0-9_-]+)\/(.+)$/i.exec(v);
  return m ? { bucket: m[1], path: m[2] } : null;
}
