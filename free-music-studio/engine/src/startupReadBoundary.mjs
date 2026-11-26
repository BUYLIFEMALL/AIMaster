// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

import { isUtf8 } from "node:buffer";
import { createJournalStartupGuard } from "./journalStartupGuard.mjs";
import { hasDuplicateKeys, validOwnerId } from "./ownerHelper.mjs";

const SETTINGS = "engine-settings.json";
const MAX_SETTINGS_BYTES = 65536;
const MAX_ENTRIES = 24; // Match the isolated journal probe's complete-list bound.
const LOOKUP_FIELDS = ["parentId", "name", "parentKind", "parentPlain", "supported", "direct", "complete", "kind", "childId", "childPlain"];
const LIST_FIELDS = ["dirId", "kind", "plain", "complete", "entries"];
const ENTRY_FIELDS = ["name", "kind", "id", "plain"];
const FILE_FIELDS = ["dirId", "entryId", "openedId", "finalId", "kind", "plain", "linkCount", "eof", "bytes"];

const hold = (detail) => Object.freeze({ state: "failed", reason: "needs-check", detail });
const validId = (id) => validOwnerId(id) && !id.endsWith(":0");
const sameVolume = (id, parent) => validId(id) && id.startsWith(parent.slice(0, parent.indexOf(":") + 1));
const isSettingsEntry = ({ name }) => name.toUpperCase().toLowerCase() === SETTINGS;
const validLeaf = (name) => typeof name === "string" && name.length > 0 && name.isWellFormed() &&
  Buffer.byteLength(name) <= 128 && !/[<>:"/\\|?*\p{Cc}\p{Cf}]/u.test(name) && !/[. ]$/.test(name) &&
  !/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]) *(?:\.|$)/i.test(name);

function ownValue(object, key) {
  if (!object || typeof object !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

function fields(object, keys) {
  if (!object || typeof object !== "object") return null;
  const proto = Object.getPrototypeOf(object);
  if ((proto !== Object.prototype && proto !== null) || Reflect.ownKeys(object).length !== keys.length) return null;
  const values = keys.map((key) => ownValue(object, key));
  if (values.includes(undefined)) return null;
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]));
}

function readTarget(raw, parentId, name) {
  const proof = fields(raw, LOOKUP_FIELDS);
  if (!proof || proof.parentId !== parentId || proof.name !== name ||
      proof.parentKind !== "directory" || proof.parentPlain !== true || proof.supported !== true ||
      proof.direct !== true || proof.complete !== true) return null;
  if (proof.kind === "absent" && proof.childId === null && proof.childPlain === null) return proof;
  if (proof.kind === "directory" && proof.childPlain === true &&
      proof.childId !== parentId && sameVolume(proof.childId, parentId)) return proof;
  return null;
}

function captureListing(raw, dirId) {
  const list = fields(raw, LIST_FIELDS);
  if (!list || list.dirId !== dirId || list.kind !== "directory" || list.plain !== true ||
      list.complete !== true || !Array.isArray(list.entries)) return null;
  const count = ownValue(list.entries, "length");
  if (!Number.isSafeInteger(count) || count < 0 || count > MAX_ENTRIES) return null;
  const entries = [];
  for (let i = 0; i < count; i++) {
    const entry = fields(ownValue(list.entries, String(i)), ENTRY_FIELDS);
    if (!entry || typeof entry.name !== "string") return null;
    entries.push(entry);
  }
  return { ...list, entries };
}

