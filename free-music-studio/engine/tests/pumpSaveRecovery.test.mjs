// 엔진 0.9.0 ENGINE-090-PUMP-SAVE-RECOVERY(Master msg_2b9a1ce2a010, 분석 .ai/results/ENGINE-QUEUE-PUMP-SAVE-FAILURE-ANALYSIS-CC-MUSIC.md)
// 대기열이 작업을 시작·끝내며 저장하다 실패해도 ① pump가 거부하지 않고 ② 시작 실패는 실행 0·대기로 복구 ③ 완료 실패는 결과를 다시 만들지 않고
// 저장만 다시 시도 ④ 상대 대기열이 멈추지 않고 ⑤ 다시 시도 타이머는 하나, 간격은 늘어난다. 파일 쓰기·이름 바꾸기를 바꿔 끼워 실패를 일으킨다.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createQueue, sharedTurn } from "../src/queue.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(5)) if (await fn()) return true;
  return false;
};
const tmp = () => mkdtemp(path.join(os.tmpdir(), "fms-pumpsave-"));
const clean = (d) => rm(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
const song = (n) => ({ kind: "text2music", title: `곡${n}`, track: { id: `t${n}` }, task: { n } });
const QUEUE_URL = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/queue.mjs")).href;

/** 실패를 고를 수 있는 대기열. ctl.fail이 true면 이름 바꾸기가 EIO, ctl.gate가 있으면 이름 바꾸기 전에 기다린다 */
function makeQueue(file, over = {}) {
  const ctl = { fail: false, gate: null, renames: 0, runs: [], finished: 0, wakes: 0, written: null, waiters: [] };
  /** 이름 바꾸기까지 성공한 저장 내용이 조건에 맞을 때 풀리는 약속(파일 완료 신호) — ms 안에 오지 않으면 실패 */
  ctl.savedWhere = (pred, ms = 3000) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`${ms}ms 안에 조건에 맞는 저장이 오지 않음`)), ms);
      ctl.waiters.push({ pred, done: (data) => (clearTimeout(t), resolve(data)) });
    });
  const q = createQueue({
    file,
    retryDelays: [20, 40, 80],
    run: async (j) => {
      ctl.runs.push(j.id);
      if (ctl.failOnFinish) ctl.fail = true; // 실행이 끝나고 완료 저장 때부터 실패
      return { ok: true };
    },
    onFinished: () => (ctl.finished += 1),
    onQueuedCancel: () => (ctl.wakes += 1),
    writeFileImpl: (p, d) => ((ctl.written = d), writeFile(p, d)),
    renameImpl: async (a, b) => {
      const n = (ctl.renames += 1);
      if (ctl.gate && (!ctl.gateAt || ctl.gateAt === n)) await ctl.gate.promise;
      if (ctl.fail || ctl.failAt?.has(n)) throw Object.assign(new Error("EIO 시험"), { code: "EIO" });
      const data = JSON.parse(ctl.written); // 저장은 한 번에 하나라 바로 앞 쓰기가 이 이름 바꾸기의 내용
      await rename(a, b);
      ctl.waiters = ctl.waiters.filter((w) => (w.pred(data) ? (w.done(data), false) : true));
    },
    ...over,
  });
  return { q, ctl };
}
const onDisk = async (file) => JSON.parse(await readFile(file, "utf8")).jobs;

