// 가입 때 쓸 추천 코드를 정한다.
// 형식은 DB 트리거(handle_new_user)와 같다: 영문 대문자·숫자 8자리.
// 형식이 틀리면 null을 돌려주며, 가입은 추천인 없이 그대로 진행된다.

const REFERRAL_CODE_PATTERN = /^[0-9A-Z]{8}$/;

export function normalizeReferralCode(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return REFERRAL_CODE_PATTERN.test(code) ? code : null;
}

// 우선순위: 가입 화면 주소의 ?ref= → 미들웨어가 저장한 affiliate_ref 쿠키(30일).
// 주소 값은 방금 누른 링크라 가장 최근 의도이고, 쿠키는 홈 등 다른 화면에서
// 들어왔다가 가입 화면으로 옮겨 주소 값이 사라졌을 때를 채운다.
export function resolveReferralCode(
  urlRef: string | null | undefined,
  cookieRef: string | null | undefined,
): string | null {
  return normalizeReferralCode(urlRef) ?? normalizeReferralCode(cookieRef);
}
