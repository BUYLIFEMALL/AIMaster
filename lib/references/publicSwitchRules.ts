// 레퍼런스 체험 「외부 접속 허용」 스위치 — 순수 규칙 (Claude-dev CC-REF-01, 2026-12-13)
// 플랜: docs/PLAN_20261207_REFERENCE_DEMO_PUBLIC_SWITCH.md 3-5절, 결정 6 = 가-1.
// 1단계: 켜 둔 동안 로그인 회원(정지 제외)이 사용권한 받은 회원과 같은 체험 화면을 본다. 자동 꺼짐 필수(기본 2시간, 최대 7일).
// 실행: node --test lib/references/publicSwitchRules.test.mjs

export const PUBLIC_SWITCH_SITES = [
  { slug: "shinhwa-ai-demo", name: "신화AI 체험" },
  { slug: "dream-ai-demo", name: "드림AI 체험" },
  { slug: "edward-parts-demo", name: "에드워드 체험" },
] as const;

export type PublicSwitchSlug = (typeof PUBLIC_SWITCH_SITES)[number]["slug"];

// 자동 꺼짐까지 시간(시간 단위). DB 함수도 1~168만 받는다.
export const PUBLIC_SWITCH_HOURS = [1, 2, 4, 8, 24, 72, 168] as const;
export const PUBLIC_SWITCH_DEFAULT_HOURS = 2;

export function isPublicSwitchSlug(value: unknown): value is PublicSwitchSlug {
  return typeof value === "string" && PUBLIC_SWITCH_SITES.some((site) => site.slug === value);
}

/** 켜기 요청 시간 검사. null = 끄기. 목록에 없는 값은 거절(undefined). */
export function parsePublicSwitchHours(value: unknown): number | null | undefined {
  if (value === null) return null;
  return typeof value === "number" && (PUBLIC_SWITCH_HOURS as readonly number[]).includes(value) ? value : undefined;
}

/** 저장된 줄이 지금 열려 있는가. 만료 시각이 없거나 지났으면 닫힘. */
export function isPublicSwitchOpen(row: { enabled: boolean; expires_at: string | null } | null | undefined, now = Date.now()): boolean {
  if (!row?.enabled || !row.expires_at) return false;
  const until = Date.parse(row.expires_at);
  return Number.isFinite(until) && until > now;
}

export function publicSwitchHoursLabel(hours: number): string {
  return hours % 24 === 0 ? `${hours / 24}일` : `${hours}시간`;
}
