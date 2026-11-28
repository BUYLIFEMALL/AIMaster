// 리믹스 원곡 파일 올리기 — 서명 업로드·완료·취소·정리의 판정 규칙(2026-11-28, Master MUSIC-REMIX-UPLOAD-413-IMPLEMENT).
// 설계: docs/PLAN_20261128_REMIX_UPLOAD_SIGNED.md(「보관·재시도 보완」·「완료·취소 동작 규칙 확정」·「라. 주인님 결정과 실측 결과」).
// 다른 파일을 불러오지 않는 순수 함수만 둔다 — 브라우저(RemixForm)·서버(액션·정리)·node 시험이 같이 쓴다.
//
// 핵심 동작 규칙
// - 브라우저는 서버가 만든 `{회원}/remix-sources/{uuid}.{확장자}`(원래 경로)에 바로 올린다(서버 요청 본문 1MB 한도와 무관).
// - 완료는 원래 경로 → `{회원}/remix-sources/claimed/{uuid}.{확장자}`로 저장소 move를 먼저 한다. move는 운영 실측(2026-11-28)에서
//   동시 두 요청 중 정확히 하나만 성공했고 이미 있는 대상은 덮어쓰지 않았다 → move에 성공한 요청 하나만 원곡 행을 만들고 Suno를 부른다.
// - 취소와 30일 정리 5단계는 원래 경로만 지운다. 원곡 행은 claimed 경로만 가리키므로 연결된 파일을 지우는 틈이 없다.
// - 결과를 모르는 Suno 요청(연결 끊김·시간 초과·게이트웨이 오류)은 자동으로 다시 보내지 않고 「결과 확인 필요」로 남긴다(주인님 결정 3).

export const REMIX_UPLOAD_EXTS = ["mp3", "wav", "m4a", "aac", "flac", "ogg"] as const;
export type RemixUploadExt = (typeof REMIX_UPLOAD_EXTS)[number];
export const REMIX_UPLOAD_MAX_BYTES = 50 * 1024 * 1024; // 프로젝트 업로드 한도(지출 상한 유지 결정, v1.41)와 같음
export const REMIX_UPLOAD_ACCEPT = ".mp3,.wav,.m4a,.aac,.flac,.ogg,audio/*";

const CONTENT_TYPE: Record<RemixUploadExt, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  ogg: "audio/ogg",
};

const UUID_SRC = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const EXT_SRC = REMIX_UPLOAD_EXTS.join("|");
const UUID_FILE = new RegExp(`^(${UUID_SRC})\\.(${EXT_SRC})$`);
const UUID_ONLY = new RegExp(`^${UUID_SRC}$`);

export const isUuid = (v: string) => UUID_ONLY.test(v);

export type Check<T> = ({ ok: true } & T) | { ok: false; error: string };

function sizeError(size: number): string | null {
  if (!Number.isFinite(size) || !Number.isInteger(size) || size < 1) return "비어 있는 파일은 올릴 수 없습니다.";
  if (size > REMIX_UPLOAD_MAX_BYTES) return "파일 용량이 너무 큽니다 (최대 50MB).";
  return null;
}

/** 파일 이름의 확장자(소문자). 허용 6종이 아니면 null */
export function uploadExtOf(name: string): RemixUploadExt | null {
  const m = /\.([a-z0-9]+)$/i.exec(name.trim());
  const ext = m?.[1]?.toLowerCase();
  return ext && (REMIX_UPLOAD_EXTS as readonly string[]).includes(ext) ? (ext as RemixUploadExt) : null;
}

/** 올리기 전 검사(브라우저 미리 검사 + 서버 주소 발급 검사에 같이 쓴다). type은 브라우저가 알려 준 형식(빈 값 허용) */
export function checkUploadRequest(input: { name: string; size: number; type?: string | null }): Check<{ ext: RemixUploadExt; contentType: string }> {
  const ext = uploadExtOf(String(input.name ?? ""));
  if (!ext) return { ok: false, error: "mp3·wav·m4a·aac·flac·ogg 오디오 파일만 올릴 수 있습니다." };
  const type = String(input.type ?? "").trim().toLowerCase();
  if (type && !type.startsWith("audio/") && type !== "application/octet-stream") {
    return { ok: false, error: "오디오 파일만 올릴 수 있습니다." };
  }
  const se = sizeError(Number(input.size));
  if (se) return { ok: false, error: se };
  return { ok: true, ext, contentType: CONTENT_TYPE[ext] };
}

