import sharp from "sharp";
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createFluxAdapter, fluxEndpoint, fluxEstimate, fluxOutput } from "@/lib/reference-analysis/style-dna-flux-provider";

// 2026-12-09 Replicate 전환: 예측 한 번 만들기(Prefer: wait), 끝나지 않았으면 같은 예측 상태 주소만 다시 읽기,
// 결과는 replicate.delivery 주소 하나.
vi.mock("server-only", () => ({}));
const request = { apiKey: "r8_SyntheticReplicateToken0001", prompt: "A warm street" };
const output = "https://replicate.delivery/xezq/fixture/out.png";
const getUrl = "https://api.replicate.com/v1/predictions/fixture";
const cancelUrl = "https://api.replicate.com/v1/predictions/fixture/cancel";
const prediction = (status: string, extra: Record<string, unknown> = {}) =>
  Response.json({ id: "fixture", status, urls: { get: getUrl, cancel: cancelUrl }, ...extra }, { status: 201 });
const done = (url: unknown = output) => prediction("succeeded", { output: url });
const file = (bytes: Buffer, contentType = "image/png") => new Response(new Uint8Array(bytes), { headers: { "content-type": contentType } });
let png: Buffer;
beforeAll(async () => {
  png = await sharp({ create: { width: fluxOutput.width, height: fluxOutput.height, channels: 3, background: "#72a3b2" } }).png().toBuffer();
});

