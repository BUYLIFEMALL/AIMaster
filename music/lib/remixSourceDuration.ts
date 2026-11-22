// 「기존 원곡 묶음에 리믹스 추가」의 원곡 길이(2026-11-23). 묶음 표에는 길이가 없어 그 곡 변주에서 고른다.
// 주소가 같은 변주 → (MR) 경로에 번호가 든 변주 → 모르면 짧은 쪽(목표가 길면 불필요한 유료 자동 연장을 탄다).

export interface SourceVariant {
  id: string;
  audio_url: string | null;
  duration_seconds: number | null;
}

export function pickSourceDuration(audioUrl: string, variants: SourceVariant[]): number | null {
  const known = variants.filter((v): v is SourceVariant & { duration_seconds: number } => !!v.duration_seconds && v.duration_seconds > 0);
  if (!known.length) return null;
  const exact = known.find((v) => v.audio_url === audioUrl) ?? known.find((v) => audioUrl.includes(`/${v.id}/`));
  return exact ? exact.duration_seconds : Math.min(...known.map((v) => v.duration_seconds));
}
