import { z } from "zod";
import { hasShortsVaultSecret } from "./shorts-vault-contract";

export const SHORTS_ANALYSIS_URI = "/api/admin/shorts-analysis";

export const shortsAnalysisAvailabilitySchema = z.strictObject({
  semantic: z.strictObject({ shorts: z.enum(["configured", "not_configured"]) }),
});

const videoId = /^[A-Za-z0-9_-]{11}$/;

export function youtubeVideoId(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    let id: string | null = null;
    if (url.hostname === "youtu.be") {
      id = /^\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
    } else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
      const ids = url.searchParams.getAll("v");
      if (url.pathname === "/watch" && ids.length === 1) id = ids[0];
      else id = /^\/shorts\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
    }
    return id && videoId.test(id) ? id : null;
  } catch {
    return null;
  }
}

// P1-08-SHORTS-ORIGINAL-REPORT-S1-CONTRACT: 원본(Shorts Viral Studio v2.01 pipeline.ts analyzeVideosAI)의 ② 분석 보고서 모양.
// - 11대 메커니즘·4구간 타임라인의 제목·아이콘·구간은 이 파일이 고정한다. 모델은 tactic·analysis(·psychologicalTrigger)만 채운다.
// - 비어 있는 칸은 원본처럼 "확인 불가"로 채운다(지어내지 않음). promptModifiers만 빈 문자열을 허용한다.
// - basis는 근거 종류다. youtube_video = Gemini가 공개 영상을 직접 봄, youtube_metadata = 제목·지표·설명·댓글만으로 추정.
//   추정 보고서는 영상 직접 분석 결과(evidence "youtube_video")에 넣을 수 없고, 따로 shortsEstimateResultSchema로만 오간다.
//   추정 보고서는 영상을 봐야 아는 칸(메커니즘 11·타임라인 4·시각 DNA 7)이 모두 "확인 불가"이거나 "(추정) 내용"이어야 하고,
//   영어 키워드는 빈 문자열이거나 "(추정) 내용"이며, 받아쓰기(transcript)는 없고, 경고(note)가 있어야 한다(Tester S1 검수).
//   Content DNA·댓글 반응은 제목·설명·댓글에서 읽는 값이라 표시 대상이 아니다.
// - 기존 결과(findings만, report 없음)는 그대로 통과한다. report는 선택이고, 기존 z.object 소비자는 report를 몰라도 그대로 읽는다.
export const SHORTS_UNCONFIRMED = "확인 불가";
export const SHORTS_ESTIMATE_PREFIX = "(추정)";
export const SHORTS_MECHANISMS = [
  { title: "첫 1초 Hook", icon: "⚡", hint: "첫 1초 동안 시청자를 멈추게 만든 시각·청각 장치" },
  { title: "0~3초 시청자 붙잡는 장치", icon: "🪝", hint: "스와이프를 막는 오프닝 연출과 호기심 유발 방식" },
  { title: "문제 제기 (Problem Framing)", icon: "❓", hint: "시청자의 결핍·공감을 건드리는 문제 설정 방식" },
  { title: "호기심 Gap (Curiosity Gap)", icon: "🔍", hint: "끝까지 보게 만드는 미제 장치와 정보 지연" },
  { title: "정보 공개 순서 (Pacing & Reveal)", icon: "📈", hint: "정보 분배와 빌드업 템포" },
  { title: "반전 및 보상 (Twist / Payoff)", icon: "🎁", hint: "기대를 넘는 반전 또는 카타르시스 보상 지점" },
  { title: "CTA (행동 유도 전략)", icon: "📢", hint: "댓글·공유·저장을 유도한 방식" },
  { title: "영상 길이 및 최적화", icon: "⏱️", hint: "완청과 반복 재생을 유도한 길이 설계" },
  { title: "컷 전환 빈도 (Cut Pace)", icon: "🎬", hint: "컷 전환 주기와 화면 변화" },
  { title: "자막 스타일 (Caption Style)", icon: "📝", hint: "자막의 형태·색·위치·등장 타이밍" },
  { title: "BGM 및 효과음 타이밍", icon: "🎵", hint: "음악·효과음의 완급과 강조 지점" },
] as const;
export const SHORTS_TIMELINE = [
  { range: "0:00 ~ 0:03 (Hook)", title: "Hook" },
  { range: "0:03 ~ 0:15 (Build-up)", title: "Build-up" },
  { range: "0:15 ~ 0:40 (Climax / Reveal)", title: "Climax / Reveal" },
  { range: "0:40 ~ 끝 (Loop & CTA)", title: "Loop & CTA" },
] as const;
export const SHORTS_VISUAL_FIELDS = ["lensAndFraming", "cameraMovement", "lightingArchitecture", "colorGrading",
  "subjectComposition", "textureAesthetic", "motionVFXPacing"] as const;
