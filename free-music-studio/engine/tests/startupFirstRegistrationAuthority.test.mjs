// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../../NOTICE 참고.

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createStartupOwner } from "../src/startup.mjs";

const STEPS = ["create-folder", "create-lock", "arm-lock"];
const HELD = Object.freeze({ state: "held", writeAuthorized: false });
const SIMULATED = Object.freeze({ state: "simulated", writeAuthorized: false });

function createFixture() {
  const server = new EventEmitter();
  server.listening = false;
  server.listen = () => {};
  server.close = (done) => {
    server.listening = false;
    server.emit("close");
    done();
  };
  const owner = createStartupOwner({ port: 47821, createServer: () => server });
  const effects = [];
  const evidence = { parent: { id: "11:1" }, data: null, lock: null, record: null };
  const trace = [];

  async function listen() {
    const claimed = owner.claim();
    server.listening = true;
    server.emit("listening");
    await claimed;
  }

  function open() {
    const worker = new EventEmitter();
    const queue = [];
    const parent = evidence.parent;
    let data = null;
    let lock = null;
    let record = null;
    let step = 0;
    let admission = null;
    let completion = null;
    let revoked = false;

    const revoke = () => { revoked = true; };
    for (const event of ["close", "error", "listening"]) server.once(event, revoke);
    for (const event of ["disconnect", "exit"]) worker.once(event, revoke);

    function current() {
      if (!owner.claimed || owner.server !== server || !server.listening ||
          evidence.parent !== parent || evidence.data !== data || evidence.lock !== lock ||
          evidence.record !== record) revoke();
      return !revoked;
    }

    const apply = [
      () => { evidence.data = data = { id: "11:2" }; },
      () => {
        evidence.lock = lock = { id: "11:3" };
        evidence.record = record = "";
      },
      () => { evidence.record = record = "armed"; },
    ];

    // The queue holds one approval for one step. Delivery and effect entry have a
    // caller-controlled order. In this model the final check and effect are synchronous.
    return {
      worker,
      prepare() {
        if (!current()) return HELD;
        admission ??= Object.freeze({ parent });
        return admission;
      },
      enqueue(proof) {
        if (!current() || !admission || proof !== admission || queue.length || step === STEPS.length) return false;
        trace.push(`queued:${STEPS[step]}`);
        queue.push(() => {
          if (!current()) return HELD;
          apply[step]();
          effects.push(STEPS[step]);
          trace.push(`entered:${STEPS[step]}`);
          step++;
          if (step === STEPS.length) completion = Object.freeze({ proof });
          return completion;
        });
        return true;
      },
      deliver() {
        return queue.shift()?.() ?? HELD;
      },
      acceptFinal(reply) {
        if (!current() || !completion || reply !== completion) return HELD;
        completion = null;
        return SIMULATED;
      },
    };
  }

  return { server, owner, listen, open, effects, evidence, trace };
}

function prepare(fixture) {
  const attempt = fixture.open();
  const proof = attempt.prepare();
  assert.equal(proof.parent, fixture.evidence.parent);
  return { attempt, proof };
}

function assertHeld(fixture, attempt, proof, expectedEffects) {
  assert.equal(attempt.enqueue(proof), false);
  assert.equal(attempt.deliver(), HELD);
  assert.equal(attempt.acceptFinal({ proof }), HELD);
  assert.equal(fixture.owner.active, false);
  assert.deepEqual(fixture.effects, expectedEffects);
  assert.equal(fixture.trace.filter((entry) => entry.startsWith("queued:")).length,
    expectedEffects.length + 1);
}

test("one current listening round enters the three registration steps in order", async () => {
  const fixture = createFixture();
  await fixture.listen();
  const { attempt, proof } = prepare(fixture);
  assert.deepEqual(fixture.effects, []);
  assert.equal(fixture.evidence.record, null);
  let reply;
  for (const step of STEPS) {
    assert.equal(attempt.enqueue(proof), true);
    assert.equal(attempt.enqueue(proof), false);
    assert.equal(fixture.effects.includes(step), false);
    reply = attempt.deliver();
    assert.equal(fixture.effects.at(-1), step);
  }
  assert.deepEqual(fixture.trace, STEPS.flatMap((step) => [`queued:${step}`, `entered:${step}`]));
  assert.equal(fixture.evidence.record, "armed");
  assert.equal(attempt.acceptFinal({ ...reply }), HELD);
  assert.equal(attempt.acceptFinal(reply), SIMULATED);
  assert.equal(attempt.acceptFinal(reply), HELD);
  assert.equal(attempt.enqueue(proof), false);
  assert.equal(fixture.owner.active, false);
});

test("queued first registration stops at effect entry when the connection is lost", async (t) => {
  const cases = [
    ["explicit release", ({ owner }) => owner.release()],
    ["listener error", ({ server }) => server.emit("error", new Error("fixture error"))],
    ["another listening event", ({ server }) => server.emit("listening")],
    ["listening stops before close is delivered", ({ server, owner }) => {
      server.listening = false;
      assert.equal(owner.claimed, true);
    }],
  ];
  for (const [name, lose] of cases) {
    await t.test(name, async () => {
      const fixture = createFixture();
      await fixture.listen();
      const { attempt, proof } = prepare(fixture);
      assert.equal(attempt.enqueue(proof), true);
      await lose(fixture);
      assert.equal(attempt.deliver(), HELD);
      fixture.server.listening = true;
      assertHeld(fixture, attempt, proof, []);
      assert.equal(fixture.evidence.data, null);
      assert.equal(fixture.evidence.lock, null);
      assert.equal(fixture.evidence.record, null);
    });
  }
});

