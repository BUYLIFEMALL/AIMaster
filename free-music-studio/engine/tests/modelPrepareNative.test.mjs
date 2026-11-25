// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
// D: NTFS 합성 작업 전용. 제품 준비 어댑터나 회원 경로 복구기로 사용하지 않는다.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createModelProbe, MARKER_PREFIX } from "../src/modelProbe.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { createOwnerHelper, validOwnerId } from "../src/ownerHelper.mjs";
import { createMoveJournal, writeAtomic } from "../src/persist.mjs";

const self = fileURLToPath(import.meta.url);
const runFile = promisify(execFile);
const JOB = "Native-Prepare_1";
const TARGET = "Image_Model";
const PREFIX = "prepare-fms-owner-";
const CHILD = "--native-prepare-fixture";
const enabled = process.platform === "win32" && process.env.FMS_PREPARE_LAB === "1";
const stopAfterMkdir = 81;
const hashes = [
  "03a31a09f330cb60af8ecd2d57ff46e20a4033baae07d7819b52dbd959e9c90e",
  "89c6d9a747ddec7d95d159655fe6b02cc97b69d487cc95e7b69de8743b66ccbd",
];

async function fixtureRoot() {
  assert.ok(enabled && process.env.ELECTRON_RUN_AS_NODE === "1", "설치 Electron을 Node로 실행해야 함");
  assert.equal(path.basename(process.execPath).toLowerCase(), "freemusicengine.exe");
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.match(root, /^D:\\Tools\\fms-owner-w1\\[\w-]*fms-owner[\w-]*$/i);
  assert.equal(await fs.realpath(root), root);
  return root;
}

async function executablePaths() {
  const exes = [];
  for (const [i, exe] of [process.env.FMS_OWNER_EXE, process.env.FMS_OWNER_TEST_EXE].entries()) {
    assert.ok(exe && path.isAbsolute(exe), "고정 r5 실행 파일 필요");
    const canonical = await fs.realpath(exe);
    const hash = createHash("sha256").update(await fs.readFile(canonical)).digest("hex");
    assert.equal(hash, hashes[i]);
    exes.push(canonical);
  }
  return exes;
}

async function setup(t) {
  const root = await fixtureRoot();
  await executablePaths();
  const dir = await fs.mkdtemp(path.join(root, PREFIX));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return { dir, target: path.join(dir, TARGET), source: await fs.mkdtemp(path.join(dir, "source-")), marker: path.join(dir, TARGET, MARKER_PREFIX + JOB) };
}

const freshRecord = (parentId) => ({ jobId: JOB, parentId, name: TARGET, targetId: null, mkdir: "intent", marker: null });
const goodId = (id) => validOwnerId(id) && !id.endsWith(":0");

async function fixture(dir, fault) {
  const root = await fixtureRoot();
  assert.equal(path.dirname(dir), root);
  assert.ok(path.basename(dir).startsWith(PREFIX));
  assert.equal(await fs.realpath(dir), dir);
  const target = path.join(dir, TARGET);
  const stageFile = path.join(dir, "prepare-fixture.json");
  const journalFile = path.join(dir, "fixture-move.json");
  const probe = createModelProbe({ allowed: [dir, target] });
  const idAt = async (p) => {
    const info = await probe.stat(p);
    if (!info.exists) return null;
    await probe.realpath(p);
    return `${info.dev}:${info.ino}`;
  };
  const store = {
    readFile: (p) => fs.readFile(p, "utf8"),
    async writeFile(p, content) {
      const handle = await fs.open(p, "wx");
      try {
        await handle.writeFile(content, "utf8");
        await handle.sync();
      } finally {
        await handle.close();
      }
    },
    async rename(from, to) {
      if (to === stageFile) {
        const stage = JSON.parse(await fs.readFile(from, "utf8"));
        if ((fault === "record-w1" && stage.mkdir === "intent") ||
            (fault === "record-w2" && stage.marker === "intent")) throw new Error("fixture record failure");
      }
      await fs.rename(from, to);
    },
    // 실패한 시험 임시 파일은 디버깅 근거로 남기고, 시험 전체가 끝날 때 fixture와 함께 정리한다.
    async rm() {},
  };
  const journal = createMoveJournal({ file: journalFile, fs: store });
  const readStage = async () => JSON.parse(await fs.readFile(stageFile, "utf8"));
  async function writeStage(stage) {
    await writeAtomic(store, stageFile, JSON.stringify(stage));
    assert.deepEqual(await readStage(), stage);
  }
  return { target, stageFile, journalFile, journal, idAt, probe, readStage, writeStage };
}

