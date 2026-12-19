import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createAdminAudioUploadProvider, sameSha256 } = await import("@/lib/reference-analysis/admin-audio-upload-provider");
const { AudioUploadError } = await import("@/lib/reference-analysis/admin-audio-media");

const bytes = Buffer.from("RIFF fake wav bytes for provider hash check");
const raw = createHash("sha256").update(bytes).digest();
const ownBase64 = raw.toString("base64");
const hex = raw.toString("hex");
const hexBase64 = Buffer.from(hex, "utf8").toString("base64");

describe("sameSha256", () => {
  it("accepts the three encodings of the same digest", () => {
    expect(sameSha256(ownBase64, ownBase64)).toBe(true);
    expect(sameSha256(hex, ownBase64)).toBe(true);
    expect(sameSha256(hex.toUpperCase(), ownBase64)).toBe(true);
    expect(sameSha256(hexBase64, ownBase64)).toBe(true);
  });
  it("rejects a different digest in every encoding", () => {
    const other = createHash("sha256").update("other").digest();
    expect(sameSha256(other.toString("base64"), ownBase64)).toBe(false);
    expect(sameSha256(other.toString("hex"), ownBase64)).toBe(false);
    expect(sameSha256(Buffer.from(other.toString("hex")).toString("base64"), ownBase64)).toBe(false);
    expect(sameSha256("", ownBase64)).toBe(false);
    expect(sameSha256(hex, "not-a-digest")).toBe(false);
  });
});

describe("Gemini file preparation with provider sha256Hash", () => {
  let dir = "";
  afterEach(async () => { if (dir) await rm(dir, { recursive: true, force: true }); });

  async function run(sha256Hash: string | undefined) {
    dir = await mkdtemp(join(tmpdir(), "audio-sha-"));
    const path = join(dir, "a.wav");
    await writeFile(path, bytes);
    const origin = "https://generativelanguage.googleapis.com";
    const send = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target === `${origin}/upload/v1beta/files` && init?.method === "POST")
        return new Response(null, { status: 200, headers: { "x-goog-upload-url": `${origin}/upload/v1beta/files?upload_id=x` } });
      if (target.startsWith(`${origin}/upload/v1beta/files?`)) {
        const reader = (init!.body as ReadableStream<Uint8Array>).getReader();
        while (!(await reader.read()).done) { /* drain */ }
        return Response.json({ file: { name: "files/abc123" } });
      }
      return Response.json({ name: "files/abc123", uri: `${origin}/v1beta/files/abc123`, mimeType: "audio/wav",
        sizeBytes: String(bytes.length), state: "ACTIVE", ...(sha256Hash === undefined ? {} : { sha256Hash }) });
    });
    const provider = createAdminAudioUploadProvider(send as unknown as typeof fetch);
    return provider.upload("k", { path, sizeBytes: bytes.length, mime: "audio/wav", sha256: ownBase64,
      measurement: {} as never }, new AbortController().signal, async () => undefined, async () => undefined);
  }

  it("accepts Gemini's base64-of-hex hash (production 2026-12-02 shape)", async () => {
    await expect(run(hexBase64)).resolves.toEqual({ fileUri: "https://generativelanguage.googleapis.com/v1beta/files/abc123", mime: "audio/wav" });
  });
  it("still accepts a raw base64 hash and a missing hash", async () => {
    await expect(run(ownBase64)).resolves.toMatchObject({ mime: "audio/wav" });
    await expect(run(undefined)).resolves.toMatchObject({ mime: "audio/wav" });
  });
  it("still rejects a hash for different bytes", async () => {
    const wrong = Buffer.from(createHash("sha256").update("x").digest("hex")).toString("base64");
    await expect(run(wrong)).rejects.toBeInstanceOf(AudioUploadError);
    await expect(run(wrong)).rejects.toMatchObject({ code: "invalid_provider_file" });
  });
});
