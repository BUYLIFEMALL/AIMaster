export type ArtStyle =
  | "modern_korean_webtoon"
  | "shonen_manga"
  | "romance_fantasy"
  | "chibi_sd_casual"
  | "american_hero_comic"
  | "european_retro_comic"
  | "noir_monochrome"
  | "watercolor_fairytale"
  | "animation_3d"
  | "korean_ink_wash"
  | "retro_90s_anime";

export type LayoutType = "webtoon_vertical" | "comic_grid";

export type BalloonStyle = "round_smooth" | "classic_rect" | "action_spike";

export interface CharacterInfo {
  id: string;
  name: string;
  description: string;
  referenceImageUrl?: string;
  characterSheetUrl?: string;
}

export interface CutScene {
  cutIndex: number;
  cameraAngle: string;
  characterNames: string[];
  description: string;
  dialogue: string;
  prompt: string;
  imageUrl?: string;
  isGenerating?: boolean;
  error?: string;
}

export interface WebtoonProject {
  id: string;
  title: string;
  author: string;
  synopsis: string;
  artStyle: ArtStyle;
  layout: LayoutType;
  balloonStyle: BalloonStyle;
  includeCover: boolean;
  characters: CharacterInfo[];
  chapterCount: number;
  cutCount: number;
  storyPrompt: string;
  scriptText: string;
  coverImageUrl?: string;
  isCoverGenerating?: boolean;
  cuts: CutScene[];
  updatedAt: string;
}

export interface AppSettings {
  textModel: "gemini-3.8-flash" | "gemini-3.5-flash-lite";
  imageModel: "nano-banana-2" | "pollinations-flux";
  /** Gemini 그림 실패 시 외부 무료 대체 그림(pollinations.ai) 사용 — 회원이 설정 창에서 켤 때만(2026-11-28, 기본 꺼짐) */
  allowExternalFallback?: boolean;
  /** v2: 이 설정을 저장한 로그인 회원 ID. 지금 계정과 다르면 외부 관련 선택은 기본값으로 읽는다(src/lib/storage.ts) */
  settingsOwner?: string | null;
}
