// 카드별 기본 생성 모델(2026-12-10 주인님 지시, AIMaster docs/PLAN_20261211_DREAM_GENERATION_DEFAULT_MODEL.md).
// 유료 호출 없음: 저장소는 가짜, 공급자는 부르지 않는다.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { modelId } from "@/lib/reference-analysis/analysis-credential-contract";
import type { StyleDnaGenerationDefaultStore } from "@/lib/reference-analysis/analysis-credential-store";
import { styleDnaGeneratedModels, styleDnaGenerationRequestModel, styleDnaUsageGeneratedModels } from "@/lib/reference-analysis/style-dna-contract";
import {
  isStyleDnaGenerationProviderModel, resolveStyleDnaGenerationDefault, styleDnaGenerationCodeDefaults, styleDnaGenerationCredentialPath,
  styleDnaGenerationDefaultPath, styleDnaGenerationDefaultProviders, styleDnaGenerationProviderModels,
} from "@/lib/reference-analysis/style-dna-generation-credential-contract";
import { createStyleDnaGenerationDefaultHttp } from "@/lib/reference-analysis/style-dna-generation-default-http";

vi.mock("server-only", () => ({}));

const origin = "https://studio.example.invalid";
const owner = "10000000-0000-4000-8000-000000000001";
const actor = { kind: "verified", userId: owner, email: "admin@example.invalid" } as const;
afterEach(() => { vi.restoreAllMocks(); });

type Saved = Partial<Record<"fal" | "replicate" | "openai" | "byteplus" | "bfl", string | null>>;
// 가짜 저장소: 키가 등록된 공급자만 칸이 있다(null = 저장한 기본 모델 없음). 실제 저장소와 같은 「기대값이 같을 때만」 규칙.
function fakeStore(initial: Saved) {
  const rows: Saved = { ...initial };
  const writes: unknown[][] = [];
  const store: StyleDnaGenerationDefaultStore = {
    read: async () => ({ ...rows }),
    write: async (_owner, provider, model, expected) => {
      writes.push([provider, model, expected]);
      if (!(provider in rows)) return "not_configured";
      if ((rows[provider] ?? null) !== expected) return "stale";
      rows[provider] = model;
      return "saved";
    },
  };
  return { store, rows, writes };
}
const http = (store: StyleDnaGenerationDefaultStore | null, auth: unknown = actor) => createStyleDnaGenerationDefaultHttp({
  authenticate: async () => auth as typeof actor, env: { DREAM_SITE_URL: origin }, store: () => store,
});
const put = (value: unknown) => new Request(origin + styleDnaGenerationDefaultPath, {
  method: "PUT", headers: { origin, host: "studio.example.invalid", "content-type": "application/json" }, body: JSON.stringify(value),
});
async function read(response: Response) {
  const text = await response.text();
  return { status: response.status, cache: response.headers.get("cache-control"), body: JSON.parse(text) as Record<string, unknown> };
}

describe("기본 생성 모델 계약", () => {
  it("공급자별 모델 목록은 코드의 두 생성 모델 목록에서 나온다(fal 5, Replicate 14, OpenAI 2 = 21종)", () => {
    const all = { ...styleDnaGeneratedModels, ...styleDnaUsageGeneratedModels } as Record<string, { provider: string }>;
    for (const provider of styleDnaGenerationDefaultProviders) {
      const ids = styleDnaGenerationProviderModels(provider).map(item => item.id);
      expect(ids, provider).toEqual(Object.keys(all).filter(id => all[id].provider === provider));
    }
    expect(styleDnaGenerationProviderModels("fal")).toHaveLength(5);
    expect(styleDnaGenerationProviderModels("replicate")).toHaveLength(14);
    expect(styleDnaGenerationProviderModels("openai")).toHaveLength(2);
  });
  it("코드 기본값은 이전 카드의 대표 모델이고, 각자 자기 공급자 모델이다", () => {
    expect(styleDnaGenerationCodeDefaults).toEqual({ fal: "seedream-5.5", replicate: "flux-2-pro", openai: "gpt-image-2.6" });
    for (const provider of styleDnaGenerationDefaultProviders) {
      expect(isStyleDnaGenerationProviderModel(provider, styleDnaGenerationCodeDefaults[provider]), provider).toBe(true);
    }
  });
  it("저장값이 없거나, 목록에 없거나, 다른 공급자 모델이면 코드 기본값으로 읽는다", () => {
    expect(resolveStyleDnaGenerationDefault("fal", null)).toBe("seedream-5.5");
    expect(resolveStyleDnaGenerationDefault("fal", undefined)).toBe("seedream-5.5");
    expect(resolveStyleDnaGenerationDefault("fal", "removed-model")).toBe("seedream-5.5");
    expect(resolveStyleDnaGenerationDefault("fal", "flux-2-pro")).toBe("seedream-5.5");
    expect(resolveStyleDnaGenerationDefault("fal", "seedream-4.5")).toBe("seedream-4.5");
    expect(resolveStyleDnaGenerationDefault("replicate", "flux-2-max")).toBe("flux-2-max");
    expect(resolveStyleDnaGenerationDefault("openai", "gpt-image-2.6-flare")).toBe("gpt-image-2.6-flare");
  });
  it("회원 설정 저장 형식은 모든 모델 키를 받아들인다", () => {
    for (const id of Object.keys({ ...styleDnaGeneratedModels, ...styleDnaUsageGeneratedModels })) expect(modelId.safeParse(id).success, id).toBe(true);
    // 생성 요청 원장(DB)이 받는 모델 목록은 코드 목록과 같다.
    const install = readFileSync("supabase/migrations/0003_generation_models_20261219.sql", "utf8");
    const listed = /generation_model IN \(([^)]*)\)/.exec(install)![1].match(/[a-z0-9.-]+/g)!;
    expect(listed.sort()).toEqual([...styleDnaGenerationRequestModel.options].sort());
    // 키 등록 경로와 다른 주소다.
    expect(styleDnaGenerationDefaultPath).not.toBe(styleDnaGenerationCredentialPath);
  });
});

