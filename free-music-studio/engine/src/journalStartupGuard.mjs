// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import { isUtf8 } from "node:buffer";
import { createHash } from "node:crypto";
import path from "node:path";
import { copyPreparePending, journalShapeOk } from "./modelRoot.mjs";
import { hasDuplicateKeys, validOwnerId } from "./ownerHelper.mjs";
import { decodeNativePrepareRecord } from "./persist.mjs";

const JOURNAL = "model-root-move.json";
const REVISION = ".model-root-move.rev-0001";
const LOCK = ".aimaster-data-owner.lock";
const REVISION_FORMAT = "aimaster-native-prepare-revision-v1";
const LOCK_FORMAT = "aimaster-data-owner-v1";
const MAX_ENTRIES = 24; // Bound for this injected protocol, matching the isolated Windows listing.
const MAX_RECORD = 65536;
const MAX_LOCK = 160;
const READ_FILES = [JOURNAL, REVISION, LOCK];
const IDLE = Object.freeze({ state: "idle", settled: true });

const hold = (detail) => Object.freeze({ state: "failed", reason: "needs-check", detail });
const validId = (id) => validOwnerId(id) && !id.endsWith(":0");
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const validHash = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

function ownValue(object, name) {
  const descriptor = Object.getOwnPropertyDescriptor(object, name);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

function fields(object, keys) {
  if (!object || typeof object !== "object") return null;
  const prototype = Object.getPrototypeOf(object);
  if ((prototype !== Object.prototype && prototype !== null) || Reflect.ownKeys(object).length !== keys.length) return null;
  const values = keys.map((key) => ownValue(object, key));
  if (values.includes(undefined)) return null;
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]));
}

function validName(name) {
  return typeof name === "string" && name.length > 0 && name.isWellFormed() && Buffer.byteLength(name) <= 128 &&
    !/[<>:"/\\|?*\p{Cc}\p{Cf}]/u.test(name) && !/[. ]$/.test(name) &&
    !/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]) *(?:\.|$)/i.test(name);
}

function observeList(raw, dirId) {
  const list = fields(raw, ["dirId", "kind", "plain", "complete", "entries"]);
  if (!list || list.dirId !== dirId || list.kind !== "directory" || list.plain !== true ||
      list.complete !== true || !Array.isArray(list.entries)) return null;
  const count = ownValue(list.entries, "length");
  if (!Number.isSafeInteger(count) || count < 0 || count > MAX_ENTRIES) return null;
  const byName = new Map();
  const ids = new Set([dirId]);
  const volumePrefix = dirId.slice(0, dirId.indexOf(":") + 1);
  for (let i = 0; i < count; i++) {
    const entry = fields(ownValue(list.entries, String(i)), ["name", "kind", "id", "plain"]);
    if (!entry || !validName(entry.name) || !validId(entry.id) || !entry.id.startsWith(volumePrefix) ||
        ids.has(entry.id) || entry.plain !== true || !["file", "directory"].includes(entry.kind)) return null;
    const folded = entry.name.toUpperCase().toLowerCase(); // Treat case aliases as ambiguous evidence.
    if (byName.has(folded)) return null;
    byName.set(folded, entry);
    ids.add(entry.id);
  }
  return byName;
}

function isEvidence(name) {
  return READ_FILES.includes(name) || name.startsWith(".model-root-move.") ||
    name.startsWith(".aimaster-move-") || name === ".aimaster-adopt.lock";
}

async function observe(probe, list, read, dirId) {
  let entries;
  try {
    entries = observeList(await list.call(probe), dirId);
  } catch {
    return { detail: "listing-unknown" };
  }
  if (!entries) return { detail: "listing-unknown" };

  const contents = new Map();
  for (const [name, entry] of entries) {
    if (!isEvidence(name)) continue;
    if (entry.name !== name || entry.kind !== "file") return { detail: "entry-unproven" };
  }
  for (const name of READ_FILES) {
    const entry = entries.get(name);
    if (!entry) continue;
    const limit = name === LOCK ? MAX_LOCK : MAX_RECORD;
    let file;
    try {
      file = fields(await read.call(probe, name, limit),
        ["dirId", "entryId", "openedId", "finalId", "kind", "plain", "linkCount", "eof", "bytes"]);
    } catch (error) {
      const code = error && typeof error === "object" ? ownValue(error, "code") : undefined;
      if (code === "ENOENT") return { detail: "evidence-changed" };
      if (name === LOCK && code === "SHARING_VIOLATION") return { detail: "owner-busy" };
      return { detail: "read-unknown" };
    }
    if (!file || file.dirId !== dirId || file.entryId !== entry.id || file.openedId !== entry.id ||
        file.finalId !== entry.id || file.kind !== "file" || file.plain !== true || file.linkCount !== 1 ||
        file.eof !== true || !Buffer.isBuffer(file.bytes) || file.bytes.length > limit) {
      return { detail: "read-unproven" };
    }
    contents.set(name, Buffer.from(file.bytes));
  }
  return { entries, contents };
}

function sameObservation(before, after) {
  if (before.entries.size !== after.entries.size || before.contents.size !== after.contents.size) return false;
  for (const [name, entry] of before.entries) {
    const other = after.entries.get(name);
    if (!other || entry.name !== other.name || entry.kind !== other.kind || entry.id !== other.id) return false;
  }
  for (const [name, bytes] of before.contents) {
    const other = after.contents.get(name);
    if (!other || !bytes.equals(other)) return false;
  }
  return true;
}

function parseObject(bytes) {
  if (!isUtf8(bytes)) return null;
  try {
    const text = bytes.toString("utf8");
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) && !hasDuplicateKeys(text) ? value : null;
  } catch {
    return null;
  }
}