export const SHORTS_COMMENT_CATEGORIES = ["Positive", "Question", "Request", "Negative"] as const;
export const shortsReportBases = ["youtube_video", "youtube_metadata"] as const;

const reportText = (max: number) => z.string().trim().min(1).max(max);
/** "확인 불가"이거나 "(추정)" 뒤에 실제 내용이 있는 문장. */
export const isShortsEstimateText = (value: string) => value === SHORTS_UNCONFIRMED
  || (value.startsWith(SHORTS_ESTIMATE_PREFIX) && value.slice(SHORTS_ESTIMATE_PREFIX.length).trim().length > 0);
// 엔진 이름은 모델 이름에 쓰는 글자만 받는다. 키 모양은 보관함과 같은 기준(hasShortsVaultSecret: 실제 길이의 AIza…·sk-…·비밀 헤더 이름)으로만 거절해
// gemini-task-tuned·desk-lite 같은 보통 이름을 막지 않는다(Tester S1 다시 검수, S1-LABEL).
const modelLabelSchema = z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9 _.:/()-]*$/)
  .refine(value => !hasShortsVaultSecret(value), { message: "model_label_secret" });
export const shortsVisualStyleSchema = z.strictObject({
  lensAndFraming: reportText(300), cameraMovement: reportText(300), lightingArchitecture: reportText(300), colorGrading: reportText(300),
  subjectComposition: reportText(300), textureAesthetic: reportText(300), motionVFXPacing: reportText(300),
  /** 이미지·영상 생성 AI에 넣을 영어 키워드(쉼표 구분). 없으면 빈 문자열. */
  promptModifiers: z.string().trim().max(600),
});

export const shortsReportSchema = z.strictObject({
  basis: z.enum(shortsReportBases),
  /** 분석 엔진 표시 이름(예: Gemini 모델 이름). 키·주소는 넣지 않는다. */
  modelLabel: modelLabelSchema,
  mechanisms: z.array(z.strictObject({ title: z.string(), icon: z.string(), tactic: reportText(200), analysis: reportText(600) }))
    .length(SHORTS_MECHANISMS.length),
  timeline: z.array(z.strictObject({ range: z.string(), title: z.string(), tactic: reportText(300), psychologicalTrigger: reportText(200) }))
    .length(SHORTS_TIMELINE.length),
  visualStyle: shortsVisualStyleSchema,
  contentDNA: z.strictObject({ topicPattern: reportText(300), hookPattern: reportText(300), narrativePattern: reportText(300) }),
  commentInsights: z.array(z.strictObject({ category: z.enum(SHORTS_COMMENT_CATEGORIES), insight: reportText(300) })).max(12),
  /** 노란 경고(추정으로 대체한 이유 등). 없으면 null. */
  note: reportText(400).nullable(),
  /** 영상에서 실제로 들은 대사 받아쓰기. 영상 직접 분석일 때만, 없으면 null. */
  transcript: z.string().trim().min(1).max(12000).nullable(),
}).superRefine((report, context) => {
  report.mechanisms.forEach((item, index) => {
    const fixed = SHORTS_MECHANISMS[index];
    if (fixed && (item.title !== fixed.title || item.icon !== fixed.icon)) context.addIssue({ code: "custom", path: ["mechanisms", index], message: "fixed_mechanism" });
  });
  report.timeline.forEach((item, index) => {
    const fixed = SHORTS_TIMELINE[index];
    if (fixed && (item.range !== fixed.range || item.title !== fixed.title)) context.addIssue({ code: "custom", path: ["timeline", index], message: "fixed_timeline" });
  });
  if (report.basis === "youtube_metadata") {
    if (report.transcript !== null) context.addIssue({ code: "custom", path: ["transcript"], message: "estimate_has_transcript" });
    if (report.note === null) context.addIssue({ code: "custom", path: ["note"], message: "estimate_needs_note" });
    const unmarked = (path: (string | number)[]) => context.addIssue({ code: "custom", path, message: "estimate_unmarked" });
    report.mechanisms.forEach((item, index) => {
      if (!isShortsEstimateText(item.tactic)) unmarked(["mechanisms", index, "tactic"]);
      if (!isShortsEstimateText(item.analysis)) unmarked(["mechanisms", index, "analysis"]);
    });
    report.timeline.forEach((item, index) => {
      if (!isShortsEstimateText(item.tactic)) unmarked(["timeline", index, "tactic"]);
      if (!isShortsEstimateText(item.psychologicalTrigger)) unmarked(["timeline", index, "psychologicalTrigger"]);
    });
    for (const field of SHORTS_VISUAL_FIELDS) if (!isShortsEstimateText(report.visualStyle[field])) unmarked(["visualStyle", field]);
    const modifiers = report.visualStyle.promptModifiers;
    if (modifiers !== "" && !(modifiers.startsWith(SHORTS_ESTIMATE_PREFIX) && modifiers.slice(SHORTS_ESTIMATE_PREFIX.length).trim())) unmarked(["visualStyle", "promptModifiers"]);
  }
});

