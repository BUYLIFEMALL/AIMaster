import "server-only";

import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import { programAdminClient } from "../auth/aimaster-access";
import { multimediaDbRole as settingsRole, openMultimediaPool } from "../db/multimedia-pool";
import { credentialGroup, credentialKey, credentialModels, credentialTestMap, credentialTestResult, geminiCredentialKey, modelId,
  type CredentialGroup, type CredentialModels, type CredentialTest, type GeminiProgram } from "./analysis-credential-contract";
import { isStyleDnaEngineModel, type StyleDnaEngine, type StyleDnaEngineBasis, type StyleDnaEngineCredentialMetadata,
  type StyleDnaEngineCredentialWrite } from "./style-dna-engine-credential-contract";
import { styleDnaGenerationKey, type StyleDnaGenerationProvider } from "./style-dna-generation-credential-contract";

// 멀티미디어 분석 자동화 키·설정 저장소 (Claude-dev CC-REF-01, 2026-12-18).
// 드림의 자체 암호화 키 표(dream_gemini_credentials)를 쓰지 않는다:
// - 키 값 = AIMaster 공용 public.user_api_keys(회원 본인 줄, provider 이름은 공용 이름). 한 번 등록하면 다른 프로그램도 같은 키.
// - 키가 아닌 설정(모델 선택·마지막 연결 시험·기본 생성 모델·칸별 버전) = multimedia_settings.member_settings(회원별 1줄).
// - 운영자·다른 회원 키로 대신하지 않는다(최상위 규칙). 모든 읽기·쓰기는 로그인 확인된 owner 조건.
// 버전 = 이 프로그램에서 그 칸을 저장한 횟수(rev). 메인 사이트 등에서만 등록된 키는 1로 본다.

type Metadata = { group: CredentialGroup; models: CredentialModels; version: number; updatedAt: string;
  lastTest: Partial<Record<GeminiProgram, CredentialTest>> };
type Opened = Metadata & { apiKey: string };
type YouTubeMetadata = { version: number; updatedAt: string };
export type YouTubeCredentialStore = {
  metadata(owner: string): Promise<YouTubeMetadata | undefined>;
  open(owner: string): Promise<(YouTubeMetadata & { apiKey: string }) | undefined>;
  write(owner: string, apiKey: string, expectedVersion: number): Promise<YouTubeMetadata | undefined>;
};
export type GeminiCredentialStore = {
  metadata(owner: string): Promise<Metadata[]>;
  open(owner: string, group: CredentialGroup): Promise<Opened | undefined>;
  write(owner: string, value: Pick<Opened, "group" | "models"> & { apiKey?: string }, expectedVersion: number): Promise<boolean>;
  recordTest(owner: string, group: CredentialGroup, version: number, program: GeminiProgram, code: CredentialTest["code"]): Promise<CredentialTest | undefined>;
};
type RegisteredEngine = Extract<StyleDnaEngineCredentialMetadata, { configured: true }>;
export type StyleDnaEngineCredentialStore = {
  metadata(owner: string): Promise<Partial<Record<StyleDnaEngine, RegisteredEngine>>>;
  open(owner: string, provider: StyleDnaEngine): Promise<(RegisteredEngine & { apiKey: string }) | undefined>;
  isCurrent(owner: string, engine: StyleDnaEngineBasis): Promise<boolean>;
  whileCurrent<T>(owner: string, engine: StyleDnaEngineBasis, run: () => Promise<T>): Promise<T | undefined>;
  write(owner: string, input: StyleDnaEngineCredentialWrite): Promise<RegisteredEngine | "stale" | "invalid_input">;
};
type RegisteredGeneration = { version: number; updatedAt: string };
export type StyleDnaGenerationCredentialStore = {
  metadata(owner: string): Promise<Partial<Record<StyleDnaGenerationProvider, RegisteredGeneration>>>;
  open(owner: string, provider: StyleDnaGenerationProvider): Promise<(RegisteredGeneration & { apiKey: string }) | undefined>;
  whileCurrent<T>(owner: string, provider: StyleDnaGenerationProvider, version: number, run: () => Promise<T>): Promise<T | undefined>;
  write(owner: string, provider: StyleDnaGenerationProvider, apiKey: string, expectedVersion: number): Promise<RegisteredGeneration | "stale">;
};
export type StyleDnaGenerationDefaultStore = {
  /** 키가 등록된 공급자만 나온다. 값 null = 저장한 기본 모델 없음. */
  read(owner: string): Promise<Partial<Record<StyleDnaGenerationProvider, string | null>>>;
  /** 지금 저장값이 expected(null 포함)와 같을 때만 바꾼다. */
  write(owner: string, provider: StyleDnaGenerationProvider, model: string, expected: string | null): Promise<"saved" | "stale" | "not_configured">;
};

