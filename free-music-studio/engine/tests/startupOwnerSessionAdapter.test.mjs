// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createStartupOwnerSessionAdapter } from "../src/startupOwnerSessionAdapter.mjs";

const REQUEST = "a".repeat(32);
const NONCE = "b".repeat(32);
const OTHER = "c".repeat(32);
const PATH = "D:\\synthetic\\case-lock-session\\FreeMusicEngine";
const SETTINGS = '{"gen":4,"imageDir":"synthetic-images","modelsDir":"synthetic-models"}';
const CLEAN = ["aimaster-data-owner-v1", "11:100", OTHER, "clean", ""].join("\n");
const held = { state: "held", reason: "needs-check" };
const confirmed = { state: "confirmed", effect: "memory" };
const reply = (state, fields = {}) => Buffer.from(JSON.stringify({ state, request: REQUEST, nonce: NONCE, ...fields }) + "\n");
const privateError = () => new Error("private " + PATH + " " + NONCE);

function mockChild() {
  const child = new EventEmitter();
  child.stdin = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  const sent = [];
  const acks = [];
  const counts = { kill: 0, destroyInput: 0 };
  const write = (kind, bytes, encoding, callback) => {
    assert.equal(encoding, "utf8");
    assert.equal(typeof bytes, "string");
    assert.equal(bytes.match(/\n/g).length, 1);
    assert.ok(bytes.endsWith("\n"));
    sent.push({ kind, frame: JSON.parse(bytes) });
    acks.push(callback);
  };
  child.stdin.write = (...args) => write("write", ...args);
  child.stdin.end = (...args) => write("end", ...args);
  child.stdin.destroy = () => { counts.destroyInput++; };
  child.kill = () => { counts.kill++; };
  return {
    child, sent, counts,
    ack(error) {
      assert.ok(acks.length > 0, "expected an outstanding send");
      acks.shift()(error);
    },
    output(bytes) { child.stdout.emit("data", bytes); },
    end(name) { child[name].emit("end"); },
    exit(code = 0, signal = null) { child.emit("exit", code, signal); },
    close(code = 0, signal = null) { child.emit("close", code, signal); },
  };
}

function fixture(options = {}) {
  const binding = {
    port: Object.freeze({}), listening: true, request: REQUEST, path: PATH, parentId: "11:99", dataId: "11:100",
    settingsId: "11:105", lockId: "11:101", settings: SETTINGS, clean: CLEAN,
  };
  const state = { current: { ...binding }, starts: 0, timers: 0, cleared: 0, time: 1000 };
  const f = mockChild();
  const handle = Object.freeze({});
  let expire;
  const adapter = createStartupOwnerSessionAdapter({
    platform: "win32",
    startChild() { state.starts++; return f.child; },
    setTimer(fn, milliseconds) {
      assert.equal(milliseconds, 30);
      assert.equal(expire, undefined);
      state.timers++;
      expire = fn;
      return handle;
    },
    clearTimer(received) {
      assert.equal(received, handle);
      state.cleared++;
    },
    now: () => state.time,
    currentBinding: () => state.current,
    timeoutMs: 30,
    ...options,
  });
  return {
    ...f, state, binding, adapter,
    expire() { expire(); },
    run(input = binding) { return adapter.run(input); },
  };
}

async function ready(f) {
  f.ack();
  f.output(reply("ready"));
  await Promise.resolve();
}

async function awaitingFinal(f) {
  await ready(f);
  assert.deepEqual(f.sent.map(({ frame }) => frame.state), ["open", "continue"]);
  f.ack();
}

function endNormally(f) {
  f.exit();
  f.end("stdout");
  f.end("stderr");
  f.close();
}

