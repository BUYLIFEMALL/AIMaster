// 플랫폼별 글 저장 표(aif_platform_texts)의 순수 규칙 — 2026-11-24, CC-SNS-01. DB 호출은 platformTextsStore.ts.
import { TEXT_FIELDS, type PlatformTextSet } from "./platformTexts";

export const PLATFORM_TEXTS_TABLE = "aif_platform_texts";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_FIELD = 50_000;

/** 다섯 칸이 모두 알맞은 글자면 그 다섯 칸만 돌려준다(다른 칸은 버림) */
function pickTexts(raw: unknown): PlatformTextSet | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const out = {} as PlatformTextSet;
  for (const { key } of TEXT_FIELDS) {
    const v = src[key];
    if (typeof v !== "string" || v.length > MAX_FIELD) return null;
    out[key] = v;
  }
  return out;
}

/** 저장할 한 줄. 갤러리에 저장된 사진(uuid)일 때만 — 브라우저에만 있는 옛 사진(hist_…)은 null */
export function buildTextsRow(userId: string, historyId: unknown, texts: unknown) {
  if (typeof historyId !== "string" || !UUID.test(historyId)) return null;
  const picked = pickTexts(texts);
  if (!picked) return null;
  return { user_id: userId, history_id: historyId, texts: picked, updated_at: new Date().toISOString() };
}

/** 읽은 줄 → 글. 모양이 맞지 않으면 null */
export function textsFromRow(row: { texts?: unknown } | null | undefined): PlatformTextSet | null {
  return row ? pickTexts(row.texts) : null;
}

export function isHistoryId(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}
