// 이용 권한 판정(순수 함수) — 판정 순서는 AIMaster 공통 규칙 그대로(루트 CLAUDE.md 핵심 원칙 6·15):
// 정지 → 관리자 → 핸드폰 → FREE 배지 → 결제 구독 → 개별 부여 → 최소 등급 없음 → 등급+사용기간 → 차단
export type AccessDecision = "ok" | "suspended" | "need_phone" | "no_access";

export interface AccessFacts {
  profile: { is_suspended?: boolean | null; is_admin?: boolean | null; phone?: string | null; gradeOrder?: number | null } | null;
  program: { badges?: string[] | null; required_grade_id?: string | null; requiredGradeOrder?: number | null } | null;
  subscriptions: { status: string; expires_at: string | null }[];
  grant: { expires_at: string | null } | null;
  now?: Date;
}

const notExpired = (at: string | null, now: Date) => !at || new Date(at) > now;
/** 핸드폰(010·011·016·017·018·019)만 유효 — 루트 lib/utils/phone.ts 와 같은 규칙. */
export const hasMobilePhone = (v: unknown) => typeof v === "string" && /^01[016789]\d{7,8}$/.test(v.replace(/[^0-9]/g, ""));

export function decideAccess({ profile, program, subscriptions, grant, now = new Date() }: AccessFacts): AccessDecision {
  if (profile?.is_suspended) return "suspended";
  if (profile?.is_admin) return "ok";
  if (!hasMobilePhone(profile?.phone)) return "need_phone";
  if (!program) return "no_access";
  if ((program.badges ?? []).includes("free")) return "ok";
  if (subscriptions.some((s) => s.status === "active" && notExpired(s.expires_at, now))) return "ok";
  const grantOk = !!grant && notExpired(grant.expires_at, now);
  if (grantOk) return "ok";
  if (!program.required_grade_id) return "ok";
  const user = profile?.gradeOrder;
  const need = program.requiredGradeOrder;
  if (typeof user === "number" && typeof need === "number" && user >= need && grantOk) return "ok";
  return "no_access";
}
