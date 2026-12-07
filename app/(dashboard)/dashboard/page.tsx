import { redirect } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import { Calendar, Clock, Package, Ticket, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { evaluateProgramAccess } from "@/lib/access/checkProgramAccess";
import { isInternalCategory } from "@/lib/programs/internalCategories";
import { isCatalogExcludedCategory } from "@/lib/programs/visibleCategories";
import GlassCard from "@/components/ui/GlassCard";

export const metadata = { title: "내 구독" };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
import GoldGradientText from "@/components/ui/GoldGradientText";
import GoldButton from "@/components/ui/GoldButton";
import Badge from "@/components/ui/Badge";
import RelogAdminButton from "@/components/dashboard/RelogAdminButton";
import { formatKRW, formatDate, daysRemaining } from "@/lib/utils/format";
import { getContrastTextColor } from "@/lib/utils/color";

export default async function DashboardPage({ searchParams }: { searchParams?: { notice?: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    // 루트 middleware.ts가 이미 /dashboard를 ?redirect= 포함해서 막아주지만, 미들웨어
    // 매처를 벗어나는 경우를 대비해 이 페이지 자체도 동일하게 딥링크 복귀를 지원한다.
    const currentPath = (await headers()).get("x-pathname") ?? "/dashboard";
    redirect(`/login?redirect=${encodeURIComponent(currentPath)}`);
  }

  const [{ data: profile }, { data: allSubscriptions }, { data: myCoupons }, { data: individualGrants }, { data: allPrograms }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, grade:member_grades(*)")
      .eq("id", user.id)
      .single(),
    supabase
      .from("subscriptions")
      .select("*, program:programs(name, slug, thumbnail_url, app_url, category:categories(slug)), pricing_plan:pricing_plans(name, billing_type, price)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    // 내 쿠폰 조회 (assigned_user_id가 나인 미사용 쿠폰)
    supabase
      .from("coupons")
      .select("*, programs(name, category:categories(slug))")
      .eq("assigned_user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_program_access")
      .select("program_id, expires_at")
      .eq("user_id", user.id),
    supabase
      .from("programs")
      .select("id, name, slug, thumbnail_url, app_url, badges, required_grade_id, required_grade:member_grades!required_grade_id(sort_order), category:categories(is_public, slug)")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  // 활성 구독과 만료 구독 분리 (status와 만료일을 함께 고려 — 둘 중 하나만 보면
  // 상태가 나중에 갱신되거나 만료일이 손상된 행이 어느 쪽에도 표시되지 않을 수 있음)
  const now = new Date();
  const isDateExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    const d = new Date(expiresAt);
    return !isNaN(d.getTime()) && d <= now;
  };
  const subscriptions = (allSubscriptions ?? []).filter(
    (s) => s.status === "active" && !isDateExpired(s.expires_at)
  );
  const programCategory = (prog: unknown) => {
    const p = Array.isArray(prog) ? prog[0] : prog;
    return (p as { category?: { slug?: string | null } | { slug?: string | null }[] | null } | null | undefined)?.category;
  };
  // 2026-12-07 주인님 지시: 레퍼런스 체험 프로그램은 /references 메뉴에만 — 만료 이력에도 이름·링크를 보이지 않는다
  const expiredSubscriptions = (allSubscriptions ?? []).filter(
    (s) => (s.status !== "active" || isDateExpired(s.expires_at)) && !isCatalogExcludedCategory(programCategory(s.program))
  );
  // 레퍼런스 체험 프로그램 지정 쿠폰은 내 쿠폰 목록에서 뺀다(일반·전체 쿠폰은 그대로)
  const visibleCoupons = (myCoupons ?? []).filter((c) => !isCatalogExcludedCategory(programCategory(c.programs)));

  // 이용 가능한 프로그램 계산: 판정 규칙은 lib/access/checkProgramAccess.ts의
  // evaluateProgramAccess()로 통일(구독 -> 개별부여 -> 등급, /programs/[slug]·blog와 동일
  // 규칙). 이 페이지는 프로그램 여러 개를 한 번에 계산해야 해서, 이미 병렬로 받아둔 데이터로
  // DB 재조회 없이 판정만 재사용한다.
  const subscribedProgramIds = new Set(subscriptions.map((s) => s.program_id));
  const now2 = new Date();
  const grantedProgramIds = new Set(
    (individualGrants ?? [])
      .filter((g) => !g.expires_at || new Date(g.expires_at) > now2)
      .map((g) => g.program_id)
  );
  const userGradeSortOrder = (() => {
    const grade = Array.isArray(profile?.grade) ? profile?.grade[0] : profile?.grade;
    return grade?.sort_order ?? null;
  })();

  const accessiblePrograms = (allPrograms ?? []).filter((p) => {
    // 2026-12-07 주인님 지시: 레퍼런스 사이트는 프로그램 카테고리에 노출하지 않고 /references 메뉴에만 둔다
    if (isCatalogExcludedCategory(p.category)) return false;
    const requiredGrade = Array.isArray(p.required_grade) ? p.required_grade[0] : p.required_grade;
    return evaluateProgramAccess({
      isAdmin: !!profile?.is_admin,
      isSuspended: !!profile?.is_suspended,
      isFree: (p.badges ?? []).includes("free"),
      requiredGradeId: p.required_grade_id,
      hasActiveSubscription: subscribedProgramIds.has(p.id),
      hasIndividualGrant: grantedProgramIds.has(p.id),
      userGradeSortOrder,
      requiredGradeSortOrder: requiredGrade?.sort_order ?? null,
      // 비공개(내부, 예: REA) 카테고리 프로그램은 관리자·내부 열람 계정에게만(docs/REA_CATEGORY_POLICY.md)
      isInternalProgram: isInternalCategory(p.category),
      canViewInternal: !!profile?.can_view_internal,
    }).allowed;
  });

  return (
    <div>
      {searchParams?.notice === "admin_only" && (
        <div role="alert" data-notice="admin-only" className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          관리자 화면은 관리자 계정으로만 볼 수 있어 내 구독으로 이동했습니다. 지금 로그인한 계정: <b>{user.email}</b>
          <RelogAdminButton />
        </div>
      )}
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <h1 className="text-2xl font-bold text-white">
            안녕하세요, <GoldGradientText>{profile?.name ?? "회원"}님</GoldGradientText>
          </h1>
          {profile?.grade && (
            <Badge
              variant="custom"
              label={profile.grade.name}
              style={{ backgroundColor: profile.grade.color, color: getContrastTextColor(profile.grade.color) }}
            />
          )}
        </div>
        <p className="text-subtext">이용 가능한 프로그램을 확인하세요</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center">
              <Package size={18} className="text-gold" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{subscriptions?.length ?? 0}</div>
              <div className="text-subtext text-xs">활성 구독</div>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center">
              <Calendar size={18} className="text-gold" />
            </div>
            <div>
              <div className="text-sm font-medium text-white">{formatDate(profile?.created_at ?? "")}</div>
              <div className="text-subtext text-xs">가입일</div>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4 col-span-2 md:col-span-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center">
              <Clock size={18} className="text-gold" />
            </div>
            <div>
              <div className="text-sm font-medium text-white truncate">{profile?.affiliate_code ?? "-"}</div>
              <div className="text-subtext text-xs">내 추천 코드</div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* My Coupons */}
      {visibleCoupons.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Ticket size={18} className="text-gold" />
            내 쿠폰
          </h2>
          <div className="grid md:grid-cols-2 gap-3">
            {visibleCoupons.map((coupon) => {
              const isExpired = coupon.expires_at && new Date(coupon.expires_at) < new Date();
              const isUsedUp = coupon.max_uses != null && coupon.current_uses >= coupon.max_uses;
              const isUsable = !isExpired && !isUsedUp;
              const programName = coupon.programs
                ? (Array.isArray(coupon.programs) ? coupon.programs[0]?.name : coupon.programs.name)
                : null;

              return (
                <GlassCard key={coupon.id} className={`p-4 ${!isUsable ? "opacity-60" : ""}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-lg font-bold text-gold">{coupon.code}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      isUsable ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                    }`}>
                      {isExpired ? "만료" : isUsedUp ? "사용완료" : "사용 가능"}
                    </span>
                  </div>
                  <div className="text-sm text-subtext space-y-1">
                    <p>
                      {coupon.type === "free" ? "100% 무료" :
                       coupon.type === "percentage" ? `${coupon.value}% 할인` :
                       `${coupon.value.toLocaleString()}원 할인`}
                      {programName ? ` · ${programName}` : " · 전체 프로그램"}
                    </p>
                    {coupon.expires_at && (
                      <p className={isExpired ? "text-red-400" : ""}>
                        만료: {new Date(coupon.expires_at).toLocaleDateString("ko-KR")}
                      </p>
                    )}
                    {!coupon.expires_at && <p>기한 없음</p>}
                  </div>
                  {isUsable && programName && (
                    <div className="mt-3 pt-2 border-t border-white/10">
                      <Link href="/programs">
                        <GoldButton variant="outline" size="sm" fullWidth>
                          프로그램에서 사용하기
                        </GoldButton>
                      </Link>
                    </div>
                  )}
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {/* 이용 가능한 프로그램: 결제 연동 전에는 등급 제한이 없는 프로그램은 구독 여부와
          무관하게 모두 실행 가능하다 (accessiblePrograms 계산 로직 참고) */}
      <div>
        <h2 className="text-lg font-bold text-white mb-4">이용 가능한 프로그램</h2>

        {accessiblePrograms.length === 0 ? (
          <GlassCard className="text-center py-12">
            <Package size={40} className="text-subtext mx-auto mb-4" />
            <p className="text-subtext mb-4">이용 가능한 프로그램이 없습니다</p>
            <Link href="/programs">
              <GoldButton>프로그램 둘러보기</GoldButton>
            </Link>
          </GlassCard>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {accessiblePrograms.map((program) => {
              const sub = subscriptions.find((s) => s.program_id === program.id);
              const remaining = sub ? daysRemaining(sub.expires_at) : null;
              const isExpiringSoon = sub?.expires_at &&
                Math.ceil((new Date(sub.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) <= 7;

              return (
                <GlassCard key={program.id} className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-white font-semibold truncate">
                        {program.name}
                      </h3>
                      <p className="text-subtext text-sm">
                        {sub ? `${sub.pricing_plan?.name} · ${formatKRW(sub.pricing_plan?.price ?? 0)}` : "무료 이용 중"}
                      </p>
                    </div>
                    {sub && (
                      <span className={`ml-3 text-xs font-bold px-2.5 py-1 rounded-full ${
                        isExpiringSoon
                          ? "bg-orange-500/20 text-orange-400"
                          : "bg-emerald-500/20 text-emerald-400"
                      }`}>
                        {remaining}
                      </span>
                    )}
                  </div>
                  {sub && (
                    <div className="flex items-center justify-between text-xs text-subtext">
                      <span>시작: {formatDate(sub.started_at)}</span>
                      {sub.expires_at && <span>만료: {formatDate(sub.expires_at)}</span>}
                      {!sub.expires_at && <span className="text-gold">평생 이용</span>}
                    </div>
                  )}
                  <div className="mt-3 pt-3 border-t border-white/10 flex gap-2">
                    {program.app_url ? (
                      <>
                        <a href={program.app_url} target="_blank" rel="noopener noreferrer" className="flex-1">
                          <GoldButton size="sm" fullWidth>
                            <ExternalLink size={14} />
                            실행하기
                          </GoldButton>
                        </a>
                        <Link href={`/programs/${program.slug}`} className="flex-1">
                          <GoldButton variant="outline" size="sm" fullWidth>
                            프로그램 보기
                          </GoldButton>
                        </Link>
                      </>
                    ) : (
                      <Link href={`/programs/${program.slug}`} className="flex-1">
                        <GoldButton variant="outline" size="sm" fullWidth>
                          프로그램 보기
                        </GoldButton>
                      </Link>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Expired Subscriptions */}
      {expiredSubscriptions.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-bold text-white mb-4">기간 만료된 프로그램</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {expiredSubscriptions.map((sub) => (
              <GlassCard key={sub.id} className="p-5 opacity-60">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-semibold truncate">
                      {sub.program?.name ?? "프로그램"}
                    </h3>
                    <p className="text-subtext text-sm">
                      {sub.pricing_plan?.name} · {formatKRW(sub.pricing_plan?.price ?? 0)}
                    </p>
                  </div>
                  <span className="ml-3 text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/20 text-red-400">
                    기간만료
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-subtext">
                  <span>시작: {formatDate(sub.started_at)}</span>
                  <span className="text-red-400">만료: {formatDate(sub.expires_at)}</span>
                </div>
                <div className="mt-3 pt-3 border-t border-white/10">
                  <Link href={`/programs/${sub.program?.slug}`}>
                    <GoldButton variant="outline" size="sm" fullWidth>
                      다시 구독하기
                    </GoldButton>
                  </Link>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