test("one private child receives the exact open and continue frames and confirms after clean completion", async (t) => {
  for (const order of ["exit-before-buffered-output", "streams-before-exit"]) {
    await t.test(order, async () => {
      const f = fixture();
      const pending = f.run();
      let settled = false;
      void pending.then(() => { settled = true; });
      assert.deepEqual(await f.run(), held);
      assert.equal(f.state.starts, 1);
      const { port, listening, ...proof } = f.binding;
      assert.deepEqual(f.sent, [{ kind: "write", frame: { state: "open", ...proof } }]);
      f.binding.request = OTHER; // The input object cannot rewrite the captured request.

      const raw = reply("ready");
      const first = Buffer.from(raw.subarray(0, 12));
      f.output(first);
      first.fill(0);
      f.output(raw.subarray(12));
      await Promise.resolve();
      assert.equal(f.sent.length, 1, "the opening write must be acknowledged");
      f.ack();
      await Promise.resolve();
      assert.deepEqual(f.sent[1], { kind: "end", frame: { state: "continue", request: REQUEST, nonce: NONCE } });
      f.ack();

      if (order === "exit-before-buffered-output") {
        f.exit();
        f.end("stderr");
      }
      const final = reply("final");
      f.output(final.subarray(0, -1));
      f.output(final.subarray(-1));
      if (order === "streams-before-exit") f.end("stderr");
      f.end("stdout");
      if (order === "streams-before-exit") f.exit();
      await Promise.resolve();
      assert.equal(settled, false, "the final frame and EOFs do not replace close");
      f.close();
      const result = await pending;
      assert.deepEqual(result, confirmed);
      assert.equal(Object.isFrozen(result), true);
      assert.deepEqual(await f.run(), held);
      assert.equal(f.sent.length, 2);
      assert.deepEqual(f.counts, { kill: 0, destroyInput: 0 });
      assert.deepEqual([f.state.timers, f.state.cleared], [1, 1]);
    });
  }
});

test("missing dependencies, unsupported systems or invalid read evidence start zero children", async (t) => {
  for (const [name, options, alter] of [
    ["Mac default", { platform: "darwin" }],
    ["missing child injection", { startChild: undefined }],
    ["missing timer injection", { setTimer: undefined }],
    ["missing monotonic clock", { now: undefined }],
    ["missing witness", { currentBinding: undefined }],
    ["no current evidence", {}, (f) => { f.state.current = null; }],
    ["port ownership is not proven", {}, (f) => { f.binding.listening = false; }],
    ["unsupported path", {}, (f) => { f.binding.path += "\\Other"; }],
    ["aliased IDs", {}, (f) => { f.binding.lockId = f.binding.settingsId; }],
    ["different volume", {}, (f) => { f.binding.settingsId = "12:105"; }],
    ["clean mismatch", {}, (f) => { f.binding.clean = CLEAN.replace("clean", "armed"); }],
    ["invalid generation", {}, (f) => { f.binding.settings = SETTINGS.replace("4", "-1"); }],
    ["oversized open", {}, (f) => {
      f.binding.settings = JSON.stringify({ gen: 4, imageDir: "x".repeat(1800), modelsDir: "synthetic-models" });
      f.state.current = { ...f.binding };
    }],
    ["inherited request", {}, (f) => { delete f.binding.request; Object.setPrototypeOf(f.binding, { request: REQUEST }); }],
  ]) {
    await t.test(name, async () => {
      const f = fixture(options);
      alter?.(f);
      assert.deepEqual(await f.run(), held);
      assert.equal(f.state.starts, 0);
      assert.equal(f.state.timers, 0);
    });
  }
  let gets = 0;
  const f = fixture();
  Object.defineProperty(f.binding, "path", { get() { gets++; return PATH; } });
  assert.deepEqual(await f.run(), held);
  assert.equal(gets, 0);
});