test("시작 저장 실패 — pump는 거부하지 않고, 실행 0·대기로 복구·실행 표지 해제, 저장이 돌아오면 실행 1회", async () => {
  const d = await tmp();
  const file = path.join(d, "q.json");
  let gate = false;
  const { q, ctl } = makeQueue(file, { canRun: () => gate });
  await q.load();
  const a = await q.add(song(1));
  ctl.fail = true;
  gate = true;
  await q.pump(); // 거부하지 않음
  assert.equal(q.get(a.id).status, "queued");
  assert.equal(q.get(a.id).startedAt, undefined);
  assert.equal(q.running(), false, "실행 표지 해제 — 상대 대기열을 막지 않음");
  assert.equal(ctl.runs.length, 0);
  assert.equal((await onDisk(file))[0].status, "queued");
  assert.ok(ctl.wakes >= 1, "상대 대기열에 차례를 다시 보라고 알림");
  // 메모리 완료 뒤 완료 저장이 이어서 끝난다 — 파일 완료 신호(이름 바꾸기 성공 + 내용 done)로 맞춘다
  // (Mac CX-QA-01 msg_0c0359a28939·Master msg_f37092fbaa4e: 메모리 done만 기다리면 느린 환경에서 파일 running을 관측)
  const fileDone = ctl.savedWhere((data) => data.jobs[0]?.id === a.id && data.jobs[0].status === "done");
  ctl.fail = false;
  await fileDone;
  assert.equal(q.get(a.id).status, "done", "다시 시도 타이머가 이어서 실행");
  assert.equal(ctl.runs.length, 1, "실행 1회");
  assert.equal((await onDisk(file))[0].status, "done", "파일도 완료");
  await clean(d);
});

test("완료 저장 실패 — 결과를 다시 만들지 않고 완료·정리(onFinished) 한 번, 저장만 다시 시도해 파일도 완료", async () => {
  const d = await tmp();
  const file = path.join(d, "q.json");
  let gate = false;
  const { q, ctl } = makeQueue(file, { canRun: () => gate });
  await q.load();
  const a = await q.add(song(1));
  ctl.failOnFinish = true;
  gate = true;
  await q.pump(); // 거부하지 않음
  assert.equal(q.get(a.id).status, "done");
  assert.equal(q.running(), false);
  assert.equal(ctl.finished, 1, "onFinished 한 번(상대 대기열 깨우기·정리 빠지지 않음)");
  assert.equal(ctl.runs.length, 1);
  assert.equal((await onDisk(file))[0].status, "running", "아직 파일에는 이전 상태");
  const fileDone = ctl.savedWhere((data) => data.jobs[0]?.id === a.id && data.jobs[0].status === "done");
  ctl.failOnFinish = false;
  ctl.fail = false;
  await fileDone; // 다시 시도 저장으로 파일에도 완료(파일 완료 신호)
  assert.equal((await onDisk(file))[0].status, "done");
  await sleep(100); // 동기화가 아니라 「그 뒤에도 다시 만들지 않는다」를 지켜보는 시간
  assert.equal(ctl.runs.length, 1, "결과는 한 번만");
  assert.equal(ctl.finished, 1);
  const again = makeQueue(file).q;
  await again.load();
  assert.equal(again.get(a.id).status, "done", "다시 켜도 완료(중단됨·다시 하기 없음)");
  await clean(d);
});

test("계속 실패 — 다시 시도 타이머는 하나뿐이고 간격이 늘어나며, pump를 여러 번 불러도 바쁜 반복이 없다", async () => {
  const d = await tmp();
  const file = path.join(d, "q.json");
  let gate = false;
  const { q, ctl } = makeQueue(file, { canRun: () => gate, retryDelays: [10, 30, 60] });
  await q.load();
  await q.add(song(1));
  ctl.fail = true;
  gate = true;
  const before = ctl.renames;
  await Promise.all([q.pump(), q.pump(), q.pump()]);
  for (let i = 0; i < 5; i++) void q.pump();
  await sleep(120);
  const tries = ctl.renames - before;
  // 처음 1번 + 10·30·60ms 뒤(합 100ms) 다시 시도 — 겹친 pump·타이머가 있었다면 훨씬 많다
  assert.ok(tries >= 3 && tries <= 5, `저장 시도 ${tries}번`);
  assert.equal(ctl.runs.length, 0);
  ctl.fail = false;
  assert.ok(await until(() => ctl.runs.length === 1, 1000), "저장이 돌아오면 이어서 실행");
  await sleep(50);
  await clean(d);
});

