import { SHORTS_ESTIMATE_PREFIX, SHORTS_MECHANISMS, SHORTS_TIMELINE, SHORTS_UNCONFIRMED } from "./shorts-analysis-contract";
import {
  shortsMetadataEstimate, type ShortsMetadataEstimate, type ShortsMetadataInference, type ShortsMetadataPublic,
} from "./shorts-metadata-contract";
import { hasShortsVaultSecret } from "./shorts-vault-contract";

// P1-08-SHORTS-ORIGINAL-REPORT-S3-ESTIMATE: 메타데이터 분석에서 이미 검증한 공개 사실과 모델 추론으로 원본 모양 추정 보고서를 서버가 만든다.
// - 새 호출·토큰 없음. 댓글·설명 원문, 키, 공급자 원문은 쓰지 않는다(publicData는 원문이 없고, inference는 복사 문장을 이미 거른 값이다).
// - 영상을 보지 않았으므로 화면·소리·자막·구간 칸은 "확인 불가"다. 받아쓰기는 없고 경고(note)를 단다.
// - 추론에서 옮긴 문장과 길이처럼 사실에서 해석한 문장에는 "(추정)"을 붙인다.
// - 계약을 통과하지 못하거나 키 모양·비밀이 섞이면 null을 돌려 기존 결과만 남긴다.
export const shortsEstimateNote = "영상을 직접 보지 않고 제목·설명·공개 지표·댓글 표본으로 추정했어요. 화면·소리·자막·구간별 연출은 확인할 수 없어요.";

const clip = (value: string, limit: number) => value.length <= limit ? value : `${value.slice(0, limit - 1).trimEnd()}…`;
// 추론 글 앞에 이미 붙은 "(추정)"은 떼고 한 번만 붙인다(Tester S3 검수 낮은 점 1).
const estimated = (value: string, limit: number) => {
  let body = value.trim();
  while (body.startsWith(SHORTS_ESTIMATE_PREFIX)) body = body.slice(SHORTS_ESTIMATE_PREFIX.length).trim();
  return clip(`${SHORTS_ESTIMATE_PREFIX} ${body}`, limit);
};

export function buildShortsMetadataEstimate(input: {
  facts: ShortsMetadataPublic; inference: ShortsMetadataInference; model: string; secrets: readonly string[];
}): ShortsMetadataEstimate | null {
  const { facts, inference, model, secrets } = input;
  const mechanisms = SHORTS_MECHANISMS.map(({ title, icon }) => ({ title, icon, tactic: SHORTS_UNCONFIRMED, analysis: SHORTS_UNCONFIRMED }));
  // 길이는 공개 사실(영상 길이)에서 해석할 수 있는 유일한 메커니즘이다. 완청 설계 자체는 영상을 봐야 안다.
  const lengthIndex = SHORTS_MECHANISMS.findIndex(item => item.title === "영상 길이 및 최적화");
  if (facts.durationSeconds !== null && lengthIndex >= 0) {
    mechanisms[lengthIndex] = { ...mechanisms[lengthIndex],
      tactic: estimated(`약 ${facts.durationSeconds}초 길이`, 200),
      analysis: estimated(`공개 정보의 영상 길이는 ${facts.durationSeconds}초예요. 완청·반복 재생을 노린 편집인지는 영상을 직접 봐야 확인할 수 있어요.`, 600) };
  }
  // 훅은 연출 가설에서 먼저 찾고, 없을 때만 제목 근거 주제를 쓴다(Tester S3 검수 낮은 점 2: 주제 글이 훅으로 들어가지 않게).
  const titleBased = [...inference.productionHypotheses, ...inference.topics].find(item => item.basedOn.includes("title"));
  const report = {
    basis: "youtube_metadata" as const,
    modelLabel: model,
    mechanisms,
    timeline: SHORTS_TIMELINE.map(({ range, title }) => ({ range, title, tactic: SHORTS_UNCONFIRMED, psychologicalTrigger: SHORTS_UNCONFIRMED })),
    visualStyle: {
      lensAndFraming: SHORTS_UNCONFIRMED, cameraMovement: SHORTS_UNCONFIRMED, lightingArchitecture: SHORTS_UNCONFIRMED, colorGrading: SHORTS_UNCONFIRMED,
      subjectComposition: SHORTS_UNCONFIRMED, textureAesthetic: SHORTS_UNCONFIRMED, motionVFXPacing: SHORTS_UNCONFIRMED, promptModifiers: "",
    },
    contentDNA: {
      topicPattern: inference.topics.length ? estimated(inference.topics.map(item => item.text).join(" · "), 300) : SHORTS_UNCONFIRMED,
      hookPattern: titleBased ? estimated(titleBased.text, 300) : SHORTS_UNCONFIRMED,
      narrativePattern: estimated(inference.summary.text, 300),
    },
    // 댓글 반응은 분류 근거(원문)를 남기지 않으므로 비운다. 댓글 표본 기반 주제는 topicPattern에 (추정)으로 들어간다.
    commentInsights: [],
    note: shortsEstimateNote,
    transcript: null,
  };
  const candidate = { kind: "server_estimate", result: { evidence: "youtube_metadata", videoIds: [facts.videoId], report } };
  const raw = JSON.stringify(candidate);
  if (hasShortsVaultSecret(candidate) || secrets.some(secret => secret && raw.includes(secret))) return null;
  const checked = shortsMetadataEstimate.safeParse(candidate);
  return checked.success ? checked.data : null;
}
