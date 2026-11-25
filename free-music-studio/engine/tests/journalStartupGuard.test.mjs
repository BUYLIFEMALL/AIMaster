// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { classifyBootRecovery, runBootRecovery } from "../src/bootRecovery.mjs";
import { createJournalStartupGuard } from "../src/journalStartupGuard.mjs";
import { classifyJournalRead, createMoveJournal } from "../src/persist.mjs";

const DIR = "D:\\fixture\\Data";
const DIR_ID = "11:100";
const JOURNAL = "model-root-move.json";
const REVISION = ".model-root-move.rev-0001";
const LOCK = ".aimaster-data-owner.lock";
const LOCK_FORMAT = "aimaster-data-owner-v1";
const PARENT = DIR + "\\models";
const FROM = DIR + "\\source-image";
const TO = PARENT + "\\Image_Model";
const JOURNAL_ID = "11:101";
const REVISION_ID = "11:102";
const LOCK_ID = "11:103";
const GENERATION = 0;

const jsonBytes = (o) => Buffer.from(JSON.stringify(o, null, 2));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

// Reconstruct the fixed 97fe2426d Go laboratory record with synthetic paths and IDs.
// The field order follows effectsRevZeroJSON and the revisionEnvelope Go struct.
const PLAN = {
  jobId: "fixture-job", genBefore: 0,
  steps: [{ kind: "image", method: "copy", from: FROM, to: TO, fromId: "11:105" }],
  ops: [
    { op: "prepare", dirs: [TO], marker: true },
    { op: "copy", kind: "image", from: FROM, to: TO },
    { op: "verify", kinds: ["image"] },
    { op: "commit", set: { imageDir: TO }, previous: { imageDir: FROM } },
    { op: "cleanup-originals", paths: [FROM] },
  ],
  intents: [{ i: 0, op: "prepare", state: "intent" }],
};
const PENDING = { kind: "image", parent: PARENT, parentId: null, name: "Image_Model", targetId: null, phase: "pending" };
const REV_ZERO = { format: 2, rev: 0, plan: PLAN, prepareNative: [PENDING] };
const REV_ZERO_BYTES = jsonBytes(REV_ZERO);
const PREVIOUS = {
  id: JOURNAL_ID,
  sha256: "d94d31bc521a106996be06c5a6e4eba528d5c4f275b303f6bbc57ebd8c728ac2",
  planSha256: "66244ec4b6c1f61a601a3c4ebd45fb65174f5d010e65602e473fe480690b30e0",
};
const REV_ONE = {
  format: "aimaster-native-prepare-revision-v1",
  jobId: "fixture-job",
  previous: PREVIOUS,
  record: { format: 2, rev: 1, plan: PLAN, prepareNative: [{ ...PENDING, parentId: "11:104", phase: "mkdir-intent" }] },
};
const REV_ONE_BYTES = jsonBytes(REV_ONE);
const LOCK_NONCE = "c".repeat(32);
const lockBytes = (state, dirId = DIR_ID) => Buffer.from([LOCK_FORMAT, dirId, LOCK_NONCE, state, ""].join("\n"));

function item(name, id, bytes, { kind = "file", plain = true, proof, readError } = {}) {
  return { listing: { name, id, kind, plain }, bytes, proof, readError };
}

const head = (bytes = REV_ZERO_BYTES, id = JOURNAL_ID, options) => item(JOURNAL, id, bytes, options);
const next = (bytes = REV_ONE_BYTES, options) => item(REVISION, REVISION_ID, bytes, options);
const lock = (bytes = lockBytes("clean"), options) => item(LOCK, LOCK_ID, bytes, options);

function frame(items = [], list = {}) {
  return { items, list };
}