// 공용 키 표의 provider 이름(AIMaster user_api_keys 그대로).
export const sharedKeyProvider = {
  gemini: "gemini", youtube: "youtube_api_key", openai: "openai", anthropic: "anthropic", fal: "fal", replicate: "replicate",
} as const;
type SharedProvider = typeof sharedKeyProvider[keyof typeof sharedKeyProvider];

/** 공용 키 표 접근(회원 본인 줄만). */
export type KeyBackend = {
  get(owner: string, provider: SharedProvider): Promise<{ apiKey: string; updatedAt: Date } | undefined>;
  list(owner: string): Promise<Partial<Record<SharedProvider, Date>>>;
  put(owner: string, provider: SharedProvider, apiKey: string): Promise<Date>;
};
const rev = z.number().int().min(1).max(2_147_483_647);
const settingsShape = z.object({
  gemini: z.partialRecord(z.enum(["reference", "music"]), z.object({ rev, models: z.record(z.string(), modelId), lastTest: credentialTestMap })).optional(),
  youtube: z.object({ rev }).optional(),
  engines: z.partialRecord(z.enum(["openai", "anthropic"]), z.object({ rev, modelId })).optional(),
  generators: z.partialRecord(z.enum(["fal", "replicate", "openai"]), z.object({ rev, defaultModel: modelId.nullable() })).optional(),
});
export type MemberSettings = z.infer<typeof settingsShape>;
/** 회원별 설정 1줄. update는 읽기→바꾸기→쓰기를 한 거래로(동시 저장이 서로 덮지 않게). */
export type SettingsBackend = {
  get(owner: string): Promise<MemberSettings>;
  update<T>(owner: string, change: (current: MemberSettings) => { next: MemberSettings; result: T } | { result: T }): Promise<T>;
};

// 공용 키는 있는데 이 프로그램에서 모델을 고른 적이 없는 회원의 시작 모델(docs/AI_MODEL_CATALOG.md 「중가 균형」).
// 키를 다시 넣거나 설정을 저장하지 않아도 바로 분석할 수 있다. 버전은 다른 칸과 같이 1로 본다.
const startingGemini = "gemini-3.8-flash";
const startingModels = { reference: { image: startingGemini, shorts: startingGemini }, music: { music: startingGemini } };
const startingEngine = { openai: { rev: 1, modelId: "gpt-6.1-terra" }, anthropic: { rev: 1, modelId: "claude-sonnet-5-5" } };
const startingGeminiGroup = (group: CredentialGroup) => ({ rev: 1, models: startingModels[group], lastTest: {} });

const unavailable = () => new Error("Analysis credential store unavailable");
const ownerId = (owner: string) => z.guid().parse(owner).toLowerCase();
const iso = (date: Date) => date.toISOString();

