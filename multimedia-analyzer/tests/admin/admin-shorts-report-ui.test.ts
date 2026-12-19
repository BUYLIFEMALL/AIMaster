import { readFileSync } from "node:fs";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestMetadataEstimate } from "@/components/admin/shorts-original/shorts-client";
import { ShortsSourceAnalyze } from "@/components/admin/shorts-source-steps/shorts-source-analyze";
import { reportCell, ShortsEstimateView } from "@/components/admin/shorts-source-steps/shorts-report";
import type { ShortsSourceAnalysis, ShortsSourceMultiAnalysis, ShortsSourcePick } from "@/components/admin/shorts-source-steps/source-step-data";
import { analysisCredentialPath } from "@/lib/reference-analysis/analysis-credential-contract";
import {
  SHORTS_MECHANISMS, SHORTS_TIMELINE, shortsAnalysisResultSchema, shortsEstimateResultSchema, shortsMultiAnalysisResultSchema, shortsReportSchema,
} from "@/lib/reference-analysis/shorts-analysis-contract";
import { shortsMetadataPath } from "@/lib/reference-analysis/shorts-metadata-contract";

// P1-08-SHORTS-ORIGINAL-REPORT-S4-UI(Master msg_f3c46cb93e9c 배정 1): ② 결과의 원본 모양 보고서와 단건 메타데이터 추정 탭.
// 모두 합성 값이며 실제 YouTube·Gemini·계정이 아니다. 기대값 근거: 원본 AnalyzeStep.tsx(섹션 순서·문구), 서버 S1 계약(shortsReportSchema 상수 순서),
// S2(직접 분석 report는 youtube_video·댓글 []), S3(메타데이터 POST estimate: true → estimate.result, youtube_metadata·"(추정)"·note 필수).
const pick: ShortsSourcePick = {
  videoId: "Aa000000001", url: "https://www.youtube.com/watch?v=Aa000000001", title: "합성 후보 Aa000000001", channelTitle: "합성 채널", thumbnailUrl: null,
  publishedAt: "2026-11-21T03:00:00Z", durationSeconds: 45, views: 120_000, subscribers: 10_000, vsTenths: "120", grade: "초대박", vph: 5000,
  query: "합성 검색어", measuredAt: "2026-11-22T03:00:00.000Z", credentialVersion: 3,
};
const second: ShortsSourcePick = { ...pick, videoId: "Bb000000002", url: "https://www.youtube.com/watch?v=Bb000000002", title: "합성 후보 Bb000000002" };
const findings = { summary: "합성 요약 문장", hook: "첫 1초에 질문 자막", composition: null, sound: "빠른 박자 효과음",
  segments: [{ timestamp: "00:00", evidence: "질문으로 시작" }, { timestamp: "00:05", evidence: "답을 숨긴 채 전환" }], draftPrompt: "합성 초안 프롬프트" };
const directReport = shortsReportSchema.parse({
  basis: "youtube_video", modelLabel: "gemini-fixture-shorts",
  mechanisms: SHORTS_MECHANISMS.map((item, index) => ({ title: item.title, icon: item.icon,
    tactic: index === 9 ? "확인 불가" : `합성 전술 ${index + 1}`, analysis: index === 9 ? "확인 불가" : `합성 분석 ${index + 1}` })),
  timeline: SHORTS_TIMELINE.map((item, index) => ({ range: item.range, title: item.title, tactic: `합성 구간 전술 ${index + 1}`, psychologicalTrigger: `합성 트리거 ${index + 1}` })),
  visualStyle: { lensAndFraming: "합성 클로즈업", cameraMovement: "고정 화면", lightingArchitecture: "확인 불가", colorGrading: "따뜻한 톤",
    subjectComposition: "가운데 인물", textureAesthetic: "실사", motionVFXPacing: "빠른 컷", promptModifiers: "close-up, warm tone" },
  contentDNA: { topicPattern: "합성 주제", hookPattern: "합성 훅", narrativePattern: "합성 서사" },
  commentInsights: [], note: null, transcript: "합성 대사 한 줄",
});
const estimateReport = shortsReportSchema.parse({
  basis: "youtube_metadata", modelLabel: "gemini-fixture-shorts",
  mechanisms: SHORTS_MECHANISMS.map((item, index) => ({ title: item.title, icon: item.icon,
    tactic: index === 7 ? "(추정) 약 45초 길이" : "확인 불가", analysis: index === 7 ? "(추정) 완청 설계는 영상을 봐야 알 수 있어요" : "확인 불가" })),
  timeline: SHORTS_TIMELINE.map(item => ({ range: item.range, title: item.title, tactic: "확인 불가", psychologicalTrigger: "확인 불가" })),
  visualStyle: { lensAndFraming: "확인 불가", cameraMovement: "확인 불가", lightingArchitecture: "확인 불가", colorGrading: "확인 불가",
    subjectComposition: "확인 불가", textureAesthetic: "확인 불가", motionVFXPacing: "확인 불가", promptModifiers: "" },
  contentDNA: { topicPattern: "(추정) 합성 생활 꿀팁", hookPattern: "(추정) 제목의 질문형 훅", narrativePattern: "확인 불가" },
  commentInsights: [], note: "영상을 직접 보지 않은 합성 추정이에요.", transcript: null,
});
const estimateResult = shortsEstimateResultSchema.parse({ evidence: "youtube_metadata", videoIds: [pick.videoId], report: estimateReport });
const single = (report?: typeof directReport): ShortsSourceAnalysis => ({ videoId: pick.videoId, url: pick.url, title: pick.title,
  result: shortsAnalysisResultSchema.parse({ evidence: "youtube_video", findings, ...(report && { report }) }), analyzedAt: "2026-11-22T03:10:00.000Z" });
