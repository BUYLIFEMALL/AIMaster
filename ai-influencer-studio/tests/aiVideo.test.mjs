// AI 영상 생성·저장 시험(업체·저장소는 가짜) — 2026-11-23, CC-SNS-01, 주인님 「영상 스튜디오의 영상 모델을 영상 박스에 연결」.
// 실제 생성·과금 0. ★ 이 시험으로 알 수 없는 것: 업체의 실제 응답, 실사 인물 사진 허용 여부, 실제 요금.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const load = (p) => import(`../src/lib/${p}.ts`).catch(() => ({}));
const { VIDEO_CHOICES, checkVideo, deleteVideo, forgetVideo, listVideos, readVideoModel, saveVideoModel, startVideo, videoCost } = await load("video/aiVideo");
const { makeVideoFrame } = await load("video/videoFrame");

const U = "11111111-1111-1111-1111-111111111111";
const OTHER = "99999999-9999-9999-9999-999999999999";
const PHOTO = "22222222-2222-2222-2222-222222222222";
const ID = "33333333-3333-3333-3333-333333333333";
const ID2 = "44444444-4444-4444-4444-444444444444";
const DAY = 86_400_000;
const NOW = Date.parse("2026-11-23T03:00:00Z");
const MP4 = Buffer.alloc(2000, 7);
const JOB = { provider: "fal", model: "fal-ai/kling-video/o3/standard/image-to-video", id: "job-12345", withEnd: false, startedAt: "x" };
const INPUT = { photoId: PHOTO, model: JOB.model, seconds: 5, motion: "머리카락이 바람에 살짝", confirmed: true };
const providerError = (code) => Object.assign(new Error(`업체 안내 ${code}`), { code, status: 422 });

function setup(over = {}) {
  const files = new Map([[`${U}/history/${PHOTO}.jpg`, { bytes: Buffer.from("photo"), at: NOW }]]);
  const calls = { submit: [], check: 0, keys: [] };
  let clock = NOW;
  const bucket = {
    upload: async (path, bytes, o) => {
      if (over.failUpload?.(path)) return { error: { message: "x" } };
      if (!o?.upsert && files.has(path)) return { error: { message: "exists" } };
      files.set(path, { bytes: Buffer.from(bytes), at: files.get(path)?.at ?? clock });
      return { error: null };
    },
    download: async (path) => (files.has(path) ? { data: new Blob([files.get(path).bytes]), error: null } : { data: null, error: { message: "x" } }),
    remove: async (paths) => { for (const p of paths) files.delete(p); return { error: null }; },
    list: async (dir) => ({
      data: [...files].filter(([p]) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes("/")).map(([p, f]) => ({ name: p.slice(dir.length + 1), created_at: new Date(f.at).toISOString() })),
      error: null,
    }),
    createSignedUrl: async (path) => ({ data: { signedUrl: `https://store/${path}` }, error: null }),
    createSignedUrls: async (paths) => ({ data: paths.map((path) => ({ path, signedUrl: `https://store/${path}` })), error: null }),
  };
  const ids = [ID, ID2];
  const deps = {
    bucket,
    userId: U,
    getKey: async (provider) => { calls.keys.push(provider); return "key" in over ? over.key : "KEY-SECRET"; },
    checkQuota: async () => over.quota ?? { allowed: true, message: null },
    findPhoto: async (id) => (id === PHOTO ? over.photoPath ?? `${U}/history/${PHOTO}.jpg` : null),
    makeFrame: async () => ("frame" in over ? over.frame : Buffer.from("frame")),
    submit: async (o) => { calls.submit.push(o); return over.submit ? over.submit(o) : { job: JOB }; },
    check: async () => { calls.check++; return over.check ? over.check() : { state: "done", bytes: MP4 }; },
    loadExemptIds: over.loadExemptIds ?? (async () => new Set()),
    newId: () => ids.shift(),
    now: () => clock,
  };
  const record = (id = ID) => JSON.parse(files.get(`${U}/videos/${id}.json`).bytes.toString());
  const locked = () => files.has(`${U}/videos/active.json`);
  return { deps, files, calls, record, locked, tick: (ms) => { clock += ms; } };
}

test("종료된 모델은 고를 수 없고, 나머지 세 회사 모델은 있다", () => {
  const ids = VIDEO_CHOICES.map((m) => m.id);
  assert.equal(ids.some((id) => id.includes("seedance/v1.5")), false);
  assert.deepEqual([...new Set(VIDEO_CHOICES.map((m) => m.provider))].sort(), ["fal", "gemini", "replicate"]);
});