test("시작 저장을 기다리는 사이 회원이 취소하면, 저장이 실패해도 대기로 되돌리지 않고 취소 그대로", async () => {
  const d = await tmp();
  const file = path.join(d, "q.json");
  let gate = false;
  const { q, ctl } = makeQueue(file, { canRun: () => gate });
  await q.load();
  const a = await q.add(song(1));
  let open;
  ctl.gate = { promise: new Promise((r) => (open = r)) };
  ctl.fail = true;
  gate = true;
  const pumping = q.pump();
  await sleep(10);
  const cancelling = q.cancel(a.id); // 그 저장도 실패하지만 취소 상태는 메모리에 남는다(0.8.x와 같음)
  open();
  ctl.gate = null;
  await pumping;
  await cancelling.catch(() => {});
  assert.equal(q.get(a.id).status, "cancelled");
  assert.equal(ctl.runs.length, 0);
  ctl.fail = false;
  await sleep(150);
  assert.equal(ctl.runs.length, 0, "다시 시도해도 취소한 작업은 실행하지 않음");
  await clean(d);
});

test("두 대기열 — 한쪽 시작 저장이 계속 실패해도 다른 쪽 작업은 차례가 와서 끝난다", async () => {
  const d = await tmp();
  let other;
  const shared = (job, q) => sharedTurn(job, q);
  const A = makeQueue(path.join(d, "a.json"), { canRun: (j) => shared(j, other.q), onQueuedCancel: () => void other.q.pump() });
  other = makeQueue(path.join(d, "b.json"), { canRun: (j) => shared(j, A.q), onFinished: () => void A.q.pump() });
  await A.q.load();
  await other.q.load();
  const aJob = await A.q.add(song(1)); // 먼저 접수
  A.ctl.fail = true; // A의 시작 저장부터 실패
  const bJob = await other.q.add(song(2));
  void A.q.pump();
  assert.ok(await until(() => other.q.get(bJob.id)?.status === "done", 2000), "다른 대기열은 멈추지 않음");
  assert.equal(A.q.get(aJob.id).status, "queued");
  A.ctl.fail = false;
  assert.ok(await until(() => A.q.get(aJob.id)?.status === "done", 2000));
  await sleep(50);
  await clean(d);
});

test("운영처럼 `void q.pump()`로 불러 저장이 실패해도 처리 안 된 오류 없이 프로세스가 살아 있다", async () => {
  const d = await tmp();
  const script = path.join(d, "child.mjs");
  await writeFile(
    script,
    `import { createQueue } from ${JSON.stringify(QUEUE_URL)};
import { rename } from "node:fs/promises";
let fail = false;
const file = ${JSON.stringify(path.join(d, "q.json"))};
const q = createQueue({ file, retryDelays: [50], run: async () => ((fail = true), {}), renameImpl: async (a, b) => { if (fail) throw new Error("EIO"); return rename(a, b); } });
await q.load();
await q.add({ kind: "text2music", title: "c", track: { id: "c1" }, task: {} }); // add가 void q.pump()을 부름
setTimeout(() => console.log("살아 있음"), 400);
`
  );
  const r = spawnSync(process.execPath, [script], { encoding: "utf8", timeout: 10000 });
  assert.equal(r.status, 0, `종료 코드 ${r.status}, stderr ${r.stderr}`);
  assert.match(r.stdout, /살아 있음/);
  assert.doesNotMatch(r.stderr, /EIO/);
  await clean(d);
});

// ── 보정(Master msg_722b5a043ef6) ──
test("보정: 시작 저장 재시도를 기다리는 동안 pump를 여러 번 불러도 타이머 전 저장 시도는 늘지 않고, 그동안 상대 대기열은 진행, 타이머 뒤 정상 시작", async () => {
  const d = await tmp();
  let gate = false;
  let other;
  const A = makeQueue(path.join(d, "a.json"), { retryDelays: [300], canRun: (j) => gate && sharedTurn(j, other.q), onQueuedCancel: () => void other.q.pump() });
  other = makeQueue(path.join(d, "b.json"), { canRun: (j) => sharedTurn(j, A.q), onFinished: () => void A.q.pump() });
  await A.q.load();
  await other.q.load();
  const a = await A.q.add(song(1)); // 먼저 접수(아직 시작 안 함)
  A.ctl.fail = true;
  gate = true;
  await A.q.pump(); // 시작 저장 실패 → 재시도 대기(300ms)
  const n0 = A.ctl.renames;
  for (let i = 0; i < 4; i++) await A.q.pump(); // 이어서 4번
  const b = await other.q.add(song(2)); // 상대 대기열 진행 — 끝나면 A.pump()도 부른다
  assert.ok(await until(() => other.q.get(b.id)?.status === "done", 250), "기다리는 동안 상대 대기열은 진행");
  await sleep(50);
  assert.equal(A.ctl.renames, n0, "타이머 전 추가 저장 시도 0");
  assert.equal(A.ctl.runs.length, 0);
  assert.equal(A.q.get(a.id).status, "queued");
  A.ctl.fail = false;
  assert.ok(await until(() => A.q.get(a.id)?.status === "done", 1000), "타이머 뒤 정상 시작");
  assert.equal(A.ctl.runs.length, 1);
  await sleep(30);
  await clean(d);
});

