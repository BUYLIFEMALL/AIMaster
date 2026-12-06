// 레퍼런스 카드 「체험 사이트」 버튼 표시 판정 (Claude-dev CC-REF-01, 2026-12-06 격리 후속 후보)
// 공개 /references 화면이 이 판정 때문에 늦어지거나 깨지지 않도록:
// - 연결은 호출하는 쪽이 공통 마감 시각(createRequestTimeoutFetch)을 걸어 넘긴다.
// - 로그인 확인·권한 조회가 실패·지연·이상 응답이면 false(버튼만 숨김). 예외를 밖으로 내보내지 않는다.
import { checkProgramAccess } from "@/lib/access/checkProgramAccess";
import { SHINHWA_DEMO_PROGRAM_SLUG } from "@/lib/references/demoAccess";

export const DEMO_BUTTON_TIMEOUT_MS = 3_000;

type AuthCapable = Parameters<typeof checkProgramAccess>[0] & {
  auth: { getUser: () => Promise<{ data: { user: { id: string } | null } }> };
};

export async function canShowShinhwaDemoButton(supabase: AuthCapable): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getUser();
    const userId = data?.user?.id;
    if (!userId) return false;
    const access = await checkProgramAccess(supabase, userId, SHINHWA_DEMO_PROGRAM_SLUG);
    return access.allowed === true;
  } catch {
    return false;
  }
}
