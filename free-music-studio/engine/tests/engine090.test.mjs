// 엔진 0.9.0 — 새 그림 사이트 범위 4건 모의 시험(설계 docs/PLAN_20261127_ENGINE090_DESIGN_MEMO.md 1~4)
//  1) POST /queue queued 칸  2) GET /queue/by-request/<번호>  3) POST /pair/revoke  4) POST /queue/pause·resume
// 연결 문을 포트 0으로 띄우고 그림 실행은 가짜(run)로 대신한다 — 그래픽카드·모델·네트워크를 쓰지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createGateway } from "../src/gateway.mjs";
import { createQueue, sharedTurn, REMOVED_KEEP } from "../src/queue.mjs";
import { createScopedTokens, scopedImageAllows, imageSiteAllows } from "../src/security.mjs";
import { isScopedArtJob } from "../src/imageArt.mjs";

const MUSIC = "https://free-music-studio.buylife.xyz";
const STUDIO = "https://ai-image-studio.buylife.xyz";
const NEW = "https://free-image-studio.buylife.xyz";
const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(10)) if (await fn()) return true;
  return false;
};
const tmp = () => mkdtemp(path.join(os.tmpdir(), "fms-090-"));
const artBody = (over = {}, task = {}) => ({ kind: "art", title: "시험 그림", track: { id: randomUUID() }, clientRequestId: `req-${randomUUID()}`, task: { prompt: "a red apple on a wooden table", ...task }, ...over });
const legacyArt = () => ({ kind: "art", title: "기존 그림", track: { id: randomUUID() }, task: { prompt: "a blue cup on a white desk" } });

/** 엔진 한 벌. hold()로 실행을 붙잡고 release()로 놓는다. tokenWriteFail.on이면 범위 토큰 파일 쓰기가 실패한다 */
async function engine(dir) {
  const files = { paired: path.join(dir, "paired.json"), pairedScoped: path.join(dir, "paired-scoped.json"), queue: path.join(dir, "queue.json"), queueScoped: path.join(dir, "queue-scoped.json") };
  let tokens = new Set();
  try {
    tokens = new Set(JSON.parse(await readFile(files.paired, "utf8")).tokens ?? []);
  } catch {}
  const saveTokens = () => writeFile(files.paired, JSON.stringify({ tokens: [...tokens] }, null, 2));
  const resultFile = (id, scoped = false) => path.join(dir, scoped ? "results-scoped" : "results", `${id}.png`);
  let gate = null;
  const ran = [];
  const run = async (job) => {
    ran.push(job.id);
    if (gate) await gate.promise;
    const f = resultFile(job.id, !!job.site);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, PNG);
    return { seconds: 0 };
  };
  let scopedQueue;
  const queue = createQueue({ file: files.queue, run, canRun: (job) => sharedTurn(job, scopedQueue), onFinished: () => void scopedQueue.pump(), onQueuedCancel: () => void scopedQueue.pump() });
  scopedQueue = createQueue({
    file: files.queueScoped,
    failClosed: true,
    validate: isScopedArtJob,
    scopeRecords: true,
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
  const tokenWriteFail = { on: false };
  const scopedTokens = createScopedTokens({
    file: files.pairedScoped,
    writeFileImpl: async (...a) => {
      if (tokenWriteFail.on) throw Object.assign(new Error("EACCES C:\\Users\\someone\\secret"), { code: "EACCES" });
      return writeFile(...a);
    },
  });
  await scopedTokens.load();
  let code = "";
  const server = createGateway({
    version: "test",
    getState: () => ({ ready: true }),
    tokens,
    saveTokens,
    queue,
    imageArt: { resultFile, state: async () => ({ variants: [] }) },
    scoped: { origins: [NEW], tokens: scopedTokens, queue: scopedQueue },
    acestepPort: 1,
    acestepKey: "k",
    onPairCode: (c) => (code = c),
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const call = (method, pathname, { origin, token, body } = {}) =>
    new Promise((resolve, reject) => {
      const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
      const req = http.request({ host: "127.0.0.1", port, method, path: pathname, headers: { ...(origin ? { Origin: origin } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}) } }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const buf = Buffer.concat(chunks);
          resolve({ status: res.statusCode, body: String(res.headers["content-type"] ?? "").includes("json") ? JSON.parse(buf.toString("utf8") || "null") : buf });
        });
      });
      req.on("error", reject);
      if (data) req.write(data);
      req.end();
    });
  const pair = async (origin, extra = {}) => (await call("POST", "/pair", { origin, body: { code, ...extra } })).body.token;
  return {
    files,
    call,
    pair,
    queue,
    scopedQueue,
    scopedTokens,
    tokenWriteFail,
    ran,
    hold() {
      let release;
      gate = { promise: new Promise((r) => (release = r)) };
      gate.release = release;
    },
    release() {
      gate?.release();
      gate = null;
    },
    close: () => new Promise((r) => server.close(r)),
  };
}

