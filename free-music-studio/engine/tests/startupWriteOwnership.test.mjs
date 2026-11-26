// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { classifyBootRecovery } from "../src/bootRecovery.mjs";
import { validOwnerId } from "../src/ownerHelper.mjs";
import { createStartupOwner } from "../src/startup.mjs";
import { readStartupBoundary } from "../src/startupReadBoundary.mjs";

const DIR_ID = "11:100";
const LOCK_ID = "11:101";
const NONCE = "a".repeat(32);
const SETTINGS = Object.freeze({
  revision: 4, imageDir: "D:\\fixture\\Image_Model", musicDir: "D:\\fixture\\Music_Model",
});
const EFFECTS = Object.freeze([
  "mkdir", "library-save", "settings-save", "queue-load", "scoped-queue-load", "queue-prune",
  "model-start", "tool-download",
]);
const WORK_FIELDS = Object.freeze(["journal", "revision", "stage", "marker", "adopt"]);

const hold = (detail) => Object.freeze({ state: "held", detail });
const ownerRecord = ({ dirId, nonce }, state) => ["aimaster-data-owner-v1", dirId, nonce, state, ""].join("\n");
const armed = (lease) => ownerRecord(lease, "armed");
const sameFile = (left, right) => left.fileId === right.fileId && left.bytes === right.bytes;
const fileIdOnVolume = (id, dirId) =>
  validOwnerId(id) && !id.endsWith(":0") && id.startsWith(dirId.slice(0, dirId.indexOf(":") + 1));

function ownFields(obj, names) {
  if (!obj || typeof obj !== "object" || Object.getPrototypeOf(obj) !== Object.prototype ||
      Reflect.ownKeys(obj).length !== names.length) return null;
  const fields = names.map((name) => Object.getOwnPropertyDescriptor(obj, name));
  if (fields.some((field) => !field || !Object.hasOwn(field, "value"))) return null;
  return Object.fromEntries(names.map((name, index) => [name, fields[index].value]));
}

function matchesLease(witness, lease) {
  const read = ownFields(witness, ["token", "dirId", "lockId", "nonce", "live"]);
  return read?.live === true && read.token === lease.token && read.dirId === lease.dirId &&
    read.lockId === lease.lockId && read.nonce === lease.nonce;
}

function captureObservation(raw, lease, expected) {
  const observed = ownFields(raw, ["complete", "dirId", "token", "lockId", "lockBytes", "settings", "work"]);
  if (observed?.complete !== true || observed.dirId !== lease.dirId || observed.token !== lease.token ||
    observed.lockId !== lease.lockId || observed.lockBytes !== armed(lease)) return null;

  const work = ownFields(observed.work, WORK_FIELDS);
  if (!work || WORK_FIELDS.some((name) => work[name] !== false)) return null;

  const settings = ownFields(observed.settings, ["revision", "imageDir", "musicDir", "fileId", "bytes"]);
  if (!settings || settings.revision !== expected.revision || settings.imageDir !== expected.imageDir ||
    settings.musicDir !== expected.musicDir || !fileIdOnVolume(settings.fileId, lease.dirId) ||
    settings.fileId === lease.dirId || settings.fileId === lease.lockId ||
    typeof settings.bytes !== "string") return null;
  return Object.freeze(settings);
}

