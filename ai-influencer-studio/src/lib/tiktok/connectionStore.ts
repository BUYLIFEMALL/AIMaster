import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { TIKTOK_CALLBACK_URI, TIKTOK_SCOPES, type TikTokMode } from "./config";
import type { TikTokOAuthState } from "./oauth";

type Binding = Readonly<{
  memberId: string;
  mode: TikTokMode;
  keyGeneration: number;
  accountId: string;
  expectedRevision: number;
}>;

type ConnectionArgs = {
  p_user_id: string;
  p_environment: TikTokMode;
  p_app_generation: number;
  p_state_hash: string;
  p_account_id: string;
  p_expected_revision: number;
};
type SealedValues = {
  p_access_box: string;
  p_refresh_box: string;
  p_scopes: typeof TIKTOK_SCOPES;
  p_access_expires_at_ms: number;
  p_refresh_expires_at_ms: number;
};
type RpcArguments = {
  consume_with_receipt: ConnectionArgs & {
    p_browser_nonce_hash: string;
    p_callback_uri: typeof TIKTOK_CALLBACK_URI;
    p_expected_expiry_ms: number;
    p_receipt_hash: string;
  };
  save_connection: ConnectionArgs & SealedValues & { p_receipt: string };
};
type Call<Envelope> = <Name extends keyof RpcArguments>(name: Name, args: Readonly<RpcArguments[Name]>) => PromiseLike<Envelope>;
type HttpResult = Readonly<{ data: unknown; error: unknown; status: number }>;
type SqlResult = Readonly<{ data: unknown; error: unknown; completion: "committed" }>;

/** Bind the injected call to the accepted connection fixture schema. Pass the actual
 * HTTP envelope, or mark direct SQL committed only after acknowledgement of COMMIT. */
export type TikTokConnectionTransport =
  | Readonly<{ kind: "postgrest"; call: Call<HttpResult> }>
  | Readonly<{ kind: "direct-sql"; call: Call<SqlResult> }>;

/** Confirmed exchange replies echo the verified binding with opaque fixture boxes,
 * the exact grants and both expiries. The callback owns the verified OAuth code. */
type Exchange = (binding: Binding) => PromiseLike<unknown>;

type ConnectionResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "already_attempted" | "rejected" | "unconfirmed" | "exception" };

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const FIXTURE_ACCOUNT = /^fixture-account-[a-z0-9-]{1,50}$/;
const FIXTURE_BOX = /^fixture-box:v1:[a-z0-9-]{1,100}$/;
const EXCHANGE_FIELDS = ["kind", "memberId", "mode", "keyGeneration", "accountId", "expectedRevision",
  "accessBox", "refreshBox", "scopes", "accessExpiresAtMs", "refreshExpiresAtMs"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readBinding(scope: Binding): Binding | null {
  if (!scope) return null;
  const { memberId, mode, keyGeneration, accountId, expectedRevision } = scope;
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" ||
      !positiveInteger(keyGeneration) || typeof accountId !== "string" || !FIXTURE_ACCOUNT.test(accountId) ||
      !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER) return null;
  return { memberId, mode, keyGeneration, accountId, expectedRevision };
}

function committedBoolean(response: unknown, kind: TikTokConnectionTransport["kind"]): boolean | null {
  if (!isRecord(response) || !Object.hasOwn(response, "data") || !Object.hasOwn(response, "error") || response.error !== null) {
    return null;
  }
  if (kind === "postgrest") {
    if (Object.hasOwn(response, "completion") || !Object.hasOwn(response, "status")) return null;
    const status = response.status;
    if (typeof status !== "number" || !Number.isInteger(status) || status < 200 || status >= 300 ||
        status === 202 || status === 204 || status === 205) return null;
  } else if (kind === "direct-sql") {
    if (Object.hasOwn(response, "status") || !Object.hasOwn(response, "completion") || response.completion !== "committed") return null;
  } else {
    return null;
  }
  const data = response.data;
  return typeof data === "boolean" ? data : null;
}

