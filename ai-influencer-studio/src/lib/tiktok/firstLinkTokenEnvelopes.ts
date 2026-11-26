import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { TIKTOK_SCOPES, type TikTokMode } from "./config";

type Purpose = "access" | "refresh";
type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type Boxes = Readonly<{ accessBox: string; refreshBox: string }>;
type UseDependencies = Readonly<{
  // Read fresh active authority and its exact committed pair together, or return null.
  loadActiveConnection: (scope: MemberScope) => PromiseLike<unknown>;
  now: () => number;
  consume: (token: string) => PromiseLike<boolean>;
}>;

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const KEY_ID = /^[A-Za-z0-9_-]{1,32}$/;
const MAX_IDENTITY_BYTES = 1024;
const MAX_TOKEN_BYTES = 8192;
const PAIR_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const TAG_OFFSET = PAIR_BYTES + NONCE_BYTES;
const HEADER_BYTES = TAG_OFFSET + TAG_BYTES;
const MAX_BOX_BYTES = HEADER_BYTES + MAX_TOKEN_BYTES;
const MAX_ENCODED_BYTES = Math.ceil(MAX_BOX_BYTES * 4 / 3);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readIdentity(value: unknown): Buffer | null {
  if (!(value instanceof Uint8Array) || value.byteLength === 0 || value.byteLength > MAX_IDENTITY_BYTES) return null;
  return Buffer.from(value);
}

function frame(...fields: (string | Buffer)[]): Buffer {
  const parts: Buffer[] = [];
  for (const field of fields) {
    const bytes = typeof field === "string" ? Buffer.from(field, "utf8") : field;
    const length = Buffer.alloc(4);
    length.writeUInt32BE(bytes.length);
    parts.push(length, bytes);
  }
  return Buffer.concat(parts);
}

function readBinding(value: unknown, keyId: string) {
  if (!isRecord(value)) return null;
  const { memberId, mode, keyGeneration, revision, approvalGeneration, scopes, accessExpiresAtMs, refreshExpiresAtMs } = value;
  const appScope = readIdentity(value.appScope);
  const subject = readIdentity(value.subject);
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" || !appScope || !subject ||
      !positiveInteger(keyGeneration) || !positiveInteger(revision) || !positiveInteger(approvalGeneration) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs) ||
      !Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) return null;
  const aad = frame("aif:tiktok:token:v2", keyId, memberId, mode, appScope, String(keyGeneration), subject,
    String(approvalGeneration), String(revision), String(accessExpiresAtMs), String(refreshExpiresAtMs), ...TIKTOK_SCOPES);
  return { memberId, mode, aad, accessExpiresAtMs, refreshExpiresAtMs } as const;
}

function readToken(value: unknown): Buffer | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_TOKEN_BYTES || /[\s\x00-\x1f\x7f-\x9f]/u.test(value)) return null;
  const bytes = Buffer.from(value, "utf8");
  if (bytes.length <= MAX_TOKEN_BYTES && bytes.toString("utf8") === value) return bytes;
  bytes.fill(0);
  return null;
}

function readBoxes(value: unknown): Boxes | null {
  if (!isRecord(value) || !Object.hasOwn(value, "accessBox") || !Object.hasOwn(value, "refreshBox")) return null;
  const { accessBox, refreshBox } = value;
  return typeof accessBox === "string" && typeof refreshBox === "string" ? { accessBox, refreshBox } : null;
}

function decodeBox(box: string, prefix: string): Buffer | null {
  if (!box.startsWith(prefix) || box.length > prefix.length + MAX_ENCODED_BYTES) return null;
  const encoded = box.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  const bytes = Buffer.from(encoded, "base64url");
  return bytes.length > HEADER_BYTES && bytes.length <= MAX_BOX_BYTES && bytes.toString("base64url") === encoded ? bytes : null;
}

function tokenData(aad: Buffer, purpose: Purpose, pair: Buffer): Buffer {
  return Buffer.concat([aad, frame(purpose, pair)]);
}

function sealBox(key: Buffer, aad: Buffer, purpose: Purpose, token: Buffer, pair: Buffer, nonce: Buffer): Buffer {
  const cipher = createCipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(tokenData(aad, purpose, pair));
  const payload = Buffer.concat([cipher.update(token), cipher.final()]);
  return Buffer.concat([pair, nonce, cipher.getAuthTag(), payload]);
}

