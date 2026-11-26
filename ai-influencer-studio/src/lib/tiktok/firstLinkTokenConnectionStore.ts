import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { TIKTOK_CALLBACK_URI, TIKTOK_SCOPES, type TikTokMode } from "./config";
import { createTikTokFirstLinkTokenEnvelopes } from "./firstLinkTokenEnvelopes";
import type { TikTokOAuthState } from "./oauth";

type ConnectionIdentity = Readonly<{
  memberId: string;
  mode: TikTokMode;
  keyGeneration: number;
  appScope: string;
  approvalGeneration: number;
  expectedRevision: number;
}>;
type Binding = ConnectionIdentity & Readonly<{ subject: Buffer | null; appScopeBytes: Buffer }>;

type CommonArgs = {
  p_user: string;
  p_environment: TikTokMode;
  p_generation: number;
  p_app_scope: string;
  p_epoch: number;
  p_revision: number;
  p_state: string;
};
type RpcArguments = {
  consume: CommonArgs & {
    p_nonce_hash: string;
    p_callback: typeof TIKTOK_CALLBACK_URI;
    p_expiry: number;
    p_receipt_hash: string;
  };
  save: CommonArgs & {
    p_receipt: Buffer;
    p_subject: Buffer;
    p_access: Buffer;
    p_refresh: Buffer;
    p_access_expiry: number;
    p_refresh_expiry: number;
  };
};

export type TikTokFirstLinkTransport = Readonly<{
  kind: "direct-sql";
  // A trusted adapter supplies session evidence only after the corresponding statement and COMMIT complete.
  // Session IDs identify the connection checkout, not a request value or a pooled backend PID alone.
  call: <Name extends keyof RpcArguments>(operation: Name, args: Readonly<RpcArguments[Name]>) => PromiseLike<unknown>;
}>;