export function createMemberCredentialStores(keys: KeyBackend, settings: SettingsBackend) {
  const safe = async <T>(run: () => Promise<T>) => { try { return await run(); } catch { throw unavailable(); } };

  const geminiRow = (group: CredentialGroup, stored: NonNullable<MemberSettings["gemini"]>[CredentialGroup], key: Date): Metadata => {
    const saved = stored ?? startingGeminiGroup(group);
    const models = credentialModels(group, saved.models);
    const lastTest = Object.fromEntries(Object.entries(saved.lastTest).filter(([program]) => credentialGroup(program as GeminiProgram) === group));
    return { group, models, version: saved.rev, updatedAt: iso(key), lastTest };
  };

  const gemini: GeminiCredentialStore = {
    metadata: owner => safe(async () => {
      const id = ownerId(owner);
      const key = (await keys.list(id)).gemini;
      if (!key) return [];
      const saved = (await settings.get(id)).gemini ?? {};
      return (["reference", "music"] as const).map(group => geminiRow(group, saved[group], key));
    }),
    open: (owner, group) => safe(async () => {
      const id = ownerId(owner);
      const key = await keys.get(id, "gemini");
      if (!key) return undefined;
      return { ...geminiRow(group, (await settings.get(id)).gemini?.[group], key.updatedAt), apiKey: geminiCredentialKey.parse(key.apiKey) };
    }),
    write: (owner, { group, models, apiKey }, expectedVersion) => safe(async () => {
      const id = ownerId(owner);
      const parsed = credentialModels(group, models);
      const has = !!(await keys.get(id, "gemini"));
      if (apiKey === undefined && !has) return false;
      const ok = await settings.update(id, current => {
        const saved = current.gemini?.[group];
        if ((saved?.rev ?? (has ? 1 : 0)) !== expectedVersion) return { result: false };
        const next = { ...current, gemini: { ...current.gemini, [group]: { rev: expectedVersion + 1, models: parsed, lastTest: {} } } };
        return { next, result: true };
      });
      if (ok && apiKey !== undefined) await keys.put(id, "gemini", geminiCredentialKey.parse(apiKey));
      return ok;
    }),
    recordTest: (owner, group, version, program, code) => safe(async () => {
      if (credentialGroup(program) !== group) throw unavailable();
      const id = ownerId(owner);
      const has = !!(await keys.get(id, "gemini"));
      return settings.update(id, current => {
        const saved = current.gemini?.[group] ?? (has ? startingGeminiGroup(group) : undefined);
        if (!saved || saved.rev !== version) return { result: undefined };
        const test = credentialTestResult.parse({ version, status: code ? "failed" : "verified", code, checkedAt: new Date().toISOString() });
        return { next: { ...current, gemini: { ...current.gemini, [group]: { ...saved, lastTest: { ...saved.lastTest, [program]: test } } } }, result: test };
      });
    }),
  };

  const youtube: YouTubeCredentialStore = {
    metadata: owner => safe(async () => {
      const id = ownerId(owner);
      const key = (await keys.list(id)).youtube_api_key;
      return key && { version: (await settings.get(id)).youtube?.rev ?? 1, updatedAt: iso(key) };
    }),
    open: owner => safe(async () => {
      const id = ownerId(owner);
      const key = await keys.get(id, "youtube_api_key");
      return key && { version: (await settings.get(id)).youtube?.rev ?? 1, updatedAt: iso(key.updatedAt), apiKey: credentialKey.parse(key.apiKey) };
    }),
    write: (owner, apiKey, expectedVersion) => safe(async () => {
      const id = ownerId(owner);
      const has = !!(await keys.get(id, "youtube_api_key"));
      const value = credentialKey.parse(apiKey);
      const version = await settings.update(id, current => {
        const now = current.youtube?.rev ?? (has ? 1 : 0);
        if (now !== expectedVersion) return { result: undefined };
        return { next: { ...current, youtube: { rev: expectedVersion + 1 } }, result: expectedVersion + 1 };
      });
      if (version === undefined) return undefined;
      return { version, updatedAt: iso(await keys.put(id, "youtube_api_key", value)) };
    }),
  };

  const engineOf = (saved: MemberSettings, provider: StyleDnaEngine) => saved.engines?.[provider] ?? startingEngine[provider];
  const engines: StyleDnaEngineCredentialStore = {
    metadata: owner => safe(async () => {
      const id = ownerId(owner);
      const [list, saved] = await Promise.all([keys.list(id), settings.get(id)]);
      return Object.fromEntries((["openai", "anthropic"] as const).flatMap(provider => {
        const key = list[provider], engine = engineOf(saved, provider);
        return key && isStyleDnaEngineModel(provider, engine.modelId)
          ? [[provider, { configured: true as const, modelId: engine.modelId, version: engine.rev, updatedAt: iso(key) }]] : [];
      }));
    }),
    open: (owner, provider) => safe(async () => {
      const id = ownerId(owner);
      const [key, saved] = await Promise.all([keys.get(id, provider), settings.get(id)]);
      const engine = engineOf(saved, provider);
      if (!key || !isStyleDnaEngineModel(provider, engine.modelId)) return undefined;
      return { configured: true as const, modelId: engine.modelId, version: engine.rev, updatedAt: iso(key.updatedAt), apiKey: credentialKey.parse(key.apiKey) };
    }),
    isCurrent: (owner, engine) => safe(async () => {
      const id = ownerId(owner);
      const saved = engineOf(await settings.get(id), engine.provider);
      return saved.rev === engine.credentialVersion && saved.modelId === engine.modelId && !!(await keys.get(id, engine.provider));
    }),
    // 실행 전 버전을 확인한다(드림은 결과 저장 거래 동안 행을 잠갔다 — 공용 키 표는 잠글 수 없어 실행 전 확인으로 대신).
    whileCurrent: async (owner, engine, run) => (await engines.isCurrent(owner, engine)) ? run() : undefined,
    write: (owner, { provider, modelId: model, apiKey, expectedVersion }) => safe(async () => {
      const id = ownerId(owner);
      const existing = await keys.get(id, provider);
      const key = apiKey ?? existing?.apiKey;
      if (!key) return "stale" as const;
      if (model.includes(key)) return "invalid_input" as const;
      const version = await settings.update(id, current => {
        if ((current.engines?.[provider]?.rev ?? (existing ? 1 : 0)) !== expectedVersion) return { result: undefined };
        return { next: { ...current, engines: { ...current.engines, [provider]: { rev: expectedVersion + 1, modelId: model } } }, result: expectedVersion + 1 };
      });
      if (version === undefined) return "stale" as const;
      const updatedAt = apiKey !== undefined ? await keys.put(id, provider, credentialKey.parse(apiKey)) : existing!.updatedAt;
      return { configured: true as const, modelId: model, version, updatedAt: iso(updatedAt) };
    }),
  };

  const generators: StyleDnaGenerationCredentialStore = {
    metadata: owner => safe(async () => {
      const id = ownerId(owner);
      const [list, saved] = await Promise.all([keys.list(id), settings.get(id)]);
      return Object.fromEntries((["fal", "replicate", "openai"] as const).flatMap(provider => {
        const key = list[provider];
        return key ? [[provider, { version: saved.generators?.[provider]?.rev ?? 1, updatedAt: iso(key) }]] : [];
      }));
    }),
    open: (owner, provider) => safe(async () => {
      const id = ownerId(owner);
      const [key, saved] = await Promise.all([keys.get(id, provider), settings.get(id)]);
      return key && { version: saved.generators?.[provider]?.rev ?? 1, updatedAt: iso(key.updatedAt), apiKey: styleDnaGenerationKey.parse(key.apiKey) };
    }),
    whileCurrent: async (owner, provider, version, run) => {
      const now = await generators.open(owner, provider);
      return now?.version === version ? run() : undefined;
    },
    write: (owner, provider, apiKey, expectedVersion) => safe(async () => {
      const id = ownerId(owner);
      const has = !!(await keys.get(id, provider));
      const value = styleDnaGenerationKey.parse(apiKey);
      const version = await settings.update(id, current => {
        const saved = current.generators?.[provider];
        if ((saved?.rev ?? (has ? 1 : 0)) !== expectedVersion) return { result: undefined };
        return { next: { ...current, generators: { ...current.generators, [provider]: { rev: expectedVersion + 1, defaultModel: saved?.defaultModel ?? null } } }, result: expectedVersion + 1 };
      });
      if (version === undefined) return "stale" as const;
      return { version, updatedAt: iso(await keys.put(id, provider, value)) };
    }),
  };

  const generationDefaults: StyleDnaGenerationDefaultStore = {
    read: owner => safe(async () => {
      const id = ownerId(owner);
      const [list, saved] = await Promise.all([keys.list(id), settings.get(id)]);
      return Object.fromEntries((["fal", "replicate", "openai"] as const).flatMap(provider =>
        list[provider] ? [[provider, saved.generators?.[provider]?.defaultModel ?? null]] : []));
    }),
    write: (owner, provider, model, expected) => safe(async () => {
      const id = ownerId(owner);
      if (!(await keys.get(id, provider))) return "not_configured" as const;
      return settings.update(id, current => {
        const saved = current.generators?.[provider];
        if ((saved?.defaultModel ?? null) !== expected) return { result: "stale" as const };
        return { next: { ...current, generators: { ...current.generators, [provider]: { rev: saved?.rev ?? 1, defaultModel: modelId.parse(model) } } }, result: "saved" as const };
      });
    }),
  };
  return { gemini, youtube, engines, generators, generationDefaults };
}

