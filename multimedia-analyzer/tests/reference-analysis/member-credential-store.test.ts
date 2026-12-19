import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { createMemberCredentialStores, type KeyBackend, type MemberSettings, type SettingsBackend } from "@/lib/reference-analysis/analysis-credential-store";
import { environmentGemini } from "@/lib/reference-analysis/analysis-gemini-settings";
import { styleDnaGenerationProvider } from "@/lib/reference-analysis/style-dna-generation-credential-contract";

// 합성 값만 쓴다(실제 키·회원 아님).
const memberA = "00000000-0000-4000-8000-00000000000a";
const memberB = "00000000-0000-4000-8000-00000000000b";
const geminiKey = "AQ.synthetic_gemini_key_0001";
const falKey = "synthetic-id:synthetic-secret-0001";

function memoryBackends() {
  const keys = new Map<string, { apiKey: string; updatedAt: Date }>();
  const settings = new Map<string, MemberSettings>();
  const keyBackend: KeyBackend = {
    get: async (owner, provider) => keys.get(`${owner}/${provider}`),
    list: async owner => Object.fromEntries([...keys].filter(([id]) => id.startsWith(`${owner}/`)).map(([id, value]) => [id.split("/")[1], value.updatedAt])),
    put: async (owner, provider, apiKey) => {
      const updatedAt = new Date("2026-12-18T00:00:00.000Z");
      keys.set(`${owner}/${provider}`, { apiKey, updatedAt });
      return updatedAt;
    },
  };
  const settingsBackend: SettingsBackend = {
    get: async owner => settings.get(owner) ?? {},
    update: async (owner, change) => {
      const out = change(settings.get(owner) ?? {});
      if ("next" in out) settings.set(owner, out.next);
      return out.result;
    },
  };
  return { keys, settings, stores: createMemberCredentialStores(keyBackend, settingsBackend) };
}

describe("회원별 키·설정 저장소(AIMaster 공용 키 표)", () => {
  it("한 회원이 등록한 키·설정은 다른 회원에게 보이지 않는다", async () => {
    const { stores } = memoryBackends();
    expect(await stores.gemini.write(memberA, { group: "reference", models: { image: "gemini-3-flash", shorts: "gemini-3-flash" }, apiKey: geminiKey }, 0)).toBe(true);
    expect((await stores.gemini.open(memberA, "reference"))?.apiKey).toBe(geminiKey);
    expect(await stores.gemini.open(memberB, "reference")).toBeUndefined();
    expect(await stores.gemini.metadata(memberB)).toEqual([]);
    await stores.generators.write(memberA, "fal", falKey, 0);
    expect(await stores.generators.metadata(memberB)).toEqual({});
    expect(await stores.generators.open(memberB, "fal")).toBeUndefined();
  });

  it("키는 공용 provider 이름으로 저장한다(gemini·fal)", async () => {
    const { stores, keys } = memoryBackends();
    await stores.gemini.write(memberA, { group: "music", models: { music: "gemini-3-flash" }, apiKey: geminiKey }, 0);
    await stores.generators.write(memberA, "fal", falKey, 0);
    expect([...keys.keys()].sort()).toEqual([`${memberA}/fal`, `${memberA}/gemini`]);
  });

  it("다른 곳에서 등록한 공용 키도 그대로 쓰고, 모델 설정만 이 프로그램에 저장한다", async () => {
    const { stores, keys } = memoryBackends();
    keys.set(`${memberA}/gemini`, { apiKey: geminiKey, updatedAt: new Date("2026-12-01T00:00:00.000Z") });
    // 모델을 고른 적이 없어도 기본 모델로 바로 쓸 수 있다.
    expect(await stores.gemini.open(memberA, "reference")).toMatchObject({ apiKey: geminiKey, version: 1, models: { image: "gemini-3.8-flash", shorts: "gemini-3.8-flash" } });
    expect((await stores.gemini.metadata(memberA)).map(row => row.group)).toEqual(["reference", "music"]);
    expect(await stores.gemini.recordTest(memberA, "music", 1, "music", null)).toMatchObject({ status: "verified", version: 1 });
    expect(await stores.gemini.write(memberA, { group: "reference", models: { image: "gemini-3-flash", shorts: "gemini-3-flash" } }, 1)).toBe(true);
    expect(await stores.gemini.open(memberA, "reference")).toMatchObject({ version: 2, models: { image: "gemini-3-flash" } });
  });

  it("공용 OpenAI·Claude 키도 기본 모델로 이미지 분석에 바로 쓰고, 키가 없는 회원에게는 열리지 않는다", async () => {
    const { stores, keys } = memoryBackends();
    keys.set(`${memberA}/anthropic`, { apiKey: "synthetic_engine_key_0001", updatedAt: new Date("2026-12-01T00:00:00.000Z") });
    const opened = await stores.engines.open(memberA, "anthropic");
    expect(opened).toMatchObject({ modelId: "claude-sonnet-5-5", version: 1 });
    expect(Object.keys(await stores.engines.metadata(memberA))).toEqual(["anthropic"]);
    expect(await stores.engines.isCurrent(memberA, { provider: "anthropic", modelId: "claude-sonnet-5-5", credentialVersion: 1 })).toBe(true);
    expect(await stores.engines.write(memberA, { provider: "anthropic", modelId: "claude-opus-5-5", expectedVersion: 1 })).toMatchObject({ version: 2, modelId: "claude-opus-5-5" });
    expect(await stores.engines.open(memberB, "anthropic")).toBeUndefined();
  });

  it("키 없이 모델만 저장하려 하면 거절하고, 옛 버전 저장은 stale이다", async () => {
    const { stores } = memoryBackends();
    expect(await stores.gemini.write(memberA, { group: "reference", models: { image: "gemini-3-flash", shorts: "gemini-3-flash" } }, 0)).toBe(false);
    await stores.generators.write(memberA, "fal", falKey, 0);
    expect(await stores.generators.write(memberA, "fal", falKey, 0)).toBe("stale");
    expect(await stores.generators.write(memberA, "fal", falKey, 1)).toMatchObject({ version: 2 });
  });

  it("키가 바뀌면 진행 중이던 결과 저장은 버린다(whileCurrent)", async () => {
    const { stores } = memoryBackends();
    await stores.generators.write(memberA, "fal", falKey, 0);
    await stores.generators.write(memberA, "fal", falKey, 1);
    expect(await stores.generators.whileCurrent(memberA, "fal", 1, async () => "saved")).toBeUndefined();
    expect(await stores.generators.whileCurrent(memberA, "fal", 2, async () => "saved")).toBe("saved");
  });

  it("회원 id가 아닌 값은 저장소 오류로 거절한다", async () => {
    const { stores } = memoryBackends();
    await expect(stores.gemini.metadata("not-a-member")).rejects.toThrow("Analysis credential store unavailable");
  });

  it("운영자 환경변수 키로 대신하지 않는다", () => {
    expect(environmentGemini("image", { DREAM_REFERENCE_GEMINI_API_KEY: "synthetic-operator-key", DREAM_REFERENCE_GEMINI_MODEL: "gemini-3-flash" })).toBeUndefined();
  });

  it("이미지 생성 공급자는 fal·replicate·openai 세 곳뿐이다", () => {
    expect([...styleDnaGenerationProvider.options].sort()).toEqual(["fal", "openai", "replicate"]);
  });
});