async function observeAfterRestart(dir) {
  const f = await fixture(dir);
  const record = await f.journal.read();
  let stage;
  try {
    stage = await f.readStage();
  } catch {
    stage = null;
  }
  let targetId;
  let marker = "unconfirmed";
  try {
    targetId = await f.idAt(f.target);
    if (!targetId) marker = "missing";
    if (stage?.jobId === JOB && targetId && stage.targetId === targetId && stage.parentId === await f.idAt(dir)) {
      marker = (await f.probe.marker(f.target, JOB)) ? "valid" : "missing";
    }
  } catch {
    marker = "unconfirmed";
  }
  return {
    pid: process.pid,
    state: "needs-check",
    parentId: await f.idAt(dir),
    targetId,
    marker,
    stage,
    prepare: record?.journal?.intents[0]?.state ?? null,
    actions: [],
  };
}

async function prepare(dir, source, fault) {
  const f = await fixture(dir, fault);
  const calls = [];
  const hold = (reason) => ({ state: "needs-check", reason, calls, pid: process.pid });
  if (await f.journal.read()) return hold("prior-record");
  const [exe, tagged] = await executablePaths();
  assert.equal(path.dirname(source), dir);
  assert.ok(path.basename(source).startsWith("source-"));
  const sourceStat = await fs.lstat(source, { bigint: true });
  assert.ok(sourceStat.isDirectory() && !sourceStat.isSymbolicLink());
  assert.equal(await fs.realpath(source), source);
  const steps = [{ kind: "image", method: "copy", from: source, fromId: `${sourceStat.dev}:${sourceStat.ino}`, to: f.target }];
  await f.journal.start({ jobId: JOB, genBefore: 0, steps, ops: rootMoveOps({ ok: true, steps }) });
  await f.journal.intent(0, "prepare");
  const owner = createOwnerHelper({ exePath: exe });
  const parentId = await f.idAt(dir);
  assert.ok(goodId(parentId));
  let stage = freshRecord(parentId);
  async function beforeCall(op) {
    try {
      await f.writeStage(stage);
    } catch (error) {
      if (error.message !== "fixture record failure") throw error;
      return false;
    }
    const saved = await f.journal.read();
    assert.deepEqual(saved.journal.intents, [{ i: 0, op: "prepare", state: "intent" }]);
    assert.deepEqual(await f.readStage(), stage);
    calls.push(op);
    return true;
  }

  if (!(await beforeCall("mkdirOwned"))) return hold("record");
  const made = await owner.mkdirOwned(dir, parentId, TARGET);
  if (!made.ok || !goodId(made.id)) return hold(made.code);
  stage = { ...stage, targetId: made.id, mkdir: "done" };
  await f.writeStage(stage);
  if (fault === "stop-after-mkdir") process.exit(stopAfterMkdir);

  if (await f.idAt(f.target) !== stage.targetId || await f.idAt(dir) !== stage.parentId ||
      (await fs.readdir(f.target)).length !== 0) return hold("changed");
  stage = { ...stage, marker: "intent" };
  let writer = owner;
  if (fault === "lost-reply") {
    writer = createOwnerHelper({
      exePath: exe,
      spawn: (cmd, args, options) => spawn(cmd, args, { ...options, stdio: ["pipe", "ignore", "pipe"] }),
    });
  }
  if (fault === "timeout") {
    const delayed = path.join(dir, "fms-owner-delayed.exe");
    await fs.copyFile(tagged, delayed);
    await fs.writeFile(delayed + ".delay-ms", "8500", { flag: "wx" });
    writer = createOwnerHelper({ exePath: delayed, timeoutMs: 3000 });
  }
  if (!(await beforeCall("openOwned"))) return hold("record");
  if (fault === "replace") {
    await fs.rename(f.target, path.join(dir, "former-target"));
    await fs.mkdir(f.target);
    await fs.writeFile(path.join(f.target, "keep"), "replacement", { flag: "wx" });
  }
  const marked = await writer.openOwned(f.target, stage.targetId, JOB);
  if (!marked.ok || marked.written !== true) return hold(marked.code);
  if ((await f.probe.marker(f.target, JOB)) !== true || await f.idAt(f.target) !== stage.targetId ||
      await f.idAt(dir) !== stage.parentId) return hold("verify");
  await f.writeStage({ ...stage, marker: "done" });
  await f.journal.done(0);
  return { state: "prepared", calls, pid: process.pid };
}

