// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { isUtf8 } from "node:buffer";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once, EventEmitter } from "node:events";
import { link, lstat, mkdir, readFile, realpath, rename, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { hostname } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { PassThrough } from "node:stream";
import test from "node:test";
import { createJournalStartupGuard } from "../src/journalStartupGuard.mjs";
import { hasDuplicateKeys, validOwnerId } from "../src/ownerHelper.mjs";
import { readStartupBoundary } from "../src/startupReadBoundary.mjs";

const WIN = path.win32;
const BASE = "D:\\Tools\\fms-owner-w1";
const TEST_EXE = "fms-owner-startup-bridge.test.exe";
const MODE = "FMS_STARTUP_BRIDGE_MODE";
const ROOT_ENV = "FMS_DATA_OWNER_TESTROOT";
const EXE_SHA_ENV = "FMS_STARTUP_BRIDGE_EXE_SHA256";
const JOURNAL = "model-root-move.json";
const REVISION = ".model-root-move.rev-0001";
const LOCK = ".aimaster-data-owner.lock";
const SETTINGS = "engine-settings.json";
const LIMITS = new Map([[JOURNAL, 65536], [REVISION, 65536], [LOCK, 160]]);
const BOUNDARY_LIMITS = new Map([...LIMITS, [SETTINGS, 65536]]);
const REQUEST_CAP = 1024;
const REPLY_CAP = 256 * 1024;
const BOUNDARY_REPLY_CAP = 320 * 1024;
const CHILD_LIMIT_MS = 10000;
const CHILD_GRACE_MS = 2000;
const CASE_NAME = /^case-lock-[a-f0-9]{32}$/;
const ROOT_NAME = /^lock-fms-owner-[a-f0-9]{32}$/;
const LIST_ERRORS = new Set(["parent-unproven", "evidence-changed", "read-denied", "listing-unknown", "read-unknown"]);
const FILE_ERRORS = new Set(["entry-gone", "evidence-changed", "read-denied", "read-unproven", "read-unknown", "owner-busy"]);

const bridgeError = (code = "incomplete-observation") => Object.assign(new Error(code), { code });
const safeId = (id) => validOwnerId(id) && !id.endsWith(":0");
const asSHA = (bytes) => createHash("sha256").update(bytes).digest("hex");
const encode = (obj) => Buffer.from(JSON.stringify(obj) + "\n");

function keys(value, allowed) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === allowed.length && allowed.every((key) => Object.hasOwn(value, key));
}

function requireObservation(ok) {
  if (!ok) throw bridgeError("invalid-observation");
}

function parseFrame(raw, cap = REPLY_CAP) {
  requireObservation(Buffer.isBuffer(raw) && raw.length > 1 && raw.length <= cap &&
    raw.at(-1) === 10 && raw.indexOf(10) === raw.length - 1 && !raw.includes(13) && isUtf8(raw));
  const text = raw.subarray(0, -1).toString("utf8");
  requireObservation(text === text.trim());
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw bridgeError("invalid-observation");
  }
  requireObservation(!hasDuplicateKeys(text));
  return parsed;
}

function parseProof(raw, dirId, entry, limit) {
  requireObservation(keys(raw, ["dirId", "entryId", "openedId", "finalId", "kind", "plain", "linkCount", "eof", "length", "base64"]) &&
    raw.dirId === dirId && raw.entryId === entry.id && raw.openedId === entry.id && raw.finalId === entry.id &&
    raw.kind === "file" && raw.plain === true && raw.linkCount === 1 && raw.eof === true &&
    Number.isSafeInteger(raw.length) && raw.length >= 0 && raw.length <= limit &&
    typeof raw.base64 === "string" && raw.base64.length === 4 * Math.ceil(raw.length / 3));
  const { length, base64, ...proof } = raw;
  const bytes = Buffer.from(base64, "base64");
  requireObservation(bytes.length === length && bytes.toString("base64") === base64);
  return { ...proof, bytes };
}

function parseObservation(raw, { id, dirId }) {
  const envelope = parseFrame(raw);
  requireObservation(envelope?.v === 1 && envelope.id === id && Number.isSafeInteger(id) && id > 0 && safeId(dirId));
  if (envelope.ok === false) {
    requireObservation(keys(envelope, ["v", "id", "ok", "error"]) && LIST_ERRORS.has(envelope.error));
    throw bridgeError(envelope.error);
  }
  requireObservation(keys(envelope, ["v", "id", "ok", "result"]) && envelope.ok === true &&
    keys(envelope.result, ["list", "files"]));
  return parseListedFiles(envelope.result, dirId, LIMITS);
}

function parseListedFiles({ list, files }, dirId, limits, parentId = dirId) {
  requireObservation(keys(list, ["dirId", "kind", "plain", "complete", "entries"]) &&
    list.dirId === dirId && list.kind === "directory" && list.plain === true && list.complete === true &&
    Array.isArray(list.entries) && list.entries.length <= 24 && Array.isArray(files) && files.length <= limits.size);

  const seenNames = new Set();
  const seenIds = new Set([dirId, parentId]);
  const bodyEntries = new Map();
  const volume = dirId.slice(0, dirId.indexOf(":") + 1);
  for (const entry of list.entries) {
    requireObservation(keys(entry, ["name", "kind", "id", "plain"]) && typeof entry.name === "string" &&
      entry.name.length > 0 && entry.name.isWellFormed() && Buffer.byteLength(entry.name) <= 128 &&
      !/[<>:"/\\|?*\p{Cc}\p{Cf}]/u.test(entry.name) && !/[. ]$/.test(entry.name) &&
      ["file", "directory"].includes(entry.kind) && entry.plain === true && safeId(entry.id) &&
      entry.id.startsWith(volume) && !seenIds.has(entry.id));
    const folded = entry.name.toUpperCase().toLowerCase();
    requireObservation(!seenNames.has(folded));
    seenNames.add(folded);
    seenIds.add(entry.id);
    if (limits.has(entry.name) && entry.kind === "file") bodyEntries.set(entry.name, entry);
  }
  const results = new Map();
  for (const outcome of files) {
    const entry = bodyEntries.get(outcome?.name);
    requireObservation(entry && !results.has(outcome.name));
    if (keys(outcome, ["name", "error"])) {
      requireObservation(FILE_ERRORS.has(outcome.error) && (outcome.error !== "owner-busy" || outcome.name === LOCK));
      results.set(outcome.name, { error: outcome.error });
    } else {
      requireObservation(keys(outcome, ["name", "proof"]));
      results.set(outcome.name, { proof: parseProof(outcome.proof, dirId, entry, limits.get(entry.name)) });
    }
  }
  requireObservation(results.size === bodyEntries.size);
  return { list, results };
}

// Resolve only after the direct child's normal close and both stream ends.
function capture(child, packet, timeout = CHILD_LIMIT_MS, replyCap = REPLY_CAP) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let stdoutLength = 0;
    let stdoutEnded = false;
    let stderrEnded = false;
    let failed = false;
    let closed = false;
    let grace;
    const timer = setTimeout(() => {
      failed = true;
      if (!closed && Number.isInteger(child.pid)) child.kill();
      grace = setTimeout(() => reject(bridgeError("child-close-unconfirmed")), CHILD_GRACE_MS);
    }, timeout);

    child.stdout.on("data", (chunk) => {
      stdoutLength += chunk.length;
      if (stdoutLength > replyCap) failed = true;
      if (!failed) chunks.push(Buffer.from(chunk));
    });
    child.stderr.on("data", () => { failed = true; });
    child.stdout.on("end", () => { stdoutEnded = true; });
    child.stderr.on("end", () => { stderrEnded = true; });
    for (const emitter of [child, child.stdin, child.stdout, child.stderr]) {
      emitter.on("error", () => { failed = true; });
    }
    child.once("close", (code, signal) => {
      closed = true;
      clearTimeout(timer);
      clearTimeout(grace);
      if (failed || code !== 0 || signal !== null || !stdoutEnded || !stderrEnded) {
        reject(bridgeError());
      } else {
        resolve(Buffer.concat(chunks, stdoutLength));
      }
    });
    if (packet !== undefined) child.stdin.end(packet);
  });
}

