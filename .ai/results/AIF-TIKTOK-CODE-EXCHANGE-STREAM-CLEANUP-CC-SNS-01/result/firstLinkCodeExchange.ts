import "server-only";
import { TIKTOK_CALLBACK_URI, type TikTokMode } from "./config";

// Server-only authorization-code exchange candidate for createTikTokFirstLinkOAuthHttp's exchangeCode
// (Master msg_c9ca578990e2). Contract source: developers.tiktok.com/docs/en/oauth-get-a-user-access-token
// ("Last updated November 5, 2026"): POST, application/x-www-form-urlencoded, fields client_key, client_secret,
// code (URL-decoded), grant_type=authorization_code, redirect_uri; success fields access_token, expires_in (s),
// refresh_token, refresh_expires_in (s), open_id, scope (comma-separated), token_type "Bearer".
// The result follows the first-link store's exchange contract. Anything else is { kind: "unconfirmed" }.
// One request per call, never repeated; only the injected sender is used; nothing is logged.

export const TIKTOK_TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";

type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type AppPair = Readonly<{ keyGeneration: number; clientKey: string; clientSecret: string }>;
type ExchangeContext = Readonly<{
  memberId: string; mode: TikTokMode; keyGeneration: number; appScope: string;
  approvalGeneration: number; expectedRevision: number; stateHash: string;
}>;
type ExchangeInput = Readonly<{ code: string; clientKey: string; redirectUri: string; context: ExchangeContext }>;
type Sender = (url: string, init: RequestInit) => PromiseLike<Response>;

type Dependencies = Readonly<{
  fetch: Sender;
  now: () => number;
  // Same member and expected generation as the verified context; the server opens the secret here only.
  loadAppPair: (scope: MemberScope, expectedGeneration: number) => PromiseLike<AppPair | null>;
  timeoutMs?: number;
}>;

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const STATE_HASH = /^[0-9a-f]{64}$/;
const CLIENT_KEY = /^[\x21-\x7e]{1,300}$/;
const TOKEN = /^[\x21-\x7e]{1,4096}$/;
const BOX_PREFIX = /^(?:fixture-box|token-box|box):/;
const MAX_IDENTITY_BYTES = 1024;
const MAX_CODE_LENGTH = 2048;
const MAX_BODY_BYTES = 65_536;
const MAX_ACCESS_SECONDS = 86_400;
const MAX_REFRESH_SECONDS = 31_536_000;
const DEFAULT_TIMEOUT_MS = 5_000;
const UNCONFIRMED = Object.freeze({ kind: "unconfirmed" as const });
const TIMED_OUT = Symbol("timed out");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function identityBytes(value: unknown): Buffer | null {
  if (typeof value !== "string" || value.length === 0 || value.includes("\0")) return null;
  const bytes = Buffer.from(value, "utf8");
  return bytes.length <= MAX_IDENTITY_BYTES && bytes.toString("utf8") === value ? bytes : null;
}

function readContext(value: unknown): ExchangeContext | null {
  if (!isRecord(value)) return null;
  const { memberId, mode, keyGeneration, appScope, approvalGeneration, expectedRevision, stateHash } = value;
  if (typeof memberId !== "string" || !MEMBER_ID.test(memberId) || mode !== "sandbox" || !positiveInteger(keyGeneration) ||
      !positiveInteger(approvalGeneration) || typeof expectedRevision !== "number" || !Number.isSafeInteger(expectedRevision) ||
      expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER || !identityBytes(appScope) ||
      typeof stateHash !== "string" || !STATE_HASH.test(stateHash)) return null;
  return { memberId, mode, keyGeneration, appScope: appScope as string, approvalGeneration, expectedRevision, stateHash };
}

function token(value: unknown): string | null {
  return typeof value === "string" && TOKEN.test(value) && !BOX_PREFIX.test(value) ? value : null;
}

// Best-effort release of a body this module will not use. A cancel that throws or rejects is ignored, so it can
// never change the result or surface as an unhandled rejection.
function quietly(cancel: () => PromiseLike<unknown> | undefined): void {
  try {
    Promise.resolve(cancel()).catch(() => undefined);
  } catch {
    // Nothing to release.
  }
}

function discard(response: Response): void {
  quietly(() => response.body?.cancel());
}

