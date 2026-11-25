import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { TIKTOK_SCOPES, type TikTokMode } from "./config";

type Purpose = "access" | "refresh";
type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type Binding = MemberScope & Readonly<{
  keyGeneration: number;
  accountId: string;
  revision: number;
  approvalGeneration: number;
  accessExpiresAtMs: number;
  refreshExpiresAtMs: number;
}>;
type Boxes = Readonly<{ accessBox: string; refreshBox: string }>;
type UseDependencies = Readonly<{
  // Resolve fresh server-confirmed authority, including the active approval and persisted revision.
  // Return null if access, the app or the account approval is inactive.
  loadActiveBinding: (scope: MemberScope) => PromiseLike<unknown>;
  now: () => number;
  consume: (token: string) => PromiseLike<boolean>;
}>;

const PREFIX = "token-box:v1:";
const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const FIXTURE_ACCOUNT = /^fixture-account-[a-z0-9-]{1,50}$/;
const KEY_ID = /^[A-Za-z0-9_-]{1,32}$/;
const PAIR_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const TAG_OFFSET = PAIR_BYTES + NONCE_BYTES;
const HEADER_BYTES = TAG_OFFSET + TAG_BYTES;
const MAX_TOKEN_BYTES = 8192;
const MAX_BOX_BYTES = HEADER_BYTES + MAX_TOKEN_BYTES;
const MAX_ENCODED_BYTES = Math.ceil(MAX_BOX_BYTES * 4 / 3);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readBinding(value: unknown): Binding | null {
  if (!isRecord(value)) return null;
  const { memberId, mode, keyGeneration, accountId, revision, approvalGeneration, scopes,
    accessExpiresAtMs, refreshExpiresAtMs } = value;
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" ||
      !positiveInteger(keyGeneration) || typeof accountId !== "string" || !FIXTURE_ACCOUNT.test(accountId) ||
      !positiveInteger(revision) || !positiveInteger(approvalGeneration) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs) ||
      !Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) {
    return null;
  }
  return { memberId, mode, keyGeneration, accountId, revision, approvalGeneration, accessExpiresAtMs, refreshExpiresAtMs };
}

function readToken(value: unknown): Buffer | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_TOKEN_BYTES || /[\s\x00-\x1f\x7f-\x9f]/u.test(value)) {
    return null;
  }
  const bytes = Buffer.from(value, "utf8");
  if (bytes.length <= MAX_TOKEN_BYTES && bytes.toString("utf8") === value) return bytes;
  bytes.fill(0);
  return null;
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

function bindingData(binding: Binding, keyId: string): Buffer {
  return frame("aif:tiktok:token:v1", keyId, binding.memberId, binding.mode, String(binding.keyGeneration),
    binding.accountId, String(binding.revision), String(binding.approvalGeneration), String(binding.accessExpiresAtMs),
    String(binding.refreshExpiresAtMs), ...TIKTOK_SCOPES);
}

function tokenData(binding: Buffer, purpose: Purpose, pair: Buffer): Buffer {
  return Buffer.concat([binding, frame(purpose, pair)]);
}

function sealBox(key: Buffer, binding: Buffer, purpose: Purpose, value: Buffer, pair: Buffer, nonce: Buffer): Buffer {
  const cipher = createCipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(tokenData(binding, purpose, pair));
  const payload = Buffer.concat([cipher.update(value), cipher.final()]);
  return Buffer.concat([pair, nonce, cipher.getAuthTag(), payload]);
}

function decodeBox(value: unknown, prefix: string): Buffer | null {
  if (typeof value !== "string" || !value.startsWith(prefix) || value.length > prefix.length + MAX_ENCODED_BYTES) return null;
  const encoded = value.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  const bytes = Buffer.from(encoded, "base64url");
  return bytes.length > HEADER_BYTES && bytes.length <= MAX_BOX_BYTES && bytes.toString("base64url") === encoded ? bytes : null;
}

