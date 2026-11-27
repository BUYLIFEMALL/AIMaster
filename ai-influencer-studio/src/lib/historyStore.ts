// 작업 히스토리(aif_history + 비공개 버킷 aif-history) 처리 로직 — 라우트(src/app/api/history/route.ts)는 로그인 확인과 응답만 한다.
// 2026-11-18 W01b(CC-SNS-01): 보관 연장·열외 회원(profiles.retention_exempt = true — 유료 저장 구독·등급·관리자 지정·관리자/시험 계정)은
// 30일 자동 삭제와 30개 초과 자동 삭제에서 모두 뺀다. 예외 여부를 확인하지 못하면(오류·이상한 응답) 자동 삭제를 하지 않는다(fail-closed).
// 목록 응답은 누구나 최근 30개까지만 보여 준다(응답 제한일 뿐 삭제 아님). 수동 삭제(DELETE)는 예전 그대로.
// 시험에서 바로 불러올 수 있게 경로 별칭·Next 모듈을 쓰지 않고, DB/저장소 클라이언트와 예외 조회 함수는 호출부가 넘긴다.

import { deleteGalleryItem } from "./gallery/deleteItem";

export const TABLE = "aif_history";
export const BUCKET = "aif-history";
export const MAX_ITEMS = 30;
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
/** 서버가 생성 직후 직접 저장하는 원본의 상한(브라우저가 보내는 MAX_IMAGE_BYTES와 별개) */
export const ORIGINAL_MAX_BYTES = 40 * 1024 * 1024;
/** 이보다 큰 원본만 작은 사진을 만든다 */
const THUMB_MIN_BYTES = 300 * 1024;
/** 작은 사진은 목록을 내릴 때 늦게 불러오므로 원본(1시간)보다 오래 유효하게 */
const THUMB_URL_SECONDS = 12 * 60 * 60;
const thumbPathOf = (path: string) => path.replace(/\.[^./]+$/, ".thumb.jpg");
/** 저장을 받는 원본 형식(2026-11-23): 선언한 형식과 파일 서명이 같아야 한다 */
const FORMATS: Record<string, { ext: string; matches: (b: Buffer) => boolean }> = {
  "image/png": { ext: "png", matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/jpeg": { ext: "jpg", matches: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  "image/webp": { ext: "webp", matches: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
};
/** 파일 서명으로 판정한 저장 형식. 모르면 null */
export function detectImageMime(bytes: Buffer): string | null {
  return Object.keys(FORMATS).find((mime) => FORMATS[mime].matches(bytes)) ?? null;
}
const cleanCaptions = (v: unknown) => (Array.isArray(v) ? v.filter((c): c is string => typeof c === "string").slice(0, 10).map((c) => c.slice(0, 3000)) : []);
/** 설정 중 사진 데이터(얼굴·장소·상품 사진, 직전 결과)는 저장하지 않는다 — 글자 설정만 */
export const PHOTO_KEYS = ["personImage", "placeImage", "productImages", "lastResultImage"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any; // Supabase 서비스 키 클라이언트(createAdminClient) 또는 시험용 가짜

export type Row = { id: string; image_path: string; captions: unknown; config: unknown; summary: string; created_at: string };
export type ExemptState = "exempt" | "not_exempt" | "unknown";
export type Result = { status: number; body: Record<string, unknown> };

/** 보관 예외 여부. 목록 조회가 실패하거나 이상한 값을 돌려주면 "unknown" — 호출부는 이때 자동 삭제를 하지 않는다. */
export async function resolveExemptState(loadExemptIds: () => Promise<Set<string>>, userId: string): Promise<ExemptState> {
  try {
    const ids = await loadExemptIds();
    if (!(ids instanceof Set)) return "unknown";
    return ids.has(userId) ? "exempt" : "not_exempt";
  } catch {
    return "unknown";
  }
}

/** 목록 정리 계획(순수 함수). rows는 최신순. 예외 확인이 not_exempt일 때만 30일·30개 넘는 행을 지운다. */
export function planList(rows: Row[], now: number, state: ExemptState): { visible: Row[]; remove: Row[] } {
  if (state !== "not_exempt") return { visible: rows.slice(0, MAX_ITEMS), remove: [] };
  const cutoff = now - RETENTION_MS;
  const keep = rows.filter((r, i) => i < MAX_ITEMS && Date.parse(r.created_at) > cutoff);
  return { visible: keep, remove: rows.filter((r) => !keep.includes(r)) };
}

type PhotoGateState = "active" | "draining" | "storage_pending" | "files_removed" | "deleted" | "absent" | "running" | "missing" | "stale" | "closed" | "busy";
export type PhotoGate = (args: {
  p_user: string; p_kind: "photo"; p_item: string;
  p_step: "observe" | "claim_write" | "write_confirmed" | "write_uncertain" | "begin_delete" | "claim_remove" | "remove_confirmed" | "remove_uncertain" | "finish";
  p_revision?: number; p_original?: string; p_token?: string;
}) => Promise<{ status: PhotoGateState; revision?: number; io_token?: string | null; original_path?: string | null }>;

export const PHOTO_WRITE_UNKNOWN = "PHOTO_WRITE_UNKNOWN";

export function createHistoryPhotoGate(admin: Admin): PhotoGate {
  return async (args) => {
    const { data, error } = await admin.rpc("aif_gallery_step", args);
    if (error || !data || typeof data.status !== "string") throw new Error("Photo gate unavailable");
    return data;
  };
}

function confirmedUploadRejection(error: unknown): boolean {
  const e = error as { status?: unknown; statusCode?: unknown } | null;
  const status = e?.statusCode ?? e?.status;
  const code = typeof status === "string" && /^[0-9]{3}$/.test(status) ? Number(status) : status;
  return typeof code === "number" && Number.isInteger(code) && code >= 400 && code < 500 && ![408, 409, 429].includes(code);
}

function confirmedInsertRejection(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && ["23502", "23503", "23514", "22P02"].includes(code);
}

async function photoWritePermit(gate: PhotoGate, userId: string, id: string, original: string) {
  const key = { p_user: userId, p_kind: "photo", p_item: id } as const;
  const current = await gate({ ...key, p_step: "observe" });
  if ((current.status !== "active" && current.status !== "absent") || typeof current.revision !== "number" || !Number.isSafeInteger(current.revision)) return null;
  const token = crypto.randomUUID();
  const claim = await gate({ ...key, p_step: "claim_write", p_revision: current.revision, p_token: token, p_original: original });
  if (claim.status !== "active" || claim.io_token !== token || claim.original_path !== original) return null;
  return async (certain: boolean) => {
    const settled = await gate({ ...key, p_step: certain ? "write_confirmed" : "write_uncertain", p_token: token });
    if (settled.status !== "active" && settled.status !== "draining" && settled.status !== "storage_pending") throw new Error("Photo write acknowledgement unavailable");
  };
}

type Deps = { admin: Admin; userId: string; photoGate?: PhotoGate; loadExemptIds: () => Promise<Set<string>>; now?: number; /** 작은 사진 만들기(서버가 넘김). 없으면 만들지 않는다 */ makeThumb?: (bytes: Buffer) => Promise<Buffer | null> };

type DeleteDeps = Pick<Deps, "admin" | "userId" | "photoGate">;
const AUTO_CLEANUP_LIMIT = 8;
const AUTO_CLEANUP_WAIT_MS = 4_000;
const CLEAR_BATCH_LIMIT = 16;
const CLEAR_CURSOR = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

async function deleteHistoryPhoto({ admin, userId, photoGate }: DeleteDeps, id: string) {
  const gate = photoGate ?? createHistoryPhotoGate(admin);
  const bucket = admin.storage.from(BUCKET);
  return deleteGalleryItem({
    gate: (item, step) => gate({
      p_user: item.userId, p_kind: "photo", p_item: item.id, p_step: step.name,
      ...("revision" in step ? { p_revision: step.revision } : {}),
      ...("token" in step ? { p_token: step.token } : {}),
    }),
    legacyVideo: async () => "missing",
    remove: async (paths) => !(await bucket.remove(paths)).error,
    exists: async (path) => {
      try {
        const { data, error } = await bucket.exists(path);
        if (data === true && !error) return true;
        const detail = error as { status?: unknown; originalError?: { status?: unknown } } | null;
        const status = detail?.status ?? detail?.originalError?.status;
        return String(status) === "404" ? false : null;
      } catch {
        return null;
      }
    },
    newToken: () => crypto.randomUUID(),
  }, { userId, kind: "photo", id });
}

async function cleanOldPhotos(d: DeleteDeps, loadRows: () => Promise<Pick<Row, "id">[]>) {
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopWaiting = new Promise<void>((resolve) => {
    timer = setTimeout(() => { expired = true; resolve(); }, AUTO_CLEANUP_WAIT_MS);
  });
  const run = async () => {
    const rows = await loadRows();
    for (const { id } of rows.slice(-AUTO_CLEANUP_LIMIT)) {
      if (expired) break;
      await deleteHistoryPhoto(d, id);
    }
  };
  try {
    await Promise.race([run(), stopWaiting]);
  } catch {
    // Cleanup failures do not change the result of a successful read or save.
  } finally {
    clearTimeout(timer);
  }
}

/** GET — 내 히스토리(최근 30개, 이미지는 1시간 서명 주소). 예외 회원이 아니라고 확인된 경우에만 30일·30개 넘는 것을 지운다. */
export async function getHistory({ admin, userId, photoGate, loadExemptIds, now = Date.now() }: Deps): Promise<Result> {
  const { data, error } = await admin.from(TABLE).select("id, image_path, captions, config, summary, created_at").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) return { status: 500, body: { error: "작업 히스토리를 불러오지 못했습니다." } };
  const rows = (Array.isArray(data) ? data : []) as Row[];
  const state = await resolveExemptState(loadExemptIds, userId);
  const { visible, remove } = planList(rows, now, state);
  await cleanOldPhotos({ admin, userId, photoGate }, async () => remove);

  const signed = visible.length ? (await admin.storage.from(BUCKET).createSignedUrls(visible.map((r) => r.image_path), 60 * 60)).data ?? [] : [];
  const urlOf = new Map((signed as { path: string; signedUrl: string }[]).map((s) => [s.path, s.signedUrl]));
  const thumbOf = new Map<string, string>();
  if (visible.length) {
    try {
      const { data: thumbs } = await admin.storage.from(BUCKET).createSignedUrls(visible.map((r) => thumbPathOf(r.image_path)), THUMB_URL_SECONDS);
      for (const t of (thumbs ?? []) as { path: string; signedUrl: string | null }[]) if (t.signedUrl) thumbOf.set(t.path, t.signedUrl);
    } catch { /* 작은 사진이 없어도 목록은 원본으로 보인다 */ }
  }
  return {
    status: 200,
    body: { items: visible.map((r) => ({ id: r.id, createdAt: r.created_at, imageUrl: urlOf.get(r.image_path) ?? "", thumbUrl: thumbOf.get(thumbPathOf(r.image_path)), captions: r.captions, config: r.config, summary: r.summary })) },
  };
}

/** POST — 히스토리 한 건 저장. body: { image: "data:image/(png|jpeg|webp);base64,…"(받은 바이트 그대로 저장), captions: string[], config: object, summary: string }
 *  예외 여부는 쓰기 전에 한 번 확인한다. 확인 실패는 저장을 막지 않고, 저장 뒤 30개 초과 정리만 건너뛴다(쓰기 결과는 늘 확정 상태). */
export async function postHistory({ admin, userId, photoGate, loadExemptIds, makeThumb }: Deps, body: unknown, newId: () => string = () => crypto.randomUUID()): Promise<Result> {
  const b = (body && typeof body === "object" ? body : null) as { image?: unknown; captions?: unknown; config?: unknown; summary?: unknown } | null;
  const m = typeof b?.image === "string" ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(b.image) : null;
  if (!m) return { status: 400, body: { error: "저장할 이미지가 올바르지 않습니다." } };
  const mime = m[1];
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_IMAGE_BYTES) return { status: 400, body: { error: "이미지가 너무 큽니다." } };
  if (!FORMATS[mime].matches(bytes)) return { status: 400, body: { error: "저장할 이미지가 올바르지 않습니다." } };

  return saveHistoryRecord({ admin, userId, photoGate, loadExemptIds, makeThumb }, { bytes, mime, captions: b?.captions, config: b?.config, summary: b?.summary }, newId);
}