function makeProbe(frames) {
  const calls = [];
  const effects = [];
  let at = -1;
  const probe = {
    async list() {
      calls.push(["list"]);
      at++;
      const snapshot = frames[at];
      if (!snapshot) throw new Error("unexpected list retry");
      const { items, list } = snapshot;
      if (list.error) throw list.error;
      return { dirId: DIR_ID, kind: "directory", plain: true, complete: true, entries: items.map((o) => o.listing), ...list };
    },
    async read(name, limit) {
      calls.push(["read", name, limit]);
      const entry = frames[at].items.find((o) => o.listing.name === name);
      if (!entry) throw new Error("unexpected read of unlisted evidence");
      if (entry.readError) throw entry.readError;
      return {
        dirId: DIR_ID, entryId: entry.listing.id, openedId: entry.listing.id, finalId: entry.listing.id,
        kind: "file", plain: true, linkCount: 1, eof: true, bytes: entry.bytes, ...entry.proof,
      };
    },
  };
  for (const effect of ["write", "rename", "remove", "retry", "recover", "spawn", "clearIfSame"]) {
    Object.defineProperty(probe, effect, {
      get() {
        effects.push(effect);
        throw new Error("effect requested");
      },
    });
  }
  return { probe, calls, effects };
}

async function evaluate(frames, detail, { dirId = DIR_ID, generation = GENERATION, calls } = {}) {
  const input = makeProbe(frames);
  const guard = createJournalStartupGuard({ probe: input.probe, dirId, expectedGeneration: generation });
  const result = await guard.run();
  if (detail === "idle") {
    assert.deepEqual(result, { state: "idle", settled: true });
    assert.deepEqual(classifyBootRecovery(result), { open: true, detail: "settled", injected: true });
  } else {
    assert.deepEqual(result, { state: "failed", reason: "needs-check", detail });
    assert.deepEqual(classifyBootRecovery(result), { open: false, detail, injected: true });
  }
  assert.deepEqual(input.effects, []);
  if (calls) assert.deepEqual(input.calls.map(([op, name]) => name || op), calls);
  return input.calls;
}

const twice = (snapshot) => [snapshot, snapshot];
const ioError = (code) => Object.assign(new Error("D:\\private\\internal error"), { code });

test("idle requires two complete agreeing observations and no evidence", async (t) => {
  await t.test("confirmed empty", async () => {
    await evaluate(twice(frame()), "idle", { calls: ["list", "list"] });
  });
  await t.test("clean must be checked twice", async () => {
    await evaluate(twice(frame([lock()])), "idle", { calls: ["list", LOCK, "list", LOCK] });
  });
  await t.test("same unrelated direct children may arrive in a different enumeration order", async () => {
    const items = [item("engine-settings.json", "11:108"), item("models", "11:109", null, { kind: "directory" })];
    await evaluate([frame(items), frame([...items].reverse())], "idle");
  });
  await t.test("the exact bounded count requires an explicit complete result", async () => {
    const items = Array.from({ length: 24 }, (_, index) => item("unrelated-" + index, "11:" + (200 + index)));
    await evaluate(twice(frame(items)), "idle", { calls: ["list", "list"] });
    await evaluate([frame(items, { complete: false })], "listing-unknown", { calls: ["list"] });
  });
  await t.test("the real boot classifier consumes the injected result only", async () => {
    const input = makeProbe(twice(frame([lock(lockBytes("armed"))])));
    const recovery = createJournalStartupGuard({ probe: input.probe, dirId: DIR_ID });
    assert.deepEqual(await runBootRecovery({ recovery }), { open: false, detail: "owner-armed", injected: true });
    assert.deepEqual(input.effects, []);
    assert.deepEqual(input.calls.map(([op, name]) => name || op), ["list", LOCK, "list", LOCK]);
  });
});

