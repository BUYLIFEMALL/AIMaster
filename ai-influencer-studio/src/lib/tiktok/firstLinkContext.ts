import "server-only";
import type { TikTokMode } from "./config";
import { createTikTokCredentialStore, type TikTokCredentialTransport } from "./credentialStore";
import type { createTikTokCredentialCrypto } from "./credentials";

// Server composition candidate for createTikTokFirstLinkOAuthHttp's loadContext (Master msg_95ecc296da0e).
// The adapter passes only the member and mode it derived from checkAccess on the verified session; nothing from
// the request query, body or headers reaches this module. Order: open the member's current app pair once through
// the existing credential store, then read the first-link context (get_first_link_context) for exactly the
// generation that pair returned. Either read failing, or the two disagreeing on the generation, yields null.
// Only the validated binding and the public client key leave this module. Nothing here approves, writes or mints.

type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type CredentialCrypto = ReturnType<typeof createTikTokCredentialCrypto>;
type ContextArgs = Readonly<{ p_user: string; p_environment: "sandbox"; p_expected_generation: number }>;
type Binding = MemberScope & Readonly<{
  appScope: string;
  keyGeneration: number;
  approvalGeneration: number;
  expectedRevision: number;
  subject: Buffer | null;
}>;

/** Bind the call to the first-link schema on the dedicated server connection, executing as the runner role. */
export type TikTokFirstLinkContextTransport = Readonly<{
  kind: "direct-sql";
  call: (name: "get_first_link_context", args: ContextArgs) => PromiseLike<unknown>;
}>;

type Dependencies = Readonly<{
  credentials: Readonly<{ transport: TikTokCredentialTransport; crypto: CredentialCrypto }>;
  context: TikTokFirstLinkContextTransport;
}>;

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DECIMAL_INTEGER = /^(?:0|[1-9][0-9]{0,15})$/;
const MAX_IDENTITY_BYTES = 1024;
const ROW_FIELDS = ["app_generation", "app_scope", "approval_epoch", "current_revision", "subject"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeInteger(value: unknown): number | null {
  const number = typeof value === "string" && DECIMAL_INTEGER.test(value) ? Number(value) : value;
  return typeof number === "number" && Number.isSafeInteger(number) ? number : null;
}

function contextRow(response: unknown): Record<string, unknown> | null {
  if (!isRecord(response) || Object.hasOwn(response, "status") || !Object.hasOwn(response, "data") ||
      !Object.hasOwn(response, "error") || response.error !== null || response.completion !== "read") return null;
  const data = response.data;
  if (!Array.isArray(data) || data.length !== 1 || !isRecord(data[0])) return null;
  const row = data[0];
  return Object.keys(row).length === ROW_FIELDS.length && ROW_FIELDS.every((field) => Object.hasOwn(row, field)) ? row : null;
}

function appScopeValue(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.includes("\0")) return null;
  const bytes = Buffer.from(value, "utf8");
  return bytes.length <= MAX_IDENTITY_BYTES && bytes.toString("utf8") === value ? value : null;
}

// Mirrors the adapter's readBinding and the SQL candidate: revision 0 has no subject, a connected revision has one.
function bindingFrom(row: Record<string, unknown>, scope: MemberScope, keyGeneration: number): Binding | null {
  const generation = safeInteger(row.app_generation);
  const approvalGeneration = safeInteger(row.approval_epoch);
  const expectedRevision = safeInteger(row.current_revision);
  const appScope = appScopeValue(row.app_scope);
  if (generation !== keyGeneration || approvalGeneration === null || approvalGeneration < 1 ||
      expectedRevision === null || expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER || appScope === null) return null;
  const raw = row.subject;
  let subject: Buffer | null = null;
  if (expectedRevision === 0) {
    if (raw !== null) return null;
  } else {
    if (!(raw instanceof Uint8Array) || raw.byteLength === 0 || raw.byteLength > MAX_IDENTITY_BYTES) return null;
    subject = Buffer.from(raw);
  }
  return { memberId: scope.memberId, mode: scope.mode, appScope, keyGeneration, approvalGeneration, expectedRevision, subject };
}

/** Returns the adapter's loadContext. Construct once per server with the dedicated connections. */
export function createTikTokFirstLinkContextLoader(deps: Dependencies) {
  const credentials = deps?.credentials;
  const contextCall = deps?.context?.kind === "direct-sql" && typeof deps.context.call === "function" ? deps.context.call : null;

  return async function loadContext(scope: MemberScope): Promise<{ binding: Binding; clientKey: string } | null> {
    const memberId = scope?.memberId;
    const mode = scope?.mode;
    if (!contextCall || !credentials || typeof memberId !== "string" || memberId.length !== 36 || !MEMBER_ID.test(memberId) ||
        mode !== "sandbox") return null;
    const verified: MemberScope = { memberId, mode };
    try {
      const pair = await createTikTokCredentialStore(verified, credentials.transport, credentials.crypto).loadAppPair();
      if (!pair) return null;
      const { keyGeneration, clientKey } = pair;
      if (typeof clientKey !== "string" || typeof keyGeneration !== "number" || !Number.isSafeInteger(keyGeneration) || keyGeneration < 1) return null;
      const row = contextRow(await contextCall("get_first_link_context", { p_user: memberId, p_environment: mode, p_expected_generation: keyGeneration }));
      const binding = row ? bindingFrom(row, verified, keyGeneration) : null;
      return binding ? { binding, clientKey } : null;
    } catch {
      return null;
    }
  };
}
