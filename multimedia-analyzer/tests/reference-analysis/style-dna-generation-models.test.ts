import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  styleDnaFalModels, styleDnaFluxTest, styleDnaGeneratedModels, styleDnaGeneratedTest, styleDnaGenerationAcceptsReference,
  styleDnaGptImageTest, styleDnaReplicateModels,
} from "@/lib/reference-analysis/style-dna-contract";
import { createFluxAdapter, nearOneMegapixel, replicateEstimate } from "@/lib/reference-analysis/style-dna-flux-provider";
import { createGptImageAdapter, gptImageEstimate } from "@/lib/reference-analysis/style-dna-gpt-image-provider";
import { createSeedreamAdapter, falEstimate, falModelEndpoint } from "@/lib/reference-analysis/style-dna-seedream-provider";

// 2026-12-09 주인님 지시 「기능은 모델별로 가능한 모델 다 구현」: 새 모델의 주소·입력 칸·견적·참조 제한을 합성 공급자로만 확인한다(실제 호출 0).
vi.mock("server-only", () => ({}));
const replicateKey = "r8_SyntheticReplicateToken0001";
const falKey = "fal-fixture-id:fal-fixture-secret";
const openaiKey = "sk-synthetic-openai-key-0001";
const prompt = "A warm street";
const output = "https://replicate.delivery/xezq/fixture/out.png";
const done = () => Response.json({ id: "fixture", status: "succeeded", output,
  urls: { get: "https://api.replicate.com/v1/predictions/fixture", cancel: "https://api.replicate.com/v1/predictions/fixture/cancel" } }, { status: 201 });
const file = (bytes: Buffer, type: string) => new Response(new Uint8Array(bytes), { headers: { "content-type": type } });
const falReply = (bytes: Buffer, mime: string) => new Response(JSON.stringify({ images: [{ url: `data:${mime};base64,${bytes.toString("base64")}` }] }),
  { status: 200, headers: { "content-type": "application/json" } });
let png: Buffer;
let jpeg: Buffer;
let reference: Buffer;
beforeAll(async () => {
  const image = () => sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#72a3b2" } });
  png = await image().png().toBuffer();
  jpeg = await image().jpeg().toBuffer();
  reference = await sharp({ create: { width: 640, height: 480, channels: 3, background: "#223344" } }).webp().toBuffer();
});