test("orphan, temporary, marker, and owner evidence always holds", async (t) => {
  const scenarios = [
    ["rev 1 with no canonical record", [next()], "orphan-revision"],
    ["clean does not override orphan", [next(), lock()], "orphan-revision"],
    ["future revision alone", [item(".model-root-move.rev-0002", "11:111")], "revision-order"],
    ["staged rev with no canonical record", [item(".model-root-move.stage-abc-1", "11:111")], "prior-evidence"],
    ["old temporary record with no canonical record", [item(".model-root-move.json.tmp-old", "11:111")], "prior-evidence"],
    ["unknown evidence suffix", [item(".model-root-move.other", "11:111")], "prior-evidence"],
    ["leftover model marker", [item(".aimaster-move-fixture-job", "11:111")], "prior-evidence"],
    ["leftover adoption lock", [item(".aimaster-adopt.lock", "11:111")], "prior-evidence"],
    ["stage along with clean", [item(".model-root-move.stage-abc-1", "11:111"), lock()], "prior-evidence"],
    ["armed without canonical record", [lock(lockBytes("armed"))], "owner-armed"],
    ["guard from another directory", [lock(lockBytes("clean", "11:909"))], "owner-unproven"],
    ["guard cannot be empty", [lock(Buffer.alloc(0))], "owner-unproven"],
    ["partial guard", [lock(Buffer.from(LOCK_FORMAT))], "owner-unproven"],
    ["guard version unknown", [lock(Buffer.from(lockBytes("clean").toString().replace("-v1", "-v2")))], "owner-unproven"],
  ];
  for (const [name, items, detail] of scenarios) {
    await t.test(name, () => evaluate(twice(frame(items)), detail));
  }
});

test("failed, partial, or contradictory observations never masquerade as absence", async (t) => {
  const malformedList = [
    ["incomplete", { complete: false }],
    ["uncertain completeness", { complete: "yes" }],
    ["parent unknown", { dirId: undefined }],
    ["different directory", { dirId: "11:900" }],
    ["parent is a file", { kind: "file" }],
    ["parent not plain", { plain: false }],
    ["permission error", { error: ioError("EACCES") }],
    ["directory ENOENT", { error: ioError("ENOENT") }],
    ["truncated at configured bound", { entries: Array.from({ length: 25 }, (_, i) => item("f" + i, "11:" + (200 + i)).listing) }],
    ["sparse observation", { entries: Array(1) }],
    ["unsupported kind", { entries: [item("odd", "11:200", null, { kind: "device" }).listing] }],
    ["cross-volume entry", { entries: [item("odd", "12:200").listing] }],
    ["unprovable entry ID", { entries: [item("odd", "11:0").listing] }],
    ["name collision", { entries: [item("a", "11:200"), item("A", "11:201")].map((x) => x.listing) }],
    ["duplicate entry identity", { entries: [item("a", "11:200"), item("b", "11:200")].map((x) => x.listing) }],
  ];
  for (const [name, raw] of malformedList) {
    await t.test(name, () => evaluate([frame([], raw)], "listing-unknown", { calls: ["list"] }));
  }
  const reads = [
    ["entry vanished", { readError: ioError("ENOENT") }, "evidence-changed"],
    ["access denied", { readError: ioError("EACCES") }, "read-unknown"],
    ["unexpected read error", { readError: ioError("IO") }, "read-unknown"],
    ["different parent", { proof: { dirId: "11:900" } }, "read-unproven"],
    ["different opened ID", { proof: { openedId: "11:900" } }, "read-unproven"],
    ["different final ID", { proof: { finalId: "11:900" } }, "read-unproven"],
    ["different listed ID", { proof: { entryId: "11:900" } }, "read-unproven"],
    ["incomplete bytes", { proof: { eof: false } }, "read-unproven"],
    ["hard link not proven single", { proof: { linkCount: 2 } }, "read-unproven"],
    ["reparse status uncertain", { proof: { plain: false } }, "read-unproven"],
    ["wrong opened type", { proof: { kind: "directory" } }, "read-unproven"],
    ["beyond bounded input", { proof: { bytes: Buffer.alloc(65537) } }, "read-unproven"],
  ];
  for (const [name, options, detail] of reads) {
    await t.test(name, () => evaluate([frame([head(REV_ZERO_BYTES, JOURNAL_ID, options)])], detail, { calls: ["list", JOURNAL] }));
  }
  await t.test("owner sharing conflict", () => evaluate([frame([lock(lockBytes("clean"), { readError: ioError("SHARING_VIOLATION") })])],
    "owner-busy", { calls: ["list", LOCK] }));
  await t.test("parent identity must be expected", () => evaluate([], "probe-unproven", { dirId: "11:0", calls: [] }));
  await t.test("noncanonical evidence case", () => evaluate([frame([item(JOURNAL.toUpperCase(), JOURNAL_ID, REV_ZERO_BYTES)])],
    "entry-unproven", { calls: ["list"] }));
  await t.test("evidence name is a directory", () => evaluate([frame([head(REV_ZERO_BYTES, JOURNAL_ID, { kind: "directory" })])],
    "entry-unproven", { calls: ["list"] }));
  await t.test("entry is a junction", () => evaluate([frame([head(REV_ZERO_BYTES, JOURNAL_ID, { plain: false })])],
    "listing-unknown", { calls: ["list"] }));
});