function createProbe(run, { fixture, dirId }) {
  let nextId = 0;
  let observation;
  let pending = false;
  return {
    async list() {
      if (pending) throw bridgeError("observation-in-flight");
      observation = undefined;
      pending = true;
      const request = { v: 1, id: ++nextId, case: fixture, dirId };
      try {
        const bytes = await run(request);
        const complete = parseObservation(bytes, request);
        observation = complete;
        return complete.list;
      } finally {
        pending = false;
      }
    },
    async read(name, limit) {
      return readObservedFile(observation, LIMITS, name, limit);
    },
  };
}

function readObservedFile(observation, limits, name, limit) {
  if (!observation || limits.get(name) !== limit) throw bridgeError("read-unknown");
  const item = observation.results.get(name);
  if (!item) throw bridgeError("read-unknown");
  if (item.error === "owner-busy") throw bridgeError("SHARING_VIOLATION");
  if (item.error === "entry-gone") throw bridgeError("ENOENT");
  if (item.error === "read-unproven") return null;
  if (item.error) throw bridgeError(item.error);
  return { ...item.proof, bytes: Buffer.from(item.proof.bytes) };
}

function parseBoundaryReply(raw, request) {
  const envelope = parseFrame(raw, BOUNDARY_REPLY_CAP);
  requireObservation(envelope?.v === 2 && envelope.id === request.id && envelope.op === request.op &&
    Number.isSafeInteger(request.id) && request.id > 0 && safeId(request.parentId));
  if (envelope.ok === false) {
    requireObservation(keys(envelope, ["v", "id", "op", "ok", "error"]) && LIST_ERRORS.has(envelope.error));
    throw bridgeError(envelope.error);
  }
  requireObservation(keys(envelope, ["v", "id", "op", "ok", "result"]) && envelope.ok === true);
  const result = envelope.result;
  if (request.op === "observe") {
    requireObservation(safeId(request.dirId) && request.dirId !== request.parentId &&
      keys(result, ["list", "files"]));
    return parseListedFiles(result, request.dirId, BOUNDARY_LIMITS, request.parentId);
  }

  requireObservation(request.op === "lookup" &&
    keys(result, ["parentId", "name", "parentKind", "parentPlain", "supported", "direct", "complete", "kind", "childId", "childPlain"]) &&
    result.parentId === request.parentId && result.name === "Data" && result.parentKind === "directory" &&
    result.parentPlain === true && result.supported === true && result.direct === true && result.complete === true);
  if (result.kind === "absent") {
    requireObservation(result.childId === null && result.childPlain === null);
  } else {
    const volume = request.parentId.slice(0, request.parentId.indexOf(":") + 1);
    requireObservation(result.kind === "directory" && result.childPlain === true &&
      safeId(result.childId) && result.childId !== request.parentId && result.childId.startsWith(volume));
  }
  return result;
}

function createBoundaryProbe(run, { fixture, parentId }) {
  let nextId = 0;
  let observation;
  let knownDir;
  let pending = false;
  async function request(op, dirId) {
    if (pending) throw bridgeError("observation-in-flight");
    observation = undefined;
    pending = true;
    const frame = { v: 2, id: ++nextId, op, case: fixture, parentId };
    if (op === "observe") frame.dirId = dirId;
    try {
      return parseBoundaryReply(await run(frame), frame);
    } finally {
      pending = false;
    }
  }
  return {
    async lookup(expectedParent, name) {
      if (pending) throw bridgeError("observation-in-flight");
      requireObservation(expectedParent === parentId && name === "Data");
      knownDir = undefined;
      const proof = await request("lookup");
      knownDir = proof.childId;
      return proof;
    },
    async list(dirId) {
      if (pending) throw bridgeError("observation-in-flight");
      requireObservation(knownDir === dirId && safeId(dirId));
      try {
        observation = await request("observe", dirId);
        return observation.list;
      } catch (error) {
        knownDir = undefined;
        throw error;
      }
    },
    async read(dirId, name, limit) {
      if (pending || !observation || observation.list.dirId !== dirId) throw bridgeError("read-unknown");
      return readObservedFile(observation, BOUNDARY_LIMITS, name, limit);
    },
  };
}

const MODEL_DIR = "11:100";
const TEST_CASE = "case-lock-" + "b".repeat(32);

function empty(id = 1, dirId = MODEL_DIR) {
  return { v: 1, id, ok: true, result: { list: { dirId, kind: "directory", plain: true, complete: true, entries: [] }, files: [] } };
}

function fakeFile(name, bytes, dirId = MODEL_DIR) {
  const id = "11:101";
  return {
    entry: { name, kind: "file", id, plain: true },
    outcome: {
      name,
      proof: { dirId, entryId: id, openedId: id, finalId: id, kind: "file", plain: true,
        linkCount: 1, eof: true, length: bytes.length, base64: bytes.toString("base64") },
    },
  };
}

