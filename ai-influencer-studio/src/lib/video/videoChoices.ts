// 이 앱에서 고를 수 있는 AI 영상 모델 — 화면·서버 공용(2026-11-23, CC-SNS-01).
// 공용 프로그램용 목록(VIDEO_MODELS)을 쓰고, 2026-11-23 공식 문서로 확인한 차이만 여기서 덮는다(사본은 고치지 않는다).
import { motionPrompt, sceneCost, STUDIO_EXTRA_MODELS, VIDEO_MODELS, type ProgramVideoModel } from "./videoModels";

/** 업체로 보내는 영상 프롬프트(생성·갤러리 「생성 정보」가 같이 씀). 움직임 지시 + 같은 얼굴·머리·옷 유지 */
export function videoPromptFor(motion: string): string {
  return motionPrompt(`${motion ? `${motion}. ` : ""}Keep the same face, hairstyle and outfit as the first frame.`, false);
}

/** fal 공식 페이지: 2026-11-11 제거, API 요청 불가 */
const REMOVED = new Set(["fal-ai/bytedance/seedance/v1.5/pro/image-to-video"]);
const FIX: Record<string, Partial<ProgramVideoModel>> = {
  "gemini-omni-1.1-flash": { note: "본인 Gemini 키(결제 연결 필요) · 12월 3일부터 1.2로 자동 전환" },
  "bytedance/seedance-1-lite": { durations: [5, 10], note: "가장 저렴 · 720p · 단가는 10월 22일 확인값" },
  "fal-ai/kling-video/o3/standard/image-to-video": { perSec: 0.084, note: "고품질 · 본인 fal 키" },
};

/** 2026-11-23 실사 인물 비교 후보(영상 스튜디오 추가 목록에서 세 개만). fal Veo는 11-17 종료라 넣지 않음. 레퍼런스 docs/HANDOFF_20261123_VIDEO_REALISM_MODELS.md */
const REALISM_EXTRAS = new Set(["fal-ai/kling-video/v3/standard/image-to-video", "bytedance/seedance-2.0/image-to-video", "minimax/h3/image-to-video"]);

export const VIDEO_CHOICES: readonly ProgramVideoModel[] = [...VIDEO_MODELS, ...STUDIO_EXTRA_MODELS.filter((m) => REALISM_EXTRAS.has(m.id))]
  .filter((m): m is ProgramVideoModel => m.provider !== "runway" && m.provider !== "vidu" && !REMOVED.has(m.id))
  .map((m) => ({ ...m, ...FIX[m.id] }));

export function findVideoChoice(id: unknown): ProgramVideoModel | undefined {
  return VIDEO_CHOICES.find((m) => m.id === id);
}

export function videoCost(id: string, seconds: number): number {
  const model = findVideoChoice(id);
  return model ? sceneCost(model, false, seconds) : 0;
}

export type VideoState = "starting" | "running" | "done" | "failed" | "unknown";
/** 화면에 주는 값(업체 작업 정보 없음) */
export type VideoItem = { id: string; state: VideoState; model: string; seconds: number; createdAt: number; error?: string; url?: string; photoId?: string; /** 업체로 보낸 프롬프트·움직임 지시(2026-11-23부터) */ prompt?: string; motion?: string };
