// 2026-11-28 (CC-BLOG-01, Master msg_9145b767f3f0): 글쓰기 화면의 글감 목록 요청.
// 공용 글감 보관함(include=shared)은 로그인 세션의 회원을 기대 회원 머리글로 함께 보낼 때만 요청한다.
// 회원을 확인하지 못하면 공용 목록 없이 이 프로그램 글감만 예전 방식(머리글 없음)으로 읽는다. 실행 시점 import 없음.
import { EXPECTED_MEMBER_HEADER } from "./expectedMember";

export const OWN_MATERIALS_URL = "/api/collector/materials";
export const SHARED_MATERIALS_URL = "/api/collector/materials?include=shared";

export async function fetchWritingMaterials(
  readOwner: () => Promise<string | null | undefined>,
  fetcher: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<Response> {
  let owner: string | null = null;
  try {
    const id = await readOwner();
    owner = typeof id === "string" && id ? id : null;
  } catch {
    owner = null;
  }
  if (!owner) return fetcher(OWN_MATERIALS_URL, {cache: "no-store"});
  return fetcher(SHARED_MATERIALS_URL, {cache: "no-store", headers: {[EXPECTED_MEMBER_HEADER]: owner}});
}