function oneFile(sample, id = 1) {
  const envelope = empty(id);
  envelope.result.list.entries = [sample.entry];
  envelope.result.files = [sample.outcome];
  return envelope;
}

test("test frame preserves original bytes and rejects incomplete or mismatched proof", async (t) => {
  const request = { id: 1, dirId: MODEL_DIR };
  const bytes = Buffer.from([0, 13, 10, 0xff]);
  const sample = fakeFile(JOURNAL, bytes);
  const raw = encode(oneFile(sample));
  assert.deepEqual(parseObservation(raw, request).results.get(JOURNAL).proof.bytes, bytes);
  assert.equal(parseObservation(encode(oneFile(fakeFile(JOURNAL, Buffer.alloc(0)))), request).results.get(JOURNAL).proof.bytes.length, 0);
  const variants = [
    ["missing LF", raw.subarray(0, -1)],
    ["truncated", raw.subarray(0, 10)],
    ["extra frame", Buffer.concat([raw, raw])],
    ["testing chatter", Buffer.concat([raw, Buffer.from("PASS\n")])],
    ["invalid UTF-8", Buffer.from([0xff, 10])],
    ["whole frame too large", Buffer.alloc(REPLY_CAP + 1, 120)],
    ["wrong id", encode(oneFile(sample, 2))],
    ["repeated response key", Buffer.from(raw.toString().replace('"id":1', '"id":1,"id":1'))],
    ["same decoded noncanonical base64", Buffer.from(raw.toString().replace("AA0K/w==", "AA0K/x=="))],
    ["bad length", encode(oneFile({ ...sample, outcome: { ...sample.outcome, proof: { ...sample.outcome.proof, length: 3 } } }))],
    ["wrong file kind", encode(oneFile({ ...sample, outcome: { ...sample.outcome, proof: { ...sample.outcome.proof, kind: "directory" } } }))],
    ["wrong opened ID", encode(oneFile({ ...sample, outcome: { ...sample.outcome, proof: { ...sample.outcome.proof, openedId: "11:103" } } }))],
    ["wrong directory ID", encode(empty(1, "11:109"))],
    ["partial listing", encode({ ...empty(), result: { list: { ...empty().result.list, complete: false }, files: [] } })],
    ["body above per-file limit", encode(oneFile(fakeFile(JOURNAL, Buffer.alloc(65537))))],
    ["owner status on a journal", encode(oneFile({ ...sample, outcome: { name: JOURNAL, error: "owner-busy" } }))],
  ];
  for (const [label, variant] of variants) {
    await t.test(label, () => assert.throws(() => parseObservation(variant, request), { code: "invalid-observation" }));
  }
});

test("only a normal closing child can release captured stdout", async (t) => {
  for (const [label, code, signal, stderr] of [
    ["normal end", 0, null, ""],
    ["nonzero close", 2, null, ""],
    ["signaled close", null, "SIGTERM", ""],
    ["stderr despite success", 0, null, "unexpected"],
  ]) {
    await t.test(label, async () => {
      const child = Object.assign(new EventEmitter(), {
        stdout: new PassThrough(), stdin: new PassThrough(), stderr: new PassThrough(),
      });
      const output = encode(empty());
      const pending = capture(child, undefined);
      let settled = false;
      pending.then(() => { settled = true; }, () => { settled = true; });
      child.stdout.write(output.subarray(0, 7));
      child.stdout.write(output.subarray(7));
      child.emit("exit", code, signal);
      await Promise.resolve();
      assert.equal(settled, false);
      const streamEnds = Promise.all([once(child.stdout, "end"), once(child.stderr, "end")]);
      child.stdout.end();
      child.stderr.end(stderr);
      await streamEnds;
      child.emit("close", code, signal);
      if (label === "normal end") assert.deepEqual(await pending, output);
      else await assert.rejects(pending, { code: "incomplete-observation" });
    });
  }
});

test("probe caches one complete observation and discards it on a failed next list", async () => {
  const calls = [];
  const bytes = Buffer.from("original");
  const probe = createProbe(async ({ id }) => {
    calls.push(id);
    return id === 1 ? encode(oneFile(fakeFile(JOURNAL, bytes))) : Buffer.from('{"v":1');
  }, { fixture: TEST_CASE, dirId: MODEL_DIR });
  await probe.list();
  const exposed = await probe.read(JOURNAL, LIMITS.get(JOURNAL));
  exposed.bytes.fill(0);
  assert.deepEqual((await probe.read(JOURNAL, LIMITS.get(JOURNAL))).bytes, bytes);
  await assert.rejects(probe.list(), { code: "invalid-observation" });
  await assert.rejects(probe.read(JOURNAL, LIMITS.get(JOURNAL)), { code: "read-unknown" });
  assert.deepEqual(calls, [1, 2]);
});

test("overlapping list requests cannot reuse proof or launch another child", async () => {
  let finish;
  let calls = 0;
  const probe = createProbe(() => {
    calls++;
    return new Promise((resolve) => { finish = resolve; });
  }, { fixture: TEST_CASE, dirId: MODEL_DIR });
  const first = probe.list();
  await assert.rejects(probe.list(), { code: "observation-in-flight" });
  await assert.rejects(probe.read(JOURNAL, LIMITS.get(JOURNAL)), { code: "read-unknown" });
  finish(encode(empty()));
  assert.deepEqual(await first, empty().result.list);
  assert.equal(calls, 1);
});

async function fixtureConfig() {
  const root = process.env[ROOT_ENV];
  const expected = process.env[EXE_SHA_ENV];
  requireObservation(process.platform === "win32" && hostname().toLowerCase() === "gt1_mega" &&
    typeof root === "string" && WIN.normalize(root) === root && WIN.dirname(root) === BASE &&
    ROOT_NAME.test(WIN.basename(root)) && /^[a-f0-9]{64}$/.test(expected ?? ""));
  requireObservation((await lstat(root)).isDirectory() && (await realpath(root)) === root);
  const exe = WIN.join(root, TEST_EXE);
  requireObservation((await lstat(exe)).isFile() && (await realpath(exe)) === exe);
  requireObservation(asSHA(await readFile(exe)) === expected);
  return { root, exe, children: new Set() };
}

async function idOfDirOrFile(p) {
  const st = await lstat(p, { bigint: true });
  requireObservation(!st.isSymbolicLink() && (st.isDirectory() || st.isFile()));
  const id = String(st.dev) + ":" + String(st.ino);
  requireObservation(safeId(id));
  return id;
}