function guardState(bytes, dirId) {
  if (!bytes) return "absent";
  if (!isUtf8(bytes)) return "invalid";
  const lines = bytes.toString("utf8").split("\n");
  const [format, parent, nonce, state, end] = lines;
  if (lines.length !== 5 || format !== LOCK_FORMAT || parent !== dirId || !/^[a-f0-9]{32}$/.test(nonce) ||
      !["clean", "armed"].includes(state) || end !== "") return "invalid";
  return state;
}

function generationIssue(actual, expected) {
  if (!Number.isSafeInteger(expected) || expected < 0) return "generation-unknown";
  return actual === expected ? null : "generation-mismatch";
}

// The fixed Go format escapes HTML-sensitive characters and line separators.
function goJSON(value, indent) {
  return JSON.stringify(value, null, indent).replace(/[<>&\u2028\u2029]/g,
    (character) => "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"));
}

function decodeCanonicalNative(bytes, record) {
  const jsBytes = Buffer.from(JSON.stringify(record, null, 2));
  if (!bytes.equals(jsBytes) && !bytes.equals(Buffer.from(goJSON(record, 2)))) return null;
  // The shared decoder validates the schema in JS form. The caller retains the original bytes for the SHA.
  return decodeNativePrepareRecord(jsBytes, path.win32);
}

function revisionDetail(bytes, base, baseBytes, baseId) {
  const envelope = fields(parseObject(bytes), ["format", "jobId", "previous", "record"]);
  if (!envelope) return "revision-corrupt";
  if (envelope.format !== REVISION_FORMAT) return "revision-format";
  const previous = fields(envelope.previous, ["id", "sha256", "planSha256"]);
  const record = fields(envelope.record, ["format", "rev", "plan", "prepareNative"]);
  if (!record || !previous || !validId(previous.id) || !validHash(previous.sha256) ||
      !validHash(previous.planSha256)) return "revision-corrupt";
  if (base.rev !== 0 || record.rev !== 1 || !Array.isArray(record.prepareNative) ||
      record.prepareNative.length !== 1 || base.prepareNative.length !== 1 || base.plan.steps.length !== 1) {
    return "revision-order";
  }
  const row = fields(record.prepareNative[0], ["kind", "parent", "parentId", "name", "targetId", "phase"]);
  if (!row || !bytes.equals(Buffer.from(goJSON({ ...envelope, previous, record: { ...record, prepareNative: [row] } }, 2)))) {
    return "revision-corrupt";
  }
  const next = decodeNativePrepareRecord(Buffer.from(JSON.stringify(record, null, 2)), path.win32);
  if (!next || row.kind !== "image" || row.phase !== "mkdir-intent") return "revision-order";
  if (base.plan.genBefore !== next.plan.genBefore) return "generation-mismatch";
  if (envelope.jobId !== base.plan.jobId || next.plan.jobId !== base.plan.jobId) return "revision-job";
  const planDigest = sha256(goJSON(base.plan));
  if (previous.id !== baseId || previous.sha256 !== sha256(baseBytes) ||
      previous.planSha256 !== planDigest || sha256(goJSON(next.plan)) !== planDigest) return "revision-predecessor";
  return "prior-revision";
}

function classify({ entries, contents }, dirId, expectedGeneration) {
  const guard = guardState(contents.get(LOCK), dirId);
  if (guard === "armed") return hold("owner-armed");
  if (guard === "invalid") return hold("owner-unproven");

  const evidenceNames = [...entries.keys()].filter(isEvidence);
  if (evidenceNames.some((name) => name.startsWith(".model-root-move.rev-") && name !== REVISION)) {
    return hold("revision-order");
  }
  if (evidenceNames.some((name) => !READ_FILES.includes(name))) return hold("prior-evidence");
  const journal = contents.get(JOURNAL);
  const revision = contents.get(REVISION);
  if (!journal) return revision ? hold("orphan-revision") : IDLE;
  const record = parseObject(journal);
  if (!record) return hold("journal-corrupt");
  if (!Object.hasOwn(record, "format")) {
    if (!journalShapeOk(record)) return hold("journal-corrupt");
    if (revision) return hold("revision-order");
    return hold(generationIssue(record.genBefore, expectedGeneration) ??
      (copyPreparePending(record) ? "prior-v1-pending" : "prior-v1"));
  }
  if (record.format !== 2) return hold("journal-format");

  const native = decodeCanonicalNative(journal, record);
  if (!native) return hold("journal-corrupt");
  const generation = generationIssue(native.plan.genBefore, expectedGeneration);
  if (generation) return hold(generation);
  return hold(revision ? revisionDetail(revision, native, journal, entries.get(JOURNAL).id) : "prior-v2");
}

/**
 * A read-only result for an injected, isolated startup probe. No filesystem access is provided here.
 * list() returns two complete observations of the expected directory; read(name, limit) supplies
 * the bounded bytes and identity of a listed file. An observed idle state is not a write lease.
 */
export function createJournalStartupGuard({ probe, dirId, expectedGeneration } = {}) {
  return Object.freeze({
    async run() {
      try {
        if (!validId(dirId) || !probe) return hold("probe-unproven");
        const list = ownValue(probe, "list");
        const read = ownValue(probe, "read");
        if (typeof list !== "function" || typeof read !== "function") return hold("probe-unproven");
        const before = await observe(probe, list, read, dirId);
        if (before.detail) return hold(before.detail);
        const after = await observe(probe, list, read, dirId);
        if (after.detail) return hold(after.detail);
        if (!sameObservation(before, after)) return hold("evidence-changed");
        return classify(before, dirId, expectedGeneration);
      } catch {
        return hold("probe-unproven");
      }
    },
  });
}
