import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { resolveTikTokMode, TIKTOK_AUTHORIZE_URL, TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_SCOPES, type TikTokMode } from "./config";

const TOKEN_BYTES = 32;
const STATE_TTL_MS = 10 * 60 * 1000;
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;
const CLIENT_KEY = /^[\x21-\x7e]{1,300}$/;
const AUTH_CODE = /^[\x21-\x7e]{1,4096}$/;

type Runtime = {
  env?: Parameters<typeof resolveTikTokMode>[1];
  now?: () => number;
};

type MemberBinding = Readonly<{ memberId: string; keyGeneration: number }>;
type StateLookup = Readonly<{ memberId: string; mode: TikTokMode; stateHash: string }>;

export type TikTokOAuthState = Readonly<StateLookup & {
  keyGeneration: number;
  callbackUri: string;
  browserNonceHash: string;
  expiresAt: number;
  consumedAt: number | null;
}>;

type StartInput = MemberBinding & { clientKey: string; requestOrigin: string | null };
type StartDeps = Runtime & { entropy?: (size: number) => Uint8Array };
type OAuthStart = { authorizeUrl: string; browserNonce: string; record: TikTokOAuthState };
type CallbackInput = MemberBinding & { requestUrl: string; browserNonce: string | null };
type CallbackDeps = Runtime & { loadState: (lookup: StateLookup) => Promise<TikTokOAuthState | null> };

type CallbackOutcome = { kind: "code"; code: string } | { kind: "denied" } | { kind: "scope_rejected" };
type CallbackVerdict =
  | { kind: "invalid" }
  | { kind: "match"; expected: TikTokOAuthState; outcome: CallbackOutcome };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function drawToken(entropy: (size: number) => Uint8Array): string {
  const bytes = entropy(TOKEN_BYTES);
  if (bytes.byteLength !== TOKEN_BYTES) throw new Error("Invalid TikTok OAuth entropy length");
  return Buffer.from(bytes).toString("base64url");
}

function validGeneration(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

/** Also check the actual token response scope before saving a connection. */
export function hasExactTikTokScopes(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const scopes = value.split(",").map((scope) => scope.trim());
  return scopes.length === TIKTOK_SCOPES.length && TIKTOK_SCOPES.every((scope) => scopes.includes(scope));
}

/** The route must verify the AIMaster session and load the member's app before calling. */
export function prepareTikTokOAuth(input: StartInput, deps: StartDeps = {}): OAuthStart | null {
  const mode = resolveTikTokMode(input.memberId, deps.env);
  if (!mode || input.requestOrigin !== TIKTOK_SANDBOX_ORIGIN || !validGeneration(input.keyGeneration) ||
      typeof input.clientKey !== "string" || !CLIENT_KEY.test(input.clientKey)) {
    return null;
  }

  const expiresAt = (deps.now ?? Date.now)() + STATE_TTL_MS;
  if (!Number.isSafeInteger(expiresAt)) return null;

  const entropy = deps.entropy ?? randomBytes;
  const state = drawToken(entropy);
  const browserNonce = drawToken(entropy);
  if (state === browserNonce) throw new Error("TikTok OAuth entropy repeated");

  const authorize = new URL(TIKTOK_AUTHORIZE_URL);
  authorize.search = new URLSearchParams({
    client_key: input.clientKey,
    response_type: "code",
    scope: TIKTOK_SCOPES.join(","),
    redirect_uri: TIKTOK_CALLBACK_URI,
    state,
  }).toString();

  return {
    authorizeUrl: authorize.href,
    browserNonce,
    record: {
      memberId: input.memberId,
      mode,
      keyGeneration: input.keyGeneration,
      callbackUri: TIKTOK_CALLBACK_URI,
      stateHash: hashToken(state),
      browserNonceHash: hashToken(browserNonce),
      expiresAt,
      consumedAt: null,
    },
  };
}

function parseCallback(requestUrl: string): { state: string; outcome: CallbackOutcome } | null {
  // Compare the original URI before parsing so URL canonicalization cannot widen the allowlist.
  const queryStart = requestUrl.indexOf("?");
  if (queryStart < 0 || requestUrl.slice(0, queryStart) !== TIKTOK_CALLBACK_URI || requestUrl.includes("#")) {
    return null;
  }

  const params = new URLSearchParams(requestUrl.slice(queryStart + 1));
  const state = params.get("state");
  if (!state || !OPAQUE_TOKEN.test(state) || ["state", "code", "error", "scopes"].some((name) => params.getAll(name).length > 1)) {
    return null;
  }

  const code = params.get("code");
  const error = params.get("error");
  if (error !== null) return error && code === null ? { state, outcome: { kind: "denied" } } : null;
  if (!code || !AUTH_CODE.test(code)) return null;

  const scopes = params.get("scopes");
  return scopes !== null && !hasExactTikTokScopes(scopes)
    ? { state, outcome: { kind: "scope_rejected" } }
    : { state, outcome: { kind: "code", code } };
}

/**
 * A match is read-only. The route must atomically consume the expected row with
 * consumedAt still null, expiresAt still in the future, and the app generation
 * still current. Only the affected row's winner may exchange the code.
 */
export async function validateTikTokOAuthCallback(input: CallbackInput, deps: CallbackDeps): Promise<CallbackVerdict> {
  const mode = resolveTikTokMode(input.memberId, deps.env);
  if (!mode || !validGeneration(input.keyGeneration) || typeof input.browserNonce !== "string" || !OPAQUE_TOKEN.test(input.browserNonce)) {
    return { kind: "invalid" };
  }

  const callback = parseCallback(input.requestUrl);
  if (!callback) return { kind: "invalid" };

  const lookup = { memberId: input.memberId, mode, stateHash: hashToken(callback.state) };
  const row = await deps.loadState(lookup);
  const now = (deps.now ?? Date.now)();
  if (!row || row.memberId !== lookup.memberId || row.mode !== lookup.mode || row.stateHash !== lookup.stateHash ||
      row.keyGeneration !== input.keyGeneration || row.callbackUri !== TIKTOK_CALLBACK_URI || row.consumedAt !== null ||
      !Number.isSafeInteger(now) || !Number.isSafeInteger(row.expiresAt) || row.expiresAt <= now ||
      typeof row.browserNonceHash !== "string" || !SHA256_HEX.test(row.browserNonceHash)) {
    return { kind: "invalid" };
  }

  const browserNonceHash = hashToken(input.browserNonce);
  if (!timingSafeEqual(Buffer.from(row.browserNonceHash, "hex"), Buffer.from(browserNonceHash, "hex"))) {
    return { kind: "invalid" };
  }

  return {
    kind: "match",
    expected: {
      ...lookup,
      keyGeneration: input.keyGeneration,
      callbackUri: TIKTOK_CALLBACK_URI,
      browserNonceHash,
      expiresAt: row.expiresAt,
      consumedAt: null,
    },
    outcome: callback.outcome,
  };
}
