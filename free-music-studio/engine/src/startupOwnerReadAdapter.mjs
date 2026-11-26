// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import { createOwnerHelper, keysAre, validOwnerId, validStartupReadPath, validTargetChildName } from "./ownerHelper.mjs";

const LEAF = "FreeMusicEngine";
const FILE_LIMITS = Object.freeze({
  "engine-settings.json": 65536,
  "model-root-move.json": 65536,
  ".model-root-move.rev-0001": 65536,
  ".aimaster-data-owner.lock": 160,
});
const LOOKUP_KEYS = ["parentId", "name", "parentKind", "parentPlain", "supported", "direct", "complete",
  "kind", "childId", "childPlain"];
const PROOF_KEYS = ["dirId", "entryId", "openedId", "finalId", "kind", "plain", "linkCount", "eof", "length", "base64"];
const HOLD_CODES = new Set(["UNPROVABLE", "IO", "BAD_ARGS", "BAD_OP", "UNSUPPORTED_VOLUME", "OWNER_MISMATCH", "read-unknown"]);

const invalid = (code = "UNPROVABLE") => Object.assign(new Error(code), { code });
const validId = (id) => validOwnerId(id) && !id.endsWith(":0");
const sameVolume = (id, parentId) => validId(id) && id.startsWith(parentId.slice(0, parentId.indexOf(":") + 1));
const knownFile = (name) => Object.hasOwn(FILE_LIMITS, name);
const folded = (name) => name.toUpperCase().toLowerCase();

function checked(condition) {
  if (!condition) throw invalid("IO");
}

function parseLookup(reply, parentId) {
  const proof = reply.lookup;
  checked(keysAre(proof, LOOKUP_KEYS) && proof.parentId === parentId && proof.name === LEAF &&
    proof.parentKind === "directory" && proof.parentPlain === true && proof.supported === true &&
    proof.direct === true && proof.complete === true);
  if (proof.kind === "absent") {
    checked(proof.childId === null && proof.childPlain === null);
  } else {
    checked(proof.kind === "directory" && proof.childPlain === true && proof.childId !== parentId &&
      sameVolume(proof.childId, parentId));
  }
  return Object.freeze(proof);
}

function parseFile(proof, dirId, entry) {
  checked(keysAre(proof, PROOF_KEYS) && proof.dirId === dirId && proof.entryId === entry.id &&
    proof.openedId === entry.id && proof.finalId === entry.id && proof.kind === "file" &&
    proof.plain === true && proof.linkCount === 1 && proof.eof === true &&
    Number.isSafeInteger(proof.length) && proof.length >= 0 && proof.length <= FILE_LIMITS[entry.name] &&
    typeof proof.base64 === "string" && proof.base64.length === 4 * Math.ceil(proof.length / 3));
  const { base64, length, ...metadata } = proof;
  const bytes = Buffer.from(base64, "base64");
  checked(bytes.length === length && bytes.toString("base64") === base64);
  return { ...metadata, bytes };
}

function parseObservation(reply, dirId, parentId) {
  const { list, files } = reply;
  checked(keysAre(list, ["dirId", "kind", "plain", "complete", "entries"]) && list.dirId === dirId &&
    list.kind === "directory" && list.plain === true && list.complete === true &&
    Array.isArray(list.entries) && list.entries.length <= 24 &&
    Array.isArray(files) && files.length <= Object.keys(FILE_LIMITS).length);
  const ids = new Set([parentId, dirId]);
  const names = new Set();
  const expected = new Map();
  for (const entry of list.entries) {
    checked(keysAre(entry, ["name", "id", "kind", "plain"]) && validTargetChildName(entry.name) &&
      sameVolume(entry.id, dirId) && !ids.has(entry.id) && entry.plain === true &&
      ["file", "directory"].includes(entry.kind));
    const name = folded(entry.name);
    checked(!names.has(name));
    names.add(name);
    ids.add(entry.id);
    if (knownFile(name)) {
      checked(entry.name === name && entry.kind === "file");
      expected.set(name, entry);
    }
    Object.freeze(entry);
  }
  const bodies = new Map();
  for (const file of files) {
    checked(keysAre(file, ["name", "proof"]) && expected.has(file.name) && !bodies.has(file.name));
    bodies.set(file.name, parseFile(file.proof, dirId, expected.get(file.name)));
  }
  checked(bodies.size === expected.size);
  Object.freeze(list.entries);
  return { list: Object.freeze(list), bodies };
}

/** Read-only, single-use probe for readStartupBoundary. Paths and the EXE pin come from engine configuration. */
export function createStartupOwnerReadAdapter({ parent, parentId, ...helperOptions } = {}) {
  const helper = createOwnerHelper(helperOptions);
  let reader;
  let first;
  let observations = 0;
  let snapshot;
  let pending = false;
  let finished = false;
  let failed = false;

  const hold = (code) => {
    failed = true;
    snapshot = undefined;
    throw invalid(HOLD_CODES.has(code) ? code : "UNPROVABLE");
  };

  async function request(run) {
    if (pending || failed || finished) return hold();
    pending = true;
    snapshot = undefined;
    try {
      const result = await run();
      if (failed) return hold();
      return result;
    } catch (error) {
      return hold(error?.code);
    } finally {
      pending = false;
    }
  }

  async function getEvidence(phase, dirId) {
    const args = { phase, parent, parentId };
    if (phase === "observe") args.dirId = dirId;
    const response = await reader.readEvidence(args);
    if (!response.ok) throw invalid(response.code);
    return response.result;
  }

  return Object.freeze({
    lookup: (expectedParent, name) => request(async () => {
      if (!validId(parentId) || !validStartupReadPath(parent) || expectedParent !== parentId || name !== LEAF ||
          (first?.kind === "directory" && observations !== 2)) throw invalid();
      if (!reader) {
        reader = await helper.openStartupEvidenceReader();
        if (!reader.ok) throw invalid(reader.code);
        if (failed) throw invalid();
      }
      const proof = parseLookup(await getEvidence("lookup"), parentId);
      if (first) finished = true;
      else first = proof;
      return proof;
    }),
    list: (dirId) => request(async () => {
      if (first?.kind !== "directory" || dirId !== first.childId || observations >= 2) throw invalid();
      snapshot = parseObservation(await getEvidence("observe", dirId), dirId, parentId);
      observations++;
      return snapshot.list;
    }),
    async read(dirId, name, limit) {
      if (pending || failed || finished || !snapshot || snapshot.list.dirId !== dirId ||
          typeof name !== "string" || !knownFile(name) || FILE_LIMITS[name] !== limit ||
          !snapshot.bodies.has(name)) return hold("read-unknown");
      const proof = snapshot.bodies.get(name);
      return { ...proof, bytes: Buffer.from(proof.bytes) };
    },
  });
}