/** 형식·크기를 확인한 바이트 한 건을 저장한다 — 브라우저 저장(postHistory)과 서버의 생성 직후 저장(generatedHistory.ts)이 함께 쓴다 */
export async function saveHistoryRecord(
  { admin, userId, photoGate, loadExemptIds, makeThumb }: Deps,
  input: { bytes: Buffer; mime: string; captions: unknown; config: unknown; summary: unknown },
  newId: () => string = () => crypto.randomUUID(),
): Promise<Result> {
  const { bytes, mime } = input;
  const captions = cleanCaptions(input.captions);
  const config: Record<string, unknown> = input.config && typeof input.config === "object" && !Array.isArray(input.config) ? { ...(input.config as Record<string, unknown>) } : {};
  for (const k of PHOTO_KEYS) delete config[k];
  const summary = typeof input.summary === "string" ? input.summary.slice(0, 200) : "";

  const state = await resolveExemptState(loadExemptIds, userId);

  const id = newId();
  const path = `${userId}/history/${id}.${FORMATS[mime].ext}`;
  const settle = photoGate ? await photoWritePermit(photoGate, userId, id, path) : null;
  if (photoGate && !settle) return { status: 503, body: { error: "사진 저장 상태를 확인하지 못했습니다.", code: PHOTO_WRITE_UNKNOWN } };
  let certain = true;
  try {
    certain = false;
    const { error: upErr } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
    if (upErr) {
      certain = !settle || confirmedUploadRejection(upErr);
      return { status: 500, body: { error: "이미지를 저장하지 못했습니다.", ...(!certain && { code: PHOTO_WRITE_UNKNOWN }) } };
    }
    const { data: row, error } = await admin.from(TABLE).insert({ id, user_id: userId, image_path: path, captions, config, summary }).select("created_at").single();
    if (error || !row) {
      // When the insert outcome is unknown, the database row may already own the original.
      if (!settle || confirmedInsertRejection(error)) {
        const removed = await admin.storage.from(BUCKET).remove([path]).catch(() => null);
        certain = !settle || (!!removed && !removed.error);
      }
      return { status: 500, body: { error: "작업 히스토리를 저장하지 못했습니다.", ...(!certain && { code: PHOTO_WRITE_UNKNOWN }) } };
    }
    certain = true;

    // 30개를 넘으면 오래된 것부터 지운다 — 예외 회원이 아니라고 확인된 경우에만
    if (state === "not_exempt") {
      await cleanOldPhotos({ admin, userId, photoGate }, async () => {
        const { data: extra, error: extraError } = await admin.from(TABLE).select("id").eq("user_id", userId)
          .order("created_at", { ascending: false }).range(MAX_ITEMS, MAX_ITEMS + 50);
        return !extraError && Array.isArray(extra) ? (extra as Pick<Row, "id">[]).filter((item) => item.id !== id) : [];
      });
    }

    let thumbUrl: string | undefined;
    if (makeThumb && bytes.length > THUMB_MIN_BYTES) {
      try {
        const small = await makeThumb(bytes);
        const thumbPath = thumbPathOf(path);
        if (small) {
          certain = false;
          const { error } = await admin.storage.from(BUCKET).upload(thumbPath, small, { contentType: "image/jpeg", upsert: false });
          if (!error) {
            certain = true;
            thumbUrl = (await admin.storage.from(BUCKET).createSignedUrl(thumbPath, THUMB_URL_SECONDS)).data?.signedUrl;
          }
        }
      } catch { /* 작은 사진 실패는 원본 저장을 막지 않는다 */ }
    }
    const { data: s } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
    return { status: 200, body: { item: { id, createdAt: row.created_at, imageUrl: s?.signedUrl ?? "", thumbUrl, captions, config, summary } } };
  } finally {
    if (settle) await settle(certain);
  }
}