async function newFixture(t, cfg, { nested = false, createData = true } = {}) {
  const fixture = "case-lock-" + randomBytes(16).toString("hex");
  const base = WIN.join(cfg.root, fixture);
  const parent = nested ? WIN.join(base, "Anchor") : base;
  const dir = WIN.join(parent, "Data");
  await mkdir(base);
  t.after(async () => {
    assert.equal(cfg.children.size, 0, "a direct test child has not closed");
    assert.equal(WIN.dirname(base), cfg.root);
    assert.match(WIN.basename(base), CASE_NAME);
    assert.equal(await realpath(base), base);
    await rm(base, { recursive: true });
  });
  if (nested) await mkdir(parent);
  if (createData) {
    await mkdir(dir);
    assert.equal(await realpath(dir), dir);
  }
  return { fixture, dir, dirId: createData ? await idOfDirOrFile(dir) : null,
    base, parent, parentId: nested ? await idOfDirOrFile(parent) : null };
}

function launch(cfg, env, args = []) {
  const child = spawn(cfg.exe, args, {
    cwd: cfg.root, env: { SystemRoot: process.env.SystemRoot, [ROOT_ENV]: cfg.root, ...env },
    shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
  });
  child.on("error", () => {});
  cfg.children.add(child);
  const closed = new Promise((resolve) => {
    child.once("close", (code, signal) => {
      cfg.children.delete(child);
      resolve({ code, signal });
    });
  });
  return { child, closed };
}

function observeWithTestExe(cfg, request) {
  const packet = encode(request);
  requireObservation(packet.length <= REQUEST_CAP);
  const { child } = launch(cfg, { [MODE]: "observe-v1" });
  return capture(child, packet);
}

function boundaryWithTestExe(cfg, request) {
  const packet = encode(request);
  requireObservation(packet.length <= REQUEST_CAP);
  const { child } = launch(cfg, { [MODE]: "observe-v2" });
  return capture(child, packet, CHILD_LIMIT_MS, BOUNDARY_REPLY_CAP);
}

function expectHold(detail) {
  return { state: "failed", reason: "needs-check", detail };
}

function fixtureGuard(cfg, f, beforeRequest) {
  const ids = [];
  const probe = createProbe(async (request) => {
    ids.push(request.id);
    if (beforeRequest) await beforeRequest(request);
    return observeWithTestExe(cfg, request);
  }, f);
  return { probe, ids, guard: createJournalStartupGuard({ probe, dirId: f.dirId, expectedGeneration: 0 }) };
}

const leaf = (f, name) => WIN.join(f.dir, name);
const createFile = (f, name, data) => writeFile(leaf(f, name), data, { flag: "wx" });
const ownerRecord = (f, state) => Buffer.from(["aimaster-data-owner-v1", f.dirId, "8".repeat(32), state, ""].join("\n"));

async function goJournalPair(f) {
  const source = leaf(f, "source-image");
  const parent = leaf(f, "Music & Image");
  const to = WIN.join(parent, "Image_Model");
  await mkdir(source);
  await mkdir(parent);
  const plan = {
    jobId: "fixture-job", genBefore: 0,
    steps: [{ kind: "image", method: "copy", from: source, to, fromId: await idOfDirOrFile(source) }],
    ops: [{ op: "prepare", dirs: [to], marker: true }, { op: "copy", kind: "image", from: source, to },
      { op: "verify", kinds: ["image"] }, { op: "commit", set: { imageDir: to }, previous: { imageDir: source } },
      { op: "cleanup-originals", paths: [source] }],
    intents: [{ i: 0, op: "prepare", state: "intent" }],
  };
  const row = { kind: "image", parent, parentId: null, name: "Image_Model", targetId: null, phase: "pending" };
  const goRender = (value, indent) => JSON.stringify(value, null, indent).replaceAll("&", "\\u0026");
  const base = Buffer.from(goRender({ format: 2, rev: 0, plan, prepareNative: [row] }, 2));
  await createFile(f, JOURNAL, base);
  const priorId = await idOfDirOrFile(leaf(f, JOURNAL));
  const next = Buffer.from(goRender({
    format: "aimaster-native-prepare-revision-v1",
    jobId: plan.jobId,
    previous: { id: priorId, sha256: asSHA(base), planSha256: asSHA(goRender(plan)) },
    record: { format: 2, rev: 1, plan, prepareNative: [{ ...row, parentId: await idOfDirOrFile(parent), phase: "mkdir-intent" }] },
  }, 2));
  await createFile(f, REVISION, next);
  return { base, next, priorId, nextId: await idOfDirOrFile(leaf(f, REVISION)) };
}

function within(promise) {
  let timer;
  const expire = new Promise((_, reject) => {
    timer = setTimeout(() => reject(bridgeError("child-close-unconfirmed")), CHILD_LIMIT_MS);
  });
  return Promise.race([promise, expire]).finally(() => clearTimeout(timer));
}

async function stopOwned(cfg, process) {
  if (cfg.children.has(process.child) && Number.isInteger(process.child.pid)) process.child.kill();
  await within(process.closed);
  assert.equal(cfg.children.has(process.child), false);
}