// All capabilities below are memory-only test doubles. The startup socket and writer never exist.
function createWriteOrderLab({ port, claimLease, verifyLease, observe, markEffect, firstEffect, readOwner }) {
  let attempted = false;
  return {
    async run() {
      if (attempted) return hold("already-attempted");
      attempted = true;
      if (!EFFECTS.includes(firstEffect) || (readOwner && firstEffect !== "mkdir")) return hold("unregistered-effect");
      try {
        await port.claim();
        if (port.claimed !== true) return hold("port-unknown");

        const reading = readOwner ? await readOwner.read() : null;
        if (readOwner && (!reading || port.claimed !== true)) return hold("read-unproven");

        const lease = ownFields(await claimLease(DIR_ID), ["token", "dirId", "lockId", "nonce"]);
        if (!lease || lease.dirId !== DIR_ID || !lease.token || typeof lease.token !== "object" ||
          !fileIdOnVolume(lease.lockId, lease.dirId) || lease.lockId === lease.dirId ||
          typeof lease.nonce !== "string" || !/^[0-9a-f]{32}$/.test(lease.nonce)) return hold("owner-unknown");
        if (reading && !readOwner.matchesClaim(reading, lease)) return hold("claim-changed");
        const expected = reading?.settings ?? SETTINGS;

        const stillHeld = (point) => {
          if (port.claimed !== true) return false;
          const witness = verifyLease(lease.token, point);
          return port.claimed === true && matchesLease(witness, lease);
        };
        if (!stillHeld("before-first")) return hold("owner-lost");
        const first = captureObservation(await observe(lease.token, 1), lease, expected);
        if (!stillHeld("after-first")) return hold("owner-lost");
        if (!first) return hold("observation-unproven");

        const second = captureObservation(await observe(lease.token, 2), lease, expected);
        if (!stillHeld("after-second")) return hold("owner-lost");
        if (!second) return hold("observation-unproven");
        if (!sameFile(first, second) || (reading && !sameFile(first, expected))) {
          return hold("evidence-changed");
        }

        // The same owner is checked on the synchronous edge before the one selected effect.
        if (!stillHeld("before-effect")) return hold("owner-lost");
        if (reading && readOwner.confirmLatest(reading, lease) !== true) return hold("latest-changed");
        if (markEffect(firstEffect, lease.token) !== true) return hold("owner-lost");
        return Object.freeze({ state: "one-effect", effect: firstEffect });
      } catch {
        return hold("stage-unknown");
      }
    },
  };
}

const SETTINGS_NAME = "engine-settings.json";
const SETTINGS_ID = "11:105";
const LOCK_NAME = ".aimaster-data-owner.lock";
const DATA_NAME = "FreeMusicEngine";
const WORK_NAMES = {
  journal: "model-root-move.json", revision: ".model-root-move.rev-0001",
  stage: ".aimaster-move-stage", marker: ".model-root-move.marker", adopt: ".aimaster-adopt.lock",
};
const BINDING_FIELDS = ["request", "port", "parentId", "path", "dirId"];
const sameBinding = (left, right) => BINDING_FIELDS.every((name) => left[name] === right[name]);
const fingerprint = (bytes) => Buffer.from(bytes).toString("hex");

