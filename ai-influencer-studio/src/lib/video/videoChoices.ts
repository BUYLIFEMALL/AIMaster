// 이 앱에서 고를 수 있는 AI 영상 모델 — 화면·서버 공용(2026-11-23, CC-SNS-01).
// 공용 프로그램용 목록(VIDEO_MODELS)을 쓰고, 2026-11-23 공식 문서로 확인한 차이만 여기서 덮는다(사본은 고치지 않는다).
import { sceneCost, VIDEO_MODELS, type ProgramVideoModel } from "./videoModels";

/** fal 공식 페이지: 2026-11-11 제거, API 요청 불가 */
const REMOVED = new Set(["fal-ai/bytedance/seedance/v1.5/pro/image-to-video"]);
const FIX: Record<string, Partial<ProgramVideoModel>> = {
  "gemini-omni-1.1-flash": { note: "본인 Gemini 키(결제 연결 필요) · 12월 3일부터 1.2로 자동 전환" },
  "bytedance/seedance-1-lite": { durations: [5, 10], note: "가장 저렴 · 720p · 단가는 10월 22일 확인값" },
  "fal-ai/kling-video/o3/standard/image-to-video": { perSec: 0.084, note: "고품질 · 본인 fal 키" },
};

export const VIDEO_CHOICES: readonly ProgramVideoModel[] = VIDEO_MODELS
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
export type VideoItem = { id: string; state: VideoState; model: string; seconds: number; createdAt: number; error?: string; url?: string; photoId?: string };
