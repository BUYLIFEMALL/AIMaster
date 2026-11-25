// 사진 → AI 영상(2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_PERSONA_OPS_VIDEO.md).
// 저장: 비공개 버킷 aif-history의 {회원}/videos/ (<id>.json · <id>.frame.jpg · <id>.mp4 · 잠금 active.json). 표를 만들지 않는다.
// 이중 과금 방지: 금액 확인, 동시 1건, 업체에 보내기 전에 기록, 재시도 0, 접수 여부를 모르면 unknown.
// 업체 호출 함수는 호출부가 넘긴다(시험에서 바꿔 끼움).
import type { ProgramVideoModel, VideoJob } from "./videoModels";
import { DEFAULT_VIDEO_MODEL, findVideoChoice, videoPromptFor, type VideoItem, type VideoState } from "./videoChoices";

export { VIDEO_CHOICES, videoCost } from "./videoChoices";

export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
/** 요금이 나가기 전에 확인하는 여유 공간 */
const RESERVE_BYTES = 15 * 1024 * 1024;
const STALE_MS = 6 * 60_000;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const LIST_MAX = 30;
const MOTION_MAX = 300;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** 접수 때 이 오류들은 요금 없이 거절된 것이 확실 */
const REFUSED = ["key", "quota", "model", "input", "frame"];
/** 확인 때 이 오류들은 업체가 못 만들었다는 답 */
const NOT_MADE = ["input", "empty"];
const UNSURE = "업체에 접수됐는지 확인하지 못했습니다. 요금이 나갔을 수 있으니 다시 만들기 전에 업체 사용 내역을 확인해 주세요.";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any; // Supabase 저장소 클라이언트 또는 시험용 가짜
export type VideoDeps = {
  bucket: Bucket;
  userId: string;
  getKey: (provider: ProgramVideoModel["provider"]) => Promise<string | null>;
  checkQuota: (bytes: number) => Promise<{ allowed: boolean; message: string | null }>;
  /** 회원 본인 히스토리 줄의 사진 경로 */
  findPhoto: (id: string) => Promise<string | null>;
  makeFrame: (bytes: Buffer) => Promise<Buffer | null>;
  submit: (o: { key: string; model: ProgramVideoModel; prompt: string; startUrl: string; seconds: number; maxBytes: number; aspectRatio: "9:16" }) => Promise<{ job: VideoJob } | { bytes: Buffer }>;
  check: (o: { key: string; job: VideoJob; maxBytes: number }) => Promise<{ state: "running" } | { state: "done"; bytes: Buffer }>;
  loadExemptIds: () => Promise<Set<string>>;
  /** 메인 사이트 「내 자료함」 색인(2026-11-24). 실패해도 영상 흐름을 막지 않는다 — 없으면(시험) 건너뜀 */
  library?: { add: (recs: Rec[], bytes: number | null) => Promise<void>; remove: (ids: string[]) => Promise<void> };
  newId?: () => string;
  now?: () => number;
};
export type Rec = Omit<VideoItem, "url"> & { job?: VideoJob };
type Result = { status: number; body: Record<string, unknown> };

const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Result => ({ status, body: { error, ...extra } });
const missing = () => fail(404, "영상을 찾지 못했습니다.");
const dirOf = (d: VideoDeps) => `${d.userId}/videos`;
const publicItem = ({ job, ...item }: Rec): VideoItem => { void job; return item; };
const ok = (rec: Rec): Result => ({ status: 200, body: { item: publicItem(rec) } });
const nowOf = (d: VideoDeps) => (d.now ?? Date.now)();

/** 업체 오류 중 우리 문구(code가 있는 것)만 그대로 보여 준다. 그 밖의 원문은 싣지 않는다 */
function known(error: unknown, codes: string[]): string | null {
  const e = error as { code?: unknown; message?: unknown } | null;
  return typeof e?.code === "string" && codes.includes(e.code) && typeof e.message === "string" ? e.message : null;
}

async function readJson<T>(bucket: Bucket, path: string): Promise<T | null> {
  const { data, error } = await bucket.download(path);
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text()) as T;
  } catch {
    return null;
  }
}

async function readRecord(d: VideoDeps, id: unknown): Promise<Rec | null> {
  if (typeof id !== "string" || !UUID.test(id)) return null;
  const rec = await readJson<Rec>(d.bucket, `${dirOf(d)}/${id}.json`);
  return rec ? { ...rec, id } : null;
}

