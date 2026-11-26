// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import { isUtf8 } from "node:buffer";
import { hasDuplicateKeys, keysAre, validOwnerId, validStartupReadPath } from "./ownerHelper.mjs";

const FRAME_LIMIT = 2048; // Includes the LF, as in the isolated Go session.
const FIELDS = ["request", "path", "parentId", "dataId", "settingsId", "lockId", "settings", "clean"];
const BINDING_FIELDS = ["port", "listening", ...FIELDS];
const REPLY_FIELDS = ["state", "request", "nonce"];
const HELD = Object.freeze({ state: "held", reason: "needs-check" });
const CONFIRMED = Object.freeze({ state: "confirmed", effect: "memory" });
const isToken = (value) => typeof value === "string" && value.length === 32 && /^[a-f0-9]+$/.test(value);

function captureBinding(value) {
  if (!value || typeof value !== "object" || Reflect.ownKeys(value).length !== BINDING_FIELDS.length) return null;
  const fields = BINDING_FIELDS.map((key) => Object.getOwnPropertyDescriptor(value, key));
  if (fields.some((field) => !field || !Object.hasOwn(field, "value"))) return null;
  return Object.freeze(Object.fromEntries(BINDING_FIELDS.map((key, index) => [key, fields[index].value])));
}

function encodeFrame(frame) {
  const line = JSON.stringify(frame) + "\n";
  return Buffer.byteLength(line) <= FRAME_LIMIT ? line : null;
}

function openFrame(binding) {
  const { port, listening, request, path, parentId, dataId, settingsId, lockId, settings, clean } = binding;
  if (listening !== true || !port || typeof port !== "object" || !isToken(request) ||
      !validStartupReadPath(path) || !path.endsWith("\\FreeMusicEngine")) return null;

  const ids = [parentId, dataId, settingsId, lockId];
  if (new Set(ids).size !== ids.length || ids.some((id) => !validOwnerId(id) || id.endsWith(":0"))) return null;
  const volume = parentId.slice(0, parentId.indexOf(":") + 1);
  if (!ids.every((id) => id.startsWith(volume))) return null;

  if (typeof clean !== "string" || clean.length > 160 || typeof settings !== "string" ||
      settings.length >= FRAME_LIMIT || !settings.isWellFormed()) return null;
  const [, , cleanNonce] = clean.split("\n");
  if (!isToken(cleanNonce) || clean !== ["aimaster-data-owner-v1", dataId, cleanNonce, "clean", ""].join("\n")) return null;
  const value = JSON.parse(settings);
  if (!value || typeof value !== "object" || Array.isArray(value) || hasDuplicateKeys(settings) ||
      !Number.isSafeInteger(value.gen) || value.gen < 0 ||
      typeof value.imageDir !== "string" || typeof value.modelsDir !== "string") return null;
  return encodeFrame({ state: "open", request, path, parentId, dataId, settingsId, lockId, settings, clean });
}

function parseReply(raw, state, request) {
  if (!isUtf8(raw)) return null;
  const line = raw.toString("utf8");
  const frame = JSON.parse(line);
  if (hasDuplicateKeys(line) || !keysAre(frame, REPLY_FIELDS) || frame.state !== state ||
      frame.request !== request || !isToken(frame.nonce)) return null;
  return frame;
}

// The caller injects a private child, a clock, timers, and a synchronous witness
// for the listening port and the still-selected read evidence. The clean bytes
// are the original observation. The peer verifies the live armed lock.
export function createStartupOwnerSessionAdapter({
  platform, startChild, setTimer, clearTimer, now, currentBinding, timeoutMs = 10_000,
} = {}) {
  let attempted = false;

  return Object.freeze({
    async run(input) {
      if (attempted) return HELD;
      attempted = true;
      if (platform !== "win32" || !Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 ||
          [startChild, setTimer, clearTimer, now, currentBinding].some((fn) => typeof fn !== "function")) return HELD;

      try {
        const binding = captureBinding(input);
        const opening = binding && openFrame(binding);
        if (!opening) return HELD;
        const stillCurrent = () => {
          const latest = captureBinding(currentBinding());
          return latest !== null && BINDING_FIELDS.every((key) => latest[key] === binding[key]);
        };
        if (!stillCurrent()) return HELD;
        let lastTime = now();
        if (!Number.isFinite(lastTime)) return HELD;
        const deadline = lastTime + timeoutMs;
        const beforeDeadline = () => {
          const current = now();
          if (!Number.isFinite(current) || current < lastTime || current >= deadline) return false;
          lastTime = current;
          return true;
        };
        return await runChild({
          startChild, setTimer, clearTimer, timeoutMs, beforeDeadline, stillCurrent, opening, request: binding.request,
        });
      } catch {
        return HELD;
      }
    },
  });
}

