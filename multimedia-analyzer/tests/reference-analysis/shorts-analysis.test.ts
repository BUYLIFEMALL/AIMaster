import { describe, expect, it, vi } from "vitest";
import {
  SHORTS_ANALYSIS_URI, SHORTS_MECHANISMS, SHORTS_TIMELINE, SHORTS_UNCONFIRMED, SHORTS_VISUAL_FIELDS, shortsAnalysisResultSchema,
  shortsEstimateResultSchema, shortsGenerationModifiers, shortsMultiAnalysisResultSchema, shortsReportSchema, youtubeVideoId, type ShortsReport,
} from "@/lib/reference-analysis/shorts-analysis-contract";
import { allowsMultipleYoutubeVideos, createShortsAnalysisHttp as createShortsAnalysisHttpBase } from "@/lib/reference-analysis/shorts-analysis-http";

vi.mock("server-only", () => ({}));

// 멀티미디어 분석 자동화: 운영자 환경변수 키 경로를 없앴다. 옛 시험이 env 로 넣던 합성 키·모델을
// 「회원이 저장한 설정(loadSettings)」으로 바꿔 넘긴다. 모양 검사는 옛 readModelConfig 와 같다.
type ShortsDeps = NonNullable<Parameters<typeof createShortsAnalysisHttpBase>[0]>;
function createShortsAnalysisHttp(deps: ShortsDeps) {
  if (deps.loadSettings || !deps.env) return createShortsAnalysisHttpBase(deps);
  const key = deps.env.DREAM_REFERENCE_GEMINI_API_KEY?.trim();
  const model = deps.env.DREAM_REFERENCE_SHORTS_GEMINI_MODEL?.trim();
  const saved = key && model && /^gemini-[a-z0-9.-]+$/i.test(model) ? { key, model } : undefined;
  return createShortsAnalysisHttpBase({ ...deps, loadSettings: async () => saved });
}

const site = "https://studio.example.com";
const id = "A1b2C3d4E5_";
const input = { url: `https://www.youtube.com/shorts/${id}?si=removed#excluded`, authorized: true };
const settings = {
  DREAM_SITE_URL: site,
  DREAM_REFERENCE_GEMINI_API_KEY: "test-key",
  DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "gemini-test",
};
const authenticate = async () => ({
  kind: "verified", userId: "10000000-0000-4000-8000-000000000011", email: "admin@example.com",
} as const);

function request(body: unknown = input, origin = site, type = "application/json") {
  return new Request(site + SHORTS_ANALYSIS_URI, {
    method: "POST",
    headers: { host: "studio.example.com", origin, "content-type": type },
    body: JSON.stringify(body),
  });
}

const findings = {
  summary: "컵을 책상에 놓는 장면",
  hook: "처음에 컵을 크게 보여 줌",
  composition: "한 사람과 컵이 보임",
  sound: null,
  segments: [{ timestamp: "00:03", evidence: "컵이 책상에 닿는 장면" }],
  draftPrompt: "컵을 들어 올리는 동작을 측면에서 찍는다.",
};

function modelResponse(output: unknown, finishReason = "STOP") {
  return Response.json({ candidates: [{ finishReason, content: {
    parts: [{ thought: true, text: "ignored" }, { text: JSON.stringify(output) }],
  } }] });
}

describe("Shorts video URLs", () => {
  it.each([
    input.url,
    `https://youtu.be/${id}`,
    `https://m.youtube.com/watch?v=${id}&feature=share`,
  ])("extracts the exact video identifier from %s", url => expect(youtubeVideoId(url)).toBe(id));

  it.each([
    `https://youtube.com.example.net/shorts/${id}`,
    `http://youtube.com/shorts/${id}`,
    `https://user@youtube.com/shorts/${id}`,
    `https://youtube.com/watch?v=${id}&v=A1b2C3d4E50`,
    `https://youtube.com/shorts/${id}/extra`,
  ])("rejects unsupported URL %s", url => expect(youtubeVideoId(url)).toBeNull());
});

