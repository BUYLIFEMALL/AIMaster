// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
// D: NTFS 합성 작업 전용. 제품 준비 어댑터나 회원 경로 복구기로 사용하지 않는다.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createModelProbe, MARKER_PREFIX } from "../src/modelProbe.mjs";
import { prepareMarkedTargetNative } from "../src/modelPrepare.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { createOwnerHelper, validOwnerId } from "../src/ownerHelper.mjs";
import { createMoveJournal, createNativePrepareJournal, decodeNativePrepareRecord, writeAtomic } from "../src/persist.mjs";

const self = fileURLToPath(import.meta.url);
const runFile = promisify(execFile);
const JOB = "Native-Prepare_1";
const TARGET = "Image_Model";
const PREFIX = "prepare-fms-owner-";
const CHILD = "--native-prepare-fixture";
const enabled = process.platform === "win32" && process.env.FMS_PREPARE_LAB === "1";
const stopAfterMkdir = 81;
const V2_CHILD = "--native-prepare-v2-fixture";
const V2_CASE = "prepare-v2-fms-owner-";
const V2_RECORD = "model-root-move.json";
const V2_STAGE = /^\.model-root-move\.stage-[\da-f-]{36}$/;
const V2_TARGETS = { image: "Image_Model", music: "Music_Model" };
const V2_DIRS = ["source-image", "source-music", ...Object.values(V2_TARGETS)];
const V2_FAULTS = ["multiple", "replace-before-w1", "replace-lost-w2", "exit-after-w1", "lost-w1", "lost-w2", "restart"];
const V2_EXIT = 82;
const v2Enabled = enabled && process.env.FMS_PREPARE_V2_NTFS === "1";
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

async function v2Root() {
  assert.ok(v2Enabled);
  const root = await fixtureRoot();
  assert.match(path.basename(root), /^v2-fms-owner-[a-f0-9]{32}$/);
  assert.equal(await fs.realpath(path.dirname(root)), path.dirname(root));
  assert.ok((await fs.lstat(root)).isDirectory());
  return root;
}

async function v2CaseGuard(dir) {
  assert.equal(path.dirname(dir), await v2Root());
  assert.match(path.basename(dir), /^prepare-v2-fms-owner-[\da-zA-Z]{6}$/);
  const s = await fs.lstat(dir, { bigint: true });
  assert.ok(s.isDirectory() && !s.isSymbolicLink());
  assert.equal(await fs.realpath(dir), dir);
  return `${s.dev}:${s.ino}`;
}

// Remove only this case's known files and empty directories, and only after all children have closed.
async function removeV2Case(dir) {
  await v2CaseGuard(dir);
  const files = [];
  const dirs = [];
  for (const name of await fs.readdir(dir)) {
    const full = path.join(dir, name);
    const info = await fs.lstat(full);
    assert.ok(!info.isSymbolicLink());
    if (name === V2_RECORD || V2_STAGE.test(name)) {
      assert.ok(info.isFile());
      files.push(full);
      continue;
    }
    assert.ok(V2_DIRS.includes(name));
    assert.ok(info.isDirectory());
    assert.equal(await fs.realpath(full), full);
    const entries = await fs.readdir(full);
    for (const child of entries) {
      assert.ok(Object.values(V2_TARGETS).includes(name));
      assert.equal(child, MARKER_PREFIX + JOB);
      const file = path.join(full, child);
      const st = await fs.lstat(file);
      assert.ok(!st.isSymbolicLink() && st.isFile());
      files.push(file);
    }
    dirs.push(full);
  }
  for (const file of files) await fs.unlink(file);
  for (const child of dirs) await fs.rmdir(child);
  assert.deepEqual(await fs.readdir(dir), []);
  await fs.rmdir(dir);
  await assert.rejects(fs.lstat(dir), { code: "ENOENT" });
}

async function setupV2(t, both = false) {
  await executablePaths();
  const dir = await fs.mkdtemp(path.join(await v2Root(), V2_CASE));
  const fixture = { dir, closed: true };
  t.after(async () => {
    assert.equal(fixture.closed, true, "자식 종료 미확인: 합성 자료 보존");
    await removeV2Case(dir);
  });
  await fs.mkdir(path.join(dir, "source-image"));
  if (both) await fs.mkdir(path.join(dir, "source-music"));
  return fixture;
}

