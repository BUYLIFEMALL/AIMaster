// 레퍼런스 카드 「체험 사이트」 버튼 표시 판정 (Claude-dev CC-REF-01, 2026-12-06 격리 후속 후보)
// 공개 /references 화면이 이 판정 때문에 늦어지거나 깨지지 않도록:
// - 연결은 호출하는 쪽이 공통 마감 시각(createRequestTimeoutFetch)을 걸어 넘긴다.
// - 로그인 확인·권한 조회가 실패·지연·이상 응답이면 false(버튼만 숨김). 예외를 밖으로 내보내지 않는다.
// - 로그인 확인은 한 번, 체험 프로그램마다 공용 판정 한 번(같은 마감 안에서 함께).
import { checkProgramAccess } from "@/lib/access/checkProgramAccess";
import { DREAM_DEMO_PROGRAM_SLUG, EDWARD_DEMO_PROGRAM_SLUG, SHINHWA_DEMO_PROGRAM_SLUG } from "@/lib/references/demoAccess";

export const DEMO_BUTTON_TIMEOUT_MS = 3_000;

type AuthCapable = Parameters<typeof checkProgramAccess>[0] & {
  auth: { getUser: () => Promise<{ data: { user: { id: string } | null } }> };
};

export type DemoButtons = { shinhwa: boolean; dream: boolean; edward: boolean };
const NONE: DemoButtons = { shinhwa: false, dream: false, edward: false };

async function allowed(supabase: AuthCapable, userId: string, slug: string): Promise<boolean> {
  try {
    return (await checkProgramAccess(supabase, userId, slug)).allowed === true;
  } catch {
    return false;
  }
}

export async function canShowDemoButtons(supabase: AuthCapable): Promise<DemoButtons> {
  try {
    const { data } = await supabase.auth.getUser();
    const userId = data?.user?.id;
    if (!userId) return NONE;
    const [shinhwa, dream, edward] = await Promise.all([
      allowed(supabase, userId, SHINHWA_DEMO_PROGRAM_SLUG),
      allowed(supabase, userId, DREAM_DEMO_PROGRAM_SLUG),
      allowed(supabase, userId, EDWARD_DEMO_PROGRAM_SLUG),
    ]);
    return { shinhwa, dream, edward };
  } catch {
    return NONE;
  }
}

// 기존 이름 유지(신화AI 버튼만 필요한 호출·시험용).
export async function canShowShinhwaDemoButton(supabase: AuthCapable): Promise<boolean> {
  return (await canShowDemoButtons(supabase)).shinhwa;
}
