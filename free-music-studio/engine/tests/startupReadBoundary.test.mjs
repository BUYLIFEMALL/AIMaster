// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { classifyBootRecovery } from "../src/bootRecovery.mjs";
import { createStartupOwner } from "../src/startup.mjs";
import { readStartupBoundary } from "../src/startupReadBoundary.mjs";

const PARENT = "11:99";
const DIR = "11:100";
const SETTINGS = "engine-settings.json";
const SETTINGS_ID = "11:101";
const LOCK = ".aimaster-data-owner.lock";
const LOCK_ID = "11:102";
const JOURNAL = "model-root-move.json";
const NAME = "Data";
const json = (value) => Buffer.from(JSON.stringify(value));

const legacy = { tier: "balanced", imageDir: "D:\\Synthetic\\Image", extra: { keep: [true, 3] } };
const settingsBytes = json(legacy);
const lockBytes = (state) => Buffer.from(["aimaster-data-owner-v1", DIR, "a".repeat(32), state, ""].join("\n"));

const target = (changes) => ({
  parentId: PARENT, name: NAME, parentKind: "directory", parentPlain: true,
  supported: true, direct: true, complete: true, kind: "directory", childId: DIR, childPlain: true, ...changes,
});
const absent = (changes) => target({ kind: "absent", childId: null, childPlain: null, ...changes });
const item = (name, id, bytes, { entry, proof, error } = {}) => ({
  entry: { name, kind: "file", id, plain: true, ...entry },
  bytes, proof, error,
});
const settings = (bytes = settingsBytes, options) => item(SETTINGS, SETTINGS_ID, bytes, options);
const lock = (bytes = lockBytes("clean"), options) => item(LOCK, LOCK_ID, bytes, options);
const frame = (items = [], listing) => ({ items, listing });
const once = (sample) => [sample, sample];
const denied = (code) => Object.assign(new Error("D:\\synthetic\\path must remain private"), { code });
const hold = (detail) => ({ state: "failed", reason: "needs-check", detail });

const READY_TRACE = ["lookup", "list", SETTINGS, LOCK, "list", SETTINGS, LOCK, "lookup"];
const FOLLOWUPS = ["mkdir", "saveSettings", "initLibrary", "activate", "retry", "adopt", "cleanup", "recover", "spawn"];

function fixture({ lookups = once(target()), frames = once(frame([settings(), lock()])) } = {}) {
  const calls = [];
  const effects = [];
  let pathIndex = 0;
  let frameIndex = -1;
  const probe = {
    async lookup(parentId, name) {
      assert.equal(this, probe);
      assert.equal(parentId, PARENT);
      assert.equal(name, NAME);
      calls.push("lookup");
      assert.ok(pathIndex < lookups.length, "unexpected lookup retry");
      const reply = lookups[pathIndex++];
      if (reply instanceof Error) throw reply;
      return reply;
    },
    async list(dirId) {
      assert.equal(this, probe);
      assert.equal(dirId, DIR);
      calls.push("list");
      const next = frames[++frameIndex];
      assert.ok(next, "unexpected list retry");
      if (next instanceof Error) throw next;
      return {
        dirId: DIR, kind: "directory", plain: true, complete: true,
        entries: next.items.map(({ entry }) => entry), ...next.listing,
      };
    },
    async read(dirId, name, limit) {
      assert.equal(this, probe);
      assert.equal(dirId, DIR);
      calls.push(name);
      const found = frames[frameIndex].items.find(({ entry }) => entry.name === name);
      assert.ok(found, "read of an unlisted file");
      assert.equal(limit, name === LOCK ? 160 : 65536);
      if (found.error) throw found.error;
      const id = found.entry.id;
      return {
        dirId: DIR, entryId: id, openedId: id, finalId: id, kind: "file", plain: true,
        linkCount: 1, eof: true, bytes: found.bytes, ...found.proof,
      };
    },
  };
  for (const effect of FOLLOWUPS) {
    Object.defineProperty(probe, effect, {
      get() {
        effects.push(effect);
        throw new Error("read boundary requested an effect");
      },
    });
  }
  return { input: { listening: true, parentId: PARENT, name: NAME, probe }, calls, effects };
}

async function expectHold(options, detail, trace) {
  const f = fixture(options);
  assert.deepEqual(await readStartupBoundary(f.input), hold(detail));
  assert.deepEqual(f.effects, []);
  if (trace) assert.deepEqual(f.calls, trace);
}