// Reads at most MAX_BODY_BYTES from the stream, whatever length the response declares, and cancels the reader on
// overflow, on a read error and when the request is aborted. Invalid UTF-8 is rejected by the fatal decoder.
async function readCappedText(response: Response, signal: AbortSignal): Promise<string | null> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const stop = () => quietly(() => reader.cancel());
  signal.addEventListener("abort", stop, { once: true });
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      if (signal.aborted) { stop(); return null; }
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) { stop(); return null; }
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) { stop(); return null; }
      chunks.push(value);
    }
  } catch {
    stop();
    return null;
  } finally {
    signal.removeEventListener("abort", stop);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function readBody(response: unknown, signal: AbortSignal): Promise<Record<string, unknown> | null> {
  if (!(response instanceof Response)) return null;
  // A response that arrives after the deadline, or fails the header checks, is never read; its body is released.
  if (signal.aborted || response.status !== 200 || response.redirected ||
      (response.url !== "" && response.url !== TIKTOK_TOKEN_URL) ||
      !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) {
    discard(response);
    return null;
  }
  const text = await readCappedText(response, signal);
  if (text === null) return null;
  const body: unknown = JSON.parse(text);
  return isRecord(body) && !Object.hasOwn(body, "error") ? body : null;
}

/** Returns the adapter's exchangeCode. Construct with the server's own sender, clock and credential reader. */
export function createTikTokFirstLinkCodeExchange(deps: Dependencies) {
  const send = typeof deps?.fetch === "function" ? deps.fetch : null;
  const now = typeof deps?.now === "function" ? deps.now : null;
  const loadAppPair = typeof deps?.loadAppPair === "function" ? deps.loadAppPair : null;
  const timeoutMs = positiveInteger(deps?.timeoutMs) ? deps.timeoutMs : DEFAULT_TIMEOUT_MS;

  return async function exchangeCode(input: ExchangeInput) {
    if (!send || !now || !loadAppPair || !isRecord(input) || input.redirectUri !== TIKTOK_CALLBACK_URI) return UNCONFIRMED;
    const context = readContext(input.context);
    const { code, clientKey } = input;
    if (!context || typeof code !== "string" || code.length === 0 || code.length > MAX_CODE_LENGTH ||
        typeof clientKey !== "string" || !CLIENT_KEY.test(clientKey)) return UNCONFIRMED;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    try {
      const pair = await loadAppPair({ memberId: context.memberId, mode: context.mode }, context.keyGeneration);
      if (!pair || pair.keyGeneration !== context.keyGeneration || pair.clientKey !== clientKey ||
          typeof pair.clientSecret !== "string" || pair.clientSecret.length === 0) return UNCONFIRMED;
      const form = new URLSearchParams({
        client_key: clientKey, client_secret: pair.clientSecret, code, grant_type: "authorization_code", redirect_uri: TIKTOK_CALLBACK_URI,
      });

      const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
        timer = setTimeout(() => { controller.abort(); resolve(TIMED_OUT); }, timeoutMs);
      });
      const exchange = (async () => readBody(await send(TIKTOK_TOKEN_URL, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
        body: form.toString(), redirect: "error", cache: "no-store", signal: controller.signal,
      }), controller.signal))();
      exchange.catch(() => undefined);
      const body = await Promise.race([exchange, timeout]);
      if (body === TIMED_OUT || body === null) return UNCONFIRMED;

      const checkedAt = now();
      const accessToken = token(body.access_token);
      const refreshToken = token(body.refresh_token);
      const subject = identityBytes(body.open_id);
      const { expires_in: accessSeconds, refresh_expires_in: refreshSeconds, scope } = body;
      if (!positiveInteger(checkedAt) || body.token_type !== "Bearer" || !accessToken || !refreshToken || !subject ||
          typeof scope !== "string" || scope.length === 0 || !positiveInteger(accessSeconds) || accessSeconds > MAX_ACCESS_SECONDS ||
          !positiveInteger(refreshSeconds) || refreshSeconds > MAX_REFRESH_SECONDS || refreshSeconds < accessSeconds) return UNCONFIRMED;
      const accessExpiresAtMs = checkedAt + accessSeconds * 1000;
      const refreshExpiresAtMs = checkedAt + refreshSeconds * 1000;
      if (!Number.isSafeInteger(refreshExpiresAtMs)) return UNCONFIRMED;

      return {
        kind: "confirmed" as const, ...context, subject, accessToken, refreshToken,
        scopes: scope.split(","), accessExpiresAtMs, refreshExpiresAtMs,
      };
    } catch {
      return UNCONFIRMED;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  };
}