function createReadOwner(port, trace, apply) {
  const binding = Object.freeze({
    request: Object.freeze({}), port, parentId: "11:99", path: "D:\\fixture\\" + DATA_NAME, dirId: DIR_ID,
  });
  const state = {
    ...binding,
    settingsId: SETTINGS_ID,
    settingsBytes: Buffer.from(JSON.stringify({
      gen: SETTINGS.revision, imageDir: SETTINGS.imageDir, modelsDir: SETTINGS.musicDir,
    }, null, 2)),
    lockId: LOCK_ID,
    lockBytes: Buffer.from(ownerRecord({ dirId: DIR_ID, nonce: "c".repeat(32) }, "clean")),
    work: Object.fromEntries(WORK_FIELDS.map((name) => [name, false])),
    live: true,
    handles: null,
    heldToken: null,
  };
  const cleanBytes = fingerprint(state.lockBytes);
  const files = () => [
    [SETTINGS_NAME, state.settingsId, state.settingsBytes],
    [LOCK_NAME, state.lockId, state.lockBytes],
    ...WORK_FIELDS.filter((name) => state.work[name] !== false)
      .map((name, index) => [WORK_NAMES[name], "11:" + (200 + index), Buffer.from("{}")]),
  ].filter(([, id]) => id !== null);
  const workAbsent = () => WORK_FIELDS.every((name) => state.work[name] === false);
  let acquired;
  let held;

  const ownedObservation = () => {
    const value = state.settingsBytes && JSON.parse(state.settingsBytes.toString("utf8"));
    return {
      complete: Boolean(held && state.live && state.handles === held.handles && sameBinding(state, held)),
      dirId: state.dirId, token: state.heldToken, lockId: state.lockId, lockBytes: state.lockBytes.toString("utf8"),
      settings: value && {
        fileId: state.settingsId, bytes: fingerprint(state.settingsBytes), revision: value.gen,
        imageDir: value.imageDir, musicDir: value.modelsDir,
      },
      work: { ...state.work },
    };
  };

  return {
    state,
    async read() {
      const frames = [];
      let frame;
      let listed;
      let lookups = 0;
      const probe = {
        lookup(parentId, name) {
          trace.push("read-lookup");
          apply("read-lookup-" + ++lookups, state);
          if (parentId !== state.parentId || name !== DATA_NAME || state.path !== binding.path) {
            throw new Error("fixture target changed");
          }
          const existing = state.dirId !== null;
          return {
            parentId, name, parentKind: "directory", parentPlain: true, supported: true, direct: true,
            complete: true, kind: existing ? "directory" : "absent",
            childId: state.dirId, childPlain: existing ? true : null,
          };
        },
        list(dirId) {
          trace.push("read-list");
          apply("read-list-" + (frames.length + 1), state);
          listed = files();
          frame = new Map();
          frames.push(frame);
          return {
            dirId, kind: "directory", plain: true, complete: dirId === state.dirId,
            entries: listed.map(([name, id]) => ({ name, id, kind: "file", plain: true })),
          };
        },
        read(dirId, name) {
          trace.push("read-" + name);
          const [, id, bytes] = listed.find(([entry]) => entry === name);
          // Keep the bytes from this read even if the probe buffer is reused later.
          frame.set(name, { fileId: id, bytes: fingerprint(bytes) });
          return {
            dirId, entryId: id, openedId: id, finalId: id, kind: "file", plain: true,
            linkCount: 1, eof: true, bytes,
          };
        },
      };
      const result = await readStartupBoundary({
        listening: port.claimed, parentId: binding.parentId, name: DATA_NAME, probe,
      });
      trace.push("read-result:" + (result.kind ?? result.detail));
      if (result.kind !== "existing-settings" || result.dirId !== binding.dirId ||
          frames.length !== 2 || lookups !== 2 || port.claimed !== true) return null;
      const [before, after] = frames;
      const settings = before.get(SETTINGS_NAME);
      const lock = before.get(LOCK_NAME);
      const { value, fileId, gen } = result.settings;
      if (!lock || !after.has(LOCK_NAME) || !sameFile(lock, after.get(LOCK_NAME)) ||
          lock.bytes !== cleanBytes || !settings || !after.has(SETTINGS_NAME) ||
          !sameFile(settings, after.get(SETTINGS_NAME)) || settings.fileId !== fileId ||
          value.gen !== gen || typeof value.imageDir !== "string" || typeof value.modelsDir !== "string") return null;
      return { ...binding, lock, settings: { ...settings, revision: gen, imageDir: value.imageDir, musicDir: value.modelsDir } };
    },
    acquire(lease) {
      // Record the clean file and its context before the mock owner arms it.
      acquired = {
        request: state.request, port: state.port, parentId: state.parentId, path: state.path, dirId: state.dirId,
        lock: { fileId: state.lockId, bytes: fingerprint(state.lockBytes) },
        settings: { fileId: state.settingsId, bytes: fingerprint(state.settingsBytes) },
      };
      if (!state.live || !workAbsent() || state.dirId !== lease.dirId || state.lockId !== lease.lockId ||
          acquired.lock.bytes !== cleanBytes) return;
      state.handles = Object.freeze({});
      state.heldToken = lease.token;
      held = { ...acquired, token: lease.token, handles: state.handles };
      state.lockBytes = Buffer.from(armed(lease));
    },
    matchesClaim(reading, lease) {
      return held?.token === lease.token && sameBinding(acquired, reading) &&
        sameFile(acquired.lock, reading.lock) && sameFile(acquired.settings, reading.settings);
    },
    ownedObservation,
    confirmLatest(reading, lease) {
      trace.push("latest-read-owner");
      apply("latest-read-owner", state);
      if (port.claimed !== true || !sameBinding(state, reading)) return false;
      const current = captureObservation(ownedObservation(), lease, reading.settings);
      return current !== null && sameFile(current, reading.settings);
    },
  };
}

