// 작업 흐름 순서(내 블로그 → 키워드 발견 → 자료 → 작성 → 검수 → 이미지) — 좌측 메뉴와 화면 위 단계 막대가 함께 쓴다.
export type Step = { href: string; name: string; detail: string };

export const STEPS: Step[] = [
  { href: "/style", name: "내 블로그 스타일", detail: "문체·주제 분석 · 승인" },
  { href: "/keywords", name: "키워드 탐색", detail: "검색량 · 문서수 · 보관함" },
  { href: "/trends", name: "트렌드 관측", detail: "최신 자료 · 급상승 검색어" },
  { href: "/benchmark", name: "블로그 벤치마킹", detail: "같은 주제 블로그 분석" },
  { href: "/research", name: "글 작성 준비", detail: "상위 글 자료 · 승인" },
  { href: "/write", name: "글 작성", detail: "내 문체로 구간별 초안" },
  { href: "/review", name: "최종 검수", detail: "점검 · 수정 · 최종본" },
  { href: "/images", name: "이미지 제작", detail: "대표 1장 + 본문 이미지" },
];

export const isStepPath = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** 지금 주소가 몇 번째 단계인지와 앞뒤 단계(2026-11-24 IMP-03). 단계 화면이 아니면 null. */
export function stepNav(path: string): { index: number; total: number; current: Step; prev: Step | null; next: Step | null } | null {
  const index = STEPS.findIndex((s) => isStepPath(path, s.href));
  if (index < 0) return null;
  return { index, total: STEPS.length, current: STEPS[index], prev: STEPS[index - 1] ?? null, next: STEPS[index + 1] ?? null };
}
