// 리믹스 가사 1차 — 새 변주 저장의 구형 스키마 호환 판정(PHASE1-COMPAT-MOCK A2·A3, 2026-11-20 Master msg_588297d118e7·msg_cfe322ab3108).
// 순수 모듈: Supabase를 직접 부르지 않고 넘겨받은 insert 함수만 쓴다. 아직 어디에도 연결하지 않는다(remixSync·콜백 변경 없음).
// 설계: docs/PLAN_20261120_REMIX_LYRICS_PERSISTENCE.md 부록 PHASE1-COMPAT-MOCK, 표본 docs/fixtures/remix-lyrics-compat-mock-20261120.json.

import { CONFIRMED_REJECTIONS } from "./remixSaveLockDb";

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

/**
 * insert 응답. Supabase JS(PostgREST 클라이언트)는 연결이 끊기면 예외 대신 `status: 0`과 빈 code를 돌려준다.
 * 분류는 classifyInsertResponse — 2xx+오류 없음만 성공, 근거 있는 (status, code) 조합만 확정 거절, 그 밖(status 0·transportLost·상태 불명·5xx·출처 불명 조합 등)은 모두 불확실.
 */
export interface InsertResponse {
  error: DbErrorLike | null;
  status?: number;
  transportLost?: boolean;
}

export type InsertFn = (rows: Record<string, unknown>[]) => Promise<InsertResponse>;

export type InsertOutcome =
  | "ok" // 첫 insert 성공
  | "ok_without_lyrics_columns" // 구형 DB — 3칸 뺀 재시도 성공
  | "error" // 첫 insert 오류(재시도 대상 아님)
  | "uncertain" // 첫 insert 전송 결과 불확실(예외·status 0·transportLost) — 이미 저장됐을 수 있음
  | "retry_failed" // 재시도도 오류
  | "retry_uncertain" // 재시도 전송 결과 불확실
  | "skipped"; // 저장할 행 0개

/** 결과에 담는 오류 코드 — 이 목록 밖은 "other", 없으면 "none" */
export const KNOWN_ERROR_CODES = ["42703", "PGRST204", "42501", "23505", "42P01"] as const;
export type ErrorCodeLabel = (typeof KNOWN_ERROR_CODES)[number] | "other" | "none";

export interface InsertResult {
  outcome: InsertOutcome;
  calls: number;
  /** 원문(message·details)·행 값은 담지 않는다. 칸은 이번 3칸일 때만, 표는 변주 표일 때만, 그 밖은 null */
  error: { code: ErrorCodeLabel; column: (typeof REMIX_LYRICS_COLUMNS)[number] | null; table: typeof REMIX_VARIANTS_TABLE | null } | null;
}

function summarize(err: DbErrorLike | null | undefined): InsertResult["error"] {
  if (!err) return null;
  const raw = String(err.code ?? "");
  const code: ErrorCodeLabel = !raw ? "none" : (KNOWN_ERROR_CODES as readonly string[]).includes(raw) ? (raw as ErrorCodeLabel) : "other";
  const info = parseMissingColumnError(err);
  const column = info && (REMIX_LYRICS_COLUMNS as readonly string[]).includes(info.column) ? (info.column as (typeof REMIX_LYRICS_COLUMNS)[number]) : null;
  const table = info && (info.table === REMIX_VARIANTS_TABLE || info.table === `public.${REMIX_VARIANTS_TABLE}`) ? REMIX_VARIANTS_TABLE : null;
  return { code, column, table };
}

/** 구형(0010) 변주 표에 넣는 칸 계약 — 3칸을 뺀 행이 이 칸들로만 되어 있고 필수 칸이 다 있어야 재시도한다 */
export const LEGACY_VARIANT_COLUMNS = ["remix_id", "user_id", "suno_audio_id", "audio_url", "image_url", "duration_seconds"] as const;
export const LEGACY_REQUIRED_COLUMNS = ["remix_id", "user_id", "audio_url"] as const;

export function matchesLegacyContract(rows: Record<string, unknown>[]): boolean {
  if (!rows.length) return false;
  const allowed = new Set<string>([...LEGACY_VARIANT_COLUMNS, ...REMIX_LYRICS_COLUMNS]);
  return rows.every((row) => Object.keys(row).every((k) => allowed.has(k)) && LEGACY_REQUIRED_COLUMNS.every((k) => k in row));
}

