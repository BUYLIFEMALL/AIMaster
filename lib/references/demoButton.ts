// 레퍼런스 카드 「체험 사이트」 버튼 표시 판정 (Claude-dev CC-REF-01, 2026-12-06 격리 후속 후보)
// 공개 /references 화면이 이 판정 때문에 늦어지거나 깨지지 않도록:
// - 연결은 호출하는 쪽이 공통 마감 시각(createRequestTimeoutFetch)을 걸어 넘긴다.
// - 로그인 확인·권한 조회가 실패·지연·이상 응답이면 false(버튼만 숨김). 예외를 밖으로 내보내지 않는다.
// - 로그인 확인은 한 번, 체험 프로그램마다 공용 판정 한 번(같은 마감 안에서 함께).
// - 외부 접속 허용 스위치(2026-12-13, 플랜 3-5절 가-1)가 켜진 체험은 공용 판정이 닫혀도 버튼을 보인다(회원 본인 연결로 DB 함수 확인, 정지 계정은 함수가 거절).
import { checkProgramAccess } from "@/lib/access/checkProgramAccess";
import { DREAM_DEMO_PROGRAM_SLUG, EDWARD_DEMO_PROGRAM_SLUG, SHINHWA_DEMO_PROGRAM_SLUG } from "@/lib/references/demoAccess";

export const DEMO_BUTTON_TIMEOUT_MS = 3_000;

type AuthCapable = Parameters<typeof checkProgramAccess>[0] & {
  auth: { getUser: () => Promise<{ data: { user: { id: string } | null } }> };
  rpc: (fn: "reference_demo_public_open", args: { p_slug: string }) => PromiseLike<{ data: unknown; error: unknown }>;
};

// edwardAdmin: 에드워드 버튼이 보이는 회원 중 AIMaster 관리자(profiles.is_admin)면 true — 버튼이 「처리할 일」(/admin)로 바로 연다
//   (2026-12-14 주인님 B안). 그 밖의 회원은 공개 홈. 조회 실패·지연은 false(공개 홈).
export type DemoButtons = { shinhwa: boolean; dream: boolean; edward: boolean; edwardAdmin: boolean };
const NONE: DemoButtons = { shinhwa: false, dream: false, edward: false, edwardAdmin: false };

async function switchOpen(supabase: AuthCapable, slug: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("reference_demo_public_open", { p_slug: slug });
    return !error && data === true;
  } catch {
    return false;
  }
}

async function isAdmin(supabase: AuthCapable, userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
    return !error && (data as { is_admin?: unknown } | null)?.is_admin === true;
  } catch {
    return false;
  }
}

async function allowed(supabase: AuthCapable, userId: string, slug: string): Promise<boolean> {
  try {
    if ((await checkProgramAccess(supabase, userId, slug)).allowed === true) return true;
  } catch {
    // 공용 판정 실패는 닫힘 — 아래 스위치 확인만 남는다.
  }
  return switchOpen(supabase, slug);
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
    const edwardAdmin = edward ? await isAdmin(supabase, userId) : false;
    return { shinhwa, dream, edward, edwardAdmin };
  } catch {
    return NONE;
  }
}

// 기존 이름 유지(신화AI 버튼만 필요한 호출·시험용).
export async function canShowShinhwaDemoButton(supabase: AuthCapable): Promise<boolean> {
  return (await canShowDemoButtons(supabase)).shinhwa;
}