// ── 운영 연결 ──────────────────────────────────────────────────────────────

/** 공용 키 표: 서버 키 연결로 회원 본인 줄만 읽고 쓴다. */
export function supabaseKeyBackend(): KeyBackend | null {
  const db = programAdminClient();
  if (!db) return null;
  const row = z.object({ provider: z.string(), api_key: z.string(), updated_at: z.string() });
  return {
    async get(owner, provider) {
      const { data, error } = await db.from("user_api_keys").select("provider, api_key, updated_at").eq("user_id", owner).eq("provider", provider).maybeSingle();
      if (error) throw unavailable();
      if (!data) return undefined;
      const parsed = row.parse(data);
      return parsed.api_key.trim() ? { apiKey: parsed.api_key.trim(), updatedAt: new Date(parsed.updated_at) } : undefined;
    },
    async list(owner) {
      const { data, error } = await db.from("user_api_keys").select("provider, updated_at").eq("user_id", owner).in("provider", Object.values(sharedKeyProvider));
      if (error) throw unavailable();
      return Object.fromEntries((data ?? []).map(value => [String(value.provider), new Date(String(value.updated_at))]));
    },
    async put(owner, provider, apiKey) {
      const updatedAt = new Date();
      const { error } = await db.from("user_api_keys").upsert({ user_id: owner, provider, api_key: apiKey, updated_at: updatedAt.toISOString() }, { onConflict: "user_id,provider" });
      if (error) throw unavailable();
      return updatedAt;
    },
  };
}

