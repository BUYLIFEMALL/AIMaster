// 구형 페르소나 복사·검증(모의 구현) — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-COPY-LOCAL msg_0e5bd2d4b1fe(범위 msg_6d1061c75a59).
// 설계 docs/DESIGN_20261125_PERSONA_RETENTION.md §8-4·§8-9 4)·§8-10, DB 함수 66da40065(op=migrate). ★ 라우트·스위치에 연결하지 않았다(호출하는 곳 0).
// 규칙: 세션 회원 {u}/library/ 루트의 persona만 · 목록이 1000건 이상이거나 오류면 전체 보류 · 한 번 10건 이하 · 사진 이름 규칙 확인 ·
//       예상 사진을 못 읽으면 실패(사진 없는 항목으로 복사 0) · 요청 ID = v5(회원, 항목, 원본 세대[JSON·사진 해시·길이·수정 정보]) ·
//       복사본 재읽기 해시 대조 → finished · 커밋 직전 원본 재확인(세대가 바뀌면 커밋 0) · 실제 업로드 직전 한도 · 원본 삭제 0 · 자동 재시도 0.
import { createHash } from "node:crypto";

export const MIGRATE_BATCH = 10;
const LIST_LIMIT = 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CT: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
/** v5 이름 공간(이 앱 페르소나 이관 전용, 고정값) */
const NAMESPACE = "6b7a1f0e-3c2d-4e5f-8a9b-0c1d2e3f4a5b";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any;
type Rpc = (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
export type MigrateDeps = {
  bucket: Bucket;
  rpc: Rpc;
  /** 반드시 로그인 세션의 회원 번호 */
  userId: string;
  checkQuota: (bytes: number) => Promise<{ allowed: boolean; message: string | null }>;
};
/** 목록 메타데이터(분리된 구조 — 문자열로 이어 붙이지 않는다) */
export type MetaEntry = { updated_at: string | null; size: number | null; eTag: string | null };
export type Generation = { jsonSha: string; jsonLen: number; photoSha: string | null; photoLen: number; meta: { json: MetaEntry | null; photo: MetaEntry | null } };
export type MigrateReport = {
  held?: "list_error" | "incomplete_list" | "quota" | "quota_unavailable" | "needs_review";
  /** copied = 이번 실행의 새 복사, alreadyCopied = 같은 원본으로 이미 복사됨(replay), existing = 새 표에 이미 행(active·deleted) */
  copied: number; alreadyCopied: number; existing: number; failed: number; changed: number; quota: number; unknown: number; inProgress: number;
  /** 다음 묶음 커서. held가 있으면 중단 지점이며, 첫 항목에서 막히면 null이어도 완료로 처리하지 않는다. */
  next: string | null;
};

const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

/** RFC 4122 v5(이름 기반 SHA-1) */
function uuidV5(name: string): string {
  const ns = Buffer.from(NAMESPACE.replace(/-/g, ""), "hex");
  const h = createHash("sha1").update(Buffer.concat([ns, Buffer.from(name, "utf8")])).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

/** 원본 세대가 같으면 같은 요청 ID — 사진만 바뀌어도, 수정 정보만 바뀌어도 다른 ID */
export function migrateRequestId(userId: string, itemId: string, g: Generation): string {
  return uuidV5(JSON.stringify([userId, itemId, g.jsonSha, g.jsonLen, g.photoSha, g.photoLen, g.meta]));
}

async function download(bucket: Bucket, path: string): Promise<Buffer | null> {
  // 오류 객체·예외(거절 Promise) 모두 null — 호출 쪽이 그 항목 실패로 처리(사진 없는 항목으로 바꾸지 않음)
  try {
    const { data, error } = await bucket.download(path);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  } catch { return null; }
}

/** 저장소 오류가 확실한 거절인가 — versioned.ts(b83c20218)와 같은 정책: 정상 정수 또는 정확히 세 자리 숫자 문자열인 4xx, 408·429 제외.
 *  배열·객체·소수·자릿수 틀림·공백은 코드로 인정하지 않는다(불명 → started 유지). */
function definiteReject(err: unknown): boolean {
  const e = (err ?? {}) as { statusCode?: unknown; status?: unknown };
  const raw = e.statusCode ?? e.status;
  const code = typeof raw === "number" && Number.isInteger(raw) ? raw : typeof raw === "string" && /^\d{3}$/.test(raw) ? Number(raw) : NaN;
  return code >= 400 && code < 500 && code !== 408 && code !== 429;
}

type Source = { json: Buffer; item: Record<string, unknown>; photo: Buffer | null; photoExt: string | null; gen: Generation };

/** 원본 읽기 — null이면 대상 아님(persona 아님·해석 불가), "fail"이면 읽기·사진 이름·예상 사진 실패 */
async function readSource(d: MigrateDeps, itemId: string, metaOf: (name: string) => MetaEntry | null): Promise<Source | null | "fail"> {
  const dir = `${d.userId}/library`;
  const json = await download(d.bucket, `${dir}/${itemId}.json`);
  if (!json) return "fail";
  let item: Record<string, unknown>;
  try { item = JSON.parse(json.toString("utf8")); } catch { return null; }
  if (!item || typeof item !== "object" || item.kind !== "persona") return null;
  let photo: Buffer | null = null, photoExt: string | null = null;
  if (item.photo !== undefined) {
    const m = typeof item.photo === "string" ? new RegExp(`^${itemId}\\.\\d+\\.(jpg|png|webp)$`).exec(item.photo) : null;
    if (!m) return "fail"; // 규칙 밖 사진 이름 — 사진 없는 항목으로 바꾸지 않는다
    photo = await download(d.bucket, `${dir}/${item.photo}`);
    if (!photo) return "fail"; // 예상 사진을 못 읽음 — 사진 없는 항목으로 복사하지 않는다
    photoExt = m[1];
  }
  const meta = { json: metaOf(`${itemId}.json`), photo: typeof item.photo === "string" ? metaOf(item.photo) : null };
  return { json, item, photo, photoExt, gen: { jsonSha: sha256(json), jsonLen: json.length, photoSha: photo ? sha256(photo) : null, photoLen: photo?.length ?? 0, meta } };
}

const sameGen = (a: Generation, b: Generation) => canonicalJson(a) === canonicalJson(b);

/** 키를 정렬한 정규 JSON — 속성 순서가 달라도 같은 값이면 같은 문자열 */
function canonicalJson(v: unknown): string {
  const norm = (x: unknown): unknown => Array.isArray(x) ? x.map(norm)
    : x && typeof x === "object" ? Object.fromEntries(Object.keys(x as object).sort().map((k) => [k, norm((x as Record<string, unknown>)[k])])) : x;
  return JSON.stringify(norm(v));
}


/** 저장소 목록 항목 검증(Mac msg_5197bbd7b5a7) — null·비객체·이름이 문자열 아님/빈 값/'/' 포함·metadata·updated_at 모양 이상·
 *  같은 이름이 서로 다른 정보로 두 번 → null(불완전, 보류). 정상 폴더(metadata null)·옵션 누락은 허용, 정보가 같은 중복은 하나로. */
function checkListing(data: unknown): { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null }[] | null {
  if (!Array.isArray(data)) return null;
  const seen = new Map<string, string>();
  const out: { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null }[] = [];
  for (const e of data as unknown[]) {
    if (!e || typeof e !== "object" || Array.isArray(e)) return null;
    const x = e as { name?: unknown; updated_at?: unknown; metadata?: unknown };
    if (typeof x.name !== "string" || !x.name || x.name.includes("/")) return null;
    if (x.metadata !== undefined && x.metadata !== null && (typeof x.metadata !== "object" || Array.isArray(x.metadata))) return null;
    if (x.updated_at !== undefined && x.updated_at !== null && typeof x.updated_at !== "string") return null;
    // 계약 자료형(Mac msg_5fce51cf99b4): size는 음이 아닌 유한 정수, eTag는 문자열 — 결측(undefined·null)만 허용
    const md = (x.metadata ?? null) as Record<string, unknown> | null;
    if (md && md.size !== undefined && md.size !== null && !(typeof md.size === "number" && Number.isInteger(md.size) && md.size >= 0)) return null;
    if (md && md.eTag !== undefined && md.eTag !== null && typeof md.eTag !== "string") return null;
    // 같은 값이면 속성 순서와 관계없이 같은 중복 — 키를 정렬한 정규형으로 비교
    const sig = canonicalJson([x.updated_at ?? null, md]);
    const prev = seen.get(x.name);
    if (prev !== undefined) { if (prev !== sig) return null; continue; }
    seen.set(x.name, sig);
    out.push(x as { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null });
  }
  return out;
}


type ListEntry = { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null };
const metaOfEntries = (entries: ListEntry[]) => (name: string): MetaEntry | null => {
  const e = entries.find((x) => x.name === name);
  return e ? { updated_at: e.updated_at ?? null, size: e.metadata?.size ?? null, eTag: e.metadata?.eTag ?? null } : null;
};

/** 재판정용 최신 메타데이터 — 목록 오류·예외·불완전(1000건 이상)이면 null */
async function freshMeta(d: MigrateDeps, dir: string): Promise<{ metaOf: (name: string) => MetaEntry | null; has: (name: string) => boolean } | null> {
  let data: unknown, error: unknown;
  try { ({ data, error } = await d.bucket.list(dir, { limit: LIST_LIMIT })); } catch { return null; }
  if (error || !Array.isArray(data) || data.length >= LIST_LIMIT) return null;
  const entries = checkListing(data);
  if (!entries) return null; // 최신 목록 이상 → 판단 불가(unknown)
  const names = new Set(entries.map((e) => e.name));
  return { metaOf: metaOfEntries(entries), has: (n) => names.has(n) };
}

/** 업로드 + 재읽기 검증. 결과: done | inProgress | aborted | unknown | failed */
async function uploadVerified(d: MigrateDeps, requestId: string, which: "json" | "photo", path: string, bytes: Buffer, contentType: string) {
  const mark = async (state: string) => { try { return await d.rpc("aif_library_mark_upload", { p_user: d.userId, p_request: requestId, p_which: which, p_state: state }); } catch { return null; } };
  const s = await mark("started");
  if (!s) return "unknown" as const;
  if (!s.applied) {
    if (s.upload === "finished" || s.upload === "failed") return "done" as const; // 이미 끝남 — 커밋이 판정
    return s.status !== "prepared" ? "aborted" as const : "inProgress" as const;
  }
  let up: { error?: unknown };
  try { up = await d.bucket.upload(path, bytes, { contentType, upsert: false }); } catch { return "unknown" as const; }
  if (up.error) {
    if (!definiteReject(up.error)) return "unknown" as const; // 올라갔을 수도 있음 — started 유지
    return (await mark("failed")) ? "failed" as const : "unknown" as const;
  }
  const back = await download(d.bucket, path);
  if (!back) return "unknown" as const; // 재읽기 불가 — 검증 불명, started 유지
  if (sha256(back) !== sha256(bytes) || back.length !== bytes.length) return (await mark("failed")) ? "failed" as const : "unknown" as const;
  return (await mark("finished")) ? "done" as const : "unknown" as const;
}

/** 구형 persona를 새 경로로 복사·검증(한 번 최대 10건). 원본은 지우지 않는다. */
export async function migrateLegacyPersonas(d: MigrateDeps, { limit = MIGRATE_BATCH, after }: { limit?: number; after?: string } = {}): Promise<MigrateReport> {
  const rep: MigrateReport = { copied: 0, alreadyCopied: 0, existing: 0, failed: 0, changed: 0, quota: 0, unknown: 0, inProgress: 0, next: null };
  const dir = `${d.userId}/library`;
  let data: unknown, error: unknown;
  try { ({ data, error } = await d.bucket.list(dir, { limit: LIST_LIMIT })); } catch { return { ...rep, held: "list_error" }; }
  if (error || !Array.isArray(data)) return { ...rep, held: "list_error" };
  if (data.length >= LIST_LIMIT) return { ...rep, held: "incomplete_list" }; // 다음 쪽이 있을 수 있음 — 불완전 목록으로는 복사하지 않는다
  const entries = checkListing(data);
  if (!entries) return { ...rep, held: "incomplete_list" }; // 목록 항목 이상 — 예약·준비 0
  const metaOf = metaOfEntries(entries);
  const ids = entries.map((e) => /^([0-9a-f-]{36})\.json$/.exec(e.name)?.[1]).filter((x): x is string => !!x && UUID.test(x));
  // 같은 기본 순서(id 오름차순) + 커서 — 이미 다룬 앞쪽이 회당 작업량(10)을 다시 쓰지 않게(Master msg_8d72fc2170dd)
  const cursor = typeof after === "string" && UUID.test(after) ? after : null;
  const todo = ids.sort().filter((x) => !cursor || x > cursor);
  const budget = Math.min(limit, MIGRATE_BATCH);
  let done = 0;
  let lastHandled: string | null = null;
  let stoppedEarly = false;
  for (const itemId of todo) {
    if (done >= budget) { stoppedEarly = true; break; }
    const src = await readSource(d, itemId, metaOf);
    if (src === null) { lastHandled = itemId; continue; } // 대상 아님(작업량에 넣지 않음)
    done += 1;
    if (src === "fail") { rep.failed += 1; lastHandled = itemId; continue; }
    const requestId = migrateRequestId(d.userId, itemId, src.gen);
    const jsonPath = `${dir}/persona/${itemId}/r-${requestId}.json`;
    const photoPath = src.photo && src.photoExt ? `${dir}/persona/${itemId}/p-${requestId}.${src.photoExt}` : null;
    const copy = Buffer.from(JSON.stringify({ ...src.item, id: itemId, ...(photoPath ? { photo: photoPath.split("/").pop() } : {}) }));
    const fingerprint = sha256(Buffer.from(JSON.stringify([src.gen, sha256(copy)])));
    let prep: Record<string, unknown>;
    try {
      prep = await d.rpc("aif_library_prepare", {
        p_user: d.userId, p_request: requestId, p_item: itemId, p_op: "migrate", p_kind: "persona", p_base_rev: 0, p_fingerprint: fingerprint,
        p_photo_mode: photoPath ? "new" : "none", p_staged_json: jsonPath, p_staged_photo: photoPath, p_legacy_ids: [], p_source: src.gen,
      });
    } catch { rep.unknown += 1; lastHandled = itemId; continue; }
    if (prep.status === "conflict") { rep.existing += 1; lastHandled = itemId; continue; } // 기존 행(active·deleted) — 복사 0, 원본 유지
    if (prep.status === "committed") { rep.alreadyCopied += 1; lastHandled = itemId; continue; } // 같은 원본으로 이미 복사됨(replay) — 새 복사와 구분
    if (prep.status === "aborted" || prep.status === "stale") {
      rep.held = "needs_review";
      stoppedEarly = true;
      break;
    }
    if (prep.status !== "prepared") { rep.failed += 1; lastHandled = itemId; continue; }
    // 실제 업로드 직전 한도 — 원본은 이미 사용량에 있으므로 복사본 크기를 더해 검사(합산). 막히면 업로드 0, 나머지도 중단.
    const quota = await Promise.resolve()
      .then(() => d.checkQuota(copy.length + (src.photo?.length ?? 0)))
      .catch(() => null);
    if (quota?.allowed !== true) {
      rep.quota += 1;
      rep.held = quota?.allowed === false ? "quota" : "quota_unavailable";
      stoppedEarly = true;
      break;
    }
    const steps: [("json" | "photo"), string, Buffer, string][] = [];
    if (photoPath && src.photo && src.photoExt) steps.push(["photo", photoPath, src.photo, CT[src.photoExt]]);
    steps.push(["json", jsonPath, copy, "application/json"]);
    let stop: string | null = null;
    for (const [which, path, bytes, ct] of steps) {
      const r = await uploadVerified(d, requestId, which, path, bytes, ct);
      if (r !== "done") { stop = r; break; }
    }
    if (stop === "unknown") { rep.unknown += 1; lastHandled = itemId; continue; }
    if (stop === "inProgress") { rep.inProgress += 1; lastHandled = itemId; continue; }
    if (stop === "aborted") {
      rep.held = "needs_review";
      stoppedEarly = true;
      break;
    }
    if (stop === "failed") {
      // 실패 표시가 됐으니 커밋이 같은 트랜잭션에서 aborted·회수 pending으로 닫는다
      try { await d.rpc("aif_library_commit", { p_user: d.userId, p_request: requestId }); } catch { /* 결과 불명 — 느린 정리 */ }
      rep.failed += 1; lastHandled = itemId; continue;
    }
    // 커밋 직전 원본 재확인 — 세대가 바뀌면 커밋 0(요청은 준비 상태로 남아 느린 정리가 폐기; 즉시 폐기 계약은 SQL에 없음 — 미해결)
    // 원본 재판정은 처음 목록의 메타데이터를 재사용하지 않는다 — 목록을 새로 읽어 그 JSON·사진의 최신 수정 시각·크기·ETag로 판단(Mac msg_c513419d5297)
    //   목록 오류·불완전(1000건 이상)·해당 파일 누락(비일관)은 판단 불가 → unknown, abort 0·커밋 0
    const fresh = await freshMeta(d, dir);
    const photoName = typeof src.item.photo === "string" ? src.item.photo : null;
    if (!fresh || !fresh.has(`${itemId}.json`) || (photoName && !fresh.has(photoName))) { rep.unknown += 1; lastHandled = itemId; continue; }
    const again = await readSource(d, itemId, fresh.metaOf);
    // 재읽기 통신 실패·불명(내려받기 예외·오류)은 세대를 판단할 수 없다 — abort 0·커밋 0·불명으로 남김(요청 prepared, 느린 정리 대상)
    if (again === "fail") { rep.unknown += 1; lastHandled = itemId; continue; }
    // 재읽기에 성공했고 세대가 분명히 다를 때만(원본이 persona가 아니게 됐거나 해석 불가로 바뀐 것도 포함) 즉시 폐기 1회 — 자동 재시도 0
    if (!again || !sameGen(again.gen, src.gen)) {
      let ab: Record<string, unknown> | null = null;
      try { ab = await d.rpc("aif_library_abort_source_changed", { p_user: d.userId, p_request: requestId, p_fingerprint: fingerprint }); } catch { ab = null; }
      // 유효한 계약 응답만 집계: committed(이미 확정 — 기존 결과 보존) / aborted + 사유 문자열(이번 폐기 또는 기존 사유).
      // 응답 유실·빈 객체·status 누락·이상 값·missing 등은 같은 요청 ID 그대로 unknown, 다시 묻지 않음.
      if (ab && typeof ab === "object" && ab.status === "committed") rep.alreadyCopied += 1;
      else if (ab && typeof ab === "object" && ab.status === "aborted" && typeof ab.reason === "string" && ab.reason) rep.changed += 1;
      else rep.unknown += 1;
      lastHandled = itemId;
      continue;
    }
    let c: Record<string, unknown>;
    try { c = await d.rpc("aif_library_commit", { p_user: d.userId, p_request: requestId }); } catch { rep.unknown += 1; lastHandled = itemId; continue; }
    if (c.status === "committed") rep.copied += 1;
    else if (c.status === "not_ready") rep.inProgress += 1;
    else rep.failed += 1;
    lastHandled = itemId;
  }
  rep.next = stoppedEarly ? (lastHandled ?? cursor) : null;
  return rep;
}
