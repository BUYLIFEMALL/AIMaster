// 2026-11-21: 설정 화면의 ?kakao_error= 값은 누구나 링크로 만들 수 있다 — 그대로 보이면 가짜 안내(피싱 문구)를 띄울 수 있음.
// 카카오 콜백(src/app/api/kakao/callback/route.ts)이 내는 고정 문구만 허용하고, 그 밖의 값은 일반 안내로 바꾼다.
// 콜백 문구를 바꾸면 이 목록도 함께 — tests/kakaoNotice.test.mjs가 콜백의 모든 kakao_error 문구가 목록에 있는지 확인한다.
// 다른 파일을 불러오지 않는 순수 함수(시험에서 그대로 실행).

export const KAKAO_NOTICE_FALLBACK = "카카오 연결이 끝나지 않았어요. 「카카오 연결하기」를 다시 눌러 주세요.";

export const KAKAO_NOTICES: readonly string[] = [
  "카카오 동의가 취소됐어요.",
  KAKAO_NOTICE_FALLBACK,
  "연결 확인값이 맞지 않아요. 「카카오 연결하기」를 다시 눌러 주세요.",
  "이 프로그램 이용 권한이 없어요.",
  "카카오 REST API 키를 먼저 저장해 주세요.",
  "카카오 개발자 콘솔의 리다이렉트 URI가 이 프로그램 주소와 달라요. 연동 매뉴얼의 주소를 그대로 등록한 뒤 다시 연결해 주세요.",
  "카카오 토큰 요청의 리다이렉트 URI가 로그인 때와 달라요. 개발자 콘솔에 연동 매뉴얼의 주소를 그대로 등록한 뒤 다시 연결해 주세요.",
  "카카오 Client Secret이 맞지 않아요. 개발자 콘솔 값과 같게 다시 저장하거나, 콘솔에서 Client Secret을 쓰지 않으면 비워 둔 뒤 다시 연결해 주세요.",
  "카카오 REST API 키가 맞지 않아요. 개발자 콘솔의 REST API 키를 다시 저장한 뒤 연결해 주세요.",
  "연결 확인 코드가 만료됐거나 이미 쓰였어요. 「카카오 연결하기」를 다시 눌러 주세요.",
  "카카오에서 연결을 확인하지 못했어요. 「카카오 연결하기」를 다시 눌러 주세요.",
  "카카오 계정 정보를 읽지 못했어요.",
  "카카오 연결 정보를 저장하지 못했어요. 잠시 뒤 「카카오 연결하기」를 다시 눌러 주세요.",
  "「카카오톡 메시지 전송」 동의가 빠졌어요. 카카오 개발자 동의항목에서 켠 뒤 다시 연결해 주세요.",
  "카카오 연결 중 문제가 생겼어요. 잠시 뒤 「카카오 연결하기」를 다시 눌러 주세요.",
];

/** 토큰 실패 일반 안내에 형식이 맞는 카카오 오류 코드가 붙은 문구 */
const CODED = /^카카오에서 연결을 확인하지 못했어요\(오류 코드 KOE\d{3}\)\. 「카카오 연결하기」를 다시 눌러 주세요\.$/;

/** 화면에 보일 카카오 오류 안내. 값이 없으면 null, 허용 목록 밖이면 일반 안내 */
export function kakaoErrorNotice(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  if (KAKAO_NOTICES.includes(raw) || CODED.test(raw)) return raw;
  return KAKAO_NOTICE_FALLBACK;
}