function factory(firstEffect = "settings-save", { combineRead = false } = {}) {
  const trace = [];
  const counts = Object.fromEntries([...EFFECTS, "activate", "retry", "recover"].map((name) => [name, 0]));
  const token = Object.freeze({});
  const grant = Object.freeze({ token, dirId: DIR_ID, lockId: LOCK_ID, nonce: NONCE });
  const hooks = new Map();
  let live = true;

  const server = new EventEmitter();
  server.listen = () => { trace.push("port-request"); };
  server.close = (done) => { done(); };
  let listener;
  const port = createStartupOwner({
    port: 47821, version: "fixture", getState: () => ({ ready: true }),
    createServer(fn) {
      listener = fn;
      return server;
    },
  });
  const activate = port.activate.bind(port);
  port.activate = (handler) => {
    counts.activate++;
    return activate(handler);
  };

  const proof = () => ({
    complete: true, dirId: DIR_ID, token, lockId: LOCK_ID, lockBytes: armed(grant),
    settings: { ...SETTINGS, fileId: "11:105", bytes: "settings fixture bytes" },
    work: Object.fromEntries(WORK_FIELDS.map((name) => [name, false])),
  });
  const apply = (point, value) => hooks.has(point) ? hooks.get(point)(value) : value;
  const readOwner = combineRead ? createReadOwner(port, trace, apply) : null;
  const lab = createWriteOrderLab({
    port,
    firstEffect,
    readOwner,
    claimLease: async (expectedDirId) => {
      trace.push("acquire");
      assert.equal(expectedDirId, DIR_ID);
      const offered = apply("acquire", grant);
      if (offered === grant) readOwner?.acquire(grant);
      return offered;
    },
    verifyLease: (claimedToken, point) => {
      trace.push(point);
      const evidence = { ...grant, live: live && claimedToken === token };
      return apply(point, evidence);
    },
    observe: async (claimedToken, ordinal) => {
      trace.push("observe-" + ordinal);
      assert.equal(claimedToken, token);
      return apply("observe-" + ordinal, readOwner ? readOwner.ownedObservation() : proof());
    },
    markEffect: (name, claimedToken) => {
      if (claimedToken !== token || !live || port.claimed !== true) return false;
      trace.push(name);
      counts[name]++;
      apply("on-effect", name);
      return true;
    },
  });

  return {
    lab, port, trace, counts, hooks, grant, readState: readOwner?.state,
    listening() { server.emit("listening"); },
    portError() { server.emit("error", new Error("private port error")); },
    revoke() { live = false; },
    request(method, url, headers = {}) {
      let status;
      let body;
      listener({ method, url, headers }, {
        writeHead(code) { status = code; },
        end(value) { body = value === undefined ? null : JSON.parse(value); },
      });
      return { status, body };
    },
  };
}

function verifyCounts(fixture, expected = {}) {
  for (const [name, count] of Object.entries(fixture.counts)) {
    assert.equal(count, expected[name] ?? 0, name);
  }
  assert.equal(fixture.port.active, false);
}

async function runListening(fixture) {
  const pending = fixture.lab.run();
  fixture.listening();
  return pending;
}

test("one protected startup effect after two fresh observations", async (t) => {
  for (const first of EFFECTS) {
    await t.test(first, async () => {
      const fixture = factory(first);
      const pending = fixture.lab.run();
      assert.deepEqual(fixture.trace, ["port-request"]);
      assert.equal(fixture.request("GET", "/status").body.ready, false);
      assert.equal(fixture.request("POST", "/anything").status, 503);
      verifyCounts(fixture);
      fixture.listening();
      assert.deepEqual(await pending, { state: "one-effect", effect: first });
      assert.deepEqual(fixture.trace, [
        "port-request", "acquire", "before-first", "observe-1", "after-first",
        "observe-2", "after-second", "before-effect", first,
      ]);
      verifyCounts(fixture, { [first]: 1 });
      fixture.revoke();
      assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
      verifyCounts(fixture, { [first]: 1 });
    });
  }
});

test("a listening port or cached recovery status does not own the data folder", async (t) => {
  await t.test("port declined", async () => {
    const fixture = factory();
    const pending = fixture.lab.run();
    fixture.portError();
    assert.deepEqual(await pending, hold("stage-unknown"));
    assert.deepEqual(fixture.trace, ["port-request"]);
    verifyCounts(fixture);
  });
  await t.test("external idle and no lease", async () => {
    const externalIdle = Object.freeze({ state: "idle", settled: true });
    assert.equal(classifyBootRecovery(externalIdle).open, true);
    const fixture = factory();
    fixture.hooks.set("acquire", () => null);
    assert.deepEqual(await runListening(fixture), hold("owner-unknown"));
    verifyCounts(fixture);
  });
  await t.test("the external owner-armed hold is preserved", async () => {
    const external = Object.freeze({ state: "failed", reason: "needs-check", detail: "owner-armed" });
    assert.deepEqual(classifyBootRecovery(external), { open: false, detail: "owner-armed", injected: true });
    const fixture = factory();
    fixture.hooks.set("acquire", () => external);
    assert.deepEqual(await runListening(fixture), hold("owner-unknown"));
    assert.equal(external.detail, "owner-armed");
    verifyCounts(fixture);
  });
  for (const forbidden of ["activate", "retry", "recover"]) {
    await t.test(forbidden + " is outside the first-effect list", async () => {
      const fixture = factory(forbidden);
      assert.deepEqual(await fixture.lab.run(), hold("unregistered-effect"));
      assert.deepEqual(fixture.trace, []);
      verifyCounts(fixture);
    });
  }
});

