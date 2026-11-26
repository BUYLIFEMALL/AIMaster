import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { TIKTOK_CALLBACK_URI, TIKTOK_SCOPES, type TikTokMode } from "./config";
import type { TikTokOAuthState } from "./oauth";
import { createTikTokTokenEnvelopes } from "./tokenEnvelopes";

export type TikTokTokenConnectionBinding = Readonly<{
  memberId: string;
  mode: TikTokMode;
  keyGeneration: number;
  accountId: string;
  approvalGeneration: number;
  expectedRevision: number;
}>;

type ConnectionArgs = {
  p_user_id: string;
  p_environment: TikTokMode;
  p_app_generation: number;
  p_account_id: string;
  p_approval_generation: number;
  p_expected_revision: number;
  p_state_hash: string;
};
type RpcArguments = {
  consume_with_receipt: ConnectionArgs & {
    p_browser_nonce_hash: string;
    p_callback_uri: typeof TIKTOK_CALLBACK_URI;
    p_expected_expiry_ms: number;
    p_receipt_hash: string;
  };
  save_connection: ConnectionArgs & {
    p_receipt: string;
    p_access_box: string;
    p_refresh_box: string;
    p_scopes: typeof TIKTOK_SCOPES;
    p_access_expires_at_ms: number;
    p_refresh_expires_at_ms: number;
  };
};

export type TikTokTokenConnectionTransport = Readonly<{
  kind: "direct-sql";
  /** Attach the operation and receipt hash to the actual boolean and originating session's COMMIT acknowledgement. */
  call: <Name extends keyof RpcArguments>(name: Name, args: Readonly<RpcArguments[Name]>) => PromiseLike<unknown>;
}>;

type Lifecycle<Authority> = Readonly<{
  onConsumed: () => void;
  checkCurrent: () => PromiseLike<Authority | null>;
  /** The adapter must report the provider's actual account, granted scopes and token expiries. */
  exchange: (authority: Authority) => PromiseLike<unknown>;
}>;
type Result = { ok: true } | { ok: false; reason: "invalid" | "already_attempted" | "rejected" | "unconfirmed" | "exception" | "scope_rejected" };

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const FIXTURE_ACCOUNT = /^fixture-account-[a-z0-9-]{1,50}$/;
const BOX_PREFIX = /^(?:fixture-box|token-box|box):/;
const ACK_FIELDS = ["data", "error", "completion", "operation", "receiptHash"] as const;
const EXCHANGE_FIELDS = ["kind", "memberId", "mode", "keyGeneration", "accountId", "approvalGeneration", "expectedRevision",
  "accessToken", "refreshToken", "scopes", "accessExpiresAtMs", "refreshExpiresAtMs"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasFields(value: Record<string, unknown>, fields: readonly string[]): boolean {
  return Object.keys(value).length === fields.length && fields.every((field) => Object.hasOwn(value, field));
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function verifiedBinding(scope: TikTokTokenConnectionBinding): TikTokTokenConnectionBinding | null {
  if (!scope) return null;
  const { memberId, mode, keyGeneration, accountId, approvalGeneration, expectedRevision } = scope;
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" ||
      !positiveInteger(keyGeneration) || !positiveInteger(approvalGeneration) ||
      typeof accountId !== "string" || !FIXTURE_ACCOUNT.test(accountId) ||
      !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER) return null;
  return { memberId, mode, keyGeneration, accountId, approvalGeneration, expectedRevision };
}

function committedBoolean(result: unknown, operation: keyof RpcArguments, receiptHash: string): boolean | null {
  if (!isRecord(result) || !hasFields(result, ACK_FIELDS) || result.error !== null || result.completion !== "committed" ||
      result.operation !== operation || result.receiptHash !== receiptHash || typeof result.data !== "boolean") return null;
  return result.data;
}

function readState(binding: TikTokTokenConnectionBinding, state: TikTokOAuthState) {
  if (!state) return null;
  const { memberId, mode, keyGeneration, stateHash, browserNonceHash, callbackUri, expiresAt, consumedAt } = state;
  if (memberId !== binding.memberId || mode !== binding.mode || keyGeneration !== binding.keyGeneration ||
      callbackUri !== TIKTOK_CALLBACK_URI || consumedAt !== null || !positiveInteger(expiresAt) ||
      typeof stateHash !== "string" || !DIGEST.test(stateHash) ||
      typeof browserNonceHash !== "string" || !DIGEST.test(browserNonceHash)) return null;
  return { stateHash, browserNonceHash, expiresAt };
}

function readExchange(binding: TikTokTokenConnectionBinding, value: unknown) {
  if (!isRecord(value) || value.kind !== "confirmed" || !hasFields(value, EXCHANGE_FIELDS)) return { kind: "unconfirmed" } as const;
  if (value.memberId !== binding.memberId || value.mode !== binding.mode || value.keyGeneration !== binding.keyGeneration ||
      value.accountId !== binding.accountId || value.approvalGeneration !== binding.approvalGeneration ||
      value.expectedRevision !== binding.expectedRevision) return { kind: "invalid" } as const;
  const { accessToken, refreshToken, scopes, accessExpiresAtMs, refreshExpiresAtMs } = value;
  if (!Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) {
    return { kind: "scope_rejected" } as const;
  }
  if (typeof accessToken !== "string" || BOX_PREFIX.test(accessToken) ||
      typeof refreshToken !== "string" || BOX_PREFIX.test(refreshToken) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs)) return { kind: "invalid" } as const;
  return { kind: "confirmed", accessToken, refreshToken, accessExpiresAtMs, refreshExpiresAtMs } as const;
}

