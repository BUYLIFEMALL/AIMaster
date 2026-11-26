import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { TIKTOK_SCOPES, type TikTokMode } from "./config";

type Purpose = "access" | "refresh";
type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type CommonBinding = MemberScope & Readonly<{
  keyGeneration: number;
  revision: number;
  approvalGeneration: number;
  accessExpiresAtMs: number;
  refreshExpiresAtMs: number;
}>;
type BoundEnvelope = CommonBinding & Readonly<{ aad: Buffer }>;
type Boxes = Readonly<{ accessBox: string; refreshBox: string }>;
type TokenConsumer = Readonly<{
  now: () => number;
  consume: (token: string) => PromiseLike<boolean>;
}>;
type UseDependencies = TokenConsumer & Readonly<{
  loadActiveBinding: (scope: MemberScope) => PromiseLike<unknown>;
}>;
type FirstLinkUseDependencies = TokenConsumer & Readonly<{
  // Read the fresh, active authority and its exact committed pair together.
  // Return null when the member, app or approval is inactive.
  loadActiveConnection: (scope: MemberScope) => PromiseLike<unknown>;
}>;

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const FIXTURE_ACCOUNT = /^fixture-account-[a-z0-9-]{1,50}$/;
const KEY_ID = /^[A-Za-z0-9_-]{1,32}$/;
const MAX_IDENTITY_BYTES = 1024;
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

function readCommonBinding(value: Record<string, unknown>): CommonBinding | null {
  const { memberId, mode, keyGeneration, revision, approvalGeneration, scopes,
    accessExpiresAtMs, refreshExpiresAtMs } = value;
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" ||
      !positiveInteger(keyGeneration) || !positiveInteger(revision) || !positiveInteger(approvalGeneration) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs) ||
      !Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) {
    return null;
  }
  return { memberId, mode, keyGeneration, revision, approvalGeneration, accessExpiresAtMs, refreshExpiresAtMs };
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

function readV1Binding(value: unknown, keyId: string): BoundEnvelope | null {
  if (!isRecord(value)) return null;
  const binding = readCommonBinding(value);
  const { accountId } = value;
  if (!binding || typeof accountId !== "string" || !FIXTURE_ACCOUNT.test(accountId)) return null;
  const aad = frame("aif:tiktok:token:v1", keyId, binding.memberId, binding.mode, String(binding.keyGeneration),
    accountId, String(binding.revision), String(binding.approvalGeneration), String(binding.accessExpiresAtMs),
    String(binding.refreshExpiresAtMs), ...TIKTOK_SCOPES);
  return { ...binding, aad };
}

function readIdentityBytes(value: unknown): Buffer | null {
  if (!(value instanceof Uint8Array) || value.byteLength === 0 || value.byteLength > MAX_IDENTITY_BYTES) return null;
  return Buffer.from(value);
}

function readV2Binding(value: unknown, keyId: string): BoundEnvelope | null {
  if (!isRecord(value)) return null;
  const binding = readCommonBinding(value);
  const appScope = readIdentityBytes(value.appScope);
  const subject = readIdentityBytes(value.subject);
  if (!binding || !appScope || !subject) return null;
  const aad = frame("aif:tiktok:token:v2", keyId, binding.memberId, binding.mode, appScope, String(binding.keyGeneration),
    subject, String(binding.approvalGeneration), String(binding.revision), String(binding.accessExpiresAtMs),
    String(binding.refreshExpiresAtMs), ...TIKTOK_SCOPES);
  return { ...binding, aad };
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

function readBoxes(value: unknown): Boxes | null {
  if (!isRecord(value) || !Object.hasOwn(value, "accessBox") || !Object.hasOwn(value, "refreshBox")) return null;
  const { accessBox, refreshBox } = value;
  return typeof accessBox === "string" && typeof refreshBox === "string" ? { accessBox, refreshBox } : null;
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

function createEnvelopes<Dependencies extends TokenConsumer>(
  input: unknown,
  version: "v1" | "v2",
  keyField: "tokenKey" | "firstLinkTokenKey",
  readBinding: (value: unknown, keyId: string) => BoundEnvelope | null,
  readActiveBinding: (deps: Dependencies, scope: MemberScope, boxes: Boxes) => PromiseLike<unknown>,
) {
  try {
    if (!isRecord(input)) return null;
    const { keyId } = input;
    const tokenKey = input[keyField];
    if (typeof keyId !== "string" || !KEY_ID.test(keyId) ||
        typeof tokenKey !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(tokenKey)) return null;
    const key = Buffer.from(tokenKey, "base64");
    if (key.length !== 32 || key.toString("base64") !== tokenKey) return null;
    const selectedKeyId = keyId;
    const prefix = `token-box:${version}:${selectedKeyId}:`;

    function sealPair(bindingValue: unknown, tokens: unknown, checkedAt: number): Boxes | null {
      try {
        const binding = readBinding(bindingValue, selectedKeyId);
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
          return {
            accessBox: prefix + sealBox(key, binding.aad, "access", access, pair, accessNonce).toString("base64url"),
            refreshBox: prefix + sealBox(key, binding.aad, "refresh", refresh, pair, refreshNonce).toString("base64url"),
          };
        } finally {
          access?.fill(0);
          refresh?.fill(0);
        }
      } catch {
        return null;
      }
    }

    async function useToken(bindingValue: unknown, boxes: unknown, purpose: Purpose, deps: Dependencies): Promise<boolean> {
      let access: Buffer | undefined;
      let refresh: Buffer | undefined;
      try {
        if (purpose !== "access" && purpose !== "refresh") return false;
        const pair = readBoxes(boxes);
        const binding = readBinding(bindingValue, selectedKeyId);
        if (!pair || !binding) return false;
        const accessBox = decodeBox(pair.accessBox, prefix);
        const refreshBox = decodeBox(pair.refreshBox, prefix);
        if (!accessBox || !refreshBox ||
            !accessBox.subarray(0, PAIR_BYTES).equals(refreshBox.subarray(0, PAIR_BYTES))) return false;
        const { now, consume } = deps;
        const { memberId, mode, aad } = binding;
        const expiry = purpose === "access" ? binding.accessExpiresAtMs : binding.refreshExpiresAtMs;
        const stillAllowed = async () => {
          const current = readBinding(await readActiveBinding(deps, { memberId, mode }, pair), selectedKeyId);
          return current !== null && aad.equals(current.aad);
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

/** The existing fixture API uses its separately provisioned v1 token key. */
export function createTikTokTokenEnvelopes(input: unknown) {
  return createEnvelopes<UseDependencies>(input, "v1", "tokenKey", readV1Binding,
    ({ loadActiveBinding }, scope) => loadActiveBinding(scope));
}

/** Seal authority already verified by the server. This codec does not verify provider responses. */
export function createTikTokFirstLinkTokenEnvelopes(input: unknown) {
  return createEnvelopes<FirstLinkUseDependencies>(input, "v2", "firstLinkTokenKey", readV2Binding,
    async ({ loadActiveConnection }, scope, pair) => {
      const current = await loadActiveConnection(scope);
      if (!isRecord(current) || !Object.hasOwn(current, "binding") || !Object.hasOwn(current, "boxes")) return null;
      const stored = readBoxes(current.boxes);
      if (!stored || stored.accessBox !== pair.accessBox || stored.refreshBox !== pair.refreshBox) return null;
      return current.binding;
    });
}
