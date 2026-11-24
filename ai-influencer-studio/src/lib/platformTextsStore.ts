import "server-only";
// 플랫폼별 글 저장·조회(표 aif_platform_texts) — 2026-11-24, CC-SNS-01. 순수 규칙은 platformTextsRow.ts.
// 저장·조회 실패(표가 아직 운영에 없을 때 포함)는 글 만들기 결과를 바꾸지 않는다 — 어떤 오류도 밖으로 던지지 않는다.
import { createAdminClient } from "@/lib/supabase/admin";
import { TABLE as HISTORY_TABLE } from "@/lib/historyStore";
import type { PlatformTextSet } from "./platformTexts";
import { buildTextsRow, isHistoryId, PLATFORM_TEXTS_TABLE, textsFromRow } from "./platformTextsRow";

/** 회원 본인 사진일 때만 글을 저장(같은 사진이면 덮어씀). 저장했으면 true */
export async function saveTexts(userId: string, historyId: unknown, texts: PlatformTextSet): Promise<boolean> {
  const row = buildTextsRow(userId, historyId, texts);
  if (!row) return false;
  try {
    const admin = createAdminClient();
    const { data: photo } = await admin.from(HISTORY_TABLE).select("id").eq("id", row.history_id).eq("user_id", userId).maybeSingle();
    if (!photo) return false;
    const { error } = await admin.from(PLATFORM_TEXTS_TABLE).upsert(row, { onConflict: "history_id" });
    return !error;
  } catch {
    return false;
  }
}

/** 회원 본인 사진의 저장된 글. 없거나 읽지 못하면 null */
export async function loadTexts(userId: string, historyId: unknown): Promise<PlatformTextSet | null> {
  if (!isHistoryId(historyId)) return null;
  try {
    const { data, error } = await createAdminClient()
      .from(PLATFORM_TEXTS_TABLE)
      .select("texts")
      .eq("history_id", historyId)
      .eq("user_id", userId)
      .maybeSingle();
    return error ? null : textsFromRow(data);
  } catch {
    return null;
  }
}
