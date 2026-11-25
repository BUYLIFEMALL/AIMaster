// 이 앱에서 고를 수 있는 AI 영상 모델 — 화면·서버 공용(2026-11-23, CC-SNS-01).
// 공용 프로그램용 목록(VIDEO_MODELS)을 쓰고, 2026-11-23 공식 문서로 확인한 차이만 여기서 덮는다(사본은 고치지 않는다).
import { motionPrompt, OMNI_LEGACY_ID, sceneCost, STUDIO_EXTRA_MODELS, VIDEO_MODELS, type ProgramVideoModel } from "./videoModels";

/** 움직임 예시(2026-11-24 주인님 지시) — 화면은 한국어 이름, 업체에는 모델이 잘 알아듣는 영어 지시 */
export const MOTION_PRESETS: { label: string; prompt: string }[] = [
  { label: "셀카 유지", prompt: "Handheld selfie shot, she holds the phone steady at arm's length and looks into the lens, tiny natural hand shake" },
  { label: "살짝 미소", prompt: "She looks at the camera and slowly breaks into a soft, natural smile" },
  { label: "머리 넘기기", prompt: "She gently tucks her hair behind her ear with one hand, then looks back at the camera" },
  { label: "고개 돌리기", prompt: "She slowly turns her head from a slight side angle toward the camera and smiles" },
  { label: "걸어오기", prompt: "She walks slowly toward the camera with relaxed, natural steps, camera gently tracking backward" },
  { label: "눈 맞추기", prompt: "She holds eye contact with the camera, blinks naturally and breathes calmly, almost still" },
];
const REALISM = "Photorealistic real person, natural blinking and subtle breathing, stable facial features, no face morphing, no distorted hands.";

/** 업체로 보내는 영상 프롬프트(생성·갤러리 「생성 정보」가 같이 씀). 예시는 영어 지시로 바꾸고, 같은 얼굴·머리·옷 유지 + 실사 인물 고정 문장 */
export function videoPromptFor(motion: string): string {
  const m = motion.trim();
  const preset = MOTION_PRESETS.find((p) => p.label === m)?.prompt ?? m;
  return motionPrompt(`${preset ? `${preset}. ` : ""}Keep the same face, hairstyle and outfit as the first frame. ${REALISM}`, false);
}

/** 2026-11-24 전 틀 — 프롬프트를 저장하지 않던 예전 영상의 「참고용」 표시에만 씀 */
export function legacyVideoPromptFor(motion: string): string {
  return motionPrompt(`${motion ? `${motion}. ` : ""}Keep the same face, hairstyle and outfit as the first frame.`, false);
}

/** fal 공식 페이지: 2026-11-11 제거, API 요청 불가 */
const REMOVED = new Set(["fal-ai/bytedance/seedance/v1.5/pro/image-to-video"]);
const FIX: Record<string, Partial<ProgramVideoModel>> = {
  "gemini-omni-1.2-flash": { note: "본인 Gemini 키(결제 연결 필요) · 720p · 2026-12-03부터 구글이 1.1을 1.2로 자동 전환" },
  "bytedance/seedance-1-lite": { durations: [5, 10], note: "가장 저렴 · 720p · 단가는 10월 22일 확인값" },
  "fal-ai/kling-video/o3/standard/image-to-video": { perSec: 0.084, note: "고품질 · 본인 fal 키" },
  "fal-ai/kling-video/v3/standard/image-to-video": { note: "추천 · 실사 인물 비교 시험 1위(얼굴 유지·자연스러움) · 본인 fal 키" },
  "minimax/h3/image-to-video": { note: "가성비 · 실사 인물 비교 시험 2위 · 본인 fal 키" },
};

/** 2026-11-23 실사 인물 비교 후보(영상 스튜디오 추가 목록에서 세 개만). fal Veo는 11-17 종료라 넣지 않음. 레퍼런스 docs/HANDOFF_20261123_VIDEO_REALISM_MODELS.md */
// Seedance 2.x는 실사 인물 사진(AI 얼굴 포함)을 업체 정책으로 거절해 넣지 않음(2026-11-23 실측·주인님 결정)
const REALISM_EXTRAS = new Set(["fal-ai/kling-video/v3/standard/image-to-video", "minimax/h3/image-to-video"]);
/** 맨 위(추천)·기본값 — 2026-11-23 같은 사진 비교 시험 1위, 2026-11-25 주인님 「기본 Kling 3.0, 다른 모델도 선택」 */
const RECOMMENDED = "fal-ai/kling-video/v3/standard/image-to-video";
export const DEFAULT_VIDEO_MODEL = RECOMMENDED;

export const VIDEO_CHOICES: readonly ProgramVideoModel[] = [...VIDEO_MODELS, ...STUDIO_EXTRA_MODELS.filter((m) => REALISM_EXTRAS.has(m.id))]
  .filter((m): m is ProgramVideoModel => m.provider !== "runway" && m.provider !== "vidu" && !REMOVED.has(m.id))
  .map((m) => ({ ...m, ...FIX[m.id] }))
  .sort((a, b) => Number(b.id === RECOMMENDED) - Number(a.id === RECOMMENDED));

export function findVideoChoice(id: unknown): ProgramVideoModel | undefined {
  // 예전 Omni 1.1 이름(저장된 기록·오래 열린 화면)은 1.2 줄로 찾는다 — 공용 기준 videoModels.ts의 OMNI_LEGACY_ID와 같은 규칙(2026-11-24)
  const want = id === OMNI_LEGACY_ID ? "gemini-omni-1.2-flash" : id;
  return VIDEO_CHOICES.find((m) => m.id === want);
}

export function videoCost(id: string, seconds: number): number {
  const model = findVideoChoice(id);
  return model ? sceneCost(model, false, seconds) : 0;
}

export type VideoState = "starting" | "running" | "done" | "failed" | "unknown";
/** 화면에 주는 값(업체 작업 정보 없음) */
export type VideoItem = { id: string; state: VideoState; model: string; seconds: number; createdAt: number; error?: string; url?: string; photoId?: string; /** 업체로 보낸 프롬프트·움직임 지시(2026-11-23부터) */ prompt?: string; motion?: string };
