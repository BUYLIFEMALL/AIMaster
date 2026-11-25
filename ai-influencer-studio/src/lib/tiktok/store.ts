import "server-only";
import { TIKTOK_CALLBACK_URI } from "./config";
import type { TikTokOAuthState, validateTikTokOAuthCallback } from "./oauth";

type LoadState = Parameters<typeof validateTikTokOAuthCallback>[1]["loadState"];
type StateLookup = Parameters<LoadState>[0];
type MemberScope = Pick<StateLookup, "memberId" | "mode">;

type LookupArgs = {
  p_user_id: StateLookup["memberId"];
  p_environment: StateLookup["mode"];
  p_state_hash: StateLookup["stateHash"];
};
type WriteArgs = LookupArgs & {
  p_app_generation: number;
  p_browser_nonce_hash: string;
  p_callback_uri: string;
};
type RpcArguments = {
  aif_tiktok_get_pending_oauth_state: LookupArgs;
  aif_tiktok_issue_oauth_state: WriteArgs & { p_expires_at_ms: number };
  aif_tiktok_consume_oauth_state: WriteArgs & { p_expected_expiry_ms: number };
};
type WriteRpc = "aif_tiktok_issue_oauth_state" | "aif_tiktok_consume_oauth_state";

export type TikTokOAuthRpc = <Name extends keyof RpcArguments>(name: Name, args: RpcArguments[Name]) => PromiseLike<unknown>;
export type TikTokOAuthWriteResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "rejected" | "unconfirmed" | "exception" };

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const DECIMAL_INTEGER = /^[1-9][0-9]{0,15}$/;
const LOOKUP_FIELDS = ["app_generation", "callback_uri", "browser_nonce_hash", "expires_at_ms"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rpcData(response: unknown): unknown {
  if (!isRecord(response) || !Object.hasOwn(response, "error") || !Object.hasOwn(response, "data") || response.error !== null) {
    return undefined;
  }
  if (Object.hasOwn(response, "status")) {
    const status = response.status;
    if (typeof status !== "number" || !Number.isInteger(status) || status < 200 || status >= 300) return undefined;
  }
  return response.data;
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readPositiveInteger(value: unknown): number | null {
  const parsed = typeof value === "string" && DECIMAL_INTEGER.test(value) ? Number(value) : value;
  return isPositiveSafeInteger(parsed) ? parsed : null;
}

function isDigest(value: unknown): value is string {
  return typeof value === "string" && SHA256.test(value);
}

function readState(data: unknown, identity: StateLookup): TikTokOAuthState | null {
  if (!Array.isArray(data) || data.length !== 1) return null;

  const row: unknown = data[0];
  if (!isRecord(row) || Object.keys(row).length !== LOOKUP_FIELDS.length || !LOOKUP_FIELDS.every((key) => Object.hasOwn(row, key))) {
    return null;
  }

  const keyGeneration = readPositiveInteger(row.app_generation);
  const expiresAt = readPositiveInteger(row.expires_at_ms);
  if (keyGeneration === null || expiresAt === null || row.callback_uri !== TIKTOK_CALLBACK_URI || !isDigest(row.browser_nonce_hash)) {
    return null;
  }

  return {
    ...identity,
    keyGeneration,
    callbackUri: TIKTOK_CALLBACK_URI,
    browserNonceHash: row.browser_nonce_hash,
    expiresAt,
    consumedAt: null,
  };
}

/** Bind to the member and mode established by the server, never a request body. */
export function createTikTokOAuthStore(scope: MemberScope, rpc: TikTokOAuthRpc) {
  const { memberId, mode } = scope;
  const validScope = typeof memberId === "string" && MEMBER_ID.test(memberId) && mode === "sandbox";

  function lookupArgs(input: StateLookup): LookupArgs | null {
    if (!validScope || input?.memberId !== memberId || input.mode !== mode || !isDigest(input.stateHash)) return null;
    return { p_user_id: memberId, p_environment: mode, p_state_hash: input.stateHash };
  }

  function writeArgs(state: TikTokOAuthState): WriteArgs | null {
    const identity = lookupArgs(state);
    if (!identity || !isPositiveSafeInteger(state.keyGeneration) || !isPositiveSafeInteger(state.expiresAt) ||
        state.consumedAt !== null || state.callbackUri !== TIKTOK_CALLBACK_URI || !isDigest(state.browserNonceHash)) {
      return null;
    }
    return {
      ...identity,
      p_app_generation: state.keyGeneration,
      p_browser_nonce_hash: state.browserNonceHash,
      p_callback_uri: TIKTOK_CALLBACK_URI,
    };
  }

  async function write<Name extends WriteRpc>(name: Name, args: RpcArguments[Name]): Promise<TikTokOAuthWriteResult> {
    try {
      const data = rpcData(await rpc(name, args));
      if (data === true) return { ok: true };
      if (data === false) return { ok: false, reason: "rejected" };
      return { ok: false, reason: "unconfirmed" };
    } catch {
      return { ok: false, reason: "exception" };
    }
  }

  const loadState: LoadState = async (lookup) => {
    const args = lookupArgs(lookup);
    if (!args) return null;
    const identity = { memberId, mode, stateHash: args.p_state_hash };
    try {
      return readState(rpcData(await rpc("aif_tiktok_get_pending_oauth_state", args)), identity);
    } catch {
      return null;
    }
  };

  async function issueState(state: TikTokOAuthState): Promise<TikTokOAuthWriteResult> {
    const args = writeArgs(state);
    if (!args) return { ok: false, reason: "invalid" };
    return write("aif_tiktok_issue_oauth_state", { ...args, p_expires_at_ms: state.expiresAt });
  }

  async function consumeState(state: TikTokOAuthState): Promise<TikTokOAuthWriteResult> {
    const args = writeArgs(state);
    if (!args) return { ok: false, reason: "invalid" };
    return write("aif_tiktok_consume_oauth_state", { ...args, p_expected_expiry_ms: state.expiresAt });
  }

  return { loadState, issueState, consumeState };
}
