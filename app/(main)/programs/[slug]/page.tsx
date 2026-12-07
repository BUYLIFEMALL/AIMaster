import { notFound, redirect } from "next/navigation";
import { isCatalogExcludedCategory } from "@/lib/programs/visibleCategories";
import Image from "next/image";
import { ArrowLeft, Play, Lock, CheckCircle2, HelpCircle, ArrowRight, BookOpen, Megaphone } from "lucide-react";
import { formatDate } from "@/lib/utils/format";
import Link from "next/link";
import GoldGradientText from "@/components/ui/GoldGradientText";
import PaymentController from "@/components/payment/PaymentController";
import HeroSubscribeButton from "@/components/programs/HeroSubscribeButton";
import { createClient } from "@/lib/supabase/server";
import { checkProgramAccess } from "@/lib/access/checkProgramAccess";
import { PHONE_REQUIRED_MESSAGE } from "@/lib/utils/phone";
import { PREMIUM_NOTICE_TITLE, PREMIUM_NOTICE_BODY } from "@/lib/programs/premium";
import type { MemberGrade, PricingPlan } from "@/types/database.types";
import { parseDetailSections } from "@/lib/programs/detailSections";
import { sortPlansByPeriod } from "@/lib/utils/planOrder";
import { canViewInternalForCurrentUser, isInternalCategory } from "@/lib/programs/internalCategories";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("programs")
    .select("name, short_desc, thumbnail_url, category:categories(is_public, slug)")
    .eq("slug", slug)
    .single();
  if (!data) return { title: "Not Found" };
  if (isCatalogExcludedCategory(data.category)) return { title: "레퍼런스", robots: { index: false, follow: false } };
  // 비공개(내부, 예: REA) 카테고리 프로그램은 이름도 내보내지 않고 검색 노출을 막는다(docs/REA_CATEGORY_POLICY.md)
  if (isInternalCategory(data.category)) {
    if (!(await canViewInternalForCurrentUser(supabase))) return { title: "Not Found", robots: { index: false, follow: false } };
    return { title: `${data.name} (내부)`, robots: { index: false, follow: false } };
  }

  const title = data.name;
  const description = data.short_desc || `${data.name} - AI Master 마케팅 자동화 프로그램`;

  return {
    title,
    description,
    openGraph: {
      title: `${data.name} | AI Master`,
      description,
      ...(data.thumbnail_url && { images: [{ url: data.thumbnail_url, width: 1200, height: 630 }] }),
    },
  };
}