async function captureSettings(list, read) {
  if (list.entries.some(({ name }) => name.toLowerCase().startsWith("." + SETTINGS + ".tmp-"))) {
    return hold("settings-temp-evidence");
  }
  // Match case aliases before accepting that the exact name is absent.
  const entries = list.entries.filter(isSettingsEntry);
  if (entries.length === 0) return { fileId: null, bytes: null, gen: 0, value: {} };
  const [entry] = entries;
  const { dirId } = list;
  if (entries.length !== 1 || entry.name !== SETTINGS || entry.kind !== "file" || entry.plain !== true ||
      entry.id === dirId || !sameVolume(entry.id, dirId)) return hold("settings-entry-unproven");

  let file;
  try {
    file = fields(await read(SETTINGS, MAX_SETTINGS_BYTES), FILE_FIELDS);
  } catch {
    return hold("settings-read-unknown");
  }
  if (!file || file.dirId !== dirId || file.entryId !== entry.id || file.openedId !== entry.id ||
      file.finalId !== entry.id || file.kind !== "file" || file.plain !== true || file.linkCount !== 1 ||
      file.eof !== true || !Buffer.isBuffer(file.bytes) || file.bytes.length > MAX_SETTINGS_BYTES) {
    return hold("settings-read-unproven");
  }

  const bytes = Buffer.from(file.bytes);
  if (!isUtf8(bytes)) return hold("settings-corrupt");
  try {
    const text = bytes.toString("utf8");
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value) || hasDuplicateKeys(text)) {
      return hold("settings-corrupt");
    }
    const gen = Object.hasOwn(value, "gen") ? value.gen : 0;
    if (!Number.isSafeInteger(gen) || gen < 0) return hold("settings-generation-unproven");
    return { fileId: entry.id, bytes, gen, value };
  } catch {
    return hold("settings-corrupt");
  }
}

async function readExisting({ dirId, parentId, list, read, stillSameTarget }) {
  const capture = async () => {
    const listing = captureListing(await list(dirId), dirId);
    if (!listing) return { failure: hold("listing-unknown") };
    const parentAliases = listing.entries.filter(({ id }) => id === parentId);
    if (parentAliases.length > 0) {
      const detail = parentAliases.some(isSettingsEntry) ? "settings-entry-unproven" : "listing-unknown";
      return { failure: hold(detail) };
    }
    const settings = await captureSettings(listing, (name, limit) => read(dirId, name, limit));
    return settings.state === "failed" ? { failure: settings } : { listing, settings };
  };
  const before = await capture();
  if (before.failure) return before.failure;

  let firstList = true;
  let after;
  const journal = createJournalStartupGuard({
    dirId,
    expectedGeneration: before.settings.gen,
    probe: {
      async list() {
        if (firstList) {
          firstList = false;
          return before.listing;
        }
        after = await capture();
        return after.listing;
      },
      read: (name, limit) => read(dirId, name, limit),
    },
  });
  const result = await journal.run();
  if (after?.failure) return after.failure;
  if (result.state !== "idle" || result.settled !== true) return result;

  const { fileId, gen, value, bytes } = before.settings;
  if (!after || fileId !== after.settings.fileId ||
      (bytes !== null && !bytes.equals(after.settings.bytes)) || !(await stillSameTarget())) {
    return hold("evidence-changed");
  }
  return Object.freeze({
    state: "observed",
    kind: fileId === null ? "settings-absent" : "existing-settings",
    dirId,
    settings: Object.freeze({ fileId, gen, value: Object.freeze(value) }),
  });
}

/**
 * Read one startup observation using an injected probe. listening is the caller's confirmed socket state.
 * lookup(parentId, name) reports a complete, direct lookup under the anchored parent. Its absent form
 * requires the verified parent to exist. list(dirId) and read(dirId, name, limit) use journal probe proofs.
 * An observed result describes the readings. Effect authorization requires a separate live owner.
 */
export async function readStartupBoundary(input) {
  try {
    if (ownValue(input, "listening") !== true) return hold("port-unconfirmed");
    const parentId = ownValue(input, "parentId");
    const name = ownValue(input, "name");
    const probe = ownValue(input, "probe");
    const lookup = ownValue(probe, "lookup");
    const list = ownValue(probe, "list");
    const read = ownValue(probe, "read");
    if (!validId(parentId) || !validLeaf(name) ||
        [lookup, list, read].some((method) => typeof method !== "function")) return hold("probe-unproven");

    const observeTarget = async () => readTarget(await lookup.call(probe, parentId, name), parentId, name);
    const first = await observeTarget();
    if (!first) return hold("target-unproven");
    const stillSameTarget = async () => {
      const last = await observeTarget();
      return last?.kind === first.kind && last?.childId === first.childId;
    };

    if (first.kind === "absent") {
      return await stillSameTarget()
        ? Object.freeze({ state: "observed", kind: "data-dir-absent" })
        : hold("evidence-changed");
    }

    return await readExisting({
      dirId: first.childId, parentId, stillSameTarget,
      list: list.bind(probe), read: read.bind(probe),
    });
  } catch {
    return hold("probe-unproven");
  }
}
