// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync,
  rmdirSync, unlinkSync, writeFileSync,
} from "node:fs";
import { hostname } from "node:os";
import { win32 as path } from "node:path";
import { Transform } from "node:stream";
import test from "node:test";
import { createStartupOwnerSessionAdapter } from "../src/startupOwnerSessionAdapter.mjs";

const BASE = "D:\\Tools\\fms-owner-w1";
// The Windows preflight verifies fixed NTFS and native non-reparse attributes
// on both path chains before selecting this exact volume and base identity.
const BASE_ID = "3663679476:10414574138328948";
const EXE = "D:\\Tools\\fms-owner-qa\\61913bc9f\\fms-owner-session-windows-amd64.exe";
const EXE_SHA = "e90bb2ddffd407d822d0156b21b5aa77d6005bf523beff832fcad98ecc876c26";
const EXE_BYTES = 5_008_384n;
const OPT_IN = process.platform === "win32" && process.arch === "x64" &&
  process.env.FMS_STARTUP_OWNER_SESSION_EXE_TEST === "NTFS:" + BASE_ID;
const SETTINGS = "engine-settings.json";
const LOCK = ".aimaster-data-owner.lock";
const SETTINGS_BYTES = '{"gen":4,"imageDir":"synthetic-images","modelsDir":"synthetic-models"}';
const CHANGED_SETTINGS = SETTINGS_BYTES.replace('"gen":4', '"gen":5');
const HELD = { state: "held", reason: "needs-check" };
const CONFIRMED = { state: "confirmed", effect: "memory" };
const token = () => randomBytes(16).toString("hex");
const id = (stat) => stat.dev + ":" + stat.ino;
const record = (dir, nonce, state) => ["aimaster-data-owner-v1", dir, nonce, state, ""].join("\n");

function checkedPath(entry, directory) {
  const stat = lstatSync(entry, { bigint: true });
  assert.equal(stat.isSymbolicLink(), false);
  assert.equal(directory ? stat.isDirectory() : stat.isFile(), true);
  assert.equal(realpathSync.native(entry), entry);
  assert.equal(stat.dev.toString(), BASE_ID.split(":")[0]);
  assert.ok(stat.ino > 0n);
  if (!directory) assert.equal(stat.nlink, 1n);
  return stat;
}

function stamp(stat) {
  return [id(stat), stat.size, stat.mtimeNs, stat.ctimeNs, stat.nlink].join(":");
}

function checkExecutable(expectedStamp) {
  for (const dir of ["D:\\", "D:\\Tools", "D:\\Tools\\fms-owner-qa", path.dirname(EXE)]) checkedPath(dir, true);
  const before = checkedPath(EXE, false);
  assert.equal(before.size, EXE_BYTES);
  if (expectedStamp) assert.equal(stamp(before), expectedStamp);
  const handle = openSync(EXE, "r");
  try {
    assert.equal(stamp(fstatSync(handle, { bigint: true })), stamp(before));
    assert.equal(createHash("sha256").update(readFileSync(handle)).digest("hex"), EXE_SHA);
    assert.equal(stamp(fstatSync(handle, { bigint: true })), stamp(before));
  } finally {
    closeSync(handle);
  }
  assert.equal(stamp(checkedPath(EXE, false)), stamp(before));
  return stamp(before);
}

function seed(root, fixtures) {
  const folder = path.join(root, "case-lock-" + token());
  const dir = path.join(folder, "FreeMusicEngine");
  mkdirSync(folder);
  fixtures.push(folder);
  mkdirSync(dir);
  const parentId = id(checkedPath(folder, true));
  const dataId = id(checkedPath(dir, true));
  const clean = record(dataId, token(), "clean");
  const settingsFile = path.join(dir, SETTINGS);
  const lockFile = path.join(dir, LOCK);
  writeFileSync(settingsFile, SETTINGS_BYTES, { flag: "wx" });
  writeFileSync(lockFile, clean, { flag: "wx" });
  return {
    settingsFile, lockFile,
    binding: Object.freeze({
      port: Object.freeze({}), listening: true, request: token(), path: dir, parentId, dataId,
      settingsId: id(checkedPath(settingsFile, false)), lockId: id(checkedPath(lockFile, false)),
      settings: SETTINGS_BYTES, clean,
    }),
  };
}