test("ownership loss at any protected checkpoint prevents all effects", async (t) => {
  for (const [name, point] of [
    ["exit before first observation", "before-first"],
    ["release after first observation", "after-first"],
    ["exit after both observations", "after-second"],
    ["release at the first-write edge", "before-effect"],
  ]) {
    await t.test(name, async () => {
      const fixture = factory();
      fixture.hooks.set(point, (proof) => {
        fixture.revoke();
        return { ...proof, live: false };
      });
      assert.deepEqual(await runListening(fixture), hold("owner-lost"));
      const before = [...fixture.trace];
      assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
      assert.deepEqual(fixture.trace, before);
      verifyCounts(fixture);
    });
  }
  await t.test("lost listening port after the second observation", async () => {
    const fixture = factory();
    fixture.hooks.set("observe-2", async (proof) => {
      await fixture.port.release();
      return proof;
    });
    assert.deepEqual(await runListening(fixture), hold("owner-lost"));
    verifyCounts(fixture);
  });
  await t.test("a valid owner witness cannot outlive its owner", async () => {
    const fixture = factory();
    fixture.hooks.set("before-effect", (witness) => {
      fixture.revoke();
      return witness;
    });
    assert.deepEqual(await runListening(fixture), hold("owner-lost"));
    verifyCounts(fixture);
  });
  await t.test("owner revoked while the second observation is pending", async () => {
    const fixture = factory();
    let entered;
    let respond;
    const started = new Promise((resolve) => { entered = resolve; });
    fixture.hooks.set("observe-2", (proof) => new Promise((resolve) => {
      respond = () => resolve(proof);
      entered();
    }));
    const pending = runListening(fixture);
    await started;
    verifyCounts(fixture);
    fixture.revoke();
    respond();
    assert.deepEqual(await pending, hold("owner-lost"));
    verifyCounts(fixture);
  });
});

test("other holders, ambiguous acquisition, and read errors do not authorize writes", async (t) => {
  const fail = () => { throw new Error("D:\\private\\internal message"); };
  for (const [name, point, perturb, expected] of [
    ["contention", "acquire", () => null, "owner-unknown"],
    ["different folder acquisition", "acquire", (grant) => ({ ...grant, dirId: "11:103" }), "owner-unknown"],
    ["directory ID presented as lock ID", "acquire", (grant) => ({ ...grant, lockId: grant.dirId }), "owner-unknown"],
    ["permission error", "acquire", fail, "stage-unknown"],
    ["first observation error", "observe-1", fail, "stage-unknown"],
    ["second observation error", "observe-2", fail, "stage-unknown"],
    ["ownership check unknown", "after-second", () => undefined, "owner-lost"],
    ["copied token from another owner", "before-effect", (value) => ({ ...value, token: {} }), "owner-lost"],
    ["different data folder at write edge", "before-effect", (value) => ({ ...value, dirId: "11:103" }), "owner-lost"],
    ["different lock ID at write edge", "before-effect", (value) => ({ ...value, lockId: "11:102" }), "owner-lost"],
    ["different nonce at write edge", "before-effect", (value) => ({ ...value, nonce: "b".repeat(32) }), "owner-lost"],
  ]) {
    await t.test(name, async () => {
      const fixture = factory();
      fixture.hooks.set(point, perturb);
      assert.deepEqual(await runListening(fixture), hold(expected));
      assert.equal(fixture.trace.filter((name) => name === "acquire").length, 1);
      verifyCounts(fixture);
    });
  }
});