function openBox(key: Buffer, aad: Buffer, purpose: Purpose, box: Buffer): Buffer {
  const nonce = box.subarray(PAIR_BYTES, TAG_OFFSET);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG_BYTES });
  decipher.setAAD(tokenData(aad, purpose, box.subarray(0, PAIR_BYTES)));
  decipher.setAuthTag(box.subarray(TAG_OFFSET, HEADER_BYTES));
  const tentative = decipher.update(box.subarray(HEADER_BYTES));
  try {
    decipher.final();
    return tentative;
  } catch (error) {
    tentative.fill(0);
    throw error;
  }
}

/** Encrypts authority already verified by its server caller. Provider validation belongs to that caller. */
export function createTikTokFirstLinkTokenEnvelopes(input: unknown) {
  try {
    if (!isRecord(input)) return null;
    const { keyId, firstLinkTokenKey } = input;
    if (typeof keyId !== "string" || !KEY_ID.test(keyId) || typeof firstLinkTokenKey !== "string" ||
        !/^[A-Za-z0-9+/]{43}=$/.test(firstLinkTokenKey)) return null;
    const key = Buffer.from(firstLinkTokenKey, "base64");
    if (key.length !== 32 || key.toString("base64") !== firstLinkTokenKey) return null;
    const selectedKeyId = keyId;
    const prefix = `token-box:v2:${selectedKeyId}:`;

    function sealPair(bindingValue: unknown, tokens: unknown, checkedAt: number): Boxes | null {
      let access: Buffer | null = null;
      let refresh: Buffer | null = null;
      try {
        const binding = readBinding(bindingValue, selectedKeyId);
        if (!binding || !positiveInteger(checkedAt) || binding.accessExpiresAtMs <= checkedAt ||
            binding.refreshExpiresAtMs <= checkedAt || !isRecord(tokens)) return null;
        access = readToken(tokens.accessToken);
        refresh = readToken(tokens.refreshToken);
        if (!access || !refresh) return null;
        const pair = randomBytes(PAIR_BYTES);
        const accessNonce = randomBytes(NONCE_BYTES);
        const refreshNonce = randomBytes(NONCE_BYTES);
        if (accessNonce.equals(refreshNonce)) return null;
        return {
          accessBox: prefix + sealBox(key, binding.aad, "access", access, pair, accessNonce).toString("base64url"),
          refreshBox: prefix + sealBox(key, binding.aad, "refresh", refresh, pair, refreshNonce).toString("base64url"),
        };
      } catch {
        return null;
      } finally {
        access?.fill(0);
        refresh?.fill(0);
      }
    }

    async function useToken(bindingValue: unknown, boxes: unknown, purpose: Purpose, deps: UseDependencies): Promise<boolean> {
      let access: Buffer | undefined;
      let refresh: Buffer | undefined;
      try {
        if (purpose !== "access" && purpose !== "refresh") return false;
        const pair = readBoxes(boxes);
        const binding = readBinding(bindingValue, selectedKeyId);
        if (!pair || !binding) return false;
        const accessBox = decodeBox(pair.accessBox, prefix);
        const refreshBox = decodeBox(pair.refreshBox, prefix);
        if (!accessBox || !refreshBox || !accessBox.subarray(0, PAIR_BYTES).equals(refreshBox.subarray(0, PAIR_BYTES))) return false;

        const { memberId, mode, aad } = binding;
        const { loadActiveConnection, now, consume } = deps;
        const expiry = purpose === "access" ? binding.accessExpiresAtMs : binding.refreshExpiresAtMs;
        const stillAllowed = async () => {
          const current = await loadActiveConnection({ memberId, mode });
          if (!isRecord(current) || !Object.hasOwn(current, "boxes") || !Object.hasOwn(current, "binding")) return false;
          const stored = readBoxes(current.boxes);
          if (!stored || stored.accessBox !== pair.accessBox || stored.refreshBox !== pair.refreshBox) return false;
          const active = readBinding(current.binding, selectedKeyId);
          return active !== null && aad.equals(active.aad);
        };
        const unexpired = () => {
          const checkedAt = now();
          return positiveInteger(checkedAt) && checkedAt < expiry;
        };

        if (!(await stillAllowed()) || !unexpired()) return false;
        access = openBox(key, aad, "access", accessBox);
        refresh = openBox(key, aad, "refresh", refreshBox);
        if (!(await stillAllowed()) || !unexpired()) return false;
        return (await consume((purpose === "access" ? access : refresh).toString("utf8"))) === true;
      } catch {
        return false;
      } finally {
        access?.fill(0);
        refresh?.fill(0);
      }
    }

    return { sealPair, useToken };
  } catch {
    return null;
  }
}
