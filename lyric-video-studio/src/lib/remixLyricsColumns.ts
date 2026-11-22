// 사본 — 기준 music/lib/remixLyricsColumns.ts (2026-11-22). 이 파일을 직접 고치지 말고 기준을 고친 뒤 복사한다.
// 리믹스 가사 새 3칸 이름과 「칸 없음」 오류 판정(2026-11-22 remixVariantInsert.ts에서 분리 — 의존 없는 순수 부분).
// 가사 영상(lyric-video-studio/src/lib/remixLyricsColumns.ts)이 이 파일만 사본으로 쓴다. 동작은 분리 전과 같다.

export const REMIX_LYRICS_COLUMNS = ["suno_task_id", "lyrics", "lyrics_status"] as const;
export const REMIX_VARIANTS_TABLE = "music_track_remix_variants";

export interface DbErrorLike {
  code?: string | number | null;
  message?: string | null;
  details?: string | null;
}

/** 오류 문구에서 뽑은 칸·표(원문은 보관하지 않음) */
export interface MissingColumnInfo {
  code: "42703" | "PGRST204";
  column: string;
  table: string | null;
}

// 형식(이 셋만 인정, 그 밖 자유 문구는 판정 불가):
//  42703 ① column "<칸>" of relation "<표>" does not exist  ② column "<칸>" does not exist  ③ column <표>.<칸> does not exist
//  PGRST204  Could not find the '<칸>' column of '<표>' in the schema cache
const PG_QUOTED = /^column "([^"]+)"(?: of relation "([^"]+)")? does not exist$/;
const PG_DOTTED = /^column ([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*) does not exist$/;
const PGRST = /^Could not find the '([^']+)' column of '([^']+)' in the schema cache$/;

function parseOne(code: string, text: string): MissingColumnInfo | null {
  const s = text.trim();
  if (code === "42703") {
    let m = PG_QUOTED.exec(s);
    if (m) return { code, column: m[1], table: m[2] ?? null };
    m = PG_DOTTED.exec(s);
    if (m) return { code, column: m[2], table: m[1] };
    return null;
  }
  if (code === "PGRST204") {
    const m = PGRST.exec(s);
    if (m) return { code, column: m[1], table: m[2] };
  }
  return null;
}

function sameInfo(a: MissingColumnInfo, b: MissingColumnInfo): boolean {
  return a.column === b.column && (a.table === null || b.table === null || a.table === b.table);
}

/**
 * 「칸 없음」 오류의 칸·표를 형식대로만 뽑는다. message·details를 **둘 다** 해석해,
 * 해석된 근거가 서로 다르면(칸이 다르거나 둘 다 적힌 표가 다르면) 판정 불가(null) — 재시도하지 않게 한다.
 */
export function parseMissingColumnError(err: DbErrorLike | null | undefined): MissingColumnInfo | null {
  if (!err) return null;
  const code = String(err.code ?? "");
  if (code !== "42703" && code !== "PGRST204") return null;
  const hits: MissingColumnInfo[] = [];
  for (const text of [err.message, err.details]) {
    if (typeof text === "string" && text) {
      const hit = parseOne(code, text);
      if (hit) hits.push(hit);
    }
  }
  if (!hits.length) return null;
  if (hits.length === 2 && !sameInfo(hits[0], hits[1])) return null;
  const table = hits.find((h) => h.table !== null)?.table ?? null;
  return { code: hits[0].code, column: hits[0].column, table };
}

/** 이번 새 3칸 중 하나가 없어서 난 오류인지 — 칸 이름 전체 일치, 표 이름이 있으면 변주 표와 일치 */
export function isMissingLyricsColumnError(err: DbErrorLike | null | undefined): boolean {
  const info = parseMissingColumnError(err);
  if (!info) return false;
  if (!(REMIX_LYRICS_COLUMNS as readonly string[]).includes(info.column)) return false;
  if (info.table !== null && info.table !== REMIX_VARIANTS_TABLE && info.table !== `public.${REMIX_VARIANTS_TABLE}`) return false;
  return true;
}

/** 새 3칸만 뺀 복사본(행 수·순서·나머지 칸 그대로) */
export function stripLyricsColumns<T extends Record<string, unknown>>(rows: T[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const copy: Record<string, unknown> = { ...row };
    for (const k of REMIX_LYRICS_COLUMNS) delete copy[k];
    return copy;
  });
}
