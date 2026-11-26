import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { resolveTikTokMode, TIKTOK_SCOPES, type TikTokMode } from "./config";
import { createTikTokTokenEnvelopes } from "./tokenEnvelopes";

type MemberScope = Readonly<{ memberId: string; mode: TikTokMode }>;
type Intent = Readonly<{ attemptId: string; mediaId: string }>;
type Attempt = MemberScope & Intent & Readonly<{
  accountId: string;
  keyGeneration: number;
  approvalGeneration: number;
  revision: number;
}>;
type Binding = Attempt & Readonly<{
  scopes: typeof TIKTOK_SCOPES;
  accessExpiresAtMs: number;
  refreshExpiresAtMs: number;
}>;
type Claim = Attempt & Readonly<{ proofHash: string }>;
type Observation = "accepted" | "rejected" | "unconfirmed";
type Result = Readonly<{ kind: Observation | "blocked" | "inactive"; handoff: "not_started" | "attempted" }>;

type Dependencies = Readonly<{
  env: NonNullable<Parameters<typeof resolveTikTokMode>[1]>;
  tokenKeys: unknown;
  now: () => number;
  checkAccess: () => Promise<Readonly<{ allowed: true; memberId: string }> | Readonly<{ allowed: false }> | null>;
  /** Resolve the server-owned intent and the active saved connection for this member. */
  loadDraft: (scope: MemberScope, intent: Intent) => Promise<unknown>;
  /** Return the originating statement's boolean and proof hash only with its same-session COMMIT acknowledgement. */
  claimAttempt: (claim: Claim) => Promise<unknown>;
  /** Resolve current active binding, claimed proof and explicit conflict state for the original intent. */
  loadActiveAttempt: (claim: Claim) => Promise<unknown>;
  init: (input: Intent & Readonly<{ accessToken: string }>) => Promise<unknown>;
  /** Update only the original attempt. This is an init observation, separate from a post status. */
  recordObservation: (observation: Attempt & Readonly<{ proof: string; outcome: Observation }>) => Promise<unknown>;
}>;

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ACCOUNT = /^fixture-account-[a-z0-9-]{1,50}$/;
const BINDING_FIELDS = ["memberId", "mode", "attemptId", "mediaId", "accountId", "keyGeneration", "approvalGeneration", "revision",
  "accessExpiresAtMs", "refreshExpiresAtMs"] as const;
