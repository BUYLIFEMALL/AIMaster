import "server-only";
import { createHash } from "node:crypto";
import { resolveTikTokMode, TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, type TikTokMode } from "./config";
import { createTikTokFirstLinkTokenConnectionStore, type TikTokFirstLinkTransport } from "./firstLinkTokenConnectionStore";
import { createTikTokFirstLinkTokenEnvelopes } from "./firstLinkTokenEnvelopes";
import { prepareTikTokOAuth, validateTikTokOAuthCallback, type TikTokOAuthState } from "./oauth";

type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type Binding = MemberScope & Readonly<{
  appScope: string;
  keyGeneration: number;
  approvalGeneration: number;
  expectedRevision: number;
  subject: Uint8Array | null;
}>;
type AppContext = Readonly<{ binding: Binding; clientKey: string }>;
type StateLookup = MemberScope & Readonly<{ stateHash: string }>;
type StateOperation = "issue" | "consumeDenied";
type FirstLinkStore = ReturnType<typeof createTikTokFirstLinkTokenConnectionStore>;
type StoreCallbacks = Parameters<FirstLinkStore["complete"]>[1];
type ExchangeContext = Parameters<StoreCallbacks["exchange"]>[0];
type StartRuntime = NonNullable<Parameters<typeof prepareTikTokOAuth>[1]>;
type CallbackOutcome = "invalid" | "denied" | "scope_rejected" | "failed" | "exchanged";

type Dependencies = Readonly<{
  env?: StartRuntime["env"];
  now?: StartRuntime["now"];
  entropy?: StartRuntime["entropy"];
  tokenKeys: unknown;
  transport: TikTokFirstLinkTransport;
  // Resolve the verified server session. The request is available for session lookup only.
  checkAccess: (request: Request) => PromiseLike<{ allowed: true; memberId: string } | { allowed: false } | null>;
  loadContext: (scope: MemberScope) => PromiseLike<AppContext | null>;
  // Read pending state with its issued authority only while that authority is current.
  // Consumed, invalidated, or superseded authority returns null.
  loadPendingState: (lookup: StateLookup) => PromiseLike<{ state: TikTokOAuthState; binding: Binding } | null>;
  // The injected fixture atomically verifies binding and applies the named state operation.
  // consumeDenied uses ordinary consumption without a receipt or a provider call.
  writeState: (operation: StateOperation, input: Readonly<{ binding: Binding; state: TikTokOAuthState }>) => PromiseLike<unknown>;
  exchangeCode: (input: Readonly<{ code: string; clientKey: string; redirectUri: typeof TIKTOK_CALLBACK_URI; context: ExchangeContext }>) => PromiseLike<unknown>;
}>;