/** 목록을 열 때 한 번에 만드는 예전 사진의 작은 사진 수 */
const BACKFILL_LIMIT = 3;

/** 작은 사진이 없는 예전 큰 원본에 작은 사진을 만든다(목록 응답을 보낸 뒤). 본인 폴더만, 던지지 않는다. 만든 수를 돌려준다 */
export async function backfillThumbs({ admin, userId, photoGate, makeThumb }: Pick<Deps, "admin" | "userId" | "photoGate" | "makeThumb">): Promise<number> {
  if (!makeThumb) return 0;
  const dir = `${userId}/history`;
  let made = 0;
  try {
    const { data, error } = await admin.storage.from(BUCKET).list(dir, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
    if (error || !Array.isArray(data)) return 0;
    const files = data as { name: string; metadata?: { size?: number } | null }[];
    const names = new Set(files.map((f) => f.name));
    const todo = files.filter((f) => {
      const size = Number(f.metadata?.size);
      return /\.(png|jpg|webp)$/.test(f.name) && !f.name.endsWith(".thumb.jpg") && !names.has(thumbPathOf(f.name)) && size > THUMB_MIN_BYTES && size <= ORIGINAL_MAX_BYTES;
    }).slice(0, BACKFILL_LIMIT);
    for (const f of todo) {
      try {
        const path = dir + "/" + f.name;
        const id = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(png|jpg|webp)$/.exec(f.name)?.[1];
        if (photoGate && !id) continue;
        if (photoGate) {
          const { data: row, error } = await admin.from(TABLE).select("image_path").eq("user_id", userId).eq("id", id).maybeSingle();
          if (error || row?.image_path !== path) continue;
        }
        const settle = photoGate ? await photoWritePermit(photoGate, userId, id!, path) : null;
        if (photoGate && !settle) continue;
        let certain = true;
        try {
          const got = await admin.storage.from(BUCKET).download(path);
          if (got.error || !got.data) continue;
          const small = await makeThumb(Buffer.from(await got.data.arrayBuffer()));
          if (small) {
            certain = false;
            const { error } = await admin.storage.from(BUCKET).upload(thumbPathOf(path), small, { contentType: "image/jpeg", upsert: false });
            if (!error) {
              certain = true;
              made++;
            }
          }
        } finally {
          if (settle) await settle(certain);
        }
      } catch { /* 이 사진은 원본으로 보인다 */ }
    }
  } catch { /* 목록은 이미 보냈다 */ }
  return made;
}

/** PATCH — 서버가 먼저 저장한 줄에 캡션을 잇는다. body: { id, captions }. 본인 줄의 captions만 바꾼다 */
export async function updateHistoryCaptions({ admin, userId }: Pick<Deps, "admin" | "userId">, body: unknown): Promise<Result> {
  const b = (body && typeof body === "object" ? body : null) as { id?: unknown; captions?: unknown } | null;
  if (typeof b?.id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(b.id) || !Array.isArray(b.captions)) {
    return { status: 400, body: { error: "저장할 캡션이 올바르지 않습니다." } };
  }
  const { data, error } = await admin.from(TABLE).update({ captions: cleanCaptions(b.captions) }).eq("user_id", userId).eq("id", b.id).select("id").maybeSingle();
  if (error) return { status: 500, body: { error: "캡션을 저장하지 못했습니다." } };
  if (!data) return { status: 404, body: { error: "히스토리 항목을 찾지 못했습니다." } };
  return { status: 200, body: { ok: true } };
}

/** DELETE — 회원이 요청한 전체 삭제. 처리 중인 행이나 다음 배치가 남으면 다시 시도한다. */
export async function deleteHistory(d: DeleteDeps, opts: { id: string | null; all: boolean; after?: string | null }): Promise<Result> {
  const { after } = opts;
  if (after != null && (!opts.all || opts.id || after.length !== 36 || !CLEAR_CURSOR.test(after))) {
    return { status: 400, body: { error: "삭제를 이어갈 위치가 올바르지 않습니다." } };
  }
  if (opts.id) {
    const result = await deleteHistoryPhoto(d, opts.id);
    return result.status === 200
      ? { status: 200, body: { ok: true, removed: result.removed } }
      : { status: result.status, body: { error: "사진 삭제 결과를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.", code: result.code } };
  }
  if (!opts.all) return { status: 400, body: { error: "지울 항목을 알려 주세요." } };
  const { admin, userId } = d;
  let query = admin.from(TABLE).select("id").eq("user_id", userId).order("id", { ascending: true });
  if (after) query = query.gt("id", after);
  const { data, error } = await query.range(0, CLEAR_BATCH_LIMIT);
  if (error || !Array.isArray(data)) return { status: 500, body: { error: "작업 히스토리를 지우지 못했습니다." } };

  const page = (data as Pick<Row, "id">[]).slice(0, CLEAR_BATCH_LIMIT);
  let removed = 0;
  for (const { id } of page) {
    const result = await deleteHistoryPhoto(d, id);
    if (result.status === 200) removed += result.removed;
  }

  const { data: remaining, error: remainingError } = await admin.from(TABLE).select("id").eq("user_id", userId).range(0, 0);
  if (!remainingError && Array.isArray(remaining) && !remaining.length) {
    return { status: 200, body: { ok: true, removed } };
  }
  const lastId = page.at(-1)?.id;
  const nextAfter = !remainingError && Array.isArray(remaining) && data.length > CLEAR_BATCH_LIMIT
    && lastId && lastId.length === 36 && CLEAR_CURSOR.test(lastId) && (!after || lastId > after)
    ? lastId : undefined;
  return {
    status: 503,
    body: {
      error: "아직 삭제를 확인하지 못한 사진이 있습니다. 잠시 뒤 다시 시도해 주세요.",
      removed,
      ...(nextAfter ? { nextAfter } : {}),
    },
  };
}