test("port must be explicitly confirmed before even inspecting the probe", async () => {
  for (const listening of [undefined, null, false, "true", 1, Promise.resolve(true)]) {
    const f = fixture();
    let queried = 0;
    const input = { listening };
    Object.defineProperty(input, "probe", { get() { queried++; return f.input.probe; } });
    assert.deepEqual(await readStartupBoundary(input), hold("port-unconfirmed"));
    assert.equal(queried, 0);
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.effects, []);
  }
  const f = fixture();
  assert.deepEqual(await readStartupBoundary({ ...f.input, listening: false }), hold("port-unconfirmed"));
  assert.deepEqual(f.calls, []);
});

test("a simulated listen error leaves the read trace empty", async () => {
  const f = fixture();
  const server = new EventEmitter();
  server.listen = () => server.emit("error", denied("EADDRINUSE"));
  const port = createStartupOwner({ port: 0, createServer: () => server });
  await assert.rejects(port.claim(), { code: "EADDRINUSE" });
  assert.deepEqual(await readStartupBoundary({ ...f.input, listening: port.claimed }), hold("port-unconfirmed"));
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.effects, []);
});

test("missing or unproven probe and target configuration reads zero", async () => {
  const f = fixture();
  const { lookup, list, read } = f.input.probe;
  for (const probe of [undefined, {}, { lookup, read }, Object.create({ lookup, list, read })]) {
    assert.deepEqual(await readStartupBoundary({ ...f.input, probe }), hold("probe-unproven"));
  }
  for (const name of [undefined, "", "..", "A\\Data", "A/Data", "Data.", "Data ", "CON", "Data\0"]) {
    assert.deepEqual(await readStartupBoundary({ ...f.input, name }), hold("probe-unproven"));
  }
  assert.deepEqual(await readStartupBoundary({ ...f.input, parentId: "11:0" }), hold("probe-unproven"));
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.effects, []);
});

test("existing settings are checked twice and legacy generation does not change their fields", async () => {
  const unrelated = item("models", "11:104", null, { entry: { kind: "directory" } });
  const first = [settings(), lock(), unrelated];
  const f = fixture({ frames: [frame(first), frame([...first].reverse())] });
  const result = await readStartupBoundary(f.input);
  assert.deepEqual(result, {
    state: "observed", kind: "existing-settings", dirId: DIR,
    settings: { fileId: SETTINGS_ID, gen: 0, value: legacy },
  });
  assert.equal(Object.hasOwn(result.settings.value, "gen"), false);
  assert.deepEqual(settingsBytes, json(legacy));
  assert.deepEqual(Object.keys(result).sort(), ["dirId", "kind", "settings", "state"]);
  assert.equal(classifyBootRecovery(result).open, false);
  assert.deepEqual(f.calls, READY_TRACE);
  assert.deepEqual(f.effects, []);
});

test("an existing generation and unknown settings survive the read", async () => {
  const existing = { ...legacy, gen: 4, modelsDir: "D:\\Synthetic\\Models", other: { untouched: "✓" } };
  const f = fixture({ frames: once(frame([settings(json(existing))])) });
  const result = await readStartupBoundary(f.input);
  assert.equal(result.kind, "existing-settings");
  assert.equal(result.settings.gen, 4);
  assert.deepEqual(result.settings.value, existing);
  assert.deepEqual(f.calls, ["lookup", "list", SETTINGS, "list", SETTINGS, "lookup"]);
  assert.deepEqual(f.effects, []);
});

test("settings-only absence keeps the existing directory and defaults to generation zero", async () => {
  const f = fixture({ frames: once(frame([lock()])) });
  assert.deepEqual(await readStartupBoundary(f.input), {
    state: "observed", kind: "settings-absent", dirId: DIR, settings: { fileId: null, gen: 0, value: {} },
  });
  assert.deepEqual(f.calls, ["lookup", "list", LOCK, "list", LOCK, "lookup"]);
  assert.deepEqual(f.effects, []);
});

test("initial directory absence needs two direct results under a verified parent", async () => {
  const f = fixture({ lookups: once(absent()), frames: [] });
  assert.deepEqual(await readStartupBoundary(f.input), { state: "observed", kind: "data-dir-absent" });
  assert.deepEqual(f.calls, ["lookup", "lookup"]);
  assert.deepEqual(f.effects, []);
});