/** 완료 단계: 저장소에 실제로 올라간 파일의 바이트·형식 검사(신고값을 믿지 않음) */
export function checkStoredObject(meta: { size?: unknown; mimetype?: unknown } | null | undefined): Check<{ bytes: number }> {
  const bytes = Number(meta?.size ?? 0);
  const se = sizeError(bytes);
  if (se) return { ok: false, error: se };
  const mime = String(meta?.mimetype ?? "").toLowerCase();
  if (!mime.startsWith("audio/")) return { ok: false, error: "올린 파일이 오디오 형식이 아닙니다. 오디오 파일을 다시 올려 주세요." };
  return { ok: true, bytes };
}

export const uploadDir = (uid: string) => `${uid}/remix-sources`;
export const claimedDir = (uid: string) => `${uid}/remix-sources/claimed`;
export const uploadPathFor = (uid: string, id: string, ext: RemixUploadExt) => `${uploadDir(uid)}/${id}.${ext}`;
export const claimedPathFor = (uid: string, id: string, ext: RemixUploadExt) => `${claimedDir(uid)}/${id}.${ext}`;

/** 회원이 보낸 경로가 이 회원의 원래 올리기 경로인지(정확히 `{uid}/remix-sources/{uuid}.{ext}` — `..`·다른 폴더·남의 번호·claimed 거절) */
export function parseUploadPath(uid: string, path: unknown): { id: string; ext: RemixUploadExt } | null {
  if (typeof path !== "string" || !isUuid(uid)) return null;
  const prefix = `${uploadDir(uid)}/`;
  if (!path.startsWith(prefix)) return null;
  const m = UUID_FILE.exec(path.slice(prefix.length));
  return m ? { id: m[1], ext: m[2] as RemixUploadExt } : null;
}

// ── 완료(finalize): 잡기 → 원곡 행 ─────────────────────────────────────────────

export interface FinalizeDeps {
  /** 같은 회원·같은 파일(claimed 경로)을 가리키는 원곡 행 */
  findSourceByPath: (claimedPath: string) => Promise<{ id: string } | null>;
  /** 원래 경로 파일의 메타(없으면 null) */
  statOriginal: (path: string) => Promise<{ size?: unknown; mimetype?: unknown } | null>;
  /** claimed 경로 파일이 있는지 */
  claimedExists: (claimedPath: string) => Promise<boolean>;
  /** 원래 경로 지우기(잡히지 않은 파일만 — 잡힌 파일은 경로가 달라 지워지지 않음) */
  removeOriginal: (path: string) => Promise<void>;
  /** 용량 판정(실제 바이트) */
  checkQuota: (bytes: number) => Promise<{ allowed: boolean; message: string | null; upgradeUrl?: string }>;
  /** 저장소 move — 성공 true(이 요청이 잡음), 원본 없음·대상 있음 등 false */
  move: (from: string, to: string) => Promise<boolean>;
  /** 원곡 행 만들기 */
  insertSource: (claimedPath: string) => Promise<{ id: string } | { error: string }>;
}

export type FinalizeOutcome =
  | { kind: "claimed"; sourceId: string; claimedPath: string; bytes: number }
  | { kind: "duplicate"; sourceId: string }
  | { kind: "in_progress" }
  | { kind: "rejected"; error: string; storageFull?: boolean; upgradeUrl?: string };

export const DUPLICATE_NOTICE = "이미 접수된 제출입니다. 같은 요청을 다시 보내지 않았습니다. 원곡 화면에서 결과를 확인해 주세요.";
export const IN_PROGRESS_NOTICE = "이 파일은 이미 접수 처리 중입니다. 같은 요청을 다시 보내지 않았습니다. 잠시 뒤 리믹스 목록에서 확인해 주세요.";
export const MISSING_UPLOAD_ERROR = "올린 파일을 찾지 못했습니다. 파일을 다시 올려 주세요.";

/**
 * 완료 단계 판정. 호출 전에 권한·키·경로 정규식은 이미 통과한 상태여야 한다.
 * 순서: 이미 접수됨 → 실제 파일·바이트·형식 → 용량 → move(잡기) → 원곡 행. Suno는 kind=claimed인 한 요청만 부른다.
 */