describe("FLUX.2 pro provider boundary (Replicate)", () => {
  it("rounds reference and output independently, caps one reference at 4 MP, and prices zero references accurately", () => {
    expect(fluxEstimate()).toMatchObject({ priceTable: "replicate-flux2-pro-2026-12-09", referenceCount: 0, totalMicros: 30_000 });
    expect(fluxEstimate({ width: 1024, height: 1024 })).toMatchObject({ referenceCount: 1, totalMicros: 45_000 });
    expect(fluxEstimate({ width: 1025, height: 1024 }, { width: 1025, height: 1024 }))
      .toMatchObject({ outputMicros: 45_000, referenceMicros: 30_000, totalMicros: 75_000 });
    expect(fluxEstimate({ width: 3000, height: 3000 }).referenceMicros).toBe(60_000);
    expect(() => fluxEstimate({ width: Infinity, height: 1024 })).toThrow();
  });

  it("creates one prediction with a Bearer token, waits synchronously, sends the reference as a data URI and keeps the PNG", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(done()).mockResolvedValueOnce(file(png));
    const reference = Buffer.from("fixture reference");
    const generated = await createFluxAdapter(send).generate({ ...request, reference });
    expect(send.mock.calls.map(([url]) => url)).toEqual([fluxEndpoint, output]);
    expect(fluxEndpoint).toBe("https://api.replicate.com/v1/models/black-forest-labs/flux-2-pro/predictions");
    const init = send.mock.calls[0][1];
    expect(init).toMatchObject({ method: "POST", credentials: "omit", redirect: "error", cache: "no-store" });
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe(`Bearer ${request.apiKey}`);
    expect(headers.get("prefer")).toBe("wait=30");
    // 2026-12-09: 공식 flux-2-pro 스키마는 width/height 대신 resolution("1 MP")·aspect_ratio를 받는다.
    expect(JSON.parse(String(init?.body))).toEqual({ input: { prompt: request.prompt, aspect_ratio: "1:1", resolution: "1 MP",
      output_format: "png", safety_tolerance: 2, input_images: [`data:image/webp;base64,${reference.toString("base64")}`] } });
    const download = send.mock.calls[1][1];
    expect(download).toMatchObject({ credentials: "omit", redirect: "error", cache: "no-store" });
    expect(new Headers(download?.headers).get("authorization")).toBeNull();
    expect(generated.png).toEqual({ width: 1024, height: 1024, byteLength: png.length,
      sha256: createHash("sha256").update(png).digest("hex") });
    expect(generated.image).toMatchObject({ width: 1024, height: 1024, mime: "image/webp" });
    // P2-02 A1: the provider PNG is kept byte for byte.
    expect(generated.source.bytes.equals(png)).toBe(true);
  });

  it("polls only the same prediction's status address until it succeeds, without creating another prediction", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(prediction("starting")).mockResolvedValueOnce(prediction("processing"))
      .mockResolvedValueOnce(done([output])).mockResolvedValueOnce(file(png));
    await expect(createFluxAdapter(send).generate(request)).resolves.toHaveProperty("image.mime", "image/webp");
    expect(send.mock.calls.map(([url]) => url)).toEqual([fluxEndpoint, getUrl, getUrl, output]);
    expect(JSON.parse(String(send.mock.calls[0][1]?.body)).input).not.toHaveProperty("input_images");
    expect(send.mock.calls[1][1]).toMatchObject({ method: "GET" });
    expect(new Headers(send.mock.calls[1][1]?.headers).get("prefer")).toBeNull();
  }, 10_000);

  it("stops at the deadline as a lost result, keeps the reservation and asks Replicate to cancel once", async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async url =>
      url === cancelUrl ? new Response(null, { status: 200 }) : prediction("processing"));
    await expect(createFluxAdapter(send, { deadlineMs: 50 }).generate(request)).rejects
      .toMatchObject({ code: "generation_result_lost", keepPending: true });
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(send.mock.calls.filter(([url]) => url === fluxEndpoint)).toHaveLength(1);
    expect(send.mock.calls.filter(([url]) => url === cancelUrl)).toHaveLength(1);
  });

  it.each([
    "https://example.invalid/out.png",
    "https://replicate.delivery.example.invalid/out.png",
    "http://replicate.delivery/out.png",
    "https://user@replicate.delivery/out.png",
    ["https://replicate.delivery/a.png", "https://replicate.delivery/b.png"],
  ])("rejects a result address outside Replicate delivery", async url => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(done(url));
    await expect(createFluxAdapter(send).generate(request)).rejects.toMatchObject({ code: "invalid_model_response", keepPending: true });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    () => new Response(null, { status: 403 }),
    () => new Response(null, { status: 302, headers: { location: "https://outside.invalid" } }),
    () => new Response("invalid", { headers: { "content-type": "image/png" } }),
    () => file(png, "text/plain"),
  ])("does not accept image failure or follow redirects", async reply => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(done()).mockResolvedValueOnce(reply());
    await expect(createFluxAdapter(send).generate(request)).rejects.toMatchObject({ keepPending: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("distinguishes an uncertain submit, a lost body, a failed prediction, moderation, credit, busy and plain rejection", async () => {
    const lost = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error("lost"));
    await expect(createFluxAdapter(lost).generate(request)).rejects.toMatchObject({ code: "generation_submission_unknown", keepPending: true });
    const server = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 502 }));
    await expect(createFluxAdapter(server).generate(request)).rejects.toMatchObject({ code: "generation_submission_unknown", keepPending: true });
    const hung = vi.fn<typeof fetch>().mockImplementationOnce(async () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array([123])); } })));
    await expect(createFluxAdapter(hung, { deadlineMs: 20 }).generate(request)).rejects
      .toMatchObject({ code: "generation_result_lost", keepPending: true });
    const reset = () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array([123])); c.error(new Error("reset")); } }),
      { headers: { "content-type": "image/png" } });
    const cut = vi.fn<typeof fetch>().mockResolvedValueOnce(reset());
    await expect(createFluxAdapter(cut).generate(request)).rejects.toMatchObject({ code: "generation_result_lost", keepPending: true });
    const imageCut = vi.fn<typeof fetch>().mockResolvedValueOnce(done()).mockResolvedValueOnce(reset());
    await expect(createFluxAdapter(imageCut).generate(request)).rejects.toMatchObject({ code: "generation_result_lost", keepPending: true });
    const failed = vi.fn<typeof fetch>().mockResolvedValueOnce(prediction("failed", { error: "Prediction interrupted" }));
    await expect(createFluxAdapter(failed).generate(request)).rejects.toMatchObject({ code: "provider_rejected", keepPending: false });
    const flagged = vi.fn<typeof fetch>().mockResolvedValueOnce(prediction("failed", { error: "Input flagged as sensitive (E005)" }));
    await expect(createFluxAdapter(flagged).generate(request)).rejects.toMatchObject({ code: "content_rejected", keepPending: false });
    const credit = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ detail: "Insufficient credit" }, { status: 402 }));
    await expect(createFluxAdapter(credit).generate(request)).rejects.toMatchObject({ code: "provider_credit_exhausted", keepPending: false });
    const busy = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 429 }));
    await expect(createFluxAdapter(busy).generate(request)).rejects.toMatchObject({ code: "provider_busy", keepPending: false });
    const denied = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ detail: "Invalid token" }, { status: 401 }));
    await expect(createFluxAdapter(denied).generate(request)).rejects.toMatchObject({ code: "provider_rejected", keepPending: false });
    const odd = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ status: "queued" }, { status: 201 }));
    await expect(createFluxAdapter(odd).generate(request)).rejects.toMatchObject({ code: "invalid_model_response", keepPending: true });
    const wrongSize = vi.fn<typeof fetch>().mockResolvedValueOnce(done()).mockResolvedValueOnce(file(
      await sharp({ create: { width: 512, height: 512, channels: 3, background: "#000" } }).png().toBuffer()));
    await expect(createFluxAdapter(wrongSize).generate(request)).rejects.toMatchObject({ code: "invalid_model_response", keepPending: true });
  });
});