const render = (props: Partial<Parameters<typeof ShortsSourceAnalyze>[0]>) =>
  renderToStaticMarkup(createElement(ShortsSourceAnalyze, { picks: [pick], onBack: () => {}, ...props }));
// 그린 HTML은 &를 &amp;로 바꾼다("정보 공개 순서 (Pacing & Reveal)").
const order = (html: string, parts: readonly string[]) => parts.map(part => html.indexOf(part.replaceAll("&", "&amp;")));
const count = (html: string, part: string) => html.split(part).length - 1;
afterEach(() => vi.unstubAllGlobals());

describe("P1-08 S4 ② 영상 직접 분석의 원본 모양 보고서", () => {
  it("report가 있으면 원본 섹션 순서(받아쓰기·11대 메커니즘·타임라인 전략·시각 DNA·Content DNA·시청자 반응)로 그리고 ③ 단추는 그대로다", () => {
    const html = render({ initialAnalysis: single(directReport), onNext: () => {} });
    expect(html).toContain('data-report="direct"');
    expect(html).toContain("분석 엔진: gemini-fixture-shorts");
    expect(html).toContain("합성 요약 문장");
    const sections = order(html, ["🎙 영상 대사 (받아쓰기)", "🎯 11대 바이럴 메커니즘", "⏱️ 구간별 타임라인 전략", "🎨 시각 연출 DNA", "🧬 Content DNA", "💬 시청자 반응 · 결핍 니즈", "🔎 영상 구간 근거", "🎨 재현용 초안 프롬프트"]);
    expect(sections.every(index => index > 0)).toBe(true);
    expect([...sections].sort((a, b) => a - b)).toEqual(sections);
    const titles = order(html, SHORTS_MECHANISMS.map(item => item.title));
    expect(titles.every(index => index > 0)).toBe(true);
    expect([...titles].sort((a, b) => a - b)).toEqual(titles);
    const ranges = order(html, SHORTS_TIMELINE.map(item => item.range));
    expect([...ranges].sort((a, b) => a - b)).toEqual(ranges);
    expect(html).toContain("💡 심리 트리거: <span");
    expect(html).toContain("close-up, warm tone");
    // 칸 출처: 영상 관찰 / 확인 불가. 직접 분석에는 추정 칸이 없다.
    expect(count(html, 'data-cell="unconfirmed"')).toBe(3);
    expect(count(html, 'data-cell="estimate"')).toBe(0);
    expect(html).toContain("영상 직접 분석은 댓글을 읽지 않아요");
    // 기존 3칸 메커니즘·옛 타임라인 제목은 report가 있으면 겹쳐 보이지 않는다. 구간 근거(시간)는 남는다.
    expect(html).not.toContain("영상에서 확인된 것만");
    expect(html).toContain("질문으로 시작");
    expect(html).toContain("이 공식으로 소재 6개 발굴하기 ➔");
    expect(html).not.toContain("메타데이터 추정 · 영상 1개");
  });

  it("report가 없는 예전 결과는 기존 화면(3칸 메커니즘·구간 타임라인·③ 단추) 그대로다", () => {
    const html = render({ initialAnalysis: single(), onNext: () => {} });
    expect(html).toContain("영상에서 확인된 것만");
    expect(html).toContain("⏱️ 구간별 타임라인 <");
    expect(html).toContain("Gemini · 공개 영상 근거");
    expect(html).not.toContain("11대 바이럴 메커니즘");
    expect(html).not.toContain("data-report");
    expect(html).toContain("이 공식으로 소재 6개 발굴하기 ➔");
  });

  it("묶음 결과의 공통 report도 같은 섹션으로 그리고, 묶음에는 추정 탭이 없다", () => {
    const result = shortsMultiAnalysisResultSchema.parse({ evidence: "youtube_video", videoIds: [pick.videoId, second.videoId],
      findings: { ...findings, segments: [{ video: 1, timestamp: "00:01", evidence: "영상 1 결과 공개" }, { video: 2, timestamp: "00:03", evidence: "영상 2 질문 자막" }] },
      report: directReport });
    const multi: ShortsSourceMultiAnalysis = { videoIds: [pick.videoId, second.videoId], videos: [pick, second].map(({ videoId, url, title }) => ({ videoId, url, title })),
      result, analyzedAt: "2026-11-22T03:20:00.000Z" };
    const html = render({ picks: [pick, second], initialMulti: multi });
    expect(html).toContain('data-report="direct"');
    expect(html).toContain("11대 바이럴 메커니즘");
    expect(html).toContain("영상 1 · 00:01");
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain("메타데이터 추정");
  });
});

