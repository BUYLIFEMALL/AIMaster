import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// 「포스팅됨」 표식 2단계(2026-11-30, CC-SNS-01, Master msg_ef834bcb7854 — INSTA 표식 책임 SNS).
// 게시 성공한 글의 사진 중 공개 버킷 insta-post-images의 「그 회원 폴더」 파일만 운영 함수 member_record_posted로 기록한다
// (1단계 마이그레이션 20261130111204, service_role만 실행 → 즉시 게시의 회원 세션 대신 서버 클라이언트 사용).
// INSTA는 게시 뒤에도 슬라이드 사진을 지우지 않으므로 그 글의 해당 사진 전부를 기록한다. 버킷 게이트가 꺼져 있는 동안은 기록만 쌓인다.
// 기록이 실패해도 게시 결과는 바꾸지 않는다(오류는 로그만). 설치 키트 DB처럼 함수가 없어도 같다.
export const INSTA_BUCKET = "insta-post-images";
export const INSTA_PROGRAM_SLUG = "auto-instagram-posting";
const MARKER = `/storage/v1/object/public/${INSTA_BUCKET}/`;

/** 설정된 Supabase 저장소의 출처(프로토콜+도메인). 없거나 잘못되면 null → 아무것도 기록하지 않는다 */
function storageOrigin(): string | null {
  try {
    const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!raw) return null;
    const u = new URL(raw);
    // v3(맥 재검수 msg_cb49535583b9): 웹 주소만 — 비웹 주소의 불투명 출처("null")끼리 같다고 보지 않게
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

/** 공개 주소 → 버킷 안 파일 이름. 설정된 저장소 출처·인스타 버킷 경로·이 회원 폴더만, 중복 제거
 *  (2026-11-30 맥 검수 msg_00097470e4af: 다른 저장소나 쿼리 속 경로를 우리 버킷 파일로 오인하지 않게 출처·경로를 해석해 대조) */
export function instaObjectNames(urls: unknown[], userId: string): string[] {
  const origin = storageOrigin();
  if (!origin) return [];
  const out: string[] = [];
  for (const u of urls) {
    if (typeof u !== "string" || !u) continue;
    let name: string;
    try {
      const url = new URL(u);
      if (url.origin !== origin || !url.pathname.startsWith(MARKER)) continue;
      name = decodeURIComponent(url.pathname.slice(MARKER.length));
    } catch {
      continue;
    }
    if (!name.startsWith(`${userId}/`) || name.includes("..")) continue;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/** 반환: 기록을 요청한 파일 수(없으면 0, 호출 안 함) */
export async function recordPostedInstaUrls(userId: string, urls: unknown[], permalink: string | null | undefined, postedAt: string): Promise<number> {
  const names = instaObjectNames(urls, userId);
  if (!names.length) return 0;
  try {
    // DB 타입 정의(database.types.ts)에 아직 없는 공용 함수라 호출 모양만 지정한다
    const admin = createAdminClient() as unknown as { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: { message?: string } | null }> };
    const { error } = await admin.rpc("member_record_posted", {
      p_user: userId, p_bucket: INSTA_BUCKET, p_names: names, p_program: INSTA_PROGRAM_SLUG, p_url: permalink || null, p_posted_at: postedAt,
    });
    if (error) console.error("[recordPostedInstaUrls]", String(error.message ?? error).slice(0, 200));
  } catch (err) {
    console.error("[recordPostedInstaUrls]", String((err as Error)?.message ?? err).slice(0, 200));
  }
  return names.length;
}