export default async function ProgramDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: program } = await supabase
    .from("programs")
    .select("*, category:categories(*), pricing_plans(*), required_grade:member_grades!required_grade_id(*)")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (!program) notFound();
  // 2026-12-07 주인님 지시: 레퍼런스 사이트는 프로그램 카테고리에 노출하지 않고 /references 메뉴에만 둔다
  if (isCatalogExcludedCategory(program.category)) redirect("/references");
  // 비공개(내부) 카테고리 프로그램은 관리자·내부 열람 계정이 아니면 「없는 페이지」로 보인다
  if (isInternalCategory(program.category) && !(await canViewInternalForCurrentUser(supabase))) notFound();
  const sections = parseDetailSections(program.detail_sections);

  // 이 프로그램이 연결된 최근 공지(2026-10-20, 관리자 공지의 「관련 프로그램」)
  const { data: relatedNotices } = await supabase
    .from("notices")
    .select("id, title, created_at")
    .eq("is_active", true)
    .contains("program_ids", [program.id])
    .order("created_at", { ascending: false })
    .limit(5);

  // 필요 등급 정보 (계층적)
  const requiredGrade: MemberGrade | null = program.required_grade
    ? (Array.isArray(program.required_grade) ? program.required_grade[0] : program.required_grade)
    : null;
  const hasGradeRestriction = !!requiredGrade;

  // 현재 사용자 등급 확인
  let userGrade: MemberGrade | null = null;
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("grade_id, grade:member_grades(*)")
      .eq("id", user.id)
      .single();
    if (profile?.grade) {
      userGrade = Array.isArray(profile.grade) ? profile.grade[0] : profile.grade;
    }
  }

  // 접근 판정(구독 -> 개별부여 -> 등급)은 lib/access/checkProgramAccess.ts로 통일 —
  // 이 페이지가 예전에 자체 등급 비교만 하고 구독 여부를 아예 안 봤던 것과 같은 재발을
  // 막기 위해 화면마다 새로 짜지 않고 이 공용 함수를 재사용한다.
  const accessResult = user ? await checkProgramAccess(supabase, user.id, slug) : null;

  // 수량 제한 체크 (프로그램별 접근 판정과는 별개 개념이라 여기서 따로 계산)
  let reachedLimit = false;
  let maxPrograms: number | null = null;
  if (user && userGrade) {
    maxPrograms = userGrade.max_programs;
    if (maxPrograms != null) {
      const { count } = await supabase
        .from("subscriptions")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "active");
      reachedLimit = (count ?? 0) >= maxPrograms;
    }
  }

  const isAccessAllowed = !!accessResult?.allowed && !reachedLimit;
  const hasThreadsIndividualAccess = slug === "auto-threads-posting" &&
    isAccessAllowed && accessResult?.reason === "individual_grant" && !!program.app_url;

  const activePlans = sortPlansByPeriod<PricingPlan>((program.pricing_plans ?? []).filter((p: PricingPlan) => p.is_active));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {accessResult?.reason === "phone_required" && (
        <div role="alert" className="mb-6 rounded-xl border border-gold/40 bg-gold/10 px-5 py-4 text-sm text-gold-light">
          <p className="font-bold">{PHONE_REQUIRED_MESSAGE}</p>
          <Link href="/settings?need_phone=1" className="mt-1 inline-block underline">
            핸드폰 번호 등록하러 가기 →
          </Link>
        </div>
      )}
      {(program.badges ?? []).includes("premium") && (
        <div role="note" className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-5 py-4 text-sm text-amber-200">
          <p className="font-bold">{PREMIUM_NOTICE_TITLE}</p>
          <p className="mt-1 leading-relaxed">{PREMIUM_NOTICE_BODY}</p>
        </div>
      )}
      {/* Back */}
      <Link
        href="/programs"
        className="inline-flex items-center gap-2 text-subtext hover:text-white text-sm mb-8 transition-colors"
      >
        <ArrowLeft size={16} />
        프로그램 목록으로
      </Link>

      {/* Hero */}
      <div className="grid lg:grid-cols-2 gap-12 mb-16">
        {/* Media */}
        <div className="space-y-4">
          {program.video_url ? (
            <div className="aspect-video rounded-2xl overflow-hidden bg-black">
              <iframe
                src={program.video_url}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : program.thumbnail_url ? (
            <div className="aspect-video rounded-2xl overflow-hidden relative">
              <Image
                src={program.thumbnail_url}
                alt={program.name}
                fill
                className="object-cover"
              />
            </div>
          ) : (
            <div className="aspect-video rounded-2xl bg-white/5 flex items-center justify-center">
              <div className="w-20 h-20 rounded-full bg-gold/10 flex items-center justify-center">
                <Play size={36} className="text-gold ml-1" />
              </div>
            </div>
          )}

          {/* Gallery */}
          {program.images && program.images.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {program.images.slice(0, 3).map((img: string, i: number) => (
                <div key={i} className="aspect-video rounded-xl overflow-hidden relative">
                  <Image src={img} alt={`${program.name} ${i + 1}`} fill className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            {program.category && (
              <span className="text-gold/70 text-sm font-medium">{program.category.name}</span>
            )}
            {requiredGrade && (
              <span
                className="text-xs px-2 py-0.5 rounded-full border"
                style={{ borderColor: requiredGrade.color ?? "#d4af37", color: requiredGrade.color ?? "#d4af37" }}
              >
                {requiredGrade.name} 이상
              </span>
            )}
            {program.version && (
              <span className="text-xs px-2 py-0.5 rounded-full border border-white/15 text-subtext">
                {program.version}
              </span>
            )}
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-white mt-2 mb-4">
            {program.name}
          </h1>
          {program.short_desc && (
            <p className="text-subtext text-lg leading-relaxed mb-6">{program.short_desc}</p>
          )}

          {/* Quick pricing summary */}
          {hasThreadsIndividualAccess && (
            <p className="mb-4 text-sm text-subtext">관리자가 등록한 이용권으로 바로 이용할 수 있습니다.</p>
          )}
          {activePlans.length > 0 && !hasThreadsIndividualAccess && (
            <div className="glass-card rounded-xl p-5 mb-6">
              <p className="text-sm text-subtext mb-3">이용 요금</p>
              <div className="flex flex-wrap gap-3">
                {activePlans.map((plan: { id: string; name: string; price: number; billing_type: string }) => (
                  <div key={plan.id} className="text-center">
                    <div className="text-xs text-subtext mb-0.5">
                      {plan.billing_type === "monthly" ? "1개월"
                        : plan.billing_type === "bimonthly" ? "2개월"
                        : plan.billing_type === "quarterly" ? "3개월"
                        : plan.billing_type === "biannual" ? "6개월"
                        : plan.billing_type === "annual" ? "12개월"
                        : "평생"}
                    </div>
                    <div className="gold-text font-bold">
                      {new Intl.NumberFormat("ko-KR").format(plan.price)}원
                    </div>
                  </div>
                ))}
              </div>
              <Link
                href="/pass"
                className="mt-4 flex items-center justify-between rounded-lg border border-gold/25 bg-gold/5 px-3 py-2.5 text-xs transition-colors hover:bg-gold/10"
              >
                <span className="text-subtext">
                  <span className="font-semibold text-gold">프로그램 이용권</span>을 이용하시면 더 저렴합니다
                </span>
                <ArrowRight size={14} className="shrink-0 text-gold" />
              </Link>
            </div>
          )}

          {isAccessAllowed && program.app_url ? (
            <a href={program.app_url} target="_blank" rel="noopener noreferrer" className="block">
              <button
                type="button"
                className="btn-gold w-full py-4 text-lg rounded-xl font-bold cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-lg"
              >
                지금 바로 이용하기
              </button>
            </a>
          ) : (
            <HeroSubscribeButton />
          )}

          {/* 크롬 확장 다운로드 (이용 권한이 있는 회원에게만, https 주소일 때만) */}
          {isAccessAllowed && program.extension_download_url && /^https:\/\//i.test(program.extension_download_url) && (
            <div className="glass-card rounded-xl p-5 mt-4">
              <p className="text-sm font-semibold text-white mb-1">
                크롬 확장 프로그램{program.extension_version ? ` · ${program.extension_version}` : ""}
              </p>
              <p className="text-xs text-subtext mb-3 leading-relaxed">
                ZIP을 받아 압축을 풀고, 크롬 주소창에 chrome://extensions 를 열어 개발자 모드를 켠 뒤 &quot;압축해제된 확장 프로그램을 로드합니다&quot;로 설치하세요.
                새 버전은 같은 폴더에 덮어쓰고 확장 관리 화면에서 새로고침합니다.
              </p>
              <a
                href={program.extension_download_url}
                rel="noopener noreferrer"
                className="block text-center w-full py-3 rounded-xl border border-gold/40 text-gold font-bold hover:bg-gold/10 transition-colors"
              >
                크롬 확장 ZIP 다운로드
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      <section className="mb-16">
        <h2 className="text-2xl font-bold text-white mb-6">
          프로그램 <GoldGradientText>상세 소개</GoldGradientText>
        </h2>
        {program.description ? (
          <div
            className="prose prose-invert prose-gold max-w-none text-subtext leading-relaxed mb-8 [&_p]:my-2"
            dangerouslySetInnerHTML={{ __html: program.description }}
          />
        ) : (
          <p className="text-subtext text-base leading-relaxed mb-8">
            {program.name}은(는) 인공지능 기반의 고성능 엔진을 탑재하여 일상적인 반복 작업과 마케팅 운영을 획기적으로 자동화하는 전문 도구입니다. 회원 본인의 인증 정보와 API 키를 안전하게 연동하여 계정 제재 위험 없이 신뢰할 수 있는 자동화 환경을 제공합니다.
          </p>
        )}

        {/* 핵심 특징 — 프로그램별 값(programs.detail_sections.features). 없으면 표시하지 않는다(2026-10-16, 공통 고정 문구 제거) */}
        {sections.features.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-6 mt-8">
            {sections.features.map((f, i) => (
              <div key={i} className="glass-card rounded-2xl p-6 border border-white/10 hover:border-gold/30 transition-all">
                <div className="w-12 h-12 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center text-2xl mb-4" aria-hidden>{f.icon || "✨"}</div>
                <h3 className="text-lg font-bold text-white mb-2">{f.title}</h3>
                <p className="text-subtext text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 사용 순서 — 프로그램별 값(programs.detail_sections.steps). 없으면 섹션을 숨긴다 */}
      {sections.steps.length > 0 && (
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-white mb-2">
            실제 <GoldGradientText>사용 순서</GoldGradientText>
          </h2>
          <p className="text-subtext mb-8">{sections.steps.length}단계로 이렇게 사용합니다</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {sections.steps.map((s, i) => (
              <div key={i} className="glass-card rounded-2xl p-6 border border-white/10 relative">
                <div className="text-gold font-black text-2xl mb-3">{String(i + 1).padStart(2, "0")}</div>
                <h3 className="text-base font-bold text-white mb-2">{s.title}</h3>
                <p className="text-subtext text-xs leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 추천 활용 대상 — 프로그램별 값(programs.detail_sections.audiences). 없으면 섹션을 숨긴다(2026-10-16, 공통 고정 문구 제거) */}
      {sections.audiences.length > 0 && (
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-white mb-2">
            추천 <GoldGradientText>활용 대상</GoldGradientText>
          </h2>
          <p className="text-subtext mb-8">이 프로그램이 특히 잘 맞는 분들입니다</p>

          <div className="grid md:grid-cols-3 gap-6">
            {sections.audiences.map((a, i) => (
              <div key={i} className="glass-card rounded-2xl p-6 border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-xl mb-4">{a.icon || "👥"}</div>
                <h3 className="text-lg font-bold text-white mb-2">{a.title}</h3>
                <p className="text-subtext text-sm leading-relaxed mb-4">{a.desc}</p>
                {a.points.length > 0 && (
                  <ul className="text-xs text-subtext/80 space-y-1.5">
                    {a.points.map((p, j) => (
                      <li key={j} className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-gold shrink-0" /> {p}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 이 프로그램 관련 공지 — 없으면 숨김 */}
      {(relatedNotices?.length ?? 0) > 0 && (
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-white mb-2">
            이 프로그램 <GoldGradientText>관련 공지</GoldGradientText>
          </h2>
          <p className="text-subtext mb-6">업데이트·점검 등 이 프로그램과 관련된 최근 소식입니다</p>
          <ul className="space-y-2">
            {relatedNotices!.map((n) => (
              <li key={n.id}>
                <Link
                  href={`/support/notice/${n.id}`}
                  className="glass-card flex min-h-[48px] items-center gap-3 rounded-xl border border-white/10 px-4 py-3 hover:border-sky-400/40 transition-colors"
                >
                  <Megaphone size={16} className="shrink-0 text-sky-300" />
                  <span className="flex-1 truncate text-sm font-semibold text-white">{n.title}</span>
                  <span className="shrink-0 text-xs text-subtext">{formatDate(n.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 자주 묻는 질문 FAQ */}
      <section className="mb-16">
        <h2 className="text-2xl font-bold text-white mb-2">
          자주 묻는 <GoldGradientText>질문 (FAQ)</GoldGradientText>
        </h2>
        <p className="text-subtext mb-8">프로그램 이용과 관련해 궁금하신 점을 확인하세요</p>

        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-6 border border-white/10">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <HelpCircle size={18} className="text-gold shrink-0" />
              외부 플랫폼(네이버, 인스타그램, 유튜브 등) 계정 제재 위험은 없나요?
            </h3>
            <p className="text-subtext text-sm leading-relaxed pl-6">
              AI Master의 모든 자동화 도구는 플랫폼의 공식 정책과 API 표준을 준수합니다. 무차별적인 매크로 트래픽을 유발하지 않으며, 각 회원이 본인의 계정 인증을 통해 안전하게 동작하도록 분리 설계되어 있어 안심하고 사용하실 수 있습니다.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6 border border-white/10">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <HelpCircle size={18} className="text-gold shrink-0" />
              API 키나 계정 연동은 어떻게 진행하나요?
            </h3>
            <p className="text-subtext text-sm leading-relaxed pl-6">
              상단의 <Link href="/guides" className="text-gold hover:underline font-semibold">이용 가이드</Link> 메뉴에서 OpenAI, Google Gemini, Anthropic Claude, Meta Threads, YouTube Data API 등 서비스별 발급 절차를 초보자도 쉽게 따라 할 수 있도록 스크린샷과 함께 로그인 없이 제공하고 있습니다.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6 border border-white/10">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <HelpCircle size={18} className="text-gold shrink-0" />
              무료로도 체험해볼 수 있나요?
            </h3>
            <p className="text-subtext text-sm leading-relaxed pl-6">
              카탈로그에서 [FREE] 배지가 표시된 프로그램은 회원가입만 하시면 등급이나 결제와 무관하게 즉시 무료로 이용하실 수 있습니다. 유료 프로그램은 필요에 따라 1개월/2개월/3개월 단위로 유연하게 구독하실 수 있습니다.
            </p>
          </div>
        </div>
      </section>

      {/* 가이드 센터 바로가기 배너 */}
      <section className="mb-16">
        <div className="glass-card rounded-2xl p-8 border border-gold/30 bg-gradient-to-r from-gold/5 via-surface/40 to-surface/80 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/10 text-gold text-xs font-semibold">
              <BookOpen size={13} />
              공식 연동 가이드
            </span>
            <h3 className="text-xl font-bold text-white">API 발급 및 플랫폼 연동이 처음이신가요?</h3>
            <p className="text-subtext text-sm">
              누구나 1분 만에 따라 할 수 있는 상세 매뉴얼을 무료로 확인해보세요.
            </p>
          </div>
          <Link
            href="/guides"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl btn-gold text-sm font-bold shrink-0 hover:scale-105 transition-all shadow-md"
          >
            가이드 센터 바로가기
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Pricing */}
      {activePlans.length > 0 && !hasThreadsIndividualAccess && (
        <section id="pricing" className="mb-16">
          <h2 className="text-2xl font-bold text-white mb-2">
            요금 <GoldGradientText>플랜</GoldGradientText>
          </h2>
          <p className="text-subtext mb-8">필요에 맞는 플랜을 선택하세요</p>

          {!user ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <Lock size={40} className="text-gold mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">로그인 후 구독할 수 있습니다</h3>
              <p className="text-subtext mb-4">로그인하면 원하는 요금제를 선택해 바로 구독할 수 있습니다.</p>
              <Link href="/login" className="text-gold hover:underline text-sm">
                로그인하기
              </Link>
            </div>
          ) : reachedLimit ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <Lock size={40} className="text-gold mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">이용 한도 초과</h3>
              <p className="text-subtext mb-4">
                현재 등급(<span className="text-gold font-semibold">{userGrade?.name}</span>)은
                최대 <span className="text-gold font-semibold">{maxPrograms}개</span> 프로그램까지 이용 가능합니다.
                더 많은 프로그램을 이용하려면 등급을 업그레이드하세요.
              </p>
            </div>
          ) : (
            <PaymentController plans={activePlans} programName={program.name} programId={program.id} />
          )}
        </section>
      )}
    </div>
  );
}
