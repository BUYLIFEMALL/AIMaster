// 30일 정리 — 리믹스 단계가 지울 대상 계산(2026-11-22, 리믹스 가사 보존 5단계).
// 결과 행이 가리키는 파일(audio_url·image_url)뿐 아니라 리믹스 폴더 {user}/remix/{remix}/ 전체를 지운다.
// 폴더에는 행이 가리키지 않게 된 파일(자동 연장 이전 hop, 새 저장 흐름의 토큰 경로 h{hop}-{토큰}-{i}.*,
// 확인하지 못한 업로드가 남긴 파일)도 있어서다. 폴더 이름이 리믹스 고유 번호라 다른 리믹스·곡의 파일은 지우지 않는다.
// 사용자 번호·리믹스 번호가 경로 조각으로 안전하지 않으면 폴더는 건너뛴다(행이 가리키는 파일만 지움).

export type RemixCleanupRow = {
  id: string;
  user_id: string;
  music_track_remix_variants?: { audio_url?: unknown; image_url?: unknown }[] | null;
};

const SAFE_SEGMENT = /^[A-Za-z0-9-]{1,64}$/;

export function remixCleanupTargets(remixes: RemixCleanupRow[]): { urls: unknown[]; folders: string[] } {
  const urls: unknown[] = [];
  const folders: string[] = [];
  for (const r of remixes) {
    for (const v of r.music_track_remix_variants ?? []) urls.push(v.audio_url, v.image_url);
    if (SAFE_SEGMENT.test(String(r.user_id)) && SAFE_SEGMENT.test(String(r.id))) folders.push(`${r.user_id}/remix/${r.id}`);
  }
  return { urls, folders: Array.from(new Set(folders)) };
}
