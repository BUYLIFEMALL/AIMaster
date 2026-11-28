import { requireProgramAccess } from "@/lib/access";
import StudioWorkspace from "@/components/StudioWorkspace";

// 권한 확인 결과가 정적으로 캐시되지 않게 선언 (CLAUDE.md 핵심 원칙 6)
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function Page() {
  // 로그인 검증 및 프로그램 이용 권한 확인 (비로그인은 https://buylife.xyz/login 으로 자동 리다이렉트)
  const user = await requireProgramAccess();

  // v2(2026-11-28): 외부 대체 동의를 계정별로 다루려고 서버가 인증한 회원 ID를 함께 넘긴다(화면 메모리에만 등록)
  return <StudioWorkspace userEmail={user.email ?? "회원"} userId={user.id} />;
}