test("both owner observations must prove the same folder, armed record, and expected settings", async (t) => {
  const cases = [
    ["partial observation", (p) => ({ ...p, complete: false }), "observation-unproven"],
    ["uncertain completeness", (p) => ({ ...p, complete: undefined }), "observation-unproven"],
    ["different folder", (p) => ({ ...p, dirId: "11:103" }), "observation-unproven"],
    ["other owner token", (p) => ({ ...p, token: {} }), "observation-unproven"],
    ["other lock ID", (p) => ({ ...p, lockId: "11:103" }), "observation-unproven"],
    ["clean is not our armed proof", (p) => ({ ...p, lockBytes: p.lockBytes.replace("armed", "clean") }), "observation-unproven"],
    ["same file ID, another run", (p) => ({ ...p, lockBytes: p.lockBytes.replace(NONCE, "b".repeat(32)) }), "observation-unproven"],
    ["different settings revision", (p) => ({ ...p, settings: { ...p.settings, revision: 5 } }), "observation-unproven"],
    ["different image directory", (p) => ({ ...p, settings: { ...p.settings, imageDir: "D:\\elsewhere" } }), "observation-unproven"],
    ["different music directory", (p) => ({ ...p, settings: { ...p.settings, musicDir: "D:\\elsewhere" } }), "observation-unproven"],
    ["same settings ID, different bytes", (p) => ({ ...p, settings: { ...p.settings, bytes: "changed" } }), "evidence-changed"],
    ["same settings bytes, different ID", (p) => ({ ...p, settings: { ...p.settings, fileId: "11:106" } }), "evidence-changed"],
    ["unknown settings", (p) => ({ ...p, settings: null }), "observation-unproven"],
    ["unknown temporary evidence", (p) => ({ ...p, work: { ...p.work, stage: null } }), "observation-unproven"],
  ];
  for (const name of WORK_FIELDS) {
    cases.push(["remaining " + name, (p) => ({ ...p, work: { ...p.work, [name]: true } }), "observation-unproven"]);
  }
  for (const [name, change, expected] of cases) {
    await t.test(name, async () => {
      const fixture = factory();
      fixture.hooks.set("observe-2", change);
      assert.deepEqual(await runListening(fixture), hold(expected));
      assert.equal(fixture.trace.filter((step) => step.startsWith("observe-")).length, 2);
      verifyCounts(fixture);
    });
  }
  await t.test("getters are uncertain without reading them", async () => {
    const fixture = factory();
    let getters = 0;
    fixture.hooks.set("observe-1", (proof) => Object.defineProperty(proof, "complete", {
      get() { getters++; return true; },
    }));
    assert.deepEqual(await runListening(fixture), hold("observation-unproven"));
    assert.equal(getters, 0);
    assert.equal(fixture.trace.includes("observe-2"), false);
    verifyCounts(fixture);
  });
  await t.test("a mutable second response cannot rewrite the first settings proof", async () => {
    const fixture = factory();
    let response;
    fixture.hooks.set("observe-1", (proof) => (response = proof));
    fixture.hooks.set("observe-2", () => {
      response.settings.bytes = "modified";
      return response;
    });
    assert.deepEqual(await runListening(fixture), hold("evidence-changed"));
    verifyCounts(fixture);
  });
});

test("settings observations require a distinct file identity on the held volume", async (t) => {
  for (const [label, fileId] of [
    ["parent directory ID", DIR_ID],
    ["active lock file ID", LOCK_ID],
    ["different volume", "12:105"],
    ["zero file ID", "11:0"],
    ["file ID outside the supported range", "11:18446744073709551616"],
  ]) {
    await t.test(label + " in both observations", async () => {
      const fixture = factory();
      const replaceId = (proof) => ({ ...proof, settings: { ...proof.settings, fileId } });
      fixture.hooks.set("observe-1", replaceId);
      fixture.hooks.set("observe-2", replaceId);
      const result = await runListening(fixture);
      verifyCounts(fixture);
      assert.deepEqual(result, hold("observation-unproven"));
      assert.equal(fixture.trace.includes("observe-2"), false);
      const trace = [...fixture.trace];
      assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
      assert.deepEqual(fixture.trace, trace);
      verifyCounts(fixture);
    });
  }
  await t.test("another valid settings ID preserves one effect", async () => {
    const fixture = factory();
    const replaceId = (proof) => ({ ...proof, settings: { ...proof.settings, fileId: "11:106" } });
    fixture.hooks.set("observe-1", replaceId);
    fixture.hooks.set("observe-2", replaceId);
    assert.deepEqual(await runListening(fixture), { state: "one-effect", effect: "settings-save" });
    verifyCounts(fixture, { "settings-save": 1 });
  });
});

test("concurrent attempts and ambiguous first effect do not grant another effect", async (t) => {
  const fixture = factory("queue-prune");
  fixture.hooks.set("on-effect", () => {
    fixture.revoke();
    throw new Error("effect response lost");
  });
  const first = fixture.lab.run();
  assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
  verifyCounts(fixture);
  fixture.listening();
  assert.deepEqual(await first, hold("stage-unknown"));
  assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
  assert.equal(fixture.trace.filter((name) => name === "acquire").length, 1);
  verifyCounts(fixture, { "queue-prune": 1 });
});

const combined = () => factory("mkdir", { combineRead: true });
const changeSetting = (state, patch) => {
  const current = JSON.parse(state.settingsBytes.toString("utf8"));
  state.settingsBytes = Buffer.from(JSON.stringify({ ...current, ...patch }));
};