const actualEnabled = process.env[EXE_SHA_ENV] !== undefined;
test("actual GT1_Mega NTFS Go observations feed the unchanged JS guard", { skip: !actualEnabled }, async (t) => {
  const cfg = await fixtureConfig();
  await t.test("positive absence and clean require two independent processes", async (t) => {
    const f = await newFixture(t, cfg);
    const blank = fixtureGuard(cfg, f);
    assert.deepEqual(await blank.guard.run(), { state: "idle", settled: true });
    assert.deepEqual(blank.ids, [1, 2]);
    const clean = ownerRecord(f, "clean");
    await createFile(f, LOCK, clean);
    const id = await idOfDirOrFile(leaf(f, LOCK));
    const observed = fixtureGuard(cfg, f);
    assert.deepEqual(await observed.guard.run(), { state: "idle", settled: true });
    assert.deepEqual(observed.ids, [1, 2]);
    assert.deepEqual(await readFile(leaf(f, LOCK)), clean);
    assert.equal(await idOfDirOrFile(leaf(f, LOCK)), id);
  });

  await t.test("armed, an orphan revision, and a partial stage hold", async (t) => {
    for (const [name, bytes, detail] of [
      [LOCK, (f) => ownerRecord(f, "armed"), "owner-armed"],
      [REVISION, () => Buffer.from("{}"), "orphan-revision"],
      [".model-root-move.stage-partial", () => Buffer.from("{"), "prior-evidence"],
    ]) {
      await t.test(name, async (t) => {
        const f = await newFixture(t, cfg);
        const body = bytes(f);
        await createFile(f, name, body);
        const id = await idOfDirOrFile(leaf(f, name));
        const observed = fixtureGuard(cfg, f);
        assert.deepEqual(await observed.guard.run(), expectHold(detail));
        assert.deepEqual(observed.ids, [1, 2]);
        assert.equal(await idOfDirOrFile(leaf(f, name)), id);
        assert.deepEqual(await readFile(leaf(f, name)), body);
      });
    }
  });

  await t.test("new observation sees same-ID changed bytes", async (t) => {
    const f = await newFixture(t, cfg);
    await createFile(f, LOCK, ownerRecord(f, "clean"));
    const id = await idOfDirOrFile(leaf(f, LOCK));
    const armed = ownerRecord(f, "armed");
    const observed = fixtureGuard(cfg, f, async ({ id: request }) => {
      if (request === 2) await writeFile(leaf(f, LOCK), armed);
    });
    assert.deepEqual(await observed.guard.run(), expectHold("evidence-changed"));
    assert.deepEqual(observed.ids, [1, 2]);
    assert.equal(await idOfDirOrFile(leaf(f, LOCK)), id);
    assert.deepEqual(await readFile(leaf(f, LOCK)), armed);
  });

  await t.test("new observation sees replacement even with identical bytes", async (t) => {
    const f = await newFixture(t, cfg);
    const clean = ownerRecord(f, "clean");
    await createFile(f, LOCK, clean);
    const oldId = await idOfDirOrFile(leaf(f, LOCK));
    const backup = WIN.join(WIN.dirname(f.dir), "earlier");
    const observed = fixtureGuard(cfg, f, async ({ id }) => {
      if (id === 2) {
        await rename(leaf(f, LOCK), backup);
        await createFile(f, LOCK, clean);
      }
    });
    assert.deepEqual(await observed.guard.run(), expectHold("evidence-changed"));
    assert.deepEqual(observed.ids, [1, 2]);
    assert.notEqual(await idOfDirOrFile(leaf(f, LOCK)), oldId);
    assert.equal(await idOfDirOrFile(backup), oldId);
    assert.deepEqual(await readFile(backup), clean);
    assert.deepEqual(await readFile(leaf(f, LOCK)), clean);
  });

  await t.test("Go canonical ampersand records retain IDs and bytes through JS", async (t) => {
    const f = await newFixture(t, cfg);
    const pair = await goJournalPair(f);
    const observed = fixtureGuard(cfg, f);
    assert.deepEqual(await observed.guard.run(), expectHold("prior-revision"));
    assert.deepEqual(observed.ids, [1, 2]);
    const base = await observed.probe.read(JOURNAL, LIMITS.get(JOURNAL));
    const next = await observed.probe.read(REVISION, LIMITS.get(REVISION));
    assert.equal(base.finalId, pair.priorId);
    assert.equal(next.finalId, pair.nextId);
    assert.deepEqual(base.bytes, pair.base);
    assert.deepEqual(next.bytes, pair.next);
    assert.deepEqual(observed.ids, [1, 2]);
  });

  await t.test("two maximal binary bodies fit one complete frame", async (t) => {
    const f = await newFixture(t, cfg);
    const bytes = Buffer.alloc(65536, 0xff);
    await createFile(f, JOURNAL, bytes);
    await createFile(f, REVISION, bytes);
    const observed = fixtureGuard(cfg, f);
    await observed.probe.list();
    assert.deepEqual((await observed.probe.read(JOURNAL, LIMITS.get(JOURNAL))).bytes, bytes);
    assert.deepEqual((await observed.probe.read(REVISION, LIMITS.get(REVISION))).bytes, bytes);
    assert.deepEqual(observed.ids, [1]);
    await writeFile(leaf(f, JOURNAL), Buffer.concat([bytes, Buffer.from([0])]));
    assert.deepEqual(await observed.guard.run(), expectHold("read-unproven"));
    assert.deepEqual(observed.ids, [1, 2]);
  });

  await t.test("v1 lists settings without releasing their body", async (t) => {
    const f = await newFixture(t, cfg);
    await createFile(f, SETTINGS, '{"gen":4}');
    const observed = fixtureGuard(cfg, f);
    const listing = await observed.probe.list();
    assert.deepEqual(listing.entries, [{ name: SETTINGS, kind: "file", id: await idOfDirOrFile(leaf(f, SETTINGS)), plain: true }]);
    await assert.rejects(observed.probe.read(SETTINGS, 65536), { code: "read-unknown" });
    assert.deepEqual(observed.ids, [1]);
  });

  await t.test("actual sharing conflict and original armed after owner exit", async (t) => {
    const f = await newFixture(t, cfg);
    const proc = launch(cfg, {
      FMS_DATA_OWNER_TESTPEER: "owner",
      FMS_DATA_OWNER_TESTDIR: f.dir,
      FMS_DATA_OWNER_TESTID: f.dirId,
    }, ["-test.run=^TestDataOwnerFixturePeer$"]);
    proc.child.stdin.on("error", () => {});
    proc.child.stderr.resume();
    const lines = createInterface({ input: proc.child.stdout, crlfDelay: Infinity });
    const iterator = lines[Symbol.asyncIterator]();
    const response = async () => {
      const item = await within(iterator.next());
      assert.equal(item.done, false);
      return JSON.parse(item.value);
    };
    let held;
    try {
      const ready = await response();
      assert.equal(ready.State, "ready");
      assert.equal(ready.PID, proc.child.pid);
      proc.child.stdin.write("claim\n");
      assert.equal((await response()).State, "held");
      proc.child.stdin.write("snapshot\n");
      held = await response();
      assert.equal(held.State, "snapshot");
      const busy = fixtureGuard(cfg, f);
      assert.deepEqual(await busy.guard.run(), expectHold("owner-busy"));
      assert.deepEqual(busy.ids, [1]);
    } finally {
      await stopOwned(cfg, proc);
      lines.close();
    }
    const after = fixtureGuard(cfg, f);
    assert.deepEqual(await after.guard.run(), expectHold("owner-armed"));
    assert.deepEqual(after.ids, [1, 2]);
    assert.equal(await idOfDirOrFile(leaf(f, LOCK)), held.ID);
    assert.deepEqual(await readFile(leaf(f, LOCK)), Buffer.from(held.Record));
  });

  await t.test("malformed and terminated direct processes cannot release an observation", async (t) => {
    const f = await newFixture(t, cfg);
    const partial = encode({ v: 1, id: 1, case: f.fixture, dirId: f.dirId }).subarray(0, -1);
    const malformed = launch(cfg, { [MODE]: "observe-v1" });
    await assert.rejects(capture(malformed.child, partial), { code: "incomplete-observation" });
    assert.equal((await malformed.closed).code, 2);

    const stopped = launch(cfg, { [MODE]: "observe-v1" });
    const result = capture(stopped.child, undefined);
    const rejected = assert.rejects(result, { code: "incomplete-observation" });
    try {
      await within(once(stopped.child, "spawn"));
      stopped.child.stdin.write(partial);
    } finally {
      await stopOwned(cfg, stopped);
    }
    await rejected;

    const wrongParent = fixtureGuard(cfg, { ...f, dirId: "0:1" });
    assert.deepEqual(await wrongParent.guard.run(), expectHold("listing-unknown"));
    assert.deepEqual(wrongParent.ids, [1]);
  });
});

