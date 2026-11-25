// 페르소나·소재 저장 — 비공개 버킷 aif-history의 `{회원}/library/`(서버만 읽고 쓴다, 저장소 정책 없음 = 브라우저 직접 접근 불가).
// 항목 하나 = <id>.json + <id>.<시각>.<확장자>. 표를 만들지 않는다. 작업 갤러리의 30장 정리·전체 삭제와 다른 폴더다.
import { checkLibraryInput, LIBRARY_MAX, type LibraryItem } from "./model";

const MAX_BYTES = 1024 * 1024 + 64 * 1024;
const URL_SECONDS = 12 * 60 * 60;
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** 구형 항목 파일만({uuid}.json) — 같은 폴더의 새 형식 파일({item}.r-{req}.json)은 세지 않는다(2026-11-25 연결 전 결함) */
const LEGACY_JSON = /^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})\.json$/;
const legacyIds = (data: unknown) => ((data ?? []) as { name: string }[]).map((f) => LEGACY_JSON.exec(f.name)?.[1]).filter((x): x is string => !!x);
const PAGE = 1000;
const MAX_PAGES = 50; // 5만 개 넘게 꽉 차면 불완전으로 본다(무한 반복 0)
/** 폴더 이름 전체를 이름순 페이지로 끝까지 — 어느 페이지든 오류·예외·비배열·상한 초과면 null(0건으로 치지 않음, Mac msg_05ae4097f07c) */
async function listAllNames(bucket: Bucket, dir: string): Promise<{ name: string }[] | null> {
  const all: { name: string }[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    let res: { data?: unknown; error?: unknown } | undefined;
    try { res = await bucket.list(dir, { limit: PAGE, offset: page * PAGE, sortBy: { column: "name", order: "asc" } }); } catch { return null; }
    if (!res || typeof res !== "object" || res.error || !Array.isArray(res.data)) return null;
    for (const e of res.data as unknown[]) {
      // 이름 없는·이름이 문자열 아님·빈 이름·비객체(배열 포함) 항목은 건너뛰지 않고 페이지 전체 불완전(Mac msg_bf244128dcc8)
      const name = e && typeof e === "object" && !Array.isArray(e) ? (e as { name?: unknown }).name : undefined;
      if (typeof name !== "string" || !name) return null;
      all.push({ name });
    }
    if (res.data.length < PAGE) return all;
  }
  return null;
}
const MIME: Record<string, { ext: string; matches: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", matches: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  "image/png": { ext: "png", matches: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) },
  "image/webp": { ext: "webp", matches: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any; // Supabase 저장소 클라이언트 또는 시험용 가짜
type Deps = {
  bucket: Bucket;
  userId: string;
  checkQuota: (bytes: number) => Promise<{ allowed: boolean; message: string | null }>;
  newId?: () => string;
  now?: () => number;
};
type Result = { status: number; body: Record<string, unknown> };

const fail = (status: number, error: string): Result => ({ status, body: { error } });
const missing = () => fail(404, "항목을 찾지 못했습니다.");

async function readItem(bucket: Bucket, dir: string, id: unknown): Promise<LibraryItem | null> {
  if (typeof id !== "string" || !ID.test(id)) return null;
  const { data, error } = await bucket.download(`${dir}/${id}.json`);
  if (error || !data) return null;
  try {
    const item = JSON.parse(await data.text()) as LibraryItem;
    // 사진 이름은 이 항목의 파일만
    if (item.photo && !new RegExp(`^${id}\\.\\d+\\.(jpg|png|webp)$`).test(item.photo)) delete item.photo;
    return { ...item, id };
  } catch {
    return null;
  }
}

export async function listLibrary({ bucket, userId }: Deps): Promise<Result> {
  const dir = `${userId}/library`;
  const data = await listAllNames(bucket, dir);
  if (!data) return fail(500, "페르소나·소재를 불러오지 못했습니다.");
  const ids = legacyIds(data).slice(0, LIBRARY_MAX);
  const items = (await Promise.all(ids.map((id) => readItem(bucket, dir, id)))).filter((i): i is LibraryItem => !!i).sort((a, b) => b.updatedAt - a.updatedAt);
  const paths = items.filter((i) => i.photo).map((i) => `${dir}/${i.photo}`);
  const signed = paths.length ? ((await bucket.createSignedUrls(paths, URL_SECONDS)).data ?? []) : [];
  const urlOf = new Map((signed as { path: string; signedUrl: string }[]).map((s) => [s.path, s.signedUrl]));
  return { status: 200, body: { items: items.map((i) => ({ ...i, imageUrl: i.photo ? urlOf.get(`${dir}/${i.photo}`) : undefined })) } };
}

/** 한 건 + 사진(data URL) — 생성 요청에 그대로 싣는다 */
export async function getLibraryItem({ bucket, userId }: Deps, id: unknown): Promise<Result> {
  const dir = `${userId}/library`;
  const item = await readItem(bucket, dir, id);
  if (!item) return missing();
  if (!item.photo) return { status: 200, body: { item, image: null } };
  const { data, error } = await bucket.download(`${dir}/${item.photo}`);
  if (error || !data) return fail(500, "등록한 사진을 불러오지 못했습니다.");
  const mime = Object.keys(MIME).find((m) => item.photo?.endsWith(`.${MIME[m].ext}`));
  return { status: 200, body: { item, image: `data:${mime};base64,${Buffer.from(await data.arrayBuffer()).toString("base64")}` } };
}

/** image: data URL = 새 사진 / null = 사진 빼기 / 없음 = 그대로 */
export async function saveLibrary({ bucket, userId, checkQuota, newId = () => crypto.randomUUID(), now = Date.now }: Deps, body: unknown): Promise<Result> {
  const checked = checkLibraryInput(body);
  if (!checked.ok) return fail(400, checked.error);
  const { id: givenId, image } = body as { id?: unknown; image?: unknown };
  const dir = `${userId}/library`;

  let file: { bytes: Buffer; mime: string } | null = null;
  if (image !== undefined && image !== null) {
    const m = typeof image === "string" ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(image) : null;
    const bytes = m ? Buffer.from(m[2], "base64") : null;
    if (!m || !bytes || bytes.length > MAX_BYTES || !MIME[m[1]].matches(bytes)) return fail(400, "사진은 1MB 안의 PNG·JPEG·WebP만 저장할 수 있습니다.");
    file = { bytes, mime: m[1] };
  }

  let before: LibraryItem | null = null;
  if (givenId !== undefined) {
    before = await readItem(bucket, dir, givenId);
    if (!before) return missing();
  } else {
    const data = await listAllNames(bucket, dir);
    if (!data) return fail(500, "저장할 준비를 하지 못했습니다.");
    if (legacyIds(data).length >= LIBRARY_MAX) {
      return fail(400, `페르소나·소재는 모두 합쳐 ${LIBRARY_MAX}개까지 저장할 수 있습니다.`);
    }
  }

  if (file) {
    const quota = await checkQuota(file.bytes.length);
    if (!quota.allowed) return fail(403, quota.message ?? "저장공간이 부족합니다.");
  }

  const id = before?.id ?? newId();
  const at = now();
  let photo = image === null ? undefined : before?.photo;
  if (file) {
    // 같은 시각에 바꿔도 이름이 겹치지 않게
    const stamp = before?.updatedAt && before.updatedAt >= at ? before.updatedAt + 1 : at;
    photo = `${id}.${stamp}.${MIME[file.mime].ext}`;
    if ((await bucket.upload(`${dir}/${photo}`, file.bytes, { contentType: file.mime, upsert: false })).error) return fail(500, "사진을 저장하지 못했습니다.");
  }
  const updatedAt = before?.updatedAt && before.updatedAt >= at ? before.updatedAt + 1 : at;
  const item: LibraryItem = { ...checked.value, id, updatedAt, ...(photo ? { photo } : {}) };
  const saved = await bucket.upload(`${dir}/${id}.json`, Buffer.from(JSON.stringify(item)), { contentType: "application/json", upsert: true });
  if (saved.error) {
    if (file && photo) await bucket.remove([`${dir}/${photo}`]);
    return fail(500, "저장하지 못했습니다.");
  }
  if (before?.photo && before.photo !== photo) await bucket.remove([`${dir}/${before.photo}`]);
  return { status: 200, body: { item } };
}

export async function deleteLibrary({ bucket, userId }: Deps, id: unknown): Promise<Result> {
  const dir = `${userId}/library`;
  const item = await readItem(bucket, dir, id);
  if (!item) return missing();
  const { error } = await bucket.remove([`${dir}/${item.id}.json`, ...(item.photo ? [`${dir}/${item.photo}`] : [])]);
  return error ? fail(500, "지우지 못했습니다.") : { status: 200, body: { ok: true } };
}