describe("생성 모델 표(2026-12-09 확대)", () => {
  it("공급자별로 모델을 나누고, 글만 받는 모델은 참조 이미지를 받지 않는다", () => {
    expect(styleDnaReplicateModels).toEqual(["flux-2-pro", "flux-2-klein-4b", "flux-2-dev", "flux-2-klein-9b", "flux-3.1-image", "flux-3-image",
      "flux-2-flex", "flux-2-max", "z-image-turbo-replicate", "grok-imagine-image-2", "grok-imagine-image", "ideogram-v4-turbo", "ideogram-v4-quality", "recraft-v4.1"]);
    expect(styleDnaFalModels).toEqual(["seedream-5.5", "seedream-4", "seedream-5-lite", "seedream-4.5", "z-image-turbo-fal"]);
    expect(Object.keys(styleDnaGeneratedModels).filter(id => !styleDnaGenerationAcceptsReference(id)))
      .toEqual(["z-image-turbo-replicate", "ideogram-v4-turbo", "ideogram-v4-quality", "recraft-v4.1", "z-image-turbo-fal"]);
    expect(styleDnaGenerationAcceptsReference("gpt-image-2.6-flare")).toBe(true);
  });

  it("시험 입력은 공급자 묶음 안의 모델만 받는다", () => {
    const base = { requestId: "0190b0b0-0000-7000-8000-00000000a001", authorized: true, credentialVersion: 1, revision: 1, expectedCostMicros: 1_000 };
    expect(styleDnaFluxTest.safeParse({ ...base, model: "flux-2-klein-4b" }).success).toBe(true);
    expect(styleDnaFluxTest.safeParse({ ...base, model: "z-image-turbo-fal" }).success).toBe(false);
    expect(styleDnaGeneratedTest.safeParse({ ...base, model: "z-image-turbo-fal" }).success).toBe(true);
    expect(styleDnaGeneratedTest.safeParse({ ...base, model: "flux-2-max" }).success).toBe(false);
    const usage = { ...base, billing: "usage_based" } as Record<string, unknown>;
    delete usage.expectedCostMicros;
    expect(styleDnaGptImageTest.safeParse({ ...usage, model: "gpt-image-2.6-flare" }).success).toBe(true);
  });

  it("Replicate 견적: 1024×1024 한 장, 참조 1MP", () => {
    const one = { width: 1024, height: 1024 };
    const total = (model: Parameters<typeof replicateEstimate>[0], ref?: typeof one) => replicateEstimate(model, ref).totalMicros;
    expect(styleDnaReplicateModels.map(model => [model, total(model), total(model, one)])).toEqual([
      ["flux-2-pro", 30_000, 45_000], ["flux-2-klein-4b", 1_000, 2_000], ["flux-2-dev", 14_000, 28_000], ["flux-2-klein-9b", 15_000, 17_000],
      ["flux-3.1-image", 30_000, 30_000], ["flux-3-image", 41_000, 41_000], ["flux-2-flex", 60_000, 120_000], ["flux-2-max", 70_000, 100_000],
      ["z-image-turbo-replicate", 15_000, 15_000], ["grok-imagine-image-2", 60_000, 70_000], ["grok-imagine-image", 20_000, 20_000],
      ["ideogram-v4-turbo", 30_000, 30_000], ["ideogram-v4-quality", 100_000, 100_000], ["recraft-v4.1", 40_000, 40_000]]);
    expect(replicateEstimate("flux-2-klein-4b").priceTable).toBe("replicate-flux2-klein-4b-2026-12-09");
  });

  it("fal 견적과 호출 주소(참조가 있으면 /edit)", () => {
    expect(styleDnaFalModels.map(model => [model, falEstimate(model, 0).totalMicros])).toEqual([
      ["seedream-5.5", 30_000], ["seedream-4", 30_000], ["seedream-5-lite", 35_000], ["seedream-4.5", 40_000], ["z-image-turbo-fal", 5_243]]);
    expect(falModelEndpoint("seedream-4", true)).toBe("https://fal.run/fal-ai/bytedance/seedream/v4/edit");
    expect(falModelEndpoint("seedream-5-lite", false)).toBe("https://fal.run/bytedance/seedream/v5/lite/text-to-image");
    expect(falModelEndpoint("z-image-turbo-fal", false)).toBe("https://fal.run/fal-ai/z-image/turbo");
  });

  it("1MP 근처 결과만 받는다", () => {
    expect(nearOneMegapixel(1024, 1024)).toBe(true);
    expect(nearOneMegapixel(1248, 832)).toBe(true);
    expect(nearOneMegapixel(512, 512)).toBe(false);
    expect(nearOneMegapixel(5000, 200)).toBe(false);
  });
});

