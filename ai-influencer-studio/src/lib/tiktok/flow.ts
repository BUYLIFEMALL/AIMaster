import "server-only";
import { createHash } from "node:crypto";
import { resolveTikTokMode, TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_SCOPES, type TikTokMode } from "./config";
import { createTikTokConnectionStore, type TikTokConnectionTransport } from "./connectionStore";
import { prepareTikTokOAuth, validateTikTokOAuthCallback, type TikTokOAuthState } from "./oauth";
import type { createTikTokOAuthStore, TikTokOAuthWriteResult } from "./store";
import type { createTikTokCredentialStore } from "./credentialStore";
import type { createTikTokTokenConnectionStore, TikTokTokenConnectionBinding, TikTokTokenConnectionTransport } from "./tokenConnectionStore";

type StartRuntime = NonNullable<Parameters<typeof prepareTikTokOAuth>[1]>;
type Scope = Readonly<{ memberId: string; mode: TikTokMode }>;
type VerifiedAccess = Readonly<{ allowed: true; memberId: string } | { allowed: false }>;
type CredentialStore = Pick<ReturnType<typeof createTikTokCredentialStore>, "loadAppPair">;
type AppPair = NonNullable<Awaited<ReturnType<CredentialStore["loadAppPair"]>>>;
type Stores = Readonly<{
  credentials: CredentialStore;
  state: ReturnType<typeof createTikTokOAuthStore>;
}>;

