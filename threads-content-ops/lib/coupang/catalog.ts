// threads-auto(boksajang/threads-auto, MIT, 커밋 bd2fec7) src/shared/coupang-catalog.ts 및 threads-affiliate-poster 이식본 기준.
// 쿠팡 파트너스 오픈 API 카테고리 베스트·쿠팡 PL 선택 목록과 검색 설정 정규화(순수 함수, DB·네트워크 없음).

export const COUPANG_CATEGORY_OPTIONS = [
  ["1001", "여성패션"], ["1002", "남성패션"], ["1010", "뷰티"], ["1011", "출산/유아동"], ["1012", "식품"],
  ["1013", "주방용품"], ["1014", "생활용품"], ["1015", "홈인테리어"], ["1016", "가전디지털"], ["1017", "스포츠/레저"],
  ["1018", "자동차용품"], ["1019", "도서/음반/DVD"], ["1020", "완구/취미"], ["1021", "문구/오피스"], ["1024", "헬스/건강식품"],
  ["1025", "국내여행"], ["1026", "해외여행"], ["1029", "반려동물용품"], ["1030", "유아동패션"],
] as const;

export const COUPANG_PL_BRAND_OPTIONS = [
  ["1001", "탐사"], ["1002", "코멧"], ["1003", "Gomgom"], ["1004", "줌"], ["1006", "곰곰"],
  ["1007", "꼬리별"], ["1008", "베이스알파에센셜"], ["1010", "비타할로"], ["1011", "비지엔젤"],
] as const;

export type CoupangCategorySelection = (typeof COUPANG_CATEGORY_OPTIONS)[number][0];
export type CoupangPlSelection = "ALL" | (typeof COUPANG_PL_BRAND_OPTIONS)[number][0];

export interface CoupangMultiSearchInput {
  keywords: string;
  keywordSearchIncluded: boolean;
  goldBoxIncluded: boolean;
  categoryBestIncluded: boolean;
  categoryId: CoupangCategorySelection;
  coupangPlIncluded: boolean;
  coupangPlBrandId: CoupangPlSelection;
  rocketOnly: boolean;
  rocketFreshOnly: boolean;
}

export const DEFAULT_COUPANG_MULTI_SEARCH: CoupangMultiSearchInput = {
  keywords: "",
  keywordSearchIncluded: true,
  goldBoxIncluded: false,
  categoryBestIncluded: false,
  categoryId: "1014",
  coupangPlIncluded: false,
  coupangPlBrandId: "ALL",
  rocketOnly: false,
  rocketFreshOnly: false,
};

/** 화면에서 넘어온 값을 허용 목록 안으로 정규화 */
export function normalizeCoupangMultiSearch(raw: Record<string, unknown>): CoupangMultiSearchInput {
  const categoryIds = new Set<string>(COUPANG_CATEGORY_OPTIONS.map(([id]) => id));
  const brandIds = new Set<string>(COUPANG_PL_BRAND_OPTIONS.map(([id]) => id));
  const categoryId = String(raw.categoryId ?? DEFAULT_COUPANG_MULTI_SEARCH.categoryId);
  const coupangPlBrandId = String(raw.coupangPlBrandId ?? "ALL");
  return {
    keywords: String(raw.keywords ?? "").trim().slice(0, 200),
    keywordSearchIncluded: raw.keywordSearchIncluded === true,
    goldBoxIncluded: raw.goldBoxIncluded === true,
    categoryBestIncluded: raw.categoryBestIncluded === true,
    categoryId: (categoryIds.has(categoryId) ? categoryId : DEFAULT_COUPANG_MULTI_SEARCH.categoryId) as CoupangCategorySelection,
    coupangPlIncluded: raw.coupangPlIncluded === true,
    coupangPlBrandId: (coupangPlBrandId === "ALL" || brandIds.has(coupangPlBrandId) ? coupangPlBrandId : "ALL") as CoupangPlSelection,
    rocketOnly: raw.rocketOnly === true,
    rocketFreshOnly: raw.rocketFreshOnly === true,
  };
}

export function hasCoupangSearchSource(input: CoupangMultiSearchInput): boolean {
  return input.keywordSearchIncluded || input.goldBoxIncluded || input.categoryBestIncluded || input.coupangPlIncluded;
}

/** 쉼표·줄바꿈으로 나눈 키워드(중복 제거, 호출 한도 보호를 위해 최대 5개) */
export function splitCoupangKeywords(value: string): string[] {
  return [...new Set(String(value ?? "").split(/[,\r\n]+/).map((v) => v.trim()).filter(Boolean))].slice(0, 5);
}