function readState(binding: Binding, state: TikTokOAuthState) {
  if (!state) return null;
  const { memberId, mode, keyGeneration, stateHash, browserNonceHash, callbackUri, expiresAt, consumedAt } = state;
  if (memberId !== binding.memberId || mode !== binding.mode || keyGeneration !== binding.keyGeneration ||
      callbackUri !== TIKTOK_CALLBACK_URI || consumedAt !== null || !positiveInteger(expiresAt) ||
      typeof stateHash !== "string" || !DIGEST.test(stateHash) || typeof browserNonceHash !== "string" ||
      !DIGEST.test(browserNonceHash)) return null;
  return { stateHash, browserNonceHash, expiresAt };
}

function readSealed(binding: Binding, response: Record<string, unknown>): SealedValues | null {
  if (Object.keys(response).length !== EXCHANGE_FIELDS.length || !EXCHANGE_FIELDS.every((field) => Object.hasOwn(response, field))) {
    return null;
  }
  const { memberId, mode, keyGeneration, accountId, expectedRevision, accessBox, refreshBox, scopes,
    accessExpiresAtMs, refreshExpiresAtMs } = response;
  if (memberId !== binding.memberId || mode !== binding.mode || keyGeneration !== binding.keyGeneration ||
      accountId !== binding.accountId || expectedRevision !== binding.expectedRevision ||
      typeof accessBox !== "string" || !FIXTURE_BOX.test(accessBox) ||
      typeof refreshBox !== "string" || !FIXTURE_BOX.test(refreshBox) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs) ||
      !Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) return null;

  return {
    p_access_box: accessBox, p_refresh_box: refreshBox, p_scopes: TIKTOK_SCOPES,
    p_access_expires_at_ms: accessExpiresAtMs, p_refresh_expires_at_ms: refreshExpiresAtMs,
  };
}

/** Create one store per verified request. A receipt never crosses the store's result boundary. */
export function createTikTokConnectionStore(scope: Binding, database: TikTokConnectionTransport) {
  const binding = readBinding(scope);
  const kind = database?.kind;
  const call = database?.call;
  let attempted = false;

  async function complete(state: TikTokOAuthState, exchange: Exchange): Promise<ConnectionResult> {
    if (attempted) return { ok: false, reason: "already_attempted" };
    attempted = true;
    if (!binding || typeof call !== "function" || typeof exchange !== "function" ||
        (kind !== "postgrest" && kind !== "direct-sql")) return { ok: false, reason: "invalid" };

    try {
      const verified = readState(binding, state);
      if (!verified) return { ok: false, reason: "invalid" };
      const common = {
        p_user_id: binding.memberId, p_environment: binding.mode, p_app_generation: binding.keyGeneration,
        p_state_hash: verified.stateHash, p_account_id: binding.accountId, p_expected_revision: binding.expectedRevision,
      };
      const receipt = randomBytes(32).toString("base64url");
      const consumed = committedBoolean(await call("consume_with_receipt", {
        ...common,
        p_browser_nonce_hash: verified.browserNonceHash, p_callback_uri: TIKTOK_CALLBACK_URI,
        p_expected_expiry_ms: verified.expiresAt, p_receipt_hash: createHash("sha256").update(receipt).digest("hex"),
      }), kind);
      if (consumed !== true) return { ok: false, reason: consumed === false ? "rejected" : "unconfirmed" };

      const exchanged = await exchange({ ...binding });
      if (!isRecord(exchanged) || !Object.hasOwn(exchanged, "kind") || exchanged.kind !== "confirmed") {
        return { ok: false, reason: "unconfirmed" };
      }
      const boxes = readSealed(binding, exchanged);
      if (!boxes) return { ok: false, reason: "invalid" };

      const saved = committedBoolean(await call("save_connection", { ...common, ...boxes, p_receipt: receipt }), kind);
      if (saved === true) return { ok: true };
      return { ok: false, reason: saved === false ? "rejected" : "unconfirmed" };
    } catch {
      return { ok: false, reason: "exception" };
    }
  }

  return { complete };
}