// ── 1) queued 칸 ─────────────────────────────────────────────
test("1: 넣기 전 거절은 모두 queued:false, 성공은 queued:true + job", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    const bad = [
      [{ kind: "music" }, {}], // 종류
      [{ task: "x" }, {}], // 모양
      [{}, { width: 999, height: 999 }], // 크기
      [{}, { seed: -1 }], // 시드
      [{ clientRequestId: "x" }, {}], // 접수 번호
    ];
    for (const [over, task] of bad) {
      const r = await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody(over, task) });
      assert.equal(r.status, 400, JSON.stringify(over));
      assert.equal(r.body.queued, false);
      assert.equal(r.body.stage, undefined);
    }
    const ok = await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.queued, true);
    assert.ok(ok.body.job?.id);
    assert.equal(e.scopedQueue.list().length, 1, "거절된 요청은 하나도 들어가지 않음");
    assert.ok(await until(() => e.scopedQueue.get(ok.body.job.id)?.status === "done"));
    await sleep(30);
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("1: 같은 번호·같은 내용은 같은 작업 queued:true, 다른 내용은 409 queued:false", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    const body = artBody();
    const a = await e.call("POST", "/queue", { origin: NEW, token: t, body });
    const b = await e.call("POST", "/queue", { origin: NEW, token: t, body });
    assert.equal(b.body.queued, true);
    assert.equal(b.body.job.id, a.body.job.id);
    const c = await e.call("POST", "/queue", { origin: NEW, token: t, body: { ...body, task: { prompt: "a green pear on a plate" } } });
    assert.equal(c.status, 409);
    assert.equal(c.body.queued, false);
    assert.ok(await until(() => e.scopedQueue.get(a.body.job.id)?.status === "done"));
    await sleep(30);
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("1: 저장에 실패하면 500 queued:false stage:save, 작업은 넣지 않은 것으로 되돌림(경로 노출 없음)", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    await mkdir(`${e.files.queueScoped}.tmp`, { recursive: true }); // 임시 파일 자리에 폴더 → 쓰기 실패
    const body = artBody();
    const r = await e.call("POST", "/queue", { origin: NEW, token: t, body });
    assert.equal(r.status, 500);
    assert.equal(r.body.queued, false);
    assert.equal(r.body.stage, "save");
    assert.doesNotMatch(r.body.error, /[A-Za-z]:\\|\/tmp|fms-090/);
    assert.equal(e.scopedQueue.list().length, 0);
    assert.equal(e.ran.length, 0, "실행도 시작하지 않음");
    await rm(`${e.files.queueScoped}.tmp`, { recursive: true, force: true });
    const again = await e.call("POST", "/queue", { origin: NEW, token: t, body });
    assert.equal(again.status, 200);
    assert.equal(again.body.queued, true);
    assert.ok(await until(() => e.scopedQueue.get(again.body.job.id)?.status === "done"));
    await sleep(30);
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

// ── 2) 접수 번호 한 건 조회 ────────────────────────────────────
test("2: 있음 → job, 지움 → removed deleted, 없음·다른 범위 → 404, 형식 틀림 → 400", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    const other = await e.pair(NEW); // 다른 범위(이어받기 없이 새로 짝지음)
    const body = artBody();
    const add = await e.call("POST", "/queue", { origin: NEW, token: t, body });
    const id = body.clientRequestId;
    const hit = await e.call("GET", `/queue/by-request/${id}`, { origin: NEW, token: t });
    assert.equal(hit.status, 200);
    assert.equal(hit.body.job.id, add.body.job.id);
    assert.equal(hit.body.job.task, undefined, "작업 원문은 내보내지 않음");
    assert.equal((await e.call("GET", `/queue/by-request/${id}`, { origin: NEW, token: other })).status, 404, "다른 범위는 404");
    assert.equal((await e.call("GET", `/queue/by-request/req-${randomUUID()}`, { origin: NEW, token: t })).status, 404);
    assert.equal((await e.call("GET", "/queue/by-request/bad!", { origin: NEW, token: t })).status, 400);

    assert.ok(await until(() => e.scopedQueue.get(add.body.job.id)?.status === "done"));
    assert.equal((await e.call("DELETE", `/queue/${add.body.job.id}`, { origin: NEW, token: t })).status, 200);
    const gone = await e.call("GET", `/queue/by-request/${id}`, { origin: NEW, token: t });
    assert.equal(gone.status, 200);
    assert.equal(gone.body.removed.reason, "deleted");
    assert.ok(Number.isFinite(Date.parse(gone.body.removed.at)));
    assert.equal(gone.body.job, undefined);
    assert.equal((await e.call("GET", `/queue/by-request/${id}`, { origin: NEW, token: other })).status, 404, "지운 기록도 다른 범위는 404");
    const saved = JSON.parse(await readFile(e.files.queueScoped, "utf8"));
    assert.deepEqual(Object.keys(saved.removed[0]).sort(), ["at", "clientRequestId", "reason", "scope", "site"], "번호·시각만 남김(설명문 없음)");
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("2: 30일 지나 정리된 작업은 removed pruned, 다시 켜도 기록 유지", async () => {
  const dir = await tmp();
  const file = path.join(dir, "q.json");
  const run = async () => ({ seconds: 0 });
  const q = createQueue({ file, run, scopeRecords: true, failClosed: true });
  await q.load();
  const job = await q.add({ kind: "art", title: "t", track: { id: "1" }, task: { prompt: "p" }, site: NEW, scope: "s1", clientRequestId: "req-abcdefgh", digest: "d" });
  assert.ok(await until(() => q.get(job.id)?.status === "done"));
  await q.markRecorded(job.id);
  await sleep(30);
  const later = createQueue({ file, run, scopeRecords: true, failClosed: true, now: () => Date.now() + 31 * 864e5 });
  await later.load();
  assert.equal(later.get(job.id), null);
  assert.equal(later.findByRequest(NEW, "s1", "req-abcdefgh").removed.reason, "pruned");
  assert.equal(later.findByRequest(NEW, "s2", "req-abcdefgh"), null);
  const again = createQueue({ file, run, scopeRecords: true, failClosed: true });
  await again.load();
  assert.equal(again.findByRequest(NEW, "s1", "req-abcdefgh").removed.reason, "pruned");
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test(`2: 범위별 ${REMOVED_KEEP}개를 넘으면 오래된 번호부터 빠진다(다른 범위 기록은 그대로)`, async () => {
  const dir = await tmp();
  const file = path.join(dir, "q.json");
  const at = new Date().toISOString();
  const mk = (i, scope) => ({ id: randomUUID(), kind: "art", status: "done", recorded: true, createdAt: at, finishedAt: at, site: NEW, scope, clientRequestId: `req-${scope}-${String(i).padStart(4, "0")}`, digest: "d" });
  // 켤 때 끝난 작업은 100개만 남기므로(KEEP_FINISHED) 50개씩 나눠 넣고 지운다 — 지운 번호 기록은 파일에 이어 쌓인다
  const all = [...Array.from({ length: REMOVED_KEEP + 5 }, (_, i) => mk(i, "a")), mk(0, "b")];
  let q;
  for (let i = 0; i < all.length; i += 50) {
    const prev = await readFile(file, "utf8").then(JSON.parse).catch(() => ({ removed: [], paused: [] }));
    const batch = all.slice(i, i + 50);
    await writeFile(file, JSON.stringify({ jobs: batch, removed: prev.removed, paused: prev.paused }));
    q = createQueue({ file, run: async () => ({}), scopeRecords: true, failClosed: true });
    await q.load();
    for (const j of batch) assert.equal(await q.dismiss(j.id), true);
  }
  for (let i = 0; i < 5; i++) assert.equal(q.findByRequest(NEW, "a", `req-a-${String(i).padStart(4, "0")}`), null, `오래된 ${i}번은 빠짐`);
  assert.equal(q.findByRequest(NEW, "a", `req-a-${String(REMOVED_KEEP + 4).padStart(4, "0")}`).removed.reason, "deleted");
  assert.equal(q.findByRequest(NEW, "b", "req-b-0000").removed.reason, "deleted");
  const saved = JSON.parse(await readFile(file, "utf8"));
  assert.equal(saved.removed.filter((r) => r.scope === "a").length, REMOVED_KEEP);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("2: 기록 칸(removed·paused)이 깨졌으면 그 범위 대기열만 닫고 파일은 그대로, 0.8.x 파일(칸 없음)은 정상", async () => {
  const dir = await tmp();
  const file = path.join(dir, "q.json");
  const broken = JSON.stringify({ jobs: [], removed: [{ site: NEW }], paused: [] });
  await writeFile(file, broken);
  const q = createQueue({ file, run: async () => ({}), scopeRecords: true, failClosed: true });
  await q.load();
  assert.ok(q.broken);
  assert.equal(await readFile(file, "utf8"), broken);
  await writeFile(file, JSON.stringify({ jobs: [], paused: "x" }));
  const q2 = createQueue({ file, run: async () => ({}), scopeRecords: true, failClosed: true });
  await q2.load();
  assert.ok(q2.broken);
  await writeFile(file, JSON.stringify({ jobs: [] }));
  const old = createQueue({ file, run: async () => ({}), scopeRecords: true, failClosed: true });
  await old.load();
  assert.equal(old.broken, "");
  assert.equal(old.isPaused(NEW, "s"), false);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("2: 기존 queue.json(scopeRecords 없음)은 예전 모양 { jobs } 그대로 저장", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const legacy = await e.pair(MUSIC);
    const r = await e.call("POST", "/queue", { origin: STUDIO, token: legacy, body: legacyArt() });
    assert.ok(await until(() => e.queue.get(r.body.job.id)?.status === "done"));
    await sleep(30);
    assert.deepEqual(Object.keys(JSON.parse(await readFile(e.files.queue, "utf8"))), ["jobs"]);
    assert.equal(r.body.queued, undefined, "기존 대기열 응답 모양도 그대로");
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

// ── 3) 자기 토큰 폐기 ─────────────────────────────────────────
test("3: 자기 토큰만 지워지고 다시 쓰면 401, 다른 범위·기존 토큰은 그대로", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const mine = await e.pair(NEW);
    const other = await e.pair(NEW);
    const legacy = await e.pair(MUSIC);
    const r = await e.call("POST", "/pair/revoke", { origin: NEW, token: mine });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { revoked: true });
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: mine })).status, 401);
    assert.equal((await e.call("POST", "/pair/revoke", { origin: NEW, token: mine })).status, 401, "이미 없는 토큰");
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: other })).status, 200, "다른 범위 토큰은 남음");
    assert.equal((await e.call("GET", "/queue", { origin: STUDIO, token: legacy })).status, 200, "기존 토큰은 남음");
    const saved = await readFile(e.files.pairedScoped, "utf8");
    assert.ok(!saved.includes(mine) && saved.includes(other));
    assert.ok((await readFile(e.files.paired, "utf8")).includes(legacy));
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("3: 음악·기존 이미지 출처는 /pair/revoke가 404이고 토큰을 지우지 않는다", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const legacy = await e.pair(MUSIC);
    assert.equal((await e.call("POST", "/pair/revoke", { origin: MUSIC, token: legacy })).status, 404);
    assert.equal((await e.call("POST", "/pair/revoke", { origin: STUDIO, token: legacy })).status, 404);
    assert.equal((await e.call("POST", "/pair/revoke", {})).status, 404, "출처 없는 요청");
    assert.equal((await e.call("GET", "/queue", { origin: MUSIC, token: legacy })).status, 200);
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("3: 파일 쓰기에 실패하면 500, 토큰은 그대로 쓸 수 있고 경로를 내보내지 않는다", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const mine = await e.pair(NEW);
    e.tokenWriteFail.on = true;
    const r = await e.call("POST", "/pair/revoke", { origin: NEW, token: mine });
    assert.equal(r.status, 500);
    assert.equal(r.body.revoked, undefined);
    assert.doesNotMatch(r.body.error, /Users|EACCES/);
    e.tokenWriteFail.on = false;
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: mine })).status, 200, "지웠다고 하지 않았으니 남아 있음");
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

