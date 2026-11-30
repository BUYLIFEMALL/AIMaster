// 페르소나 버전 저장 — 로컬 연동 1단계(2026-11-25, CC-SNS-01, Master AIF-PERSONA-APP-LOCAL msg_e02cbaacbd4f).
// 설계 docs/DESIGN_20261125_PERSONA_RETENTION.md §8-9·§8-10, DB 함수 supabase/migrations/20261125120000_aif_library_items.sql(66da40065, Mac PASS).
// ★ 스위치 AIF_PERSONA_STORE(기본 off, 2026-11-30 R1 Master msg_388633d9e980): off = store.ts만 / read = 목록·한 건 보기는 새 표+구형 합쳐 읽고
//   쓰기는 store.ts(새 표에 행이 있는 항목의 수정·삭제는 거부 — readModeBlock) / v2 = 읽기·쓰기 모두 새 방식. 롤백은 v2 → read(v2에서 만든 항목이 계속 보임).
//   place·prompt는 v2에서도 여기로 오지 않는다(null → 기존 저장).
// 흐름: 준비(prepare) → 경로마다 started 표시가 적용된 것만 업로드(upsert false) → finished|failed 표시 → 커밋. 같은 요청 재문의는 DB 결과를 재사용.
import { createHash } from "node:crypto";
import { checkLibraryInput, type LibraryInput } from "./model";
import { reserveCreate, createPaths, type CreateGateDeps, type GateResult } from "./createGate";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_BYTES = 1024 * 1024 + 64 * 1024; // store.ts와 같은 한도
const MIME: Record<string, { ext: string; matches: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", matches: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  "image/png": { ext: "png", matches: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) },
  "image/webp": { ext: "webp", matches: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any;
type Rpc = (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
export type VersionedDeps = {
  bucket: Bucket;
  rpc: Rpc;
  /** 반드시 로그인 세션(checkProgramAccessApi)의 회원 번호 — 요청 본문 값은 쓰지 않는다 */
  userId: string;
  checkQuota: (bytes: number) => Promise<{ allowed: boolean; message: string | null }>;
  now?: () => number;
  /** (격리 연결, CREATE-HANDOFF) 주입되면 만들기를 createGate 공용 신규 예약 1회로 — 주입되지 않은 기존 호출자는 지금 동작 그대로 */
  getRequestRow?: CreateGateDeps["getRequestRow"];
};
type Result = { status: number; body: Record<string, unknown> };
type Photo = { mode: "none" | "keep" | "remove" | "new"; bytes?: Buffer; mime?: string };

const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Result => ({ status, body: { error, ...extra } });

export type PersonaStoreMode = "off" | "read" | "v2";

/** 정확히 "v2"·"read"만 인정하고 그 밖(없음·오타·대문자·공백)은 off */
export function personaStoreMode(env: Record<string, string | undefined>): PersonaStoreMode {
  const v = env.AIF_PERSONA_STORE;
  return v === "v2" ? "v2" : v === "read" ? "read" : "off";
}

/** 쓰기를 새 방식으로 하는가 — v2일 때만(read는 쓰기 구형) */
export function versionedEnabled(env: Record<string, string | undefined>): boolean {
  return personaStoreMode(env) === "v2";
}

/** read 모드 쓰기 차단 — 세션 회원+id의 새 표 행이 있으면(상태 무관) 구형 저장·삭제를 막는다.
 *  행 조회가 실패하면 저장하지 않고 503(확인 못 한 채 구형 사본을 만들지 않음). 막을 일이 없으면 null */
export async function readModeBlock(getItemRow: (id: string) => Promise<ItemRow | null>, id: unknown): Promise<Result | null> {
  if (typeof id !== "string" || !UUID.test(id)) return null;
  let row: ItemRow | null;
  try { row = await getItemRow(id); } catch { return fail(503, "저장 상태를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요."); }
  return row ? fail(409, "이 항목은 새 저장 방식으로 만들어져 지금은 수정·삭제할 수 없습니다. 잠시 뒤 다시 시도해 주세요.") : null;
}

/** 요청 지문 — op·항목·기준 버전·정규화한 입력·사진(내용 해시 또는 방식). 같은 요청 번호에 다른 내용이 오면 DB가 거절한다. */
export function requestFingerprint(x: { op: string; itemId: string; baseRev: number; input: LibraryInput | null; photo: Photo }): string {
  const look = x.input ? Object.fromEntries(Object.entries(x.input.look ?? {}).sort(([a], [b]) => a.localeCompare(b))) : null;
  const photo = x.photo.mode === "new" && x.photo.bytes ? `new:${createHash("sha256").update(x.photo.bytes).digest("hex")}` : x.photo.mode;
  const canon = JSON.stringify([x.op, x.itemId, x.baseRev, x.input ? [x.input.kind, x.input.name, x.input.note, look] : null, photo]);
  return createHash("sha256").update(canon).digest("hex");
}

function parsePhoto(image: unknown, op: "create" | "save"): Photo | Result {
  if (image === undefined) return { mode: op === "save" ? "keep" : "none" };
  if (image === null) return { mode: op === "save" ? "remove" : "none" };
  const m = typeof image === "string" ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(image) : null;
  const bytes = m ? Buffer.from(m[2], "base64") : null;
  if (!m || !bytes || bytes.length > MAX_BYTES || !MIME[m[1]].matches(bytes)) return fail(400, "사진은 1MB 안의 PNG·JPEG·WebP만 저장할 수 있습니다.");
  return { mode: "new", bytes, mime: m[1] };
}

const isResult = (x: Photo | Result): x is Result => "status" in x;
const paths = (userId: string, itemId: string, requestId: string, photoExt?: string) => ({
  json: `${userId}/library/persona/${itemId}/r-${requestId}.json`,
  photo: photoExt ? `${userId}/library/persona/${itemId}/p-${requestId}.${photoExt}` : null,
});

/** 결과 불확실 — 자동 재시도 0, 같은 요청 번호로만 다시 묻게 한다(시도 2: prepare·mark·업로드·커밋 응답 유실 공통) */
/** 공용 신규 예약 결과 → 기존 준비 응답 모양(prepareOutcome·재개 분기가 그대로 쓰도록) */
function gateToPrepare(g: GateResult): Record<string, unknown> {
  switch (g.status) {
    case "reserved": return { status: "prepared", replay: false };
    case "prepared": return { status: "prepared", replay: true };
    case "committed": return { status: "committed", replay: true, result_rev: g.rev };
    case "aborted": return { status: "aborted", replay: true, reason: g.reason };
    default: return { status: g.status, reason: g.reason };
  }
}

const unknown = (requestId: string): Result => fail(503, "저장 결과를 확인하지 못했습니다. 잠시 뒤 같은 요청으로 다시 확인해 주세요.", { status: "unknown", requestId });

/** 준비 응답을 앱 응답으로. prepared면 null(계속 진행). 모든 응답에 같은 requestId. */
function prepareOutcome(p: Record<string, unknown>, requestId: string): Result | null {
  switch (p.status) {
    case "prepared": return null;
    case "fingerprint_mismatch": return fail(422, "같은 요청 번호로 다른 내용을 보냈습니다. 새로 저장해 주세요.", { status: "fingerprint_mismatch", requestId });
    case "conflict": return fail(409, p.reason === "rev" ? "다른 곳에서 먼저 바뀌었습니다. 새로 불러온 뒤 다시 저장해 주세요." : p.reason === "deleted" ? "지운 항목입니다." : p.reason === "exists" ? "이미 있는 항목입니다." : "항목을 찾지 못했습니다.", { status: "conflict", reason: p.reason, currentRev: p.current_rev, requestId });
    case "limit": return fail(400, "캐릭터·소재는 모두 합쳐 50개까지 저장할 수 있습니다.", { status: "limit", requestId });
    case "committed": return { status: 200, body: { status: "committed", rev: p.result_rev, replay: true, requestId } };
    case "aborted": return fail(409, "이 요청은 끝까지 저장되지 못했습니다. 새로 저장해 주세요.", { status: "aborted", reason: p.reason, replay: true, requestId });
    default: return fail(500, "저장할 준비를 하지 못했습니다.", { requestId });
  }
}

/** 경로 하나 업로드 — started 표시가 이번에 적용됐을 때만 올린다(중복 진행 0). 결과: done | processing | aborted | unknown
 *  failed 표시는 업로드가 오류 응답으로 **확정 실패**했을 때만. 업로드 호출 예외·표시 응답 유실은 unknown(종결 표시 0 → 재확인 대상, 올라간 파일 보존). */
/** 저장소 오류가 「확실한 거절」인가 — 4xx 중 408·429 제외만. 상태 코드 없음·408·429·5xx는 불명(올라갔을 수도 있음, 저장소 후속 S3-1·S3-2). */
function definiteReject(err: unknown): boolean {
  const e = (err ?? {}) as { statusCode?: unknown; status?: unknown };
  const raw = e.statusCode ?? e.status;
  // 정상 정수 또는 정확히 세 자리 숫자 문자열만 코드로 인정(Mac 반례 3: Number([400])=400 같은 변환으로 배열 등이 확정 거절로 읽히지 않게)
  const code = typeof raw === "number" && Number.isInteger(raw) ? raw : typeof raw === "string" && /^\d{3}$/.test(raw) ? Number(raw) : NaN;
  return code >= 400 && code < 500 && code !== 408 && code !== 429;
}

async function markUpload(d: VersionedDeps, requestId: string, which: "json" | "photo", state: "started" | "finished" | "failed"): Promise<Record<string, unknown> | null> {
  try { return await d.rpc("aif_library_mark_upload", { p_user: d.userId, p_request: requestId, p_which: which, p_state: state }); } catch { return null; }
}

/** 경로 하나 업로드 — started 표시가 이번에 적용됐을 때만 올린다(중복 진행 0). 결과: done | processing | aborted | unknown | {Result}
 *  beforeUpload: started가 적용된 직후·실제 업로드 직전에 부르는 검사(재개 요청의 한도). 막으면 「올리지 않음 확정」이라 failed 표시 후 그 결과를 돌려준다.
 *  failed 표시는 업로드가 확실히 거절됐을 때(또는 올리지 않았음이 확정일 때)만. 불명 응답·예외는 unknown(started 유지 → 재확인 대상, 다음 업로드·커밋 0). */
async function uploadOnce(d: VersionedDeps, requestId: string, which: "json" | "photo", path: string, bytes: Buffer, contentType: string,
  beforeUpload?: () => Promise<Result | null>): Promise<"done" | "processing" | "aborted" | "unknown" | Result> {
  const s = await markUpload(d, requestId, which, "started");
  if (!s) return "unknown";
  if (!s.applied) {
    if (s.upload === "finished" || s.upload === "failed") return "done"; // 이미 끝남 — 커밋이 판정(사진 재업로드·재검사 0)
    if (s.status !== "prepared") return "aborted";
    return "processing"; // 다른 시도가 올리는 중
  }
  if (beforeUpload) {
    const stop = await beforeUpload();
    if (stop) return (await markUpload(d, requestId, which, "failed")) ? stop : "unknown";
  }
  let up: { error?: unknown };
  try { up = await d.bucket.upload(path, bytes, { contentType, upsert: false }); } catch { return "unknown"; }
  if (up.error && !definiteReject(up.error)) return "unknown";
  return (await markUpload(d, requestId, which, up.error ? "failed" : "finished")) ? "done" : "unknown";
}

async function commitOutcome(d: VersionedDeps, requestId: string): Promise<Result> {
  let c: Record<string, unknown>;
  try {
    c = await d.rpc("aif_library_commit", { p_user: d.userId, p_request: requestId });
  } catch {
    return unknown(requestId);
  }
  if (c.status === "committed") return { status: 200, body: { status: "committed", rev: c.result_rev, requestId } };
  if (c.status === "not_ready") return { status: 202, body: { status: "processing", requestId } };
  if (c.status === "aborted") return fail(409, c.reason === "upload_failed" ? "파일을 올리지 못해 저장하지 않았습니다. 새로 저장해 주세요." : "다른 곳에서 먼저 바뀌어 저장하지 않았습니다.", { status: "aborted", reason: c.reason, requestId });
  return fail(500, "저장하지 못했습니다.", { requestId });
}

/** persona 만들기·수정. persona가 아니면 null(라우트가 기존 store.ts로). body: {kind,name,note,look,image?, itemId, requestId, baseRev?} */
export async function saveVersioned(d: VersionedDeps, body: unknown): Promise<Result | null> {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  // persona는 지금처럼. place·prompt는 getRequestRow가 주입된 연결(신규·수정)일 때만 — 주입 없음은 null(라우트가 기존 store.ts로)
  if (b.kind !== "persona" && !(d.getRequestRow && (b.kind === "place" || b.kind === "prompt"))) return null;
  const checked = checkLibraryInput(b);
  if (!checked.ok) return fail(400, checked.error);
  const itemId = b.itemId, requestId = b.requestId;
  if (typeof itemId !== "string" || !UUID.test(itemId) || typeof requestId !== "string" || !UUID.test(requestId)) return fail(400, "요청 번호가 올바르지 않습니다.");
  const op = b.baseRev === undefined ? "create" : "save";
  const baseRev = op === "save" ? b.baseRev : 0;
  if (op === "save" && (typeof baseRev !== "number" || !Number.isInteger(baseRev) || baseRev < 1)) return fail(400, "기준 버전이 올바르지 않습니다.");
  const photo = parsePhoto(b.image, op);
  if (isResult(photo)) return photo;
  const kind = checked.value.kind;
  const ext = photo.mode === "new" && photo.mime ? MIME[photo.mime].ext : undefined;
  // 경로 규약: persona는 기존 persona 폴더, place·prompt는 루트 {item}.r-/.p-(createGate와 같은 규약)
  const p = kind === "persona" ? paths(d.userId, itemId, requestId, ext) : createPaths(d.userId, kind, itemId, requestId, ext ?? null);
  const fingerprint = requestFingerprint({ op, itemId, baseRev: baseRev as number, input: checked.value, photo });

  // 같은 (세션 회원, 요청 번호)의 기존 상태·지문을 먼저 확인한다 — 이미 끝난 요청은 용량 검사·업로드 없이 처음 결과(시도 2)
  let prep: Record<string, unknown>;
  if (op === "create" && d.getRequestRow) {
    // 새 경로(주입된 격리 연결만): 요청 행 → (신규만) 구형 목록 → prepare 1회. 조회 실패는 unknown으로 닫고 기존 경로로 넘어가지 않는다.
    let g: GateResult;
    try {
      g = await reserveCreate({ bucket: d.bucket, rpc: d.rpc, userId: d.userId, getRequestRow: d.getRequestRow },
        { kind, itemId, requestId, fingerprint, photoExt: ext ?? null });
    } catch { return unknown(requestId); }
    if (g.status === "legacy_unknown") return fail(503, "예전 보관 항목을 모두 확인하지 못했습니다. 잠시 뒤 같은 요청으로 다시 시도해 주세요.", { status: "legacy_unknown", requestId });
    if (g.status === "unknown" || g.status === "bad_input") return unknown(requestId);
    prep = gateToPrepare(g);
  } else try {
    prep = await d.rpc("aif_library_prepare", {
      p_user: d.userId, p_request: requestId, p_item: itemId, p_op: op, p_kind: kind, p_base_rev: baseRev, p_fingerprint: fingerprint,
      p_photo_mode: photo.mode, p_staged_json: p.json, p_staged_photo: p.photo, p_legacy_ids: [], p_source: null,
    });
  } catch { return unknown(requestId); }
  const early = prepareOutcome(prep, requestId);
  if (early) return early;

  const outcome = (s: "done" | "processing" | "aborted" | "unknown" | Result): Result | null =>
    typeof s === "object" ? s
    : s === "processing" ? { status: 202, body: { status: "processing", requestId } }
    : s === "aborted" ? fail(409, "이 요청은 이미 취소됐습니다. 새로 저장해 주세요.", { status: "aborted", requestId })
    : s === "unknown" ? unknown(requestId) : null;
  if (p.photo && photo.bytes && photo.mime) {
    const bytes = photo.bytes;
    const quota = async (): Promise<Result | null> => {
      const q = await d.checkQuota(bytes.length);
      return q.allowed ? null : fail(403, q.message ?? "저장공간이 부족합니다.", { requestId });
    };
    if (prep.replay) {
      // 같은 prepared 요청 재개: 사진 상태를 먼저 본다 — 이미 finished면 한도 재검사·재업로드 0, 새로 올릴 때만 한도(저장소 후속 S3-3·S3-4)
      const stop = outcome(await uploadOnce(d, requestId, "photo", p.photo, bytes, photo.mime, quota));
      if (stop) return stop;
    } else {
      // 새 요청: 실제로 올리기 직전 한도 — 막히면 started 표시 전이라 업로드 0, 요청은 준비 상태로 남아 느린 정리가 폐기
      const q = await quota();
      if (q) return q;
      const stop = outcome(await uploadOnce(d, requestId, "photo", p.photo, bytes, photo.mime));
      if (stop) return stop;
    }
  }
  const json = Buffer.from(JSON.stringify({ ...checked.value, id: itemId, updatedAt: (d.now ?? Date.now)(), ...(p.photo ? { photo: p.photo.split("/").pop() } : {}) }));
  const stop = outcome(await uploadOnce(d, requestId, "json", p.json, json, "application/json"));
  if (stop) return stop;
  return commitOutcome(d, requestId);
}

/** 지우기 — 삭제 표식만(행 영구 보존). kind는 실제 종류(SQL이 대조, 없으면 기존처럼 persona). 파일 정리는 회수 단계. */
export async function deleteVersioned(d: VersionedDeps, body: unknown): Promise<Result> {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const { itemId, requestId, baseRev } = b;
  const kind = b.kind === undefined || b.kind === null || b.kind === "" ? "persona" : b.kind;
  if (kind !== "persona" && kind !== "place" && kind !== "prompt") return fail(400, "종류가 올바르지 않습니다.");
  if (typeof itemId !== "string" || !UUID.test(itemId) || typeof requestId !== "string" || !UUID.test(requestId)) return fail(400, "요청 번호가 올바르지 않습니다.");
  if (typeof baseRev !== "number" || !Number.isInteger(baseRev) || baseRev < 1) return fail(400, "기준 버전이 올바르지 않습니다.");
  const fingerprint = requestFingerprint({ op: "delete", itemId, baseRev, input: null, photo: { mode: "none" } });
  let prep: Record<string, unknown>;
  try { prep = await d.rpc("aif_library_prepare", {
    p_user: d.userId, p_request: requestId, p_item: itemId, p_op: "delete", p_kind: kind, p_base_rev: baseRev, p_fingerprint: fingerprint,
    p_photo_mode: "none", p_staged_json: null, p_staged_photo: null, p_legacy_ids: [], p_source: null,
  }); } catch { return unknown(requestId); }
  const early = prepareOutcome(prep, requestId);
  if (early) return early;
  return commitOutcome(d, requestId);
}

// ── 2단계: 목록·한 건 보기(새 표 읽기 + 구형 병합, 2026-11-25) ──
// 읽기 경계(Master msg_578a51652633): 회원의 전체 행(영구 삭제 표식 포함)을 한 번에 읽지 않는다.
//   목록 = 활성 행(상한 50 + 1로 잘림 감지) + 구형 목록에 실제로 있는 id의 행만 / 한 건 = 세션 회원+id 직접 조회.
//   잘림·조회 실패는 500 — 구형만 단독으로 보여 주면 지운 항목이 되살아나 보인다.
//   현재 포인터의 JSON을 못 읽으면 그 행을 한 번 다시 조회해 바뀐 포인터로 읽는다(그사이 커밋·정리 대비). 그래도 실패면 unreadable/500.
const URL_SECONDS = 12 * 60 * 60; // store.ts와 같음
const ACTIVE_MAX = 50; // 종류 합산 상한(model.ts LIBRARY_MAX와 같음)
export type ItemRow = { id: string; kind: string; rev: number; state: string; current_json_path: string | null; current_photo_path: string | null };
/** 구형 store.ts 읽기 — 라우트가 listLibrary·getLibraryItem을 넘긴다 */
export type LegacyRead = { list: () => Promise<Result>; get: (id: string) => Promise<Result> };
export type ReadDeps = VersionedDeps & {
  /** 세션 회원의 active 행, 최대 limit개 */
  listActiveRows: (limit: number) => Promise<ItemRow[]>;
  /** 세션 회원의 주어진 id들의 행(상태 무관) — 넘긴 id 수 이하만 돌아오므로 완전 조회 */
  rowsForIds: (ids: string[]) => Promise<ItemRow[]>;
  /** 세션 회원+id 한 행 */
  getItemRow: (id: string) => Promise<ItemRow | null>;
};

async function readJsonFile(bucket: Bucket, path: string): Promise<Record<string, unknown> | null> {
  // 내려받기가 오류 객체가 아니라 예외(거절 Promise)로 끝나도 null — 호출 쪽의 1회 포인터 재조회로 이어진다(Mac 반례 2)
  try {
    const { data, error } = await bucket.download(path);
    if (error || !data) return null;
    return JSON.parse(await data.text());
  } catch { return null; }
}

/** 행의 현재 JSON 읽기 — 실패하면 행을 1회 재조회해 포인터가 바뀌었을 때만 다시 읽는다. 돌려주는 행은 실제로 읽은 쪽. */
async function readCurrent(d: ReadDeps, row: ItemRow): Promise<{ row: ItemRow; json: Record<string, unknown> } | null> {
  if (row.current_json_path) {
    const j = await readJsonFile(d.bucket, row.current_json_path);
    if (j) return { row, json: j };
  }
  let again: ItemRow | null;
  try { again = await d.getItemRow(row.id); } catch { return null; }
  if (!again || again.state !== "active" || !again.current_json_path || again.current_json_path === row.current_json_path) return null;
  const j2 = await readJsonFile(d.bucket, again.current_json_path);
  return j2 ? { row: again, json: j2 } : null;
}

/** read 모드 화면용(4-2, 2026-11-30) — 새 표 항목(versioned true)에 readOnly 표시. 실제 응답 모양 두 가지만: 목록 { items: [...] }, 한 건 { item, image }
 *  (맥 검수 msg_e08053c25a61: 한 건은 item 안에 표시). 원본은 바꾸지 않음. 그 밖 값은 그대로. */
export function markReadOnly(body: unknown): unknown {
  const mark = (x: unknown) => x && typeof x === "object" && (x as { versioned?: unknown }).versioned === true ? { ...(x as object), readOnly: true } : x;
  if (!body || typeof body !== "object" || Array.isArray(body)) return body;
  const b = body as { items?: unknown; item?: unknown };
  if (Array.isArray(b.items)) return { ...b, items: b.items.map(mark) };
  if (b.item && typeof b.item === "object") return { ...b, item: mark(b.item) };
  return body;
}

/** 목록: 새 표 active 행(세 종류, 현재 JSON) + 구형 목록. 같은 id는 새 표가 우선, 새 표에 행이 있는(지운 것 포함) id의 구형 사본은 숨김. */
export async function listVersioned(d: ReadDeps, legacy: LegacyRead): Promise<Result> {
  let active: ItemRow[];
  try { active = await d.listActiveRows(ACTIVE_MAX + 1); } catch { return fail(500, "캐릭터·소재를 불러오지 못했습니다."); }
  if (active.length > ACTIVE_MAX) return fail(500, "캐릭터·소재를 불러오지 못했습니다.");
  const old = await legacy.list();
  if (old.status !== 200) return old;
  const legacyItems = (old.body.items ?? []) as { id: string }[];
  const legacyIds = [...new Set(legacyItems.map((i) => i.id).filter((x) => typeof x === "string" && UUID.test(x)))];
  let known: ItemRow[] = [];
  if (legacyIds.length) {
    try { known = await d.rowsForIds(legacyIds); } catch { return fail(500, "캐릭터·소재를 불러오지 못했습니다."); }
  }
  const hidden = new Set([...active, ...known].map((r) => r.id));
  // 두 조회 사이에 커밋이 끼면 같은 id가 다른 rev로 두 번 보일 수 있다 — 높은 rev가 진실(Mac 반례 1). 최신이 deleted면 어느 사본도 표시 0.
  const latest = new Map<string, ItemRow>();
  for (const r of [...active, ...known]) { const cur = latest.get(r.id); if (!cur || r.rev > cur.rev) latest.set(r.id, r); }
  const live = [...latest.values()].filter((r) => r.state === "active" && (r.kind === "persona" || r.kind === "place" || r.kind === "prompt"));
  let unreadable = 0;
  const fresh = (await Promise.all(live.map(async (r) => {
    const got = await readCurrent(d, r);
    if (!got) { unreadable += 1; return null; }
    return { ...got.json, id: got.row.id, rev: got.row.rev, versioned: true, photoPath: got.row.current_photo_path };
  }))).filter((x): x is NonNullable<typeof x> => !!x);
  const photos = fresh.map((i) => i.photoPath).filter((p): p is string => !!p);
  const signed = photos.length ? ((await d.bucket.createSignedUrls(photos, URL_SECONDS)).data ?? []) : [];
  const urlOf = new Map((signed as { path: string; signedUrl: string }[]).map((s) => [s.path, s.signedUrl]));
  const mine = fresh.map(({ photoPath, ...i }) => ({ ...i, imageUrl: photoPath ? urlOf.get(photoPath) : undefined }));
  const rest = legacyItems.filter((i) => !hidden.has(i.id));
  const when = (x: unknown) => Number((x as { updatedAt?: number }).updatedAt ?? 0);
  const items = [...mine, ...rest].sort((a, b) => when(b) - when(a));
  return { status: 200, body: { items, ...(unreadable ? { unreadable } : {}) } };
}

/** 한 건 보기: 세션 회원+id 행을 직접 조회 — 행이 있으면 그 행이 진실(active → 현재 JSON·사진, deleted → 404), 없으면 구형. 조회 실패는 500. */
export async function getVersioned(d: ReadDeps, legacy: LegacyRead, id: unknown): Promise<Result> {
  if (typeof id !== "string" || !UUID.test(id)) return fail(404, "항목을 찾지 못했습니다.");
  let row: ItemRow | null;
  try { row = await d.getItemRow(id); } catch { return fail(500, "항목을 불러오지 못했습니다."); }
  if (!row) return legacy.get(id);
  if (row.state !== "active" || !row.current_json_path) return fail(404, "항목을 찾지 못했습니다.");
  const got = await readCurrent(d, row);
  if (!got) return fail(500, "항목을 불러오지 못했습니다.");
  const item = { ...got.json, id, rev: got.row.rev, versioned: true };
  const photoPath = got.row.current_photo_path;
  if (!photoPath) return { status: 200, body: { item, image: null } };
  let data: { arrayBuffer: () => Promise<ArrayBuffer> } | null = null;
  try {
    const got = await d.bucket.download(photoPath);
    if (!got.error) data = got.data;
  } catch { data = null; } // 예외도 제어된 500
  if (!data) return fail(500, "등록한 사진을 불러오지 못했습니다.");
  const mime = Object.keys(MIME).find((m) => photoPath.endsWith(`.${MIME[m].ext}`));
  return { status: 200, body: { item, image: `data:${mime};base64,${Buffer.from(await data.arrayBuffer()).toString("base64")}` } };
}
