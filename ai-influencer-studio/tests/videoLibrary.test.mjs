// AI 영상 → 「내 자료함」(member_assets) 색인과 영상 합치기 바로 보내기 — 2026-11-24, CC-SNS-01, 영상 담당 요청.
// 업체·저장소·DB는 가짜. 실제 생성·과금·DB 쓰기 0. ★ 알 수 없는 것: 운영 member_assets에 실제로 들어가는지, 영상 스튜디오 /edit?asset= 실제 열림(그쪽 배포 뒤).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const L = await import("../src/lib/video/videoLibrary.ts");
const V = await import("../src/lib/video/aiVideo.ts");
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const U = "11111111-1111-1111-1111-111111111111";
const PHOTO = "22222222-2222-2222-2222-222222222222";
const ID = "33333333-3333-3333-3333-333333333333";
const DAY = 86_400_000;
const NOW = Date.parse("2026-11-24T03:00:00Z");
const MP4 = Buffer.alloc(2000, 7);
const JOB = { provider: "fal", model: "fal-ai/kling-video/o3/standard/image-to-video", id: "job-1", withEnd: false, startedAt: "x" };

function setup({ libraryFails = false } = {}) {
  const files = new Map([[`${U}/history/${PHOTO}.jpg`, { bytes: Buffer.from("photo"), at: NOW }]]);
  let clock = NOW;
  const lib = { added: [], removed: [] };
  const bucket = {
    upload: async (path, bytes, o) => { if (!o?.upsert && files.has(path)) return { error: { message: "exists" } }; files.set(path, { bytes: Buffer.from(bytes), at: files.get(path)?.at ?? clock }); return { error: null }; },
    download: async (path) => (files.has(path) ? { data: new Blob([files.get(path).bytes]), error: null } : { data: null, error: { message: "x" } }),
    remove: async (paths) => { for (const p of paths) files.delete(p); return { error: null }; },
    list: async (dir) => ({ data: [...files].filter(([p]) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes("/")).map(([p, f]) => ({ name: p.slice(dir.length + 1), created_at: new Date(f.at).toISOString() })), error: null }),
    createSignedUrl: async (path) => ({ data: { signedUrl: `https://store/${path}` }, error: null }),
    createSignedUrls: async (paths) => ({ data: paths.map((path) => ({ path, signedUrl: `https://store/${path}` })), error: null }),
  };
  const deps = {
    bucket, userId: U,
    getKey: async () => "KEY", checkQuota: async () => ({ allowed: true, message: null }),
    findPhoto: async (id) => (id === PHOTO ? `${U}/history/${PHOTO}.jpg` : null),
    makeFrame: async () => Buffer.from("frame"),
    submit: async () => ({ job: JOB }), check: async () => ({ state: "done", bytes: MP4 }),
    loadExemptIds: async () => new Set(),
    library: {
      add: async (recs, bytes) => { if (libraryFails) throw new Error("db down"); lib.added.push({ ids: recs.map((r) => r.id), bytes }); },
      remove: async (ids) => { if (libraryFails) throw new Error("db down"); lib.removed.push(ids); },
    },
    newId: () => ID, now: () => clock,
  };
  return { deps, lib, files, advance: (ms) => { clock += ms; } };
}
const made = async (s) => {
  assert.equal((await V.startVideo(s.deps, { photoId: PHOTO, model: JOB.model, seconds: 5, motion: "살짝 미소", confirmed: true })).status, 200);
  return V.checkVideo(s.deps, ID);
};

test("자료 번호·합치기 주소: 영상 번호만 aif_videos:<번호>:0, 주소에는 번호만(서명 주소 없음)", () => {
  assert.equal(L.videoAssetRef(ID), `aif_videos:${ID}:0`);
  assert.equal(L.videoAssetRef("../x"), null); assert.equal(L.videoAssetRef(undefined), null);
  assert.equal(L.videoMergeHref("https://ai-video-studio.buylife.xyz/edit", ID), `https://ai-video-studio.buylife.xyz/edit?asset=aif_videos%3A${ID}%3A0`);
  assert.equal(L.videoMergeHref("https://ai-video-studio.buylife.xyz/edit", undefined), "https://ai-video-studio.buylife.xyz/edit");
});