describe("Shorts admin analysis route", () => {
  it("reads only configuration status for verified administrators without calling the provider", async () => {
    const provider = vi.fn<typeof fetch>();
    const withConfig = createShortsAnalysisHttp({ authenticate, env: settings, fetch: provider });
    const noConfig = createShortsAnalysisHttp({
      authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "invalid" }, fetch: provider,
    });
    const anonymous = createShortsAnalysisHttp({ authenticate: async () => ({ kind: "local" }), env: settings, fetch: provider });
    const available = await withConfig.get();
    expect(available.status).toBe(200);
    expect(available.headers.get("cache-control")).toBe("no-store");
    expect(await available.json()).toEqual({ semantic: { shorts: "configured" } });
    expect(await (await noConfig.get()).json()).toEqual({ semantic: { shorts: "not_configured" } });
    expect((await anonymous.get()).status).toBe(401);
    expect(provider).not.toHaveBeenCalled();
  });

  it("checks authentication, same origin, request type, rights and URL before calling the provider", async () => {
    const provider = vi.fn<typeof fetch>();
    const anonymous = createShortsAnalysisHttp({ authenticate: async () => ({ kind: "local" }), env: settings, fetch: provider }).post;
    const analyze = createShortsAnalysisHttp({ authenticate, env: settings, fetch: provider }).post;
    expect((await anonymous(request())).status).toBe(401);
    expect((await analyze(request(input, "https://other.example.com"))).status).toBe(403);
    expect((await analyze(request(input, site, "text/plain"))).status).toBe(415);
    expect((await analyze(request({ ...input, authorized: false }))).status).toBe(400);
    expect((await analyze(request({ ...input, url: "https://example.com/video" }))).status).toBe(400);
    expect((await analyze(request({ ...input, url: "x".repeat(9_000) }))).status).toBe(413);
    expect(provider).not.toHaveBeenCalled();
  });

  it("reports unavailable configuration without fetching the video or a provider", async () => {
    const provider = vi.fn<typeof fetch>();
    const analyze = createShortsAnalysisHttp({ authenticate, env: { DREAM_SITE_URL: site }, fetch: provider }).post;
    const response = await analyze(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_configured" });
    expect(provider).not.toHaveBeenCalled();
  });

  it("sends only the canonical video reference and validates the returned evidence", async () => {
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({ ...findings, privateField: "discard" }));
    const analyze = createShortsAnalysisHttp({ authenticate, env: settings, fetch: provider }).post;
    const response = await analyze(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ result: { evidence: "youtube_video", findings } });
    expect(provider).toHaveBeenCalledTimes(1);
    const [endpoint, options] = provider.mock.calls[0];
    expect(endpoint).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent");
    expect(options?.headers).toMatchObject({ "x-goog-api-key": "test-key" });
    expect(options?.redirect).toBe("error");
    const body = JSON.parse(String(options?.body));
    expect(body.contents[0].parts[0]).toEqual({ fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` } });
    expect(String(options?.body)).not.toContain("removed");
    expect(String(options?.body)).not.toContain("test-key");
  });

  it("keeps provider errors private and rejects incomplete or invalid findings", async () => {
    const provider = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("private error details", { status: 400 }))
      .mockResolvedValueOnce(modelResponse(findings, "MAX_TOKENS"))
      .mockResolvedValueOnce(modelResponse({ ...findings, segments: [{ timestamp: "00:99", evidence: "invalid" }] }));
    const analyze = createShortsAnalysisHttp({ authenticate, env: settings, fetch: provider }).post;
    for (const error of ["provider_error", "invalid_response", "invalid_response"]) {
      const response = await analyze(request());
      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ error });
    }
  });
});

// Tester D3: Gemini 거절을 키·권한, 사용 한도, 그 밖의 실패로 나눈다.
// 키 거절은 앱 로그인 거절(401·403)과 섞이지 않게 422로 내리고, 400은 API_KEY_INVALID일 때만 키 거절로 본다. 원문·키는 내보내지 않는다.
describe("Shorts admin analysis provider failure kinds (Tester D3)", () => {
  const keyInvalid = { error: { code: 400, status: "INVALID_ARGUMENT", message: "API key not valid. secret-detail",
    details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "API_KEY_INVALID" }] } };
  it.each([
    ["401", () => new Response("denied secret-detail", { status: 401 }), "invalid_key", 422],
    ["403", () => new Response("permission secret-detail", { status: 403 }), "invalid_key", 422],
    ["400 + API_KEY_INVALID", () => Response.json(keyInvalid, { status: 400 }), "invalid_key", 422],
    ["400 그 밖(영상 접근 등)", () => Response.json({ error: { code: 400, status: "INVALID_ARGUMENT", message: "secret-detail" } }, { status: 400 }), "provider_error", 502],
    ["400 JSON 아님", () => new Response("secret-detail", { status: 400 }), "provider_error", 502],
    ["429", () => new Response("quota secret-detail", { status: 429 }), "quota_exceeded", 429],
    ["500", () => new Response("secret-detail", { status: 500 }), "provider_error", 502],
    ["503", () => new Response("secret-detail", { status: 503 }), "provider_error", 502],
  ] as const)("%s → %s", async (_label, reply, error, status) => {
    const provider = vi.fn<typeof fetch>().mockResolvedValueOnce(reply());
    const response = await createShortsAnalysisHttp({ authenticate, env: settings, fetch: provider }).post(request());
    expect(response.status).toBe(status);
    const text = await response.text();
    expect(text).toBe(JSON.stringify({ error }));
    expect(text).not.toContain("secret-detail");
    expect(text).not.toContain("test-key");
    expect(provider).toHaveBeenCalledTimes(1);
  });
});

// P1-08-SHORTS-MULTI-VIDEO-ANALYSIS-API: {urls} 1~3개 묶음 분석. 기존 {url} 단건은 위 시험과 아래 보존 시험으로 고정한다.
describe("Shorts admin multi-video analysis", () => {
  const ids = ["A1b2C3d4E5_", "B2c3D4e5F6-", "C3d4E5f6G7h"] as const;
  // 영상마다 다른 별칭 주소 형식을 쓴다(si·feature 같은 추적 값은 Gemini로 가지 않아야 한다).
  const urlsFor = (count: number) => [
    `https://www.youtube.com/shorts/${ids[0]}?si=removed`,
    `https://youtu.be/${ids[1]}`,
    `https://m.youtube.com/watch?v=${ids[2]}&feature=share`,
  ].slice(0, count);
  const multiFindings = (count: number) => ({
    ...findings,
    segments: Array.from({ length: count }, (_, index) => ({ video: index + 1, timestamp: `00:0${index + 1}`, evidence: `영상 ${index + 1}의 첫 동작` })),
  });
  const create = (provider: typeof fetch, model = "gemini-2.5-flash") =>
    createShortsAnalysisHttp({ authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: model }, fetch: provider }).post;
  const sentBody = (provider: ReturnType<typeof vi.fn<typeof fetch>>) => JSON.parse(String(provider.mock.calls[0][1]?.body));

  it.each([1, 2, 3])("sends %i videos in one ordered Gemini request and returns their ids with 1-based sources", async count => {
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({
      ...multiFindings(count), privateField: "discard",
      segments: multiFindings(count).segments.map(segment => ({ ...segment, extra: "discard" })),
    }));
    const response = await create(provider)(request({ urls: urlsFor(count), authorized: true }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ result: { evidence: "youtube_video", videoIds: ids.slice(0, count), findings: multiFindings(count) } });
    expect(shortsMultiAnalysisResultSchema.safeParse(body.result).success).toBe(true);
    // 기존 화면 검사 모양으로 읽어도 깨지지 않는다(새 키만 빠짐).
    const legacy = shortsAnalysisResultSchema.safeParse(body.result);
    expect(legacy.success).toBe(true);
    expect(legacy.data?.findings.segments[0]).toEqual({ timestamp: "00:01", evidence: "영상 1의 첫 동작" });

    expect(provider).toHaveBeenCalledTimes(1);
    const sent = sentBody(provider);
    expect(sent.contents).toHaveLength(1);
    expect(sent.contents[0].parts).toEqual([
      ...ids.slice(0, count).flatMap((id, index) => [
        { text: `[영상 ${index + 1}]` }, { fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` } },
      ]),
      { text: `이 영상 ${count}개의 공통 패턴과 영상별 시간대 근거를 분석해 주세요.` },
    ]);
    expect(sent.systemInstruction.parts[0].text).toContain(`공개 YouTube 쇼츠 ${count}개를 함께 분석`);
    expect(sent.systemInstruction.parts[0].text).toContain(`video: 영상 번호(1~${count})`);
    expect(sent.generationConfig).toEqual({ responseMimeType: "application/json", maxOutputTokens: 32768 });
    for (const hidden of ["removed", "feature=share", "youtu.be", "test-key"]) expect(JSON.stringify(sent)).not.toContain(hidden);
  });

  it("keeps the single {url} request, Gemini body and response exactly as before, even on older models", async () => {
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({
        ...findings, segments: [{ video: 1, timestamp: "00:03", evidence: "컵이 책상에 닿는 장면" }],
      }));
      const response = await create(provider, model)(request());
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ result: { evidence: "youtube_video", findings } });
      const sent = sentBody(provider);
      expect(sent.contents).toEqual([{ role: "user", parts: [
        { fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` } },
        { text: "이 영상의 내용과 시간대별 근거를 분석해 주세요." },
      ] }]);
      expect(sent.systemInstruction.parts[0].text.startsWith("공개 YouTube 쇼츠를 분석하고 한국어 JSON만 반환하세요.\n")).toBe(true);
      expect(sent.systemInstruction.parts[0].text).not.toContain("video:");
    }
  });

  it.each([
    ["empty list", { urls: [], authorized: true }],
    ["four videos", { urls: [...urlsFor(3), "https://youtu.be/D4e5F6g7H8i"], authorized: true }],
    ["the same video through an alias URL", { urls: [`https://youtu.be/${ids[0]}`, `https://www.youtube.com/watch?v=${ids[0]}`], authorized: true }],
    ["one unsupported URL", { urls: [urlsFor(1)[0], "https://example.com/video"], authorized: true }],
    ["both url and urls", { url: input.url, urls: urlsFor(1), authorized: true }],
    ["missing urls and url", { authorized: true }],
    ["urls as a string", { urls: input.url, authorized: true }],
    ["a number entry", { urls: [urlsFor(1)[0], 7], authorized: true }],
    ["a blank entry", { urls: [urlsFor(1)[0], "  "], authorized: true }],
    ["an entry over 2048 characters", { urls: [`https://youtu.be/${ids[1]}?x=${"a".repeat(2040)}`], authorized: true }],
    ["missing consent", { urls: urlsFor(2) }],
    ["refused consent", { urls: urlsFor(2), authorized: false }],
    ["an extra key", { urls: urlsFor(2), authorized: true, model: "gemini-1.5-pro" }],
    ["an array body", [{ urls: urlsFor(2), authorized: true }]],
  ])("rejects %s with 400 before calling the provider", async (_label, body) => {
    const provider = vi.fn<typeof fetch>();
    const response = await create(provider)(request(body));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_input" });
    expect(provider).not.toHaveBeenCalled();
  });

  it("checks authentication, origin, content type and size before reading multi-video input", async () => {
    const provider = vi.fn<typeof fetch>();
    const body = { urls: urlsFor(3), authorized: true };
    const anonymous = createShortsAnalysisHttp({ authenticate: async () => ({ kind: "local" }), env: settings, fetch: provider }).post;
    const denied = createShortsAnalysisHttp({
      authenticate: async () => ({ kind: "denied", code: "forbidden", status: 403 }), env: settings, fetch: provider,
    } as unknown as Parameters<typeof createShortsAnalysisHttp>[0]).post;
    expect((await anonymous(request(body))).status).toBe(401);
    expect((await denied(request(body))).status).toBe(403);
    expect((await create(provider)(request(body, "https://other.example.com"))).status).toBe(403);
    expect((await create(provider)(request(body, site, "text/plain"))).status).toBe(415);
    expect((await create(provider)(request({ urls: ["x".repeat(3000), "x".repeat(3000), "x".repeat(3000)], authorized: true }))).status).toBe(413);
    const unconfigured = createShortsAnalysisHttp({ authenticate, env: { DREAM_SITE_URL: site }, fetch: provider }).post;
    const response = await unconfigured(request(body));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_configured" });
    expect(provider).not.toHaveBeenCalled();
  });

  it("accepts three maximum-length URLs inside the existing 8 KiB body limit", async () => {
    const long = ids.map(videoId => `https://www.youtube.com/watch?v=${videoId}&x=${"a".repeat(2048 - 46)}`);
    expect(long.every(url => url.length === 2048)).toBe(true);
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(multiFindings(3)));
    const response = await create(provider)(request({ urls: long, authorized: true }));
    expect(response.status).toBe(200);
    expect((await response.json()).result.videoIds).toEqual([...ids]);
    expect(JSON.stringify(sentBody(provider))).not.toContain("aaaa");
  });

  it.each([
    ["video 0", (segments: object[]) => [{ ...segments[0], video: 0 }]],
    ["a video number beyond the request", (segments: object[]) => [...segments, { video: 3, timestamp: "00:04", evidence: "없는 영상" }]],
    ["a missing video number", (segments: object[]) => [{ timestamp: "00:01", evidence: "출처 없음" }, ...segments.slice(1)]],
    ["a string video number", (segments: object[]) => [{ ...segments[0], video: "1" }]],
    ["a fractional video number", (segments: object[]) => [{ ...segments[0], video: 1.5 }]],
    ["more than 12 segments", () => Array.from({ length: 13 }, () => ({ video: 1, timestamp: "00:01", evidence: "많음" }))],
  ])("rejects model output with %s", async (_label, mutate) => {
    const output = multiFindings(2);
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({ ...output, segments: mutate(output.segments) }));
    const response = await create(provider)(request({ urls: urlsFor(2), authorized: true }));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "invalid_response" });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it.each(["gemini-2.0-flash", "gemini-1.5-pro-002", "gemini-pro", "gemini-2.0-flash-lite"])(
    "returns 422 without calling %s for two or more videos, but still analyzes one", async model => {
      const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(multiFindings(1)));
      const analyze = create(provider, model);
      for (const count of [2, 3]) {
        const response = await analyze(request({ urls: urlsFor(count), authorized: true }));
        expect(response.status).toBe(422);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({ error: "multi_video_unsupported" });
      }
      expect(provider).not.toHaveBeenCalled();
      const single = await analyze(request({ urls: urlsFor(1), authorized: true }));
      expect(single.status).toBe(200);
      expect((await single.json()).result.videoIds).toEqual([ids[0]]);
      expect(provider).toHaveBeenCalledTimes(1);
    });

  it("applies the same model limit to per-owner saved settings", async () => {
    const provider = vi.fn<typeof fetch>();
    const loadSettings = vi.fn(async () => ({ key: "saved-key", model: "gemini-2.0-flash" }));
    const analyze = createShortsAnalysisHttp({ authenticate, env: { DREAM_SITE_URL: site }, fetch: provider, loadSettings }).post;
    const response = await analyze(request({ urls: urlsFor(2), authorized: true }));
    expect(response.status).toBe(422);
    expect(loadSettings).toHaveBeenCalledWith("10000000-0000-4000-8000-000000000011");
    expect(provider).not.toHaveBeenCalled();
  });

  it.each([
    ["gemini-2.5-flash", true], ["gemini-2.5-pro-preview-06-05", true], ["gemini-3-pro", true], ["gemini-3.0-flash", true],
    ["models/gemini-2.5-flash", true], ["GEMINI-2.5-FLASH", true], ["gemini-exp-1206", true], ["gemini-10-ultra", true],
    ["gemini-2.0-flash", false], ["gemini-2-flash", false], ["gemini-1.5-flash-002", false], ["gemini-1.0-pro", false],
    ["gemini-pro", false], ["gemini-pro-vision", false], ["gemini-ultra", false],
  ])("judges %s multi-video support as %s", (model, expected) => {
    expect(allowsMultipleYoutubeVideos(model)).toBe(expected);
  });

  it("keeps provider failures private, does not retry, and reports timeouts", async () => {
    const provider = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("private quota details for B2c3D4e5F6-", { status: 429 }))
      .mockRejectedValueOnce(new TypeError("socket closed with private details"))
      .mockResolvedValueOnce(modelResponse(multiFindings(2), "MAX_TOKENS"))
      .mockResolvedValueOnce(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "not json" }] } }] }));
    const analyze = create(provider);
    // Tester D3: 공급자 429는 사용 한도(quota_exceeded, 429)로 나눈다. 원문은 여전히 내보내지 않는다.
    for (const [error, status] of [["quota_exceeded", 429], ["provider_error", 502], ["invalid_response", 502], ["invalid_response", 502]] as const) {
      const response = await analyze(request({ urls: urlsFor(2), authorized: true }));
      expect(response.status).toBe(status);
      expect(await response.text()).toBe(JSON.stringify({ error }));
    }
    expect(provider).toHaveBeenCalledTimes(4);

    const expired = AbortSignal.abort(new DOMException("time limit", "TimeoutError"));
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(expired);
    try {
      const slow = vi.fn<typeof fetch>().mockRejectedValue(new DOMException("aborted", "AbortError"));
      const response = await create(slow)(request({ urls: urlsFor(3), authorized: true }));
      expect(response.status).toBe(504);
      expect(await response.json()).toEqual({ error: "timed_out" });
      expect(timeoutSpy).toHaveBeenCalledWith(110_000);
      expect(slow).toHaveBeenCalledTimes(1);
      // 요청 취소 신호와 묶인 신호가 넘어가므로 같은 객체가 아니라 끊긴 상태인지 본다.
      expect(slow.mock.calls[0][1]?.signal?.aborted).toBe(true);
      expect(slow.mock.calls[0][1]?.signal?.reason).toBe(expired.reason);
    } finally {
      timeoutSpy.mockRestore();
    }
  });
});