test("bookends compare identity, kind, names and captured bytes", async (t) => {
  const parentSettings = (id, kind = "file") => item("engine-settings.json", id, null, { kind });
  const cases = [
    ["late evidence", frame(), frame([next()])],
    ["evidence disappeared", frame([next()]), frame()],
    ["same name with a new ID", frame([head()]), frame([head(REV_ZERO_BYTES, "11:140")])],
    ["same name with a new kind", frame([parentSettings("11:141")]), frame([parentSettings("11:141", "directory")])],
    ["clean changed to armed with the same ID", frame([lock()]), frame([lock(lockBytes("armed"))])],
    ["same journal ID with changed bytes", frame([head()]), frame([head(jsonBytes({ ...REV_ZERO, irrelevant: true }))])],
  ];
  for (const [name, before, after] of cases) {
    await t.test(name, () => evaluate([before, after], "evidence-changed"));
  }
  await t.test("second listing cannot be partial", () => evaluate([frame(), frame([], { complete: false })],
    "listing-unknown", { calls: ["list", "list"] }));
  await t.test("second read failure is held without a retry", () => evaluate([
    frame([lock()]), frame([lock(lockBytes("clean"), { readError: ioError("ENOENT") })]),
  ], "evidence-changed", { calls: ["list", LOCK, "list", LOCK] }));
  await t.test("probe accessors are not executed", async () => {
    let getters = 0;
    const probe = { get list() { getters++; return () => frame(); }, read() {} };
    const guard = createJournalStartupGuard({ probe, dirId: DIR_ID });
    assert.deepEqual(await guard.run(), { state: "failed", reason: "needs-check", detail: "probe-unproven" });
    assert.equal(getters, 0);
  });
  await t.test("shared buffers cannot rewrite the first observation", async () => {
    const shared = lockBytes("clean");
    const input = makeProbe(twice(frame([lock(shared)])));
    const list = input.probe.list.bind(input.probe);
    let count = 0;
    input.probe.list = () => {
      if (++count === 2) lockBytes("armed").copy(shared);
      return list();
    };
    const guard = createJournalStartupGuard({ probe: input.probe, dirId: DIR_ID });
    assert.deepEqual(await guard.run(), { state: "failed", reason: "needs-check", detail: "evidence-changed" });
    assert.deepEqual(input.effects, []);
  });
});

