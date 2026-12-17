// 주소 상수 — 새 독립 주소와 메인 사이트(로그인·AI Class 목록·프로그램 목록)
export const PROGRAM_SLUG = "class-workflows"; // 운영 DB programs.slug
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://class-workflows.buylife.xyz").replace(/\/+$/, "");
export const MAIN_SITE_URL = (process.env.NEXT_PUBLIC_MAIN_SITE_URL || "https://www.buylife.xyz").replace(/\/+$/, "");
export const CLASS_URL = `${MAIN_SITE_URL}/class`;
export const PROGRAMS_URL = `${MAIN_SITE_URL}/programs`;
export const loginUrl = (returnTo: string = APP_URL) => `${MAIN_SITE_URL}/login?redirect=${encodeURIComponent(returnTo)}`;