async function writeRecord(d: VideoDeps, rec: Rec): Promise<boolean> {
  const { error } = await d.bucket.upload(`${dirOf(d)}/${rec.id}.json`, Buffer.from(JSON.stringify(rec)), { contentType: "application/json", upsert: true, cacheControl: "0" });
  return !error;
}

async function unlock(d: VideoDeps, id: string): Promise<void> {
  const path = `${dirOf(d)}/active.json`;
  if ((await readJson<{ id: string }>(d.bucket, path))?.id === id) await d.bucket.remove([path]);
}

/** 끝난 상태로 바꾸고 잠금을 푼다 */
async function finish(d: VideoDeps, rec: Rec, state: VideoState, error?: string): Promise<Result> {
  const next: Rec = { ...rec, state, error };
  if (!(await writeRecord(d, next))) return fail(500, "영상 상태를 저장하지 못했습니다. 잠시 뒤 다시 확인해 주세요.");
  await unlock(d, rec.id);
  return ok(next);
}

async function saveMp4(d: VideoDeps, rec: Rec, bytes: Buffer): Promise<boolean> {
  const { error } = await d.bucket.upload(`${dirOf(d)}/${rec.id}.mp4`, bytes, { contentType: "video/mp4", upsert: true });
  if (!error) await libraryAdd(d, [rec], bytes.length);
  return !error;
}

/** 자료함 색인 넣기·빼기 — 실패는 삼킨다(원본은 버킷, 색인은 다음 목록 조회 때 다시 맞춘다) */
async function libraryAdd(d: VideoDeps, recs: Rec[], bytes: number | null = null): Promise<void> {
  if (!d.library || !recs.length) return;
  await d.library.add(recs, bytes).catch(() => undefined);
}
async function libraryRemove(d: VideoDeps, ids: string[]): Promise<void> {
  if (!d.library || !ids.length) return;
  await d.library.remove(ids).catch(() => undefined);
}

export async function startVideo(d: VideoDeps, body: unknown): Promise<Result> {
  const b = (body && typeof body === "object" ? body : {}) as { photoId?: unknown; model?: unknown; seconds?: unknown; motion?: unknown; confirmed?: unknown };
  if (b.confirmed !== true) return fail(400, "예상 금액을 확인해 주세요.");
  const model = findVideoChoice(b.model);
  const seconds = Number(b.seconds);
  if (!model || !model.durations.includes(seconds)) return fail(400, "영상 모델과 길이를 다시 골라 주세요.");
  if (typeof b.photoId !== "string" || !UUID.test(b.photoId)) return fail(400, "갤러리에 저장된 사진을 골라 주세요.");
  const motion = typeof b.motion === "string" ? b.motion.trim() : "";
  if ([...motion].length > MOTION_MAX) return fail(400, `움직임 설명은 ${MOTION_MAX}자 안으로 적어 주세요.`);

  const key = await d.getKey(model.provider);
  if (!key) return fail(400, "고른 영상 모델의 본인 API 키를 「API키등록·플랫폼연동」에서 등록해 주세요.", { needApiKey: true });
  const photo = await d.findPhoto(b.photoId);
  if (!photo?.startsWith(`${d.userId}/`)) return fail(404, "사진을 찾지 못했습니다.");
  const quota = await d.checkQuota(RESERVE_BYTES);
  if (!quota.allowed) return fail(403, quota.message ?? "저장공간이 부족합니다.");

  const id = (d.newId ?? (() => crypto.randomUUID()))();
  const dir = dirOf(d);
  const at = nowOf(d);
  // upsert:false = 먼저 만든 한 요청만 성공한다
  if ((await d.bucket.upload(`${dir}/active.json`, Buffer.from(JSON.stringify({ id, at })), { contentType: "application/json", upsert: false, cacheControl: "0" })).error) {
    return fail(409, "만드는 중인 영상이 있거나 준비하지 못했습니다. 아래 영상 목록을 확인해 주세요.");
  }
  const abort = async (status: number, error: string) => {
    await unlock(d, id);
    await d.bucket.remove([`${dir}/${id}.frame.jpg`]);
    return fail(status, error);
  };

  // 2026-11-23 갤러리 「생성 정보」: 업체로 보낼 프롬프트와 움직임 지시를 기록에 처음부터 남긴다
  const prompt = videoPromptFor(motion);
  let rec: Rec = { id, state: "starting", model: model.id, seconds, createdAt: at, photoId: b.photoId, prompt, ...(motion ? { motion } : {}) };
  let startUrl: string;
  try {
    const got = await d.bucket.download(photo);
    const frame = got.error || !got.data ? null : await d.makeFrame(Buffer.from(await got.data.arrayBuffer()));
    if (!frame) return await abort(500, "첫 장면 사진을 준비하지 못했습니다. 요금은 나가지 않았습니다.");
    const framePath = `${dir}/${id}.frame.jpg`;
    if ((await d.bucket.upload(framePath, frame, { contentType: "image/jpeg", upsert: true })).error) return await abort(500, "첫 장면 사진을 저장하지 못했습니다. 요금은 나가지 않았습니다.");
    const signed = await d.bucket.createSignedUrl(framePath, 60 * 60);
    if (!signed.data?.signedUrl) return await abort(500, "첫 장면 주소를 만들지 못했습니다. 요금은 나가지 않았습니다.");
    startUrl = signed.data.signedUrl;
    if (!(await writeRecord(d, rec))) return await abort(500, "영상 작업을 기록하지 못했습니다. 요금은 나가지 않았습니다.");
  } catch {
    return await abort(500, "영상 준비 중 오류가 났습니다. 요금은 나가지 않았습니다.");
  }

  let out: { job: VideoJob } | { bytes: Buffer };
  try {
    out = await d.submit({ key, model, prompt, startUrl, seconds, maxBytes: MAX_VIDEO_BYTES, aspectRatio: "9:16" });
  } catch (e) {
    const refused = known(e, REFUSED);
    return refused ? finish(d, rec, "failed", refused) : finish(d, rec, "unknown", UNSURE);
  }

  if ("bytes" in out) {
    return (await saveMp4(d, rec, out.bytes)) ? finish(d, rec, "done") : finish(d, rec, "unknown", "영상은 만들어졌지만 저장하지 못했습니다. 업체에서 요금이 나갔을 수 있습니다.");
  }
  rec = { ...rec, state: "running", job: out.job };
  // 작업 번호를 잃으면 찾을 수 없으므로 한 번 더 쓴다(업체 호출은 다시 하지 않음)
  if ((await writeRecord(d, rec)) || (await writeRecord(d, rec))) return ok(rec);
  return fail(500, UNSURE);
}