test("an unproven ready or a premature frame authorizes no continue", async (t) => {
  for (const [name, raw] of [
    ["final before ready", reply("final")],
    ["wrong request", reply("ready", { request: OTHER })],
    ["invalid nonce", reply("ready", { nonce: "x".repeat(32) })],
    ["unexpected field", reply("ready", { effect: "memory" })],
    ["duplicate key", Buffer.from(`{"state":"ready","request":"${REQUEST}","nonce":"${NONCE}","nonce":"${NONCE}"}\n`)],
    ["Go test runner output", Buffer.from("PASS\n")],
    ["two frames in one chunk", Buffer.concat([reply("ready"), reply("final")])],
    ["oversized frame", Buffer.from(" ".repeat(2048) + "\n")],
    ["invalid UTF-8", Buffer.from([0xc0, 0x80, 10])],
    ["string output", reply("ready").toString()],
  ]) {
    await t.test(name, async () => {
      const f = fixture();
      const pending = f.run();
      f.ack();
      f.output(raw);
      assert.deepEqual(await pending, held);
      assert.equal(f.sent.length, 1);
      assert.deepEqual(f.counts, { kill: 1, destroyInput: 1 });
      assert.equal(f.state.cleared, 1);
      assert.deepEqual(await f.run(), held);
    });
  }
  await t.test("duplicate ready before the scheduled continue", async () => {
    const f = fixture();
    const pending = f.run();
    f.ack();
    f.output(reply("ready"));
    f.output(reply("ready"));
    assert.deepEqual(await pending, held);
    assert.equal(f.sent.length, 1);
  });
});

test("continue rechecks the same request, port, file evidence and child channel immediately before send", async (t) => {
  for (const [name, lose] of [
    ["replaced port instance", (f) => { f.state.current.port = {}; }],
    ["lost listening state on the same port", (f) => { f.state.current.listening = false; }],
    ["replaced request", (f) => { f.state.current.request = OTHER; }],
    ["different parent", (f) => { f.state.current.parentId = "11:98"; }],
    ["different path", (f) => { f.state.current.path = PATH.replace("synthetic", "other"); }],
    ["different data file identity", (f) => { f.state.current.dataId = "11:106"; }],
    ["different settings identity", (f) => { f.state.current.settingsId = "11:106"; }],
    ["different settings bytes at the same identity", (f) => { f.state.current.settings += " "; }],
    ["different lock identity", (f) => { f.state.current.lockId = "11:106"; }],
    ["different lock bytes at the same identity", (f) => { f.state.current.clean = CLEAN.replace(OTHER, NONCE); }],
    ["unknown evidence", (f) => { f.state.current = null; }],
    ["EOF", (f) => { f.end("stdout"); }],
    ["pipe closed without EOF", (f) => { f.child.stdout.emit("close"); }],
    ["deadline", (f) => { f.expire(); }],
    ["elapsed deadline before timer delivery", (f) => { f.state.time = 1030; }],
    ["non-monotonic time", (f) => { f.state.time = 999; }],
  ]) {
    await t.test(name, async () => {
      const f = fixture();
      const pending = f.run();
      f.ack();
      f.output(reply("ready"));
      lose(f);
      assert.deepEqual(await pending, held);
      assert.equal(f.sent.length, 1);
      assert.deepEqual(f.counts, { kill: 1, destroyInput: 1 });
    });
  }

  const f = fixture();
  const replacement = mockChild();
  const pending = f.run();
  f.ack();
  f.output(reply("ready"));
  f.child.stdin = replacement.child.stdin;
  f.child.kill = replacement.child.kill;
  assert.deepEqual(await pending, held);
  assert.equal(f.sent.length, 1);
  assert.deepEqual(f.counts, { kill: 1, destroyInput: 1 });
  assert.deepEqual(replacement.counts, { kill: 0, destroyInput: 0 });
  assert.equal(replacement.sent.length, 0);
});

