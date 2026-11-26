// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import test from "node:test";
import { readStartupBoundary } from "../src/startupReadBoundary.mjs";
import { createStartupOwnerReadAdapter } from "../src/startupOwnerReadAdapter.mjs";

const EXE = "D:\\fixed\\fms-owner.exe";
const PARENT = "D:\\synthetic";
const PARENT_ID = "11:99";
const DIR_ID = "11:100";
const SETTINGS_ID = "11:101";
const LOCK_ID = "11:102";
const LEAF = "FreeMusicEngine";
const SETTINGS = "engine-settings.json";
const LOCK = ".aimaster-data-owner.lock";
const JOURNAL = "model-root-move.json";
const REVISION = ".model-root-move.rev-0001";
const OPS = ["version", "volumeInfo", "mkdirOwned", "openOwned", "createAdoptLock", "readAdoptLock",
  "listTargetChildren", "readStartupEvidence"];
const EXE_BYTES = Buffer.from("pinned synthetic executable bytes");
const SHA = createHash("sha256").update(EXE_BYTES).digest("hex");
const SETTINGS_VALUE = { imageDir: "D:\\synthetic\\image", extra: { keep: [true, 6] } };
const SETTINGS_BYTES = Buffer.from(JSON.stringify(SETTINGS_VALUE, null, 2));
const LOCK_BYTES = Buffer.from(["aimaster-data-owner-v1", DIR_ID, "a".repeat(32), "clean", ""].join("\n"));
const unknown = { state: "failed", reason: "needs-check", detail: "probe-unproven" };

function mockFiles() {
  const state = {
    inode: 20n, bytes: Buffer.from(EXE_BYTES), openCount: 0, closeCount: 0, stats: 0, path: EXE,
    type: "file", closeError: false,
  };
  const stat = () => ({
    isFile: () => state.type === "file", isSymbolicLink: () => state.type === "link", dev: 11n,
    ino: state.inode, size: BigInt(state.bytes.length), mtimeNs: 1n, ctimeNs: 2n,
  });
  const files = {
    async lstat(file, options) {
      state.stats++;
      assert.equal(file, EXE);
      assert.deepEqual(options, { bigint: true });
      if (state.type === "missing") throw Object.assign(new Error("private file"), { code: "ENOENT" });
      return stat();
    },
    async realpath(file) { assert.equal(file, EXE); return state.path; },
    async open(file, flags) {
      assert.equal(file, EXE);
      assert.equal(flags, "r");
      state.openCount++;
      const captured = stat();
      const body = Buffer.from(state.bytes);
      return {
        async stat() { return captured; },
        async read(buf, offset, length, position) {
          assert.equal(offset, position);
          const found = body.subarray(position, position + Math.min(7, length));
          found.copy(buf, offset);
          return { bytesRead: found.length };
        },
        async close() {
          state.closeCount++;
          if (state.closeError) throw new Error("synthetic close failed");
        },
      };
    },
  };
  return { state, files };
}

function normalResult(request, mode = "existing") {
  if (request.op === "version") return { version: "r6", protocol: 1, ops: OPS };
  if (request.args.phase === "lookup") {
    const exists = mode !== "missing-dir";
    return { phase: "lookup", lookup: {
      parentId: PARENT_ID, name: LEAF, parentKind: "directory", parentPlain: true,
      supported: true, direct: true, complete: true, kind: exists ? "directory" : "absent",
      childId: exists ? DIR_ID : null, childPlain: exists ? true : null,
    } };
  }
  if (mode === "missing-settings") return observation();
  return observation([file(SETTINGS, SETTINGS_ID, SETTINGS_BYTES), file(LOCK, LOCK_ID, LOCK_BYTES)]);
}

function file(name, id, bytes) {
  return {
    entry: { name, id, kind: "file", plain: true },
    body: { name, proof: {
      dirId: DIR_ID, entryId: id, openedId: id, finalId: id, kind: "file", plain: true, linkCount: 1,
      eof: true, length: bytes.length, base64: bytes.toString("base64"),
    } },
  };
}

function observation(items = []) {
  return { phase: "observe", list: { dirId: DIR_ID, kind: "directory", plain: true, complete: true,
    entries: items.map(({ entry }) => entry) }, files: items.map(({ body }) => body) };
}