const CALLBACK_RETURN_PATH = "/";
const RESPONSE_HEADERS = Object.freeze({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

type StartDelivery = Readonly<{
  location: string;
  headers: typeof RESPONSE_HEADERS;
  cookie: Readonly<{
    name: string;
    value: string;
    path: "/";
    secure: true;
    httpOnly: true;
    sameSite: "lax";
    maxAge: number;
  }>;
}>;

type ConnectionBinding = Parameters<typeof createTikTokConnectionStore>[0];
type ConnectionScope = Pick<ConnectionBinding, "memberId" | "mode" | "keyGeneration">;
type ConnectionContext = Readonly<ConnectionBinding & { transport: TikTokConnectionTransport }>;
type ExchangeInput = Readonly<ConnectionBinding & AppPair & { code: string; redirectUri: typeof TIKTOK_CALLBACK_URI }>;
type TokenConnectionContext = Readonly<TikTokTokenConnectionBinding & { transport: TikTokTokenConnectionTransport }>;
type TokenConnectionOption = Readonly<{
  loadContext: (scope: ConnectionScope) => Promise<TokenConnectionContext | null>;
  openStore: (binding: TikTokTokenConnectionBinding, transport: TikTokTokenConnectionTransport, now: () => number) =>
    ReturnType<typeof createTikTokTokenConnectionStore>;
  exchangeCode: (input: ExchangeInput & Pick<TikTokTokenConnectionBinding, "approvalGeneration">) => Promise<unknown>;
}>;
type CallbackKind = "invalid" | "failed" | "denied" | "scope_rejected" | "exchanged";

type Dependencies = Readonly<{
  env: NonNullable<StartRuntime["env"]>;
  now?: StartRuntime["now"];
  entropy?: StartRuntime["entropy"];
  checkAccess: () => Promise<VerifiedAccess | null>;
  storesForMember: (scope: Scope) => Stores;
  /** Deliver only as the fixed TikTok redirect and its Set-Cookie. Never serialize as public JSON. */
  deliverStart: (response: StartDelivery) => void | Promise<void>;
  /** The HTTP caller may expire this tab's cookie after a confirmed consume. */
  expireConsumedCookie?: (name: string) => void;
  /** The server supplies the approved target and revision with the injected fixture transport. */
  loadConnectionContext: (scope: ConnectionScope) => Promise<ConnectionContext | null>;
  /** Confirmed exchange returns the verified binding, granted scopes and opaque fixture boxes. */
  exchangeCode: (input: ExchangeInput) => Promise<unknown>;
  /** Separate, explicitly injected ciphertext path. Failed attempts never use the marker path. */
  tokenConnection?: TokenConnectionOption;
}>;

const cookieName = (stateHash: string) => "__Host-aif-tiktok-" + stateHash;

function callbackCookieName(url: string): string | null {
  const queryStart = url.indexOf("?");
  if (queryStart < 0 || url.slice(0, queryStart) !== TIKTOK_CALLBACK_URI || url.includes("#")) return null;
  const states = new URLSearchParams(url.slice(queryStart + 1)).getAll("state");
  if (states.length !== 1 || !OPAQUE_TOKEN.test(states[0])) return null;
  return cookieName(createHash("sha256").update(states[0]).digest("hex"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function committed(result: TikTokOAuthWriteResult): boolean {
  return isRecord(result) && Object.keys(result).length === 1 && Object.hasOwn(result, "ok") && result.ok === true;
}

async function readApp(store: CredentialStore, expected?: number): Promise<AppPair | null> {
  const app = await store.loadAppPair(expected);
  if (!app) return null;
  const { keyGeneration, clientKey, clientSecret } = app;
  if (!Number.isSafeInteger(keyGeneration) || keyGeneration < 1 || (expected !== undefined && keyGeneration !== expected) ||
      typeof clientKey !== "string" || !clientKey || typeof clientSecret !== "string" || !clientSecret) return null;
  return { keyGeneration, clientKey, clientSecret };
}

function sameApp(previous: AppPair, current: AppPair | null): current is AppPair {
  return current !== null && current.keyGeneration === previous.keyGeneration &&
    current.clientKey === previous.clientKey && current.clientSecret === previous.clientSecret;
}

function callbackResult(kind: CallbackKind) {
  return { kind, returnPath: CALLBACK_RETURN_PATH, headers: RESPONSE_HEADERS } as const;
}

export function createTikTokOAuthFlow(deps: Dependencies) {
  const env = deps.env ?? {};
  const now = deps.now ?? Date.now;

  async function memberScope(): Promise<Scope | null> {
    const access = await deps.checkAccess();
    if (access?.allowed !== true || typeof access.memberId !== "string") return null;
    const mode = resolveTikTokMode(access.memberId, env);
    return mode ? { memberId: access.memberId, mode } : null;
  }

  function sandboxStillEnabled(scope: Scope): boolean {
    return resolveTikTokMode(scope.memberId, env) === scope.mode;
  }

  async function connectionContext(scope: ConnectionScope): Promise<ConnectionContext | null> {
    const { memberId, mode, keyGeneration } = scope;
    const context = await deps.loadConnectionContext({ memberId, mode, keyGeneration });
    const transport = context?.transport;
    return context?.memberId === memberId && context.mode === mode && context.keyGeneration === keyGeneration &&
        (transport?.kind === "postgrest" || transport?.kind === "direct-sql") && typeof transport.call === "function"
      ? context : null;
  }

  async function recheckConnection(binding: ConnectionContext, previous: AppPair, credentials: CredentialStore, expiresAt: number) {
    const scope = await memberScope();
    if (scope?.memberId !== binding.memberId || scope.mode !== binding.mode) return null;
    const active = await readApp(credentials, binding.keyGeneration);
    if (!sameApp(previous, active)) return null;
    const current = await connectionContext(binding);
    const checkedAt = now();
    return current?.accountId === binding.accountId && current.expectedRevision === binding.expectedRevision &&
        current.transport.kind === binding.transport.kind && current.transport.call === binding.transport.call &&
        sandboxStillEnabled(binding) && Number.isSafeInteger(checkedAt) && checkedAt < expiresAt ? active : null;
  }

  async function completeTokenConnection(
    option: TokenConnectionOption, expected: TikTokOAuthState,
    app: AppPair, credentials: CredentialStore, code: string, cookie: string,
  ): Promise<CallbackKind> {
    const connectionScope = { memberId: expected.memberId, mode: expected.mode, keyGeneration: expected.keyGeneration };
    const { loadContext, openStore, exchangeCode } = option;

    async function readContext() {
      const context = await loadContext({ ...connectionScope });
      return context?.memberId === connectionScope.memberId && context.mode === connectionScope.mode &&
        context.keyGeneration === connectionScope.keyGeneration && context.transport?.kind === "direct-sql" &&
        typeof context.transport.call === "function" ? context : null;
    }

    const context = await readContext();
    if (!context || !sandboxStillEnabled(connectionScope)) return "failed";
    const binding = { ...connectionScope, accountId: context.accountId, approvalGeneration: context.approvalGeneration,
      expectedRevision: context.expectedRevision };
    const transport = Object.freeze({ ...context.transport });
    const connection = openStore({ ...binding }, transport, now);
    const result = await connection.complete<AppPair>(expected, {
      onConsumed: () => deps.expireConsumedCookie?.(cookie),
      async checkCurrent() {
        const currentScope = await memberScope();
        if (currentScope?.memberId !== binding.memberId || currentScope.mode !== binding.mode) return null;
        const active = await readApp(credentials, binding.keyGeneration);
        if (!sameApp(app, active)) return null;
        const current = await readContext();
        return current?.accountId === binding.accountId && current.approvalGeneration === binding.approvalGeneration &&
          current.expectedRevision === binding.expectedRevision && current.transport.call === transport.call &&
          sandboxStillEnabled(binding) ? active : null;
      },
      exchange: (active) => exchangeCode({ ...binding, ...active, code, redirectUri: TIKTOK_CALLBACK_URI }),
    });
    if (result.ok) return "exchanged";
    return result.reason === "scope_rejected" ? "scope_rejected" : "failed";
  }

  async function start(requestOrigin: string | null): Promise<{ kind: "started" | "failed" }> {
    if (requestOrigin !== TIKTOK_SANDBOX_ORIGIN) return { kind: "failed" };

    try {
      const scope = await memberScope();
      if (!scope) return { kind: "failed" };
      const stores = deps.storesForMember({ ...scope });
      const app = await readApp(stores.credentials);
      if (!app) return { kind: "failed" };

      const startedAt = now();
      if (!Number.isSafeInteger(startedAt)) return { kind: "failed" };
      const challenge = prepareTikTokOAuth({
        ...scope, requestOrigin, clientKey: app.clientKey, keyGeneration: app.keyGeneration,
      }, { env, now: () => startedAt, entropy: deps.entropy });
      if (!challenge || !committed(await stores.state.issueState(challenge.record)) || !sandboxStillEnabled(scope)) {
        return { kind: "failed" };
      }

      const active = await readApp(stores.credentials, app.keyGeneration);
      const checkedAt = now();
      const maxAge = Math.floor((challenge.record.expiresAt - Math.max(startedAt, checkedAt)) / 1000);
      if (!sameApp(app, active) || !sandboxStillEnabled(scope) || !Number.isSafeInteger(checkedAt) || maxAge < 1) {
        return { kind: "failed" };
      }
      await deps.deliverStart({
        location: challenge.authorizeUrl,
        headers: RESPONSE_HEADERS,
        cookie: {
          name: cookieName(challenge.record.stateHash), value: challenge.browserNonce, path: "/",
          secure: true, httpOnly: true, sameSite: "lax", maxAge,
        },
      });
      return { kind: "started" };
    } catch {
      return { kind: "failed" };
    }
  }

  async function callback(requestUrl: string, readCookies: (name: string) => readonly string[]) {
    try {
      const name = callbackCookieName(requestUrl);
      if (!name) return callbackResult("invalid");
      const scope = await memberScope();
      if (!scope) return callbackResult("invalid");
      const cookies = readCookies(name);
      if (!Array.isArray(cookies) || cookies.length !== 1) return callbackResult("invalid");
      const browserNonce = cookies[0];
      if (typeof browserNonce !== "string" || !OPAQUE_TOKEN.test(browserNonce)) return callbackResult("invalid");

      const stores = deps.storesForMember({ ...scope });
      const app = await readApp(stores.credentials);
      if (!app) return callbackResult("invalid");
      const verdict = await validateTikTokOAuthCallback({
        memberId: scope.memberId, keyGeneration: app.keyGeneration, requestUrl, browserNonce,
      }, { env, now, loadState: stores.state.loadState });
      if (verdict.kind !== "match") return callbackResult("invalid");

      const { expected, outcome } = verdict;
      if (outcome.kind !== "code") {
        if (!committed(await stores.state.consumeState(expected))) return callbackResult("failed");
        deps.expireConsumedCookie?.(name);
        return callbackResult(outcome.kind);
      }

      if (deps.tokenConnection !== undefined) {
        return callbackResult(await completeTokenConnection(deps.tokenConnection, expected, app, stores.credentials, outcome.code, name));
      }

      const connectionScope = { ...scope, keyGeneration: expected.keyGeneration };
      const context = await connectionContext(connectionScope);
      if (!context || !sandboxStillEnabled(scope)) return callbackResult("failed");
      const binding = { ...connectionScope, accountId: context.accountId, expectedRevision: context.expectedRevision };
      const pinned = { ...binding, transport: { ...context.transport } };
      const connection = createTikTokConnectionStore(binding, pinned.transport);
      let failureKind: CallbackKind = "failed";
      const result = await connection.complete(expected, async () => {
        // The storage adapter enters this callback only after confirming this request's receipt consume.
        deps.expireConsumedCookie?.(name);
        const active = await recheckConnection(pinned, app, stores.credentials, expected.expiresAt);
        if (!active) return null;
        const exchanged = await deps.exchangeCode({ ...binding, ...active, code: outcome.code, redirectUri: TIKTOK_CALLBACK_URI });
        if (!isRecord(exchanged) || !Object.hasOwn(exchanged, "kind") || exchanged.kind !== "confirmed") return null;
        const scopes = exchanged.scopes;
        if (!Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) {
          failureKind = "scope_rejected";
          return null;
        }
        return await recheckConnection(pinned, active, stores.credentials, expected.expiresAt) ? exchanged : null;
      });
      return callbackResult(result.ok ? "exchanged" : failureKind);
    } catch {
      return callbackResult("failed");
    }
  }

  return { start, callback };
}