function runChild({ startChild, setTimer, clearTimer, timeoutMs, beforeDeadline, stillCurrent, opening, request }) {
  return new Promise((resolve) => {
    let child, stdin, stdout, stderr, terminate, destroyInput;
    let endInput;
    let timer;
    let settled = false;
    let exited = false;
    let closed = false;
    let stdoutEnded = false;
    let stderrEnded = false;
    let openWritten = false;
    let continueWritten = false;
    let phase = "starting";
    let nonce;
    let pending = Buffer.alloc(0);

    // Once settled, the event handlers only absorb late child/stream errors.
    function finish(result = HELD) {
      if (settled) return;
      settled = true;
      pending = null;
      if (timer !== undefined) {
        try { clearTimer(timer); } catch {}
      }
      if (result === HELD) {
        try { destroyInput?.(); } catch {}
        if (!exited && !closed) {
          try { terminate?.(); } catch {}
        }
      }
      resolve(result);
    }

    function currentChild() {
      return !settled && child.stdin === stdin && child.stdout === stdout && child.stderr === stderr &&
        stillCurrent() && beforeDeadline() &&
        !settled && child.stdin === stdin && child.stdout === stdout && child.stderr === stderr;
    }

    function sendContinue() {
      if (settled || phase !== "ready" || !openWritten) return;
      try {
        if (exited || stdoutEnded || stderrEnded || !currentChild()) return finish();
        phase = "awaiting-final";
        endInput(encodeFrame({ state: "continue", request, nonce }), "utf8", (error) => {
          if (error) finish();
          else continueWritten = true;
        });
      } catch {
        finish();
      }
    }

    function onOutput(chunk) {
      if (settled) return;
      try {
        if (stdoutEnded || !Buffer.isBuffer(chunk) ||
            (phase !== "awaiting-ready" && phase !== "awaiting-final") ||
            pending.length + chunk.length > FRAME_LIMIT) return finish();
        const newline = chunk.indexOf(10);
        if (newline < 0) {
          if (pending.length + chunk.length === FRAME_LIMIT) return finish();
          pending = Buffer.concat([pending, chunk]);
          return;
        }
        if (newline !== chunk.length - 1) return finish();
        const expected = phase === "awaiting-ready" ? "ready" : "final";
        const frame = parseReply(Buffer.concat([pending, chunk.subarray(0, newline)]), expected, request);
        if (!frame || (expected === "final" && frame.nonce !== nonce) || !currentChild()) return finish();
        pending = Buffer.alloc(0);
        if (expected === "ready") {
          nonce = frame.nonce;
          phase = "ready";
          // Reject an extra frame delivered with readiness before continuing.
          queueMicrotask(sendContinue);
        } else {
          phase = "final";
        }
      } catch {
        finish();
      }
    }

    try {
      child = startChild();
      ({ stdin, stdout, stderr } = child);
      terminate = child.kill.bind(child);
      destroyInput = stdin.destroy.bind(stdin);
      endInput = stdin.end.bind(stdin);
      const writeOpen = stdin.write.bind(stdin);
      child.on("error", () => finish());
      stdin.on("error", () => finish());
      stdout.on("error", () => finish());
      stderr.on("error", () => finish());
      stdin.on("close", () => {
        if (phase !== "awaiting-final" && phase !== "final") finish();
      });
      stdout.on("data", onOutput);
      stdout.on("end", () => {
        if (settled) return;
        if (stdoutEnded || phase !== "final" || pending.length !== 0) return finish();
        stdoutEnded = true;
      });
      stdout.on("close", () => {
        if (!stdoutEnded) finish();
      });
      stderr.on("data", (chunk) => {
        if (stderrEnded || !Buffer.isBuffer(chunk) || chunk.length !== 0) finish();
      });
      stderr.on("end", () => {
        if (stderrEnded || (phase !== "awaiting-final" && phase !== "final")) return finish();
        stderrEnded = true;
      });
      stderr.on("close", () => {
        if (!stderrEnded) finish();
      });
      child.on("exit", (code, signal) => {
        if (exited) return finish();
        exited = true;
        if (code !== 0 || signal !== null || (phase !== "awaiting-final" && phase !== "final")) finish();
      });
      child.on("close", (code, signal) => {
        if (settled) return;
        closed = true;
        try {
          if (code === 0 && signal === null && exited && phase === "final" &&
              stdoutEnded && stderrEnded && continueWritten && currentChild()) return finish(CONFIRMED);
        } catch {}
        finish();
      });
      const handle = setTimer(() => finish(), timeoutMs);
      if (settled) {
        clearTimer(handle);
        return;
      }
      timer = handle;
      if (timer === undefined || !currentChild()) return finish();
      phase = "awaiting-ready";
      writeOpen(opening, "utf8", (error) => {
        if (error) return finish();
        openWritten = true;
        if (phase === "ready") queueMicrotask(sendContinue);
      });
    } catch {
      finish();
    }
  });
}