const replyFrame = (request, result) => JSON.stringify({ id: request.id, ok: true, result }) + "\n";

function mock({ mode, options = {}, onSpawn } = {}) {
  const log = [];
  const { state, files } = mockFiles();
  const spawn = (exe, argv, settings) => {
    assert.equal(exe, EXE);
    assert.deepEqual(argv, []);
    assert.equal(settings.shell, false);
    assert.equal(settings.windowsHide, true);
    assert.deepEqual(Object.keys(settings.env).filter((key) => key !== "SystemRoot"), []);
    const child = new EventEmitter();
    child.pid = 12 + log.length;
    child.kills = 0;
    child.kill = () => { child.kills++; };
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    let input = "";
    const record = { child, request: null };
    log.push(record);
    child.stdin = new Writable({
      write(chunk, _encoding, callback) { input += chunk; callback(); },
      final(callback) {
        callback();
        const request = JSON.parse(input);
        assert.match(input, /^[^\r\n]+\n$/);
        record.request = request;
        setImmediate(() => {
          const respond = (raw = replyFrame(request, normalResult(request, mode)), close = [0, null]) => {
            child.stdout.end(raw);
            child.stderr.end();
            setImmediate(() => child.emit("close", ...close));
          };
          if (onSpawn) onSpawn({ request, child, respond, state });
          else respond();
        });
      },
    });
    return child;
  };
  const probe = createStartupOwnerReadAdapter({
    exePath: EXE, startupExecutableSha256: SHA, startupFiles: files, platform: "win32",
    parent: PARENT, parentId: PARENT_ID, timeoutMs: 500, exitGraceMs: 15, spawn, ...options,
  });
  const run = (listening = true) => readStartupBoundary({ listening, parentId: PARENT_ID, name: LEAF, probe });
  const commands = () => log.map(({ request }) => request.op === "version" ? "version" : request.args.phase);
  return { probe, log, run, state, commands };
}

test("startup port unconfirmed has no file inspection and no helper spawn", async () => {
  const f = mock();
  assert.deepEqual(await f.run(false), { ...unknown, detail: "port-unconfirmed" });
  assert.equal(f.state.stats, 0);
  assert.deepEqual(f.log, []);
});

test("pinned r6 lookup, two closed observations and final lookup preserve legacy settings", async () => {
  const f = mock();
  const result = await f.run();
  assert.deepEqual(result, { state: "observed", kind: "existing-settings", dirId: DIR_ID,
    settings: { fileId: SETTINGS_ID, gen: 0, value: SETTINGS_VALUE } });
  assert.deepEqual(f.commands(), ["version", "lookup", "observe", "observe", "lookup"]);
  assert.deepEqual(f.log.map(({ request }) => request.id), [1, 2, 3, 4, 5]);
  for (const { request } of f.log.slice(1)) {
    assert.deepEqual(request, { id: request.id, op: OPS.at(-1), args: {
      phase: request.args.phase, parent: PARENT, parentId: PARENT_ID,
      ...(request.args.phase === "observe" ? { dirId: DIR_ID } : {}),
    } });
  }
  assert.equal(f.state.openCount, 10);
  assert.equal(f.state.closeCount, 10);
  await assert.rejects(f.probe.read(DIR_ID, SETTINGS, 65536), { code: "read-unknown" });
  assert.equal(f.log.length, 5);
});

test("existing folder without settings and proven first-use absence have separate traces", async () => {
  const settings = mock({ mode: "missing-settings" });
  assert.equal((await settings.run()).kind, "settings-absent");
  assert.deepEqual(settings.commands(), ["version", "lookup", "observe", "observe", "lookup"]);
  const folder = mock({ mode: "missing-dir" });
  assert.deepEqual(await folder.run(), { state: "observed", kind: "data-dir-absent" });
  assert.deepEqual(folder.commands(), ["version", "lookup", "lookup"]);
});