const START_URI = `${TIKTOK_SANDBOX_ORIGIN}/api/tiktok/start`;
// Guidance only (Master msg_dad23904079a): one fixed same-origin address per allowed result value.
// Nothing from the request (state, code, scopes, extra parameters) or the provider is copied here, and the
// page must decide the connection status from server state, never from this query value.
const RESULT_LOCATION: Readonly<Record<CallbackOutcome, string>> = Object.freeze({
  exchanged: `${TIKTOK_SANDBOX_ORIGIN}/?tiktok=connected`,
  denied: `${TIKTOK_SANDBOX_ORIGIN}/?tiktok=cancelled`,
  scope_rejected: `${TIKTOK_SANDBOX_ORIGIN}/?tiktok=scope_rejected`,
  invalid: `${TIKTOK_SANDBOX_ORIGIN}/?tiktok=invalid`,
  failed: `${TIKTOK_SANDBOX_ORIGIN}/?tiktok=failed`,
});
const SAFE_HEADERS = Object.freeze({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
const COOKIE_FLAGS = "Path=/; Secure; HttpOnly; SameSite=Lax";
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const CLIENT_KEY = /^[\x21-\x7e]{1,300}$/;
const SESSION_ID = /^[A-Za-z0-9:_-]{1,128}$/;
const ACK_FIELDS = ["data", "error", "completion", "operation", "stateHash", "statementSessionId", "commitSessionId", "commitTag"] as const;
const MAX_IDENTITY_BYTES = 1024;

const cookieName = (stateHash: string) => `__Host-aif-tiktok-first-link-${stateHash}`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readBinding(value: unknown, scope: MemberScope): Binding | null {
  if (!isRecord(value)) return null;
  const { memberId, mode, appScope, keyGeneration, approvalGeneration, expectedRevision, subject } = value;
  if (memberId !== scope.memberId || mode !== scope.mode || !positiveInteger(keyGeneration) || !positiveInteger(approvalGeneration) ||
      typeof expectedRevision !== "number" || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER ||
      typeof appScope !== "string" || appScope.length === 0 || appScope.length > MAX_IDENTITY_BYTES || appScope.includes("\0")) return null;
  const appBytes = Buffer.from(appScope, "utf8");
  if (appBytes.length > MAX_IDENTITY_BYTES || appBytes.toString("utf8") !== appScope) return null;
  if (expectedRevision === 0 ? subject !== null : !(subject instanceof Uint8Array) ||
      subject.byteLength === 0 || subject.byteLength > MAX_IDENTITY_BYTES) return null;
  return { memberId, mode, appScope, keyGeneration, approvalGeneration, expectedRevision,
    subject: subject instanceof Uint8Array ? Buffer.from(subject) : null };
}

function sameBinding(previous: Binding, current: Binding): boolean {
  return previous.memberId === current.memberId && previous.mode === current.mode && previous.appScope === current.appScope &&
    previous.keyGeneration === current.keyGeneration && previous.approvalGeneration === current.approvalGeneration &&
    previous.expectedRevision === current.expectedRevision && (previous.subject === null ? current.subject === null :
      current.subject !== null && Buffer.from(previous.subject).equals(current.subject));
}

function committed(result: unknown, operation: StateOperation, stateHash: string): boolean {
  if (!isRecord(result) || Reflect.ownKeys(result).length !== ACK_FIELDS.length || !ACK_FIELDS.every((field) => Object.hasOwn(result, field))) return false;
  const { statementSessionId, commitSessionId } = result;
  return result.data === true && result.error === null && result.completion === "committed" &&
    result.operation === operation && result.stateHash === stateHash && result.commitTag === "COMMIT" &&
    typeof statementSessionId === "string" && SESSION_ID.test(statementSessionId) && commitSessionId === statementSessionId;
}

function callbackCookie(url: string): string | null {
  // Request.url is the URL delivered by the host. WHATWG parsing can already have normalized it.
  const queryStart = url.indexOf("?");
  if (queryStart < 0 || url.slice(0, queryStart) !== TIKTOK_CALLBACK_URI || url.includes("#")) return null;
  const states = new URLSearchParams(url.slice(queryStart + 1)).getAll("state");
  if (states.length !== 1 || !OPAQUE_TOKEN.test(states[0])) return null;
  return cookieName(createHash("sha256").update(states[0]).digest("hex"));
}

function browserNonce(header: string | null, name: string): string | null {
  if (!header || header.includes(",")) return null;
  let value: string | null = null;
  for (const field of header.split(";")) {
    const entry = field.trim();
    const equals = entry.indexOf("=");
    const key = equals < 0 ? entry : entry.slice(0, equals).trim();
    if (key !== name) continue;
    if (equals < 0 || value !== null) return null;
    value = entry.slice(equals + 1);
  }
  return value && OPAQUE_TOKEN.test(value) ? value : null;
}

function respond(status: number, headers?: Record<string, string>): Response {
  return new Response(null, { status, headers: { ...SAFE_HEADERS, ...headers } });
}

function callbackResult(outcome: CallbackOutcome, expiredCookie?: string) {
  const headers: Record<string, string> = { Location: RESULT_LOCATION[outcome] ?? RESULT_LOCATION.failed };
  if (expiredCookie) headers["Set-Cookie"] = `${expiredCookie}=; ${COOKIE_FLAGS}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  // `outcome` belongs to the server fixture. Only `response` represents the HTTP result.
  return { outcome, response: respond(303, headers) } as const;
}

/** In-memory Sandbox HTTP composition with injected server authorities. It does not register routes. */
export function createTikTokFirstLinkOAuthHttp(deps: Dependencies) {
  const env = deps.env ?? {};
  const now = deps.now ?? Date.now;
  const transport = deps.transport?.kind === "direct-sql" && typeof deps.transport.call === "function"
    ? { kind: "direct-sql", call: deps.transport.call } as const : null;
  const ready = transport !== null && createTikTokFirstLinkTokenEnvelopes(deps.tokenKeys) !== null;

  async function current(request: Request): Promise<AppContext | null> {
    if (!ready || env.AIF_TIKTOK_MODE !== "sandbox") return null;
    const access = await deps.checkAccess(request);
    if (access?.allowed !== true || typeof access.memberId !== "string") return null;
    const mode = resolveTikTokMode(access.memberId, env);
    if (!mode) return null;
    const scope = { memberId: access.memberId, mode };
    const context = await deps.loadContext({ ...scope });
    if (!context || resolveTikTokMode(scope.memberId, env) !== mode) return null;
    const { clientKey, binding: activeBinding } = context;
    if (typeof clientKey !== "string" || !CLIENT_KEY.test(clientKey)) return null;
    const binding = readBinding(activeBinding, scope);
    return binding ? { clientKey, binding } : null;
  }

  async function recheck(request: Request, previous: AppContext): Promise<AppContext | null> {
    const next = await current(request);
    return next && previous.clientKey === next.clientKey && sameBinding(previous.binding, next.binding) ? next : null;
  }

  async function writeConfirmed(operation: StateOperation, binding: Binding, state: TikTokOAuthState): Promise<boolean> {
    const subject = binding.subject === null ? null : Buffer.from(binding.subject);
    const reply = await deps.writeState(operation, { binding: { ...binding, subject }, state: { ...state } });
    return committed(reply, operation, state.stateHash);
  }

  async function start(request: Request): Promise<Response> {
    if (request.method !== "POST") return respond(405, { Allow: "POST" });
    if (request.url !== START_URI) return respond(404);
    const origin = request.headers.get("Origin");
    if (origin !== TIKTOK_SANDBOX_ORIGIN) return respond(403);

    try {
      const context = await current(request);
      if (!context) return respond(403);
      const startedAt = now();
      if (!positiveInteger(startedAt)) return respond(403);
      const binding = context.binding;
      const challenge = prepareTikTokOAuth({ memberId: binding.memberId, keyGeneration: binding.keyGeneration,
        requestOrigin: origin, clientKey: context.clientKey }, { env, entropy: deps.entropy, now: () => startedAt });
      if (!challenge || !(await writeConfirmed("issue", binding, challenge.record)) ||
          !(await recheck(request, context))) return respond(403);

      // A later issue can invalidate this tab after its own commit but before its ACK arrives.
      const { record } = challenge;
      const pending = await deps.loadPendingState({ memberId: binding.memberId, mode: binding.mode, stateHash: record.stateHash });
      const issued = readBinding(pending?.binding, binding);
      const live = pending?.state;
      if (!issued || !sameBinding(binding, issued) || !live || live.memberId !== record.memberId || live.mode !== record.mode ||
          live.keyGeneration !== record.keyGeneration || live.stateHash !== record.stateHash || live.browserNonceHash !== record.browserNonceHash ||
          live.callbackUri !== record.callbackUri || live.expiresAt !== record.expiresAt || live.consumedAt !== null ||
          resolveTikTokMode(binding.memberId, env) !== binding.mode) return respond(403);

      const checkedAt = now();
      const maxAge = Math.floor((record.expiresAt - Math.max(startedAt, checkedAt)) / 1000);
      if (!positiveInteger(checkedAt) || maxAge < 1) return respond(403);
      return respond(303, { Location: challenge.authorizeUrl,
        "Set-Cookie": `${cookieName(challenge.record.stateHash)}=${challenge.browserNonce}; ${COOKIE_FLAGS}; Max-Age=${maxAge}` });
    } catch {
      return respond(403);
    }
  }

  async function callback(request: Request) {
    if (request.method !== "GET") return { outcome: "invalid", response: respond(405, { Allow: "GET" }) } as const;
    let expiredCookie: string | undefined;
    try {
      const name = callbackCookie(request.url);
      const nonce = name && browserNonce(request.headers.get("Cookie"), name);
      if (!name || !nonce || !transport) return callbackResult("invalid");
      const context = await current(request);
      if (!context) return callbackResult("invalid");
      const binding = context.binding;
      const verdict = await validateTikTokOAuthCallback({ memberId: binding.memberId, keyGeneration: binding.keyGeneration,
        requestUrl: request.url, browserNonce: nonce }, { env, now, async loadState(lookup) {
          const pending = await deps.loadPendingState({ ...lookup });
          const issued = readBinding(pending?.binding, lookup);
          return pending && issued && sameBinding(binding, issued) ? pending.state : null;
        } });
      if (verdict.kind !== "match") return callbackResult("invalid");

      const { expected, outcome } = verdict;
      if (outcome.kind !== "code") {
        if (!(await recheck(request, context))) return callbackResult("failed");
        const checkedAt = now();
        if (!positiveInteger(checkedAt) || checkedAt >= expected.expiresAt ||
            !(await writeConfirmed("consumeDenied", binding, expected))) return callbackResult("failed");
        return callbackResult(outcome.kind, name);
      }

      const store = createTikTokFirstLinkTokenConnectionStore(binding, transport, { tokenKeys: deps.tokenKeys, now });
      const result = await store.complete(expected, {
        onConsumed() { expiredCookie = name; },
        async checkCurrent() {
          const active = await recheck(request, context);
          return active ? { allowed: true, binding: active.binding } : null;
        },
        exchange: (input) => deps.exchangeCode({ context: input, code: outcome.code, clientKey: context.clientKey, redirectUri: TIKTOK_CALLBACK_URI }),
      });
      return callbackResult(result.ok ? "exchanged" : result.reason === "scope_rejected" ? "scope_rejected" : "failed", expiredCookie);
    } catch {
      return callbackResult("failed", expiredCookie);
    }
  }

  return { start, callback };
}