describe("P1-08 S4 ② 직접·추정 탭", () => {
  it("직접 탭이 기본이고 추정 칸은 숨겨지며, 추정 단추는 동의 전에 잠긴다", () => {
    const html = render({ initialAnalysis: single(directReport) });
    expect(html).toContain('role="tablist" aria-label="분석 근거"');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*tabindex="0"[^>]*data-source="direct"/);
    expect(html).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*tabindex="-1"[^>]*data-source="estimate"/);
    expect(html).toMatch(/role="tabpanel"[^>]*hidden=""[^>]*data-panel="estimate"/);
    expect(html).not.toMatch(/role="tabpanel"[^>]*hidden=""[^>]*data-panel="direct"/);
    expect(html).toContain("🧭 단건 메타데이터 추정");
    expect(html).toMatch(/<button type="button"[^>]*disabled=""[^>]*>🧭 메타데이터로 추정하기<\/button>/);
    expect(html).toContain("③ 소재 발굴·작업 저장·보관함으로 넘기지 않아요");
  });

  it("추정 보고서는 노란 경고·출처 배지로 그리고, 칸은 모두 추정·확인 불가이며 ③ 단추와 받아쓰기가 없다", () => {
    const html = renderToStaticMarkup(createElement(ShortsEstimateView, { id: "t", title: pick.title, result: estimateResult, heading: createRef<HTMLHeadingElement>() }));
    expect(html).toContain('data-report="estimate"');
    expect(html).toContain('data-tone="estimate"');
    expect(html).toContain("🧭 메타데이터 추정 · 영상 1개");
    expect(html).toContain("⚠️ 영상을 직접 보지 않은 합성 추정이에요.");
    expect(html).toContain("영상을 직접 보지 않았어요");
    expect(html).toContain("추정 보고서는 댓글 원문을 분류해 남기지 않아요");
    expect(count(html, 'data-cell="observed"')).toBe(0);
    // 길이 메커니즘(tactic·analysis) 2칸 + Content DNA 2칸이 추정, 나머지(메커니즘 20·타임라인 8·시각 8·DNA 1)는 확인 불가.
    expect(count(html, 'data-cell="estimate"')).toBe(4);
    expect(count(html, 'data-cell="unconfirmed"')).toBe(37);
    expect(html).not.toContain("🎙");
    expect(html).not.toContain("소재 6개 발굴");
  });

  it("칸 출처 판정: 확인 불가·빈 값 / (추정) / 추정 보고서의 글 / 영상 관찰", () => {
    expect(reportCell("확인 불가", "youtube_video")).toBe("unconfirmed");
    expect(reportCell(" ", "youtube_video")).toBe("unconfirmed");
    expect(reportCell("(추정) 따뜻한 톤", "youtube_video")).toBe("estimate");
    expect(reportCell("제목의 질문형 훅", "youtube_metadata")).toBe("estimate");
    expect(reportCell("따뜻한 톤", "youtube_video")).toBe("observed");
  });

  it("추정 결과는 ③·셸·저장으로 가지 않는다(추정 함수 안에 onResult·onNext·저장소 없음)", () => {
    const analyze = readFileSync("components/admin/shorts-source-steps/shorts-source-analyze.tsx", "utf8");
    const report = readFileSync("components/admin/shorts-source-steps/shorts-report.tsx", "utf8");
    const run = analyze.slice(analyze.indexOf("async function runEstimate"), analyze.indexOf("function cancelEstimate"));
    expect(run).toContain("requestMetadataEstimate(target.videoId, target.credentialVersion, controller.signal)");
    expect(run).not.toMatch(/onResult|onNext|onMultiResult|setAnalysis|Storage|fetch\(/);
    expect(report).not.toMatch(/fetch\(|localStorage|sessionStorage|indexedDB|console\./);
  });
});