for (const [label, setup, options] of [
  ["r6 pin missing", null, { startupExecutableSha256: undefined }],
  ["wrong digest", null, { startupExecutableSha256: "b".repeat(64) }],
  ["non-Windows", null, { platform: "darwin" }],
  ["relative executable", null, { exePath: "fms-owner.exe" }],
  ["network executable", null, { exePath: "\\\\host\\dir\\fms-owner.exe" }],
  ["noncanonical executable", null, { exePath: "D:\\fixed\\..\\fixed\\fms-owner.exe" }],
  ["missing executable", (state) => { state.type = "missing"; }],
  ["reparse executable", (state) => { state.type = "link"; }],
  ["wrong real path", (state) => { state.path = "D:\\wrong\\fms-owner.exe"; }],
  ["executable stamp unavailable", (state) => { state.inode = 0n; }],
  ["executable file close failed", (state) => { state.closeError = true; }],
  ["unclean parent", null, { parent: "D:\\synthetic\\..\\parent" }],
]) {
  test("startup authentication fails before spawning: " + label, async () => {
    const f = mock({ options });
    if (setup) setup(f.state);
    assert.deepEqual(await f.run(), unknown);
    assert.deepEqual(f.log, []);
    assert.equal(f.state.openCount, f.state.closeCount);
  });
}

for (const [label, replacement] of [
  ["r5", { version: "r5", ops: OPS.slice(0, -1) }],
  ["unapproved r7", { version: "r7" }],
  ["protocol 2", { protocol: 2 }],
  ["command not advertised", { ops: OPS.slice(0, -1) }],
  ["unknown operation", { ops: [...OPS.slice(0, -1), "other"] }],
  ["duplicate commands", { ops: [...OPS.slice(0, -1), "version"] }],
]) {
  test("startup handshake refuses " + label, async () => {
    const f = mock({ onSpawn({ request, respond }) {
      respond(replyFrame(request, { ...normalResult(request), ...replacement }));
    } });
    assert.deepEqual(await f.run(), unknown);
    assert.deepEqual(f.commands(), ["version"]);
    assert.equal(f.state.openCount, f.state.closeCount);
  });
}

for (const [label, during] of [["before spawn", false], ["after native reply", true]]) {
  test("startup identity recheck catches replacement " + label, async () => {
    const f = mock({ onSpawn({ request, state, respond }) {
      if (during && request.args?.phase === "observe") state.inode++;
      respond();
    } });
    await f.probe.lookup(PARENT_ID, LEAF);
    if (!during) f.state.inode++;
    await assert.rejects(f.probe.list(DIR_ID), { code: "UNPROVABLE" });
    await assert.rejects(f.probe.read(DIR_ID, SETTINGS, 65536), { code: "read-unknown" });
    assert.deepEqual(f.commands(), during ? ["version", "lookup", "observe"] : ["version", "lookup"]);
    assert.equal(f.state.openCount, f.state.closeCount);
  });
}

for (const [label, transform, close] of [
  ["missing LF", (_, raw) => raw.slice(0, -1)],
  ["CRLF", (_, raw) => raw.replace("\n", "\r\n")],
  ["invalid UTF-8", () => Buffer.from([0xff, 10])],
  ["UTF-8 BOM", (_, raw) => "\uFEFF" + raw],
  ["two response lines", (_, raw) => raw + raw],
  ["outside JSON whitespace", (_, raw) => " " + raw],
  ["duplicate frame key", (_, raw) => raw.replace('"ok":true', '"ok":true,"ok":true')],
  ["wrong request ID", (request, raw) => raw.replace('"id":' + request.id, '"id":999')],
  ["wrong phase", (_, raw) => raw.replace('"phase":"lookup"', '"phase":"observe"')],
  ["wrong lookup parent", (_, raw) => raw.replace('"parentId":"11:99"', '"parentId":"11:80"')],
  ["normal frame but abnormal exit", (_, raw) => raw, [1, null]],
  ["signal exit", (_, raw) => raw, [null, "SIGTERM"]],
  ["oversize frame", () => Buffer.alloc(320 * 1024 + 1)],
]) {
  test("startup transport holds " + label, async () => {
    const f = mock({ onSpawn({ request, respond }) {
      if (request.op === "version") respond();
      else respond(transform(request, replyFrame(request, normalResult(request))), close);
    } });
    assert.deepEqual(await f.run(), unknown);
    assert.deepEqual(f.commands(), ["version", "lookup"]);
    assert.ok(f.log.at(-1).child.kills <= 1);
  });
}

