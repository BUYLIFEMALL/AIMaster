export const ALLOWED_CLASS_BADGES = [
  "free",
  "new",
  "best",
  "sale",
  "recommended",
  "premium",
  "coming",
] as const;

export type ClassBadgeValue = (typeof ALLOWED_CLASS_BADGES)[number];

const ALLOWED_BADGE_SET = new Set<string>(ALLOWED_CLASS_BADGES);
const MAX_BATCH_IDS = 200;
const MAX_ID_LENGTH = 100;

export interface ClassProgramMutationResult {
  ok: boolean;
  error?: string;
}

export type AtomicRpcErrorCode =
  | "EMPTY_PROGRAM_IDS"
  | "INVALID_BADGE"
  | "CLASS_CATEGORY_NOT_FOUND"
  | "GRADE_NOT_FOUND"
  | "OUT_OF_SCOPE_OR_INACTIVE";

export interface ClassProgramAtomicStore {
  /**
   * 단일 DB 트랜잭션 안에서 소속·활성·등급 유효성 검사와 일괄 UPDATE를
   * 원자적으로 수행해야 합니다. 하나라도 범위 밖이거나 경합으로 변경된 경우
   * 부분 저장 없이 전체 롤백하고 오류를 반환/throw 합니다.
   */
  atomicUpdateBadges(
    programIds: string[],
    badges: ClassBadgeValue[]
  ): Promise<{ ok: true; updatedIds: string[] } | { ok: false; code?: string; message?: string }>;

  atomicUpdateGrade(
    programIds: string[],
    requiredGradeId: string | null
  ): Promise<{ ok: true; updatedIds: string[] } | { ok: false; code?: string; message?: string }>;
}

export function mapAtomicRpcError(codeOrMessage?: string, fallback = "변경 처리 중 오류가 발생했습니다."): string {
  const text = codeOrMessage ?? "";
  if (text.includes("OUT_OF_SCOPE_OR_INACTIVE")) {
    return "AI Class 활성 프로그램에 속하지 않는 항목이 포함되어 변경을 취소했습니다.";
  }
  if (text.includes("GRADE_NOT_FOUND")) {
    return "존재하지 않는 접근등급입니다.";
  }
  if (text.includes("CLASS_CATEGORY_NOT_FOUND")) {
    return "AI Class 카테고리를 찾을 수 없습니다.";
  }
  if (text.includes("INVALID_BADGE")) {
    return "허용되지 않은 배지 값이 포함되어 있습니다.";
  }
  if (text.includes("EMPTY_PROGRAM_IDS")) {
    return "변경할 프로그램을 선택해 주세요.";
  }
  return text ? `${fallback} (${text})` : fallback;
}

export function parseClassProgramIds(
  input: unknown
): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) {
    return { ok: false, error: "프로그램 목록 형식이 올바르지 않습니다." };
  }
  if (input.length === 0) {
    return { ok: false, error: "변경할 프로그램을 선택해 주세요." };
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const raw of input) {
    if (typeof raw !== "string") {
      return { ok: false, error: "프로그램 ID 형식이 올바르지 않습니다." };
    }
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > MAX_ID_LENGTH) {
      return { ok: false, error: "유효하지 않은 프로그램 ID가 포함되어 있습니다." };
    }
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      ids.push(trimmed);
    }
  }
  if (ids.length > MAX_BATCH_IDS) {
    return { ok: false, error: `한 번에 최대 ${MAX_BATCH_IDS}개까지 변경할 수 있습니다.` };
  }
  return { ok: true, ids };
}

export function parseClassBadges(
  input: unknown
): { ok: true; badges: ClassBadgeValue[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) {
    return { ok: false, error: "배지 목록 형식이 올바르지 않습니다." };
  }
  const seen = new Set<ClassBadgeValue>();
  for (const raw of input) {
    if (typeof raw !== "string" || !ALLOWED_BADGE_SET.has(raw)) {
      return { ok: false, error: "허용되지 않은 배지 값이 포함되어 있습니다." };
    }
    seen.add(raw as ClassBadgeValue);
  }
  const badges = ALLOWED_CLASS_BADGES.filter((b) => seen.has(b));
  return { ok: true, badges };
}

export function parseClassGradeId(
  input: unknown
): { ok: true; gradeId: string | null } | { ok: false; error: string } {
  if (input === null || input === undefined) {
    return { ok: true, gradeId: null };
  }
  if (typeof input !== "string") {
    return { ok: false, error: "접근등급 ID 형식이 올바르지 않습니다." };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: true, gradeId: null };
  }
  if (trimmed.length > MAX_ID_LENGTH) {
    return { ok: false, error: "유효하지 않은 접근등급 ID입니다." };
  }
  return { ok: true, gradeId: trimmed };
}

export async function executeClassProgramBadgesUpdate(
  store: ClassProgramAtomicStore,
  programIdsInput: unknown,
  badgesInput: unknown
): Promise<ClassProgramMutationResult> {
  const parsedIds = parseClassProgramIds(programIdsInput);
  if (!parsedIds.ok) return { ok: false, error: parsedIds.error };

  const parsedBadges = parseClassBadges(badgesInput);
  if (!parsedBadges.ok) return { ok: false, error: parsedBadges.error };

  const res = await store.atomicUpdateBadges(parsedIds.ids, parsedBadges.badges);
  if (!res.ok) {
    return { ok: false, error: mapAtomicRpcError(res.code ?? res.message, "배지 변경 실패") };
  }
  if (res.updatedIds.length !== parsedIds.ids.length) {
    return {
      ok: false,
      error: "AI Class 활성 프로그램에 속하지 않는 항목이 포함되어 변경을 취소했습니다.",
    };
  }
  return { ok: true };
}

export async function executeClassProgramGradeUpdate(
  store: ClassProgramAtomicStore,
  programIdsInput: unknown,
  requiredGradeIdInput: unknown
): Promise<ClassProgramMutationResult> {
  const parsedIds = parseClassProgramIds(programIdsInput);
  if (!parsedIds.ok) return { ok: false, error: parsedIds.error };

  const parsedGrade = parseClassGradeId(requiredGradeIdInput);
  if (!parsedGrade.ok) return { ok: false, error: parsedGrade.error };

  const res = await store.atomicUpdateGrade(parsedIds.ids, parsedGrade.gradeId);
  if (!res.ok) {
    return { ok: false, error: mapAtomicRpcError(res.code ?? res.message, "접근등급 변경 실패") };
  }
  if (res.updatedIds.length !== parsedIds.ids.length) {
    return {
      ok: false,
      error: "AI Class 활성 프로그램에 속하지 않는 항목이 포함되어 변경을 취소했습니다.",
    };
  }
  return { ok: true };
}
