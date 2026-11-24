// 화풍 16가지 — AI 이미지 스튜디오(ai-image-studio/components/Step1PromptEnhancer.tsx PRESET_STYLES)와 같은 id·이름.
// id는 공용 DB 표 style_preset_prompts·ais_user_style_prompts의 style_id 검사 목록과 같아야 한다(두 프로그램이 같은 표를 쓴다).
export type PromptStyle = { id: string; icon: string; name: string; desc: string };

export const PROMPT_STYLES: readonly PromptStyle[] = [
  { id: "photorealistic", icon: "📷", name: "실사 포토리얼리즘", desc: "8K 카메라 렌즈 & 조명 디테일" },
  { id: "pixar_3d", icon: "✨", name: "픽사 3D 애니메이션", desc: "3D 캐릭터 & 입체적 라이팅" },
  { id: "ghibli_anime", icon: "☁️", name: "지브리 감성 애니", desc: "수채화 배경 & 몽환적 감성" },
  { id: "japanese_anime", icon: "📺", name: "일본 2D 극장판 애니", desc: "극장판 2D 애니 감성" },
  { id: "3d_digital", icon: "🧊", name: "3D 디지털 아트", desc: "Octane 렌더 3D 미니어처" },
  { id: "artistic_editorial", icon: "🎨", name: "감성 패션 화보", desc: "룩북 스타일 패션·인물 화보" },
  { id: "vector_illustration", icon: "🔷", name: "벡터 일러스트", desc: "깔끔한 그래픽 디자인" },
  { id: "cyberpunk_neon", icon: "⚡", name: "사이버펑크 네온", desc: "네온 라이팅 & 미래도시 야경" },
  { id: "oriental_ink", icon: "🪶", name: "동양 수묵화", desc: "한지 질감 & 먹선 수묵" },
  { id: "watercolor_pastel", icon: "🖌", name: "수채화 파스텔", desc: "투명한 파스텔 동화 감성" },
  { id: "cinematic_film", icon: "🎞", name: "35mm 필름", desc: "아날로그 필름 빈티지 감성" },
  { id: "claymation", icon: "🙂", name: "클레이 스톱모션", desc: "지점토 핸드메이드 미니어처" },
  { id: "webtoon_lineart", icon: "✒️", name: "웹툰 라인아트", desc: "먹선 아웃라인 & 웹툰 스타일" },
  { id: "architectural", icon: "🏛", name: "건축 & 인테리어", desc: "공간 렌더링 & 빛 조화" },
  { id: "dark_fantasy", icon: "🔥", name: "다크 판타지", desc: "웅장한 마법 광원 & 고딕" },
  { id: "minimal_flat", icon: "▦", name: "미니멀 플랫 아트", desc: "칼라 블록 & 모던 포스터" },
];

const IDS = new Set(PROMPT_STYLES.map((s) => s.id));
export const isStyleId = (value: unknown): value is string => typeof value === "string" && IDS.has(value);
export const findStyle = (id: string): PromptStyle | undefined => PROMPT_STYLES.find((s) => s.id === id);