for (const [label, mutate] of [
  ["incomplete list", (result) => { result.list.complete = false; }],
  ["foreign directory", (result) => { result.list.dirId = "11:130"; }],
  ["parent identity used by child", (result) => { result.list.entries[0].id = PARENT_ID; }],
  ["data folder identity used by child", (result) => { result.list.entries[0].id = DIR_ID; }],
  ["duplicate identity", (result) => { result.list.entries[0].id = LOCK_ID; }],
  ["wrong-volume file", (result) => { result.list.entries[0].id = "12:103"; }],
  ["case alias for settings", (result) => { result.list.entries[0].name = "ENGINE-SETTINGS.JSON"; }],
  ["nonordinary child", (result) => { result.list.entries[0].plain = false; }],
  ["missing file proof", (result) => { result.files.pop(); }],
  ["unexpected body", (result) => { result.files[0].name = "arbitrary"; }],
  ["incomplete file", (result) => { result.files[0].proof.eof = false; }],
  ["nonunique link", (result) => { result.files[0].proof.linkCount = 2; }],
  ["bad final file ID", (result) => { result.files[0].proof.finalId = "11:120"; }],
  ["invalid length", (result) => { result.files[0].proof.length--; }],
  ["noncanonical base64", (result) => {
    result.files[0].proof.length = 1;
    result.files[0].proof.base64 = "AB==";
  }],
  ["overlong settings", (result) => { result.files[0].proof.length = 65537; }],
]) {
  test("startup observation rejects " + label, async () => {
    const f = mock({ onSpawn({ request, respond }) {
      const result = normalResult(request);
      if (request.args?.phase === "observe") mutate(result);
      respond(replyFrame(request, result));
    } });
    assert.deepEqual(await f.run(), unknown);
    assert.deepEqual(f.commands(), ["version", "lookup", "observe"]);
    await assert.rejects(f.probe.read(DIR_ID, SETTINGS, 65536), { code: "read-unknown" });
  });
}

test("the new op can deliver three bounded bodies larger than the legacy cap", async () => {
  const bytes = Buffer.alloc(65536, 0xff);
  const result = observation([file(SETTINGS, SETTINGS_ID, bytes), file(JOURNAL, "11:103", bytes),
    file(REVISION, "11:104", bytes)]);
  const f = mock({ onSpawn({ request, respond }) {
    if (request.args?.phase !== "observe") return respond();
    const raw = replyFrame(request, result);
    assert.ok(Buffer.byteLength(raw) > 256 * 1024);
    respond(raw);
  } });
  await f.probe.lookup(PARENT_ID, LEAF);
  await f.probe.list(DIR_ID);
  for (const name of [SETTINGS, JOURNAL, REVISION]) {
    const proof = await f.probe.read(DIR_ID, name, 65536);
    assert.deepEqual(proof.bytes, bytes);
  }
  assert.deepEqual(f.commands(), ["version", "lookup", "observe"]);
});

test("a bad second observation clears earlier body proof and stops the sequence", async () => {
  const f = mock({ onSpawn({ request, respond }) {
    if (request.id === 4) return respond('{"id":4');
    respond();
  } });
  await f.probe.lookup(PARENT_ID, LEAF);
  const list = await f.probe.list(DIR_ID);
  assert.ok(Object.isFrozen(list.entries[0]));
  (await f.probe.read(DIR_ID, SETTINGS, 65536)).bytes.fill(0);
  assert.deepEqual((await f.probe.read(DIR_ID, SETTINGS, 65536)).bytes, SETTINGS_BYTES);
  await assert.rejects(f.probe.list(DIR_ID), { code: "IO" });
  await assert.rejects(f.probe.read(DIR_ID, SETTINGS, 65536), { code: "read-unknown" });
  await assert.rejects(f.probe.list(DIR_ID), { code: "UNPROVABLE" });
  assert.deepEqual(f.commands(), ["version", "lookup", "observe", "observe"]);
});