const MODEL_PARENT = "11:99";
const startupInput = (parentId, probe) => ({ listening: true, parentId, name: "Data", probe });

function boundaryLookup(parentId, dirId) {
  return {
    parentId, name: "Data", parentKind: "directory", parentPlain: true, supported: true, direct: true,
    complete: true, kind: dirId === null ? "absent" : "directory", childId: dirId,
    childPlain: dirId === null ? null : true,
  };
}

const boundaryFrame = ({ id, op }, result) => encode({ v: 2, id, op, ok: true, result });

test("v2 requires a complete, matching lookup or observation frame", async (t) => {
  const request = { id: 1, op: "lookup", parentId: MODEL_PARENT };
  const absent = boundaryLookup(MODEL_PARENT, null);
  assert.deepEqual(parseBoundaryReply(boundaryFrame(request, absent), request), absent);
  for (const [label, reply] of [
    ["wrong version", encode({ v: 1, id: 1, op: "lookup", ok: true, result: absent })],
    ["wrong operation", boundaryFrame({ ...request, op: "observe" }, absent)],
    ["wrong ID", boundaryFrame({ ...request, id: 2 }, absent)],
    ["wrong parent", boundaryFrame(request, { ...absent, parentId: "11:23" })],
    ["wrong name", boundaryFrame(request, { ...absent, name: "data" })],
    ["unverified parent", boundaryFrame(request, { ...absent, parentPlain: false })],
    ["incomplete", boundaryFrame(request, { ...absent, complete: false })],
    ["mismatched absence", boundaryFrame(request, { ...absent, childId: MODEL_DIR })],
    ["oversize", Buffer.alloc(BOUNDARY_REPLY_CAP + 1, 0x61)],
    ["partial", boundaryFrame(request, absent).subarray(0, -1)],
    ["duplicate key", Buffer.from(boundaryFrame(request, absent).toString().replace('"op":"lookup"', '"op":"lookup","op":"lookup"'))],
  ]) {
    await t.test(label, () => assert.throws(() => parseBoundaryReply(reply, request), { code: "invalid-observation" }));
  }

  const observe = { ...request, op: "observe", dirId: MODEL_DIR };
  const sample = fakeFile(SETTINGS, Buffer.from([0xff, 13, 10]));
  const proof = parseBoundaryReply(boundaryFrame(observe, oneFile(sample).result), observe);
  assert.deepEqual(proof.results.get(SETTINGS).proof.bytes, Buffer.from([0xff, 13, 10]));
  const changed = ({ entry = sample.entry, outcome = sample.outcome } = {}) =>
    boundaryFrame(observe, oneFile({ entry, outcome }).result);
  for (const [label, reply] of [
    ["parent ID reuse", changed({ entry: { ...sample.entry, id: MODEL_PARENT } })],
    ["partial body", changed({ outcome: { ...sample.outcome, proof: { ...sample.outcome.proof, eof: false } } })],
    ["no body", boundaryFrame(observe, { ...oneFile(sample).result, files: [] })],
    ["noncanonical Base64", changed({ outcome: { ...sample.outcome, proof: { ...sample.outcome.proof, base64: "!!!!" } } })],
    ["oversize settings", boundaryFrame(observe, oneFile(fakeFile(SETTINGS, Buffer.alloc(65537))).result)],
  ]) {
    await t.test(label, () => assert.throws(() => parseBoundaryReply(reply, observe), { code: "invalid-observation" }));
  }
});

test("v2 retires proof on a new request and holds on denied or partial observations", async () => {
  const requestIds = [];
  const raw = Buffer.from('{"gen":4}');
  const probe = createBoundaryProbe(async (request) => {
    requestIds.push([request.op, request.id]);
    if (request.op === "lookup") return boundaryFrame(request, boundaryLookup(MODEL_PARENT, MODEL_DIR));
    if (request.id === 2) return boundaryFrame(request, oneFile(fakeFile(SETTINGS, raw)).result);
    return Buffer.from('{"v":2');
  }, { fixture: TEST_CASE, parentId: MODEL_PARENT });
  await probe.lookup(MODEL_PARENT, "Data");
  await probe.list(MODEL_DIR);
  (await probe.read(MODEL_DIR, SETTINGS, 65536)).bytes.fill(0);
  assert.deepEqual((await probe.read(MODEL_DIR, SETTINGS, 65536)).bytes, raw);
  await assert.rejects(probe.list(MODEL_DIR), { code: "invalid-observation" });
  await assert.rejects(probe.read(MODEL_DIR, SETTINGS, 65536), { code: "read-unknown" });
  assert.deepEqual(requestIds, [["lookup", 1], ["observe", 2], ["observe", 3]]);

  const calls = [];
  const deniedProbe = createBoundaryProbe(async (request) => {
    calls.push(request.op);
    return encode({ v: 2, id: request.id, op: request.op, ok: false, error: "read-denied" });
  }, { fixture: TEST_CASE, parentId: MODEL_PARENT });
  assert.deepEqual(await readStartupBoundary(startupInput(MODEL_PARENT, deniedProbe)), expectHold("probe-unproven"));
  assert.deepEqual(calls, ["lookup"]);
});

test("v2 delayed and oversized child output cannot release an observation", async () => {
  const child = () => Object.assign(new EventEmitter(), {
    stdout: new PassThrough(), stdin: new PassThrough(), stderr: new PassThrough(), pid: 1,
  });
  async function ends(process) {
    const drained = Promise.all([once(process.stdout, "end"), once(process.stderr, "end")]);
    process.stdout.end();
    process.stderr.end();
    await drained;
  }
  const delayed = child();
  let kills = 0;
  const done = new Promise((resolve) => {
    delayed.kill = () => { kills++; resolve(); };
  });
  const wait = assert.rejects(capture(delayed, undefined, 20, BOUNDARY_REPLY_CAP), { code: "incomplete-observation" });
  delayed.stdout.write(boundaryFrame({ id: 1, op: "lookup" }, boundaryLookup(MODEL_PARENT, null)));
  await done;
  await ends(delayed);
  delayed.emit("close", 0, null);
  await wait;
  assert.equal(kills, 1);

  const large = child();
  const over = assert.rejects(capture(large, undefined, CHILD_LIMIT_MS, BOUNDARY_REPLY_CAP), { code: "incomplete-observation" });
  large.stdout.write(Buffer.alloc(BOUNDARY_REPLY_CAP + 1));
  await ends(large);
  large.emit("close", 0, null);
  await over;
});

