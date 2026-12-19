// 화면 주소 한곳(서버·브라우저 공용, 지시어 없음). 주인님 결정 2026-12-18: 짧은 주소.
export const PATHS = { home: "/", image: "/image", audio: "/audio", shorts: "/shorts", settings: "/settings", guide: "/guide" } as const;
export const SETTINGS_LABEL = "API키등록·플랫폼연동";
export const PROGRAMS_URL = "https://www.buylife.xyz/programs";
export const PROGRAM_INFO_URL = `${PROGRAMS_URL}/multimedia-analyzer`;

/** 상단 메뉴 5개(주인님이 표시한 순서). */
export const MENU = [
  { href: PATHS.image, icon: "🖼️", label: "이미지 분석" },
  { href: PATHS.audio, icon: "🎧", label: "오디오 분석" },
  { href: PATHS.shorts, icon: "🎬", label: "영상 분석" },
  { href: PATHS.settings, icon: "🔑", label: SETTINGS_LABEL },
  { href: PATHS.guide, icon: "📖", label: "사용매뉴얼" },
] as const;