function fixtureUnchanged(fixture, lockBytes, settingsBytes) {
  const { binding, lockFile, settingsFile } = fixture;
  assert.equal(id(checkedPath(path.dirname(binding.path), true)), binding.parentId);
  assert.equal(id(checkedPath(binding.path, true)), binding.dataId);
  assert.deepEqual(readdirSync(binding.path).sort(), [LOCK, SETTINGS]);
  assert.equal(id(checkedPath(lockFile, false)), binding.lockId);
  assert.equal(id(checkedPath(settingsFile, false)), binding.settingsId);
  assert.equal(readFileSync(lockFile, "utf8"), lockBytes);
  assert.equal(readFileSync(settingsFile, "utf8"), settingsBytes);
}

function removeFixtures(root, rootId, fixtures) {
  assert.equal(path.dirname(root), BASE);
  assert.match(path.basename(root), /^lock-fms-owner-[a-f0-9]{32}$/);
  assert.equal(id(checkedPath(root, true)), rootId);
  const remaining = readdirSync(root);
  assert.ok(remaining.every((leaf) => fixtures.includes(path.join(root, leaf))));
  for (const leaf of remaining) {
    const folder = path.join(root, leaf);
    checkedPath(folder, true);
    for (const child of readdirSync(folder)) {
      assert.equal(child, "FreeMusicEngine");
      const dir = path.join(folder, child);
      checkedPath(dir, true);
      for (const file of readdirSync(dir)) {
        assert.ok(file === LOCK || file === SETTINGS);
        const entry = path.join(dir, file);
        checkedPath(entry, false);
        unlinkSync(entry);
      }
      rmdirSync(dir);
    }
    rmdirSync(folder);
  }
  rmdirSync(root);
  assert.throws(() => lstatSync(root), { code: "ENOENT" });
}

function launch(root, exeStamp, scenario, state, peers) {
  checkExecutable(exeStamp);
  const child = spawn(EXE, ["--startup-owner-session-v1"], {
    shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
    env: { SystemRoot: process.env.SystemRoot, FMS_DATA_OWNER_TESTROOT: root },
  });
  const kill = child.kill.bind(child);
  const peer = { child, kill, kills: 0, open: [], continues: [], delivered: [], output: "", stderr: "", events: [] };
  peers.push(peer);
  const watchdog = setTimeout(() => {
    peer.watchdog = true;
    kill();
  }, 15_000);
  watchdog.unref();
  peer.closed = new Promise((resolve) => {
    child.on("error", () => { peer.childError = true; });
    child.on("exit", (code, signal) => {
      peer.exit = { code, signal };
      peer.events.push("exit");
    });
    child.on("close", (code, signal) => {
      clearTimeout(watchdog);
      peer.done = true;
      peer.events.push("close");
      resolve({ code, signal });
    });
  });
  const stdin = child.stdin;
  const stdout = child.stdout;
  const write = stdin.write.bind(stdin);
  const end = stdin.end.bind(stdin);
  child.kill = (...args) => { peer.kills++; return kill(...args); };
  stdin.write = (frame, encoding, cb) => {
    peer.open.push(frame);
    return write(frame, encoding, cb);
  };
  stdin.end = (frame, encoding, cb) => {
    peer.continues.push(frame);
    if (scenario === "deadline") return stdin;
    if (scenario === "EOF") return end("", encoding, cb);
    peer.delivered.push(frame);
    return end(frame, encoding, cb);
  };
  stdout.on("data", (chunk) => {
    peer.output += chunk.toString("utf8");
    if (peer.output.length > 4096) {
      peer.overflow = true;
      kill();
    }
    if (scenario === "port-lost" && !peer.readinessSeen && peer.output.includes("\n")) {
      peer.readinessSeen = true;
      // The observer runs before the adapter's readiness listener. Revoke the
      // port after that listener returns and before its queued continuation.
      queueMicrotask(() => { state.current.listening = false; });
    }
  });
  stdout.on("end", () => { peer.events.push("stdout-end"); });
  child.stderr.on("data", (chunk) => { peer.stderr += chunk.toString("utf8"); });
  child.stderr.on("end", () => { peer.events.push("stderr-end"); });
  if (scenario === "ACK-lost") {
    // Drop only the adapter's view of the final frame. Observe the original
    // pipe and child lifecycle separately, including the actual final frame.
    const droppedFinal = new Transform({
      transform(chunk, _encoding, cb) {
        cb(null, peer.delivered.length ? undefined : chunk);
      },
    });
    child.stdout = stdout.pipe(droppedFinal);
  }
  return child;
}

function exactFrame(raw, state, request, nonce) {
  assert.equal(typeof raw, "string");
  const parsed = JSON.parse(raw);
  assert.match(parsed.nonce, /^[a-f0-9]{32}$/);
  assert.equal(raw, JSON.stringify({ state, request, nonce: nonce ?? parsed.nonce }) + "\n");
  return parsed.nonce;
}

