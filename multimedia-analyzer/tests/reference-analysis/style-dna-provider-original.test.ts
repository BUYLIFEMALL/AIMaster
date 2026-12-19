import { createHash } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { createStyleDnaProvider, styleDnaProviderOriginal, styleDnaProviderOriginalMaxBytes, styleDnaProviderOriginalMaxSide } from "@/lib/reference-analysis/style-dna-provider";

vi.mock("server-only", () => ({}));

// P2-02 A1: the provider image is kept exactly as received; only its sniffed format, size and hash are described.
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const solid = () => sharp({ create: { width: 40, height: 30, channels: 3, background: { r: 10, g: 120, b: 200 } } });

describe("공급자 원본 보존(P2-02 A1)", () => {
  it("PNG·JPEG·WebP를 바이트 그대로 두고 형식·크기·해시만 적는다", async () => {
    for (const [mime, bytes] of [["image/png", await solid().png().toBuffer()], ["image/jpeg", await solid().jpeg().toBuffer()],
      ["image/webp", await solid().webp().toBuffer()]] as const) {
      const kept = await styleDnaProviderOriginal(bytes, mime);
      expect(kept.bytes).toBe(bytes);
      expect(kept.meta).toEqual({ mime, sha256: sha(bytes), width: 40, height: 30, byteLength: bytes.length });
    }
  });
  it("선언 형식과 실제 바이트가 다르거나, 비었거나, 16 MiB를 넘거나, 그림이 아니면 거절한다", async () => {
    const png = await solid().png().toBuffer();
    await expect(styleDnaProviderOriginal(png, "image/jpeg")).rejects.toThrow();
    await expect(styleDnaProviderOriginal(await solid().webp().toBuffer(), "image/png")).rejects.toThrow();
    await expect(styleDnaProviderOriginal(Buffer.alloc(0), "image/png")).rejects.toThrow();
    await expect(styleDnaProviderOriginal(Buffer.concat([png, Buffer.alloc(styleDnaProviderOriginalMaxBytes)]), "image/png")).rejects.toThrow();
    await expect(styleDnaProviderOriginal(Buffer.from("not an image at all"), "image/png")).rejects.toThrow();
  });
  it("Gemini 시험 이미지는 응답 MIME(JPEG 포함) 그대로 원본을 돌려주고, 미리보기는 WebP로 따로 만든다", async () => {
    const jpeg = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#884422" } }).jpeg().toBuffer();
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [
      { inlineData: { mimeType: "image/jpeg", data: jpeg.toString("base64") } }] } }] }));
    const result = await createStyleDnaProvider(send).test({ model: "gemini-3.1-flash-lite-image" }, "A quiet harbor.", undefined,
      { key: "fixture-key", model: "gemini-fixture" });
    expect(result.mime).toBe("image/webp");
    expect(result.source?.bytes.equals(jpeg)).toBe(true);
    expect(result.source?.meta).toEqual({ mime: "image/jpeg", sha256: sha(jpeg), width: 64, height: 64, byteLength: jpeg.length });
    expect(result.sha256).not.toBe(result.source?.meta.sha256);
  });
  it("Gemini가 형식을 다르게 선언하면 원본도 미리보기도 만들지 않는다", async () => {
    const png = await solid().png().toBuffer();
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [
      { inlineData: { mimeType: "image/jpeg", data: png.toString("base64") } }] } }] }));
    await expect(createStyleDnaProvider(send).test({ model: "gemini-3.1-flash-lite-image" }, "x", undefined,
      { key: "fixture-key", model: "gemini-fixture" })).rejects.toMatchObject({ code: "invalid_model_response" });
  });
  it("가로·세로 각각 16,384까지 받고 16,385는 저장 전에 거절한다(원본 표 CHECK와 같은 한도)", async () => {
    const strip = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#204060" } }).png().toBuffer();
    expect(styleDnaProviderOriginalMaxSide).toBe(16384);
    for (const [w, h] of [[16384, 16], [16, 16384]]) expect((await styleDnaProviderOriginal(await strip(w, h), "image/png")).meta).toMatchObject({ width: w, height: h });
    for (const [w, h] of [[16385, 16], [16, 16385]]) await expect(styleDnaProviderOriginal(await strip(w, h), "image/png")).rejects.toThrow("Provider image side limit");
    // Gemini: the oversized answer is a provider error (settled on its request id), not a store failure.
    const wide = await strip(16385, 16);
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [
      { inlineData: { mimeType: "image/png", data: wide.toString("base64") } }] } }] }));
    await expect(createStyleDnaProvider(send).test({ model: "gemini-3.1-flash-lite-image" }, "x", undefined,
      { key: "fixture-key", model: "gemini-fixture" })).rejects.toMatchObject({ code: "invalid_model_response" });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
