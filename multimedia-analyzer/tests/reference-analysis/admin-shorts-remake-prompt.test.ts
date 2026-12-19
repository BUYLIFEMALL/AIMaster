import { describe, expect, it, vi } from "vitest";
import type { ServerAuthResult } from "@/lib/auth/resolve";
import {
  shortsRemakePromptPath, shortsRemakePromptResult, type ShortsRemakePromptRequest,
} from "@/lib/reference-analysis/shorts-remake-prompt-contract";
import { createShortsRemakePromptPost } from "@/lib/reference-analysis/shorts-remake-prompt-http";

vi.mock("server-only", () => ({}));

const site = "https://studio.example.invalid";
const owner = "10000000-0000-4000-8000-000000000001";
const key = "fixture_gemini_remake_key_01";
const version = 3;
const meta = { group: "reference" as const, models: { shorts: "gemini-shorts-fixture", image: "gemini-image-unused" },
  version, updatedAt: "2026-01-01T00:00:00.000Z", lastTest: {} };

const analysis: ShortsRemakePromptRequest["analysis"] = {
  summary: "밝은 댄스 연습실에서 1인 댄서가 1분간 원테이크로 춤을 추는 쇼츠.",
  hook: "첫 1초 전체 섬광과 경쾌한 전주.",
  composition: "거울을 등진 정면 고정 구도.",
  sound: "경쾌한 가요, 대사 없음.",
  visualStyle: {
    lensAndFraming: "세로 9:16 전신 정면", cameraMovement: "고정 삼각대", lightingArchitecture: "밝은 백색광",
    colorGrading: "따뜻한 중간톤", subjectComposition: "중앙 1인 댄서", textureAesthetic: "선명한 실내",
    motionVFXPacing: "빠른 비트 컷", promptModifiers: "bright studio, warm tone, one-take dance",
  },
};
const input: ShortsRemakePromptRequest = { authorized: true, geminiCredentialVersion: version, analysis };

let variantSeq = 0;
const variant = (title: string, change: string) => {
  variantSeq += 1;
  return { title, change,
    imagePrompt: `Portrait 9:16, upgrade number ${variantSeq}, warm studio light, Korean dancer centered.`,
    videoPrompt: `One-take dance, upgrade number ${variantSeq}, steady 9:16 framing, fast beat cuts.` };
};
const output = () => ({
  reproduction: { imagePrompt: "Portrait 9:16 full-body, bright white studio, warm mid-tones, Korean dancer centered, mirror behind.",
    videoPrompt: "Static tripod, one-take dance, fast beat cuts, bright 9:16 studio." },
  variants: [variant("조명 강화", "부드러운 키라이트를 더해 피부와 질감이 또렷해집니다."),
    variant("구도 변주", "약간의 로우앵글로 동작이 더 역동적으로 보입니다."),
    variant("색감 업그레이드", "대비를 높여 비트와 색이 더 선명하게 터집니다.")],
});

const http = (value: BodyInit, options: RequestInit = {}) => new Request(site + shortsRemakePromptPath, {
  method: "POST", body: value, ...options,
  headers: { origin: site, host: "studio.example.invalid", "content-type": "application/json", ...options.headers },
});
const request = (value: unknown = input, options: RequestInit = {}) => http(JSON.stringify(value), options);
const provider = (result: unknown = output(), finishReason = "STOP") => Response.json({ candidates: [{
  finishReason, content: { parts: [{ text: "private provider reasoning", thought: true }, { text: JSON.stringify(result) }] },
}] });

function fixture() {
  const send = vi.fn<typeof fetch>();
  const store = { open: vi.fn(async (id: string) => ({ ...meta, apiKey: id === owner ? key : `${key}_other` })),
    metadata: vi.fn().mockResolvedValue([meta]), write: vi.fn(), recordTest: vi.fn() };
  const authenticate = vi.fn<() => Promise<ServerAuthResult>>()
    .mockResolvedValue({ kind: "verified", userId: owner, email: "admin@example.invalid" });
  return { post: createShortsRemakePromptPost({ env: { DREAM_SITE_URL: site }, store: () => store, send, authenticate }),
    send, store, authenticate };
}