export type ShortsReport = z.infer<typeof shortsReportSchema>;
/**
 * 이미지·영상 생성 AI에 넘길 영어 키워드. 추정 보고서의 "(추정)" 표시는 화면·보관용이라 생성 입력에서는 뗀다(주인님 직접 지시, Tester S1 다시 검수 2번).
 * 화면에는 report.visualStyle.promptModifiers(표시 그대로)를 보여 주고, 생성 요청에는 이 값만 쓴다. 빈 값이면 빈 문자열.
 */
export const shortsGenerationModifiers = (report: Pick<ShortsReport, "visualStyle">) => report.visualStyle.promptModifiers
  // 위치·횟수와 상관없이 "(추정)"을 모두 떼고 쉼표 항목을 정리한다("(추정) top view, (추정) warm light" → "top view, warm light", Tester b7a5264 검수).
  .split(",").map(part => part.replaceAll(SHORTS_ESTIMATE_PREFIX, " ").replace(/\s+/g, " ").trim()).filter(Boolean).join(", ");
/** 영상 직접 분석 결과에 붙는 보고서: 근거는 반드시 youtube_video. */
const videoReportSchema = shortsReportSchema.refine(report => report.basis === "youtube_video", { message: "report_basis_mismatch", path: ["basis"] });

const description = z.string().trim().min(1).max(600);
export const shortsFindingsSchema = z.object({
  summary: description,
  hook: description.nullable(),
  composition: description.nullable(),
  sound: description.nullable(),
  segments: z.array(z.object({
    timestamp: z.string().regex(/^\d{2,3}:[0-5]\d$/),
    evidence: description,
  })).max(12),
  draftPrompt: z.string().trim().min(1).max(1400).nullable(),
});

export const shortsAnalysisResultSchema = z.object({
  evidence: z.literal("youtube_video"),
  findings: shortsFindingsSchema,
  /** S1: 원본 모양 보고서(선택). 예전 결과에는 없다. */
  report: videoReportSchema.optional(),
});

export type ShortsAnalysisResult = z.infer<typeof shortsAnalysisResultSchema>;

// P1-08-SHORTS-MULTI-VIDEO-ANALYSIS-API: 원본처럼 영상 최대 3개를 한 번에 분석한다.
// 요청이 {urls}일 때만 이 모양을 쓴다. 기존 {url} 요청의 응답은 위 모양 그대로다.
// 이 모양은 위 shortsAnalysisResultSchema로 읽어도 통과한다(videoIds·video 키만 빠짐).
export const shortsAnalysisMaxVideos = 3;
export const shortsMultiFindingsSchema = shortsFindingsSchema.extend({
  segments: z.array(z.object({
    video: z.number().int().min(1).max(shortsAnalysisMaxVideos),
    timestamp: z.string().regex(/^\d{2,3}:[0-5]\d$/),
    evidence: description,
  })).max(12),
});

export const shortsMultiAnalysisResultSchema = z.object({
  evidence: z.literal("youtube_video"),
  videoIds: z.array(z.string().regex(videoId)).min(1).max(shortsAnalysisMaxVideos),
  findings: shortsMultiFindingsSchema,
  /** S1: 원본 모양 보고서(선택). 여러 영상의 공통 패턴을 한 보고서로 낸다. */
  report: videoReportSchema.optional(),
}).refine(({ videoIds, findings }) => new Set(videoIds).size === videoIds.length
  && findings.segments.every(segment => segment.video <= videoIds.length));

export type ShortsMultiAnalysisResult = z.infer<typeof shortsMultiAnalysisResultSchema>;

// S1: 영상 직접 분석이 안 될 때 원본처럼 제목·지표·설명·댓글만으로 낸 추정 결과(S3에서 씀).
// evidence가 "youtube_metadata"라 위 shortsAnalysisResultSchema·shortsMultiAnalysisResultSchema(영상 근거)로는 읽히지 않는다.
// 그래서 ③ 소재 근거·탭 저장·보관함 근거가 추정을 영상 직접 분석으로 받아들이지 않는다. findings(영상 관찰)는 없다.
export const shortsEstimateResultSchema = z.object({
  evidence: z.literal("youtube_metadata"),
  videoIds: z.array(z.string().regex(videoId)).min(1).max(shortsAnalysisMaxVideos),
  report: shortsReportSchema.refine(report => report.basis === "youtube_metadata", { message: "report_basis_mismatch", path: ["basis"] }),
}).refine(({ videoIds }) => new Set(videoIds).size === videoIds.length);

export type ShortsEstimateResult = z.infer<typeof shortsEstimateResultSchema>;