function openBox(key: Buffer, binding: Buffer, purpose: Purpose, box: Buffer): Buffer {
  const nonce = box.subarray(PAIR_BYTES, TAG_OFFSET);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG_BYTES });
  decipher.setAAD(tokenData(binding, purpose, box.subarray(0, PAIR_BYTES)));
  decipher.setAuthTag(box.subarray(TAG_OFFSET, HEADER_BYTES));
  const plaintext = decipher.update(box.subarray(HEADER_BYTES));
  try {
    // GCM authenticates the bytes at final(). Keep the provisional bytes private until then.
    decipher.final();
    return plaintext;
  } catch (error) {
    plaintext.fill(0);
    throw error;
  }
}

/** The caller supplies a separately provisioned server token key. No environment or key lookup runs here. */
export function createTikTokTokenEnvelopes(input: unknown) {
  try {
    if (!isRecord(input)) return null;
    const { keyId, tokenKey } = input;
    if (typeof keyId !== "string" || !KEY_ID.test(keyId) ||
        typeof tokenKey !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(tokenKey)) return null;
    const key = Buffer.from(tokenKey, "base64");
    if (key.length !== 32 || key.toString("base64") !== tokenKey) return null;
    const selectedKeyId = keyId;
    const prefix = `${PREFIX}${selectedKeyId}:`;

    function sealPair(bindingValue: unknown, tokens: unknown, checkedAt: number): Boxes | null {
      try {
        const binding = readBinding(bindingValue);
        if (!binding || !positiveInteger(checkedAt) || binding.accessExpiresAtMs <= checkedAt ||
            binding.refreshExpiresAtMs <= checkedAt || !isRecord(tokens)) return null;
        const { accessToken, refreshToken } = tokens;
        const access = readToken(accessToken);
        const refresh = readToken(refreshToken);
        try {
          if (!access || !refresh) return null;
          const pair = randomBytes(PAIR_BYTES);
          const accessNonce = randomBytes(NONCE_BYTES);
          const refreshNonce = randomBytes(NONCE_BYTES);
          if (accessNonce.equals(refreshNonce)) return null;
          const aad = bindingData(binding, selectedKeyId);
          return {
            accessBox: prefix + sealBox(key, aad, "access", access, pair, accessNonce).toString("base64url"),
            refreshBox: prefix + sealBox(key, aad, "refresh", refresh, pair, refreshNonce).toString("base64url"),
          };
        } finally {
          access?.fill(0);
          refresh?.fill(0);
        }
      } catch {
        return null;
      }
    }

    async function useToken(bindingValue: unknown, boxes: unknown, purpose: Purpose, deps: UseDependencies): Promise<boolean> {
      let access: Buffer | undefined;
      let refresh: Buffer | undefined;
      try {
        if ((purpose !== "access" && purpose !== "refresh") || !isRecord(boxes) ||
            !Object.hasOwn(boxes, "accessBox") || !Object.hasOwn(boxes, "refreshBox")) return false;
        const binding = readBinding(bindingValue);
        const accessBox = decodeBox(boxes.accessBox, prefix);
        const refreshBox = decodeBox(boxes.refreshBox, prefix);
        if (!binding || !accessBox || !refreshBox ||
            !accessBox.subarray(0, PAIR_BYTES).equals(refreshBox.subarray(0, PAIR_BYTES))) return false;
        const { loadActiveBinding, now, consume } = deps;
        const { memberId, mode } = binding;
        const aad = bindingData(binding, selectedKeyId);
        const expiry = purpose === "access" ? binding.accessExpiresAtMs : binding.refreshExpiresAtMs;
        const stillAllowed = async () => {
          const current = readBinding(await loadActiveBinding({ memberId, mode }));
          return current !== null && aad.equals(bindingData(current, selectedKeyId));
        };
        const unexpired = () => {
          const checkedAt = now();
          return positiveInteger(checkedAt) && checkedAt < expiry;
        };

        if (!(await stillAllowed()) || !unexpired()) return false;
        access = openBox(key, aad, "access", accessBox);
        refresh = openBox(key, aad, "refresh", refreshBox);
        if (!(await stillAllowed()) || !unexpired()) return false;
        const chosen = purpose === "access" ? access : refresh;
        return (await consume(chosen.toString("utf8"))) === true;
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