export async function finalizeUpload(deps: FinalizeDeps, uid: string, id: string, ext: RemixUploadExt): Promise<FinalizeOutcome> {
  const original = uploadPathFor(uid, id, ext);
  const claimed = claimedPathFor(uid, id, ext);

  const existing = await deps.findSourceByPath(claimed);
  if (existing) return { kind: "duplicate", sourceId: existing.id };

  const meta = await deps.statOriginal(original);
  if (!meta) return (await deps.claimedExists(claimed)) ? { kind: "in_progress" } : { kind: "rejected", error: MISSING_UPLOAD_ERROR };

  const stored = checkStoredObject(meta);
  if (!stored.ok) {
    await deps.removeOriginal(original);
    return { kind: "rejected", error: stored.error };
  }
  const quota = await deps.checkQuota(stored.bytes);
  if (!quota.allowed) {
    await deps.removeOriginal(original);
    return { kind: "rejected", error: quota.message ?? "저장공간이 가득 찼습니다.", storageFull: true, upgradeUrl: quota.upgradeUrl };
  }

  if (!(await deps.move(original, claimed))) {
    // 다른 요청이 먼저 잡았다 — 그 요청이 원곡 행을 만들었으면 그 번호를, 아직이면 처리 중 안내(자동 재호출 없음)
    const winner = await deps.findSourceByPath(claimed);
    return winner ? { kind: "duplicate", sourceId: winner.id } : { kind: "in_progress" };
  }
  const row = await deps.insertSource(claimed);
  if ("error" in row) return { kind: "rejected", error: row.error }; // 잡은 파일은 행 없이 남음 → 정리 5단계가 24시간 뒤 지움
  return { kind: "claimed", sourceId: row.id, claimedPath: claimed, bytes: stored.bytes };
}

// ── 제출 마감(270초)과 요청마다 시간 제한 ────────────────────────────────────────

export const SUBMIT_DEADLINE_MS = 270_000;
export const STEP_CAP_MS = 120_000;
export const STEP_SAFETY_MS = 30_000;
export const MIN_START_MS = 40_000;

export interface SubmitDeadline {
  remainingMs: () => number;
  /** 새 단계(스타일·가사 준비, Suno 요청)를 시작해도 되는지 — 남은 시간이 40초 이상 */
  canStart: () => boolean;
  /** 이번 단계 시간 제한 = min(120초, 남은 시간 − 30초) */
  stepTimeoutMs: () => number;
}

export function createSubmitDeadline(startMs: number, now: () => number = Date.now): SubmitDeadline {
  const remainingMs = () => SUBMIT_DEADLINE_MS - (now() - startMs);
  return {
    remainingMs,
    canStart: () => remainingMs() >= MIN_START_MS,
    stepTimeoutMs: () => Math.max(0, Math.min(STEP_CAP_MS, remainingMs() - STEP_SAFETY_MS)),
  };
}

export class StepTimeoutError extends Error {
  constructor(ms: number) {
    super(`${Math.round(ms / 1000)}초 안에 응답을 받지 못했습니다.`);
    this.name = "StepTimeoutError";
  }
}

/** 시간 제한 안에 끝나지 않으면 StepTimeoutError(원래 작업은 멈추지 않음 — 결과는 버린다) */
export function withStepTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new StepTimeoutError(ms)), Math.max(0, ms));
    work.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

/**
 * Suno 요청 오류가 「결과 불명」인가(요청이 Suno에 닿아 접수됐을 수 있음).
 * - 시간 초과, 연결 오류(fetch TypeError), 200 응답 본문 해석 실패(SyntaxError), HTTP 5xx(게이트웨이) → 불명
 * - HTTP 4xx·본문 code≠200처럼 Suno가 응답으로 거절한 것 → 실패(크레딧 안 나감)
 * 메시지 형식은 lib/ai/suno.ts의 「요청이 실패했습니다. (상태코드)」(HTTP)·「요청이 실패했습니다: 메시지」(본문)를 따른다.
 */
export function isUncertainSunoError(err: unknown): boolean {
  if (!(err instanceof Error)) return true;
  if (err.name === "StepTimeoutError" || err.name === "AbortError" || err.name === "TimeoutError") return true;
  if (err.name === "TypeError" || err.name === "SyntaxError") return true;
  if (/요청이 실패했습니다\. \(5\d\d\)/.test(err.message)) return true;
  if (/요청이 실패했습니다[.:]/.test(err.message)) return false;
  // 요청을 보내기 전에 던지는 오류(키 없음·매시업 곡 수) — Suno에 닿지 않았으니 실패
  if (/API 키가 없습니다|원곡 2곡이 필요합니다/.test(err.message)) return false;
  return true; // 모르는 오류는 안전하게 불명으로(자동 재호출을 막는 쪽)
}

// ── 리믹스 행 표시(새 DB 값 없이 error_message 접두어) ───────────────────────────