async function readV2File(file, cap) {
  const entry = await fs.lstat(file, { bigint: true });
  assert.ok(!entry.isSymbolicLink() && entry.isFile() && entry.size <= BigInt(cap));
  assert.equal(await fs.realpath(file), file);
  const id = (s) => `${s.dev}:${s.ino}`;
  const handle = await fs.open(file, "r");
  try {
    const opened = await handle.stat({ bigint: true });
    assert.ok(opened.isFile() && id(opened) === id(entry) && opened.size === entry.size);
    const bytes = Buffer.alloc(Number(opened.size) + 1);
    let total = 0;
    let eof = false;
    while (total < bytes.length) {
      const result = await handle.read(bytes, total, bytes.length - total, total);
      if (result.bytesRead === 0) {
        eof = true;
        break;
      }
      total += result.bytesRead;
    }
    const final = await handle.stat({ bigint: true });
    const current = await fs.lstat(file, { bigint: true });
    assert.ok(!current.isSymbolicLink() && current.isFile() && id(current) === id(final) && current.size === final.size);
    return {
      bytes: bytes.subarray(0, total), eof, entryId: id(entry), openedId: id(opened), finalId: id(final),
      sizeBefore: Number(opened.size), sizeAfter: Number(final.size),
    };
  } finally {
    await handle.close();
  }
}

async function v2Bytes(dir) {
  await v2CaseGuard(dir);
  const file = path.join(dir, V2_RECORD);
  const entry = await fs.lstat(file).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (!entry) return null;
  const read = await readV2File(file, 65536);
  assert.ok(read.eof && read.sizeBefore === read.bytes.length && read.sizeAfter === read.bytes.length && read.entryId === read.finalId);
  return read.bytes;
}