export async function checkVideo(d: VideoDeps, id: unknown): Promise<Result> {
  const rec = await readRecord(d, id);
  if (!rec) return missing();
  if (rec.state === "starting") return nowOf(d) - rec.createdAt > STALE_MS ? finish(d, rec, "unknown", UNSURE) : ok(rec);
  if (rec.state !== "running" || !rec.job) return ok(rec);
  const provider = findVideoChoice(rec.model)?.provider ?? (rec.job.provider as ProgramVideoModel["provider"]);
  const key = await d.getKey(provider);
  if (!key) return ok({ ...rec, error: "이 영상을 만든 플랫폼의 본인 키가 있어야 결과를 받을 수 있습니다." });
  try {
    const out = await d.check({ key, job: rec.job, maxBytes: MAX_VIDEO_BYTES });
    if (out.state === "running") return ok(rec);
    if (await saveMp4(d, rec, out.bytes)) return finish(d, rec, "done");
    return ok({ ...rec, error: "완성된 영상을 저장하지 못해 잠시 뒤 다시 받습니다." });
  } catch (e) {
    const notMade = known(e, NOT_MADE);
    if (notMade) return finish(d, rec, "failed", notMade);
    return ok({ ...rec, error: known(e, ["key", "quota", "provider", "timeout", "model"]) ?? "상태를 확인하지 못해 잠시 뒤 다시 확인합니다." });
  }
}

/** 회원이 기다리기를 그만둠(업체 작업 취소가 아님) */
export async function forgetVideo(d: VideoDeps, id: unknown): Promise<Result> {
  const rec = await readRecord(d, id);
  if (!rec) return missing();
  if (rec.state !== "running") return ok(rec);
  return finish(d, rec, "unknown", "기다리기를 그만뒀습니다. 업체에서는 계속 만들어지고 요금이 나갈 수 있습니다.");
}