const ACK_FIELDS = ["data", "error", "completion", "proofHash"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readIntent(value: unknown): Intent | null {
  if (!isRecord(value) || Object.keys(value).length !== 2 ||
      !Object.hasOwn(value, "attemptId") || !Object.hasOwn(value, "mediaId")) return null;
  const { attemptId, mediaId } = value;
  return isId(attemptId) && isId(mediaId) ? { attemptId, mediaId } : null;
}

function readBinding(value: unknown): Binding | null {
  if (!isRecord(value)) return null;
  const { memberId, mode, attemptId, mediaId, accountId, keyGeneration, approvalGeneration, revision,
    scopes, accessExpiresAtMs, refreshExpiresAtMs } = value;
  if (!isId(memberId) || mode !== "sandbox" || !isId(attemptId) || !isId(mediaId) ||
      typeof accountId !== "string" || !ACCOUNT.test(accountId) ||
      !positiveInteger(keyGeneration) || !positiveInteger(approvalGeneration) || !positiveInteger(revision) ||
      !positiveInteger(accessExpiresAtMs) || !positiveInteger(refreshExpiresAtMs) ||
      !Array.isArray(scopes) || scopes.length !== TIKTOK_SCOPES.length || !TIKTOK_SCOPES.every((scope) => scopes.includes(scope))) return null;
  return { memberId, mode, attemptId, mediaId, accountId, keyGeneration, approvalGeneration, revision,
    scopes: TIKTOK_SCOPES, accessExpiresAtMs, refreshExpiresAtMs };
}

function committedResult(value: unknown, proofHash: string): boolean | null {
  if (!isRecord(value) || Object.keys(value).length !== ACK_FIELDS.length ||
      !ACK_FIELDS.every((field) => Object.hasOwn(value, field)) ||
      typeof value.data !== "boolean" || value.error !== null || value.completion !== "committed" ||
      value.proofHash !== proofHash) return null;
  return value.data;
}

function classifyInit(value: unknown): Observation {
  if (!isRecord(value) || !isRecord(value.error)) return "unconfirmed";
  if (value.httpStatus === 401 && value.error.code === "access_token_invalid") return "rejected";
  if (value.httpStatus === 200 && value.error.code === "ok" && isRecord(value.data) &&
      typeof value.data.publish_id === "string" && value.data.publish_id.trim().length > 0 &&
      typeof value.data.upload_url === "string" && value.data.upload_url.trim().length > 0) return "accepted";
  return "unconfirmed";
}

/** Synthetic init only. A database acknowledgement permits an attempt, never confirms a remote effect. */
export function createTikTokOutboundFlow(deps: Dependencies) {
  const envelopes = createTikTokTokenEnvelopes(deps.tokenKeys);

  async function memberScope(): Promise<MemberScope | null> {
    const access = await deps.checkAccess();
    if (access?.allowed !== true || !isId(access.memberId)) return null;
    const mode = resolveTikTokMode(access.memberId, deps.env);
    return mode ? { memberId: access.memberId, mode } : null;
  }

  function canUseAccess(binding: Binding): boolean {
    const now = deps.now();
    return positiveInteger(now) && now < binding.accessExpiresAtMs && resolveTikTokMode(binding.memberId, deps.env) === binding.mode;
  }

  async function activeBinding(expected: Binding, claim: Claim): Promise<Binding | null> {
    try {
      const scope = await memberScope();
      if (scope?.memberId !== expected.memberId || scope.mode !== expected.mode) return null;
      const active = await deps.loadActiveAttempt(claim);
      if (!isRecord(active) || !Object.hasOwn(active, "blockedByConflict") ||
          active.blockedByConflict !== false || active.proofHash !== claim.proofHash) return null;
      const binding = readBinding(active.binding);
      return binding && BINDING_FIELDS.every((field) => binding[field] === expected[field]) && canUseAccess(binding) ? binding : null;
    } catch {
      return null;
    }
  }

  async function start(input: unknown): Promise<Result> {
    let handoff: Result["handoff"] = "not_started";
    try {
      const intent = readIntent(input);
      if (!envelopes || !intent) return { kind: "blocked", handoff };
      const scope = await memberScope();
      if (!scope) return { kind: "blocked", handoff };
      const draft = await deps.loadDraft(scope, intent);
      if (!isRecord(draft) || !isRecord(draft.boxes)) return { kind: "blocked", handoff };
      const binding = readBinding(draft.binding);
      const { accessBox, refreshBox } = draft.boxes;
      if (!binding || binding.memberId !== scope.memberId || binding.mode !== scope.mode ||
          binding.attemptId !== intent.attemptId || binding.mediaId !== intent.mediaId ||
          typeof accessBox !== "string" || typeof refreshBox !== "string") return { kind: "blocked", handoff };

      const claimMember = await memberScope();
      if (claimMember?.memberId !== scope.memberId || claimMember.mode !== scope.mode || !canUseAccess(binding)) {
        return { kind: "blocked", handoff };
      }

      const { accountId, keyGeneration, approvalGeneration, revision } = binding;
      const attempt: Attempt = { ...scope, ...intent, accountId, keyGeneration, approvalGeneration, revision };
      const proof = randomBytes(32).toString("base64url");
      const proofHash = createHash("sha256").update(proof).digest("hex");
      const claim = Object.freeze({ ...attempt, proofHash });
      const confirmed = committedResult(await deps.claimAttempt(claim), proofHash);
      if (confirmed !== true) return { kind: confirmed === false ? "blocked" : "unconfirmed", handoff };

      let outcome: Observation = "unconfirmed";
      await envelopes.useToken(binding, { accessBox, refreshBox }, "access", {
        now: deps.now,
        loadActiveBinding: () => activeBinding(binding, claim),
        async consume(accessToken) {
          if (handoff === "attempted") return false;
          // The current authority was checked just before this consumer. A revocation after
          // that snapshot can still race this boundary. Only the handoff is known here.
          handoff = "attempted";
          outcome = classifyInit(await deps.init({ attemptId: attempt.attemptId, mediaId: attempt.mediaId, accessToken }));
          return true;
        },
      });
      if (handoff === "not_started") return { kind: "blocked", handoff };

      const observed = committedResult(await deps.recordObservation({ ...attempt, proof, outcome }), proofHash);
      if (observed !== true || outcome === "unconfirmed") return { kind: "unconfirmed", handoff };
      return { kind: await activeBinding(binding, claim) ? outcome : "inactive", handoff };
    } catch {
      return { kind: "unconfirmed", handoff };
    }
  }

  return { start };
}