test("one first mkdir after both read frames and the final live owner check", async () => {
  const fixture = combined();
  let countAtNextMicrotask;
  fixture.hooks.set("latest-read-owner", () => queueMicrotask(() => {
    countAtNextMicrotask = fixture.counts.mkdir;
    fixture.readState.live = false;
    fixture.revoke();
  }));

  const pending = fixture.lab.run();
  assert.deepEqual(fixture.trace, ["port-request"]);
  assert.equal(fixture.request("GET", "/status").body.ready, false);
  assert.equal(fixture.request("OPTIONS", "/").status, 204);
  assert.equal(fixture.request("GET", "/status", { origin: "https://fixture.invalid" }).status, 403);
  assert.equal(fixture.request("POST", "/").status, 503);
  assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
  verifyCounts(fixture);

  fixture.listening();
  assert.deepEqual(await pending, { state: "one-effect", effect: "mkdir" });
  const readFiles = ["read-list", "read-" + SETTINGS_NAME, "read-" + LOCK_NAME];
  assert.deepEqual(fixture.trace, [
    "port-request", "read-lookup", ...readFiles, ...readFiles, "read-lookup",
    "read-result:existing-settings", "acquire", "before-first", "observe-1", "after-first",
    "observe-2", "after-second", "before-effect", "latest-read-owner", "mkdir",
  ]);
  assert.equal(countAtNextMicrotask, 1);
  assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
  verifyCounts(fixture, { mkdir: 1 });
});

test("the combined lab holds before acquiring without both clean, registered evidence frames", async (t) => {
  for (const [name, update, detail] of [
    ["first use", (s) => { s.dirId = null; }, "data-dir-absent"],
    ["no settings", (s) => { s.settingsId = null; }, "settings-absent"],
    ["no registered lock", (s) => { s.lockId = null; }, "existing-settings"],
    ["other clean record", (s) => { s.lockBytes = Buffer.from(ownerRecord({ dirId: DIR_ID, nonce: NONCE }, "clean")); }, "existing-settings"],
    ["armed lock", (s) => { s.lockBytes = Buffer.from(armed({ dirId: DIR_ID, nonce: NONCE })); }, "owner-armed"],
    ["parent alias", (s) => { s.lockId = s.parentId; }, "listing-unknown"],
    ["journal", (s) => { s.work.journal = true; }, "journal-corrupt"],
    ["marker", (s) => { s.work.marker = true; }, "prior-evidence"],
  ]) {
    await t.test(name, async () => {
      const fixture = combined();
      update(fixture.readState);
      assert.deepEqual(await runListening(fixture), hold("read-unproven"));
      assert.equal(fixture.trace.includes("read-result:" + detail), true);
      assert.equal(fixture.trace.includes("acquire"), false);
      verifyCounts(fixture);
    });
  }
  for (const [name, point, perturb] of [
    ["probe error", "read-list-1", () => { throw new Error("probe unavailable"); }],
    ["changed second frame", "read-list-2", (s) => changeSetting(s, { gen: 5 })],
    ["released listening claim", "read-lookup-2", (_, fixture) => { void fixture.port.release(); }],
  ]) {
    await t.test(name, async () => {
      const fixture = combined();
      fixture.hooks.set(point, (state) => perturb(state, fixture));
      assert.deepEqual(await runListening(fixture), hold("read-unproven"));
      assert.equal(fixture.trace.includes("acquire"), false);
      verifyCounts(fixture);
    });
  }
});

test("the clean probe fingerprints belong to one request and must transfer to its live lease", async (t) => {
  for (const [name, point, change] of [
    ["another request", "acquire", (s) => { s.request = {}; }],
    ["another port", "acquire", (s) => { s.port = {}; }],
    ["another parent", "acquire", (s) => { s.parentId = "11:98"; }],
    ["another path", "acquire", (s) => { s.path = "D:\\another\\" + DATA_NAME; }],
    ["another directory", "acquire", (s) => { s.dirId = "11:108"; }],
    ["another lock ID", "acquire", (s) => { s.lockId = "11:102"; }],
    ["another settings ID", "acquire", (s) => { s.settingsId = "11:106"; }],
    ["shared probe buffer mutated after both reads", "read-lookup-2", (s) => {
      assert.equal(s.settingsBytes[1], 10);
      s.settingsBytes[1] = 32;
    }],
    ["shared lock buffer mutated after both reads", "read-lookup-2", (s) => {
      const nonce = s.lockBytes.indexOf("c".repeat(32));
      assert.ok(nonce > 0);
      s.lockBytes[nonce] = 100;
    }],
  ]) {
    await t.test(name, async () => {
      const fixture = combined();
      fixture.hooks.set(point, (value) => {
        change(fixture.readState);
        return value;
      });
      assert.deepEqual(await runListening(fixture), hold("claim-changed"));
      assert.equal(fixture.trace.includes("read-result:existing-settings"), true);
      assert.equal(fixture.trace.includes("observe-1"), false);
      verifyCounts(fixture);
    });
  }
  await t.test("a positive read with no independent owner", async () => {
    const fixture = combined();
    fixture.hooks.set("acquire", () => null);
    assert.deepEqual(await runListening(fixture), hold("owner-unknown"));
    assert.equal(fixture.trace.includes("read-result:existing-settings"), true);
    verifyCounts(fixture);
  });
});