// 2026-11-23 주인님 「영상 비교 시험해」 — 실사 인물 비교 후보(레퍼런스 docs/HANDOFF_20261123_VIDEO_REALISM_MODELS.md)를 고를 수 있게
// 주인님 「그렇게 진행해」(같은 날): 실사 인물을 거절하는 Seedance 2.0은 빼고, 비교 시험 1위 Kling 3.0을 맨 위에 추천으로
test("Kling 3.0 Standard가 맨 위 추천, MiniMax H3 있음, Seedance 2.0·종료된 fal Veo는 없다", () => {
  const ids = VIDEO_CHOICES.map((m) => m.id);
  assert.equal(ids[0], "fal-ai/kling-video/v3/standard/image-to-video");
  assert.match(VIDEO_CHOICES[0].note, /^추천/);
  assert.ok(ids.includes("minimax/h3/image-to-video"));
  assert.equal(ids.includes("bytedance/seedance-2.0/image-to-video"), false);
  assert.equal(ids.includes("fal-ai/veo3.1/image-to-video"), false);
  assert.equal(videoCost("minimax/h3/image-to-video", 5), 0.3);
});

test("Kling O3 5초는 2026-11-23 확인한 단가로 계산한다", () => {
  assert.equal(videoCost(JOB.model, 5), 0.42);
});

test("금액을 확인하지 않으면 키도 읽지 않는다", async () => {
  const t = setup();
  assert.equal((await startVideo(t.deps, { ...INPUT, confirmed: false })).status, 400);
  assert.deepEqual([t.calls.keys.length, t.calls.submit.length], [0, 0]);
});

test("목록 밖 모델·길이는 부르지 않는다", async () => {
  for (const bad of [{ model: "fal-ai/bytedance/seedance/v1.5/pro/image-to-video" }, { seconds: 60 }, { photoId: "../x" }, { motion: "가".repeat(301) }]) {
    const t = setup();
    assert.equal((await startVideo(t.deps, { ...INPUT, ...bad })).status, 400);
    assert.equal(t.calls.submit.length, 0);
  }
});

test("고른 회사의 본인 키가 없으면 다른 키로 대신하지 않는다", async () => {
  const t = setup({ key: null });
  assert.equal((await startVideo(t.deps, INPUT)).body.needApiKey, true);
  assert.deepEqual(t.calls.keys, ["fal"]);
  assert.equal(t.calls.submit.length, 0);
});

test("남의 사진 경로는 쓰지 않는다", async () => {
  const t = setup({ photoPath: `${OTHER}/history/${PHOTO}.jpg` });
  assert.equal((await startVideo(t.deps, INPUT)).status, 404);
  assert.equal(t.calls.submit.length, 0);
});

test("저장공간이 모자라면 요금이 나가기 전에 멈춘다", async () => {
  const t = setup({ quota: { allowed: false, message: "저장공간이 부족합니다." } });
  assert.equal((await startVideo(t.deps, INPUT)).status, 403);
  assert.equal(t.calls.submit.length, 0);
});

test("기록을 남기지 못하면 업체에 보내지 않고 잠금을 푼다", async () => {
  const t = setup({ failUpload: (p) => p.endsWith(`${ID}.json`) });
  assert.equal((await startVideo(t.deps, INPUT)).status, 500);
  assert.equal(t.calls.submit.length, 0);
  assert.equal(t.locked(), false);
});

test("첫 장면 사진을 못 만들면 보내지 않고 잠금을 푼다", async () => {
  const t = setup({ frame: null });
  assert.ok((await startVideo(t.deps, INPUT)).status >= 400);
  assert.equal(t.calls.submit.length, 0);
  assert.equal(t.locked(), false);
});

test("정상 접수: 세로로 한 번, 작업 번호 저장, 키는 저장하지 않음", async () => {
  const t = setup();
  assert.equal((await startVideo(t.deps, INPUT)).status, 200);
  assert.equal(t.calls.submit.length, 1);
  const sent = t.calls.submit[0];
  assert.equal(sent.aspectRatio, "9:16");
  assert.equal(sent.seconds, 5);
  assert.match(sent.prompt, /머리카락이 바람에 살짝/);
  assert.equal(t.record().state, "running");
  assert.equal(t.record().job.id, JOB.id);
  assert.equal(JSON.stringify(t.record()).includes("KEY-SECRET"), false);
});

