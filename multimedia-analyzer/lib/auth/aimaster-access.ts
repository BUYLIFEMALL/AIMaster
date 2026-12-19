import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
// @ts-expect-error 공용 판정 사본은 .mjs(형식 선언 없음).
import { checkProgramAccess } from "./aimaster-program-access.mjs";
import { supabasePublicConfig } from "./config";

// 멀티미디어 분석 자동화 — AIMaster 일반 회원 프로그램 권한 (Claude-dev CC-REF-01, 2026-12-18).
// 로그인 = AIMaster 메인 로그인(같은 Supabase, .buylife.xyz 쿠키). 권한 = programs.slug "multimedia-analyzer"의 공용 판정
// (정지 → 관리자 → 내부 카테고리 → 핸드폰 → FREE → 구독 → 필수 등급 없음 → 등급 ≥ 필수 등급 AND 유효 개별 부여).
// 판정 표(profiles·programs·subscriptions·user_program_access)는 서버 키 연결로 읽는다(핵심 원칙 6 — RLS·쿠키 차이로 잘못 막히지 않게).
// 서버 키 없음·조회 오류는 닫힘(unavailable).
type Env = Record<string, string | undefined>;

export const PROGRAM_SLUG = "multimedia-analyzer";
export { aimasterLoginUrl, AIMASTER_LOGIN, PROGRAM_ORIGIN } from "./login-url";

export function demoProgramSlug(env: Env = process.env) {
  return env.AIMASTER_PROGRAM_SLUG?.trim() || PROGRAM_SLUG;
}

/** 서버 전용(서비스 키) 연결. 새 이름 → 옛 이름 순서(공백이면 다음), 공개 키로 대신하지 않는다. */
export function programAdminClient(env: Env = process.env): SupabaseClient | null {
  const config = supabasePublicConfig(env);
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!config || !key) return null;
  return createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

export type DemoAccess = "allowed" | "denied" | "unavailable";
type AccessResult = { allowed: boolean; reason: string };

/** 이 회원이 프로그램을 쓸 수 있는가. 두 번째 인자는 예전 호출부 호환용(쓰지 않음). */
export async function demoAccess(userId: string, _userDb?: unknown, admin: SupabaseClient | null = programAdminClient()): Promise<DemoAccess> {
  if (!admin) return "unavailable";
  try {
    const result = (await checkProgramAccess(admin, userId, demoProgramSlug())) as AccessResult;
    return result.allowed ? "allowed" : "denied";
  } catch {
    return "unavailable";
  }
}

/** 로그인 쿠키는 메인과 같은 .buylife.xyz 범위에 쓴다(buylife.xyz 계열 호스트일 때만). */
export function cookieDomainFor(host: string | null | undefined) {
  const h = (host ?? "").split(":")[0].toLowerCase();
  return h === "buylife.xyz" || h.endsWith(".buylife.xyz") ? ".buylife.xyz" : undefined;
}

export const DEMO_FORBIDDEN_HTML = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><title>사용 권한이 없습니다</title>'
  + '<body style="font-family:sans-serif;max-width:560px;margin:80px auto;padding:0 20px;line-height:1.7">'
  + '<h1 style="font-size:22px">사용 권한이 없습니다</h1><p>멀티미디어 분석 자동화는 사용 권한이 있는 회원만 쓸 수 있습니다. 핸드폰 번호를 등록하지 않았다면 먼저 등록해 주세요.</p>'
  + '<p><a href="https://www.buylife.xyz/programs/multimedia-analyzer">프로그램 안내</a> · <a href="https://www.buylife.xyz/programs">다른 프로그램 보기</a></p></body></html>';