describe("기본 생성 모델 API", () => {
  it("GET: 저장값이 없으면 이전 대표 모델, 공급자마다 따로, 키 없는 공급자는 configured=false", async () => {
    const { store } = fakeStore({ fal: null, replicate: "flux-2-max" });
    const result = await read(await http(store).get());
    expect(result.status).toBe(200);
    expect(result.cache).toContain("no-store");
    expect(result.body).toEqual({ defaults: {
      fal: { configured: true, model: "seedream-5.5" },
      replicate: { configured: true, model: "flux-2-max" },
      openai: { configured: false, model: "gpt-image-2.6" },
    } });
  });
  it("PUT: 자기 공급자 모델을 저장하고 다른 공급자 값은 그대로 둔다", async () => {
    const { store, rows, writes } = fakeStore({ fal: null, replicate: "flux-2-max", openai: null });
    const result = await read(await http(store).put(put({ provider: "fal", model: "seedream-4.5", expectedModel: "seedream-5.5" })));
    expect(result).toMatchObject({ status: 200, body: { provider: "fal", model: "seedream-4.5" } });
    expect(rows).toEqual({ fal: "seedream-4.5", replicate: "flux-2-max", openai: null });
    // 저장소에는 「지금 저장값(없으면 null)」을 기대값으로 보낸다.
    expect(writes).toEqual([["fal", "seedream-4.5", null]]);
  });
  it("PUT 거절: 목록에 없는 모델, 다른 공급자의 모델, 화면에서 뺀 공급자, 모양이 다른 요청은 400이고 저장소를 쓰지 않는다", async () => {
    const { store, writes } = fakeStore({ fal: null, replicate: null, openai: null });
    for (const body of [
      { provider: "fal", model: "no-such-model", expectedModel: "seedream-5.5" },
      { provider: "fal", model: "flux-2-pro", expectedModel: "seedream-5.5" },
      { provider: "openai", model: "seedream-5.5", expectedModel: "gpt-image-2.6" },
      { provider: "byteplus", model: "seedream-5.5", expectedModel: "seedream-5.5" },
      { provider: "bfl", model: "flux-2-pro", expectedModel: "flux-2-pro" },
      { provider: "fal", model: "seedream-4.5" },
      { provider: "fal", model: "seedream-4.5", expectedModel: "seedream-5.5", apiKey: "x" },
    ]) {
      const result = await read(await http(store).put(put(body)));
      expect(result, JSON.stringify(body)).toMatchObject({ status: 400, body: { code: "invalid_input" } });
    }
    expect(writes).toEqual([]);
  });
  it("PUT: 키가 없는 공급자는 409 not_configured, 화면이 본 값과 서버 값이 다르면 409 stale", async () => {
    const { store, rows, writes } = fakeStore({ fal: "seedream-4" });
    expect(await read(await http(store).put(put({ provider: "replicate", model: "flux-2-max", expectedModel: "flux-2-pro" }))))
      .toMatchObject({ status: 409, body: { code: "not_configured" } });
    expect(await read(await http(store).put(put({ provider: "fal", model: "seedream-4.5", expectedModel: "seedream-5.5" }))))
      .toMatchObject({ status: 409, body: { code: "stale" } });
    expect(rows).toEqual({ fal: "seedream-4" });
    expect(writes).toEqual([]);
  });
  it("PUT: 읽은 뒤 쓰는 사이에 다른 창이 먼저 바꾸면 저장소가 stale 을 돌려주고 409", async () => {
    const { store } = fakeStore({ fal: null });
    const racing: StyleDnaGenerationDefaultStore = { read: store.read, write: async () => "stale" };
    expect(await read(await http(racing).put(put({ provider: "fal", model: "seedream-4.5", expectedModel: "seedream-5.5" }))))
      .toMatchObject({ status: 409, body: { code: "stale" } });
  });
  it("저장소가 없거나(설정 없음) 실패하면(0009 미적용 포함) 503, 로그인 없으면 401", async () => {
    expect(await read(await http(null).get())).toMatchObject({ status: 503, body: { code: "storage_unavailable" } });
    const broken: StyleDnaGenerationDefaultStore = { read: async () => { throw new Error("column does not exist"); }, write: async () => "saved" };
    expect(await read(await http(broken).get())).toMatchObject({ status: 503, body: { code: "storage_unavailable" } });
    expect(await read(await http(broken).put(put({ provider: "fal", model: "seedream-4.5", expectedModel: "seedream-5.5" }))))
      .toMatchObject({ status: 503, body: { code: "storage_unavailable" } });
    const denied = await http(fakeStore({}).store, { kind: "denied", code: "AUTH_REQUIRED", status: 401 }).get();
    expect(denied.status).toBe(401);
  });
  it("다른 사이트에서 보낸 저장 요청은 받지 않는다", async () => {
    const { store, writes } = fakeStore({ fal: null });
    const foreign = new Request(origin + styleDnaGenerationDefaultPath, {
      method: "PUT", headers: { origin: "https://evil.example.invalid", host: "studio.example.invalid", "content-type": "application/json" },
      body: JSON.stringify({ provider: "fal", model: "seedream-4.5", expectedModel: "seedream-5.5" }),
    });
    expect((await http(store).put(foreign)).status).toBeGreaterThanOrEqual(400);
    expect(writes).toEqual([]);
  });
});