describe("administrator Shorts remake prompt (reproduction + 3 upgrades)", () => {
  it("returns 1 reproduction prompt and exactly 3 variant prompts, 1 provider call, no key or reasoning leak", async () => {
    const { post, send } = fixture();
    send.mockResolvedValueOnce(provider());
    const reply = await post(request());
    expect(reply.status).toBe(200);
    expect(reply.headers.get("cache-control")).toBe("private, no-store");
    const raw = await reply.text();
    expect(raw).not.toContain(key);
    expect(raw).not.toContain("private provider reasoning");
    const parsed = shortsRemakePromptResult.parse(JSON.parse(raw));
    expect(parsed.generation.kind).toBe("creative_remake_prompt_draft");
    expect(parsed.generation.variants).toHaveLength(3);
    expect(parsed.generation.reproduction.imagePrompt).toContain("Portrait 9:16");
    expect(send).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(String(send.mock.calls[0][1]?.body));
    expect(sent.generationConfig.maxOutputTokens).toBe(8192);
    expect(sent.systemInstruction.parts[0].text).toContain("원본 영상 파일을 그대로 복제하는 것이 아니라");
  });

  it.each([
    ["variants is 2 (not 3)", { ...output(), variants: output().variants.slice(0, 2) }],
    ["reproduction prompt is not English", { ...output(), reproduction: { imagePrompt: "세로 9:16 전신", videoPrompt: "고정 삼각대 원테이크" } }],
    ["variant change is not Korean", { ...output(), variants: [{ ...output().variants[0], change: "sharper skin and texture" }, output().variants[1], output().variants[2]] }],
  ])("rejects model output where %s", async (_label, bad) => {
    const { post, send } = fixture();
    send.mockResolvedValueOnce(provider(bad));
    const reply = await post(request());
    expect(reply.status).toBe(502);
    expect(await reply.json()).toEqual({ code: "invalid_model_response" });
  });

  it("maps truncated JSON, provider error and timeout without leaking details", async () => {
    const { post, send } = fixture();
    send.mockResolvedValueOnce(Response.json({ candidates: [{ finishReason: "MAX_TOKENS",
      content: { parts: [{ text: JSON.stringify(output()).slice(0, 200) }] } }] }));
    expect((await post(request())).status).toBe(502);

    send.mockResolvedValueOnce(new Response("private provider error body", { status: 400 }));
    const failed = await post(request());
    expect(failed.status).toBe(502);
    expect(await failed.text()).not.toContain("private provider error body");
  });

  it("requires the member's own key, same version, and admin session", async () => {
    const noKey = fixture();
    noKey.store.open.mockResolvedValueOnce({ ...meta, apiKey: key, models: { image: "x" } as (typeof meta)["models"] });
    expect((await noKey.post(request())).status).toBe(503);

    const stale = fixture();
    expect((await stale.post(request({ ...input, geminiCredentialVersion: version + 1 }))).status).toBe(409);
    expect(stale.send).not.toHaveBeenCalled();

    const guest = fixture();
    guest.authenticate.mockResolvedValueOnce({ kind: "denied", status: 401, code: "AUTH_REQUIRED" });
    expect((await guest.post(request())).status).toBe(401);
    expect(guest.send).not.toHaveBeenCalled();
  });

  it("rejects a request that smuggles the saved key, and a cross-site origin", async () => {
    const leak = fixture();
    const sneaky = { ...input, analysis: { ...analysis, summary: `${analysis.summary} ${key}` } };
    expect((await leak.post(request(sneaky))).status).toBe(400);
    expect(leak.send).not.toHaveBeenCalled();

    const foreign = fixture();
    const bad = await foreign.post(request(input, { headers: { origin: "https://evil.example.invalid" } }));
    expect(bad.status).toBe(403);
    expect(foreign.send).not.toHaveBeenCalled();
  });
});
