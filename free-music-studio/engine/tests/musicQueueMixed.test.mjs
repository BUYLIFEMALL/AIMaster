// ENGINE-MUSIC-QUEUE-MIXED-REGRESSION(Master msg_41da43901a55) — 0.9.1이 저장한 모양의 기존 대기열(음악 + 그림 섞임)을
// 78dfe39bb 엔진(그림 모델 동작 규칙 반영)으로 읽었을 때 음악이 그대로 이어지는지. 엔진 main.mjs와 같은 구성:
// 기존 queue.json + 새 그림 사이트 queue-scoped.json(failClosed·validate·scopeRecords)을 sharedTurn으로 묶고,
// 그림 작업은 실제 createImageArt().run(그래픽카드·모델·실행 파일 없이 첫 줄에서 실패), 음악 작업은 모의 실행.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createQueue, sharedTurn } from "../src/queue.mjs";
import { V2_PROMPT_PLACEHOLDER, createImageArt, isScopedArtJob } from "../src/imageArt.mjs";

const SITE = "https://free-image-studio.buylife.xyz";
const NV16 = { platform: "win32", arch: "x64", gpuVendor: "NVIDIA", gpu: "RTX 4080", vramGb: 16, ramGb: 32, freeGb: 500 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = () => mkdtemp(path.join(os.tmpdir(), "fms-mixq-"));
const clean = (d) => rm(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
async function until(fn, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await sleep(10);
  }
  return false;
}
const at = (n) => new Date(Date.UTC(2026, 10, 28, 1, 0, n)).toISOString();

/** 0.9.1 엔진이 저장하는 모양 그대로의 작업 기록(queue.mjs add() 칸) */
const rec = (id, over) => ({ id, engine: "acestep", license: "commercial", track: { id: randomUUID() }, stage: "대기 중", recorded: false, status: "queued", ...over });
const music = (id, n, over = {}) => rec(id, { kind: "text2music", title: `곡 ${id}`, task: { prompt: "k-pop ballad", lyrics: "[Verse]\n가사", duration: 30 }, createdAt: at(n), ...over });

/** 엔진 한 벌(main.mjs와 같은 묶음). saveFail.on이면 기존 queue.json 저장이 실패한다 */
async function engine(dir, { saveFail = { on: false, failed: 0 }, hold = {} } = {}) {
  const files = { queue: path.join(dir, "queue.json"), scoped: path.join(dir, "queue-scoped.json") };
  const art = createImageArt({ dataDir: () => path.join(dir, "heavy"), getSystem: async () => NV16 });
  const ran = [];
  const run = async (job, signal, stage) => {
    ran.push(job.id);
    if (hold[job.id]) await hold[job.id]; // 시험이 놓아 줄 때까지 이 작업을 붙잡음
    if (job.kind === "art") return art.run(job, signal, stage); // 실제 78dfe39bb 그림 실행(첫 줄에서 실패하는 기록만 넣음)
    return { seconds: 0 }; // 음악은 모의
  };
  let scopedQueue;
  const queue = createQueue({
    file: files.queue,
    run,
    canRun: (job) => sharedTurn(job, scopedQueue),
    onFinished: () => void scopedQueue.pump(),
    onQueuedCancel: () => void scopedQueue.pump(),
    retryDelays: [20, 20, 20],
    writeFileImpl: async (p, d) => {
      if (saveFail.on) {
        saveFail.failed = (saveFail.failed || 0) + 1;
        throw Object.assign(new Error("EBUSY 모의 저장 실패"), { code: "EBUSY" });
      }
      return writeFile(p, d);
    },
  });
  scopedQueue = createQueue({
    file: files.scoped,
    failClosed: true,
    validate: isScopedArtJob,
    scopeRecords: true,
    retryDelays: [20, 20, 20], // 윈도우에서 시험이 파일을 읽는 순간 이름 바꾸기가 EPERM으로 막히면 기본 5초 뒤 재시도라 확인 대기(5초)를 넘김
    run,
    canRun: (job) => sharedTurn(job, queue),
    onFinished: () => void queue.pump(),
    onQueuedCancel: () => {
      void queue.pump();
      void scopedQueue.pump();
    },
  });
  await queue.load();
  await scopedQueue.load();
  return { files, queue, scopedQueue, ran };
}

const status = (q, id) => q.get(id)?.status;

test("0.9.1 혼합 기존 대기열: 음악은 접수 순서대로, 그림 한 건 실패 뒤에도 다음 음악 진행, 멈춘 범위 그림은 음악을 막지 않고 재개 뒤 그 건만 실패", async () => {
  const dir = await tmp();
  try {
    // 기존 queue.json(0.9.1 모양): 완료·진행 중(→중단됨)·대기 음악 3곡·한글만 쓴 기존 그림 1건이 섞임
    const legacy = [
      music("m-done", 0, { status: "done", stage: "완료", finishedAt: at(1), recorded: true }),
      music("m-run", 1, { status: "running", stage: "만드는 중", startedAt: at(2) }),
      music("m1", 10),
      rec("a1", { kind: "art", title: "앨범 그림", task: { prompt: "한글로만 쓴 그림 설명" }, createdAt: at(11) }),
      music("m2", 12),
      music("m3", 14, { kind: "cover", fields: { audio_cover_strength: "0.5" } }),
    ];
    await writeFile(path.join(dir, "queue.json"), JSON.stringify({ jobs: legacy }, null, 2));
    // 새 그림 사이트 대기열: 새 엔진이 저장한 새 계열 그림(이 엔진에 없는 판) 1건 — 음악 m2보다 먼저 접수
    const scopedJob = {
      id: "s1",
      kind: "art",
      engine: "acestep",
      license: "commercial",
      title: "새 그림",
      track: { id: "t-s1" },
      site: SITE,
      scope: "scope-a",
      clientRequestId: "req-mixed-0001",
      digest: "a".repeat(64),
      task: { prompt: V2_PROMPT_PLACEHOLDER, promptV2: "a red apple on a wooden table", variantKey: "future-model:q9" },
      status: "queued",
      stage: "대기 중",
      createdAt: at(11.5),
      recorded: false,
    };
    await writeFile(path.join(dir, "queue-scoped.json"), JSON.stringify({ jobs: [scopedJob] }, null, 2));

    const e = await engine(dir);
    assert.equal(status(e.queue, "m-run"), "interrupted", "켜기 전 진행 중이던 곡은 중단됨");
    assert.equal(status(e.queue, "m-done"), "done");
    // 새 그림 사이트 범위를 먼저 멈춘다 — 멈춘 그림은 음악 차례를 막지 않아야 한다
    await e.scopedQueue.setPaused(SITE, "scope-a", true);
    void e.queue.pump();
    void e.scopedQueue.pump();

    assert.ok(await until(() => status(e.queue, "m3") === "done"), "음악 세 곡이 모두 끝나야 함");
    assert.deepEqual(e.ran, ["m1", "a1", "m2", "m3"], "접수 순서대로(멈춘 s1은 건너뜀)");
    assert.equal(status(e.queue, "a1"), "failed");
    assert.match(e.queue.get("a1").error, /영어로 3단어/, "기존 그림은 그 건만 실패");
    assert.equal(status(e.scopedQueue, "s1"), "queued", "멈춘 범위 그림은 그대로 대기");

    // 재개하면 s1만 실행되고, 이 엔진에 없는 판이라 그 건만 실패
    await e.scopedQueue.setPaused(SITE, "scope-a", false);
    void e.scopedQueue.pump();
    assert.ok(await until(() => status(e.scopedQueue, "s1") === "failed"));
    assert.match(e.scopedQueue.get("s1").error, /이 엔진에 없는 그림 모델입니다/);
    assert.deepEqual(e.ran, ["m1", "a1", "m2", "m3", "s1"], "음악을 다시 만들지 않음");

    // 두 파일 모두 최종 상태로 저장(기존 queue.json은 예전 모양 { jobs }만)
    assert.ok(
      await until(async () => {
        const q = JSON.parse(await readFile(path.join(dir, "queue.json"), "utf8"));
        const s = JSON.parse(await readFile(path.join(dir, "queue-scoped.json"), "utf8"));
        const qs = Object.fromEntries(q.jobs.map((j) => [j.id, j.status]));
        return Object.keys(q).join() === "jobs" && qs.m1 === "done" && qs.m2 === "done" && qs.m3 === "done" && qs.a1 === "failed" && qs["m-run"] === "interrupted" && s.jobs[0].status === "failed";
      }),
      "파일 저장 결과",
    );
  } finally {
    await clean(dir);
  }
});

test("혼합 대기열 저장 실패 복구: 음악 완료 저장이 잠시 실패해도 엔진·차례 유지, 같은 곡을 다시 만들지 않고 다음 음악·그림 진행", async () => {
  const dir = await tmp();
  try {
    const legacy = [music("m1", 10), rec("a1", { kind: "art", title: "앨범 그림", task: { prompt: "한글로만 쓴 그림 설명" }, createdAt: at(11) }), music("m2", 12)];
    await writeFile(path.join(dir, "queue.json"), JSON.stringify({ jobs: legacy }, null, 2));
    const saveFail = { on: false, failed: 0 };
    let release;
    const hold = { m1: new Promise((r) => (release = r)) };
    const e = await engine(dir, { saveFail, hold });
    void e.queue.pump();
    // m1이 실행 중(시작 저장은 이미 끝남)일 때 저장 실패를 켜고 m1을 놓아 준다 → m1 완료 저장이 실패해 재시도
    assert.ok(await until(() => e.ran.includes("m1") && status(e.queue, "m1") === "running"));
    saveFail.on = true;
    release();
    assert.ok(await until(() => saveFail.failed >= 2), "완료 저장이 실제로 두 번 이상 실패해야 함");
    assert.equal(e.ran.filter((x) => x === "m1").length, 1, "실패 중에도 m1을 다시 만들지 않음");
    saveFail.on = false;
    assert.ok(await until(() => status(e.queue, "m2") === "done"), "저장이 돌아오면 다음 곡까지 진행");
    assert.equal(e.ran.filter((x) => x === "m1").length, 1, "m1을 다시 만들지 않음");
    assert.deepEqual(e.ran, ["m1", "a1", "m2"], "접수 순서 유지");
    assert.equal(status(e.queue, "m1"), "done");
    assert.equal(status(e.queue, "a1"), "failed");
    assert.ok(
      await until(async () => {
        const q = JSON.parse(await readFile(path.join(dir, "queue.json"), "utf8"));
        const qs = Object.fromEntries(q.jobs.map((j) => [j.id, j.status]));
        return qs.m1 === "done" && qs.a1 === "failed" && qs.m2 === "done";
      }),
      "재시도 뒤 파일에도 완료 기록",
    );
  } finally {
    await clean(dir);
  }
});
