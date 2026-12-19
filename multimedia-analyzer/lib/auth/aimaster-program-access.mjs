// 신화AI 체험 앱 서버 — AIMaster 공용 권한 판정 사본 (Claude-dev CC-REF-01, 2026-12-06 격리 후보, Master msg_8ed824e826ea)
// 기준: D:/AIMaster/lib/access/checkProgramAccess.ts(evaluateProgramAccess·checkProgramAccess)·lib/programs/internalCategories.ts·lib/utils/phone.ts.
// 판정 순서·조회 열·오류 처리(오류는 「없음」으로 보아 차단 쪽)를 바꾸지 않고 옮긴다. 대조 시험: test/access-parity.test.mjs.
// 순서: 정지 → 관리자 → 내부 카테고리 → 핸드폰 → FREE → 구독 → 필수 등급 없음 → 등급 ≥ 필수 등급 AND 유효 개별 부여 → 그 외 차단.

export function phoneDigits(value) { return (value ?? '').replace(/[^0-9]/g, ''); }
/** 공용 lib/utils/phone.ts와 같은 정규식: 01[016789] + 7~8자리 */
export function isValidPhone(value) { return /^01[016789]\d{7,8}$/.test(phoneDigits(value)); }
export function hasRegisteredPhone(value) { return isValidPhone(value); }

export function isInternalCategory(category) {
  const c = Array.isArray(category) ? category[0] : category;
  return c?.is_public === false;
}

export function isNotExpired(expiresAt) {
  return !expiresAt || new Date(expiresAt) > new Date();
}

export function evaluateProgramAccess(input) {
  if (input.isSuspended) return { allowed: false, reason: 'suspended' };
  if (input.isAdmin) return { allowed: true, reason: 'admin' };
  if (input.isInternalProgram) {
    return input.canViewInternal ? { allowed: true, reason: 'internal_viewer' } : { allowed: false, reason: 'internal_only' };
  }
  if (input.hasPhone === false) return { allowed: false, reason: 'phone_required' };
  if (input.isFree) return { allowed: true, reason: 'no_restriction' };
  if (input.hasActiveSubscription) return { allowed: true, reason: 'active_subscription' };
  if (!input.requiredGradeId) return { allowed: true, reason: 'no_restriction' };
  const meetsGrade = input.userGradeSortOrder != null && input.requiredGradeSortOrder != null
    && input.userGradeSortOrder >= input.requiredGradeSortOrder;
  if (meetsGrade && input.hasIndividualGrant && isNotExpired(input.individualGrantExpiresAt ?? null)) {
    return { allowed: true, reason: 'individual_grant' };
  }
  return { allowed: false, reason: 'none' };
}

/** 공용 checkProgramAccess와 같은 조회·같은 판정. db = 메인 AIMaster 서버 전용(서비스 키) 클라이언트. */
export async function checkProgramAccess(db, userId, programSlug) {
  const [{ data: profile }, { data: program }] = await Promise.all([
    db.from('profiles').select('is_admin, is_suspended, phone, can_view_internal, grade:member_grades(sort_order)').eq('id', userId).maybeSingle(),
    db.from('programs').select('id, badges, required_grade_id, required_grade:member_grades!required_grade_id(sort_order), category:categories(is_public)')
      .eq('slug', programSlug).eq('is_active', true).single(),
  ]);
  if (!program) return { allowed: false, reason: 'not_found', programId: null };
  const [{ data: subs }, { data: grant }] = await Promise.all([
    db.from('subscriptions').select('status, expires_at').eq('user_id', userId).eq('program_id', program.id),
    db.from('user_program_access').select('expires_at').eq('user_id', userId).eq('program_id', program.id).maybeSingle(),
  ]);
  const hasActiveSubscription = (subs ?? []).some((s) => s.status === 'active' && isNotExpired(s.expires_at));
  const userGrade = Array.isArray(profile?.grade) ? profile?.grade[0] : profile?.grade;
  const requiredGrade = Array.isArray(program.required_grade) ? program.required_grade[0] : program.required_grade;
  const result = evaluateProgramAccess({
    isAdmin: !!profile?.is_admin,
    isSuspended: !!profile?.is_suspended,
    hasPhone: hasRegisteredPhone(profile?.phone),
    isFree: (program.badges ?? []).includes('free'),
    requiredGradeId: program.required_grade_id,
    hasActiveSubscription,
    hasIndividualGrant: !!grant,
    individualGrantExpiresAt: grant?.expires_at ?? null,
    userGradeSortOrder: userGrade?.sort_order ?? null,
    requiredGradeSortOrder: requiredGrade?.sort_order ?? null,
    isInternalProgram: isInternalCategory(program.category),
    canViewInternal: !!profile?.can_view_internal,
  });
  return { ...result, programId: program.id };
}
