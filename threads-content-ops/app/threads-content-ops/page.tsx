import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import GlassCard from "@/components/ui/GlassCard";
import GoldGradientText from "@/components/ui/GoldGradientText";
import { checkProgramAccess } from "@/lib/access/checkProgramAccess";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { importSharedThreadsAccounts } from "@/threads-content-ops/lib/threadsSharedAccounts";
import { cleanupUserContent } from "@/threads-content-ops/lib/contentCleanup";
import { cleanupUserMedia } from "@/threads-content-ops/lib/mediaCleanup";
import { APP_VERSION } from "@/threads-content-ops/lib/version";
import { MAIN_SITE_ORIGIN, THREADS_CONTENT_OPS_CALLBACK_URI, THREADS_CONTENT_OPS_ORIGIN } from "@/threads-content-ops/lib/oauth";
import { IS_STANDALONE, brandTitle } from "@/threads-content-ops/lib/deployment";
import AttentionComposer from "./AttentionComposer";
import DraftComposer from "./DraftComposer";
import ContentOpsSidebar from "./ContentOpsSidebar";
import AccountOperations from "./AccountOperations";
import SourceQueue from "./SourceQueue";
import ViralCollector from "./ViralCollector";
import OperationsDashboard from "./OperationsDashboard";
import WebSetup from "./WebSetup";
import UsageGuide from "./UsageGuide";
import MobileNav from "./MobileNav";
import ScrollShellManager from "./ScrollShellManager";
import { PRODUCT_SOURCE_TYPES } from "@/threads-content-ops/lib/productPost";
import { isTossProxyConfigured } from "@/threads-content-ops/lib/affiliate-clients/toss";
import { POST_STATUSES, type PostCounts } from "@/threads-content-ops/lib/postStatus";
import { memberSchedulerState } from "@/threads-content-ops/lib/memberScheduler";
import SchedulePublishingControl from "./SchedulePublishingControl";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;
const PROGRAM_SLUG = "threads-content-ops";
export const metadata = { title: brandTitle("Threads 콘텐츠 운영 자동화") };