describe("기본 생성 모델 저장소·화면 소스", () => {
  const read = (file: string) => readFileSync(file, "utf8");
  it("저장은 default_model 칸만 바꾼다: 키 version·암호문·updated_at 을 건드리지 않고, 기대값이 같을 때만", () => {
    // 멀티미디어 분석 자동화: 기본 모델은 회원 설정 표에 두고, 저장은 공용 키를 다시 쓰지 않으며 기대값이 같을 때만 바꾼다.
    const source = read("lib/reference-analysis/analysis-credential-store.ts");
    const write = /const generationDefaults: StyleDnaGenerationDefaultStore = \{[\s\S]*?\n {2}\};/.exec(source)?.[0] ?? "";
    expect(write).toContain("(saved?.defaultModel ?? null) !== expected");
    expect(write).toContain("rev: saved?.rev ?? 1");
    expect(write).not.toMatch(/keys\.put/);
  });
  it("카드: 키가 등록된 카드에만 선택 칸, 시험 화면: 기본 모델 표시와 먼저 나오는 순서", () => {
    const card = read("components/admin/admin-style-dna-generation-settings.tsx");
    expect(card).toMatch(/\{setting\.configured\s*\? <GenerationDefaultModel provider=\{provider\}/);
    expect(card).toContain("styleDnaGenerationProviderModels(provider)");
    // 읽는 동안은 「불러오고 있어요」, 고정 안내는 읽기가 끝난 뒤에만(12-12 검수 지적).
    expect(card).toMatch(/if \(loading\) return <p className=\{styles\.help\} role="status">기본 생성 모델을 불러오고 있어요\.<\/p>;\s*return <p className=\{styles\.help\}>\{fallback\}<\/p>;/);
    expect(card).toMatch(/if \(controller\.signal\.aborted\) return;\s*setLoading\(false\);/);
    const workflow = read("components/admin/admin-style-dna-workflow.tsx");
    expect(workflow).toContain("Number(isDefault(b.id)) - Number(isDefault(a.id))");
    expect(workflow).toContain('isDefault(item.id) ? " · 기본" : ""');
  });
});