for (const [description, look] of [
  ["missing parent", absent({ parentKind: "absent" })],
  ["non-directory parent", absent({ parentKind: "file" })],
  ["linked parent", absent({ parentPlain: false })],
  ["not direct", absent({ direct: false })],
  ["unsupported", absent({ supported: false })],
  ["support unknown", absent({ supported: null })],
  ["incomplete", absent({ complete: false })],
  ["parent ID differs", absent({ parentId: "11:888" })],
  ["name differs", absent({ name: "data" })],
  ["linked target", target({ childPlain: false })],
  ["file at the target name", target({ kind: "file" })],
  ["parent and child IDs alias", target({ childId: PARENT })],
  ["target ID on a different volume", target({ childId: "12:100" })],
  ["dirty absence proof", absent({ childId: DIR, childPlain: true })],
]) {
  test("unproven target is held: " + description, async () => {
    await expectHold({ lookups: [look], frames: [] }, "target-unproven", ["lookup"]);
  });
}

test("an error from lookup cannot prove absence", async () => {
  for (const code of ["ENOENT", "ENOTDIR", "EACCES", "IO"]) {
    await expectHold({ lookups: [denied(code)] }, "probe-unproven", ["lookup"]);
  }
});

test("a change after lookup holds existing and first-use paths", async () => {
  await expectHold({ lookups: [absent(), target()] }, "evidence-changed", ["lookup", "lookup"]);
  await expectHold({ lookups: [target(), target({ childId: "11:200" })] }, "evidence-changed", READY_TRACE);
  await expectHold({ lookups: [target(), target({ parentId: "11:200" })] }, "evidence-changed", READY_TRACE);
  await expectHold({ lookups: [target(), absent()] }, "evidence-changed", READY_TRACE);
});

const filler = Array.from({ length: 25 }, (_, index) => item("file-" + index, "11:" + (index + 200), null));
for (const [description, listing] of [
  ["partial empty reply", frame([], { complete: false })],
  ["unverified directory", frame([], { plain: false })],
  ["directory ID changed", frame([], { dirId: "11:299" })],
  ["over bound", frame(filler)],
  ["sparse reply", frame([], { entries: new Array(1) })],
]) {
  test("listing does not prove absence: " + description, async () => {
    await expectHold({ frames: [listing] }, "listing-unknown", ["lookup", "list"]);
  });
}

test("an incomplete second listing cannot establish agreement", async () => {
  await expectHold({ frames: [frame(), frame([], { complete: false })] }, "listing-unknown", ["lookup", "list", "list"]);
  await expectHold({ frames: [frame(filler.slice(0, 24)), frame(filler)] }, "listing-unknown", ["lookup", "list", "list"]);
});

test("complete listing at the bound can prove settings absence", async () => {
  const f = fixture({ frames: once(frame(filler.slice(0, 24))) });
  assert.equal((await readStartupBoundary(f.input)).kind, "settings-absent");
  assert.deepEqual(f.calls, ["lookup", "list", "list", "lookup"]);
  assert.deepEqual(f.effects, []);
});

test("listing I/O errors are held with no raw path in the result", async () => {
  await expectHold({ frames: [denied("EACCES")] }, "probe-unproven", ["lookup", "list"]);
  await expectHold({ frames: [frame(), denied("ENOENT")] }, "listing-unknown", ["lookup", "list", "list"]);
});

for (const [description, entry] of [
  ["case-alias name", { name: "ENGINE-SETTINGS.JSON" }],
  ["linked file", { plain: false }],
  ["directory at settings name", { kind: "directory" }],
  ["parent ID alias", { id: PARENT }],
  ["data directory ID alias", { id: DIR }],
  ["wrong volume", { id: "12:101" }],
]) {
  test("unproven settings entry is held: " + description, async () => {
    await expectHold({ frames: [frame([settings(settingsBytes, { entry })])] },
      "settings-entry-unproven", ["lookup", "list"]);
  });
}

test("no false absence for duplicate settings aliases or staged settings", async () => {
  const alias = item("ENGINE-SETTINGS.JSON", "11:207", settingsBytes);
  await expectHold({ frames: [frame([settings(), alias])] }, "settings-entry-unproven", ["lookup", "list"]);
  const inFlight = item(".ENGINE-SETTINGS.JSON.tmp-synthetic", "11:208", null);
  await expectHold({ frames: [frame([inFlight])] }, "settings-temp-evidence", ["lookup", "list"]);
  await expectHold({ frames: [frame(), frame([inFlight])] }, "settings-temp-evidence", ["lookup", "list", "list"]);
});