export default async function ThreadsContentOpsPage({ searchParams }: { searchParams: { tab?: string; viral?: string } }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const currentPath = (await headers()).get("x-pathname") ?? "/threads-content-ops";
    // 독립 운영 모드는 이 앱의 /login, AIMaster는 메인 사이트 로그인(2026-10-18)
    redirect(IS_STANDALONE ? `/login?redirect=${encodeURIComponent(currentPath)}` : `${MAIN_SITE_ORIGIN}/login?redirect=${encodeURIComponent(THREADS_CONTENT_OPS_ORIGIN + currentPath)}`);
  }
  if (!(await checkProgramAccess(supabase, user.id, PROGRAM_SLUG)).allowed) redirect(`${MAIN_SITE_ORIGIN}/programs/${PROGRAM_SLUG}`);

  // 30일 지난 내 미디어 파일은 콘텐츠 생성·초안 화면을 열 때 함께 정리한다(하루 1회 크론과 별개로 동작). 실패해도 화면에는 영향 없음.
  if (searchParams.tab === "create" || searchParams.tab === "manage") {
    try { await cleanupUserMedia(createServiceClient(), user.id); } catch { /* 정리 실패는 무시 */ }
  }
  // 만든 지 30일 지난 글감·보관함 글(검토 대기·발행 실패)도 화면을 열 때 본인 몫을 정리한다(v1.76, 보관 중 글감은 제외).
  if (searchParams.tab === "viral" || searchParams.tab === "create" || searchParams.tab === "manage") {
    try { await cleanupUserContent(createServiceClient(), user.id); } catch { /* 정리 실패는 무시 */ }
  }

  // v2.11: 다른 Threads 프로그램에서 연결한 공용 계정을 이 프로그램 계정 목록으로 가져온다(다시 연결 불필요). 실패해도 화면은 연다
  try { await importSharedThreadsAccounts(createServiceClient(), user.id); } catch { /* 가져오기 실패는 무시 */ }
  const { data: accounts } = await supabase.from("tco_threads_accounts")
    .select("id, username, token_expires_at").eq("user_id", user.id).order("updated_at", { ascending: false });
  const [{ data: posts }, { data: credentials }, { data: operationProfiles }, { data: contentSources }, { data: viralCandidates }, { data: viralCategories }] = await Promise.all([
    supabase.from("tco_posts")
    .select("id, body, status, created_at, scheduled_at, published_at, permalink, error_message, account_id, media, category_id")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(searchParams.tab === "manage" ? 300 : 30),
    supabase.from("user_api_keys").select("provider, api_key").eq("user_id", user.id),
    supabase.from("tco_operation_profiles")
      .select("account_id, topic, personality, tone, target_audience, forbidden_topics, forbidden_expressions, daily_ratio, promotional_ratio, daily_post_target, comment_check_interval_minutes, operating_start, operating_end, automation_enabled, updated_at")
      .eq("user_id", user.id),
    supabase.from("tco_content_sources")
      .select("id, account_id, source_type, title, source_url, summary, metadata, status, created_at, updated_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("tco_viral_candidates")
      .select("id, method, source_input, title, content, keywords, status, category_id, created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(300),
    supabase.from("tco_viral_categories")
      .select("id, name, sort_order").eq("user_id", user.id).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
  ]);
  const connectedAccountInfos = (accounts ?? []).map((account) => ({ id: account.id, username: account.username, tokenExpiresAt: account.token_expires_at }));
  const drafts = (posts ?? []).filter((post) => POST_STATUSES.includes(post.status));
  const countRows = await Promise.all(POST_STATUSES.map(async (status) => {
    if (searchParams.tab && searchParams.tab !== "manage" && searchParams.tab !== "dashboard") return [status, null] as const;
    const { count, error } = await supabase.from("tco_posts").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).eq("status", status);
    return [status, error ? null : count ?? 0] as const;
  }));
  const postCounts = Object.fromEntries(countRows) as Record<keyof PostCounts, number | null>;
  const usableViral = (viralCandidates ?? []).filter((candidate) => candidate.status !== "archived");
  const tab = ["dashboard", "viral", "create", "manage", "accounts", "sources", "settings", "guide"].includes(searchParams.tab ?? "") ? searchParams.tab! : "dashboard";
  // 예약 발행(v2.08): 회원이 고른 방식 — AIMaster 기본(Vercel) 또는 본인 cron-job.org. 지침: 루트 docs/SCHEDULER_POLICY.md
  const scheduler = (tab === "create" || tab === "manage" || tab === "settings") ? await memberSchedulerState(createServiceClient(), user.id) : null;
  const schedulerReady = scheduler ? scheduler.state !== "no-key" && scheduler.state !== "platform-off" : true;

  return <div className="threads-content-ops-light flex h-[100dvh] min-h-0 overflow-hidden bg-white text-neutral-900">
    <Suspense fallback={null}>
      <ScrollShellManager />
    </Suspense>
    <MobileNav email={user.email ?? ""} />
    <ContentOpsSidebar email={user.email ?? ""} />
    <div className={`min-w-0 flex-1 h-[calc(100dvh-56px)] overflow-y-auto ${tab === "settings" ? "bg-slate-100" : ""}`} data-v228-scroll-shell>
      <div className="mx-auto min-w-0 max-w-6xl space-y-6 p-4 pt-20 pb-24 md:p-8 md:pt-8 md:pb-24">
      {tab !== "settings" && <>
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-4">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200/80">
              {APP_VERSION}
            </span>
            <span className="text-xs font-semibold text-neutral-400">WEB AUTOMATION</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900 md:text-3xl">
            Threads 콘텐츠 운영 자동화
          </h1>
        </div>
        <p className="text-xs font-medium text-neutral-500 md:text-sm">
          회원별 독립 계정 연동 · 6대 페르소나 AI 글생성 · 예약/즉시 발행 · 쇼핑제휴 머니타이징
        </p>
      </header>
      {/* 4단계 바이럴 파이프라인 인디케이터 배너 (42. Threads 오리지널 바이럴 인텔리전스 랩 스타일) */}
      <div className="rounded-2xl border border-neutral-900 bg-gradient-to-r from-neutral-950 via-neutral-900 to-black p-4 text-white shadow-lg shadow-black/20">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-xs font-black tracking-wider uppercase text-amber-300">
              🧵 THREADS VIRAL PIPELINE 4-STEP
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-neutral-400 font-medium">
            <span className="rounded-full bg-amber-400/10 border border-amber-400/30 px-2 py-0.5 text-amber-300 font-bold">
              500자 안전 제한 준수
            </span>
            <span>Meta Graph API 24H 자동화</span>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div className="bg-amber-400/10 border border-amber-400/30 rounded-xl p-2.5">
            <div className="text-[10px] text-amber-300 font-black">STEP 01</div>
            <div className="font-bold text-white text-xs mt-0.5">떡상 글감 탐색</div>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5">
            <div className="text-[10px] text-neutral-400 font-black">STEP 02</div>
            <div className="font-bold text-neutral-200 text-xs mt-0.5">500자 페르소나 기획</div>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5">
            <div className="text-[10px] text-neutral-400 font-black">STEP 03</div>
            <div className="font-bold text-neutral-200 text-xs mt-0.5">1:1 피드 뷰 검수</div>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5">
            <div className="text-[10px] text-neutral-400 font-black">STEP 04</div>
            <div className="font-bold text-neutral-200 text-xs mt-0.5">정시 자동/예약 발행</div>
          </div>
        </div>
      </div>
      </>}
      {tab === "dashboard" && <OperationsDashboard accounts={accounts ?? []} posts={posts ?? []} postCounts={postCounts} configuredProviders={(credentials ?? []).map((credential) => credential.provider)} sources={(contentSources ?? []).map((source) => ({ source_type: source.source_type, status: source.status }))} />}
      {tab === "create" && (accounts?.length ? <AttentionComposer userId={user.id} schedulerReady={schedulerReady} operationAccountIds={(operationProfiles ?? []).filter((profile) => [profile.topic, profile.personality, profile.tone, profile.target_audience, profile.forbidden_topics, profile.forbidden_expressions].some((value) => typeof value === "string" && value.trim())).map((profile) => profile.account_id)} accounts={accounts} products={(contentSources ?? []).filter((source) => (PRODUCT_SOURCE_TYPES as readonly string[]).includes(source.source_type) && source.status !== "archived" && source.source_url).map((source) => ({ id: source.id, source_type: source.source_type, title: source.title ?? "", summary: source.summary ?? "", source_url: source.source_url, price: Number((source.metadata as { price?: unknown } | null)?.price) > 0 ? Number((source.metadata as { price?: unknown }).price) : null }))} viralCandidates={usableViral} initialViralId={searchParams.viral} configuredProviders={(credentials ?? []).map((credential) => credential.provider)} /> : <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6 text-center"><h2 className="text-lg font-bold text-neutral-900">Threads 계정을 먼저 연결하세요</h2><p className="mt-2 text-sm text-neutral-600">계정 연결 후 본인 AI API 키로 고몰입 초안을 만들 수 있습니다.</p></div>)}
      {tab === "manage" && scheduler && <SchedulePublishingControl initial={scheduler} />}
      {tab === "manage" && <DraftComposer accounts={accounts ?? []} drafts={drafts} categories={viralCategories ?? []} postCounts={postCounts} />}
      {tab === "accounts" && <AccountOperations accounts={accounts ?? []} profiles={operationProfiles ?? []} />}
      {tab === "viral" && <ViralCollector key={user.id} userId={user.id} candidates={viralCandidates ?? []} categories={viralCategories ?? []} configuredProviders={(credentials ?? []).map((credential) => credential.provider)} />}
      {tab === "sources" && <SourceQueue tossProxyReady={isTossProxyConfigured()} accounts={accounts ?? []} sources={contentSources ?? []} configuredProviders={(credentials ?? []).map((credential) => credential.provider)} />}
      {tab === "settings" && (
        <div className="mx-auto w-full max-w-2xl">
          <header className="mb-5">
            <h1 className="text-xl font-bold tracking-tight text-slate-950">API키등록·플랫폼연동</h1>
            <p className="mt-1 text-sm text-slate-600">Threads 계정을 연결하고 콘텐츠 생성에 필요한 API 키를 등록하세요.</p>
          </header>
          <WebSetup userId={user.id} connectedAccounts={connectedAccountInfos} maskedCredentials={Object.fromEntries((credentials ?? []).map((credential) => [credential.provider, maskCredential(credential.api_key)]))} redirectUri={THREADS_CONTENT_OPS_CALLBACK_URI} scheduler={scheduler ? { mode: scheduler.mode, defaultMode: scheduler.defaultMode, platformAvailable: scheduler.platformAvailable } : undefined} />
        </div>
      )}
      {tab === "guide" && <UsageGuide />}
      </div>
    </div>
  </div>;
}

function maskCredential(value: string) {
  if (value.length <= 8) return "•".repeat(value.length);
  return `${value.slice(0, 4)}${"•".repeat(Math.min(10, value.length - 8))}${value.slice(-4)}`;
}
