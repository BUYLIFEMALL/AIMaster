// 2026-12-02 주인님 지시: 예전 「Instagram 로그인 방식」(instagram_login)은 연결·게시 모두 지원 종료.
// 2026년 10월 말 이후 새로 만든 Meta 앱에는 이 방식의 설정 메뉴가 없어, 통합 로그인·Facebook 페이지 방식만 남긴다.
// 이미 이 방식으로 연결된 계정은 게시하지 않고 통합 로그인으로 다시 연결하도록 안내한다.
// 화면·서버·시험이 함께 쓰는 순수 값만 둔다(server-only 없음).

export const RETIRED_AUTH_METHOD = "instagram_login";

export const RETIRED_AUTH_MESSAGE =
  "예전 Instagram 로그인 방식은 지원이 종료됐습니다. 설정에서 통합 로그인으로 다시 연결해 주세요.";

export function isRetiredAuthMethod(method: string | null | undefined): boolean {
  return method === RETIRED_AUTH_METHOD;
}