test("revocation and worker loss preserve only the steps already entered", async (t) => {
  for (const [name, entered, record, stop] of [
    ["close after folder", 1, null, ({ server }) => server.emit("close")],
    ["worker exit after folder", 1, null, (_, worker) => worker.emit("exit")],
    ["release after lock", 2, "", ({ owner }) => owner.release()],
    ["channel disconnect after lock", 2, "", (_, worker) => worker.emit("disconnect")],
  ]) {
    await t.test(name, async () => {
      const fixture = createFixture();
      await fixture.listen();
      const { attempt, proof } = prepare(fixture);
      for (let index = 0; index < entered; index++) {
        assert.equal(attempt.enqueue(proof), true);
        attempt.deliver();
      }
      const saved = { ...fixture.evidence };
      assert.equal(attempt.enqueue(proof), true);
      await stop(fixture, attempt.worker);
      assert.equal(attempt.deliver(), HELD);
      assertHeld(fixture, attempt, proof, STEPS.slice(0, entered));
      assert.deepEqual(fixture.evidence, saved);
      assert.equal(fixture.evidence.record, record);
    });
  }
});

test("each queued step requires the same held handle, even with an identical ID", async (t) => {
  for (const [index, name] of ["parent", "data", "lock"].entries()) {
    await t.test(name, async () => {
      const fixture = createFixture();
      await fixture.listen();
      const { attempt, proof } = prepare(fixture);
      for (let entered = 0; entered < index; entered++) {
        assert.equal(attempt.enqueue(proof), true);
        attempt.deliver();
      }
      assert.equal(attempt.enqueue(proof), true);
      const held = fixture.evidence[name];
      const replacement = { ...held };
      fixture.evidence[name] = replacement;
      assert.deepEqual(replacement, held);
      assert.equal(attempt.deliver(), HELD);
      assertHeld(fixture, attempt, proof, STEPS.slice(0, index));
      assert.equal(fixture.evidence[name], replacement);
    });
  }
});

test("a previously queued arm step preserves a changed lock record", async () => {
  const fixture = createFixture();
  await fixture.listen();
  const { attempt, proof } = prepare(fixture);
  assert.equal(attempt.enqueue(proof), true);
  attempt.deliver();
  assert.equal(attempt.enqueue(proof), true);
  attempt.deliver();
  assert.equal(attempt.enqueue(proof), true);
  fixture.evidence.record = "uncertain";
  assert.equal(attempt.deliver(), HELD);
  assertHeld(fixture, attempt, proof, STEPS.slice(0, 2));
  assert.equal(fixture.evidence.record, "uncertain");
});

test("a new listening round rejects queued proof from the first round", async () => {
  const fixture = createFixture();
  await fixture.listen();
  const first = prepare(fixture);
  assert.equal(first.attempt.enqueue(first.proof), true);
  await fixture.owner.release();
  await fixture.listen();
  const next = prepare(fixture);
  assert.equal(next.attempt.enqueue(first.proof), false);
  assert.equal(first.attempt.deliver(), HELD);
  assertHeld(fixture, first.attempt, first.proof, []);
  assert.equal(next.attempt.enqueue(next.proof), true);
  next.attempt.deliver();
  assert.deepEqual(fixture.effects, ["create-folder"]);
  assert.equal(fixture.owner.active, false);
});

test("restart holds partial or armed evidence and rejects a late final", async (t) => {
  for (const [name, entered, record] of [["folder only", 1, null], ["empty lock", 2, ""], ["armed lock", 3, "armed"]]) {
    await t.test(name, async () => {
      const fixture = createFixture();
      await fixture.listen();
      const first = prepare(fixture);
      let reply;
      for (let index = 0; index < entered; index++) {
        assert.equal(first.attempt.enqueue(first.proof), true);
        reply = first.attempt.deliver();
      }
      assert.equal(fixture.evidence.record, record);
      const saved = { ...fixture.evidence };
      const trace = [...fixture.trace];
      await fixture.owner.release();
      await fixture.listen();
      const next = fixture.open();
      assert.equal(first.attempt.acceptFinal(reply), HELD);
      assert.equal(next.acceptFinal(reply), HELD);
      assert.equal(next.prepare(), HELD);
      assert.equal(next.enqueue(first.proof), false);
      assert.equal(next.deliver(), HELD);
      assert.equal(fixture.owner.active, false);
      assert.deepEqual(fixture.trace, trace);
      assert.deepEqual(fixture.effects, STEPS.slice(0, entered));
      assert.equal(fixture.evidence.data, saved.data);
      assert.equal(fixture.evidence.lock, saved.lock);
      assert.equal(fixture.evidence.record, saved.record);
    });
  }
});
