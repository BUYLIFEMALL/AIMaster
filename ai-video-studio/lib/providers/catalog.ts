// AI 영상 스튜디오 — 공급자·모델 목록(화면과 서버 공용, 서버 전용 코드 없음).
// 모델·단가·길이는 공용 기준 코드 ai-video-models(@/lib/video/videoModels — 이 프로그램이 기준)에서 그대로 가져온다.
// 여기서는 화면에 필요한 공급자 설명·키 이름과 「이 모델이 무엇을 받는지」만 덧붙인다.
import { STUDIO_VIDEO_MODELS, findStudioVideoModel, sceneCost, type VideoModel, type VideoProvider } from "@/lib/video/videoModels";

export type ProviderId = VideoProvider;
export type AspectRatio = "16:9" | "9:16";

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  keyProvider: string;
  keyLabel: string;
  keyLink: string;
  /** 사용량·작업 상태를 보는 업체 콘솔(만드는 중 4분 넘으면 안내, v1.10) */
  usageLink: string;
  placeholder: string;
  description: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    keyProvider: "gemini",
    keyLabel: "Google Gemini API Key",
    keyLink: "https://aistudio.google.com/app/apikey",
    usageLink: "https://aistudio.google.com/usage",
    placeholder: "AIzaSy...",
    description: "Gemini Omni Flash 영상(글만·사진→영상·시작/끝 장면)과 프롬프트 다듬기에 씁니다. 결제가 연결된(유료 등급) 키가 필요합니다.",
  },
  fal: {
    id: "fal",
    name: "fal",
    keyProvider: "fal",
    keyLabel: "fal API Key",
    keyLink: "https://fal.ai/dashboard/keys",
    usageLink: "https://fal.ai/dashboard/requests",
    placeholder: "xxxxxxxx-xxxx-...:xxxxxxxx",
    description: "Kling·Seedance 등 여러 영상 모델을 키 하나로 씁니다. fal 계정에 크레딧을 충전해야 합니다.",
  },
  replicate: {
    id: "replicate",
    name: "Replicate",
    keyProvider: "replicate",
    keyLabel: "Replicate API Token",
    keyLink: "https://replicate.com/account/api-tokens",
    usageLink: "https://replicate.com/predictions",
    placeholder: "r8_...",
    description: "Seedance 1 Lite·Kling v2.1 영상 모델을 씁니다. Replicate 계정에 결제 수단이 등록돼 있어야 합니다.",
  },
  // 2026-11-11 직접 연동(v1.33)
  runway: {
    id: "runway",
    name: "Runway",
    keyProvider: "runway",
    keyLabel: "Runway API Key",
    keyLink: "https://dev.runwayml.com",
    usageLink: "https://dev.runwayml.com",
    placeholder: "Runway 개발자 사이트에서 만든 키",
    description: "Runway Gen-4.5·Gen-4 Turbo(사진→영상)를 씁니다. Runway 개발자 사이트(dev.runwayml.com)에서 키를 만들고 크레딧을 충전해야 합니다.",
  },
  vidu: {
    id: "vidu",
    name: "Vidu",
    keyProvider: "vidu",
    keyLabel: "Vidu API Key",
    keyLink: "https://platform.vidu.com",
    usageLink: "https://platform.vidu.com",
    placeholder: "Vidu 개발자 사이트에서 만든 키",
    description: "Vidu Q3 Turbo·Pro(사진→영상, 사진 비율을 따름)를 씁니다. Vidu 개발자 사이트(platform.vidu.com)에서 키를 만들고 크레딧을 충전해야 합니다. 실패한 생성은 과금되지 않습니다.",
  },
};

