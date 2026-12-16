// 주소 상수 — 새 독립 주소와 메인 사이트(로그인·AI Class 목록·프로그램 목록)
export const PROGRAM_SLUG = "aimaster-class"; // 운영 DB programs.slug 는 그대로 둔다(이관해도 slug 보존)
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://class-feature-dict.buylife.xyz").replace(/\/+$/, "");
export const MAIN_SITE_URL = (process.env.NEXT_PUBLIC_MAIN_SITE_URL || "https://www.buylife.xyz").replace(/\/+$/, "");
export const CLASS_URL = `${MAIN_SITE_URL}/class`;
export const PROGRAMS_URL = `${MAIN_SITE_URL}/programs`;
export const loginUrl = (returnTo: string = APP_URL) => `${MAIN_SITE_URL}/login?redirect=${encodeURIComponent(returnTo)}`;