test("자료함 줄: 경로 첫 폴더 = 회원 번호, 버킷 aif-history, 종류 video, 길이·크기·모델, 잘못된 번호는 null", () => {
  const row = L.videoAssetRow(U, { id: ID, model: JOB.model, seconds: 5, createdAt: NOW, motion: "살짝 미소" }, { bytes: 2000, modelName: "Kling O3" });
  assert.deepEqual({ ...row, meta: undefined }, { user_id: U, source_slug: "ai-influencer-studio", kind: "video", title: "AI 인플루언서 영상 · 살짝 미소", bucket: "aif-history",
    path: `${U}/videos/${ID}.mp4`, source_table: "aif_videos", source_id: ID, source_index: 0, duration_s: 5, bytes: 2000, meta: undefined, created_at: new Date(NOW).toISOString() });
  assert.deepEqual(row.meta, { model: JOB.model, motion: "살짝 미소" });
  assert.equal(L.videoAssetRow("x", { id: ID, model: "m", seconds: 5, createdAt: NOW }), null);
  assert.equal(L.videoAssetRow(U, { id: "x", model: "m", seconds: 5, createdAt: NOW }), null);
});

test("흐름: 완성 때 등록(크기 함께) → 목록에서 완성 영상 다시 등록(중복은 DB가 무시) → 지우면 색인도 삭제", async () => {
  const s = setup();
  const done = await made(s);
  assert.equal(done.body.item.state, "done");
  assert.deepEqual(s.lib.added, [{ ids: [ID], bytes: MP4.length }]);
  assert.equal((await V.listVideos(s.deps)).status, 200);
  assert.deepEqual(s.lib.added.at(-1), { ids: [ID], bytes: null });
  assert.equal((await V.deleteVideo(s.deps, ID)).status, 200);
  assert.deepEqual(s.lib.removed, [[ID]]);
});

test("30일 정리: 지난 영상 파일과 함께 색인도 삭제(예외 회원은 둘 다 그대로)", async () => {
  const s = setup();
  await made(s);
  s.advance(31 * DAY);
  await V.listVideos(s.deps);
  assert.deepEqual(s.lib.removed, [[ID]]);
  assert.equal(s.files.has(`${U}/videos/${ID}.mp4`), false);

  const e = setup();
  e.deps.loadExemptIds = async () => new Set([U]);
  await made(e);
  e.advance(31 * DAY);
  await V.listVideos(e.deps);
  assert.deepEqual(e.lib.removed, []);
  assert.equal(e.files.has(`${U}/videos/${ID}.mp4`), true);
});

test("자료함이 실패해도 영상 만들기·목록·지우기는 그대로 된다", async () => {
  const s = setup({ libraryFails: true });
  assert.equal((await made(s)).body.item.state, "done");
  assert.equal((await V.listVideos(s.deps)).status, 200);
  assert.equal((await V.deleteVideo(s.deps, ID)).status, 200);
});

test("연결: 서버 키로 member_assets에 묶어 넣고(중복 무시) 본인 줄만 지움, 화면은 영상 번호를 넘겨 ?asset= 주소로 연다", () => {
  const route = read("src/app/api/video-ai/route.ts");
  assert.match(route, /const upsert = \(batch: VideoAssetRow\[\]\) => admin\.from\("member_assets"\)\.upsert\(batch,\s*\{\s*onConflict: "source_table,source_id,source_index",\s*ignoreDuplicates: true,\s*\}\)/);
  assert.match(route, /const \{ error \} = await upsert\(rows\);/);
  assert.match(route, /\.from\("member_assets"\)\.delete\(\)\.eq\("user_id", userId\)\.eq\("source_table", VIDEO_SOURCE_TABLE\)\.in\("source_id", ids\)/);
  assert.match(read("src/components/AiVideoMaker.tsx"), /onVideo\(new Blob\(\[await res\.arrayBuffer\(\)\], \{ type: "video\/mp4" \}\), item\.id\)/);
  const panel = read("src/components/ShortsPublishPanel.tsx");
  assert.match(panel, /window\.open\(videoMergeHref\(VIDEO_MERGE_URL, video\.aiId\), "_blank", "noopener,noreferrer"\)/);
  assert.match(panel, /data-video-merge href=\{video\.url\} download=/, "내려받기는 대체용으로 그대로");
});