test("the first mkdir stays at zero when evidence changes after the two owner observations", async (t) => {
  const cases = [
    ["released handle", (s) => { s.live = false; }],
    ["reopened handles at the same IDs", (s) => { s.handles = {}; }],
    ["another owner token", (s) => { s.heldToken = {}; }],
    ["another lease nonce", (s) => { s.lockBytes = Buffer.from(armed({ dirId: DIR_ID, nonce: "b".repeat(32) })); }],
    ["lost armed record", (s) => { s.lockBytes = Buffer.from(ownerRecord({ dirId: DIR_ID, nonce: NONCE }, "clean")); }],
    ["changed request", (s) => { s.request = {}; }],
    ["changed port", (s) => { s.port = {}; }],
    ["changed parent", (s) => { s.parentId = "11:98"; }],
    ["changed data root", (s) => { s.path = "D:\\elsewhere\\" + DATA_NAME; }],
    ["changed data directory ID", (s) => { s.dirId = "11:108"; }],
    ["replacement lock file", (s) => { s.lockId = "11:109"; }],
    ["replacement settings file", (s) => { s.settingsId = "11:107"; }],
    ["changed bytes with the same settings values", (s) => { s.settingsBytes = Buffer.concat([s.settingsBytes, Buffer.from(" ")]); }],
    ["changed generation at the same settings ID", (s) => changeSetting(s, { gen: 5 })],
    ["changed image path", (s) => changeSetting(s, { imageDir: "D:\\elsewhere" })],
    ["changed music path", (s) => changeSetting(s, { modelsDir: "D:\\elsewhere" })],
  ];
  for (const name of WORK_FIELDS) {
    cases.push(["late " + name, (s) => { s.work[name] = true; }]);
  }
  for (const [name, change] of cases) {
    await t.test(name, async () => {
      const fixture = combined();
      fixture.hooks.set("latest-read-owner", change);
      assert.deepEqual(await runListening(fixture), hold("latest-changed"));
      assert.equal(fixture.trace.includes("after-second"), true);
      assert.equal(fixture.trace.at(-1), "latest-read-owner");
      verifyCounts(fixture);
    });
  }
  await t.test("a competing port before the read", async () => {
    const fixture = combined();
    const pending = fixture.lab.run();
    fixture.portError();
    assert.deepEqual(await pending, hold("stage-unknown"));
    assert.deepEqual(fixture.trace, ["port-request"]);
    verifyCounts(fixture);
  });
  await t.test("the listening claim ends at the final check", async () => {
    const fixture = combined();
    fixture.hooks.set("latest-read-owner", () => { void fixture.port.release(); });
    assert.deepEqual(await runListening(fixture), hold("latest-changed"));
    verifyCounts(fixture);
  });
  await t.test("the latest observation cannot be completed", async () => {
    const fixture = combined();
    fixture.hooks.set("latest-read-owner", () => { throw new Error("latest observation unavailable"); });
    assert.deepEqual(await runListening(fixture), hold("stage-unknown"));
    verifyCounts(fixture);
  });
});

test("an ambiguous first mkdir result stays held without another effect", async () => {
  const fixture = combined();
  fixture.hooks.set("on-effect", () => {
    fixture.revoke();
    throw new Error("first effect response lost");
  });
  assert.deepEqual(await runListening(fixture), hold("stage-unknown"));
  const trace = [...fixture.trace];
  assert.deepEqual(await fixture.lab.run(), hold("already-attempted"));
  assert.deepEqual(fixture.trace, trace);
  verifyCounts(fixture, { mkdir: 1 });
});