export const REQUESTING_PREFIX = "__rreq__:"; // Suno 요청 직전(응답 전)
export const UNKNOWN_PREFIX = "__runknown__:"; // 결과 불명 — 자동 재호출 금지
export const REQUESTING_STALE_MS = 10 * 60 * 1000; // 요청 중 표시가 이보다 오래되면 결과 불명으로 본다(함수가 도중에 끊긴 경우)
export const CHECK_NEEDED_MESSAGE =
  "Suno에 요청이 전달됐는지 확인하지 못했습니다. 요금이 나갔을 수 있으니, 바로 다시 만들기 전에 Suno 크레딧 사용 내역을 먼저 확인해 주세요.";

export const requestingMarker = (at = new Date()) => `${REQUESTING_PREFIX}${at.toISOString()}`;
export const unknownMarker = (at = new Date()) => `${UNKNOWN_PREFIX}${at.toISOString()}`;

/** 생성 중 행의 error_message가 「결과 확인 필요」인가 */
export function isCheckNeeded(errorMessage: string | null, nowMs = Date.now()): boolean {
  if (typeof errorMessage !== "string") return false;
  if (errorMessage.startsWith(UNKNOWN_PREFIX)) return true;
  if (errorMessage.startsWith(REQUESTING_PREFIX)) {
    const at = Date.parse(errorMessage.slice(REQUESTING_PREFIX.length));
    return !Number.isFinite(at) || nowMs - at >= REQUESTING_STALE_MS;
  }
  return false;
}

export const isRequestingMarker = (errorMessage: string | null) =>
  typeof errorMessage === "string" && errorMessage.startsWith(REQUESTING_PREFIX);

// ── Suno 한 단계(요청 직전 표시 → 요청 → 결과 분류) ─────────────────────────────

export type StepResult = "requested" | "stopped" | "unknown" | "failed";

export interface GuardedStepDeps<P = unknown> {
  deadline: SubmitDeadline;
  /** 리믹스 행 만들기(error_message = 요청 중 표시) */
  insertRow: () => Promise<{ id: string } | { error: string }>;
  /** 요청을 보내지 않고 멈출 때 방금 만든 행 지우기 */
  discardRow: (id: string) => Promise<void>;
  /** 유료가 아닌 준비(서명 주소 등). 늦거나 실패해도 요청은 시작되지 않는다 */
  prepare: () => Promise<P>;
  /** 유료 공급자 요청 — 준비가 끝나고 마감을 다시 통과했을 때만 이 함수가 불린다 */
  request: (prepared: P) => Promise<string>;
  /** 접수 성공: task_id 저장 + 표시 지우기. false면 저장 실패 */
  accept: (id: string, taskId: string) => Promise<boolean>;
  markUnknown: (id: string) => Promise<void>;
  markFailed: (id: string, message: string) => Promise<void>;
}

export interface GuardedStepOutcome {
  result: StepResult;
  error?: string;
}

export const PREPARE_FAILED_MESSAGE = "원곡 주소를 준비하지 못해 Suno에 요청하지 않았습니다(요금 없음). 잠시 뒤 원곡 화면에서 다시 만들어 주세요.";

/**
 * 리믹스 하나: 마감 확인 → 행(요청 중 표시) → 마감 재확인 → 준비(시간 제한, 유료 아님) → 마감 재확인 → Suno 요청(시간 제한) → 접수/실패/불명.
 * 2026-11-28 Mac 검수 보완: 준비(서명)를 요청 함수 밖으로 뺐다. 준비가 늦어 시간 제한에 걸리거나 그사이 마감이 지나면
 * 행을 지우고 끝내며, 늦게 끝난 준비가 요청을 시작하는 길은 없다(request는 아래 한 곳에서만, 직전 canStart 통과 뒤 불린다).
 */
export async function runGuardedSunoStep<P>(deps: GuardedStepDeps<P>): Promise<GuardedStepOutcome> {
  if (!deps.deadline.canStart()) return { result: "stopped" };
  const row = await deps.insertRow();
  if ("error" in row) return { result: "failed", error: row.error };
  if (!deps.deadline.canStart()) {
    await deps.discardRow(row.id); // 요청을 보내지 않았으니 요금 없음
    return { result: "stopped" };
  }
  let prepared: P;
  try {
    prepared = await withStepTimeout(deps.prepare(), deps.deadline.stepTimeoutMs());
  } catch (err) {
    await deps.discardRow(row.id); // 준비 실패·지연 — Suno에 닿지 않았으니 요금 없음
    return err instanceof StepTimeoutError ? { result: "stopped" } : { result: "failed", error: PREPARE_FAILED_MESSAGE };
  }
  if (!deps.deadline.canStart()) {
    await deps.discardRow(row.id); // 준비하는 사이 마감 40초 경계를 넘음 — 요청 시작 0
    return { result: "stopped" };
  }
  let taskId: string;
  try {
    taskId = await withStepTimeout(deps.request(prepared), deps.deadline.stepTimeoutMs());
  } catch (err) {
    if (isUncertainSunoError(err)) {
      await deps.markUnknown(row.id);
      return { result: "unknown" };
    }
    const message = err instanceof Error ? err.message : "Suno 요청이 실패했습니다.";
    await deps.markFailed(row.id, message);
    return { result: "failed", error: message };
  }
  if (!(await deps.accept(row.id, taskId))) {
    await deps.markUnknown(row.id); // Suno는 받았는데 작업 번호를 저장하지 못함 → 결과를 연결할 수 없음
    return { result: "unknown" };
  }
  return { result: "requested" };
}

