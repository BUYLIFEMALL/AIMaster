import { z } from "zod";
import { shortsEstimateResultSchema } from "./shorts-analysis-contract";
import { youtubeCredentialVersion } from "./youtube-credential-contract";
import { youtubeVideoIdSchema } from "./youtube-shorts-search-contract";

export const shortsMetadataPath = "/api/admin/shorts-metadata-analysis";
export const shortsMetadataCommentLimit = 8;
export const shortsMetadataRequest = z.strictObject({
  videoId: youtubeVideoIdSchema, authorized: z.literal(true),
  youtubeCredentialVersion, geminiCredentialVersion: youtubeCredentialVersion,
  /** S3: 원본 모양 추정 보고서도 받겠다는 명시 선택. 없으면 기존 응답 그대로다. */
  estimate: z.literal(true).optional(),
});

const metric = z.number().int().nonnegative().nullable();
const text = (limit: number) => z.string().trim().min(1).max(limit);
const sample = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("sampled"), count: z.number().int().min(1).max(shortsMetadataCommentLimit) }),
  z.strictObject({ status: z.literal("empty"), count: z.literal(0) }),
  z.strictObject({ status: z.literal("unavailable"), count: z.null() }),
]);
export const shortsMetadataPublic = z.strictObject({
  videoId: youtubeVideoIdSchema,
  title: text(300), channelTitle: text(200), publishedAt: z.iso.datetime({ offset: true }),
  descriptionAvailable: z.boolean(), durationSeconds: metric,
  metrics: z.strictObject({ views: metric, likes: metric, comments: metric }),
  commentSample: sample,
});
export type ShortsMetadataPublic = z.infer<typeof shortsMetadataPublic>;

export const shortsMetadataEvidence = z.enum(["title", "description", "public_metrics", "comment_sample"]);
export type ShortsMetadataEvidence = z.infer<typeof shortsMetadataEvidence>;
const observation = z.strictObject({
  text: text(520), basedOn: z.array(shortsMetadataEvidence).min(1).max(4),
});
export const shortsMetadataInference = z.strictObject({
  summary: observation,
  topics: z.array(observation).max(6),
  productionHypotheses: z.array(observation).max(5),
});
export type ShortsMetadataInference = z.infer<typeof shortsMetadataInference>;

// P1-08-SHORTS-ORIGINAL-REPORT-S3-ESTIMATE: 요청에 estimate: true가 있을 때만 붙는 서버 재구성 추정 보고서.
// 이미 검증한 공개 사실(publicData)과 모델 추론(inference)만으로 서버가 만든다(새 호출 없음). 근거는 youtube_metadata이고
// 영상 직접 분석 결과(shortsAnalysisResultSchema)로는 읽히지 않는다. 만들 수 없으면 키 없이 기존 결과만 돌려준다.
export const shortsMetadataEstimate = z.strictObject({
  kind: z.literal("server_estimate"),
  result: shortsEstimateResultSchema,
});
export type ShortsMetadataEstimate = z.infer<typeof shortsMetadataEstimate>;

export const shortsMetadataResult = z.strictObject({
  schemaVersion: z.literal(1), evidence: z.literal("youtube_metadata"),
  youtubeCredentialVersion, geminiCredentialVersion: youtubeCredentialVersion,
  publicData: shortsMetadataPublic,
  inference: shortsMetadataInference.extend({ kind: z.literal("model_inference") }),
  estimate: shortsMetadataEstimate.optional(),
});