test("overlap retires earlier proof and does not start another child", async () => {
  let reached, respondSecond;
  const barrier = new Promise((resolve) => { reached = resolve; });
  const f = mock({ onSpawn({ request, respond }) {
    if (request.id !== 4) return respond();
    respondSecond = respond;
    reached();
  } });
  await f.probe.lookup(PARENT_ID, LEAF);
  await f.probe.list(DIR_ID);
  const pending = f.probe.list(DIR_ID);
  const rejected = assert.rejects(pending, { code: "UNPROVABLE" });
  await barrier;
  await assert.rejects(f.probe.list(DIR_ID), { code: "UNPROVABLE" });
  await assert.rejects(f.probe.read(DIR_ID, SETTINGS, 65536), { code: "read-unknown" });
  respondSecond();
  await rejected;
  assert.deepEqual(f.commands(), ["version", "lookup", "observe", "observe"]);
});

test("a clean close cannot release a message without stdout and stderr end", async () => {
  const f = mock({ onSpawn({ request, respond, child }) {
    if (request.op === "version") return respond();
    child.stdout.write(replyFrame(request, normalResult(request)));
    child.emit("close", 0, null);
    child.stdout.end();
    child.stderr.end();
  } });
  assert.deepEqual(await f.run(), unknown);
  assert.deepEqual(f.commands(), ["version", "lookup"]);
});

test("fixed name and first directory binding are checked before the next spawn", async () => {
  const wrongName = mock();
  await assert.rejects(wrongName.probe.lookup(PARENT_ID, "Other"), { code: "UNPROVABLE" });
  assert.deepEqual(wrongName.log, []);
  const wrongDir = mock();
  await wrongDir.probe.lookup(PARENT_ID, LEAF);
  await assert.rejects(wrongDir.probe.list("11:119"), { code: "UNPROVABLE" });
  assert.deepEqual(wrongDir.commands(), ["version", "lookup"]);
});

test("unexpected stderr and a failed native lookup do not prove absence", async () => {
  const stderr = mock({ onSpawn({ request, child, respond }) {
    if (request.op !== "version") child.stderr.write("fixture diagnostic");
    respond();
  } });
  assert.deepEqual(await stderr.run(), unknown);
  assert.deepEqual(stderr.commands(), ["version", "lookup"]);
  for (const code of ["OWNER_MISMATCH", "UNSUPPORTED_VOLUME", "ENOENT"]) {
    const f = mock({ onSpawn({ request, respond }) {
      if (request.op === "version") return respond();
      respond(JSON.stringify({ id: request.id, ok: false, code }) + "\n");
    } });
    assert.deepEqual(await f.run(), unknown);
    assert.deepEqual(f.commands(), ["version", "lookup"]);
  }
});

test("partial output on timeout holds after only a direct-child kill; a late close stays held", async () => {
  let delayed;
  const f = mock({ options: { timeoutMs: 60, exitGraceMs: 12 }, onSpawn({ request, child, respond }) {
    if (request.op === "version") return respond();
    child.stdout.write('{"id":2');
    delayed = () => respond();
  } });
  assert.deepEqual(await f.run(), unknown);
  assert.deepEqual(f.commands(), ["version", "lookup"]);
  assert.equal(f.log[1].child.kills, 1);
  delayed();
  await assert.rejects(f.probe.lookup(PARENT_ID, LEAF), { code: "UNPROVABLE" });
  assert.deepEqual(f.commands(), ["version", "lookup"]);
});

test("a timed-out pipe after child exit stays held without another kill", async () => {
  let delayed;
  const f = mock({ options: { timeoutMs: 60, exitGraceMs: 12 }, onSpawn({ request, child, respond }) {
    if (request.op === "version") return respond();
    child.emit("exit", 0, null);
    delayed = respond;
  } });
  assert.deepEqual(await f.run(), unknown);
  assert.equal(f.log[1].child.kills, 0);
  delayed();
});

test("a changed last lookup is held by the unchanged read boundary", async () => {
  const f = mock({ onSpawn({ request, respond }) {
    const result = normalResult(request);
    if (request.id === 5) result.lookup.childId = "11:120";
    respond(replyFrame(request, result));
  } });
  assert.deepEqual(await f.run(), { ...unknown, detail: "evidence-changed" });
  assert.deepEqual(f.commands(), ["version", "lookup", "observe", "observe", "lookup"]);
});