export async function listVideos(d: VideoDeps): Promise<Result> {
  const dir = dirOf(d);
  const { data, error } = await d.bucket.list(dir, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  if (error || !Array.isArray(data)) return fail(500, "영상 목록을 불러오지 못했습니다.");
  const files = data as { name: string; created_at?: string }[];
  const now = nowOf(d);

  let exempt = true; // 확인하지 못하면 지우지 않는다
  try {
    const ids = await d.loadExemptIds();
    exempt = !(ids instanceof Set) || ids.has(d.userId);
  } catch { /* 그대로 둔다 */ }
  const expired = exempt ? [] : files.filter((f) => UUID.test(f.name.slice(0, 36)) && Date.parse(f.created_at ?? "") <= now - RETENTION_MS).map((f) => f.name);
  if (expired.length) {
    await d.bucket.remove(expired.map((name) => `${dir}/${name}`));
    await libraryRemove(d, [...new Set(expired.map((name) => name.slice(0, 36)))]);
  }

  const ids = files
    .filter((f) => !expired.includes(f.name) && f.name.endsWith(".json") && UUID.test(f.name.slice(0, -5)))
    .sort((a, b) => Date.parse(b.created_at ?? "") - Date.parse(a.created_at ?? ""))
    .slice(0, LIST_MAX)
    .map((f) => f.name.slice(0, -5));
  const recs = (await Promise.all(ids.map((id) => readRecord(d, id)))).filter((r): r is Rec => !!r).sort((a, b) => b.createdAt - a.createdAt);

  if (files.some((f) => f.name === "active.json")) {
    const lock = await readJson<{ id: string; at: number }>(d.bucket, `${dir}/active.json`);
    const holder = lock ? await readRecord(d, lock.id) : null;
    const ended = holder && holder.state !== "starting" && holder.state !== "running";
    if (lock && (ended || (!holder && now - lock.at > STALE_MS))) await unlock(d, lock.id);
  }

  // 이번 수정 전에 만든 완성 영상도 자료함에 있게 한다(이미 있으면 그대로 — 중복 무시)
  await libraryAdd(d, recs.filter((r) => r.state === "done"));
  const paths = recs.filter((r) => r.state === "done").map((r) => `${dir}/${r.id}.mp4`);
  const signed = paths.length ? ((await d.bucket.createSignedUrls(paths, 60 * 60)).data ?? []) : [];
  const urlOf = new Map((signed as { path: string; signedUrl: string }[]).map((s) => [s.path, s.signedUrl]));
  return { status: 200, body: { items: recs.map((r) => ({ ...publicItem(r), url: urlOf.get(`${dir}/${r.id}.mp4`) })) } };
}

export async function deleteVideo(d: VideoDeps, id: unknown): Promise<Result> {
  const rec = await readRecord(d, id);
  if (!rec) return missing();
  if (rec.state === "starting" || rec.state === "running") return fail(409, "만드는 중인 영상은 지울 수 없습니다.");
  const base = `${dirOf(d)}/${rec.id}`;
  const { error } = await d.bucket.remove([`${base}.json`, `${base}.mp4`, `${base}.frame.jpg`]);
  if (error) return fail(500, "영상을 지우지 못했습니다.");
  await libraryRemove(d, [rec.id]);
  return { status: 200, body: { ok: true } };
}

const CHOICE_FILE = "video-model.json";

/** 저장한 모델 번호. 고르지 않았거나 고른 모델이 목록에서 빠졌으면 기본 Kling 3.0(DEFAULT_VIDEO_MODEL, 다른 모델로 바꿔 저장 가능), 저장 목록을 확인하지 못하면 던진다 */
export async function readVideoModel(bucket: Bucket, userId: string): Promise<string | null> {
  const dir = `${userId}/settings`;
  const { data, error } = await bucket.list(dir, { limit: 100 });
  if (error || !Array.isArray(data)) throw new Error("VIDEO_CHOICE_UNREADABLE");
  // 고르지 않았거나 고른 모델이 목록에서 빠졌으면 기본 Kling 3.0(2026-11-25 주인님) — 화면에서 다른 모델로 바꿀 수 있음
  if (!(data as { name: string }[]).some((f) => f.name === CHOICE_FILE)) return DEFAULT_VIDEO_MODEL;
  const saved = await readJson<{ model?: string }>(bucket, `${dir}/${CHOICE_FILE}`);
  if (!saved) throw new Error("VIDEO_CHOICE_UNREADABLE");
  return findVideoChoice(saved.model)?.id ?? DEFAULT_VIDEO_MODEL;
}

export async function saveVideoModel(bucket: Bucket, userId: string, id: unknown): Promise<string | null> {
  const model = findVideoChoice(id);
  if (!model) return null;
  const { error } = await bucket.upload(`${userId}/settings/${CHOICE_FILE}`, Buffer.from(JSON.stringify({ model: model.id })), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error("VIDEO_CHOICE_UNSAVED");
  return model.id;
}
