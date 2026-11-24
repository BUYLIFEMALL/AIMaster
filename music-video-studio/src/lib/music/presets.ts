import { DEFAULT_NANO_BANANA_MODEL, getNanoBananaConfig } from "@/lib/ai/nanoBananaModels";
// [이미지 모델 교체 2026-10-17] 구형(gemini-2.5-flash-image·gemini-3.1-flash-image·*-preview) → 최신 정식(gemini-nano-banana-2.1·gemini-3-pro-image), 기준: ai-image-studio v1.11 lib/providers/adapters/gemini.ts.
// 실제 이미지 생성 시험은 하지 않았음 — 이미지 생성 오류가 나면 그때 테스트 검증한다(주인님 지시).
// 뮤직비디오 옵션 프리셋. 장르 10종·장면 수·기본 화풍은 참고 도구(Google Flow "뮤직비디오 만들기 V3")의
// 화면에서 확인한 항목을 따른다. 화풍 목록은 화면에서 5종(Cinematic·Anime·Oil Painting·Watercolor·Cyberpunk)까지만
// 확인되어 나머지 3종은 같은 성격으로 보탠 것이다.

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

export const GENRES: Option[] = [
  { value: "K-Pop", label: "K-Pop" },
  { value: "발라드", label: "발라드" },
  { value: "힙합", label: "힙합" },
  { value: "R&B", label: "R&B" },
  { value: "록", label: "록" },
  { value: "재즈", label: "재즈" },
  { value: "일렉트로닉", label: "일렉트로닉" },
  { value: "로파이", label: "로파이" },
  { value: "EDM", label: "EDM" },
  { value: "컨트리", label: "컨트리" },
];

export type ArtStyleId = "reference" | "cinematic" | "anime" | "oil" | "watercolor" | "cyberpunk" | "realistic" | "vintage" | "fantasy";
export const ART_STYLES: (Option<ArtStyleId> & { prompt: string })[] = [
  // v1.26 참고 이미지에서 분석한 화풍을 그대로 쓴다(분석 결과가 없을 때만 아래 prompt를 쓴다)
  { value: "reference", label: "참고 이미지 화풍 (분석 결과)", prompt: "exactly the same art style as the provided reference images (same medium, linework, coloring, shading, texture and color palette)" },
  { value: "cinematic", label: "Cinematic", prompt: "cinematic film still, anamorphic lens, dramatic lighting, rich color grading, shallow depth of field" },
  { value: "anime", label: "Anime", prompt: "high quality Japanese anime illustration, clean line art, painterly background, soft cel shading" },
  { value: "oil", label: "Oil Painting", prompt: "expressive oil painting, visible brush strokes, rich impasto texture, warm gallery lighting" },
  { value: "watercolor", label: "Watercolor", prompt: "delicate watercolor illustration, soft color bleeds, paper texture, airy light washes" },
  { value: "cyberpunk", label: "Cyberpunk", prompt: "cyberpunk neon city aesthetic, wet streets, magenta and cyan glow, futuristic atmosphere" },
  { value: "realistic", label: "Realistic", prompt: "photorealistic, natural light, true-to-life detail, 35mm photography look" },
  { value: "vintage", label: "Vintage Film", prompt: "vintage 16mm film look, soft grain, faded warm colors, nostalgic atmosphere" },
  { value: "fantasy", label: "Fantasy", prompt: "dreamlike fantasy art, luminous magical atmosphere, painterly detail, ethereal light" },
];

export const SCENE_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type SceneCount = (typeof SCENE_COUNTS)[number];

// 2026-10-23 v1.12: Google이 Gemini API의 Veo 3.1 Preview 3종을 2026-10-22 종료(ai.google.dev/gemini-api/docs/video) →
// 공식 대체 Gemini Omni Flash 하나로 교체. 호출은 공용 기준 코드 ai-video-providers(@/lib/video/videoProviders) 사용.
// 이름(VeoModelId·VEO_MODELS)은 저장된 프로젝트·화면 코드와 맞추려고 그대로 둔다 — 옛 Veo 값은 project.ts가 기본값으로 바꾼다.
export type VeoModelId = "gemini-omni-1.1-flash";
/** 초당 요금(USD, 720p, 공용 videoModels.ts 단가와 같음 — 바뀔 수 있어 화면에서는 "약"으로 안내) */
export const VEO_MODELS: (Option<VeoModelId> & { usdPerSecond: number; note: string })[] = [
  { value: "gemini-omni-1.1-flash", label: "Gemini Omni Flash", usdPerSecond: 0.1, note: "Google 공식 영상 모델(Veo 3.1 Preview 대체) · 결제 연결된 Gemini 키 필요" },
];

export const VIDEO_LENGTHS = [4, 6, 8] as const;
export type VideoLength = (typeof VIDEO_LENGTHS)[number];

export type AspectRatioId = "16:9" | "9:16";
export const ASPECT_RATIOS: Option<AspectRatioId>[] = [
  { value: "16:9", label: "16:9 가로" },
  { value: "9:16", label: "9:16 세로" },
];

// 2026-11-24: gemini-3.7-flash는 구글 문서에서 빠지고 3.8-flash로 자동 연결되는 이전 모델(docs/AI_MODEL_CATALOG.md 5절) → 실제 호출 모델 이름으로 정리(동작 같음)
export const TEXT_MODEL = "gemini-3.8-flash";
// 2026-10-17: 장면 이미지 모델 이름은 공용 기준 코드 gemini-image-models(@/lib/ai/nanoBananaModels — 기준은 ai-image-studio)의 기본 등급(주인님 지시로 통합). 화질·온도는 이 프로그램이 정한다(1K·0.7).
export const IMAGE_MODEL = getNanoBananaConfig(DEFAULT_NANO_BANANA_MODEL).modelName;

// v1.21 장면별 카메라 움직임 — 장면 영상 프롬프트에 넣는 영어 지시(auto는 예전 고정 문구 그대로). oneWay는 한 방향으로만 움직여 심리스 루프와 잘 맞지 않는 것.
export type CameraMotionId = "auto" | "static" | "push_in" | "pull_out" | "truck" | "orbit" | "drone" | "handheld";
export const CAMERA_MOTIONS: (Option<CameraMotionId> & { prompt: string; oneWay?: boolean })[] = [
  { value: "auto", label: "자동", prompt: "" },
  { value: "static", label: "고정", prompt: "Locked-off static camera on a tripod; the camera does not move, only the subject and environment move." },
  { value: "push_in", label: "천천히 다가가기", prompt: "Slow, steady dolly push-in toward the main subject.", oneWay: true },
  { value: "pull_out", label: "천천히 물러나기", prompt: "Slow, steady dolly pull-out away from the main subject, gradually revealing more of the surroundings.", oneWay: true },
  { value: "truck", label: "옆으로 이동", prompt: "Smooth lateral tracking shot moving sideways alongside the subject.", oneWay: true },
  { value: "orbit", label: "피사체 돌기", prompt: "Smooth arc shot orbiting slowly around the main subject." },
  { value: "drone", label: "드론처럼 내려다보며", prompt: "Aerial drone shot gliding slowly forward high above the scene, looking down.", oneWay: true },
  { value: "handheld", label: "손으로 든 느낌", prompt: "Handheld camera with subtle natural shake, intimate documentary feel." },
];
export const isCameraMotion = (v: unknown): v is CameraMotionId => CAMERA_MOTIONS.some((c) => c.value === v);