test("보정: 먼저 줄 선 다른 저장(다른 범위 멈춤)에는 확정 전 시작 상태가 들어가지 않는다 — 시작 저장만 실패하면 메모리·파일·재로드 모두 대기", async () => {
  const d = await tmp();
  const file = path.join(d, "q.json");
  let gate = false;
  const { q, ctl } = makeQueue(file, { scopeRecords: true, retryDelays: [5000], canRun: () => gate });
  await q.load();
  const a = await q.add(song(1));
  // 다음 저장(+1): 다른 작업 Z 접수 저장을 붙잡아 둔다 → +2 멈춤 저장이 그 뒤에 줄 서고 → +3 A 시작 저장만 실패
  const base = ctl.renames; // load·접수 저장 뒤 횟수
  let open;
  ctl.gate = { promise: new Promise((r) => (open = r)) };
  ctl.gateAt = base + 1;
  ctl.failAt = new Set([base + 3]);
  const z = q.add(song(9));
  await sleep(5);
  const pausing = q.setPaused("https://free-image-studio.buylife.xyz", "other", true);
  await sleep(5);
  gate = true;
  const pumping = q.pump(); // A를 「만드는 중」으로 표시하고 시작 저장(4번)을 줄 세움
  assert.equal(q.get(a.id).status, "running");
  open();
  await z;
  await pausing;
  await pumping;
  assert.equal(ctl.runs.length, 0, "실행 0");
  assert.equal(q.get(a.id).status, "queued", "메모리 대기");
  const rows = JSON.parse(await readFile(file, "utf8")).jobs;
  assert.equal(rows.find((r) => r.id === a.id).status, "queued", "파일도 대기(멈춤 저장에 확정 전 「만드는 중」이 들어가지 않음)");
  assert.equal(rows.find((r) => r.id === a.id).startedAt, undefined);
  const again = makeQueue(file, { scopeRecords: true, canRun: () => false }).q;
  await again.load();
  assert.equal(again.get(a.id).status, "queued", "다시 켜도 대기(중단됨 아님)");
  await clean(d);
});

test("보정: 시작 저장이 확정 전일 때 취소하고 시작 저장이 실패하면, 파일·재로드 모두 취소", async () => {
  const d = await tmp();
  const file = path.join(d, "q.json");
  let gate = false;
  const { q, ctl } = makeQueue(file, { retryDelays: [5000], canRun: () => gate });
  await q.load();
  const a = await q.add(song(1));
  const base = ctl.renames;
  let open;
  ctl.gate = { promise: new Promise((r) => (open = r)) };
  ctl.gateAt = base + 1; // 다음 = 시작 저장, 붙잡았다가 실패 / 그다음 = 취소 저장(성공)
  ctl.failAt = new Set([base + 1]);
  gate = true;
  const pumping = q.pump();
  await sleep(5);
  const cancelling = q.cancel(a.id);
  open();
  await pumping;
  assert.equal(await cancelling, true);
  assert.equal(q.get(a.id).status, "cancelled");
  assert.equal(JSON.parse(await readFile(file, "utf8")).jobs[0].status, "cancelled");
  const again = makeQueue(file, { canRun: () => false }).q;
  await again.load();
  assert.equal(again.get(a.id).status, "cancelled");
  assert.equal(ctl.runs.length, 0);
  await clean(d);
});