/**
 * insert 확정 거절로 인정하는 (status, code) — 잠금 쪽 공용 목록 CONFIRMED_REJECTIONS(PostgREST v12 errors.rst 근거)를 그대로 쓰되
 * insert와 관계없는 404/42883(없는 함수)만 뺀다(2026-11-20 Master msg_76c84f1c293d).
 * 근거: 로컬 실측(PostgREST v12.2.3) — insert 400/PGRST204·409/23505, 갱신 403·401/42501, 거르기 400/42703 / 문서 — 409/23503·404/42P01.
 * 목록 밖(형식만 맞는 임의 코드 400/EDGE1·404/PGRST999·400/XX999 등)은 출처를 알 수 없어 불확실.
 */
export const INSERT_CONFIRMED_REJECTIONS: ReadonlyArray<readonly [number, string]> = CONFIRMED_REJECTIONS.filter(([s, c]) => !(s === 404 && c === "42883"));

export function isConfirmedInsertRejection(status: number, code: unknown): boolean {
  return typeof code === "string" && INSERT_CONFIRMED_REJECTIONS.some(([s, c]) => s === status && c === code);
}

/**
 * insert 응답 분류(2026-11-20 Master msg_07df134a4319 P2·msg_76c84f1c293d). 「응답을 받았고 DB가 분명히 거절」만 확정 오류로 본다.
 * - ok: 2xx + 오류 없음
 * - rejected: (status, error.code)가 INSERT_CONFIRMED_REJECTIONS에 있음 — 적용되지 않음
 * - uncertain: 그 밖 전부 — 예외·status 0·transportLost·상태 불명·5xx(503+PGRST204 포함)·408/429·2xx인데 오류·4xx인데 오류 없음·
 *   목록 밖 조합(400/EDGE1·404/PGRST999 등 출처 불명) — 이미 저장됐을 수 있음
 */
export type InsertClass = "ok" | "rejected" | "uncertain";
export function classifyInsertResponse(res: InsertResponse | null | undefined): InsertClass {
  if (!res || res.transportLost === true) return "uncertain";
  const st = res.status;
  if (typeof st !== "number" || !Number.isInteger(st) || st === 0) return "uncertain";
  if (st >= 200 && st < 300) return res.error ? "uncertain" : "ok";
  if (res.error && isConfirmedInsertRejection(st, res.error.code ?? null)) return "rejected";
  return "uncertain";
}

/** 호환 재시도 조건: 확정 거절 중 400/PGRST204 + 이번 새 3칸 「칸 없음」 + 구형 칸 계약 일치(42703은 insert에서 실측되지 않아 재시도하지 않음) */
export function isLegacyRetryEligible(res: InsertResponse, rows: Record<string, unknown>[]): boolean {
  return res.status === 400 && String(res.error?.code ?? "") === "PGRST204" && isMissingLyricsColumnError(res.error) && matchesLegacyContract(rows);
}

/**
 * 변주 행 저장 — 첫 insert가 확정 거절 400/PGRST204이고 이번 새 3칸 「칸 없음」(형식·칸·표 확인, message·details 근거 일치)이며
 * 행이 구형 칸 계약과 맞을 때만 3칸을 뺀 같은 행으로 **한 번** 다시. 불확실(5xx·상태 불명 등)은 코드가 맞아도 다시 하지 않는다. 최대 insert 2회.
 */
export async function insertRemixVariantsWithFallback(insert: InsertFn, rows: Record<string, unknown>[]): Promise<InsertResult> {
  if (!rows.length) return { outcome: "skipped", calls: 0, error: null };
  let first: InsertResponse;
  try {
    first = await insert(rows);
  } catch {
    return { outcome: "uncertain", calls: 1, error: null };
  }
  const c1 = classifyInsertResponse(first);
  if (c1 === "ok") return { outcome: "ok", calls: 1, error: null };
  if (c1 === "uncertain") return { outcome: "uncertain", calls: 1, error: null };
  if (!isLegacyRetryEligible(first, rows)) return { outcome: "error", calls: 1, error: summarize(first.error) };

  let second: InsertResponse;
  try {
    second = await insert(stripLyricsColumns(rows));
  } catch {
    return { outcome: "retry_uncertain", calls: 2, error: summarize(first.error) };
  }
  const c2 = classifyInsertResponse(second);
  if (c2 === "ok") return { outcome: "ok_without_lyrics_columns", calls: 2, error: null };
  if (c2 === "uncertain") return { outcome: "retry_uncertain", calls: 2, error: summarize(first.error) };
  return { outcome: "retry_failed", calls: 2, error: summarize(second.error) };
}
