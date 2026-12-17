export type AdminProgramReturnPath = "/admin/class" | "/admin/programs";

const ALLOWED_RETURN_PATHS = new Set<AdminProgramReturnPath>([
  "/admin/class",
  "/admin/programs",
]);

export function sanitizeAdminProgramReturnPath(
  input: string | null | undefined
): AdminProgramReturnPath {
  if (input && ALLOWED_RETURN_PATHS.has(input as AdminProgramReturnPath)) {
    return input as AdminProgramReturnPath;
  }
  return "/admin/programs";
}

export interface CategoryLoadState<T> {
  categories: T[];
  loaded: boolean;
}

/**
 * 초기 조회와 재조회(카테고리 추가·수정·삭제 후)가 공유하는 단일 상태 전이 함수.
 * - 오래된 요청(requestId !== latestRequestId)은 무시해 최신 결과를 덮어쓰지 않는다.
 * - 오류 또는 data 미반환 시 직전 성공 목록과 loaded 상태를 그대로 보존한다.
 * - 성공 시 최신 목록과 loaded=true를 함께 반영한다.
 */
export function applyCategoryLoadResult<T>(
  prev: CategoryLoadState<T>,
  params: {
    requestId: number;
    latestRequestId: number;
    data: T[] | null | undefined;
    error: unknown;
  }
): CategoryLoadState<T> {
  if (params.requestId !== params.latestRequestId) {
    return prev;
  }
  if (params.error || !Array.isArray(params.data)) {
    return prev;
  }
  return {
    categories: params.data,
    loaded: true,
  };
}

/**
 * 프로그램 수정/등록 저장 성공 후 돌아갈 관리자 목록 경로를 결정한다.
 * - 명시적 카테고리 해제(null 또는 빈 문자열) → /admin/programs
 * - 선택된 카테고리 ID가 categories 목록에서 매칭됨 → slug === "class" ? /admin/class : /admin/programs
 * - categories 로딩 완료(categoriesLoaded === true) 후에도 ID가 목록에 없음(삭제된 분류 등) → /admin/programs
 * - categories 미로딩(categoriesLoaded === false) 상태에서 선택된 ID가 존재할 때만 → 초기 안전 복귀(fallbackReturnPath)
 */
export function resolveAdminProgramReturnPath(input: {
  selectedCategoryId: string | null | undefined;
  categories: ReadonlyArray<{ id: string; slug: string }>;
  categoriesLoaded: boolean;
  fallbackReturnPath?: string | null;
}): AdminProgramReturnPath {
  const normalizedId =
    typeof input.selectedCategoryId === "string" ? input.selectedCategoryId.trim() : "";

  if (!normalizedId) {
    return "/admin/programs";
  }

  const matched = input.categories.find((c) => c.id === normalizedId);
  if (matched) {
    return matched.slug === "class" ? "/admin/class" : "/admin/programs";
  }

  if (input.categoriesLoaded) {
    return "/admin/programs";
  }

  return sanitizeAdminProgramReturnPath(input.fallbackReturnPath);
}
