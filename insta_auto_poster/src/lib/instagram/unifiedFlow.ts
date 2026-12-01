// 통합 로그인(Unified login) 연결 흐름 — 2026-12-02 Master 보완(r3).
// · state: 무작위 256비트 일회용 값. 서버 저장소에는 sha256 해시만, 회원·용도·만료와 함께. 콜백에서 「지우면서 읽기」로 원자적 1회 소비.
// · 확정 대기: Meta 토큰·후보는 봉인(AES-256-GCM)한 채 서버 저장소에 10분만. 브라우저에는 무작위 참조값(쿠키)만 — 서버엔 그 해시만.
// · 게시 권한(instagram_basic·instagram_content_publish)을 확인 못 하거나 부족하면 아무것도 저장하지 않고 끝(기존 연결 보존).
// · 실패 사유는 고정 코드만 돌려주고 Meta 원문·토큰·시크릿은 돌려주거나 기록하지 않는다.
// 저장소는 끼워 넣는 구조: 운영 = supabaseFlowStore(서버 전용 표, 후보 DDL), 시험 = memoryFlowStore.
import { createHash } from "node:crypto";
import { exchangeUnifiedCode, findUnifiedInstagramAccounts, getClientBusinessId } from "./client";
import { buildUnifiedLoginUrl, igUserIdFromCandidateKey, limitToPublishTargets, toUnifiedCandidates, unifiedExpirySource, unifiedTokenExpiresAt } from "./unifiedLogin";
import { FLOW_TTL_MS, hasPublishScopes, newStateNonce, PENDING_PURPOSE, readUnifiedPending, sealJson, type UnifiedPending } from "./unifiedSeal";

export { FLOW_TTL_MS };

export type FlowKind = "state" | "pending";
export interface FlowRow {
  kind: FlowKind;
  keyHash: string;
  userId: string;
  expiresAt: number;
  payloadSealed: string | null;
}

/** 서버 저장소 — consume은 「조건이 맞으면 지우면서 돌려주기」 한 번으로 끝나야 한다(원자적 1회 소비) */
export interface FlowStore {
  insert(row: FlowRow): Promise<void>;
  consume(kind: FlowKind, keyHash: string, userId: string, now: number): Promise<FlowRow | null>;
  peek(kind: FlowKind, keyHash: string, userId: string, now: number): Promise<FlowRow | null>;
}

export type FlowFailure = "cancelled" | "state" | "keys" | "exchange" | "scopes" | "account" | "seal" | "expired" | "candidate" | "save" | "store";

export const hashFlowKey = (v: string) => createHash("sha256").update(v, "utf8").digest("hex");

/** 시험·로컬용 메모리 저장소(같은 프로세스 안에서 consume은 동기 삭제라 동시 요청 중 하나만 통과) */
export function memoryFlowStore(): FlowStore & { dump(): FlowRow[] } {
  const rows = new Map<string, FlowRow>();
  const k = (kind: FlowKind, h: string) => `${kind}:${h}`;
  return {
    async insert(row) {
      if (rows.has(k(row.kind, row.keyHash))) throw new Error("duplicate");
      rows.set(k(row.kind, row.keyHash), { ...row });
    },
    async consume(kind, keyHash, userId, now) {
      const key = k(kind, keyHash);
      const r = rows.get(key);
      if (!r || r.userId !== userId || r.expiresAt <= now) return null;
      rows.delete(key);
      return r;
    },
    async peek(kind, keyHash, userId, now) {
      const r = rows.get(k(kind, keyHash));
      return r && r.userId === userId && r.expiresAt > now ? { ...r } : null;
    },
    dump: () => [...rows.values()],
  };
}

/** 1) 연결 시작 — 로그인 주소(state = 일회용 무작위 값) */
export async function startUnifiedConnect(i: { userId: string; appId: string; configId: string; redirectUri: string; store: FlowStore; now?: number }): Promise<{ url: string }> {
  const now = i.now ?? Date.now();
  const state = newStateNonce();
  await i.store.insert({ kind: "state", keyHash: hashFlowKey(state), userId: i.userId, expiresAt: now + FLOW_TTL_MS, payloadSealed: null });
  return { url: buildUnifiedLoginUrl({ appId: i.appId, configId: i.configId, redirectUri: i.redirectUri, state }) };
}