function fixtureBoundary(cfg, f, beforeRequest) {
  const calls = [];
  const probe = createBoundaryProbe(async (request) => {
    assert.equal(cfg.children.size, 0, "previous direct child still open");
    calls.push(request.op);
    if (beforeRequest) await beforeRequest(request);
    const raw = await boundaryWithTestExe(cfg, request);
    assert.equal(cfg.children.size, 0, "direct child did not close");
    return raw;
  }, f);
  return { probe, calls, run: () => readStartupBoundary(startupInput(f.parentId, probe)) };
}

test("actual GT1_Mega NTFS v2 reads the anchored startup boundary", { skip: !actualEnabled }, async (t) => {
  const cfg = await fixtureConfig();
  const shape = ["lookup", "observe", "observe", "lookup"];
  const fixture = (test, createData = true) => newFixture(test, cfg, { nested: true, createData });

  await t.test("existing clean and legacy settings, then settings-only absence", async (t) => {
    const f = await fixture(t);
    const values = { tier: "known", imageDir: "synthetic-image", future: { keep: [1, "설정"] } };
    const body = Buffer.from(JSON.stringify(values, null, 2));
    await createFile(f, SETTINGS, body);
    await createFile(f, LOCK, ownerRecord(f, "clean"));
    const fileId = await idOfDirOrFile(leaf(f, SETTINGS));
    const lockId = await idOfDirOrFile(leaf(f, LOCK));
    assert.equal(new Set([f.parentId, f.dirId, fileId, lockId]).size, 4);
    const observed = fixtureBoundary(cfg, f);
    assert.deepEqual(await observed.run(), {
      state: "observed", kind: "existing-settings", dirId: f.dirId,
      settings: { fileId, gen: 0, value: values },
    });
    await assert.rejects(observed.probe.read(f.dirId, SETTINGS, 65536), { code: "read-unknown" });
    assert.deepEqual(observed.calls, shape);
    assert.deepEqual(await readFile(leaf(f, SETTINGS)), body);
    assert.equal(await idOfDirOrFile(leaf(f, SETTINGS)), fileId);

    const saved = WIN.join(f.base, "settings-before-absence");
    await rename(leaf(f, SETTINGS), saved);
    const unset = fixtureBoundary(cfg, f);
    assert.deepEqual(await unset.run(), {
      state: "observed", kind: "settings-absent", dirId: f.dirId,
      settings: { fileId: null, gen: 0, value: {} },
    });
    assert.deepEqual(unset.calls, shape);
    assert.equal(await idOfDirOrFile(saved), fileId);
    assert.deepEqual(await readFile(saved), body);
    assert.equal(await idOfDirOrFile(leaf(f, LOCK)), lockId);
  });

  await t.test("first-use absence and a changed name between the two lookups", async (t) => {
    const f = await fixture(t, false);
    const none = fixtureBoundary(cfg, f);
    assert.deepEqual(await none.run(), { state: "observed", kind: "data-dir-absent" });
    assert.deepEqual(none.calls, ["lookup", "lookup"]);
    await assert.rejects(lstat(f.dir), { code: "ENOENT" });
    const changed = fixtureBoundary(cfg, f, async ({ id }) => { if (id === 2) await mkdir(f.dir); });
    assert.deepEqual(await changed.run(), expectHold("evidence-changed"));
    assert.deepEqual(changed.calls, ["lookup", "lookup"]);
    assert.equal(await idOfDirOrFile(f.parent), f.parentId);
    assert.ok((await lstat(f.dir)).isDirectory());
  });

  for (const collision of ["file", "case-alias", "parent-gone"]) {
    await t.test("lookup holds on " + collision, async (t) => {
      const f = await fixture(t, false);
      const item = Buffer.from("synthetic collision");
      const original = WIN.join(f.base, "before");
      if (collision === "file") await writeFile(f.dir, item, { flag: "wx" });
      if (collision === "case-alias") await mkdir(WIN.join(f.parent, "data"));
      if (collision === "parent-gone") await rename(f.parent, original);
      const observed = fixtureBoundary(cfg, f);
      assert.deepEqual(await observed.run(), expectHold("probe-unproven"));
      assert.deepEqual(observed.calls, ["lookup"]);
      if (collision === "file") assert.deepEqual(await readFile(f.dir), item);
      if (collision === "case-alias") assert.equal(await realpath(f.dir), WIN.join(f.parent, "data"));
      if (collision === "parent-gone") assert.equal(await idOfDirOrFile(original), f.parentId);
    });
  }

  for (const leafName of ["Anchor", "Data"]) {
    await t.test("lookup holds on a synthetic " + leafName + " junction", async (t) => {
      const f = await fixture(t, false);
      const source = WIN.join(f.base, "junction-target");
      const destination = leafName === "Anchor" ? f.parent : f.dir;
      await mkdir(source);
      if (leafName === "Anchor") await rename(f.parent, WIN.join(f.base, "reserved-parent"));
      try {
        await symlink(source, destination, "junction");
      } catch (error) {
        if (["EACCES", "EPERM"].includes(error?.code)) {
          t.skip("Windows denied creation of a synthetic junction");
          return;
        }
        throw error;
      }
      try {
        assert.ok((await lstat(destination)).isSymbolicLink());
        const observed = fixtureBoundary(cfg, f);
        assert.deepEqual(await observed.run(), expectHold("probe-unproven"));
        assert.deepEqual(observed.calls, ["lookup"]);
      } finally {
        assert.ok((await lstat(destination)).isSymbolicLink());
        assert.equal(await realpath(destination), source);
        await unlink(destination);
      }
    });
  }

  await t.test("settings hardlink cannot produce exact-file proof", async (t) => {
    const f = await fixture(t);
    const body = Buffer.from('{"gen":3}');
    const file = leaf(f, SETTINGS);
    const alias = WIN.join(f.base, "alias");
    await createFile(f, SETTINGS, body);
    await link(file, alias);
    const id = await idOfDirOrFile(file);
    assert.equal(await idOfDirOrFile(alias), id);
    const observed = fixtureBoundary(cfg, f);
    assert.deepEqual(await observed.run(), expectHold("settings-read-unproven"));
    assert.deepEqual(observed.calls, ["lookup", "observe"]);
    assert.equal(await idOfDirOrFile(alias), id);
    assert.deepEqual(await readFile(alias), body);
  });

  for (const createData of [true, false]) {
    await t.test("24 complete entries pass and 25 hold in " + (createData ? "Data" : "the absent-name parent"), async (t) => {
      const f = await fixture(t, createData);
      const dir = createData ? f.dir : f.parent;
      for (let i = 0; i < 24; i++) await mkdir(WIN.join(dir, "slot-" + i));
      const good = fixtureBoundary(cfg, f);
      assert.equal((await good.run()).kind, createData ? "settings-absent" : "data-dir-absent");
      assert.deepEqual(good.calls, createData ? shape : ["lookup", "lookup"]);
      await mkdir(WIN.join(dir, "slot-24"));
      const overflow = fixtureBoundary(cfg, f);
      assert.deepEqual(await overflow.run(), expectHold("probe-unproven"));
      assert.deepEqual(overflow.calls, createData ? ["lookup", "observe"] : ["lookup"]);
    });
  }

  for (const [from, to] of [[4, 5], [5, 4]]) {
    await t.test("settings keep the same ID with byte change " + from + " to " + to, async (t) => {
      const f = await fixture(t);
      const file = leaf(f, SETTINGS);
      const changed = Buffer.from('{"gen":' + to + '}');
      await createFile(f, SETTINGS, '{"gen":' + from + '}');
      const earlier = await idOfDirOrFile(file);
      const observed = fixtureBoundary(cfg, f, async ({ id }) => { if (id === 3) await writeFile(file, changed); });
      assert.deepEqual(await observed.run(), expectHold("evidence-changed"));
      assert.deepEqual(observed.calls, ["lookup", "observe", "observe"]);
      assert.equal(await idOfDirOrFile(file), earlier);
      assert.deepEqual(await readFile(file), changed);
    });
  }

  for (const [from, to] of [["A", "B"], ["B", "A"]]) {
    await t.test("settings ID replacement with identical bytes " + from + " to " + to, async (t) => {
      const f = await fixture(t);
      const file = leaf(f, SETTINGS);
      const bytes = Buffer.from('{"gen":1}');
      const candidate = Object.fromEntries(["A", "B"].map((name) => [name, WIN.join(f.base, "settings-" + name)]));
      for (const location of Object.values(candidate)) {
        await writeFile(location, bytes, { flag: "wx" });
      }
      const oldId = await idOfDirOrFile(candidate[from]);
      const newId = await idOfDirOrFile(candidate[to]);
      assert.notEqual(oldId, newId);
      await rename(candidate[from], file);
      const observed = fixtureBoundary(cfg, f, async ({ id }) => {
        if (id === 3) {
          await rename(file, candidate[from]);
          await rename(candidate[to], file);
        }
      });
      assert.deepEqual(await observed.run(), expectHold("evidence-changed"));
      assert.deepEqual(observed.calls, ["lookup", "observe", "observe"]);
      assert.equal(await idOfDirOrFile(candidate[from]), oldId);
      assert.equal(await idOfDirOrFile(file), newId);
      assert.deepEqual(await readFile(candidate[from]), bytes);
      assert.deepEqual(await readFile(file), bytes);
    });
  }

  for (const [which, when] of [["Data", 2], ["Anchor", 4]]) {
    await t.test("replacing " + which + " invalidates the next proof", async (t) => {
      const f = await fixture(t);
      const original = which === "Data" ? f.dir : f.parent;
      const id = which === "Data" ? f.dirId : f.parentId;
      const saved = WIN.join(f.base, "earlier");
      const observed = fixtureBoundary(cfg, f, async ({ id: n }) => {
        if (n === when) {
          await rename(original, saved);
          await mkdir(original);
          if (which === "Anchor") await mkdir(f.dir);
        }
      });
      assert.deepEqual(await observed.run(), expectHold("probe-unproven"));
      assert.deepEqual(observed.calls, when === 2 ? ["lookup", "observe"] : shape);
      assert.equal(await idOfDirOrFile(saved), id);
      assert.notEqual(await idOfDirOrFile(original), id);
    });
  }

  await t.test("three maximal bounded binary files fit v2; overlong settings hold", async (t) => {
    const f = await fixture(t);
    const bytes = Buffer.alloc(65536, 0xff);
    for (const name of [SETTINGS, JOURNAL, REVISION]) await createFile(f, name, bytes);
    const observed = fixtureBoundary(cfg, f);
    await observed.probe.lookup(f.parentId, "Data");
    await observed.probe.list(f.dirId);
    for (const name of [SETTINGS, JOURNAL, REVISION]) {
      const proof = await observed.probe.read(f.dirId, name, 65536);
      assert.equal(proof.finalId, await idOfDirOrFile(leaf(f, name)));
      assert.deepEqual(proof.bytes, bytes);
    }
    assert.deepEqual(observed.calls, ["lookup", "observe"]);
    await writeFile(leaf(f, SETTINGS), Buffer.concat([bytes, Buffer.from([0])]));
    const over = fixtureBoundary(cfg, f);
    assert.deepEqual(await over.run(), expectHold("settings-read-unproven"));
    assert.deepEqual(over.calls, ["lookup", "observe"]);
  });

  await t.test("a partial request and directly terminated child cannot release a frame", async (t) => {
    const f = await fixture(t, false);
    const partial = encode({ v: 2, id: 1, op: "lookup", case: f.fixture, parentId: f.parentId }).subarray(0, -1);
    const malformed = launch(cfg, { [MODE]: "observe-v2" });
    await assert.rejects(capture(malformed.child, partial, CHILD_LIMIT_MS, BOUNDARY_REPLY_CAP), { code: "incomplete-observation" });
    assert.equal((await malformed.closed).code, 2);
    const stopped = launch(cfg, { [MODE]: "observe-v2" });
    const rejected = assert.rejects(capture(stopped.child, undefined, CHILD_LIMIT_MS, BOUNDARY_REPLY_CAP),
      { code: "incomplete-observation" });
    try {
      await within(once(stopped.child, "spawn"));
      stopped.child.stdin.write(partial);
    } finally {
      await stopOwned(cfg, stopped);
    }
    await rejected;
    assert.equal(await idOfDirOrFile(f.parent), f.parentId);
    await assert.rejects(lstat(f.dir), { code: "ENOENT" });
  });
});
