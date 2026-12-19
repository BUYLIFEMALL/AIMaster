// BACKEND-STYLE-DNA-LIST-LATENCY-1204: 목록 GET은 생성 키 목록을 요청마다 한 번만 읽고, 보관함·분석 키와 같은 단계에서 읽는다.
import { describe, expect, it, vi } from "vitest";
import type { StyleDnaGenerationCredentialStore } from "@/lib/reference-analysis/analysis-credential-store";
import { runtimeImageGenerators } from "@/lib/reference-analysis/style-dna-generation-runtime";
import { createStyleDnaHttp } from "@/lib/reference-analysis/style-dna-http";
import type { StyleDnaStore } from "@/lib/reference-analysis/style-dna-store";

vi.mock("server-only", () => ({}));

const owner = "10000000-0000-4000-8000-000000000001";
const updatedAt = "2026-11-25T00:00:00.000Z";
// 2026-12-09: Seedream은 fal 키(버전 3), FLUX는 Replicate 키(버전 4), GPT Image는 openai 키(버전 5).
const registered = { fal: { version: 3, updatedAt }, replicate: { version: 4, updatedAt }, openai: { version: 5, updatedAt } };

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function keyStore(metadata: StyleDnaGenerationCredentialStore["metadata"]): StyleDnaGenerationCredentialStore {
  return { metadata: vi.fn(metadata), open: vi.fn(), whileCurrent: vi.fn(), write: vi.fn() } as unknown as StyleDnaGenerationCredentialStore;
}

describe("생성 키 목록 조회 나눠 쓰기", () => {
  it("세 공급자가 동시에 찾으면 저장소 조회는 한 번이고 공급자별 버전은 그대로다", async () => {
    const reply = deferred<typeof registered>();
    const store = keyStore(() => reply.promise);
    const { seedream, flux, gptImage } = runtimeImageGenerators({ store: () => store, send: vi.fn() });
    const reads = Promise.all([seedream.credentials.metadata?.(owner), flux.credentials.metadata?.(owner), gptImage.credentials.metadata?.(owner)]);
    reply.resolve(registered);
    expect(await reads).toEqual([{ version: 3 }, { version: 4 }, { version: 5 }]);
    expect(store.metadata).toHaveBeenCalledTimes(1);
    expect(store.open).not.toHaveBeenCalled();
  });

  it("조회가 끝나면 비운다: 다음 요청은 새로 읽고 바뀐 버전을 본다", async () => {
    let version = 3;
    const store = keyStore(async () => ({ fal: { version, updatedAt } }));
    const { seedream } = runtimeImageGenerators({ store: () => store, send: vi.fn() });
    expect(await seedream.credentials.metadata?.(owner)).toEqual({ version: 3 });
    version = 4;
    expect(await seedream.credentials.metadata?.(owner)).toEqual({ version: 4 });
    expect(store.metadata).toHaveBeenCalledTimes(2);
  });

  it("다른 계정은 나눠 쓰지 않는다", async () => {
    const store = keyStore(async () => registered);
    const { seedream, flux } = runtimeImageGenerators({ store: () => store, send: vi.fn() });
    await Promise.all([seedream.credentials.metadata?.(owner), flux.credentials.metadata?.("20000000-0000-4000-8000-000000000002")]);
    expect(store.metadata).toHaveBeenCalledTimes(2);
  });

  it("실패는 함께 기다리던 줄 모두에 전해지고, 다음 요청은 다시 읽는다", async () => {
    const reply = deferred<typeof registered>();
    let calls = 0;
    const store = keyStore(() => ++calls === 1 ? reply.promise : Promise.resolve(registered));
    const { seedream, flux } = runtimeImageGenerators({ store: () => store, send: vi.fn() });
    const reads = [seedream.credentials.metadata?.(owner), flux.credentials.metadata?.(owner)];
    reply.reject(new Error("db down"));
    for (const read of reads) await expect(read).rejects.toThrow("db down");
    expect(await flux.credentials.metadata?.(owner)).toEqual({ version: 4 });
    expect(store.metadata).toHaveBeenCalledTimes(2);
  });

  it("저장소가 없거나 반쯤 설정이면 기존처럼 미등록·예외다", async () => {
    const none = runtimeImageGenerators({ store: () => null, send: vi.fn() });
    expect(await none.seedream.credentials.metadata?.(owner)).toBeUndefined();
    const half = runtimeImageGenerators({ store: () => { throw new Error("half configured"); }, send: vi.fn() });
    await expect(half.flux.credentials.metadata?.(owner)).rejects.toThrow("half configured");
  });
});

describe("목록 GET 읽기 순서", () => {
  it("생성 키 목록은 보관함 목록이 끝나기 전에 같이 읽기 시작하고, 응답 내용은 같다", async () => {
    const items = deferred<[]>();
    const order: string[] = [];
    const store = { list: vi.fn(() => { order.push("list"); return items.promise; }) } as unknown as StyleDnaStore;
    const keys = keyStore(async () => { order.push("generation"); return registered; });
    const http = createStyleDnaHttp({
      authenticate: async () => ({ kind: "verified", userId: owner, email: "local@example.invalid" }),
      store: () => store, credentials: () => null, engineCredentials: () => null,
      imageGenerators: runtimeImageGenerators({ store: () => keys, send: vi.fn() }),
    });
    const response = http.list();
    await vi.waitFor(() => expect(order).toEqual(["list", "generation"]));
    items.resolve([]);
    const body = await (await response).json();
    expect(body.items).toEqual([]);
    expect(body.settings.generationModels.map((row: { id: string; credentialVersion: number }) => [row.id, row.credentialVersion]))
      .toEqual([...["seedream-5.5", "seedream-4", "seedream-5-lite", "seedream-4.5", "z-image-turbo-fal"].map(id => [id, 3]), ...["flux-2-pro", "flux-2-klein-4b", "flux-2-dev", "flux-2-klein-9b", "flux-3.1-image", "flux-3-image", "flux-2-flex", "flux-2-max", "z-image-turbo-replicate",
        "grok-imagine-image-2", "grok-imagine-image", "ideogram-v4-turbo", "ideogram-v4-quality", "recraft-v4.1"].map(id => [id, 4]),
        ["gpt-image-2.6", 5], ["gpt-image-2.6-flare", 5]]);
    expect(keys.metadata).toHaveBeenCalledTimes(1);
  });
});