test("no final confirmation from a lost or malformed result, a stale binding, or incomplete stream close", async (t) => {
  for (const [name, end] of [
    ["lost final", (f) => endNormally(f)],
    ["truncated JSON", (f) => { f.output(reply("final").subarray(0, -1)); endNormally(f); }],
    ["other owner's final", (f) => { f.output(reply("final", { nonce: OTHER })); }],
    ["duplicate final", (f) => { f.output(reply("final")); f.output(reply("final")); }],
    ["test runner marker after final", (f) => { f.output(reply("final")); f.output(Buffer.from("PASS\n")); }],
    ["early close", (f) => { f.output(reply("final")); f.exit(); f.close(); f.end("stdout"); f.end("stderr"); }],
    ["close without exit", (f) => { f.output(reply("final")); f.end("stdout"); f.end("stderr"); f.close(); }],
    ["late evidence change", (f) => { f.output(reply("final")); f.state.current.clean += "\n"; endNormally(f); }],
    ["nonzero exit after valid final", (f) => { f.output(reply("final")); f.exit(1); f.close(1); }],
    ["stdout stream error", (f) => { f.child.stdout.emit("error", privateError()); }],
    ["stderr leak", (f) => { f.child.stderr.emit("data", Buffer.from(privateError().message)); }],
    ["response deadline", (f) => { f.expire(); f.output(reply("final")); endNormally(f); }],
    ["elapsed deadline before final close", (f) => { f.output(reply("final")); f.state.time = 1030; endNormally(f); }],
  ]) {
    await t.test(name, async () => {
      const f = fixture();
      const pending = f.run();
      await awaitingFinal(f);
      end(f);
      assert.deepEqual(await pending, held);
      assert.deepEqual(await f.run(), held);
      assert.equal(f.sent.length, 2);
      assert.equal(f.state.starts, 1);
      assert.equal(f.state.cleared, 1);
      assert.equal(f.counts.destroyInput, 1);
      assert.ok(f.counts.kill <= 1);
    });
  }
});

test("write errors and missing write acknowledgments leave the session held", async (t) => {
  await t.test("opening write error", async () => {
    const f = fixture();
    const pending = f.run();
    f.output(reply("ready"));
    f.ack(privateError());
    assert.deepEqual(await pending, held);
    assert.equal(f.sent.length, 1);
  });
  for (const error of [privateError(), undefined]) {
    await t.test(error ? "continuation write error" : "continuation ack missing at close", async () => {
      const f = fixture();
      const pending = f.run();
      await ready(f);
      if (error) f.ack(error);
      f.output(reply("final"));
      endNormally(f);
      assert.deepEqual(await pending, held);
      assert.deepEqual(await f.run(), held);
      assert.equal(f.sent.length, 2);
    });
  }
});

test("startup and timer failures expose only the held result and release the captured child once", async (t) => {
  await t.test("child factory throws", async () => {
    const f = fixture({ startChild() { throw privateError(); } });
    assert.deepEqual(await f.run(), held);
    assert.equal(f.state.timers, 0);
  });
  await t.test("timer fails after starting the child", async () => {
    const f = fixture({ setTimer() { throw privateError(); } });
    assert.deepEqual(await f.run(), held);
    assert.equal(f.sent.length, 0);
    assert.deepEqual(f.counts, { kill: 1, destroyInput: 1 });
  });
  await t.test("timer callback settles during registration", async () => {
    const handle = {};
    let clears = 0;
    const f = fixture({
      setTimer(expire) { expire(); return handle; },
      clearTimer(received) { assert.equal(received, handle); clears++; },
    });
    assert.deepEqual(await f.run(), held);
    assert.equal(clears, 1);
    assert.equal(f.sent.length, 0);
    assert.deepEqual(f.counts, { kill: 1, destroyInput: 1 });
  });
  await t.test("child error followed by stream error and deadline", async () => {
    const f = fixture();
    const pending = f.run();
    f.child.emit("error", privateError());
    f.child.stderr.emit("error", privateError());
    f.expire();
    assert.deepEqual(await pending, held);
    assert.equal(f.state.cleared, 1);
    assert.deepEqual(f.counts, { kill: 1, destroyInput: 1 });
  });
});