/** 업로드 제출 결과 안내(부분 접수·결과 불명·실패). 모두 요청됐으면 null */
export function submitNotice(c: { total: number; requested: number; stopped: boolean; unknown: number; failedError?: string | null }): string | null {
  const parts: string[] = [];
  if (c.requested > 0 && c.requested < c.total) parts.push(`${c.total}개 중 ${c.requested}개를 접수했습니다.`);
  if (c.unknown > 0) parts.push(`결과 확인 필요: ${CHECK_NEEDED_MESSAGE}`);
  if (c.failedError) parts.push(`Suno가 요청을 거절했습니다(요금 없음): ${c.failedError}`);
  if (c.stopped) parts.push("나머지는 시간이 부족해 요청하지 않았습니다(요금 없음). 원곡 화면에서 이어서 만들 수 있습니다.");
  if (c.requested === 0 && !c.unknown && !c.failedError && c.stopped) parts.unshift("아직 아무것도 요청하지 않았습니다.");
  return parts.length ? parts.join(" ") : null;
}

// ── 완료 단계 용량 판정(이미 올라간 파일을 두 번 더하지 않음) ─────────────────────

/**
 * 완료 단계에서는 파일이 이미 저장소에 있다. member_storage_check(0065)는 사용량이 80% 이상이고 측정이 1시간 지났을 때만
 * 다시 세므로, 저장된 사용량에 이 파일이 들어 있는지 알 수 없다(들어 있는데 크기를 더하면 두 번 셈 — Mac 검수 2026-11-28).
 * 그래서 먼저 그 회원을 다시 센다(member_storage_measure — 업로드가 끝난 뒤 센 값이라 이 파일이 반드시 포함) → 크기를 더하지 않고 판정.
 * 다시 세지 못하면(오류·예외) 포함 여부를 확신할 수 없으므로 정책을 약하게 하지 않고 크기를 더해 판정한다(조건 보고: 이때는 두 번 셀 수 있음).
 */
export async function checkQuotaAfterUpload<R>(
  deps: { remeasure: () => Promise<boolean>; check: (addBytes: number) => Promise<R> },
  bytes: number,
): Promise<{ result: R; remeasured: boolean }> {
  let remeasured = false;
  try {
    remeasured = await deps.remeasure();
  } catch {
    remeasured = false;
  }
  return { result: await deps.check(remeasured ? 0 : bytes), remeasured };
}

// ── 30일 정리 5단계: 행 없는 올리기 파일 ────────────────────────────────────────

export const ORPHAN_MIN_AGE_MS = 24 * 3_600_000;

export const ORPHAN_BATCH = 100; // 한 번 실행에 최대 100개

/**
 * 후보 경로 중 어떤 원곡 행 주소도 가리키지 않는 것만(주소 앞부분 설정값에 기대지 않고 경로 끝 일치로 대조).
 * 행 목록을 다 읽지 못했으면(truncated) 아무것도 돌려주지 않는다 — 증명되지 않으면 지우지 않음.
 */
export function unreferencedPaths(paths: string[], referencedUrls: unknown[], truncated = false): string[] {
  if (truncated) return [];
  const urls = referencedUrls.filter((u): u is string => typeof u === "string").map((u) => decodeURIComponent(u.split("?")[0]));
  return paths.filter((p) => !urls.some((u) => u === p || u.endsWith(`/${p}`)));
}

/** 정리 대상 후보인가: 이름이 `{uuid}.{허용 확장자}`이고 올라간 지 24시간이 지남(예전 `{시각}.{ext}` 파일·폴더·진행 중은 아님) */
export function isOrphanCandidate(file: { name: string; id?: string | null; created_at?: string | null }, nowMs = Date.now()): boolean {
  if (!file.id) return false; // 폴더
  if (!UUID_FILE.test(file.name)) return false;
  const at = file.created_at ? Date.parse(file.created_at) : NaN;
  return Number.isFinite(at) && nowMs - at >= ORPHAN_MIN_AGE_MS;
}