test("settings and lock IDs must denote distinct files", async () => {
  const same = item(LOCK, SETTINGS_ID, lockBytes("clean"));
  await expectHold({ frames: [frame([settings(), same])] }, "listing-unknown", ["lookup", "list", SETTINGS]);
});

for (const withSettings of [true, false]) {
  const label = withSettings ? "settings present" : "settings absent";
  const listedSettings = withSettings ? [settings()] : [];
  const normal = frame([...listedSettings, lock()]);
  const alias = frame([...listedSettings, lock(lockBytes("clean"), { entry: { id: PARENT } })]);

  test("a clean lock cannot reuse the parent ID in the first listing: " + label, async () => {
    await expectHold({ frames: once(alias) }, "listing-unknown", ["lookup", "list"]);
  });

  test("a clean lock cannot reuse the parent ID in the second listing: " + label, async () => {
    const firstReads = withSettings ? [SETTINGS, LOCK] : [LOCK];
    await expectHold({ frames: [normal, alias] }, "listing-unknown", ["lookup", "list", ...firstReads, "list"]);
  });
}

for (const kind of ["file", "directory"]) {
  test("an unrelated direct " + kind + " cannot reuse the parent ID", async () => {
    const direct = item("other", PARENT, null, { entry: { kind } });
    const alias = frame([settings(), lock(), direct]);
    await expectHold({ frames: once(alias) }, "listing-unknown", ["lookup", "list"]);
    const normal = frame([settings(), lock(), item("other", "11:109", null, { entry: { kind } })]);
    await expectHold({ frames: [normal, alias] }, "listing-unknown", ["lookup", "list", SETTINGS, LOCK, "list"]);
  });
}

test("distinct parent and child IDs allow reordered complete listings without settings", async () => {
  const entries = [lock(), item("other", "11:109", null)];
  const f = fixture({ frames: [frame(entries), frame([...entries].reverse())] });
  assert.deepEqual(await readStartupBoundary(f.input), {
    state: "observed", kind: "settings-absent", dirId: DIR, settings: { fileId: null, gen: 0, value: {} },
  });
  assert.deepEqual(f.calls, ["lookup", "list", LOCK, "list", LOCK, "lookup"]);
  assert.deepEqual(f.effects, []);
});

for (const [description, proof] of [
  ["partial read", { eof: false }],
  ["hard links", { linkCount: 2 }],
  ["reparse point", { plain: false }],
  ["directory", { kind: "directory" }],
  ["different listing ID", { entryId: "11:197" }],
  ["different opened ID", { openedId: "11:197" }],
  ["different final ID", { finalId: "11:197" }],
  ["different directory ID", { dirId: "11:197" }],
  ["wrong byte type", { bytes: new Uint8Array([123, 125]) }],
  ["body larger than bound", { bytes: Buffer.alloc(65537) }],
]) {
  test("unproven settings bytes are held: " + description, async () => {
    await expectHold({ frames: [frame([settings(settingsBytes, { proof })])] },
      "settings-read-unproven", ["lookup", "list", SETTINGS]);
  });
}

test("settings read error, including ENOENT after listing, is held", async () => {
  for (const code of ["EACCES", "ENOENT", "SHARING_VIOLATION"]) {
    await expectHold({ frames: [frame([settings(settingsBytes, { error: denied(code) })])] },
      "settings-read-unknown", ["lookup", "list", SETTINGS]);
  }
});

for (const [description, bytes, detail = "settings-corrupt"] of [
  ["invalid UTF-8", Buffer.from([0xff])],
  ["UTF-8 BOM", Buffer.from([0xef, 0xbb, 0xbf, 123, 125])],
  ["invalid JSON", Buffer.from("{")],
  ["array", json([])],
  ["null", json(null)],
  ["duplicate top-level setting", Buffer.from('{"gen":1,"gen":2}')],
  ["duplicate key in future settings", Buffer.from('{"extra":{"x":0,"x":1}}')],
  ["negative generation", json({ gen: -1 }), "settings-generation-unproven"],
  ["non-number generation", json({ gen: "0" }), "settings-generation-unproven"],
  ["fractional generation", json({ gen: 0.5 }), "settings-generation-unproven"],
  ["generation outside safe integer range", json({ gen: Number.MAX_SAFE_INTEGER + 1 }), "settings-generation-unproven"],
]) {
  test("invalid settings are held: " + description, async () => {
    await expectHold({ frames: [frame([settings(bytes)])] }, detail, ["lookup", "list", SETTINGS]);
  });
}