// P1-08-SHORTS-DIRECT-TIMEOUT-CANCEL: 화면 취소(영상 변경·이탈)는 공급자 호출과 본문 읽기를 멈추고 499 request_cancelled로 시간 초과(504)와 구분한다.
describe("Shorts admin analysis request cancellation", () => {
  const multiUrls = [`https://www.youtube.com/shorts/${id}`, "https://youtu.be/B2c3D4e5F6-"];
  const multiFindings = { ...findings, segments: [1, 2].map(video => ({ video, timestamp: `00:0${video}`, evidence: `영상 ${video}의 첫 동작` })) };
  const create = (provider: typeof fetch) =>
    createShortsAnalysisHttp({ authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "gemini-2.5-flash" }, fetch: provider }).post;
  const cancellable = (body: unknown, signal: AbortSignal) => new Request(request(body), { signal });
  const cancelled = JSON.stringify({ error: "request_cancelled" });

  it("does not call Gemini when the request was already cancelled", async () => {
    const provider = vi.fn<typeof fetch>();
    for (const body of [input, { urls: multiUrls, authorized: true }]) {
      const response = await create(provider)(cancellable(body, AbortSignal.abort()));
      expect(response.status).toBe(499);
      expect(await response.text()).toBe(cancelled);
    }
    expect(provider).not.toHaveBeenCalled();
  });

  it.each([
    ["single", input],
    ["multi", { urls: multiUrls, authorized: true }],
  ] as const)("stops the %s Gemini connection when the request is cancelled mid-flight and reports 499, not a timeout", async (_kind, body) => {
    const started = Promise.withResolvers<AbortSignal>();
    const provider = vi.fn<typeof fetch>().mockImplementation((_url, init) => {
      const signal = init!.signal!;
      started.resolve(signal);
      return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
    });
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    try {
      const controller = new AbortController();
      const pending = create(provider)(cancellable(body, controller.signal));
      const sent = await started.promise;
      expect(sent.aborted).toBe(false);
      controller.abort();
      const response = await pending;
      expect(sent.aborted).toBe(true);
      expect(response.status).toBe(499);
      expect(await response.text()).toBe(cancelled);
      expect(provider).toHaveBeenCalledTimes(1);
      expect(timeoutSpy).toHaveBeenCalledWith(110_000);
    } finally {
      timeoutSpy.mockRestore();
    }
  });

  it("stops reading the Gemini body when the request is cancelled after the headers arrived", async () => {
    const reading = Promise.withResolvers<void>();
    const encoder = new TextEncoder();
    const stalled = new ReadableStream<Uint8Array>({
      start(stream) { stream.enqueue(encoder.encode('{"candidates":[')); },
      pull() { reading.resolve(); return new Promise(() => {}); },
    });
    const provider = vi.fn<typeof fetch>().mockResolvedValue(new Response(stalled, { headers: { "content-type": "application/json" } }));
    const controller = new AbortController();
    const pending = create(provider)(cancellable(input, controller.signal));
    await reading.promise;
    controller.abort();
    const response = await pending;
    expect(response.status).toBe(499);
    expect(await response.text()).toBe(cancelled);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("never reports success after the request was cancelled, even if Gemini ignores the signal", async () => {
    for (const [body, output] of [[input, findings], [{ urls: multiUrls, authorized: true }, multiFindings]] as const) {
      const started = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const provider = vi.fn<typeof fetch>().mockImplementation(async () => {
        started.resolve();
        await release.promise;
        return modelResponse(output);
      });
      const controller = new AbortController();
      const pending = create(provider)(cancellable(body, controller.signal));
      await started.promise;
      controller.abort();
      release.resolve();
      const response = await pending;
      expect(response.status).toBe(499);
      const text = await response.text();
      expect(text).toBe(cancelled);
      expect(text).not.toContain("result");
      expect(provider).toHaveBeenCalledTimes(1);
    }
  });

  it("keeps normal single and multi results, and provider failures, unchanged when the request stays open", async () => {
    const provider = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(modelResponse(findings))
      .mockResolvedValueOnce(modelResponse(multiFindings))
      .mockRejectedValueOnce(new TypeError("socket closed"));
    const controller = new AbortController();
    const single = await create(provider)(cancellable(input, controller.signal));
    expect(single.status).toBe(200);
    expect(await single.json()).toEqual({ result: { evidence: "youtube_video", findings } });
    const multi = await create(provider)(cancellable({ urls: multiUrls, authorized: true }, controller.signal));
    expect(multi.status).toBe(200);
    expect(await multi.json()).toEqual({ result: { evidence: "youtube_video", videoIds: [id, "B2c3D4e5F6-"], findings: multiFindings } });
    const failed = await create(provider)(cancellable(input, controller.signal));
    expect(failed.status).toBe(502);
    expect(await failed.json()).toEqual({ error: "provider_error" });
    expect(provider).toHaveBeenCalledTimes(3);
    for (const [, init] of provider.mock.calls) expect(init?.signal?.aborted).toBe(false);
  });
});

// P1-08-SHORTS-ORIGINAL-REPORT-S1-CONTRACT: 원본 모양 ② 보고서(선택) 계약. 생성 호출·프롬프트·화면은 바꾸지 않는다(계약과 합성 값만).
describe("Shorts original report contract (S1)", () => {
  const ids3 = ["A1b2C3d4E5_", "B2c3D4e5F6-", "C3d4E5f6G7h"];
  const baseFindings = {
    summary: "결과를 먼저 보이고 과정을 되감는 정리 쇼츠", hook: "첫 장면에 완성 결과", composition: null, sound: null,
    segments: [{ timestamp: "00:01", evidence: "완성 결과 클로즈업" }], draftPrompt: null,
  };
  const videoReport = (): ShortsReport => ({
    basis: "youtube_video",
    modelLabel: "gemini-test",
    mechanisms: SHORTS_MECHANISMS.map(({ title, icon }, index) => ({ title, icon, tactic: `전술 ${index + 1}`, analysis: `영상에서 본 근거 ${index + 1}` })),
    timeline: SHORTS_TIMELINE.map(({ range, title }, index) => ({ range, title, tactic: `구간 전략 ${index + 1}`, psychologicalTrigger: `트리거 ${index + 1}` })),
    visualStyle: { lensAndFraming: "탑뷰 고정", cameraMovement: SHORTS_UNCONFIRMED, lightingArchitecture: "자연광", colorGrading: "따뜻한 톤",
      subjectComposition: "손과 결과물 중앙", textureAesthetic: "깨끗한 질감", motionVFXPacing: "1~2초 컷", promptModifiers: "" },
    contentDNA: { topicPattern: "정리 전후", hookPattern: "결과 먼저", narrativePattern: "되감기" },
    commentInsights: [{ category: "Question", insight: "도구 이름을 묻는 댓글이 많다" }],
    note: null,
    transcript: "이거 하나면 끝나요",
  });
  const estimateReport = (): ShortsReport => ({
    ...videoReport(),
    basis: "youtube_metadata",
    mechanisms: SHORTS_MECHANISMS.map(({ title, icon }, index) => ({ title, icon,
      tactic: index === 8 ? SHORTS_UNCONFIRMED : `(추정) 전술 ${index + 1}`, analysis: index === 8 ? SHORTS_UNCONFIRMED : `(추정) 제목·댓글로 본 근거 ${index + 1}` })),
    timeline: SHORTS_TIMELINE.map(({ range, title }, index) => ({ range, title, tactic: `(추정) 구간 전략 ${index + 1}`, psychologicalTrigger: `(추정) 트리거 ${index + 1}` })),
    visualStyle: { lensAndFraming: "(추정) 탑뷰", cameraMovement: SHORTS_UNCONFIRMED, lightingArchitecture: "(추정) 자연광", colorGrading: SHORTS_UNCONFIRMED,
      subjectComposition: SHORTS_UNCONFIRMED, textureAesthetic: SHORTS_UNCONFIRMED, motionVFXPacing: "(추정) 빠른 컷", promptModifiers: "(추정) top view, clean desk" },
    note: "영상을 직접 분석하지 못해 지표·댓글 기반 추정으로 대체했어요.",
    transcript: null,
  });
  const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

  it("원본 순서와 개수를 고정한다(메커니즘 11, 타임라인 4, 시각 DNA 7칸+영어 키워드)", () => {
    expect(SHORTS_MECHANISMS).toHaveLength(11);
    expect(SHORTS_MECHANISMS[0]).toMatchObject({ title: "첫 1초 Hook", icon: "⚡" });
    expect(SHORTS_MECHANISMS[10]).toMatchObject({ title: "BGM 및 효과음 타이밍", icon: "🎵" });
    expect(SHORTS_TIMELINE.map(item => item.range)).toEqual(["0:00 ~ 0:03 (Hook)", "0:03 ~ 0:15 (Build-up)", "0:15 ~ 0:40 (Climax / Reveal)", "0:40 ~ 끝 (Loop & CTA)"]);
    expect(SHORTS_TIMELINE.map(item => item.title)).toEqual(["Hook", "Build-up", "Climax / Reveal", "Loop & CTA"]);
    expect(SHORTS_VISUAL_FIELDS).toHaveLength(7);
  });

  it("예전 결과(report 없음)는 단건·묶음 모두 그대로 통과하고, 없는 report를 만들지 않는다", () => {
    const single = shortsAnalysisResultSchema.parse({ evidence: "youtube_video", findings: baseFindings });
    expect(single).not.toHaveProperty("report");
    const multi = shortsMultiAnalysisResultSchema.parse({ evidence: "youtube_video", videoIds: ids3.slice(0, 2),
      findings: { ...baseFindings, segments: [{ video: 2, timestamp: "00:03", evidence: "두 번째 영상 훅" }] } });
    expect(multi).not.toHaveProperty("report");
  });

  it("영상 보고서는 단건·묶음 결과에 붙고, JSON 왕복 뒤에도 같은 값으로 읽힌다", () => {
    const single = { evidence: "youtube_video", findings: baseFindings, report: videoReport() };
    const parsed = shortsAnalysisResultSchema.parse(roundTrip(single));
    expect(parsed.report).toEqual(videoReport());
    expect(roundTrip(parsed)).toEqual(roundTrip(single));
    const multi = { evidence: "youtube_video", videoIds: ids3, findings: { ...baseFindings, segments: [{ video: 3, timestamp: "00:02", evidence: "세 번째" }] }, report: videoReport() };
    expect(shortsMultiAnalysisResultSchema.parse(roundTrip(multi)).report).toEqual(videoReport());
    // 예전 소비자처럼 report를 모르는 z.object로 읽어도 기존 값은 그대로다.
    expect(shortsAnalysisResultSchema.parse(single).findings).toEqual(baseFindings);
  });

  it("고정 제목·아이콘·구간·개수를 바꾸거나 모르는 칸을 넣으면 거절한다", () => {
    const bad: [string, (report: ShortsReport) => unknown][] = [
      ["메커니즘 10개", report => ({ ...report, mechanisms: report.mechanisms.slice(0, 10) })],
      ["메커니즘 순서 바뀜", report => ({ ...report, mechanisms: [report.mechanisms[1], report.mechanisms[0], ...report.mechanisms.slice(2)] })],
      ["아이콘 바뀜", report => ({ ...report, mechanisms: report.mechanisms.map((item, index) => index === 4 ? { ...item, icon: "🔥" } : item) })],
      ["타임라인 구간 바뀜", report => ({ ...report, timeline: report.timeline.map((item, index) => index === 2 ? { ...item, range: "0:15 ~ 0:30" } : item) })],
      ["타임라인 3개", report => ({ ...report, timeline: report.timeline.slice(0, 3) })],
      ["모르는 칸", report => ({ ...report, score: 99 })],
      ["메커니즘 안 모르는 칸", report => ({ ...report, mechanisms: report.mechanisms.map((item, index) => index === 0 ? { ...item, extra: "x" } : item) })],
      ["댓글 분류 밖", report => ({ ...report, commentInsights: [{ category: "Neutral", insight: "x" }] })],
      ["댓글 13개", report => ({ ...report, commentInsights: Array.from({ length: 13 }, () => ({ category: "Positive", insight: "좋아요" })) })],
      ["전술 201자", report => ({ ...report, mechanisms: report.mechanisms.map((item, index) => index === 0 ? { ...item, tactic: "가".repeat(201) } : item) })],
      ["빈 분석", report => ({ ...report, mechanisms: report.mechanisms.map((item, index) => index === 0 ? { ...item, analysis: "   " } : item) })],
      ["엔진 이름 없음", report => ({ ...report, modelLabel: "" })],
      ["시각 DNA 칸 빠짐", report => ({ ...report, visualStyle: { ...report.visualStyle, colorGrading: undefined } })],
      ["Content DNA 빈 칸", report => ({ ...report, contentDNA: { ...report.contentDNA, hookPattern: "" } })],
      ["note 401자", report => ({ ...report, note: "가".repeat(401) })],
      ["받아쓰기 12001자", report => ({ ...report, transcript: "가".repeat(12001) })],
    ];
    for (const [name, change] of bad) expect(shortsReportSchema.safeParse(change(videoReport())).success, name).toBe(false);
    // 허용: 영어 키워드 빈 문자열, 댓글 0개, note·transcript null, 칸마다 "확인 불가"
    const unconfirmed = Object.fromEntries(SHORTS_VISUAL_FIELDS.map(field => [field, SHORTS_UNCONFIRMED]));
    expect(shortsReportSchema.safeParse({ ...videoReport(), commentInsights: [], note: null, transcript: null,
      visualStyle: { ...unconfirmed, promptModifiers: "" } }).success).toBe(true);
  });

  it("추정(youtube_metadata) 보고서는 영상 직접 분석 결과에 넣을 수 없고, 추정 결과로만 읽힌다", () => {
    // 영상 결과에 추정 보고서 → 거절(단건·묶음)
    expect(shortsAnalysisResultSchema.safeParse({ evidence: "youtube_video", findings: baseFindings, report: estimateReport() }).success).toBe(false);
    expect(shortsMultiAnalysisResultSchema.safeParse({ evidence: "youtube_video", videoIds: ids3.slice(0, 1), findings: baseFindings, report: estimateReport() }).success).toBe(false);
    // 추정 결과는 따로 읽히고, 영상 결과 계약(③ 근거·탭 저장이 쓰는 것)으로는 읽히지 않는다.
    const estimate = { evidence: "youtube_metadata", videoIds: ids3.slice(0, 2), report: estimateReport() };
    expect(shortsEstimateResultSchema.parse(roundTrip(estimate))).toEqual(estimate);
    expect(shortsAnalysisResultSchema.safeParse(estimate).success).toBe(false);
    expect(shortsMultiAnalysisResultSchema.safeParse(estimate).success).toBe(false);
    expect(shortsAnalysisResultSchema.safeParse({ ...estimate, findings: baseFindings }).success).toBe(false);
    // 추정 결과에 영상 보고서 → 거절, 같은 영상 두 번 → 거절, 4개 → 거절
    expect(shortsEstimateResultSchema.safeParse({ ...estimate, report: videoReport() }).success).toBe(false);
    expect(shortsEstimateResultSchema.safeParse({ ...estimate, videoIds: [ids3[0], ids3[0]] }).success).toBe(false);
    expect(shortsEstimateResultSchema.safeParse({ ...estimate, videoIds: [...ids3, "D4e5F6g7H8i"] }).success).toBe(false);
  });

  it("추정 보고서는 화면 서술에 (추정)을 붙이고, 받아쓰기가 없고, 경고가 있어야 한다", () => {
    expect(shortsReportSchema.safeParse(estimateReport()).success).toBe(true);
    const unmarked = { ...estimateReport(), visualStyle: { ...estimateReport().visualStyle, colorGrading: "따뜻한 톤" } };
    expect(shortsReportSchema.safeParse(unmarked).error?.issues.map(issue => issue.message)).toEqual(["estimate_unmarked"]);
    expect(shortsReportSchema.safeParse({ ...estimateReport(), transcript: "들은 대사" }).error?.issues.map(issue => issue.message)).toEqual(["estimate_has_transcript"]);
    expect(shortsReportSchema.safeParse({ ...estimateReport(), note: null }).error?.issues.map(issue => issue.message)).toEqual(["estimate_needs_note"]);
    // Tester S1 검수: 영상을 봐야 아는 칸(메커니즘·타임라인)과 영어 키워드도 표시해야 하고, "(추정)"만 있고 내용이 없으면 거절한다.
    const issue = (report: unknown) => shortsReportSchema.safeParse(report).error?.issues.map(item => `${item.message}@${item.path.join(".")}`);
    const base = estimateReport();
    expect(issue({ ...base, mechanisms: base.mechanisms.map((item, index) => index === 8 ? { ...item, analysis: "영상에서 1.2초마다 컷이 바뀌는 것을 확인했다" } : item) }))
      .toEqual(["estimate_unmarked@mechanisms.8.analysis"]);
    expect(issue({ ...base, mechanisms: base.mechanisms.map((item, index) => index === 0 ? { ...item, tactic: "첫 장면 클로즈업" } : item) }))
      .toEqual(["estimate_unmarked@mechanisms.0.tactic"]);
    expect(issue({ ...base, timeline: base.timeline.map((item, index) => index === 3 ? { ...item, psychologicalTrigger: "반복 재생 유도" } : item) }))
      .toEqual(["estimate_unmarked@timeline.3.psychologicalTrigger"]);
    expect(issue({ ...base, visualStyle: { ...base.visualStyle, promptModifiers: "top view, warm tungsten light, 85mm" } }))
      .toEqual(["estimate_unmarked@visualStyle.promptModifiers"]);
    expect(issue({ ...base, visualStyle: { ...base.visualStyle, lensAndFraming: "(추정)" } })).toEqual(["estimate_unmarked@visualStyle.lensAndFraming"]);
    expect(issue({ ...base, visualStyle: { ...base.visualStyle, promptModifiers: "(추정)  " } })).toEqual(["estimate_unmarked@visualStyle.promptModifiers"]);
    expect(issue({ ...base, timeline: base.timeline.map((item, index) => index === 0 ? { ...item, tactic: "(추정) " } : item) })).toEqual(["estimate_unmarked@timeline.0.tactic"]);
    // 허용: 영어 키워드 빈 문자열, 칸마다 "확인 불가". Content DNA·댓글 반응은 제목·설명·댓글에서 읽는 값이라 표시하지 않아도 된다.
    expect(shortsReportSchema.safeParse({ ...base, visualStyle: { ...base.visualStyle, promptModifiers: "" } }).success).toBe(true);
    expect(shortsReportSchema.safeParse({ ...base, contentDNA: { topicPattern: "정리 전후", hookPattern: "결과 먼저", narrativePattern: "되감기" } }).success).toBe(true);
    // 영상 직접 분석 보고서는 표시 규칙을 받지 않는다(같은 문장이 통과).
    expect(shortsReportSchema.safeParse({ ...videoReport(), visualStyle: { ...videoReport().visualStyle, promptModifiers: "top view, warm tungsten light, 85mm" } }).success).toBe(true);
  });

  it("생성 AI에 넘길 영어 키워드에서는 (추정) 표시를 떼고, 화면용 보고서 값은 그대로 둔다", () => {
    const estimate = estimateReport();
    expect(estimate.visualStyle.promptModifiers).toBe("(추정) top view, clean desk");
    expect(shortsGenerationModifiers(estimate)).toBe("top view, clean desk");
    expect(estimate.visualStyle.promptModifiers).toBe("(추정) top view, clean desk");
    // Tester b7a5264 검수(주인님 지시): 위치·횟수와 상관없이 "(추정)"을 모두 떼고 쉼표 항목을 정리한다.
    const cases: [string, string][] = [
      ["", ""], ["(추정)", ""], ["top view", "top view"], ["(추정) top view", "top view"], ["  (추정)   top view  ", "top view"],
      ["(추정)top view", "top view"], ["(추정)(추정) x", "x"], ["(추정) top view, (추정) warm light", "top view, warm light"],
      ["top (추정) view", "top view"], ["(추정) a,, (추정) ,b", "a, b"], ["(추정)macro,  soft light ", "macro, soft light"],
    ];
    for (const [input, output] of cases) {
      const generated = shortsGenerationModifiers({ visualStyle: { ...estimate.visualStyle, promptModifiers: input } });
      expect(generated, input).toBe(output);
      expect(generated, input).not.toContain("추정");
    }
    // 영상 직접 보고서의 보통 키워드는 그대로다.
    expect(shortsGenerationModifiers({ visualStyle: { ...videoReport().visualStyle, promptModifiers: "macro, soft light" } })).toBe("macro, soft light");
    // 계약을 통과한 추정 보고서라면 생성 입력에 "(추정)"이 남지 않는다.
    const parsed = shortsEstimateResultSchema.parse({ evidence: "youtube_metadata", videoIds: ["A1b2C3d4E5_"], report: estimate });
    expect(shortsGenerationModifiers(parsed.report)).not.toContain("(추정)");
  });

  it("엔진 이름은 모델 이름 글자만 받고 키 모양 글을 거절한다", () => {
    // S1-LABEL: 보통 모델 이름은 AIza·sk- 글자가 들어 있어도 통과한다(Tester 다시 검수의 오탐 3가지 포함).
    for (const label of ["gemini-2.5-flash", "models/gemini-3-pro-preview", "Gemini 2.5 Flash (preview)",
      "gemini-task-tuned", "desk-lite", "Mikaiza-1", "AIza-mini", "risk-model_v2", "sk-small", "gemini_2_5", "ask-sk-model",
      `task-${"t".repeat(24)}`, `desk_${"d".repeat(24)}`]) {
      expect(shortsReportSchema.safeParse({ ...videoReport(), modelLabel: label }).success, label).toBe(true);
    }
    // 보관함과 같은 키 모양(실제 길이의 Google·OpenAI·Anthropic 키, 비밀 헤더 이름)과 이름 밖 글자는 거절한다.
    const secret = (label: string) => shortsReportSchema.safeParse({ ...videoReport(), modelLabel: label }).error?.issues.map(issue => issue.message);
    for (const label of [`AIza${"a".repeat(35)}`, `gemini AIza${"Z9_-".repeat(9)}`, `sk-${"b".repeat(30)}`, `sk-ant-${"c".repeat(24)}`, "x-goog-api-key",
      `model_sk-${"e".repeat(24)}`, `x_sk-ant-${"f".repeat(24)}`, `a-sk-${"g".repeat(24)}`, `gemini (sk-${"h".repeat(24)})`]) {
      expect(secret(label), label).toEqual(["model_label_secret"]);
    }
    for (const label of ["gemini\nmodel", "<script>", "모델", " ", "-gemini", "a".repeat(121)]) {
      expect(shortsReportSchema.safeParse({ ...videoReport(), modelLabel: label }).success, label).toBe(false);
    }
  });
});

// P1-08-SHORTS-ORIGINAL-REPORT-S2-YOUTUBE: 같은 호출 1회에서 받은 report를 서버 확정 값과 합쳐 검증하고, 잘못된 report만 뺀다(합성 응답만).
describe("Shorts direct-video report (S2)", () => {
  const ids = ["A1b2C3d4E5_", "B2c3D4e5F6-"] as const;
  const modelReport = () => ({
    // 모델이 쓴 근거 종류·엔진 이름·제목·아이콘·구간·댓글은 서버가 무시하고 고정 값으로 덮는다.
    basis: "youtube_metadata",
    modelLabel: `AIza${"x".repeat(35)}`,
    mechanisms: SHORTS_MECHANISMS.map((_, index) => ({
      title: `모델 제목 ${index}`, icon: "🔥", tactic: `전술 ${index + 1}`, analysis: index === 9 ? SHORTS_UNCONFIRMED : `영상에서 본 근거 ${index + 1}`, extra: "discard",
    })),
    timeline: SHORTS_TIMELINE.map((_, index) => ({ range: "0:00 ~ 9:99", tactic: `구간 전략 ${index + 1}`, psychologicalTrigger: `트리거 ${index + 1}` })),
    visualStyle: { lensAndFraming: "탑뷰 고정", cameraMovement: SHORTS_UNCONFIRMED, lightingArchitecture: "자연광", colorGrading: "따뜻한 톤",
      subjectComposition: "손과 결과물 중앙", textureAesthetic: "깨끗한 질감", motionVFXPacing: "1~2초 컷", promptModifiers: "top view, clean desk", mood: "discard" },
    contentDNA: { topicPattern: "정리 전후", hookPattern: "결과 먼저", narrativePattern: "되감기" },
    commentInsights: [{ category: "Positive", insight: "모델이 지어낸 댓글" }],
    note: "",
    transcript: "이거 하나면 끝나요",
  });
  const expectedReport = (model = "gemini-test") => ({
    basis: "youtube_video",
    modelLabel: model,
    mechanisms: SHORTS_MECHANISMS.map(({ title, icon }, index) => ({ title, icon, tactic: `전술 ${index + 1}`, analysis: index === 9 ? SHORTS_UNCONFIRMED : `영상에서 본 근거 ${index + 1}` })),
    timeline: SHORTS_TIMELINE.map(({ range, title }, index) => ({ range, title, tactic: `구간 전략 ${index + 1}`, psychologicalTrigger: `트리거 ${index + 1}` })),
    visualStyle: { lensAndFraming: "탑뷰 고정", cameraMovement: SHORTS_UNCONFIRMED, lightingArchitecture: "자연광", colorGrading: "따뜻한 톤",
      subjectComposition: "손과 결과물 중앙", textureAesthetic: "깨끗한 질감", motionVFXPacing: "1~2초 컷", promptModifiers: "top view, clean desk" },
    contentDNA: { topicPattern: "정리 전후", hookPattern: "결과 먼저", narrativePattern: "되감기" },
    commentInsights: [],
    note: null,
    transcript: "이거 하나면 끝나요",
  });
  const single = (provider: typeof fetch) => createShortsAnalysisHttp({ authenticate, env: settings, fetch: provider }).post(request());
  const sent = (provider: ReturnType<typeof vi.fn<typeof fetch>>) => JSON.parse(String(provider.mock.calls[0][1]?.body));

  it("단건: 같은 입력·1회 호출·같은 설정으로 보내고, 검증된 report에 서버 확정 값을 채운다", async () => {
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({ ...findings, report: modelReport() }));
    const response = await single(provider);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ result: { evidence: "youtube_video", findings, report: expectedReport() } });
    expect(shortsAnalysisResultSchema.parse(body.result).report?.basis).toBe("youtube_video");
    expect(JSON.stringify(body)).not.toContain("discard");
    expect(JSON.stringify(body)).not.toContain("지어낸 댓글");
    expect(JSON.stringify(body)).not.toContain("AIza");

    expect(provider).toHaveBeenCalledTimes(1);
    const body0 = sent(provider);
    expect(body0.contents).toEqual([{ role: "user", parts: [
      { fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` } },
      { text: "이 영상의 내용과 시간대별 근거를 분석해 주세요." },
    ] }]);
    expect(body0.generationConfig).toEqual({ responseMimeType: "application/json", maxOutputTokens: 32768 });
    expect(body0).not.toHaveProperty("thinkingConfig");
    const system: string = body0.systemInstruction.parts[0].text;
    expect(system.startsWith("공개 YouTube 쇼츠를 분석하고 한국어 JSON만 반환하세요.\n")).toBe(true);
    for (const item of SHORTS_MECHANISMS) expect(system).toContain(item.title);
    for (const item of SHORTS_TIMELINE) expect(system).toContain(item.range);
    expect(system).toContain(`"${SHORTS_UNCONFIRMED}"`);
    expect(system).toContain("댓글은 쓰지 마세요");
    expect(JSON.stringify(body0)).not.toContain("test-key");
  });

  it("묶음: 영상 번호 근거와 함께 공통 report를 붙이고, 엔진 이름은 서버 설정 모델이다", async () => {
    const multiFindings = { ...findings, segments: [{ video: 1, timestamp: "00:01", evidence: "첫 영상" }, { video: 2, timestamp: "00:02", evidence: "둘째 영상" }] };
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({ ...multiFindings, report: modelReport() }));
    const response = await createShortsAnalysisHttp({ authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "gemini-2.5-flash" }, fetch: provider })
      .post(request({ urls: ids.map(item => `https://youtu.be/${item}`), authorized: true }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ result: { evidence: "youtube_video", videoIds: [...ids], findings: multiFindings, report: expectedReport("gemini-2.5-flash") } });
    expect(shortsMultiAnalysisResultSchema.safeParse(body.result).success).toBe(true);
    expect(provider).toHaveBeenCalledTimes(1);
    const system: string = sent(provider).systemInstruction.parts[0].text;
    expect(system).toContain("공개 YouTube 쇼츠 2개를 함께 분석");
    expect(system).toContain("영상들에 공통된 바이럴 구조 보고서");
    expect(sent(provider).generationConfig).toEqual({ responseMimeType: "application/json", maxOutputTokens: 32768 });
  });

  it("report가 없거나 잘못되면 report만 빼고 기존 findings 결과를 그대로 돌려준다", async () => {
    const base = modelReport();
    const broken: [string, unknown][] = [
      ["없음", undefined],
      ["문자열", "보고서"],
      ["배열", [base]],
      ["메커니즘 10개", { ...base, mechanisms: base.mechanisms.slice(0, 10) }],
      ["타임라인 5개", { ...base, timeline: [...base.timeline, base.timeline[0]] }],
      ["빈 전술", { ...base, mechanisms: base.mechanisms.map((item, index) => index === 2 ? { ...item, tactic: " " } : item) }],
      ["분석 601자", { ...base, mechanisms: base.mechanisms.map((item, index) => index === 0 ? { ...item, analysis: "가".repeat(601) } : item) }],
      ["시각 칸 빠짐", { ...base, visualStyle: { ...base.visualStyle, colorGrading: undefined } }],
      ["Content DNA 없음", { ...base, contentDNA: null }],
      ["메커니즘 항목이 문자열", { ...base, mechanisms: base.mechanisms.map(() => "전술") }],
      ["받아쓰기 12001자", { ...base, transcript: "가".repeat(12001) }],
    ];
    for (const [label, report] of broken) {
      const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(report === undefined ? findings : { ...findings, report }));
      const response = await single(provider);
      expect(response.status, label).toBe(200);
      expect(await response.json(), label).toEqual({ result: { evidence: "youtube_video", findings } });
      expect(provider, label).toHaveBeenCalledTimes(1);
    }
  });

  it("findings가 틀리면 report가 맞아도 예전처럼 invalid_response다", async () => {
    const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({ ...findings, summary: "", report: modelReport() }));
    const response = await single(provider);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "invalid_response" });
  });

  it("길이 초과(MAX_TOKENS)·잘린 JSON·중단·시간 초과는 예전과 같은 오류다", async () => {
    const cut = Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ ...findings, report: modelReport() }).slice(0, 900) }] } }] });
    const provider = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(modelResponse({ ...findings, report: modelReport() }, "MAX_TOKENS"))
      .mockResolvedValueOnce(cut)
      .mockRejectedValueOnce(new DOMException("aborted", "AbortError"));
    for (const error of ["invalid_response", "invalid_response", "provider_error"]) {
      const response = await single(provider);
      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ error });
    }
    // 시간 상한은 그대로 28초다. 표준 타이머는 가짜 시계로 움직이지 않아, 같은 신호를 직접 끊어 시간 초과를 흉내 낸다.
    const clock = new AbortController();
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(clock.signal);
    try {
      const hanging = vi.fn<typeof fetch>((_url, options) => new Promise((_resolve, reject) => {
        options?.signal?.addEventListener("abort", () => reject(new DOMException("timeout", "TimeoutError")));
      }));
      const pending = single(hanging);
      await vi.waitFor(() => expect(hanging).toHaveBeenCalledTimes(1));
      expect(timeoutSpy).toHaveBeenCalledWith(110_000);
      const providerSignal = hanging.mock.calls[0][1]?.signal;
      expect(providerSignal?.aborted).toBe(false);
      clock.abort();
      expect(providerSignal?.aborted).toBe(true);
      expect(providerSignal?.reason).toBe(clock.signal.reason);
      const response = await pending;
      expect(response.status).toBe(504);
      expect(await response.json()).toEqual({ error: "timed_out" });
    } finally {
      timeoutSpy.mockRestore();
    }
  });

  it("빈 note·받아쓰기·\"확인 불가\" 받아쓰기는 null로, 들은 대사는 그대로 둔다", async () => {
    for (const [note, transcript, expected] of [
      ["", "", { note: null, transcript: null }],
      [null, SHORTS_UNCONFIRMED, { note: null, transcript: null }],
      ["음성이 작아 일부만 들렸어요.", "안녕하세요", { note: "음성이 작아 일부만 들렸어요.", transcript: "안녕하세요" }],
    ] as const) {
      const provider = vi.fn<typeof fetch>().mockResolvedValue(modelResponse({ ...findings, report: { ...modelReport(), note, transcript } }));
      const body = await (await single(provider)).json();
      expect(body.result.report).toMatchObject(expected);
    }
  });
});