/** One verified sandbox callback, with an in-memory receipt and a separate token sealing key. */
export function createTikTokTokenConnectionStore(
  scope: TikTokTokenConnectionBinding, transport: TikTokTokenConnectionTransport,
  { tokenKeys, now }: Readonly<{ tokenKeys: unknown; now: () => number }>,
) {
  const binding = verifiedBinding(scope);
  const envelopes = createTikTokTokenEnvelopes(tokenKeys);
  const call = transport?.kind === "direct-sql" ? transport.call : null;
  let attempted = false;

  function beforeExpiry(expiresAt: number, checkedAt: number): boolean {
    return positiveInteger(checkedAt) && checkedAt < expiresAt;
  }

  async function complete<Authority>(state: TikTokOAuthState, callbacks: Lifecycle<Authority>): Promise<Result> {
    if (attempted) return { ok: false, reason: "already_attempted" };
    attempted = true;
    if (!binding || !envelopes || typeof call !== "function") return { ok: false, reason: "invalid" };

    try {
      const verified = readState(binding, state);
      if (!verified || !beforeExpiry(verified.expiresAt, now())) return { ok: false, reason: "invalid" };
      const common = {
        p_user_id: binding.memberId, p_environment: binding.mode, p_app_generation: binding.keyGeneration,
        p_account_id: binding.accountId, p_approval_generation: binding.approvalGeneration,
        p_expected_revision: binding.expectedRevision, p_state_hash: verified.stateHash,
      };
      const receipt = randomBytes(32).toString("base64url");
      const receiptHash = createHash("sha256").update(receipt).digest("hex");
      const consumed = committedBoolean(await call("consume_with_receipt", {
        ...common, p_browser_nonce_hash: verified.browserNonceHash, p_callback_uri: TIKTOK_CALLBACK_URI,
        p_expected_expiry_ms: verified.expiresAt, p_receipt_hash: receiptHash,
      }), "consume_with_receipt", receiptHash);
      if (consumed !== true) return { ok: false, reason: consumed === false ? "rejected" : "unconfirmed" };

      callbacks.onConsumed();
      const active = await callbacks.checkCurrent();
      if (active == null || !beforeExpiry(verified.expiresAt, now())) return { ok: false, reason: "rejected" };
      const exchanged = readExchange(binding, await callbacks.exchange(active));
      if (exchanged.kind !== "confirmed") return { ok: false, reason: exchanged.kind };

      if (await callbacks.checkCurrent() == null) return { ok: false, reason: "rejected" };
      const checkedAt = now();
      if (!beforeExpiry(verified.expiresAt, checkedAt)) return { ok: false, reason: "rejected" };
      const { accessToken, refreshToken, accessExpiresAtMs, refreshExpiresAtMs } = exchanged;
      const boxes = envelopes.sealPair({ ...binding, revision: binding.expectedRevision + 1, scopes: TIKTOK_SCOPES,
        accessExpiresAtMs, refreshExpiresAtMs }, { accessToken, refreshToken }, checkedAt);
      if (!boxes) return { ok: false, reason: "invalid" };

      const saved = committedBoolean(await call("save_connection", {
        ...common, p_receipt: receipt, p_access_box: boxes.accessBox, p_refresh_box: boxes.refreshBox,
        p_scopes: TIKTOK_SCOPES, p_access_expires_at_ms: accessExpiresAtMs, p_refresh_expires_at_ms: refreshExpiresAtMs,
      }), "save_connection", receiptHash);
      return saved === true ? { ok: true } : { ok: false, reason: saved === false ? "rejected" : "unconfirmed" };
    } catch {
      return { ok: false, reason: "exception" };
    }
  }

  return { complete };
}