describe("Replicate 모델별 입력 칸", () => {
  const body = (send: ReturnType<typeof vi.fn<typeof fetch>>) => JSON.parse(String(send.mock.calls[0][1]?.body)).input;
  const run = async (model: (typeof styleDnaReplicateModels)[number], withReference: boolean, result = png, type = "image/png") => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(done()).mockResolvedValueOnce(file(result, type));
    const generated = await createFluxAdapter(send).generate({ apiKey: replicateKey, prompt, model, ...(withReference && { reference }) });
    return { send, generated };
  };
  const uri = () => `data:image/webp;base64,${reference.toString("base64")}`;

  it("klein은 images·output_megapixels, dev는 input_images, flex·max는 resolution, FLUX 3·3.1은 images·1k", async () => {
    const klein = await run("flux-2-klein-4b", true);
    expect(klein.send.mock.calls[0][0]).toBe("https://api.replicate.com/v1/models/black-forest-labs/flux-2-klein-4b/predictions");
    expect(body(klein.send)).toEqual({ prompt, aspect_ratio: "1:1", output_megapixels: "1", output_format: "png", images: [uri()] });
    expect(body((await run("flux-2-dev", true)).send)).toEqual({ prompt, aspect_ratio: "1:1", output_format: "png", input_images: [uri()] });
    expect(body((await run("flux-2-max", false)).send)).toEqual({ prompt, aspect_ratio: "1:1", resolution: "1 MP", output_format: "png", safety_tolerance: 2 });
    expect(body((await run("flux-3-image", true)).send)).toEqual({ prompt, aspect_ratio: "1:1", resolution: "1k", safety_tolerance: 2, images: [uri()] });
    expect(body((await run("flux-3.1-image", false)).send)).toEqual({ prompt, aspect_ratio: "1:1", resolution: "1k" });
  });

  it("Z-Image Turbo는 width/height로 부르고, 참조를 붙이면 보내지 않는다", async () => {
    const zimage = await run("z-image-turbo-replicate", false);
    expect(zimage.send.mock.calls[0][0]).toBe("https://api.replicate.com/v1/models/prunaai/z-image-turbo/predictions");
    expect(body(zimage.send)).toEqual({ prompt, width: 1024, height: 1024, num_inference_steps: 8, output_format: "png" });
    const send = vi.fn<typeof fetch>();
    await expect(createFluxAdapter(send).generate({ apiKey: replicateKey, prompt, model: "z-image-turbo-replicate", reference }))
      .rejects.toMatchObject({ code: "generation_not_sent", keepPending: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("xAI·Ideogram·Recraft는 공식 입력 칸만 보내고, 글만 받는 모델은 참조를 붙이면 보내지 않는다", async () => {
    const grok = await run("grok-imagine-image-2", true);
    expect(grok.send.mock.calls[0][0]).toBe("https://api.replicate.com/v1/models/xai/grok-imagine-image-2/predictions");
    expect(body(grok.send)).toEqual({ prompt, aspect_ratio: "1:1", resolution: "1k", quality: "medium", image: uri() });
    expect(body((await run("grok-imagine-image", false)).send)).toEqual({ prompt, aspect_ratio: "1:1" });
    const large = await sharp({ create: { width: 2048, height: 2048, channels: 3, background: "#445566" } }).png().toBuffer();
    for (const model of ["ideogram-v4-turbo", "ideogram-v4-quality"] as const) {
      const ideogram = await run(model, false, large);
      expect(body(ideogram.send)).toEqual({ prompt, resolution: "2048x2048" });
      expect(ideogram.generated.png).toMatchObject({ width: 2048, height: 2048 });
    }
    expect(body((await run("recraft-v4.1", false)).send)).toEqual({ prompt, size: "1024x1024" });
    const send = vi.fn<typeof fetch>();
    for (const model of ["ideogram-v4-turbo", "recraft-v4.1"] as const) {
      await expect(createFluxAdapter(send).generate({ apiKey: replicateKey, prompt, model, reference })).rejects.toMatchObject({ code: "generation_not_sent" });
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("출력 형식 칸이 없는 모델의 JPEG 결과도 받은 그대로 보관한다", async () => {
    const { generated } = await run("flux-3.1-image", false, jpeg, "image/jpeg");
    expect(generated.source?.meta).toMatchObject({ mime: "image/jpeg", width: 1024, height: 1024 });
  });
});

describe("fal 새 모델 입력 칸", () => {
  it("Seedream 4는 공통 칸만, 참조는 /edit의 image_urls로 보낸다", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(falReply(jpeg, "image/jpeg"));
    const generated = await createSeedreamAdapter(send).generate({ apiKey: falKey, prompt, reference, model: "seedream-4" });
    expect(send.mock.calls[0][0]).toBe("https://fal.run/fal-ai/bytedance/seedream/v4/edit");
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toEqual({ prompt, image_size: { width: 1024, height: 1024 }, num_images: 1,
      sync_mode: true, enable_safety_checker: true, image_urls: [`data:image/webp;base64,${reference.toString("base64")}`] });
    expect(generated.source?.meta.mime).toBe("image/jpeg");
  });

  it("Z-Image Turbo(fal)는 output_format·단계 수를 더하고, 참조를 붙이면 보내지 않는다", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(falReply(png, "image/png"));
    await createSeedreamAdapter(send).generate({ apiKey: falKey, prompt, model: "z-image-turbo-fal" });
    expect(send.mock.calls[0][0]).toBe("https://fal.run/fal-ai/z-image/turbo");
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toEqual({ prompt, image_size: { width: 1024, height: 1024 }, num_images: 1,
      sync_mode: true, enable_safety_checker: true, output_format: "png", num_inference_steps: 8 });
    const blocked = vi.fn<typeof fetch>();
    await expect(createSeedreamAdapter(blocked).generate({ apiKey: falKey, prompt, reference, model: "z-image-turbo-fal" }))
      .rejects.toMatchObject({ code: "generation_not_sent", submission: "not_sent" });
    expect(blocked).not.toHaveBeenCalled();
  });
});

describe("GPT Image 2.6 Flare", () => {
  it("모델 ID만 Flare로 바꿔 같은 Images API로 부르고, 가격표 이름을 따로 남긴다", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ b64_json: png.toString("base64") }] }),
      { status: 200, headers: { "content-type": "application/json" } }));
    await createGptImageAdapter(send).generate({ apiKey: openaiKey, prompt, model: "gpt-image-2.6-flare" });
    expect(send.mock.calls[0][0]).toBe("https://api.openai.com/v1/images/generations");
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toMatchObject({ model: "gpt-image-2.6-flare", size: "1024x1024", n: 1 });
    expect(gptImageEstimate("gpt-image-2.6-flare")).toEqual({ kind: "usage_based", priceTable: "openai-gpt-image-2.6-flare-2026-12-09",
      currency: "USD", unit: "micros" });
  });
});