type Lifecycle = Readonly<{
  onConsumed: () => void | PromiseLike<void>;
  // Return { allowed: true, binding } only when the fresh server permission and approval are active.
  checkCurrent: () => PromiseLike<unknown>;
  // The server adapter owns exchange and provider validation. stateHash correlates its local response.
  exchange: (context: ConnectionIdentity & Readonly<{ stateHash: string }>) => PromiseLike<unknown>;
}>;
type Result = { ok: true } | { ok: false; reason: "invalid" | "already_attempted" | "rejected" | "unconfirmed" | "exception" | "scope_rejected" };

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const SESSION_ID = /^[A-Za-z0-9:_-]{1,128}$/;
const BOX_PREFIX = /^(?:fixture-box|token-box|box):/;
const MAX_IDENTITY_BYTES = 1024;
const ACK_FIELDS = ["data", "error", "completion", "operation", "receiptHash", "statementSessionId", "commitSessionId", "commitTag"] as const;
const EXCHANGE_FIELDS = ["kind", "memberId", "mode", "keyGeneration", "appScope", "approvalGeneration", "expectedRevision",
  "stateHash", "subject", "accessToken", "refreshToken", "scopes", "accessExpiresAtMs", "refreshExpiresAtMs"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasFields(value: Record<string, unknown>, fields: readonly string[]): boolean {
  return Reflect.ownKeys(value).length === fields.length && fields.every((field) => Object.hasOwn(value, field));
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readSubject(value: unknown): Buffer | null {
  if (!(value instanceof Uint8Array) || value.byteLength === 0 || value.byteLength > MAX_IDENTITY_BYTES) return null;
  return Buffer.from(value);
}

function readBinding(value: unknown): Binding | null {
  if (!isRecord(value)) return null;
  const { memberId, mode, keyGeneration, appScope, approvalGeneration, expectedRevision, subject: candidate } = value;
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" ||
      !positiveInteger(keyGeneration) || !positiveInteger(approvalGeneration) ||
      typeof expectedRevision !== "number" || !Number.isSafeInteger(expectedRevision) ||
      expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER ||
      typeof appScope !== "string" || appScope.length === 0 || appScope.length > MAX_IDENTITY_BYTES || appScope.includes("\0")) return null;
  const appScopeBytes = Buffer.from(appScope, "utf8");
  if (appScopeBytes.length > MAX_IDENTITY_BYTES || appScopeBytes.toString("utf8") !== appScope) return null;
  const subject = candidate === null ? null : readSubject(candidate);
  if ((expectedRevision === 0 && candidate !== null) || (expectedRevision > 0 && subject === null)) return null;
  return { memberId, mode, keyGeneration, appScope, appScopeBytes, approvalGeneration, expectedRevision, subject };
}

function sameIdentity(expected: ConnectionIdentity, current: Record<string, unknown> | ConnectionIdentity): boolean {
  return current.memberId === expected.memberId && current.mode === expected.mode && current.keyGeneration === expected.keyGeneration &&
    current.appScope === expected.appScope && current.approvalGeneration === expected.approvalGeneration &&
    current.expectedRevision === expected.expectedRevision;
}

function committedBoolean(result: unknown, operation: keyof RpcArguments, receiptHash: string): boolean | null {
  if (!isRecord(result) || !hasFields(result, ACK_FIELDS)) return null;
  const { data, error, completion, operation: receivedOperation, receiptHash: receivedHash, statementSessionId, commitSessionId, commitTag } = result;
  if (typeof data !== "boolean" || error !== null || completion !== "committed" || receivedOperation !== operation ||
      receivedHash !== receiptHash || typeof statementSessionId !== "string" || !SESSION_ID.test(statementSessionId) ||
      commitSessionId !== statementSessionId || commitTag !== "COMMIT") return null;
  return data;
}

function readState(binding: Binding, state: TikTokOAuthState) {
  if (!state) return null;
  const { memberId, mode, keyGeneration, stateHash, browserNonceHash, callbackUri, expiresAt, consumedAt } = state;
  if (memberId !== binding.memberId || mode !== binding.mode || keyGeneration !== binding.keyGeneration ||
      callbackUri !== TIKTOK_CALLBACK_URI || consumedAt !== null || !positiveInteger(expiresAt) ||
      typeof stateHash !== "string" || !DIGEST.test(stateHash) ||
      typeof browserNonceHash !== "string" || !DIGEST.test(browserNonceHash) || stateHash === browserNonceHash) return null;
  return { stateHash, browserNonceHash, expiresAt };
}

function readExchange(binding: Binding, stateHash: string, value: unknown) {
  if (!isRecord(value) || !hasFields(value, EXCHANGE_FIELDS) || value.kind !== "confirmed") return { kind: "unconfirmed" } as const;
  if (!sameIdentity(binding, value) || value.stateHash !== stateHash) return { kind: "invalid" } as const;
  const [profile, upload] = TIKTOK_SCOPES;
  const { accessToken, refreshToken, scopes, accessExpiresAtMs, refreshExpiresAtMs } = value;
  if (!Array.isArray(scopes) || scopes.length !== 2 ||
      !((scopes[0] === profile && scopes[1] === upload) || (scopes[0] === upload && scopes[1] === profile))) return { kind: "scope_rejected" } as const;
  const subject = readSubject(value.subject);
  if (!subject || (binding.subject && !subject.equals(binding.subject)) ||
      typeof accessToken !== "string" || BOX_PREFIX.test(accessToken) ||
      typeof refreshToken !== "string" || BOX_PREFIX.test(refreshToken) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs)) return { kind: "invalid" } as const;
  return { kind: "confirmed", subject, accessToken, refreshToken, accessExpiresAtMs, refreshExpiresAtMs } as const;
}