test("opt-in Windows fixed QA executable and Node owner session integration", { skip: !OPT_IN }, async (t) => {
  assert.equal(hostname().toLowerCase(), "gt1_mega");
  assert.ok(process.env.SystemRoot);
  checkedPath("D:\\", true);
  checkedPath("D:\\Tools", true);
  assert.equal(id(checkedPath(BASE, true)), BASE_ID);
  const exeStamp = checkExecutable();
  const root = path.join(BASE, "lock-fms-owner-" + token());
  mkdirSync(root);
  const rootId = id(checkedPath(root, true));
  const peers = [];
  const fixtures = [];
  t.after(async () => {
    for (const peer of peers) if (!peer.done) peer.kill();
    await Promise.all(peers.map(({ closed }) => closed));
    removeFixtures(root, rootId, fixtures);
    checkExecutable(exeStamp);
  });

  for (const scenario of ["normal", "pre-arm-mismatch", "port-lost", "deadline", "EOF", "ACK-lost"]) {
    await t.test(scenario, { timeout: 18_000 }, async () => {
      const fixture = seed(root, fixtures);
      const { binding } = fixture;
      if (scenario === "pre-arm-mismatch") writeFileSync(fixture.settingsFile, CHANGED_SETTINGS, { flag: "r+" });
      const state = { current: { ...binding }, expired: false };
      const before = peers.length;
      const adapter = createStartupOwnerSessionAdapter({
        platform: process.platform,
        startChild: () => launch(root, exeStamp, scenario, state, peers),
        currentBinding: () => state.current,
        now: () => performance.now(),
        timeoutMs: scenario === "deadline" ? 2500 : 12_000,
        setTimer(fn, delay) { return setTimeout(() => { state.expired = true; fn(); }, delay); },
        clearTimer: clearTimeout,
      });
      const result = await adapter.run(binding);
      assert.deepEqual(result, scenario === "normal" ? CONFIRMED : HELD);
      assert.deepEqual(await adapter.run(binding), HELD);
      assert.equal(peers.length, before + 1);
      const peer = peers[before];
      const closed = await peer.closed;
      assert.equal(peer.watchdog || peer.childError || peer.overflow, undefined);
      assert.equal(peer.stderr, "");
      assert.deepEqual(peer.exit, closed);
      const events = peer.events;
      assert.equal(events.at(-1), "close");
      assert.ok(events.includes("stdout-end") && events.includes("stderr-end"));
      const { port, listening, ...proof } = binding;
      assert.deepEqual(peer.open, [JSON.stringify({ state: "open", ...proof }) + "\n"]);
      assert.ok(peer.kills <= 1);
      assert.equal(state.expired, scenario === "deadline");

      if (scenario === "pre-arm-mismatch") {
        assert.equal(peer.output, "");
        assert.equal(peer.continues.length, 0);
        assert.ok(closed.code !== 0 || closed.signal !== null);
        fixtureUnchanged(fixture, binding.clean, CHANGED_SETTINGS);
        return;
      }

      const frames = peer.output.match(/[^\n]*\n/g) ?? [];
      assert.equal(frames.join(""), peer.output);
      const nonce = exactFrame(frames[0], "ready", binding.request);
      const continueSent = scenario !== "port-lost";
      const continuedOnWire = scenario === "normal" || scenario === "ACK-lost";
      assert.equal(peer.continues.length, continueSent ? 1 : 0);
      if (continueSent) exactFrame(peer.continues[0], "continue", binding.request, nonce);
      assert.equal(peer.delivered.length, continuedOnWire ? 1 : 0);
      assert.equal(frames.length, continuedOnWire ? 2 : 1);
      if (continuedOnWire) {
        exactFrame(frames[1], "final", binding.request, nonce);
        if (scenario === "normal" || peer.kills === 0) {
          assert.deepEqual(closed, { code: 0, signal: null });
        }
        if (scenario === "normal") assert.equal(peer.kills, 0);
        // A missing final at stdout EOF can request termination before Node
        // delivers the original child's exit notification.
        if (scenario === "ACK-lost" && peer.kills === 1) assert.ok(closed.code === 0 || closed.signal !== null);
      } else {
        assert.ok(closed.code !== 0 || closed.signal !== null);
      }
      fixtureUnchanged(fixture, record(binding.dataId, nonce, "armed"), SETTINGS_BYTES);
    });
  }
});