describe("보낸 뒤 브라우저 연결이 끊겨도 유료 결과를 받는다(2026-12-10 결과 유실 사례)", () => {
  // 공급자에 요청이 나간 직후 바깥 신호(브라우저 연결)를 끊는다. 공급자 요청 신호는 끊기지 않아야 하고 결과는 정상으로 돌아와야 한다.
  const cut = (outer: AbortController, reply: () => Response) => vi.fn<typeof fetch>((_, init) => {
    outer.abort();
    expect(init?.signal?.aborted).toBe(false);
    return Promise.resolve(reply());
  });

  it("Replicate", async () => {
    const outer = new AbortController();
    const send = vi.fn<typeof fetch>().mockImplementationOnce((_, init) => { outer.abort(); expect(init?.signal?.aborted).toBe(false); return Promise.resolve(done()); })
      .mockImplementationOnce((_, init) => { expect(init?.signal?.aborted).toBe(false); return Promise.resolve(file(png, "image/png")); });
    const generated = await createFluxAdapter(send).generate({ apiKey: replicateKey, prompt, model: "flux-2-klein-4b", outerSignal: outer.signal });
    expect(generated.png).toMatchObject({ width: 1024, height: 1024 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("fal", async () => {
    const outer = new AbortController();
    const send = cut(outer, () => falReply(png, "image/png"));
    const generated = await createSeedreamAdapter(send).generate({ apiKey: falKey, prompt, model: "z-image-turbo-fal" }, outer.signal);
    expect(generated.source?.meta).toMatchObject({ width: 1024, height: 1024 });
  });

  it("OpenAI", async () => {
    const outer = new AbortController();
    const send = cut(outer, () => new Response(JSON.stringify({ data: [{ b64_json: png.toString("base64") }] }),
      { status: 200, headers: { "content-type": "application/json" } }));
    const generated = await createGptImageAdapter(send).generate({ apiKey: openaiKey, prompt, model: "gpt-image-2.6-flare", outerSignal: outer.signal });
    expect(generated.png).toMatchObject({ width: 1024, height: 1024 });
  });

  it("보내기 전에 이미 끊겼으면 세 공급자 모두 보내지 않는다", async () => {
    const gone = AbortSignal.abort();
    const send = vi.fn<typeof fetch>();
    await expect(createFluxAdapter(send).generate({ apiKey: replicateKey, prompt, model: "flux-2-klein-4b", outerSignal: gone }))
      .rejects.toMatchObject({ code: "generation_not_sent" });
    await expect(createSeedreamAdapter(send).generate({ apiKey: falKey, prompt, model: "z-image-turbo-fal" }, gone))
      .rejects.toMatchObject({ code: "generation_not_sent" });
    await expect(createGptImageAdapter(send).generate({ apiKey: openaiKey, prompt, model: "gpt-image-2.6-flare", outerSignal: gone }))
      .rejects.toMatchObject({ code: "generation_not_sent" });
    expect(send).not.toHaveBeenCalled();
  });
});
