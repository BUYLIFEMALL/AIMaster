// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { classifyBootRecovery } from "../src/bootRecovery.mjs";
import { validOwnerId } from "../src/ownerHelper.mjs";
import { createStartupOwner } from "../src/startup.mjs";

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
const armed = ({ dirId, nonce }) => ["aimaster-data-owner-v1", dirId, nonce, "armed", ""].join("\n");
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
function createWriteOrderLab({ port, claimLease, verifyLease, observe, markEffect, firstEffect }) {
  let attempted = false;
  return {
    async run() {
      if (attempted) return hold("already-attempted");
      attempted = true;
      if (!EFFECTS.includes(firstEffect)) return hold("unregistered-effect");
      try {
        await port.claim();
        if (port.claimed !== true) return hold("port-unknown");

        const lease = ownFields(await claimLease(DIR_ID), ["token", "dirId", "lockId", "nonce"]);
        if (!lease || lease.dirId !== DIR_ID || !lease.token || typeof lease.token !== "object" ||
          !fileIdOnVolume(lease.lockId, lease.dirId) || lease.lockId === lease.dirId ||
          typeof lease.nonce !== "string" || !/^[0-9a-f]{32}$/.test(lease.nonce)) return hold("owner-unknown");

        const stillHeld = (point) => {
          if (port.claimed !== true) return false;
          const witness = verifyLease(lease.token, point);
          return port.claimed === true && matchesLease(witness, lease);
        };
        if (!stillHeld("before-first")) return hold("owner-lost");
        const first = captureObservation(await observe(lease.token, 1), lease, SETTINGS);
        if (!stillHeld("after-first")) return hold("owner-lost");
        if (!first) return hold("observation-unproven");

        const second = captureObservation(await observe(lease.token, 2), lease, SETTINGS);
        if (!stillHeld("after-second")) return hold("owner-lost");
        if (!second) return hold("observation-unproven");
        if (first.fileId !== second.fileId || first.bytes !== second.bytes) return hold("evidence-changed");

        // The same owner is checked on the synchronous edge before the one selected effect.
        if (!stillHeld("before-effect") || markEffect(firstEffect, lease.token) !== true) return hold("owner-lost");
        return Object.freeze({ state: "one-effect", effect: firstEffect });
      } catch {
        return hold("stage-unknown");
      }
    },
  };
}

function factory(firstEffect = "settings-save") {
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
  const lab = createWriteOrderLab({
    port,
    firstEffect,
    claimLease: async (expectedDirId) => {
      trace.push("acquire");
      assert.equal(expectedDirId, DIR_ID);
      return apply("acquire", grant);
    },
    verifyLease: (claimedToken, point) => {
      trace.push(point);
      const evidence = { ...grant, live: live && claimedToken === token };
      return apply(point, evidence);
    },
    observe: async (claimedToken, ordinal) => {
      trace.push("observe-" + ordinal);
      assert.equal(claimedToken, token);
      return apply("observe-" + ordinal, proof());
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
    lab, port, trace, counts, hooks, grant,
    listening() { server.emit("listening"); },
    portError() { server.emit("error", new Error("private port error")); },
    revoke() { live = false; },
    request(method, url) {
      let status;
      let body;
      listener({ method, url, headers: {} }, {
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