export interface StudioModel extends VideoModel {
  /** 시작 장면 사진이 꼭 필요한가(Gemini와 글→영상 주소가 있는 fal 모델은 글만으로 생성 가능) */
  needsImage: boolean;
  /** 고를 수 있는 화면 비율 — 비어 있으면 시작 사진 비율을 따른다 */
  aspects: AspectRatio[];
  /** 고를 수 있는 해상도(첫 값이 기본) — 비어 있으면 모델이 정함 */
  resolutions: string[];
  /** 소리를 함께 만들지 고를 수 있는가(fal 소리 칸이 있는 모델 — 기본 끔) */
  audioOption: boolean;
}

function studioOf(m: VideoModel): StudioModel {
  // 글→영상 주소가 있으면 사진 없이 만들 때 비율을 고른다(사진이 있으면 Kling 3.0처럼 사진 비율을 따르는 모델도 있음)
  const aspects: AspectRatio[] = m.provider === "gemini" || m.provider === "runway" || m.fal?.aspect || m.fal?.t2v || (!m.fal && m.id.includes("seedance")) ? ["16:9", "9:16"] : [];
  return { ...m, needsImage: m.provider !== "gemini" && !m.fal?.t2v, aspects, resolutions: [...(m.fal?.resolutions ?? [])], audioOption: !!m.fal?.audio };
}

export const MODELS: StudioModel[] = STUDIO_VIDEO_MODELS.map(studioOf);

/** 모델 카드 예시 영상 파일 이름(v1.13) — public/examples/<이름>.mp4·.jpg. 같은 장면(한옥 마당 첫눈)으로 만든 안내용 파일 */
export function exampleSlug(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
/** 예시 파일이 실제로 있는 모델 — 2026-10-24 시험 계정으로 생성. Replicate Kling v2.1은 업체 서비스 종료로 생성 실패해 없음 */
export const MODEL_EXAMPLES = new Set<string>([
  "alibaba-wan-3-0-image-to-video",
  "bytedance-seedance-1-lite",
  "bytedance-seedance-2-0-image-to-video",
  "fal-ai-kling-video-o3-standard-image-to-video",
  "fal-ai-kling-video-v3-standard-image-to-video",
  "fal-ai-veo3-1-image-to-video",
  "gemini-omni-1-2-flash",
  "minimax-h3-image-to-video",
]);

/** 업체 종료로 목록에서 뺀 모델 — 예전 생성 기록의 갤러리·합치기·필터에 원래 모델 번호 대신 보일 이름(2026-11-24) */
// Map으로 둬서 `toString`·`constructor`·`__proto__` 같은 상속 이름이 이름표로 잡히지 않게 한다(2026-11-24 Mac 독립 검수 P3).
const RETIRED_MODEL_NAMES: ReadonlyMap<string, string> = new Map([
  ["fal-ai/bytedance/seedance/v1.5/pro/image-to-video", "Seedance 1.5 Pro (fal · 서비스 종료)"],
  ["kwaivgi/kling-v2.1", "Kling v2.1 (Replicate · 서비스 종료)"],
]);
export function retiredModelName(id: string): string | undefined {
  return RETIRED_MODEL_NAMES.get(id);
}

export function findModel(id: unknown): StudioModel | undefined {
  const m = findStudioVideoModel(id);
  return m ? studioOf(m) : undefined;
}

export function clampSeconds(m: StudioModel, requested: unknown): number {
  const n = typeof requested === "number" ? requested : NaN;
  return (m.durations as readonly number[]).includes(n) ? n : m.durations[0];
}

/** 예상 비용(USD) — 화면에서는 「약」으로 안내하고 실제 청구는 회원 계정 기준 */
export function estCostUsd(m: StudioModel, seconds: number, withEnd: boolean, resolution?: string | null, audio = false): number {
  return Math.round(sceneCost(m, withEnd, seconds, resolution, audio) * 100) / 100;
}

/** 고른 해상도가 모델 목록에 있으면 그 값, 아니면 기본(첫 값) — 해상도 칸이 없는 모델은 null */
export function pickResolution(m: StudioModel, requested: unknown): string | null {
  if (!m.resolutions.length) return null;
  return typeof requested === "string" && m.resolutions.includes(requested) ? requested : m.resolutions[0];
}
