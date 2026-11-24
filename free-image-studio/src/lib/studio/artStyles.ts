// 화풍 9종 — 출처: free-music-studio/src/lib/albumArt.ts `ART_STYLES`(같은 저장소, 2026-11-24 주인님 「무료음악 자동화 어떻게 구현했나 참고해」).
// 용도(구도·여백)는 presets.ts가, 그림의 문체는 이 화풍이 맡는다. 엔진은 영문만 읽으므로 en은 영문이다.

export const ART_STYLES = [
  { id: "photo", label: "📷 실사 사진", en: "photorealistic photograph shot on a full-frame camera with a 50mm lens, natural light, real-world textures, shallow depth of field, ultra-detailed; not an illustration, not a painting, not a 3D render" },
  { id: "cinematic", label: "🎬 영화 장면", en: "cinematic film still, anamorphic lens, dramatic motivated lighting, subtle film grain, movie-like color grading, photorealistic" },
  { id: "film", label: "🎞️ 빈티지 필름", en: "vintage 35mm film photograph, warm Kodak Portra colors, soft grain, gentle light leaks, nostalgic mood, photorealistic" },
  { id: "illustration", label: "🎨 일러스트", en: "polished digital illustration, clean shapes, vibrant colors, concept-art quality" },
  { id: "anime", label: "✨ 애니메이션", en: "Japanese anime style illustration, cel shading, detailed painted background" },
  { id: "watercolor", label: "💧 수채화", en: "watercolor painting on textured paper, soft washes, gentle bleeding edges" },
  { id: "oil", label: "🖌️ 유화", en: "oil painting on canvas, visible brush strokes, rich impasto texture" },
  { id: "render3d", label: "🧊 3D 렌더", en: "3D render, soft global illumination, smooth stylized materials" },
  { id: "minimal", label: "◻️ 미니멀", en: "minimalist graphic design, flat colors, simple geometric shapes, generous negative space" },
] as const;

export type ArtStyleId = (typeof ART_STYLES)[number]["id"];
export type ArtStyle = (typeof ART_STYLES)[number];

export const findArtStyle = (id: unknown): ArtStyle | null => ART_STYLES.find((s) => s.id === id) ?? null;