/** 2) 콜백 — state 원자적 소비 → 토큰 교환 → 게시 권한 확인 → 봉인 대기 저장, 브라우저엔 참조값만 */
export async function handleUnifiedCallback(i: {
  userId: string; code: string | null; state: string | null;
  appId: string | null; appSecret: string | null; configId: string | null; redirectUri: string;
  store: FlowStore; secret: string; now?: number;
}): Promise<{ ok: true; ref: string } | { ok: false; reason: FlowFailure }> {
  const now = i.now ?? Date.now();
  if (!i.code || !i.state) return { ok: false, reason: "cancelled" };
  const consumed = await i.store.consume("state", hashFlowKey(i.state), i.userId, now).catch(() => null);
  if (!consumed) return { ok: false, reason: "state" };
  if (!i.secret) return { ok: false, reason: "seal" };
  if (!i.appId || !i.appSecret) return { ok: false, reason: "keys" };

  let token: { accessToken: string; expiresIn?: number };
  try {
    token = await exchangeUnifiedCode(i.code, i.appId, i.appSecret, i.redirectUri);
  } catch {
    return { ok: false, reason: "exchange" };
  }
  let found: Awaited<ReturnType<typeof findUnifiedInstagramAccounts>>;
  try {
    found = await findUnifiedInstagramAccounts(token.accessToken, i.appId, i.appSecret);
  } catch {
    return { ok: false, reason: "account" };
  }
  if (!hasPublishScopes(found.grantedScopes)) return { ok: false, reason: "scopes" };
  const accounts = limitToPublishTargets(found.accounts, found.publishTargets);
  if (accounts.length === 0) return { ok: false, reason: "account" };

  const clientBusinessId = await getClientBusinessId(token.accessToken);
  const exp = now + FLOW_TTL_MS;
  const payloadSealed = sealJson(
    {
      purpose: PENDING_PURPOSE, userId: i.userId, exp,
      accessToken: token.accessToken,
      candidates: toUnifiedCandidates(accounts),
      tokenExpiresAt: unifiedTokenExpiresAt(token.expiresIn, now),
      expirySource: unifiedExpirySource(token.expiresIn),
      clientBusinessId, configId: i.configId, grantedScopes: found.grantedScopes,
    },
    i.secret,
  );
  const ref = newStateNonce();
  try {
    await i.store.insert({ kind: "pending", keyHash: hashFlowKey(ref), userId: i.userId, expiresAt: exp, payloadSealed });
  } catch {
    return { ok: false, reason: "store" };
  }
  return { ok: true, ref };
}

/** 3) 선택 화면 — 대기 정보 읽기(소비하지 않음, 새로고침 가능) */
export async function loadUnifiedCandidates(i: { userId: string; ref: string | null; store: FlowStore; secret: string; now?: number }): Promise<UnifiedPending | null> {
  const now = i.now ?? Date.now();
  if (!i.ref || !i.secret) return null;
  const row = await i.store.peek("pending", hashFlowKey(i.ref), i.userId, now).catch(() => null);
  return row?.payloadSealed ? readUnifiedPending(row.payloadSealed, i.userId, i.secret, now) : null;
}

export interface UnifiedSaveInput {
  userId: string; igUserId: string; username: string | null; pageId: null; authMethod: "facebook_login";
  accessToken: string; tokenExpiresAt: string | null; grantedScopes: string[];
  unifiedInfo: { clientBusinessId: string | null; configId: string | null; expirySource: string };
}

/** 4) 확정 — 대기 참조 원자적 1회 소비 → 고른 후보 확인 → 저장(실패해도 기존 연결은 그대로) */
export async function confirmUnifiedConnect(i: {
  userId: string; ref: string | null; pageId: string; store: FlowStore; secret: string; now?: number;
  save: (input: UnifiedSaveInput) => Promise<void>;
}): Promise<{ ok: true } | { ok: false; reason: FlowFailure }> {
  const now = i.now ?? Date.now();
  if (!i.ref || !i.secret) return { ok: false, reason: "expired" };
  const row = await i.store.consume("pending", hashFlowKey(i.ref), i.userId, now).catch(() => null);
  const pending = row?.payloadSealed ? readUnifiedPending(row.payloadSealed, i.userId, i.secret, now) : null;
  if (!pending) return { ok: false, reason: "expired" };
  const chosen = pending.candidates.find((c) => c.pageId === i.pageId);
  if (!chosen) return { ok: false, reason: "candidate" };
  try {
    await i.save({
      userId: i.userId,
      igUserId: igUserIdFromCandidateKey(chosen.pageId) ?? chosen.igUserId,
      username: chosen.igUsername || null,
      pageId: null,
      authMethod: "facebook_login",
      accessToken: pending.accessToken,
      tokenExpiresAt: pending.tokenExpiresAt,
      grantedScopes: pending.grantedScopes,
      unifiedInfo: { clientBusinessId: pending.clientBusinessId, configId: pending.configId, expirySource: pending.expirySource },
    });
  } catch {
    return { ok: false, reason: "save" };
  }
  return { ok: true };
}
