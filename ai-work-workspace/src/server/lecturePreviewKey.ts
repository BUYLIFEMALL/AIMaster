// 강의 일정 가져오기 서명 키 — 환경변수 AWW_IMPORT_PREVIEW_KEY 해석(2026-11-21 WS-LECTURE-KEY-LOCAL, PLAN_20261120_NOTION_LECTURE_IMPORT §5-1·§19-1).
// 입력 형식: 패딩 없는 base64url(A–Z a–z 0–9 - _)만, 디코딩해 다시 인코딩하면 글자 하나까지 같아야 하고(정규형), 32바이트 이상.
// 하나라도 어긋나면(없음·빈 값·다른 글자·공백·패딩·짧음·정규형 아님) 키가 없는 것으로 본다 — fail closed:
// 미리보기는 표식 없이 판정만, 확정 저장은 파일을 내려받기 전에 503(내려받기·횟수 차감·쓰기 0, import.ts 기존 동작).
// 값·바이트·길이를 어디에도 기록하지 않는다. 키를 만들거나 저장하지 않는다(등록은 운영 설정에서 별도 승인).
import "server-only";
import { PREVIEW_KEY_MIN_BYTES } from "@/litpage/server/content/lectureImport/previewToken.ts";

export const LECTURE_PREVIEW_KEY_ENV = "AWW_IMPORT_PREVIEW_KEY";
/** 지나치게 긴 값은 읽지 않는다(키는 32~1,024바이트면 충분) */
const MAX_KEY_BYTES = 1024;
const BASE64URL_NO_PAD = /^[A-Za-z0-9_-]+$/;

/** 환경변수 글자열 → 서명 키 바이트. 형식이 하나라도 어긋나면 undefined(키 없음과 같다) */
export function parseLecturePreviewKey(raw: unknown): Uint8Array | undefined {
  if (typeof raw !== "string" || raw.length === 0) return undefined;
  if (raw.length > Math.ceil((MAX_KEY_BYTES * 4) / 3)) return undefined;
  if (!BASE64URL_NO_PAD.test(raw)) return undefined; // 패딩(=)·표준 base64(+ /)·공백·줄바꿈 거절
  if (raw.length % 4 === 1) return undefined; // base64url로 만들 수 없는 길이
  const bytes = Buffer.from(raw, "base64url");
  if (bytes.toString("base64url") !== raw) return undefined; // 정규형만(남는 비트가 0이 아닌 값 등)
  if (bytes.byteLength < PREVIEW_KEY_MIN_BYTES || bytes.byteLength > MAX_KEY_BYTES) return undefined;
  return new Uint8Array(bytes);
}

/** 운영 경로: 요청마다 환경변수에서 읽는다(바뀌면 다음 요청부터) */
export function lecturePreviewKeyFromEnv(env: NodeJS.ProcessEnv = process.env): Uint8Array | undefined {
  return parseLecturePreviewKey(env[LECTURE_PREVIEW_KEY_ENV]);
}
