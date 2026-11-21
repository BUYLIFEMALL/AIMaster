// 섹션에 「직접 올린 이미지」로 등록할 주소 검사 — 순수 함수(시험: tests/customSectionImage.test.mjs, `node --test tests/`).
// 2026-11-21 ECOM-DETAIL-IMAGE-OWNERSHIP-LOCAL(정책 담당 2026-11-13 지적): addCustomSectionImageAction 이 넘겨받은 주소를
// 검사 없이 저장하던 것 → 우리 Supabase 의 shop-detail-images 공개 주소이면서 본인·그 상품의 custom/ 폴더 파일만 받는다.
// 올리는 쪽(lib/uploadImageClient.ts uploadCustomSectionImage)이 만드는 경로: <회원id>/products/<상품id>/custom/<섹션>-<ms>[-anim].<확장자>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_PREFIX = "/storage/v1/object/public/shop-detail-images/";
const FILE_NAME = /^[A-Za-z0-9_-]+\.(jpe?g|png|webp|gif)$/i;

/**
 * 맞으면 버킷 안 경로를, 아니면 null 을 돌려준다.
 * supabaseUrl: 우리 Supabase 주소(NEXT_PUBLIC_SUPABASE_URL). 다른 사이트에 같은 경로를 붙인 주소는 받지 않는다.
 */
export function ownCustomSectionImagePath(
  url: unknown,
  supabaseUrl: string | null | undefined,
  userId: string,
  productId: string,
): string | null {
  if (typeof url !== "string" || !supabaseUrl || !UUID.test(userId) || !UUID.test(productId)) return null;
  let u: URL, base: URL;
  try {
    u = new URL(url);
    base = new URL(supabaseUrl);
  } catch {
    return null;
  }
  if (u.origin !== base.origin || u.search || u.hash || u.username || u.password) return null;
  if (!u.pathname.startsWith(PUBLIC_PREFIX)) return null;
  let path: string;
  try {
    path = decodeURIComponent(u.pathname.slice(PUBLIC_PREFIX.length));
  } catch {
    return null;
  }
  const folder = `${userId}/products/${productId}/custom/`;
  // 저장소 경로는 대소문자를 구분한다 — 올리는 쪽이 만드는 폴더와 글자 그대로 같아야 한다(확장자만 대소문자 무시).
  if (!path.startsWith(folder)) return null;
  const name = path.slice(folder.length);
  return FILE_NAME.test(name) ? path : null;
}