// ── 4) 일시정지·재개 ─────────────────────────────────────────
test("4: 멈추면 만드는 중 작업은 끝나고 다음 대기 작업은 시작하지 않으며, 음악 쪽 대기열은 막히지 않는다", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    const legacy = await e.pair(MUSIC);
    e.hold();
    const a = (await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() })).body.job;
    assert.ok(await until(() => e.scopedQueue.get(a.id)?.status === "running"));
    const b = (await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() })).body.job;
    const p = await e.call("POST", "/queue/pause", { origin: NEW, token: t });
    assert.deepEqual(p.body, { ok: true, paused: true });
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: t })).body.paused, true);
    // 멈춘 뒤 들어온 기존 대기열 작업 — 멈춘 b가 「맨 앞」으로 계산되면 영원히 기다린다
    const l = (await e.call("POST", "/queue", { origin: STUDIO, token: legacy, body: legacyArt() })).body.job;
    e.release();
    assert.ok(await until(() => e.scopedQueue.get(a.id)?.status === "done"), "만드는 중이던 작업은 끝까지");
    assert.ok(await until(() => e.queue.get(l.id)?.status === "done"), "기존 대기열은 막히지 않음");
    await sleep(80);
    assert.equal(e.scopedQueue.get(b.id).status, "queued", "멈춘 범위의 대기 작업은 시작 안 함");
  } finally {
    e.release();
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("4: 다른 범위의 멈춤은 내 범위에 영향 없음, 엔진을 다시 켜도 멈춤 유지, 재개하면 순서대로", async () => {
  const dir = await tmp();
  let e = await engine(dir);
  let ids;
  try {
    const t = await e.pair(NEW);
    const other = await e.pair(NEW);
    await e.call("POST", "/queue/pause", { origin: NEW, token: other });
    const x = (await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() })).body.job;
    assert.ok(await until(() => e.scopedQueue.get(x.id)?.status === "done"), "다른 범위가 멈춰도 내 작업은 진행");
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: t })).body.paused, false);

    await e.call("POST", "/queue/pause", { origin: NEW, token: t });
    const b = (await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() })).body.job;
    const c = (await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() })).body.job;
    ids = { t, b: b.id, c: c.id };
    await sleep(60);
    assert.equal(e.scopedQueue.get(b.id).status, "queued");
    await e.close();

    e = await engine(dir); // 다시 켬
    await sleep(60);
    assert.equal(e.scopedQueue.get(ids.b).status, "queued", "다시 켜도 멈춤 유지");
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: ids.t })).body.paused, true);
    const r = await e.call("POST", "/queue/resume", { origin: NEW, token: ids.t });
    assert.deepEqual(r.body, { ok: true, paused: false });
    assert.ok(await until(() => e.scopedQueue.get(ids.c)?.status === "done"));
    assert.deepEqual(e.ran.slice(-2), [ids.b, ids.c], "접수 순서대로");
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("4: 멈춤 저장에 실패하면 500이고 상태는 그대로(멈추지 않은 것으로)", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    const made = (await e.call("POST", "/queue", { origin: NEW, token: t, body: artBody() })).body.job; // 파일 생성
    assert.ok(await until(() => e.scopedQueue.get(made.id)?.status === "done"));
    await sleep(30);
    await mkdir(`${e.files.queueScoped}.tmp`, { recursive: true });
    const r = await e.call("POST", "/queue/pause", { origin: NEW, token: t });
    assert.equal(r.status, 500);
    assert.equal(e.scopedQueue.isPaused(NEW, e.scopedTokens.scopeOf(t, NEW)), false);
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test("4: 음악·기존 이미지 출처는 /queue/pause가 일반 작업 번호로 해석돼 404, 멈춤 없음", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const legacy = await e.pair(MUSIC);
    assert.equal((await e.call("POST", "/queue/pause", { origin: STUDIO, token: legacy })).status, 403, "기존 이미지 자동화 허용 목록 밖");
    assert.equal((await e.call("POST", "/queue/pause", { origin: MUSIC, token: legacy })).status, 404);
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

// ── 허용 목록·기능 표시 ─────────────────────────────────────
test("허용 목록: 새 주소는 범위 출처에만, 기존 이미지 자동화 목록은 그대로", () => {
  for (const [m, p] of [
    ["GET", "/queue/by-request/req-abcdefgh"],
    ["POST", "/pair/revoke"],
    ["POST", "/queue/pause"],
    ["POST", "/queue/resume"],
  ]) {
    assert.equal(scopedImageAllows(m, p), true, `${m} ${p}`);
    assert.equal(imageSiteAllows(m, p), false, `기존 목록 ${m} ${p}`);
  }
  assert.equal(scopedImageAllows("GET", "/queue/by-request/a/b"), false);
  assert.equal(scopedImageAllows("DELETE", "/queue/pause"), false);
});

test("기능 표시: main.mjs가 새 이름 4개를 알린다", async () => {
  const src = await readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/main.mjs"), "utf8");
  for (const f of ["queue-queued-flag", "queue-by-request", "pair-revoke", "queue-pause"]) assert.ok(src.includes(`"${f}"`), f);
  assert.match(src, /scopeRecords: true/);
});

// ── 보정 ENGINE-090-QUEUE-ACCEPT-COMMIT(Master msg_3e23449d17e6, Mac msg_471c86a237df) — 겹친 같은 번호 요청은 실제 저장 결과를 함께 따른다 ──
const req = (over = {}) => ({ kind: "art", title: "t", track: { id: randomUUID() }, task: { prompt: "p" }, site: NEW, scope: "s1", clientRequestId: "req-overlap-1", digest: "d1", ...over });

test("보정: 저장 중인 작업은 목록·조회·한 건 찾기·차례·실행 어디에도 보이지 않는다", async () => {
  const dir = await tmp();
  const file = path.join(dir, "q.json");
  const ran = [];
  const q = createQueue({ file, run: async (j) => (ran.push(j.id), {}), scopeRecords: true, failClosed: true });
  await q.load();
  const p = q.add(req()); // 동기 구간에서 넣고 저장을 기다리는 중
  assert.equal(q.list().length, 0);
  assert.equal(q.findByRequest(NEW, "s1", "req-overlap-1"), null);
  assert.equal(q.headQueuedAt(), Infinity);
  void q.pump(); // 다른 계기로 차례를 봐도 꺼내지 않는다
  assert.equal(ran.length, 0);
  const job = await p;
  assert.equal(q.get(job.id)?.id, job.id, "저장 뒤에는 보인다");
  assert.ok(await until(() => q.get(job.id)?.status === "done"));
  assert.equal(ran.length, 1);
  await sleep(30);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정: 겹친 같은 번호·같은 내용 — 성공이면 둘 다 같은 작업 하나, 실패면 둘 다 stage:save이고 남은 항목·실행 0", async () => {
  const dir = await tmp();
  const file = path.join(dir, "q.json");
  const ran = [];
  const q = createQueue({ file, run: async (j) => (ran.push(j.id), {}), scopeRecords: true, failClosed: true });
  await q.load();
  const [a, b] = await Promise.all([q.add(req()), q.add(req())]);
  assert.equal(a.id, b.id);
  assert.equal(q.list().length, 1);
  assert.ok(await until(() => q.get(a.id)?.status === "done")); // 실행 쪽 저장 실패(별건 pump 분석)와 섞이지 않게 먼저 끝낸다
  await sleep(30);

  await mkdir(`${file}.tmp`, { recursive: true });
  const r = await Promise.allSettled([q.add(req({ clientRequestId: "req-overlap-2" })), q.add(req({ clientRequestId: "req-overlap-2" }))]);
  for (const x of r) {
    assert.equal(x.status, "rejected");
    assert.equal(x.reason.stage, "save");
    assert.equal(x.reason.status, 500);
  }
  assert.equal(q.findByRequest(NEW, "s1", "req-overlap-2"), null, "재조회해도 미접수");
  assert.equal(q.list().length, 1);
  await rm(`${file}.tmp`, { recursive: true, force: true });
  assert.equal(ran.length, 1, "실패한 번호는 그리지 않음");
  const again = await q.add(req({ clientRequestId: "req-overlap-2" }));
  assert.ok(q.get(again.id), "실패 뒤 합법적인 새 시도는 들어감");
  assert.ok(await until(() => q.get(again.id)?.status === "done"));
  await sleep(30);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정: 저장 중에 같은 번호·다른 내용은 바로 409, 다른 범위의 같은 번호는 따로 들어감", async () => {
  const dir = await tmp();
  const file = path.join(dir, "q.json");
  const q = createQueue({ file, run: async () => ({}), scopeRecords: true, failClosed: true });
  await q.load();
  const first = q.add(req());
  await assert.rejects(q.add(req({ digest: "d2" })), (e) => e.status === 409);
  const other = q.add(req({ scope: "s2" }));
  const [x, y] = await Promise.all([first, other]);
  assert.notEqual(x.id, y.id);
  assert.equal(q.list().length, 2);
  assert.ok(await until(() => q.list().every((j) => j.status === "done")));
  await sleep(30);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정(연결 문): 동시에 보낸 같은 요청 두 개 — 성공은 한 행·같은 ID, 저장 실패는 둘 다 queued:false·stage:save·재조회 404", async () => {
  const dir = await tmp();
  const e = await engine(dir);
  try {
    const t = await e.pair(NEW);
    const body = artBody();
    const [a, b] = await Promise.all([e.call("POST", "/queue", { origin: NEW, token: t, body }), e.call("POST", "/queue", { origin: NEW, token: t, body })]);
    assert.equal(a.body.queued, true);
    assert.equal(b.body.queued, true);
    assert.equal(a.body.job.id, b.body.job.id);
    assert.equal((await e.call("GET", "/queue", { origin: NEW, token: t })).body.jobs.length, 1);
    assert.ok(await until(() => e.scopedQueue.get(a.body.job.id)?.status === "done"));
    await sleep(30);

    await mkdir(`${e.files.queueScoped}.tmp`, { recursive: true });
    const body2 = artBody();
    const r = await Promise.all([e.call("POST", "/queue", { origin: NEW, token: t, body: body2 }), e.call("POST", "/queue", { origin: NEW, token: t, body: body2 })]);
    for (const x of r) {
      assert.equal(x.status, 500);
      assert.equal(x.body.queued, false);
      assert.equal(x.body.stage, "save");
    }
    assert.equal((await e.call("GET", `/queue/by-request/${body2.clientRequestId}`, { origin: NEW, token: t })).status, 404);
    assert.equal(e.ran.length, 1, "실패한 요청은 그리지 않음");
    await rm(`${e.files.queueScoped}.tmp`, { recursive: true, force: true });
  } finally {
    await e.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

// ── 보정 2(Master msg_68b71096e4a6) — 저장은 확정된 작업 + 자기 작업만 파일에 쓴다(겹친 다른 접수가 파일에 섞이지 않게) ──
/** n번째 이름 바꾸기만 EIO로 실패시키는 대기열(실행은 꺼 둠 — 실행 쪽 저장이 섞이지 않게) */
async function injected(dir, { failRename = new Set(), gateWrite = null } = {}) {
  const file = path.join(dir, "q.json");
  const writes = [];
  let renames = 0;
  const opts = (extra = {}) => ({
    file,
    run: async () => ({}),
    canRun: () => false,
    scopeRecords: true,
    failClosed: true,
    writeFileImpl: async (p, data) => {
      writes.push(String(data));
      if (gateWrite && writes.length === 1) await gateWrite.promise;
      return writeFile(p, data);
    },
    renameImpl: async (a, b) => {
      renames += 1;
      if (failRename.has(renames)) throw Object.assign(new Error("EIO 시험"), { code: "EIO" });
      return rename(a, b);
    },
    ...extra,
  });
  const q = createQueue(opts());
  await q.load(); // 파일이 없고 작업도 없으면 저장하지 않음(이름 바꾸기 0회)
  const ids = async () => JSON.parse(await readFile(file, "utf8")).jobs.map((j) => j.clientRequestId);
  const reload = async () => {
    const q2 = createQueue({ file, run: async () => ({}), canRun: () => false, scopeRecords: true, failClosed: true });
    await q2.load();
    return q2.list().map((j) => j.clientRequestId);
  };
  return { q, file, writes, ids, reload };
}

test("보정2: 겹친 두 접수 A 저장 성공·B 저장 실패 → 응답 A 성공/B stage:save, 메모리·파일·다시 켠 뒤 모두 A만", async () => {
  const dir = await tmp();
  const e = await injected(dir, { failRename: new Set([2]) });
  const [a, b] = await Promise.allSettled([e.q.add(req({ clientRequestId: "req-A-000001" })), e.q.add(req({ clientRequestId: "req-B-000001", digest: "dB" }))]);
  assert.equal(a.status, "fulfilled");
  assert.equal(b.status, "rejected");
  assert.equal(b.reason.stage, "save");
  assert.deepEqual(e.q.list().map((j) => j.clientRequestId), ["req-A-000001"]);
  assert.deepEqual(await e.ids(), ["req-A-000001"], "파일에 B가 섞이지 않음");
  assert.ok(!e.writes[0].includes("req-B-000001"), "A의 저장 내용에 저장 전인 B가 없음");
  assert.deepEqual(await e.reload(), ["req-A-000001"], "다시 켜도 B는 되살아나지 않음");
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정2: 겹친 두 접수 A 저장 실패·B 저장 성공 → 메모리·파일·다시 켠 뒤 모두 B만", async () => {
  const dir = await tmp();
  const e = await injected(dir, { failRename: new Set([1]) });
  const [a, b] = await Promise.allSettled([e.q.add(req({ clientRequestId: "req-A-000002" })), e.q.add(req({ clientRequestId: "req-B-000002", digest: "dB" }))]);
  assert.equal(a.status, "rejected");
  assert.equal(a.reason.stage, "save");
  assert.equal(b.status, "fulfilled");
  assert.deepEqual(e.q.list().map((j) => j.clientRequestId), ["req-B-000002"]);
  assert.deepEqual(await e.ids(), ["req-B-000002"]);
  assert.deepEqual(await e.reload(), ["req-B-000002"]);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정2: 확정 전 작업이 있는 동안 다른 상태 저장(멈춤)은 그 작업을 쓰지 않고, 그 작업 저장이 실패하면 파일에 끝내 없다", async () => {
  const dir = await tmp();
  let open;
  const gateWrite = { promise: new Promise((r) => (open = r)) };
  // 저장 차례: 1) X 넣기(쓰기에서 붙잡힘) 2) 멈춤 3) C 넣기 — 멈춤 저장이 내용을 만들 때 C는 이미 들어와 있지만 아직 확정 전
  const e = await injected(dir, { failRename: new Set([3]), gateWrite });
  const x = e.q.add(req({ clientRequestId: "req-X-000003" }));
  await sleep(10);
  const pausing = e.q.setPaused(NEW, "s9", true);
  await sleep(5); // 멈춤은 차례를 받은 뒤(한 틱 뒤) 저장 줄에 선다 — 그 뒤에 C를 넣어 저장 순서 X → 멈춤 → C를 맞춘다
  const adding = e.q.add(req({ clientRequestId: "req-C-000003" }));
  open();
  await x;
  await pausing;
  await assert.rejects(adding, (err) => err.stage === "save");
  assert.ok(!e.writes[1].includes("req-C-000003"), "멈춤 저장에는 확정 전 작업 C가 없음");
  assert.deepEqual(await e.ids(), ["req-X-000003"], "C 저장이 실패해 파일에 끝내 없음");
  assert.equal(e.q.isPaused(NEW, "s9"), true, "멈춤은 저장됨");
  assert.deepEqual(await e.reload(), ["req-X-000003"]);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정2: 같은 번호 겹친 요청 약속·다른 범위 독립은 그대로, 성공한 작업 순서는 접수 순", async () => {
  const dir = await tmp();
  const e = await injected(dir);
  const r = await Promise.all([e.q.add(req({ clientRequestId: "req-D-000001" })), e.q.add(req({ clientRequestId: "req-D-000001" })), e.q.add(req({ clientRequestId: "req-E-000001", scope: "s2" }))]);
  assert.equal(r[0].id, r[1].id);
  assert.deepEqual(await e.ids(), ["req-D-000001", "req-E-000001"]);
  assert.deepEqual(await e.reload(), ["req-D-000001", "req-E-000001"]);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

// ── 보정 3(Master msg_4b48db321e26) — 멈춤 변경도 자기 저장이 성공해야 확정, 그 전엔 다른 저장·조회에 섞이지 않음 ──
const pausedOnDisk = async (file) => JSON.parse(await readFile(file, "utf8")).paused;
const reloadPaused = async (file, site, scope) => {
  const q2 = createQueue({ file, run: async () => ({}), canRun: () => false, scopeRecords: true, failClosed: true });
  await q2.load();
  return q2.isPaused(site, scope);
};

test("보정3: 접수 A와 같은 범위 멈춤을 겹치고 멈춤 저장만 EIO → A 성공·멈춤 500, 메모리·파일·다시 켠 뒤 모두 안 멈춤", async () => {
  const dir = await tmp();
  const e = await injected(dir, { failRename: new Set([2]) });
  const a = e.q.add(req({ clientRequestId: "req-PA-00001" }));
  const p = e.q.setPaused(NEW, "s1", true);
  assert.equal(e.q.isPaused(NEW, "s1"), false, "저장 전에는 멈춤이 보이지 않음");
  const [ra, rp] = await Promise.allSettled([a, p]);
  assert.equal(ra.status, "fulfilled");
  assert.equal(rp.status, "rejected");
  assert.equal(rp.reason.status, 500);
  assert.equal(e.q.isPaused(NEW, "s1"), false);
  assert.deepEqual(await pausedOnDisk(e.file), [], "A의 저장에 확정 전 멈춤이 섞이지 않음");
  assert.ok(!e.writes[0].includes('"s1"') || !JSON.parse(e.writes[0]).paused.length);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), false);
  // 다시 시도하면 정상 확정
  assert.equal(await e.q.setPaused(NEW, "s1", true), true);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), true);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정3: 재개 저장 실패 → 메모리·파일·다시 켠 뒤 모두 멈춤 유지", async () => {
  const dir = await tmp();
  const e = await injected(dir, { failRename: new Set([2]) });
  assert.equal(await e.q.setPaused(NEW, "s1", true), true); // 이름 바꾸기 1회 성공
  await assert.rejects(e.q.setPaused(NEW, "s1", false), (x) => x.status === 500);
  assert.equal(e.q.isPaused(NEW, "s1"), true);
  assert.deepEqual(await pausedOnDisk(e.file), [{ site: NEW, scope: "s1" }]);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), true);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정3: 다른 두 범위를 동시에 멈추면 둘 다 확정(서로 덮어쓰지 않음), 같은 범위 멈춤·재개 동시는 마지막 요청대로 메모리·파일 일치", async () => {
  const dir = await tmp();
  const e = await injected(dir);
  await Promise.all([e.q.setPaused(NEW, "s1", true), e.q.setPaused(NEW, "s2", true)]);
  assert.equal(e.q.isPaused(NEW, "s1"), true);
  assert.equal(e.q.isPaused(NEW, "s2"), true);
  assert.equal((await pausedOnDisk(e.file)).length, 2);
  await Promise.all([e.q.setPaused(NEW, "s3", true), e.q.setPaused(NEW, "s3", false)]);
  // 접수 순서대로 판단 — 마지막 요청(재개)의 상태가 남는다(보정4, Master msg_4a76545c1d7f)
  assert.equal(e.q.isPaused(NEW, "s3"), false);
  assert.equal(await reloadPaused(e.file, NEW, "s3"), false, "메모리와 파일이 같다");
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정3: 멈춤 저장이 붙잡힌 동안 다른 저장(접수)은 확정된 멈춤만 쓰고, 멈춤 확정 뒤 다시 켜도 그대로", async () => {
  const dir = await tmp();
  let open;
  const gateWrite = { promise: new Promise((r) => (open = r)) };
  const e = await injected(dir, { gateWrite });
  const p = e.q.setPaused(NEW, "s1", true); // 첫 저장 — 쓰기에서 붙잡힘
  await sleep(10);
  assert.equal(e.q.isPaused(NEW, "s1"), false, "확정 전 멈춤은 조회에 안 보임");
  const a = e.q.add(req({ clientRequestId: "req-PB-00001" }));
  open();
  await p;
  await a;
  assert.equal(e.q.isPaused(NEW, "s1"), true);
  assert.deepEqual(JSON.parse(e.writes[1]).paused, [{ site: NEW, scope: "s1" }], "확정 뒤의 접수 저장은 확정된 멈춤을 씀");
  assert.equal(await reloadPaused(e.file, NEW, "s1"), true);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

// ── 보정 4(Master msg_4a76545c1d7f) — 같은 범위 멈춤·재개는 접수 순서대로 판단, 마지막 성공 요청의 상태가 남는다 ──
test("보정4: 멈춤 저장이 붙잡힌 동안 보낸 재개는 멈춤이 확정된 뒤에 판단·응답하고, 최종 상태는 안 멈춤(메모리·재로드)", async () => {
  const dir = await tmp();
  let open;
  const gateWrite = { promise: new Promise((r) => (open = r)) };
  const e = await injected(dir, { gateWrite });
  const order = [];
  const p = e.q.setPaused(NEW, "s1", true).then((v) => (order.push(["pause", v]), v));
  await sleep(10);
  const r = e.q.setPaused(NEW, "s1", false).then((v) => (order.push(["resume", v]), v));
  await sleep(20);
  assert.deepEqual(order, [], "앞 멈춤이 끝나기 전에는 재개도 응답하지 않음");
  open();
  assert.equal(await p, true);
  assert.equal(await r, false);
  assert.deepEqual(order.map((x) => x[0]), ["pause", "resume"]);
  assert.equal(e.q.isPaused(NEW, "s1"), false);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), false);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정4: 정상→멈춤→재개는 안 멈춤, 멈춤→재개→멈춤은 멈춤 — 한꺼번에 보내도 마지막 요청대로", async () => {
  const dir = await tmp();
  const e = await injected(dir);
  const a = await Promise.all([e.q.setPaused(NEW, "s1", true), e.q.setPaused(NEW, "s1", false)]);
  assert.deepEqual(a, [true, false]);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), false);
  const b = await Promise.all([e.q.setPaused(NEW, "s2", true), e.q.setPaused(NEW, "s2", false), e.q.setPaused(NEW, "s2", true)]);
  assert.deepEqual(b, [true, false, true]);
  assert.equal(e.q.isPaused(NEW, "s2"), true);
  assert.equal(await reloadPaused(e.file, NEW, "s2"), true);
  // 같은 상태 요청도 앞선 변경 뒤에 판단 — 멈춤, 멈춤이면 두 번째는 저장 없이 true
  const before = e.writes.length;
  const c = await Promise.all([e.q.setPaused(NEW, "s3", true), e.q.setPaused(NEW, "s3", true)]);
  assert.deepEqual(c, [true, true]);
  assert.equal(e.writes.length - before, 1, "두 번째 같은 상태 요청은 앞 확정 뒤 판단해 저장하지 않음");
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정4: 앞선 멈춤 저장이 실패하면 뒤따른 재개는 확정된 「안 멈춤」에서 판단해 성공, 이후 멈춤은 정상 확정", async () => {
  const dir = await tmp();
  const e = await injected(dir, { failRename: new Set([1]) });
  const [p, r] = await Promise.allSettled([e.q.setPaused(NEW, "s1", true), e.q.setPaused(NEW, "s1", false)]);
  assert.equal(p.status, "rejected");
  assert.equal(p.reason.status, 500);
  assert.equal(r.status, "fulfilled");
  assert.equal(r.value, false);
  assert.equal(e.q.isPaused(NEW, "s1"), false);
  assert.equal(await e.q.setPaused(NEW, "s1", true), true);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), true);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

test("보정4: 여러 범위 멈춤·재개와 접수를 섞어 보내도 범위별 마지막 요청대로, 접수는 따로 확정, 재로드 일치", async () => {
  const dir = await tmp();
  const e = await injected(dir);
  await Promise.all([
    e.q.setPaused(NEW, "s1", true),
    e.q.add(req({ clientRequestId: "req-MX-00001", scope: "s1" })),
    e.q.setPaused(NEW, "s2", true),
    e.q.setPaused(NEW, "s1", false),
    e.q.add(req({ clientRequestId: "req-MX-00002", scope: "s2" })),
    e.q.setPaused(NEW, "s2", false),
    e.q.setPaused(NEW, "s2", true),
  ]);
  assert.equal(e.q.isPaused(NEW, "s1"), false);
  assert.equal(e.q.isPaused(NEW, "s2"), true);
  assert.deepEqual(await e.reload(), ["req-MX-00001", "req-MX-00002"]);
  assert.equal(await reloadPaused(e.file, NEW, "s1"), false);
  assert.equal(await reloadPaused(e.file, NEW, "s2"), true);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});