describe("P1-08 S4 추정 요청(requestMetadataEstimate)", () => {
  const settings = (version: number, configured = true) => ({ groups: { reference: { version } }, programs: { shorts: { configured } } });
  const metadata = (patch: Record<string, unknown> = {}) => ({
    schemaVersion: 1, evidence: "youtube_metadata", youtubeCredentialVersion: 3, geminiCredentialVersion: 7,
    publicData: { videoId: pick.videoId, title: "합성 공개 제목", channelTitle: "합성 채널", publishedAt: "2026-11-21T03:00:00Z", descriptionAvailable: true,
      durationSeconds: 45, metrics: { views: 120000, likes: 900, comments: 30 }, commentSample: { status: "sampled", count: 3 } },
    inference: { kind: "model_inference", summary: { text: "합성 추론 요약", basedOn: ["title"] }, topics: [], productionHypotheses: [] },
    estimate: { kind: "server_estimate", result: estimateResult }, ...patch,
  });
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  function stub(post: () => Response, version = 7) {
    const calls: { method: string; path: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (path: string, init: RequestInit = {}) => {
      calls.push({ method: init.method ?? "GET", path, body: init.body ? JSON.parse(String(init.body)) : null });
      return path === analysisCredentialPath ? json(200, settings(version)) : post();
    }));
    return calls;
  }

  it("지금 Gemini 버전을 읽은 뒤, 고른 영상·①의 YouTube 키 버전으로 estimate: true를 한 번 보내고 추정 결과만 돌려준다", async () => {
    const calls = stub(() => json(200, metadata()));
    const reply = await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal);
    expect(calls).toEqual([
      { method: "GET", path: analysisCredentialPath, body: null },
      { method: "POST", path: shortsMetadataPath, body: { videoId: pick.videoId, authorized: true, youtubeCredentialVersion: 3, geminiCredentialVersion: 7, estimate: true } },
    ]);
    expect(reply).toEqual({ kind: "ok", value: { estimate: { kind: "server_estimate", result: estimateResult } } });
    // 추정 결과는 영상 직접 결과 계약으로 읽히지 않는다(③·탭 저장 경계).
    expect(shortsAnalysisResultSchema.safeParse(estimateResult).success).toBe(false);
  });

  it("서버가 추정을 만들지 못하면 estimate: null, 다른 영상·버전·추정 영상이면 쓰지 않는다", async () => {
    stub(() => json(200, metadata({ estimate: undefined })));
    expect(await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal)).toEqual({ kind: "ok", value: { estimate: null } });
    const other = shortsEstimateResultSchema.parse({ ...estimateResult, videoIds: [second.videoId] });
    for (const body of [metadata({ youtubeCredentialVersion: 4 }), metadata({ geminiCredentialVersion: 8 }),
      metadata({ publicData: { ...metadata().publicData as object, videoId: second.videoId } }), metadata({ estimate: { kind: "server_estimate", result: other } })]) {
      stub(() => json(200, body));
      expect(await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal)).toEqual({ kind: "failed", code: "invalid_response", status: 200 });
    }
  });

  it("Gemini 설정이 없으면 보내지 않고, 서버 오류 코드·로그인 만료·취소를 그대로 알린다", async () => {
    let calls = stub(() => json(200, metadata()), 0);
    expect(await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal)).toEqual({ kind: "failed", code: "not_configured", status: 503 });
    expect(calls.map(call => call.method)).toEqual(["GET"]);
    stub(() => json(409, { code: "stale" }));
    expect(await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal)).toEqual({ kind: "failed", code: "stale", status: 409 });
    stub(() => json(429, { code: "analysis_in_progress" }));
    expect(await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal)).toEqual({ kind: "failed", code: "analysis_in_progress", status: 429 });
    stub(() => json(401, { code: "unauthorized" }));
    expect(await requestMetadataEstimate(pick.videoId, 3, new AbortController().signal)).toEqual({ kind: "denied" });
    const controller = new AbortController();
    controller.abort();
    calls = stub(() => json(200, metadata()));
    vi.stubGlobal("fetch", vi.fn(async (_path: string, init: RequestInit = {}) => { init.signal?.throwIfAborted(); return json(200, settings(7)); }));
    expect(await requestMetadataEstimate(pick.videoId, 3, controller.signal)).toEqual({ kind: "failed", code: "cancelled", status: 0 });
    expect(calls).toEqual([]);
  });
});