// BACKEND-SHORTS-BATCH-RESPONSE-DIAGNOSTICS-F1-1207: 묶음 invalid_response의 세 갈래를 값 없는 한 줄로 구분한다. 응답·호출은 그대로다.
describe("Shorts multi-video invalid_response diagnostics", () => {
  const ids = ["A1b2C3d4E5_", "B2c3D4e5F6-"];
  const multiInput = { urls: [`https://www.youtube.com/shorts/${ids[0]}`, `https://youtu.be/${ids[1]}`], authorized: true };
  const secret = "PRIVATE_MODEL_TEXT_7f3a";
  const usageMetadata = { promptTokenCount: 1200, candidatesTokenCount: 900, thoughtsTokenCount: 7292, totalTokenCount: 9392 };
  const multiFindings = { ...findings, segments: [1, 2].map(video => ({ video, timestamp: `00:0${video}`, evidence: `${secret} 영상 ${video}` })) };
  const gemini = (body: unknown) => Response.json(body);
  const setup = (responses: Array<Response | Error>, report = vi.fn()) => {
    const provider = vi.fn<typeof fetch>();
    for (const item of responses) { if (item instanceof Error) provider.mockRejectedValueOnce(item); else provider.mockResolvedValueOnce(item); }
    const post = createShortsAnalysisHttp({
      authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "gemini-2.5-flash" }, fetch: provider, report,
    }).post;
    return { provider, post, report };
  };
  const unchanged = async (response: Response) => {
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe(JSON.stringify({ error: "invalid_response" }));
  };
  const hidden = [secret, ...ids, "youtube", "test-key", "gemini-2.5-flash", "segments", "video\"", "timestamp", "summary"];

  it("기록 세 갈래: 응답 구조(MAX_TOKENS)·JSON·결과 규칙을 고정 값으로 나누고 원문·주소·키·모델은 싣지 않는다", async () => {
    const { provider, post, report } = setup([
      gemini({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ thought: true, text: secret }, { text: `{"summary":"${secret}` }] } }], usageMetadata }),
      gemini({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: `not json ${secret}` }] } }], usageMetadata }),
      modelResponse({ ...multiFindings, segments: [...multiFindings.segments, { video: 3, timestamp: "00:09", evidence: secret }] }),
    ]);
    for (let index = 0; index < 3; index++) await unchanged(await post(request(multiInput)));
    expect(provider).toHaveBeenCalledTimes(3);
    for (const [, init] of provider.mock.calls) {
      expect(JSON.parse(String(init?.body)).generationConfig).toEqual({ responseMimeType: "application/json", maxOutputTokens: 32768 });
    }
    const base = { videoCount: 2, blockReason: "missing", candidateCount: 1 };
    expect(report.mock.calls.map(([entry]) => entry)).toEqual([
      { ...base, stage: "envelope", finishReason: "MAX_TOKENS", partsCount: 2, textLength: secret.length + 12,
        promptTokens: 1200, outputTokens: 900, thoughtTokens: 7292, totalTokens: 9392 },
      { ...base, stage: "json", finishReason: "STOP", partsCount: 1, textLength: secret.length + 9,
        promptTokens: 1200, outputTokens: 900, thoughtTokens: 7292, totalTokens: 9392 },
      { ...base, stage: "schema", finishReason: "STOP", partsCount: 2, textLength: expect.any(Number),
        promptTokens: null, outputTokens: null, thoughtTokens: null, totalTokens: null },
    ]);
    for (const [entry] of report.mock.calls) {
      expect(Object.keys(entry).sort()).toEqual(["blockReason", "candidateCount", "finishReason", "outputTokens", "partsCount", "promptTokens",
        "stage", "textLength", "thoughtTokens", "totalTokens", "videoCount"]);
      const text = JSON.stringify(entry);
      for (const value of hidden) expect(text, value).not.toContain(value);
    }
  });

  it("모르는 종료 이유·차단 이유는 other, 빠진 값은 missing·null, 범위 밖 숫자는 null로만 적는다", async () => {
    const { post, report } = setup([
      gemini({ candidates: [{ finishReason: `NEW_${secret}`, content: { parts: [{ text: "{}" }] } }],
        promptFeedback: { blockReason: `X_${secret}` }, usageMetadata: { promptTokenCount: -1, candidatesTokenCount: 1.5, thoughtsTokenCount: "9", totalTokenCount: 1e12 } }),
      gemini({ promptFeedback: { blockReason: "PROHIBITED_CONTENT" } }),
      gemini([secret]),
    ]);
    for (let index = 0; index < 3; index++) await unchanged(await post(request(multiInput)));
    const none = { promptTokens: null, outputTokens: null, thoughtTokens: null, totalTokens: null };
    expect(report.mock.calls.map(([entry]) => entry)).toEqual([
      { stage: "envelope", videoCount: 2, finishReason: "other", blockReason: "other", candidateCount: 1, partsCount: 1, textLength: 2, ...none },
      { stage: "envelope", videoCount: 2, finishReason: "missing", blockReason: "PROHIBITED_CONTENT", candidateCount: null, partsCount: null, textLength: null, ...none },
      { stage: "envelope", videoCount: 2, finishReason: "missing", blockReason: "missing", candidateCount: null, partsCount: null, textLength: null, ...none },
    ]);
    expect(JSON.stringify(report.mock.calls)).not.toContain(secret);
  });

  it("기록이 실패해도 응답은 그대로이고, 기본 기록은 고정 문구 한 줄의 console.warn이다", async () => {
    const { post, report } = setup([gemini({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "x" }] } }] })],
      vi.fn(() => { throw new Error("log sink down"); }));
    await unchanged(await post(request(multiInput)));
    expect(report).toHaveBeenCalledTimes(1);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const provider = vi.fn<typeof fetch>().mockResolvedValueOnce(modelResponse(multiFindings, "MAX_TOKENS"));
      const post = createShortsAnalysisHttp({ authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "gemini-2.5-flash" }, fetch: provider }).post;
      await unchanged(await post(request(multiInput)));
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]).toEqual(["shorts_analysis_invalid_response", expect.objectContaining({ stage: "envelope", finishReason: "MAX_TOKENS", videoCount: 2 })]);
      for (const value of hidden) expect(JSON.stringify(warn.mock.calls), value).not.toContain(value);
    } finally {
      warn.mockRestore();
    }
  });

  it("단건 invalid_response는 갈래만 기록하고(2026-12-14), 정상 결과·공급자 오류·시간 초과·취소에는 기록하지 않으며 결과는 예전 그대로다", async () => {
    const { provider, post, report } = setup([
      modelResponse(findings, "MAX_TOKENS"),
      gemini({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "not json" }] } }] }),
      modelResponse({ ...findings, segments: [{ timestamp: "00:99", evidence: "x" }] }),
      modelResponse(findings),
      modelResponse(multiFindings),
      new TypeError("socket closed"),
      new Response("quota", { status: 429 }),
    ]);
    for (let index = 0; index < 3; index++) await unchanged(await post(request(input)));
    expect(report.mock.calls.map(([entry]) => [entry.stage, entry.videoCount])).toEqual([["envelope", 1], ["json", 1], ["schema", 1]]);
    report.mockClear();
    const single = await post(request(input));
    expect(single.status).toBe(200);
    expect(await single.json()).toEqual({ result: { evidence: "youtube_video", findings } });
    const multi = await post(request(multiInput));
    expect(multi.status).toBe(200);
    expect(await multi.json()).toEqual({ result: { evidence: "youtube_video", videoIds: ids, findings: multiFindings } });
    const failed = await post(request(multiInput));
    expect([failed.status, await failed.json()]).toEqual([502, { error: "provider_error" }]);
    const quota = await post(request(multiInput));
    expect([quota.status, await quota.json()]).toEqual([429, { error: "quota_exceeded" }]);
    expect(provider).toHaveBeenCalledTimes(7);

    const expired = AbortSignal.abort(new DOMException("time limit", "TimeoutError"));
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(expired);
    try {
      const slow = setup([new DOMException("aborted", "AbortError")], report);
      const response = await slow.post(request(multiInput));
      expect([response.status, await response.json()]).toEqual([504, { error: "timed_out" }]);
    } finally {
      timeoutSpy.mockRestore();
    }

    // 결과를 기다리는 동안 화면이 취소하면 잘못된 묶음 응답이 와도 499만 내고 기록하지 않는다.
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const late = vi.fn<typeof fetch>().mockImplementation(async () => { started.resolve(); await release.promise; return modelResponse(multiFindings, "MAX_TOKENS"); });
    const controller = new AbortController();
    const pending = createShortsAnalysisHttp({ authenticate, env: { ...settings, DREAM_REFERENCE_SHORTS_GEMINI_MODEL: "gemini-2.5-flash" }, fetch: late, report })
      .post(new Request(request(multiInput), { signal: controller.signal }));
    await started.promise;
    controller.abort();
    release.resolve();
    const cancelled = await pending;
    expect([cancelled.status, await cancelled.text()]).toEqual([499, JSON.stringify({ error: "request_cancelled" })]);
    expect(late).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
  });
});