async function prepareV2(dir, fault) {
  const parentId = await v2CaseGuard(dir);
  assert.ok(goodId(parentId));
  assert.ok(V2_FAULTS.includes(fault));
  const [exe] = await executablePaths();
  const paths = Object.fromEntries(Object.entries(V2_TARGETS).map(([kind, name]) => [kind, path.join(dir, name)]));
  const observed = createModelProbe({ allowed: [dir, ...Object.values(paths)] });
  const steps = [];
  const settings = { gen: 0, imageDir: "", modelsDir: "" };
  for (const [kind, target] of Object.entries(paths)) {
    const from = path.join(dir, `source-${kind}`);
    const stats = await fs.lstat(from, { bigint: true }).catch((error) => {
      if (kind !== "music" || error.code !== "ENOENT") throw error;
      return null;
    });
    if (!stats) continue;
    assert.ok(stats.isDirectory() && !stats.isSymbolicLink());
    assert.equal(await fs.realpath(from), from);
    assert.deepEqual(await fs.readdir(from), []);
    steps.push({ kind, method: "copy", from, to: target, fromId: `${stats.dev}:${stats.ino}` });
    settings[kind === "image" ? "imageDir" : "modelsDir"] = from;
  }

  const calls = [];
  const children = [];
  const saved = [];
  const events = [];
  const stages = new Map();
  let held = false;
  async function owns() {
    return held && await v2CaseGuard(dir) === parentId;
  }
  async function acquire() {
    if (held) return null;
    held = true;
    return {
      owns,
      async inspect() {
        assert.equal(await owns(), true);
        return { bytes: await v2Bytes(dir), stages: (await fs.readdir(dir)).filter((name) => V2_STAGE.test(name)), settings };
      },
      async openStage() {
        assert.equal(await owns(), true);
        const id = `.model-root-move.stage-${randomUUID()}`;
        const handle = await fs.open(path.join(dir, id), "wx");
        const stage = { closed: false, rev: null };
        stages.set(id, stage);
        events.push("open");
        return {
          id,
          async write(bytes) {
            assert.equal(await owns(), true);
            const next = decodeNativePrepareRecord(bytes);
            assert.ok(next);
            stage.rev = next.rev;
            await handle.writeFile(bytes);
            events.push(`write:${stage.rev}`);
            return (await handle.stat()).size;
          },
          async sync() {
            await handle.sync();
            events.push(`sync:${stage.rev}`);
            return true;
          },
          async close() {
            await handle.close();
            stage.closed = true;
            events.push(`close:${stage.rev}`);
            return true;
          },
        };
      },
      async replace(id) {
        assert.equal(await owns(), true);
        const stage = stages.get(id);
        assert.ok(stage?.closed && V2_STAGE.test(id));
        if (fault === "replace-before-w1" && stage.rev === 1) return false;
        await fs.rename(path.join(dir, id), path.join(dir, V2_RECORD));
        events.push(`replace:${stage.rev}`);
        const current = decodeNativePrepareRecord(await v2Bytes(dir));
        assert.ok(current && current.rev === stage.rev);
        saved.push({ rev: current.rev, phases: current.prepareNative.map((item) => item.phase), prepare: current.plan.intents[0].state });
        if (fault === "replace-lost-w2" && stage.rev === 3) throw new Error("합성 교체 응답 유실");
        return true;
      },
      async release() {
        await Promise.all(children.map(({ closed }) => closed));
        assert.ok([...stages.values()].every((stage) => stage.closed));
        held = false;
        events.push("release");
        return true;
      },
    };
  }

  const probe = {
    async directory(dirPath) {
      assert.equal(await owns(), true);
      const info = await observed.stat(dirPath);
      if (!info.exists) return null;
      return { ...info, realpath: await observed.realpath(dirPath) };
    },
    async children(target) {
      assert.ok(Object.values(paths).includes(target));
      assert.equal(await owns(), true);
      assert.equal(await observed.realpath(target), target);
      return fs.readdir(target);
    },
    async readMarker(target, jobId) {
      assert.ok(Object.values(paths).includes(target));
      assert.equal(jobId, JOB);
      assert.equal(await owns(), true);
      assert.equal(await observed.realpath(target), target);
      return readV2File(path.join(target, MARKER_PREFIX + jobId), 256);
    },
  };

  async function runOwner(op, name, invoke) {
    assert.equal(await owns(), true);
    const record = decodeNativePrepareRecord(await v2Bytes(dir));
    const current = record.prepareNative.find((item) => item.name === name);
    assert.equal(current?.phase, op === "W1" ? "mkdir-intent" : "marker-intent");
    assert.equal(record.plan.intents[0].state, "intent");
    calls.push({ op, name, rev: record.rev });
    const from = children.length;
    const drop = fault === `lost-${op.toLowerCase()}`;
    const helper = createOwnerHelper({
      exePath: exe,
      spawn(command, args, options) {
        // Reject any auxiliary command. The helper can only terminate its own child on timeout.
        assert.equal(command, exe);
        const child = spawn(command, args, drop ? { ...options, stdio: ["pipe", "ignore", "pipe"] } : options);
        const closed = new Promise((resolve) => child.once("close", (code, signal) => resolve({ code, signal })));
        children.push({ pid: child.pid, closed });
        return child;
      },
    });
    const result = await invoke(helper);
    assert.equal(children.length, from + 1);
    const child = children[from];
    const status = await child.closed;
    assert.ok(Number.isInteger(child.pid) && child.pid > 0);
    assert.deepEqual(status, { code: 0, signal: null });
    events.push(`child-closed:${op}`);
    if (fault === "exit-after-w1" && op === "W1") {
      assert.equal(result.ok, true);
      process.stdout.write(JSON.stringify({ state: "interrupted", calls, saved, events, closed: true, pid: process.pid }), () => process.exit(V2_EXIT));
      await new Promise(() => {});
    }
    return result;
  }

  const owner = {
    mkdirOwned(parent, id, name) {
      assert.equal(parent, dir);
      assert.equal(id, parentId);
      assert.ok(Object.values(V2_TARGETS).includes(name));
      return runOwner("W1", name, (helper) => helper.mkdirOwned(parent, id, name));
    },
    openOwned(target, id, jobId) {
      assert.ok(Object.values(paths).includes(target));
      assert.equal(jobId, JOB);
      return runOwner("W2", path.basename(target), (helper) => helper.openOwned(target, id, jobId));
    },
  };
  const journal = createNativePrepareJournal({ acquire, issueJobId: () => JOB });
  const result = await prepareMarkedTargetNative({ plan: { genBefore: 0, steps }, journal, owner, probe });
  await Promise.all(children.map(({ closed }) => closed));
  assert.ok(!held);
  return { ...result, calls, saved, events, closed: true, pid: process.pid };
}