// 2026-11-23 주인님 「완성한 AI 영상도 작업 갤러리에서 캐릭터별로」 — 어떤 사진으로 만들었는지 남겨 갤러리가 페르소나로 묶는다
test("만든 영상 기록과 목록에 원본 사진 id가 남는다", async () => {
  const t = setup();
  assert.equal((await startVideo(t.deps, INPUT)).status, 200);
  assert.equal(t.record().photoId, PHOTO);
  const list = await listVideos(t.deps);
  assert.equal(list.body.items[0].photoId, PHOTO);
});

// 2026-11-23 주인님 「사용된 생성 모델과 프롬프트를 확인할수 있도록」
test("영상 기록에 업체로 보낸 프롬프트와 움직임 지시가 남는다", async () => {
  const t = setup();
  assert.equal((await startVideo(t.deps, INPUT)).status, 200);
  assert.equal(t.record().prompt, t.calls.submit[0].prompt);
  assert.equal(t.record().motion, INPUT.motion);
  assert.equal((await listVideos(t.deps)).body.items[0].prompt, t.calls.submit[0].prompt);
});

test("만드는 중에는 두 번째 요청을 받지 않는다", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  assert.equal((await startVideo(t.deps, INPUT)).status, 409);
  assert.equal(t.calls.submit.length, 1);
});

test("동시에 눌러도 업체에는 한 번", async () => {
  const t = setup();
  await Promise.all([startVideo(t.deps, INPUT), startVideo(t.deps, INPUT)]);
  assert.equal(t.calls.submit.length, 1);
});

test("확실한 거절은 실패로 남기고 잠금을 푼다", async () => {
  const t = setup({ submit: () => { throw providerError("input"); } });
  await startVideo(t.deps, INPUT);
  assert.equal(t.record().state, "failed");
  assert.equal(t.locked(), false);
});

test("접수됐는지 모르면 unknown으로 남기고 다시 보내지 않는다", async () => {
  for (const error of [providerError("timeout"), providerError("provider"), new Error("socket KEY-SECRET")]) {
    const t = setup({ submit: () => { throw error; } });
    const r = await startVideo(t.deps, INPUT);
    assert.equal(t.record().state, "unknown");
    assert.equal(t.calls.submit.length, 1);
    assert.equal(JSON.stringify([r, t.record()]).includes("KEY-SECRET"), false);
  }
});

test("바로 완성돼 돌아오면 바로 저장한다", async () => {
  const t = setup({ submit: () => ({ bytes: MP4 }) });
  await startVideo(t.deps, INPUT);
  assert.equal(t.record().state, "done");
  assert.ok(t.files.has(`${U}/videos/${ID}.mp4`));
  assert.equal(t.locked(), false);
});

test("상태 확인으로 완성되면 저장하고 잠금을 푼다", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  await checkVideo(t.deps, ID);
  assert.equal(t.record().state, "done");
  assert.equal(t.locked(), false);
  assert.equal(t.calls.submit.length, 1);
});

test("확인 중 일시 오류는 계속 만드는 중", async () => {
  const t = setup({ check: () => { throw providerError("provider"); } });
  await startVideo(t.deps, INPUT);
  await checkVideo(t.deps, ID);
  assert.equal(t.record().state, "running");
  assert.equal(t.locked(), true);
});

test("업체가 만들지 못했다고 답하면 실패", async () => {
  const t = setup({ check: () => { throw providerError("input"); } });
  await startVideo(t.deps, INPUT);
  await checkVideo(t.deps, ID);
  assert.equal(t.record().state, "failed");
  assert.equal(t.locked(), false);
});

test("완성본 저장이 실패하면 다음 확인 때 다시 받는다(다시 만들지 않음)", async () => {
  let fail = true;
  const t = setup({ failUpload: (p) => fail && p.endsWith(".mp4") });
  await startVideo(t.deps, INPUT);
  await checkVideo(t.deps, ID);
  assert.equal(t.record().state, "running");
  fail = false;
  await checkVideo(t.deps, ID);
  assert.equal(t.record().state, "done");
  assert.equal(t.calls.submit.length, 1);
});

