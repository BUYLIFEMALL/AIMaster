import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { TikTokMode } from "./config";

const CLIENT_KEY_PROVIDER = "tiktok_sandbox_client_key";
const CLIENT_SECRET_PROVIDER = "tiktok_sandbox_client_secret";
type CredentialProvider = typeof CLIENT_KEY_PROVIDER | typeof CLIENT_SECRET_PROVIDER;

type CredentialScope = Readonly<{ memberId: string; mode: TikTokMode; keyGeneration: number }>;
type CredentialPair = Readonly<{ clientKey: string; clientSecret: string }>;
type CredentialBoxes = Readonly<Record<CredentialProvider, string>>;
type SealedCredentialPair = Readonly<{ boxes: CredentialBoxes; fingerprint: string }>;

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const PREFIX = "box:v1:";
const PAIR_ID_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = PAIR_ID_BYTES + NONCE_BYTES + TAG_BYTES;
const MAX_CREDENTIAL_BYTES = 1024;
const MAX_ENCODED_LENGTH = Math.ceil((HEADER_BYTES + MAX_CREDENTIAL_BYTES) * 4 / 3);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readKey(value: unknown): Buffer | null {
  if (typeof value !== "string" || value.length !== 44 || !/^[A-Za-z0-9+/]{43}=$/.test(value)) return null;
  const key = Buffer.from(value, "base64");
  return key.length === 32 && key.toString("base64") === value ? key : null;
}

function readScope(value: unknown): CredentialScope | null {
  if (!isRecord(value)) return null;
  const { memberId, mode, keyGeneration } = value;
  if (typeof memberId !== "string" || memberId.length !== 36 || !MEMBER_ID.test(memberId) || mode !== "sandbox") return null;
  if (typeof keyGeneration !== "number" || !Number.isSafeInteger(keyGeneration) || keyGeneration < 1) return null;
  return { memberId, mode, keyGeneration };
}

function credentialBytes(value: unknown): Buffer | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_CREDENTIAL_BYTES || /[\s\p{Cc}]/u.test(value)) return null;
  const bytes = Buffer.from(value, "utf8");
  return bytes.length <= MAX_CREDENTIAL_BYTES && bytes.toString("utf8") === value ? bytes : null;
}

/** Prefix each field with its UTF-8 byte length so split points and order are unambiguous. */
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

function associatedData(scope: CredentialScope, provider: CredentialProvider, pairId: Buffer): Buffer {
  return frame("aif:tiktok:app-credential:v1", scope.memberId, scope.mode, provider, String(scope.keyGeneration), pairId);
}

function sealBox(key: Buffer, scope: CredentialScope, provider: CredentialProvider, value: Buffer, pairId: Buffer, nonce: Buffer): string {
  const cipher = createCipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(associatedData(scope, provider, pairId));
  const ciphertext = Buffer.concat([cipher.update(value), cipher.final()]);
  return PREFIX + Buffer.concat([pairId, nonce, cipher.getAuthTag(), ciphertext]).toString("base64url");
}

function readBox(value: unknown): Buffer | null {
  if (typeof value !== "string" || !value.startsWith(PREFIX) || value.length > PREFIX.length + MAX_ENCODED_LENGTH) return null;
  const encoded = value.slice(PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  const bytes = Buffer.from(encoded, "base64url");
  if (bytes.length <= HEADER_BYTES || bytes.length > HEADER_BYTES + MAX_CREDENTIAL_BYTES) return null;
  return bytes.toString("base64url") === encoded ? bytes : null;
}

function openBox(key: Buffer, scope: CredentialScope, provider: CredentialProvider, box: Buffer): string | null {
  const pairId = box.subarray(0, PAIR_ID_BYTES);
  const nonce = box.subarray(PAIR_ID_BYTES, PAIR_ID_BYTES + NONCE_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG_BYTES });
  decipher.setAAD(associatedData(scope, provider, pairId));
  decipher.setAuthTag(box.subarray(PAIR_ID_BYTES + NONCE_BYTES, HEADER_BYTES));
  const bytes = Buffer.concat([decipher.update(box.subarray(HEADER_BYTES)), decipher.final()]);
  const value = bytes.toString("utf8");
  return credentialBytes(value)?.equals(bytes) ? value : null;
}

/** The caller supplies independent, canonical base64 server keys and a verified member scope. */
export function createTikTokCredentialCrypto(keys: unknown) {
  try {
    if (!isRecord(keys)) return null;
    const encryptionKey = readKey(keys.encryptionKey);
    const fingerprintKey = readKey(keys.fingerprintKey);
    if (!encryptionKey || !fingerprintKey || timingSafeEqual(encryptionKey, fingerprintKey)) return null;

    const sealPair = (scopeValue: unknown, value: unknown): SealedCredentialPair | null => {
      try {
        const scope = readScope(scopeValue);
        if (!scope || !isRecord(value)) return null;
        const clientKey = credentialBytes(value.clientKey);
        const clientSecret = credentialBytes(value.clientSecret);
        if (!clientKey || !clientSecret) return null;

        const pairId = randomBytes(PAIR_ID_BYTES);
        const keyNonce = randomBytes(NONCE_BYTES);
        const secretNonce = randomBytes(NONCE_BYTES);
        if (keyNonce.equals(secretNonce)) return null;

        const fingerprint = createHmac("sha256", fingerprintKey)
          .update(frame("aif:tiktok:app-pair:v1", scope.memberId, scope.mode, clientKey, clientSecret))
          .digest("hex");
        return {
          boxes: {
            [CLIENT_KEY_PROVIDER]: sealBox(encryptionKey, scope, CLIENT_KEY_PROVIDER, clientKey, pairId, keyNonce),
            [CLIENT_SECRET_PROVIDER]: sealBox(encryptionKey, scope, CLIENT_SECRET_PROVIDER, clientSecret, pairId, secretNonce),
          },
          fingerprint,
        };
      } catch {
        return null;
      }
    };

    const openPair = (scopeValue: unknown, boxes: unknown): CredentialPair | null => {
      try {
        const scope = readScope(scopeValue);
        if (!scope || !isRecord(boxes) || !Object.hasOwn(boxes, CLIENT_KEY_PROVIDER) || !Object.hasOwn(boxes, CLIENT_SECRET_PROVIDER)) {
          return null;
        }
        const keyBox = readBox(boxes[CLIENT_KEY_PROVIDER]);
        const secretBox = readBox(boxes[CLIENT_SECRET_PROVIDER]);
        // This ID is authenticated in both rows and distinguishes separate writes to the same generation.
        if (!keyBox || !secretBox || !keyBox.subarray(0, PAIR_ID_BYTES).equals(secretBox.subarray(0, PAIR_ID_BYTES))) return null;

        const clientKey = openBox(encryptionKey, scope, CLIENT_KEY_PROVIDER, keyBox);
        const clientSecret = openBox(encryptionKey, scope, CLIENT_SECRET_PROVIDER, secretBox);
        return clientKey && clientSecret ? { clientKey, clientSecret } : null;
      } catch {
        return null;
      }
    };

    return { sealPair, openPair };
  } catch {
    return null;
  }
}
