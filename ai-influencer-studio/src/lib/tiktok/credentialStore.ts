import "server-only";
import type { TikTokMode } from "./config";
import type { createTikTokCredentialCrypto } from "./credentials";

type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type CredentialCrypto = ReturnType<typeof createTikTokCredentialCrypto>;
type MemberArgs = Readonly<{ p_user_id: string; p_environment: TikTokMode }>;
type PairValues =
  | { p_client_key_box: string; p_client_secret_box: string; p_fingerprint: string }
  | { p_client_key_box: null; p_client_secret_box: null; p_fingerprint: null };
type RpcArguments = {
  get_app_generation: MemberArgs;
  get_app_pair: MemberArgs & { p_generation: number };
  set_app_pair: MemberArgs & { p_expected_generation: number } & PairValues;
};
type Call<Envelope> = <Name extends keyof RpcArguments>(
  name: Name, args: Readonly<RpcArguments[Name]>,
) => PromiseLike<Envelope>;
type PostgrestResult = Readonly<{ data: unknown; error: unknown; status: number }>;
type DirectSqlResult = Readonly<{ data: unknown; error: unknown; completion: "read" | "committed" }>;

/** Bind the call to the aif_tiktok_credentials schema on the dedicated server connection. */
export type TikTokCredentialTransport =
  | Readonly<{ kind: "postgrest"; call: Call<PostgrestResult> }>
  | Readonly<{ kind: "direct-sql"; call: Call<DirectSqlResult> }>;

export type TikTokCredentialWriteResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "rejected" | "unconfirmed" | "exception" };

type Generation = { generation: number; enabled: boolean };
type Mutation = { intent: "register"; pair: unknown } | { intent: "disable" };

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DECIMAL_INTEGER = /^[1-9][0-9]{0,15}$/;
const KEY_PROVIDER = "tiktok_sandbox_client_key";
const SECRET_PROVIDER = "tiktok_sandbox_client_secret";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function responseData(response: unknown, kind: TikTokCredentialTransport["kind"], write: boolean): unknown {
  if (!isRecord(response) || !Object.hasOwn(response, "error") || !Object.hasOwn(response, "data") || response.error !== null) {
    return undefined;
  }
  if (kind === "postgrest") {
    if (Object.hasOwn(response, "completion") || !Object.hasOwn(response, "status")) return undefined;
    const status = response.status;
    if (typeof status !== "number" || !Number.isInteger(status) || status < 200 || status >= 300 ||
        status === 202 || status === 204 || status === 205) return undefined;
  } else if (kind === "direct-sql") {
    if (Object.hasOwn(response, "status") || !Object.hasOwn(response, "completion") ||
        response.completion !== (write ? "committed" : "read")) return undefined;
  } else {
    return undefined;
  }
  return response.data;
}

function singleRow(data: unknown, fields: readonly string[]): Record<string, unknown> | null {
  if (!Array.isArray(data) || data.length !== 1) return null;
  const row: unknown = data[0];
  return isRecord(row) && Object.keys(row).length === fields.length && fields.every((field) => Object.hasOwn(row, field))
    ? row : null;
}

function readGeneration(data: unknown): Generation | null {
  // Only a confirmed empty row set represents a member with no app generation.
  if (Array.isArray(data) && data.length === 0) return { generation: 0, enabled: false };

  const row = singleRow(data, ["generation", "enabled"]);
  if (!row || typeof row.enabled !== "boolean") return null;
  const raw = row.generation;
  const generation = typeof raw === "string" && DECIMAL_INTEGER.test(raw) ? Number(raw) : raw;
  return isPositiveSafeInteger(generation) ? { generation, enabled: row.enabled } : null;
}

/** Construct this store with the member and sandbox established by the verified server session. */
export function createTikTokCredentialStore(
  scope: MemberScope,
  database: TikTokCredentialTransport,
  crypto: CredentialCrypto,
) {
  const memberId = scope?.memberId;
  const mode = scope?.mode;
  const kind = database?.kind;
  const call = database?.call;
  const identity = typeof memberId === "string" && memberId.length === 36 && MEMBER_ID.test(memberId) && mode === "sandbox" &&
    (kind === "postgrest" || kind === "direct-sql") && typeof call === "function"
    ? { p_user_id: memberId, p_environment: mode } : null;

  async function execute<Name extends keyof RpcArguments>(name: Name, args: RpcArguments[Name]): Promise<unknown> {
    return responseData(await call(name, args), kind, name === "set_app_pair");
  }

  async function lookup(member: MemberArgs): Promise<Generation | null> {
    return readGeneration(await execute("get_app_generation", { ...member }));
  }

  /** The settings response can use this registration flag without exposing a generation or key. */
  async function getStatus(): Promise<{ registered: boolean } | null> {
    if (!identity) return null;
    try {
      const current = await lookup(identity);
      return current ? { registered: current.enabled } : null;
    } catch {
      return null;
    }
  }

  /** Server use only. A caller may pin a generation it already verified, such as an OAuth challenge. */
  async function loadAppPair(expectedGeneration?: number) {
    if (!identity || !crypto || (expectedGeneration !== undefined && !isPositiveSafeInteger(expectedGeneration))) return null;
    try {
      const current = await lookup(identity);
      if (!current?.enabled || (expectedGeneration !== undefined && current.generation !== expectedGeneration)) return null;

      const data = await execute("get_app_pair", { ...identity, p_generation: current.generation });
      const row = singleRow(data, ["client_key_box", "client_secret_box"]);
      if (typeof row?.client_key_box !== "string" || typeof row.client_secret_box !== "string") return null;

      const keyGeneration = current.generation;
      const pair = crypto.openPair({ memberId, mode, keyGeneration }, {
        [KEY_PROVIDER]: row.client_key_box, [SECRET_PROVIDER]: row.client_secret_box,
      });
      return pair ? { keyGeneration, clientKey: pair.clientKey, clientSecret: pair.clientSecret } : null;
    } catch {
      return null;
    }
  }

  async function update(mutation: Mutation): Promise<TikTokCredentialWriteResult> {
    if (!identity || (mutation.intent === "register" && !crypto)) return { ok: false, reason: "invalid" };
    try {
      const current = await lookup(identity);
      if (!current) return { ok: false, reason: "unconfirmed" };
      if (current.generation === Number.MAX_SAFE_INTEGER) return { ok: false, reason: "invalid" };

      let values: PairValues = { p_client_key_box: null, p_client_secret_box: null, p_fingerprint: null };
      if (mutation.intent === "register") {
        const sealed = crypto?.sealPair({ memberId, mode, keyGeneration: current.generation + 1 }, mutation.pair);
        if (!sealed) return { ok: false, reason: "invalid" };
        values = {
          p_client_key_box: sealed.boxes[KEY_PROVIDER],
          p_client_secret_box: sealed.boxes[SECRET_PROVIDER],
          p_fingerprint: sealed.fingerprint,
        };
      }

      const data = await execute("set_app_pair", { ...identity, p_expected_generation: current.generation, ...values });
      if (data === true) return { ok: true };
      if (data === false) return { ok: false, reason: "rejected" };
      return { ok: false, reason: "unconfirmed" };
    } catch {
      return { ok: false, reason: "exception" };
    }
  }

  return {
    getStatus,
    loadAppPair,
    register: (pair: unknown) => update({ intent: "register", pair }),
    disable: () => update({ intent: "disable" }),
  };
}