test("legacy journal content keeps its type and never opens the guard", async (t) => {
  const complete = { ...PLAN, intents: [{ i: 0, op: "prepare", state: "done" }] };
  const completedNative = {
    format: 2, rev: 4, plan: complete,
    prepareNative: [{ ...PENDING, parentId: "11:104", targetId: "11:106", phase: "marker-confirmed" }],
  };
  const cases = [
    ["valid v1 pending", jsonBytes(PLAN), "prior-v1-pending"],
    ["valid v1 confirmed", jsonBytes(complete), "prior-v1"],
    ["normal single v2 rev zero", REV_ZERO_BYTES, "prior-v2"],
    ["normal single v2 rev one", jsonBytes(REV_ONE.record), "prior-v2"],
    ["normal single v2 complete", jsonBytes(completedNative), "prior-v2"],
    ["bad v1 shape", jsonBytes({ genBefore: 0 }), "journal-corrupt"],
    ["bad v2 shape", jsonBytes({ format: 2, rev: 0 }), "journal-corrupt"],
    ["future regular format", jsonBytes({ format: 3 }), "journal-format"],
    ["bad JSON", Buffer.from("{"), "journal-corrupt"],
    ["ill-formed bytes", Buffer.from([0x7b, 0xff, 0x7d]), "journal-corrupt"],
    ["duplicate decoded key", Buffer.from('{"format":2,"f\\u006frmat":2}'), "journal-corrupt"],
  ];
  for (const [name, bytes, detail] of cases) {
    await t.test(name, () => evaluate(twice(frame([head(bytes)])), detail));
  }
  await t.test("genBefore differs from confirmed generation", () => evaluate(twice(frame([head()])), "generation-mismatch", { generation: 1 }));
  await t.test("generation unknown", () => evaluate(twice(frame([head()])), "generation-unknown", { generation: null }));
  await t.test("current reader sees only the missing canonical path", async () => {
    const calls = [];
    const fs = {
      async readFile(file) {
        calls.push(file);
        throw ioError("ENOENT");
      },
      async lstat(dir) {
        calls.push(dir);
        return { isSymbolicLink: () => false, isDirectory: () => true };
      },
    };
    const reader = createMoveJournal({ file: DIR + "\\" + JOURNAL, fs, p: { dirname: () => DIR } });
    assert.deepEqual(classifyJournalRead(await reader.read()), { kind: "absent" });
    assert.deepEqual(calls, [DIR + "\\" + JOURNAL, DIR]);
    await evaluate(twice(frame([next()])), "orphan-revision");
  });
});

test("fixed Go revision envelope and predecessor fingerprints agree", async () => {
  assert.equal(sha(REV_ZERO_BYTES), PREVIOUS.sha256);
  assert.equal(sha(JSON.stringify(PLAN)), PREVIOUS.planSha256);
  assert.equal(sha(REV_ONE_BYTES), "9cdb3dcf795958a5a372b111b5b80ad0fabcf6a2efaaa462619b97fe21990530");
  await evaluate(twice(frame([head(), next()])), "prior-revision",
    { calls: ["list", JOURNAL, REVISION, "list", JOURNAL, REVISION] });
});