test("접수 중 서버가 꺼졌으면 6분 뒤 unknown", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  const path = `${U}/videos/${ID}.json`;
  t.files.set(path, { bytes: Buffer.from(JSON.stringify({ ...t.record(), state: "starting", job: undefined })), at: NOW });
  t.tick(7 * 60_000);
  await checkVideo(t.deps, ID);
  assert.equal(t.record().state, "unknown");
  assert.equal(t.locked(), false);
});

test("회원이 기다리기를 그만두면 잠금만 푼다", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  await forgetVideo(t.deps, ID);
  assert.equal(t.record().state, "unknown");
  assert.equal(t.locked(), false);
});

test("기록 없이 남은 잠금은 6분 뒤 목록에서 풀린다", async () => {
  const t = setup();
  t.files.set(`${U}/videos/active.json`, { bytes: Buffer.from(JSON.stringify({ id: ID, at: NOW })), at: NOW });
  t.tick(7 * 60_000);
  await listVideos(t.deps);
  assert.equal(t.locked(), false);
});

test("목록은 완성 영상 주소만 주고 업체 작업 정보는 주지 않는다", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  await checkVideo(t.deps, ID);
  const [item] = (await listVideos(t.deps)).body.items;
  assert.match(item.url, /\.mp4$/);
  assert.equal("job" in item, false);
});

test("일반 회원은 30일이 지난 영상이 지워진다", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  await checkVideo(t.deps, ID);
  t.tick(31 * DAY);
  assert.deepEqual((await listVideos(t.deps)).body.items, []);
  assert.equal(t.files.has(`${U}/videos/${ID}.mp4`), false);
});

test("보관 예외 회원·예외 확인 실패는 지우지 않는다", async () => {
  for (const loadExemptIds of [async () => new Set([U]), async () => { throw new Error("x"); }]) {
    const t = setup({ loadExemptIds });
    await startVideo(t.deps, INPUT);
    await checkVideo(t.deps, ID);
    t.tick(31 * DAY);
    await listVideos(t.deps);
    assert.equal(t.files.has(`${U}/videos/${ID}.mp4`), true);
  }
});

test("만드는 중에는 삭제 거절, 끝나면 본인 파일 삭제", async () => {
  const t = setup();
  await startVideo(t.deps, INPUT);
  assert.equal((await deleteVideo(t.deps, ID)).status, 409);
  await checkVideo(t.deps, ID);
  assert.equal((await deleteVideo(t.deps, ID)).status, 200);
  assert.equal([...t.files.keys()].some((p) => p.includes(`/videos/${ID}`)), false);
});

test("번호 모양이 아니면 어떤 파일도 건드리지 않는다", async () => {
  const t = setup();
  for (const fn of [checkVideo, forgetVideo, deleteVideo]) assert.equal((await fn(t.deps, `../history/${PHOTO}`)).status, 404);
  assert.equal(t.files.size, 1);
});

test("고른 모델 저장 → 읽기, 목록 밖은 거절", async () => {
  const { deps } = setup();
  assert.equal(await saveVideoModel(deps.bucket, U, "없는-모델"), null);
  await saveVideoModel(deps.bucket, U, JOB.model);
  assert.equal(await readVideoModel(deps.bucket, U), JOB.model);
  // 2026-11-25 주인님 「기본 Kling 3.0, 다른 모델도 선택」: 고르지 않은 회원은 Kling 3.0
  assert.equal(await readVideoModel(deps.bucket, OTHER), "fal-ai/kling-video/v3/standard/image-to-video");
});

test("기본 영상 모델은 Kling 3.0이고 목록 맨 앞, 다른 모델도 고를 수 있다", async () => {
  const { DEFAULT_VIDEO_MODEL } = await load("video/videoChoices");
  assert.equal(DEFAULT_VIDEO_MODEL, "fal-ai/kling-video/v3/standard/image-to-video");
  assert.equal(VIDEO_CHOICES[0].id, DEFAULT_VIDEO_MODEL);
  assert.ok(VIDEO_CHOICES.length > 1);
  const { deps } = setup();
  const other = VIDEO_CHOICES.find((m) => m.id !== DEFAULT_VIDEO_MODEL).id;
  assert.equal(await saveVideoModel(deps.bucket, U, other), other);
  assert.equal(await readVideoModel(deps.bucket, U), other);
});

test("첫 장면은 1080×1920 JPEG", async () => {
  const { default: sharp } = await import("sharp");
  const photo = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#c88" } }).png().toBuffer();
  const meta = await sharp(await makeVideoFrame(photo)).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [1080, 1920, "jpeg"]);
});