const settingsTable = "multimedia_settings.member_settings";

/** 회원 설정 표: 이 프로그램 전용 DB 계정(multimedia_app) 연결. owner 조건 + 거래 안 owner 설정(RLS). */
export function pgSettingsBackend(pool: Pick<Pool, "connect">): SettingsBackend {
  async function transaction<T>(owner: string, readOnly: boolean, run: (client: PoolClient) => Promise<T>) {
    let client: PoolClient | undefined;
    let broken = false;
    const dropped = () => { broken = true; };
    try {
      client = await pool.connect();
      client.on("error", dropped);
      await client.query(readOnly ? "BEGIN READ ONLY" : "BEGIN");
      await client.query("SET LOCAL search_path = pg_catalog; SET LOCAL statement_timeout = '3s'; SET LOCAL lock_timeout = '2s'");
      const identity = await client.query(`SELECT current_user = session_user AND current_user = $1
        AND NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication) AS allowed
        FROM pg_roles r WHERE r.rolname = current_user`, [settingsRole]);
      if (identity.rows[0]?.allowed !== true) throw unavailable();
      await client.query("SELECT set_config('multimedia.owner_id',$1,true)", [owner]);
      const result = await run(client);
      await client.query("COMMIT");
      return result;
    } catch {
      if (client) { try { await client.query("ROLLBACK"); } catch { broken = true; } }
      throw unavailable();
    } finally {
      client?.removeListener("error", dropped);
      client?.release(broken);
    }
  }
  return {
    get: owner => transaction(owner, true, async client => {
      const { rows } = await client.query(`SELECT settings FROM ${settingsTable} WHERE owner_id=$1`, [owner]);
      return rows[0] ? settingsShape.parse(rows[0].settings) : {};
    }),
    update: (owner, change) => transaction(owner, false, async client => {
      const { rows } = await client.query(`SELECT settings FROM ${settingsTable} WHERE owner_id=$1 FOR UPDATE`, [owner]);
      const current = rows[0] ? settingsShape.parse(rows[0].settings) : {};
      const out = change(current);
      if ("next" in out) {
        await client.query(`INSERT INTO ${settingsTable}(owner_id,settings) VALUES ($1,$2::jsonb)
          ON CONFLICT (owner_id) DO UPDATE SET settings=EXCLUDED.settings, updated_at=clock_timestamp()`, [owner, JSON.stringify(settingsShape.parse(out.next))]);
      }
      return out.result;
    }),
  };
}

let runtimeStore: ReturnType<typeof createMemberCredentialStores> | null | undefined;
function openRuntimeAnalysisCredentialStores() {
  if (runtimeStore !== undefined) return runtimeStore;
  const keys = supabaseKeyBackend();
  const pool = openMultimediaPool();
  runtimeStore = keys && pool ? createMemberCredentialStores(keys, pgSettingsBackend(pool)) : null;
  return runtimeStore;
}

export function openRuntimeGeminiCredentialStore(): GeminiCredentialStore | null {
  return openRuntimeAnalysisCredentialStores()?.gemini ?? null;
}
export function openRuntimeYouTubeCredentialStore(): YouTubeCredentialStore | null {
  return openRuntimeAnalysisCredentialStores()?.youtube ?? null;
}
export function openRuntimeStyleDnaEngineCredentialStore(): StyleDnaEngineCredentialStore | null {
  return openRuntimeAnalysisCredentialStores()?.engines ?? null;
}
export function openRuntimeStyleDnaGenerationCredentialStore(): StyleDnaGenerationCredentialStore | null {
  return openRuntimeAnalysisCredentialStores()?.generators ?? null;
}
export function openRuntimeStyleDnaGenerationDefaultStore(): StyleDnaGenerationDefaultStore | null {
  return openRuntimeAnalysisCredentialStores()?.generationDefaults ?? null;
}