test("the second observation compares file ID, presence and exact original bytes", async () => {
  const replacement = settings(settingsBytes, { entry: { id: "11:207" } });
  for (const [before, after] of [
    [[settings()], [replacement]],
    [[settings()], []],
    [[], [settings()]],
    [[settings()], [settings(Buffer.from(JSON.stringify(legacy, null, 2)))]],
    [[settings()], [settings(json({ ...legacy, gen: 1 }))]],
  ]) {
    await expectHold({ frames: [frame(before), frame(after)] }, "evidence-changed", [
      "lookup", "list", ...(before.length ? [SETTINGS] : []), "list", ...(after.length ? [SETTINGS] : []),
    ]);
  }
});

test("the first raw settings snapshot survives reuse of the probe's buffer", async () => {
  const firstBytes = json({ gen: 7 });
  const f = fixture({ frames: once(frame([settings(firstBytes)])) });
  const { list } = f.input.probe;
  let listings = 0;
  f.input.probe.list = function (dirId) {
    if (++listings === 2) firstBytes[7] = "8".charCodeAt(0);
    return list.call(this, dirId);
  };
  assert.deepEqual(await readStartupBoundary(f.input), hold("evidence-changed"));
  assert.deepEqual(f.calls, ["lookup", "list", SETTINGS, "list", SETTINGS]);
  assert.deepEqual(f.effects, []);
});

test("lock, journal and temporary recovery evidence use the established hold rules", async () => {
  const lockOnly = (entry) => ({ frames: once(frame([entry])) });
  await expectHold(lockOnly(lock(lockBytes("armed"))), "owner-armed", ["lookup", "list", LOCK, "list", LOCK]);
  await expectHold(lockOnly(lock(Buffer.from("invalid"))), "owner-unproven", ["lookup", "list", LOCK, "list", LOCK]);
  await expectHold(lockOnly(lock(lockBytes("clean"), { error: denied("SHARING_VIOLATION") })),
    "owner-busy", ["lookup", "list", LOCK]);
  await expectHold(lockOnly(item(JOURNAL, "11:103", Buffer.from("{"))),
    "journal-corrupt", ["lookup", "list", JOURNAL, "list", JOURNAL]);
  await expectHold(lockOnly(item(".model-root-move.json.tmp-synthetic", "11:103", null)),
    "prior-evidence", ["lookup", "list", "list"]);
  await expectHold(lockOnly(item(".aimaster-adopt.lock", "11:103", null)),
    "prior-evidence", ["lookup", "list", "list"]);
  await expectHold({ frames: [frame([lock()]), frame([lock(lockBytes("armed"))])] },
    "evidence-changed", ["lookup", "list", LOCK, "list", LOCK]);
});

test("independent memory checks gate effects after a successful reading", async (t) => {
  for (const [description, evidence, expected] of [
    ["no long-lived owner", { before: false }, ["acquire"]],
    ["owner lost before effect", { before: true, live: false }, ["acquire", "verify"]],
    ["final confirmation missing", { before: true, live: true }, ["acquire", "verify", "confirmation"]],
    ["final confirmation uncertain", { before: true, live: true, final: "unknown" }, ["acquire", "verify", "confirmation"]],
    ["live owner and confirmed prerequisite", { before: true, live: true, final: "confirmed" },
      ["acquire", "verify", "confirmation", "effect"]],
  ]) {
    await t.test(description, async () => {
      const f = fixture();
      const observed = await readStartupBoundary(f.input);
      assert.equal(observed.state, "observed");
      // This separate memory-only caller audits the inputs to a later effect.
      const trace = [];
      const record = (name, value) => { trace.push(name); return value; };
      const start = () => {
        const token = record("acquire", evidence.before ? {} : null);
        if (!token || !record("verify", evidence.live)) return "needs-check";
        if (record("confirmation", evidence.final) !== "confirmed") return "needs-check";
        return record("effect", "confirmed");
      };
      assert.equal(start(), expected.includes("effect") ? "confirmed" : "needs-check");
      assert.deepEqual(trace, expected);
      assert.deepEqual(f.calls, READY_TRACE);
      assert.deepEqual(f.effects, []);
    });
  }
});