// P1-08-SHORTS-ORIGINAL-REPORT-S4-CANCEL-FOCUS(Master msg_30272a9121c4 배정 1, msg_334ab3a1db49 배정 2): 추정 명시 취소 뒤 초점과 출처 글자 대비.
// 브라우저 확인(취소 뒤 초점·다음 Tab·늦은 응답·선택 변경·탭 이동, 실측 대비)은 인계 문서의 합성 실제 Next 재현 전후를 본다.
describe("P1-08 S4 추정 취소 초점과 글자 대비", () => {
  const analyze = readFileSync("components/admin/shorts-source-steps/shorts-source-analyze.tsx", "utf8").replace(/\r\n/g, "\n");
  const between = (from: string, to: string) => analyze.slice(analyze.indexOf(from), analyze.indexOf(to, analyze.indexOf(from)));

  it("직접 누른 '추정 취소'만 같은 칸의 추정 단추로 초점을 돌리고, 숨은 칸·다른 곳에 있는 초점은 끌어오지 않는다", () => {
    expect(between("function cancelEstimate", "\n  }\n")).toContain("refocusAfterCancel.current = true;");
    expect(between("async function runEstimate", "function cancelEstimate")).not.toContain("refocusAfterCancel");
    const effect = between("useEffect(() => {\n    if (estimating || !refocusAfterCancel.current) return;", "}, [estimating, tab]);");
    expect(effect).toContain('tab !== "estimate" || panel.hasAttribute("hidden")');
    expect(effect).toContain("if (active && active !== document.body && !panel.contains(active)) return;");
    expect(effect).toContain("button.focus();");
    expect(analyze).toContain("<button ref={estimateButton} type=\"button\" className={s.primary} aria-describedby={`${id}-estimate-scope`}");
    // 영상이 바뀌면(새로 그림) 끊기만 하고 초점 표시는 세우지 않는다.
    expect(between("// 분석 중에 영상이 바뀌면", "async function runEstimate")).not.toContain("refocusAfterCancel.current = true");
  });

  it("'확인 불가' 글자와 11px 추정 배지는 실제 배경(진한 보라 카드·안쪽 칸·추정 카드)과 4.5:1 이상이다", () => {
    const css = readFileSync("components/admin/shorts-source-steps/source-steps.module.css", "utf8").replace(/\r\n/g, "\n");
    const unconfirmed = /\.root \[data-cell="unconfirmed"\] \{ color: (#[0-9a-f]{6});/.exec(css)?.[1];
    const badge = /\.estimateBadge \{[^}]*background: (#[0-9a-f]{6}); color: #fff;[^}]*font-size: 11px;/.exec(css)?.[1];
    expect(unconfirmed).toBeDefined();
    expect(badge).toBeDefined();
    const rgb = (hex: string) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
    const lum = (hex: string) => { const [r, g, b] = rgb(hex).map(value => { const x = value / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const card = (tone: string) => new RegExp(`\\n\\.card${tone} \\{[^}]*background: (#[0-9a-f]{6})`).exec(css)?.[1];
    const backgrounds = [card(""), card('\\[data-tone="estimate"\\]'), card('\\[data-tone="video"\\]'), /\n\.reportField \{[^}]*background: (#[0-9a-f]{6})/.exec(css)?.[1]];
    for (const background of backgrounds) { expect(background).toBeDefined(); expect(ratio(unconfirmed!, background!)).toBeGreaterThanOrEqual(4.5); }
    // 단일 어두운 테마: 흰색 계열 바탕이 다시 들어오면 밝은 섬이 생긴다.
    expect(css).not.toMatch(/background: (#fff\b|#f[0-9a-f]{5}\b(?<!#f97316)|rgb\(2\d\d 2\d\d 2\d\d)/);
    expect(ratio("#ffffff", badge!)).toBeGreaterThanOrEqual(4.5);
    // 이전 값은 기준 미달이었다(재발 감지): #94a3b8 2.45:1(#f8fafc), 흰 글자/#d97706 3.19:1.
    expect(ratio("#94a3b8", "#f8fafc")).toBeLessThan(4.5);
    expect(ratio("#ffffff", "#d97706")).toBeLessThan(4.5);
  });
});