/** One server-verified Sandbox callback. No driver or provider calls are implemented here. */
export function createTikTokFirstLinkTokenConnectionStore(
  scope: unknown, transport: TikTokFirstLinkTransport,
  { tokenKeys, now }: Readonly<{ tokenKeys: unknown; now: () => number }>,
) {
  let binding: Binding | null = null;
  let call: TikTokFirstLinkTransport["call"] | null = null;
  try {
    binding = readBinding(scope);
    call = transport?.kind === "direct-sql" ? transport.call : null;
  } catch {
    // Unusable injected authority or transport has no safe fallback.
  }
  const envelopes = createTikTokFirstLinkTokenEnvelopes(tokenKeys);
  let attempted = false;

  async function stillAllowed(expected: Binding, { checkCurrent }: Lifecycle): Promise<boolean> {
    const authority = await checkCurrent();
    if (!isRecord(authority) || authority.allowed !== true) return false;
    const current = readBinding(authority.binding);
    if (!current || !sameIdentity(expected, current)) return false;
    return expected.subject === null ? current.subject === null : current.subject !== null && expected.subject.equals(current.subject);
  }

  function beforeExpiry(expiresAt: number, checkedAt: number): boolean {
    return positiveInteger(checkedAt) && checkedAt < expiresAt;
  }

  async function complete(state: TikTokOAuthState, callbacks: Lifecycle): Promise<Result> {
    if (attempted) return { ok: false, reason: "already_attempted" };
    attempted = true;
    if (!binding || !envelopes || typeof call !== "function") return { ok: false, reason: "invalid" };

    let receipt: Buffer | undefined;
    try {
      const verified = readState(binding, state);
      if (!verified || !beforeExpiry(verified.expiresAt, now())) return { ok: false, reason: "invalid" };
      if (!(await stillAllowed(binding, callbacks)) || !beforeExpiry(verified.expiresAt, now())) return { ok: false, reason: "rejected" };

      const { memberId, mode, keyGeneration, appScope, approvalGeneration, expectedRevision } = binding;
      const common: CommonArgs = {
        p_user: memberId, p_environment: mode, p_generation: keyGeneration, p_app_scope: appScope,
        p_epoch: approvalGeneration, p_revision: expectedRevision, p_state: verified.stateHash,
      };
      receipt = randomBytes(32);
      const receiptHash = createHash("sha256").update(receipt).digest("hex");
      const consumed = committedBoolean(await call("consume", {
        ...common, p_nonce_hash: verified.browserNonceHash, p_callback: TIKTOK_CALLBACK_URI,
        p_expiry: verified.expiresAt, p_receipt_hash: receiptHash,
      }), "consume", receiptHash);
      if (consumed !== true) return { ok: false, reason: consumed === false ? "rejected" : "unconfirmed" };

      await callbacks.onConsumed();
      if (!(await stillAllowed(binding, callbacks)) || !beforeExpiry(verified.expiresAt, now())) return { ok: false, reason: "rejected" };
      const exchanged = readExchange(binding, verified.stateHash, await callbacks.exchange({
        memberId, mode, keyGeneration, appScope, approvalGeneration, expectedRevision, stateHash: verified.stateHash,
      }));
      if (exchanged.kind !== "confirmed") return { ok: false, reason: exchanged.kind };

      if (!(await stillAllowed(binding, callbacks))) return { ok: false, reason: "rejected" };
      const checkedAt = now();
      if (!beforeExpiry(verified.expiresAt, checkedAt)) return { ok: false, reason: "rejected" };
      const { subject, accessToken, refreshToken, accessExpiresAtMs, refreshExpiresAtMs } = exchanged;
      const boxes = envelopes.sealPair({
        memberId, mode, keyGeneration, appScope: binding.appScopeBytes, subject, approvalGeneration,
        revision: expectedRevision + 1, scopes: TIKTOK_SCOPES, accessExpiresAtMs, refreshExpiresAtMs,
      }, { accessToken, refreshToken }, checkedAt);
      if (!boxes) return { ok: false, reason: "invalid" };

      const saved = committedBoolean(await call("save", {
        ...common, p_receipt: receipt, p_subject: subject,
        p_access: Buffer.from(boxes.accessBox, "ascii"), p_refresh: Buffer.from(boxes.refreshBox, "ascii"),
        p_access_expiry: accessExpiresAtMs, p_refresh_expiry: refreshExpiresAtMs,
      }), "save", receiptHash);
      return saved === true ? { ok: true } : { ok: false, reason: saved === false ? "rejected" : "unconfirmed" };
    } catch {
      return { ok: false, reason: "exception" };
    } finally {
      receipt?.fill(0);
    }
  }

  return { complete };
}
