// 원본 저장 시험 계정 한정 shadow 판정 (2026-11-28, CC-SNS-01, Master msg_8f1020c8d066 — 격리 후보)
// 규칙: 전역 모드(AIF_ASSETS_MODE)가 "off"일 때, **서버가 인증한 회원 ID**가 기능 전용 단일 시험 ID(서버 설정)와
//       정확히 같으면 그 회원만 "shadow". 그 밖은 전부 "off".
//   * 서버 설정은 환경변수 AIF_ASSETS_SHADOW_USER_ID 하나(서버 전용, NEXT_PUBLIC 아님). 없거나·빈 값·정규 소문자 UUID가 아니면 = 없음.
//   * 회원의 다른 표시(내부 열람·보관 열외·관리자)는 쓰지 않는다. 요청 본문·머리글·이메일도 보지 않는다.
//   * 전역 모드가 off가 아니면 지금 동작 그대로 돌려준다(이 판정이 바꾸지 않는다).
//   * "on"(화면 자산 흐름)은 여기서 절대 만들지 않는다 — shadow까지만.
//   * 정리 경로(cleanup)는 회원 세션이 없으므로 이 판정을 쓰지 않는다(전역 off 그대로).
import type { AssetsMode } from "./generation";

export const SHADOW_USER_ENV = "AIF_ASSETS_SHADOW_USER_ID";
const CANONICAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MODES: readonly AssetsMode[] = ["off", "shadow", "on"];

/** 서버 설정에서 시험 ID 하나를 읽는다. 정규 소문자 UUID가 아니면 null(없음) */
export function shadowUserIdFrom(env: Record<string, string | undefined> | undefined): string | null {
  const v = env?.[SHADOW_USER_ENV];
  return typeof v === "string" && CANONICAL_UUID.test(v) ? v : null;
}

/** 전역 모드 + 인증된 회원 ID + 시험 ID → 이 회원의 모드 */
export function resolveAssetsMode(globalMode: AssetsMode, userId: unknown, shadowUserId: unknown): AssetsMode {
  if (globalMode !== "off") return globalMode;
  if (typeof userId !== "string" || typeof shadowUserId !== "string") return "off";
  if (!CANONICAL_UUID.test(userId) || !CANONICAL_UUID.test(shadowUserId)) return "off";
  return userId === shadowUserId ? "shadow" : "off";
}

/** 라우트가 넘기는 판정: 전역 모드와 서버 설정(env)만 본다 */
export function assetsModeForUser(globalMode: AssetsMode, userId: string, env: Record<string, string | undefined> | undefined): AssetsMode {
  return resolveAssetsMode(globalMode, userId, shadowUserIdFrom(env));
}

/** 처리 함수 안에서 권한 확인 뒤 쓰는 실효 모드. modeFor가 없으면 기존 mode, 던지거나 이상한 값이면 off */
export function effectiveAssetsMode(deps: { mode: AssetsMode; modeFor?: (userId: string) => AssetsMode }, userId: string): AssetsMode {
  if (!deps.modeFor) return deps.mode;
  try {
    const m = deps.modeFor(userId);
    return MODES.includes(m) ? m : "off";
  } catch {
    return "off";
  }
}