// 2026-12-14 운영 단건 invalid_response: 분이 한 자리인 시각·글자 수 초과만 정리하고, 없는 시각·구간 초과는 그대로 거절한다.
describe("Shorts findings tidy", () => {
  const post = (body: unknown) => createShortsAnalysisHttp({ authenticate, env: settings, fetch: vi.fn<typeof fetch>().mockResolvedValue(modelResponse(body)) }).post(request());
  it("'0:05'는 '00:05'로, 600자·1400자를 넘는 설명은 상한에서 잘라 통과시킨다", async () => {
    const long = "가".repeat(650);
    const response = await post({ ...findings, summary: long, draftPrompt: "나".repeat(1500), segments: [{ timestamp: "0:05", evidence: long }] });
    expect(response.status).toBe(200);
    const { result } = await response.json();
    expect(result.findings.segments[0]).toEqual({ timestamp: "00:05", evidence: "가".repeat(600) });
    expect(result.findings.summary).toHaveLength(600);
    expect(result.findings.draftPrompt).toHaveLength(1400);
  });
  it("없는 시각·빈 요약·구간 13개는 예전처럼 invalid_response다", async () => {
    for (const bad of [
      { ...findings, segments: [{ timestamp: "0:99", evidence: "x" }] },
      { ...findings, summary: "" },
      { ...findings, segments: Array.from({ length: 13 }, () => ({ timestamp: "00:01", evidence: "x" })) },
    ]) {
      const response = await post(bad);
      expect([response.status, await response.json()]).toEqual([502, { error: "invalid_response" }]);
    }
  });
});