async function runInNewElectron(mode, dir, source = "") {
  const { stdout } = await runFile(process.execPath, [self, CHILD, mode, dir, source], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, windowsHide: true, timeout: 20000,
  });
  return JSON.parse(stdout);
}

async function records(dir) {
  const f = await fixture(dir);
  const high = await fs.readFile(f.journalFile, "utf8");
  const low = await fs.readFile(f.stageFile, "utf8").catch((e) => {
    if (e.code !== "ENOENT") throw e;
    return null;
  });
  return [high, low];
}

if (process.argv[2] === CHILD) {
  const [, , , mode, dir, source] = process.argv;
  if (mode === "observe") process.stdout.write(JSON.stringify(await observeAfterRestart(dir)));
  else if (mode === "stop-after-mkdir") await prepare(dir, source, mode);
  else if (mode === "lost-reply" || mode === "timeout") {
    process.stdout.write(JSON.stringify(await prepare(dir, source, mode)));
  }
  else throw new Error("합성 시험 모드가 아닙니다.");
} else {
  const opts = { skip: !enabled };
  test("합성 연동 — W1/W2 의도 완료를 확인하고 prepare 단계만 확정", opts, async (t) => {
    const { dir, target, source, marker } = await setup(t);
    const result = await prepare(dir, source);
    assert.equal(result.state, "prepared", result.reason);
    assert.deepEqual(result.calls, ["mkdirOwned", "openOwned"]);
    const f = await fixture(dir);
    assert.deepEqual(await f.readStage(), { ...freshRecord(await f.idAt(dir)), targetId: await f.idAt(target), mkdir: "done", marker: "done" });
    assert.deepEqual((await f.journal.read()).journal.intents, [{ i: 0, op: "prepare", state: "done" }]);
    assert.deepEqual(await fs.readdir(target), [MARKER_PREFIX + JOB]);
    assert.deepEqual(await fs.readFile(marker), Buffer.from(JOB, "utf8"));
    assert.deepEqual(await fs.readdir(source), []);
  });

  test("합성 연동 — W1 의도 교체가 실패하면 보조 명령 0회", opts, async (t) => {
    const { dir, target, source } = await setup(t);
    const result = await prepare(dir, source, "record-w1");
    assert.deepEqual(result.calls, []);
    assert.equal(result.reason, "record");
    await assert.rejects(fs.lstat(target), { code: "ENOENT" });
    const [high, low] = await records(dir);
    assert.equal(JSON.parse(high).intents[0].state, "intent");
    assert.equal(low, null);
  });

  test("합성 연동 — W2 의도 교체가 실패하면 W1 기록 그대로, 표식 호출 0회", opts, async (t) => {
    const { dir, target, source } = await setup(t);
    const result = await prepare(dir, source, "record-w2");
    assert.deepEqual(result.calls, ["mkdirOwned"]);
    assert.equal(result.reason, "record");
    assert.deepEqual(await fs.readdir(target), []);
    const f = await fixture(dir);
    assert.deepEqual(await f.readStage(), { ...freshRecord(await f.idAt(dir)), targetId: await f.idAt(target), mkdir: "done" });
    assert.equal((await f.journal.read()).journal.intents[0].state, "intent");
  });

  test("합성 연동 — W1 직후 자식 종료, 재기동은 빈 대상과 기록을 보존", opts, async (t) => {
    const { dir, target, source } = await setup(t);
    await assert.rejects(runInNewElectron("stop-after-mkdir", dir, source), { code: stopAfterMkdir });
    const before = await records(dir);
    const observed = await runInNewElectron("observe", dir);
    assert.notEqual(observed.pid, process.pid);
    assert.equal(observed.state, "needs-check");
    assert.equal(observed.prepare, "intent");
    assert.equal(observed.stage.mkdir, "done");
    assert.equal(observed.stage.marker, null);
    assert.equal(observed.targetId, observed.stage.targetId);
    assert.equal(observed.marker, "missing");
    assert.deepEqual(observed.actions, []);
    assert.deepEqual(await fs.readdir(target), []);
    assert.deepEqual(await records(dir), before);
    assert.deepEqual((await prepare(dir, source)).calls, []);
  });

  for (const [fault, expectation] of [["lost-reply", "valid"], ["timeout", "unconfirmed"]]) {
    test(`합성 연동 — W2 ${fault}, 재기동은 미확정 기록·남은 표식 보존`, opts, async (t) => {
      const { dir, source, marker } = await setup(t);
      const result = await runInNewElectron(fault, dir, source);
      assert.equal(result.state, "needs-check");
      assert.equal(result.reason, "IO");
      assert.deepEqual(result.calls, ["mkdirOwned", "openOwned"]);
      const before = await records(dir);
      const bytes = await fs.readFile(marker);
      assert.deepEqual(bytes, Buffer.from(fault === "lost-reply" ? JOB : "", "utf8"));
      const observed = await runInNewElectron("observe", dir);
      assert.notEqual(observed.pid, result.pid);
      assert.equal(observed.state, "needs-check");
      assert.equal(observed.prepare, "intent");
      assert.equal(observed.stage.marker, "intent");
      assert.equal(observed.marker, expectation);
      assert.deepEqual(observed.actions, []);
      assert.deepEqual(await records(dir), before);
      assert.deepEqual(await fs.readFile(marker), bytes);
      assert.deepEqual((await prepare(dir, source)).calls, []);
    });
  }

  test("합성 연동 — 표식 직전 대상 교체 또는 기존 대상은 보존하고 완료 0회", opts, async (t) => {
    const replaced = await setup(t);
    const swap = await prepare(replaced.dir, replaced.source, "replace");
    assert.equal(swap.reason, "OWNER_MISMATCH");
    assert.deepEqual(swap.calls, ["mkdirOwned", "openOwned"]);
    assert.deepEqual(await fs.readdir(replaced.target), ["keep"]);
    assert.deepEqual(await fs.readdir(path.join(replaced.dir, "former-target")), []);
    assert.equal((await observeAfterRestart(replaced.dir)).prepare, "intent");

    const duplicate = await setup(t);
    await fs.mkdir(duplicate.target);
    await fs.writeFile(path.join(duplicate.target, "keep"), "duplicate", { flag: "wx" });
    const conflict = await prepare(duplicate.dir, duplicate.source);
    assert.equal(conflict.reason, "EEXIST");
    assert.deepEqual(conflict.calls, ["mkdirOwned"]);
    assert.deepEqual(await fs.readdir(duplicate.target), ["keep"]);
    assert.equal(await fs.readFile(path.join(duplicate.target, "keep"), "utf8"), "duplicate");
    const observed = await observeAfterRestart(duplicate.dir);
    assert.equal(observed.prepare, "intent");
    assert.equal(observed.stage.targetId, null);
  });
}