async function runV2Process(fixture, fault) {
  assert.equal(fixture.closed, true);
  fixture.closed = false;
  let output;
  try {
    const value = await runFile(process.execPath, [self, V2_CHILD, fixture.dir, fault], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, windowsHide: true,
    });
    assert.notEqual(fault, "exit-after-w1");
    output = JSON.parse(value.stdout);
  } catch (error) {
    if (fault !== "exit-after-w1" || error.code !== V2_EXIT) throw error;
    output = JSON.parse(error.stdout);
    assert.equal(output.state, "interrupted");
  }
  assert.equal(output.closed, true);
  assert.notEqual(output.pid, process.pid);
  fixture.closed = true;
  return output;
}

async function v2Evidence(dir) {
  await v2CaseGuard(dir);
  const contents = {};
  const ids = {};
  for (const name of (await fs.readdir(dir)).sort()) {
    const knownDir = V2_DIRS.includes(name);
    assert.ok(knownDir || name === V2_RECORD || V2_STAGE.test(name));
    const full = path.join(dir, name);
    const st = await fs.lstat(full, { bigint: true });
    assert.ok(!st.isSymbolicLink());
    ids[name] = `${st.dev}:${st.ino}`;
    if (knownDir) {
      assert.ok(st.isDirectory());
      assert.equal(await fs.realpath(full), full);
      contents[name] = {};
      for (const leaf of await fs.readdir(full)) {
        assert.equal(leaf, MARKER_PREFIX + JOB);
        const marker = await readV2File(path.join(full, leaf), 256);
        contents[name][leaf] = marker.bytes;
        ids[`${name}/${leaf}`] = marker.entryId;
      }
    } else {
      const measured = await readV2File(full, 65536);
      assert.equal(measured.entryId, ids[name]);
      contents[name] = measured.bytes;
    }
  }
  return { contents, ids };
}

