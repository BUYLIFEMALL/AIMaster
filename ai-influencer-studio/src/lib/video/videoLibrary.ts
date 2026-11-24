// AI 영상 → 메인 사이트 「내 자료함」(member_assets) 색인 — 2026-11-24, CC-SNS-01, 영상 담당 요청(영상 합치기로 바로 보내기).
// 왜 트리거가 아니라 서버 등록인가: 이 앱의 AI 영상은 표가 아니라 비공개 버킷 aif-history/{회원}/videos/<id>.mp4 파일이라 걸 트리거가 없다.
//   member_assets는 「쓰기는 트리거·서버 키만」(0059) — 서버 키로 직접 넣고 지운다. 운영 DB 구조 변경 없음.
// 영상 스튜디오 /edit?asset=<sourceRef>가 member_assets에서 로그인 회원 본인 줄(경로 첫 폴더 = 회원 번호)만 찾아 서명 주소를 만든다.
// 실패는 영상 만들기·지우기를 막지 않는다(색인일 뿐, 원본은 버킷).

export const VIDEO_SOURCE_TABLE = "aif_videos";
export const VIDEO_SOURCE_SLUG = "ai-influencer-studio";
export const VIDEO_BUCKET = "aif-history";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** 영상 스튜디오에 넘기는 자료 번호(원본 표:원본 번호:순번). 영상 번호가 아니면 null */
export function videoAssetRef(id: unknown): string | null {
  return typeof id === "string" && UUID.test(id) ? `${VIDEO_SOURCE_TABLE}:${id}:0` : null;
}

/** 영상 합치기 주소 + 자료 번호(서명 주소·토큰은 주소창에 싣지 않는다) */
export function videoMergeHref(base: string, id: unknown): string {
  const ref = videoAssetRef(id);
  return ref ? `${base}?asset=${encodeURIComponent(ref)}` : base;
}

export type VideoAssetRow = {
  user_id: string; source_slug: string; kind: "video"; title: string; bucket: string; path: string;
  source_table: string; source_id: string; source_index: 0; duration_s: number | null; bytes: number | null;
  meta: Record<string, unknown>; created_at: string;
};

/** 완성된 영상 하나를 자료함 줄로. 회원·영상 번호가 올바르지 않으면 null */
export function videoAssetRow(
  userId: string,
  rec: { id: string; model: string; seconds: number; createdAt: number; motion?: string },
  opts: { bytes?: number | null; modelName?: string } = {},
): VideoAssetRow | null {
  if (!UUID.test(userId) || !UUID.test(rec.id)) return null;
  const created = Number.isFinite(rec.createdAt) ? new Date(rec.createdAt).toISOString() : new Date().toISOString();
  const motion = typeof rec.motion === "string" ? rec.motion.trim() : "";
  return {
    user_id: userId,
    source_slug: VIDEO_SOURCE_SLUG,
    kind: "video",
    title: `AI 인플루언서 영상 · ${(motion || opts.modelName || "AI 영상").slice(0, 80)}`.slice(0, 120),
    bucket: VIDEO_BUCKET,
    path: `${userId}/videos/${rec.id}.mp4`,
    source_table: VIDEO_SOURCE_TABLE,
    source_id: rec.id,
    source_index: 0,
    duration_s: Number.isFinite(rec.seconds) ? rec.seconds : null,
    bytes: typeof opts.bytes === "number" && opts.bytes > 0 ? opts.bytes : null,
    meta: { model: rec.model, ...(motion ? { motion: motion.slice(0, 300) } : {}) },
    created_at: created,
  };
}