test("canonical Go paths with an ampersand retain the exact predecessor bytes", async (t) => {
  const withAmpersand = (record) => JSON.parse(JSON.stringify(record).replaceAll(
    JSON.stringify(DIR).slice(1, -1), JSON.stringify(DIR.replace("fixture", "music & image")).slice(1, -1),
  ));
  const escapeAmpersand = (text) => text.replaceAll("&", "\\u0026");
  const base = withAmpersand(REV_ZERO);
  const envelope = withAmpersand(REV_ONE);
  const jsHead = jsonBytes(base);
  const goHead = Buffer.from(escapeAmpersand(jsHead.toString("utf8")));
  const goPair = (predecessorBytes) => Buffer.from(escapeAmpersand(JSON.stringify({
    ...envelope,
    previous: {
      id: JOURNAL_ID,
      sha256: sha(predecessorBytes),
      planSha256: sha(escapeAmpersand(JSON.stringify(base.plan))),
    },
  }, null, 2)));

  assert.notDeepEqual(goHead, jsHead);
  await t.test("canonical Go predecessor and envelope", () =>
    evaluate(twice(frame([head(goHead), next(goPair(goHead))])), "prior-revision"));
  await t.test("existing canonical JS predecessor", () =>
    evaluate(twice(frame([head(jsHead), next(goPair(jsHead))])), "prior-revision"));
  await t.test("standalone canonical Go predecessor", () =>
    evaluate(twice(frame([head(goHead)])), "prior-v2"));
  await t.test("normalization must not change the predecessor SHA", () =>
    evaluate(twice(frame([head(goHead), next(goPair(jsHead))])), "revision-predecessor"));
  await t.test("mixed escaping is not either canonical representation", () => {
    const mixed = Buffer.from(goHead.toString("utf8").replace("\\u0026", "&"));
    return evaluate(twice(frame([head(mixed), next(goPair(mixed))])), "journal-corrupt");
  });
  await t.test("trailing newline is not canonical Go output", () => {
    const padded = Buffer.concat([goHead, Buffer.from("\n")]);
    return evaluate(twice(frame([head(padded), next(goPair(padded))])), "journal-corrupt");
  });
  await t.test("Go rendering cannot bypass phase validation", () => {
    const wrong = Buffer.from(escapeAmpersand(JSON.stringify({ ...base, rev: 1 }, null, 2)));
    return evaluate(twice(frame([head(wrong)])), "journal-corrupt");
  });
  await t.test("Go rendering cannot bypass path validation", () => {
    const invalid = withAmpersand(REV_ZERO);
    invalid.plan.steps[0].to = invalid.plan.steps[0].to.replace("\\models\\", "\\models\\..\\models\\");
    invalid.plan.ops[0].dirs[0] = invalid.plan.steps[0].to;
    invalid.plan.ops[1].to = invalid.plan.steps[0].to;
    invalid.plan.ops[3].set.imageDir = invalid.plan.steps[0].to;
    const wrong = Buffer.from(escapeAmpersand(JSON.stringify(invalid, null, 2)));
    return evaluate(twice(frame([head(wrong)])), "journal-corrupt");
  });
});

test("mismatched revision pairing is kept for review", async (t) => {
  const cases = [
    ["changed predecessor file ID", head(REV_ZERO_BYTES, "11:140"), REV_ONE, "revision-predecessor"],
    ["wrong predecessor byte fingerprint", head(), { ...REV_ONE, previous: { ...PREVIOUS, sha256: "a".repeat(64) } }, "revision-predecessor"],
    ["wrong plan fingerprint", head(), { ...REV_ONE, previous: { ...PREVIOUS, planSha256: "b".repeat(64) } }, "revision-predecessor"],
    ["changed revision plan", head(), { ...REV_ONE, record: { ...REV_ONE.record, plan: { ...PLAN, intents: PLAN.intents.map((x) => ({ ...x, extra: true })) } } }, "revision-predecessor"],
    ["wrong job", head(), { ...REV_ONE, jobId: "another-job" }, "revision-job"],
    ["wrong generation", head(), { ...REV_ONE, record: { ...REV_ONE.record, plan: { ...PLAN, genBefore: 1 } } }, "generation-mismatch"],
    ["unknown revision format", head(), { ...REV_ONE, format: "future" }, "revision-format"],
    ["wrong sequence", head(), { ...REV_ONE, record: { ...REV_ONE.record, rev: 0 } }, "revision-order"],
    ["wrong transition", head(), { ...REV_ONE, record: { ...REV_ONE.record, prepareNative: [PENDING] } }, "revision-order"],
    ["old single rev one with new revision", head(jsonBytes(REV_ONE.record)), REV_ONE, "revision-order"],
    ["v1 with new revision", head(jsonBytes(PLAN)), REV_ONE, "revision-order"],
    ["noncanonical key order", head(), { ...REV_ONE, previous: { sha256: PREVIOUS.sha256, id: JOURNAL_ID, planSha256: PREVIOUS.planSha256 } }, "revision-corrupt"],
  ];
  for (const [name, base, revision, detail] of cases) {
    await t.test(name, () => evaluate(twice(frame([base, next(jsonBytes(revision))])), detail));
  }
  await t.test("invalid revision JSON is distinct from a sequence error", () =>
    evaluate(twice(frame([head(), next(Buffer.from("{"))])), "revision-corrupt"));
});