if (process.argv[2] === V2_CHILD) {
  const [, , , dir, fault] = process.argv;
  process.stdout.write(JSON.stringify(await prepareV2(dir, fault)));
} else if (process.argv[2] === CHILD) {
  const [, , , mode, dir, source] = process.argv;
  if (mode === "observe") process.stdout.write(JSON.stringify(await observeAfterRestart(dir)));
  else if (mode === "stop-after-mkdir") await prepare(dir, source, mode);
  else if (mode === "lost-reply" || mode === "timeout") {
    process.stdout.write(JSON.stringify(await prepare(dir, source, mode)));
  }
  else throw new Error("합성 시험 모드가 아닙니다.");
} else {
  const v2Opts = { skip: !v2Enabled };
  test("v2 NTFS — 두 복사 대상의 준비 순서와 마지막 표식·상위 완료를 같은 기록으로 확인", v2Opts, async (t) => {
    const f = await setupV2(t, true);
    const first = await runV2Process(f, "multiple");
    assert.deepEqual([first.state, first.jobId, first.rev], ["prepared", JOB, 8], first.detail);
    assert.deepEqual(first.calls, [
      { op: "W1", name: V2_TARGETS.image, rev: 1 }, { op: "W2", name: V2_TARGETS.image, rev: 3 },
      { op: "W1", name: V2_TARGETS.music, rev: 5 }, { op: "W2", name: V2_TARGETS.music, rev: 7 },
    ]);
    assert.deepEqual(first.saved.map(({ rev }) => rev), [...Array(9).keys()]);
    assert.deepEqual(first.saved.map(({ prepare }) => prepare), [...Array(8).fill("intent"), "done"]);
    assert.deepEqual(first.saved.map(({ phases }) => phases), [
      ["pending", "pending"], ["mkdir-intent", "pending"], ["mkdir-confirmed", "pending"], ["marker-intent", "pending"],
      ["marker-confirmed", "pending"], ["marker-confirmed", "mkdir-intent"], ["marker-confirmed", "mkdir-confirmed"],
      ["marker-confirmed", "marker-intent"], ["marker-confirmed", "marker-confirmed"],
    ]);
    assert.deepEqual(first.events.at(-1), "release");
    assert.deepEqual(first.events.filter((entry) => entry.startsWith("child-closed:")), ["child-closed:W1", "child-closed:W2", "child-closed:W1", "child-closed:W2"]);
    const storageOps = first.events.filter((entry) => !entry.startsWith("child-closed:") && entry !== "release");
    assert.deepEqual(storageOps, [...Array(9).keys()].flatMap((rev) => ["open", `write:${rev}`, `sync:${rev}`, `close:${rev}`, `replace:${rev}`]));
    const evidence = await v2Evidence(f.dir);
    assert.deepEqual(Object.keys(evidence.contents).sort(), [...V2_DIRS, V2_RECORD].sort());
    for (const name of Object.values(V2_TARGETS)) assert.deepEqual(evidence.contents[name], { [MARKER_PREFIX + JOB]: Buffer.from(JOB) });
    const last = decodeNativePrepareRecord(evidence.contents[V2_RECORD]);
    const id = await v2CaseGuard(f.dir);
    for (const row of last.prepareNative) {
      assert.deepEqual([row.parentId, row.targetId], [id, evidence.ids[row.name]]);
    }
    const v1 = createMoveJournal({ file: path.join(f.dir, V2_RECORD), fs: { readFile: fs.readFile, lstat: fs.lstat } });
    assert.deepEqual(await v1.read(), { blocked: "version-2" });
    const again = await runV2Process(f, "restart");
    assert.deepEqual([again.state, again.detail, again.calls, again.saved, again.events], ["needs-check", "prior-record", [], [], ["release"]]);
    assert.notEqual(again.pid, first.pid);
    assert.deepEqual(await v2Evidence(f.dir), evidence);
  });

  const v2Failures = [
    ["replace-before-w1", "needs-check", "record-unconfirmed", 0, "pending", 0, false, false],
    ["replace-lost-w2", "needs-check", "record-unconfirmed", 3, "marker-intent", 1, true, false],
    ["exit-after-w1", "interrupted", undefined, 1, "mkdir-intent", 1, true, false],
    ["lost-w1", "needs-check", "mkdir-unknown", 1, "mkdir-intent", 1, true, false],
    ["lost-w2", "needs-check", "marker-unknown", 3, "marker-intent", 2, true, true],
  ];
  for (const [fault, state, detail, rev, phase, count, hasTarget, hasMarker] of v2Failures) {
    test(`v2 NTFS — ${fault}: 기록·대상을 보존하고 새 프로세스에서 쓰기를 보류`, v2Opts, async (t) => {
      const f = await setupV2(t);
      const first = await runV2Process(f, fault);
      assert.deepEqual([first.state, first.detail, first.calls.length], [state, detail, count]);
      assert.equal(first.events.filter((entry) => entry.startsWith("child-closed:")).length, count);
      assert.equal(first.events.at(-1), state === "interrupted" ? "child-closed:W1" : "release");
      const evidence = await v2Evidence(f.dir);
      const { contents } = evidence;
      const record = decodeNativePrepareRecord(contents[V2_RECORD]);
      assert.equal(record.rev, rev);
      assert.equal(record.plan.intents[0].state, "intent");
      assert.equal(record.prepareNative[0].phase, phase);
      assert.deepEqual(contents["source-image"], {});
      assert.deepEqual(contents[V2_TARGETS.image], hasTarget ? (hasMarker ? { [MARKER_PREFIX + JOB]: Buffer.from(JOB) } : {}) : undefined);
      const stage = Object.keys(contents).find((name) => V2_STAGE.test(name));
      if (fault === "replace-before-w1") assert.equal(decodeNativePrepareRecord(contents[stage]).rev, 1);
      else assert.equal(stage, undefined);
      const again = await runV2Process(f, "restart");
      assert.deepEqual([again.state, again.detail, again.calls, again.saved, again.events], ["needs-check", "prior-record", [], [], ["release"]]);
      assert.notEqual(again.pid, first.pid);
      assert.deepEqual(await v2Evidence(f.dir), evidence);
    });
  }

  test("v2 NTFS — 저널이 없어도 남은 임시 기록의 바이트를 그대로 보존", v2Opts, async (t) => {
    const f = await setupV2(t);
    await v2CaseGuard(f.dir);
    const name = `.model-root-move.stage-${randomUUID()}`;
    const partial = Buffer.from('{"format":2,');
    await fs.writeFile(path.join(f.dir, name), partial, { flag: "wx" });
    const evidence = await v2Evidence(f.dir);
    assert.deepEqual(evidence.contents, { [name]: partial, "source-image": {} });
    const result = await runV2Process(f, "restart");
    assert.deepEqual([result.state, result.detail, result.calls, result.saved, result.events], ["needs-check", "prior-record", [], [], ["release"]]);
    assert.deepEqual(await v2Evidence(f.dir), evidence);
  });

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
