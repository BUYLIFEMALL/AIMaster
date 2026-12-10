"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { checkProgramAccess } from "@/lib/access/checkProgramAccess";
import { resolveApiKey } from "@/lib/apiKeys";
import { createClient } from "@/lib/supabase/server";
import { cookieDomainForHost } from "@/lib/supabase/cookieDomain";
import { THREADS_CONTENT_OPS_CALLBACK_URI } from "@/threads-content-ops/lib/oauth";
import {
  extractArticleLinks,
  extractMainText,
  fetchPublicHtml,
  pickRandom,
  rewriteToScrapableListingUrl,
  searchPerplexityTrending,
  structureCandidates,
  type ViralCandidateDraft,
} from "@/threads-content-ops/lib/collector";
import { MEMBER_MISMATCH_MESSAGE } from "@/threads-content-ops/lib/expectedMember";
import { isPerplexityRequestError, type PerplexityErrorCode } from "@/threads-content-ops/lib/perplexityErrors";
import { validatePerplexitySetting } from "@/threads-content-ops/lib/perplexityModels";
import { generateAttentionPlan, hasOperationRules, planImagePrompts, rewriteAttentionPost, type AnalysisImages, type AttentionPlan, type OperationRules } from "@/threads-content-ops/lib/attention";
import { DEFAULT_ENGINE, PERSONAS, REWRITE_MODES, IMAGE_KEY_LABEL, MAX_GENERATE_COUNT, findImageModel, isKnownEngine, isKnownRatio, type RewriteMode } from "@/threads-content-ops/lib/personas";
import { generateImageBytes } from "@/threads-content-ops/lib/postImage";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MEDIA_BUCKET, memberMediaFolder, ownedMediaPath, sanitizeMedia, type PostMedia } from "@/threads-content-ops/lib/media";
import { publishToThreads } from "@/threads-content-ops/lib/threadsPublish";
import { PRODUCT_SOURCE_TYPES, assemblePostBody, contentRange, type LinkedProduct } from "@/threads-content-ops/lib/productPost";
import { createServiceClient } from "@/lib/supabase/server";
import { deleteSharedThreadsAccount } from "@/threads-content-ops/lib/threadsSharedAccounts";
import { CRONJOB_PROVIDER, ensureMemberSchedulerRunning, memberCronjobKey, memberSchedulerMode, pauseMemberScheduler, platformSchedulerEnabled, removeMemberScheduler, resumeMemberScheduler, setMemberSchedulerMode, type SchedulerMode } from "@/threads-content-ops/lib/memberScheduler";
import { analyzeShortForThreads } from "@/threads-content-ops/lib/shortsAnalysis";
import {
  YouTubeSearchError,
  fetchShortContext,
  searchYoutubeShorts,
  type ShortVideo,
  type ShortsOrder,
} from "@/threads-content-ops/lib/youtubeShorts";
import {
  buildProductDetailUrl,
  createCoupangDeeplink,
  getCoupangBestCategory,
  getCoupangGoldbox,
  getCoupangPl,
  isCoupangShortUrl,
  searchCoupangProducts,
  type CoupangProduct,
} from "@/threads-content-ops/lib/affiliate-clients/coupangApi";
import {
  COUPANG_CATEGORY_OPTIONS,
  hasCoupangSearchSource,
  normalizeCoupangMultiSearch,
  splitCoupangKeywords,
} from "@/threads-content-ops/lib/coupang/catalog";
import {
  coupangSourceKeyOf,
  selectCoupangProductCandidates,
  toCoupangCandidates,
  type CoupangCandidate,
} from "@/threads-content-ops/lib/coupang/productSelection";
import { COUPANG_LINK_MESSAGES, checkCoupangAffiliateLink, isCoupangImageUrl, readCoupangShare } from "@/threads-content-ops/lib/affiliate-clients/coupangLinks";
import { TOSS_PROXY_MISSING_MESSAGE, getBestSelling, getCategories, getCategoryBestSelling, getTodayDeals, isTossProxyConfigured, issueShareLink, type TossCategory, type TossProduct } from "@/threads-content-ops/lib/affiliate-clients/toss";
import { withYearRule } from "@/threads-content-ops/lib/yearRule";
import { ALIEXPRESS_IMAGE_WARNING, createAliexpressPromotionLink, findAliexpressImage, resolveAliexpressUrl } from "@/threads-content-ops/lib/affiliate-clients/aliexpress";
import { cropPhotoFromCoupangBanner } from "@/threads-content-ops/lib/affiliate-clients/coupangBanner";
import { downloadPhoto, isPhotoProvider, PhotoError, providerLabel, searchPhotos, type Photo } from "@/threads-content-ops/lib/photoSearch";

const PROGRAM_SLUG = "threads-content-ops";
const CREDENTIAL_PROVIDERS = new Set([
  "openai",
  "youtube_api_key",
  "perplexity",
  "gemini",
  "anthropic",
  "replicate",
  "coupang_access_key",
  "coupang_secret_key",
  "aliexpress_app_key",
  "aliexpress_app_secret",
  "aliexpress_tracking_id",
  "toss_access_key",
  "toss_secret_key",
  "toss_publisher_id",
  "threads_app_id",
  "threads_app_secret",
  "cronjob_org_api_key",
  "pixabay",
  "pexels",
]);

async function authorizedUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !(await checkProgramAccess(supabase, user.id, PROGRAM_SLUG)).allowed) {
    throw new Error("프로그램 이용 권한을 확인하지 못했습니다.");
  }
  return { supabase, user };
}

export async function saveMemberCredentials(input: {
  openaiKey?: string;
  youtubeApiKey?: string;
  perplexityKey?: string;
  geminiKey?: string;
  anthropicKey?: string;
  replicateKey?: string;
  coupangAccessKey?: string;
  coupangSecretKey?: string;
  aliexpressAppKey?: string;
  aliexpressAppSecret?: string;
  aliexpressTrackingId?: string;
  tossAccessKey?: string;
  tossSecretKey?: string;
  tossPublisherId?: string;
  threadsAppId?: string;
  threadsAppSecret?: string;
  cronjobOrgKey?: string;
  pixabayKey?: string;
  pexelsKey?: string;
}) {
  const { supabase, user } = await authorizedUser();
  const rows = [
    ["openai", input.openaiKey],
    ["youtube_api_key", input.youtubeApiKey],
    ["perplexity", input.perplexityKey],
    ["gemini", input.geminiKey],
    ["anthropic", input.anthropicKey],
    ["replicate", input.replicateKey],
    ["coupang_access_key", input.coupangAccessKey],
    ["coupang_secret_key", input.coupangSecretKey],
    ["aliexpress_app_key", input.aliexpressAppKey],
    ["aliexpress_app_secret", input.aliexpressAppSecret],
    ["aliexpress_tracking_id", input.aliexpressTrackingId],
    ["toss_access_key", input.tossAccessKey],
    ["toss_secret_key", input.tossSecretKey],
    ["toss_publisher_id", input.tossPublisherId],
    ["threads_app_id", input.threadsAppId],
    ["threads_app_secret", input.threadsAppSecret],
    ["cronjob_org_api_key", input.cronjobOrgKey],
    ["pixabay", input.pixabayKey],
    ["pexels", input.pexelsKey],
  ].filter(([, value]) => typeof value === "string" && value.trim()) as Array<[string, string]>;

  if (!rows.length) throw new Error("저장할 값을 입력해 주세요.");

  // cron-job.org 키를 바꾸면 예전 계정의 예약 실행 작업을 지우고, cron-job.org 방식 회원이면 남은 예약이 있을 때 새 계정에 다시 켠다(v2.08, 방식·일시정지 유지).
  const cronjobChanged = rows.some(([provider]) => provider === CRONJOB_PROVIDER);
  if (cronjobChanged) await removeMemberScheduler(createServiceClient(), user.id, { keepMode: true });
  const { error } = await supabase.from("user_api_keys").upsert(
    rows.map(([provider, api_key]) => ({ user_id: user.id, provider, api_key: api_key.trim() })),
    { onConflict: "user_id,provider" },
  );
  if (error) throw new Error("연동 정보를 저장하지 못했습니다.");
  if (cronjobChanged) {
    const service = createServiceClient();
    const { count } = await service.from("tco_posts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "scheduled");
    const key = await memberCronjobKey(service, user.id);
    if ((await memberSchedulerMode(service, user.id)) === "cronjob" && (count ?? 0) > 0 && key) await ensureMemberSchedulerRunning(service, user.id, key);
  }
  revalidatePath("/threads-content-ops");
}

export async function deleteMemberCredential(provider: string) {
  if (!CREDENTIAL_PROVIDERS.has(provider)) throw new Error("지원하지 않는 연동 정보입니다.");
  const { supabase, user } = await authorizedUser();
  // cron-job.org 키를 지우면 회원 예약 실행 작업·연결 정보도 함께 지운다(v2.07).
  if (provider === CRONJOB_PROVIDER) await removeMemberScheduler(createServiceClient(), user.id);
  const { error } = await supabase
    .from("user_api_keys")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", provider);
  if (error) throw new Error("연동 정보를 삭제하지 못했습니다.");
  revalidatePath("/threads-content-ops");
}

export async function disconnectThreadsAccount(accountId: string) {
  if (!accountId) throw new Error("연결 해제할 Threads 계정을 확인해 주세요.");
  const { supabase, user } = await authorizedUser();
  // v2.11: 해제할 계정의 Threads ID를 먼저 읽어 공용 행도 함께 지운다(남겨 두면 화면을 열 때 다시 가져와짐)
  const { data: target } = await supabase.from("tco_threads_accounts")
    .select("threads_user_id").eq("user_id", user.id).eq("id", accountId).maybeSingle();
  const { error } = await supabase
    .from("tco_threads_accounts")
    .delete()
    .eq("user_id", user.id)
    .eq("id", accountId);
  if (error) throw new Error("Threads 계정 연결을 해제하지 못했습니다.");
  if (target?.threads_user_id) await deleteSharedThreadsAccount(createServiceClient(), user.id, target.threads_user_id);
  revalidatePath("/threads-content-ops");
}

export async function saveOperationProfile(input: {
  accountId: string;
  topic: string;
  personality: string;
  tone: string;
  targetAudience: string;
  forbiddenTopics: string;
  forbiddenExpressions: string;
  dailyRatio: number;
  promotionalRatio: number;
  dailyPostTarget: number;
  commentCheckIntervalMinutes: number;
  operatingStart: string;
  operatingEnd: string;
  automationEnabled: boolean;
}) {
  const { supabase, user } = await authorizedUser();
  const accountId = input.accountId.trim();
  if (!accountId) throw new Error("운영 정보를 저장할 Threads 계정을 선택해 주세요.");
  const numeric = [input.dailyRatio, input.promotionalRatio, input.dailyPostTarget, input.commentCheckIntervalMinutes];
  if (numeric.some((value) => !Number.isInteger(value))) throw new Error("운영 비율과 목표값은 정수로 입력해 주세요.");
  if (input.dailyRatio < 0 || input.dailyRatio > 100 || input.promotionalRatio < 0 || input.promotionalRatio > 100 || input.dailyPostTarget < 0 || input.dailyPostTarget > 50 || input.commentCheckIntervalMinutes < 5 || input.commentCheckIntervalMinutes > 1440) {
    throw new Error("운영 비율(0~100), 하루 게시 목표(0~50), 댓글 확인 주기(5~1,440분)를 확인해 주세요.");
  }
  const textFields = [input.topic, input.personality, input.tone, input.targetAudience, input.forbiddenTopics, input.forbiddenExpressions];
  if (textFields.some((value) => value.length > 2_000)) throw new Error("운영 정보 항목은 각각 2,000자 이내로 입력해 주세요.");
  if ((input.operatingStart && !/^\d{2}:\d{2}$/.test(input.operatingStart)) || (input.operatingEnd && !/^\d{2}:\d{2}$/.test(input.operatingEnd))) {
    throw new Error("운영 시간 형식을 확인해 주세요.");
  }

  const { data: account } = await supabase.from("tco_threads_accounts")
    .select("id")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!account) throw new Error("내가 연결한 Threads 계정을 찾지 못했습니다.");

  const { error } = await supabase.from("tco_operation_profiles").upsert({
    user_id: user.id,
    account_id: accountId,
    topic: input.topic.trim(),
    personality: input.personality.trim(),
    tone: input.tone.trim(),
    target_audience: input.targetAudience.trim(),
    forbidden_topics: input.forbiddenTopics.trim(),
    forbidden_expressions: input.forbiddenExpressions.trim(),
    daily_ratio: input.dailyRatio,
    promotional_ratio: input.promotionalRatio,
    daily_post_target: input.dailyPostTarget,
    comment_check_interval_minutes: input.commentCheckIntervalMinutes,
    operating_start: input.operatingStart || null,
    operating_end: input.operatingEnd || null,
    automation_enabled: input.automationEnabled,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,account_id" });
  if (error) throw new Error("계정별 운영 정보를 저장하지 못했습니다.");
  revalidatePath("/threads-content-ops");
}

export async function startThreadsOAuth() {
  const { supabase, user } = await authorizedUser();
  const { data, error } = await supabase
    .from("user_api_keys")
    .select("provider, api_key")
    .eq("user_id", user.id)
    .in("provider", ["threads_app_id", "threads_app_secret"]);
  if (error) throw new Error("연동 정보를 불러오지 못했습니다.");

  const appId = data?.find((row) => row.provider === "threads_app_id")?.api_key;
  const secret = data?.find((row) => row.provider === "threads_app_secret")?.api_key;
  if (!appId || !secret) throw new Error("Threads 앱 ID와 앱 시크릿을 먼저 저장해 주세요.");

  const state = crypto.randomUUID();
  const cookieStore = await cookies();
  cookieStore.set("tco_threads_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/threads-content-ops/callback",
    maxAge: 60 * 10,
    // 화면(threads-content-ops.buylife.xyz)과 Meta 콜백(www.buylife.xyz, 메인 사이트가 이 앱으로 전달)의 주소가 달라 .buylife.xyz로 공유한다.
    domain: cookieDomainForHost(headers().get("x-forwarded-host") ?? headers().get("host")),
  });

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: THREADS_CONTENT_OPS_CALLBACK_URI,
    scope: "threads_basic,threads_content_publish",
    response_type: "code",
    state,
  });
  return { authorizeUrl: `https://threads.net/oauth/authorize?${params.toString()}` };
}

async function generateAndSaveDraftInternal(input: { accountId: string; topic: string }) {
  const topic = input.topic.trim();
  if (!input.accountId || !topic || topic.length > 1_200) {
    throw new Error("연결 계정과 1~1,200자 주제를 확인해 주세요.");
  }

  const { supabase, user } = await authorizedUser();
  const { data: account } = await supabase
    .from("tco_threads_accounts")
    .select("id")
    .eq("id", input.accountId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!account) throw new Error("연결된 Threads 계정을 찾지 못했습니다.");

  const apiKey = await resolveApiKey(supabase, user.id, "openai");
  if (!apiKey) throw new Error("초안 생성 전 본인의 OpenAI API 키를 저장해 주세요.");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      input: [
        { role: "developer", content: withYearRule("Write one Korean Threads draft. Be concise, natural, and useful. Do not invent personal experiences or facts. Return only the post body, without a title, labels, hashtags, or quotation marks.") },
        { role: "user", content: topic },
      ],
      max_output_tokens: 700,
    }),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as { output_text?: unknown; output?: Array<{ content?: Array<{ type?: string; text?: string }> }>; error?: { message?: string; code?: string } } | null;
  const fallbackText = payload?.output?.flatMap((item) => item.content ?? []).filter((part) => part.type === "output_text").map((part) => part.text ?? "").join("").trim();
  const body = typeof payload?.output_text === "string" ? payload.output_text.trim() : fallbackText ?? "";
  if (!response.ok || !body || body.length > 5_000) {
    if (response.status === 401 || response.status === 403) throw new Error("OpenAI API 키 또는 해당 모델 사용 권한을 확인해 주세요.");
    if (response.status === 429) throw new Error("OpenAI API 할당량 또는 분당 요청 한도에 도달했습니다. OpenAI 결제·사용 한도 후 다시 시도해 주세요.");
    if (!response.ok) throw new Error("OpenAI가 초안 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    throw new Error("OpenAI 응답에서 초안 본문을 읽지 못했습니다. 같은 요청을 한 번 더 시도해 주세요.");
  }

  const { error } = await supabase.from("tco_posts").insert({
    user_id: user.id,
    account_id: account.id,
    body,
    status: "draft",
  });
  if (error) throw new Error("생성한 초안을 저장하지 못했습니다.");
  revalidatePath("/threads-content-ops");
}

// Server Actions render an error boundary for expected provider failures when
// they throw. Return a user-safe result instead, while keeping unexpected
// failures contained on the server.
export async function generateAndSaveDraft(input: { accountId: string; topic: string }) {
  try {
    await generateAndSaveDraftInternal(input);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "초안을 생성하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
}

export async function saveDraft(input: { draftId: string; body: string; media?: PostMedia[] }) {
  const body = input.body.trim();
  if (!input.draftId || !body || body.length > 5_000) throw new Error("초안은 1~5,000자로 입력해 주세요.");
  const { supabase, user } = await authorizedUser();
  // v2.18: 보관함 초안 수정에서 사진을 넣고 뺄 수 있다. media를 보낸 때만 바꾸고, 본인 폴더 파일만 받는다.
  const media = input.media === undefined ? undefined : sanitizeMedia(user.id, input.media);
  const { data, error } = await supabase.from("tco_posts")
    .update({ body, ...(media ? { media } : {}), updated_at: new Date().toISOString() })
    .eq("id", input.draftId)
    .eq("user_id", user.id)
    .eq("status", "draft").select("id").maybeSingle();
  if (error || !data) throw new Error("저장할 수 있는 초안을 찾지 못했습니다. 상태가 변경됐는지 확인해 주세요.");
  revalidatePath("/threads-content-ops");
}

export async function publishDraft(draftId: string) {
  const { supabase, user } = await authorizedUser();
  const { data: draft } = await supabase.from("tco_posts")
    .select("id, body, account_id, media")
    .eq("id", draftId).eq("user_id", user.id).eq("status", "draft").maybeSingle();
  if (!draft) throw new Error("발행할 초안을 찾지 못했습니다.");
  if (!draft.body.trim() || draft.body.trim().length > 500) throw new Error("Threads에 올릴 본문은 1~500자로 수정해 주세요.");
  const { data: account } = await supabase.from("tco_threads_accounts")
    .select("id, threads_user_id, access_token, token_expires_at")
    .eq("id", draft.account_id).eq("user_id", user.id).maybeSingle();
  if (!account) throw new Error("연결된 Threads 계정을 찾지 못했습니다.");
  if (account.token_expires_at && new Date(account.token_expires_at) <= new Date()) throw new Error("Threads 연결 토큰이 만료되었습니다. 계정을 다시 연결해 주세요.");

  // 현재 상태와 본문이 그대로인 초안만 가져간다. 동시 요청·예약 전환·수정 중에는 중복으로 게시하지 않는다.
  const { data: claimed, error: claimError } = await supabase.from("tco_posts")
    .update({ status: "publishing", scheduled_at: null, error_message: null, updated_at: new Date().toISOString() })
    .eq("id", draft.id).eq("user_id", user.id).eq("status", "draft").eq("body", draft.body)
    .select("id").maybeSingle();
  if (claimError || !claimed) throw new Error("이미 발행 중이거나 초안이 변경되었습니다. 새로고침 후 상태를 확인해 주세요.");
  let permalink: string | null = null;
  let posted = false;
  try {
    const media = sanitizeMedia(user.id, draft.media);
    for (const item of media) {
      if (item.type === "IMAGE" && item.size && item.size > MAX_IMAGE_BYTES) throw new Error("8MB를 넘는 이미지는 Threads에 올릴 수 없습니다. 더 작은 이미지로 바꿔 주세요.");
      if (item.type === "VIDEO" && item.size && item.size > MAX_VIDEO_BYTES) throw new Error("1GB를 넘는 영상은 Threads에 올릴 수 없습니다.");
    }
    const published = await publishToThreads({ threadsUserId: account.threads_user_id, accessToken: account.access_token, text: draft.body, media });
    posted = true;
    const { data: saved, error } = await supabase.from("tco_posts")
      .update({ status: "published", published_at: new Date().toISOString(), threads_post_id: published.id, permalink: published.permalink, error_message: null, updated_at: new Date().toISOString() })
      .eq("id", draft.id).eq("user_id", user.id).eq("status", "publishing").select("id").maybeSingle();
    if (error || !saved) throw new Error("Threads에는 포스팅됐지만 완료 기록을 저장하지 못했습니다. 중복 발행하지 말고 Threads에서 게시 여부를 확인해 주세요.");
    permalink = published.permalink;
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "발행 중 알 수 없는 오류가 발생했습니다.";
    // 외부 게시 성공 후 DB 기록 실패는 재시도 가능한 failed로 되돌리지 않는다.
    await supabase.from("tco_posts").update({ status: posted ? "publishing" : "failed", error_message: message, updated_at: new Date().toISOString() })
      .eq("id", draft.id).eq("user_id", user.id).eq("status", "publishing");
    revalidatePath("/threads-content-ops");
    throw new Error(message);
  }
  revalidatePath("/threads-content-ops");
  return { permalink };
}

/** 보관함의 저장·즉시 발행·예약: 운영 환경에서도 오류 사유가 화면에 보이도록 결과 객체를 돌려준다. */
export async function runDraftAction(input: { draftId: string; intent: "save" | "publish" | "schedule" | "cancel" | "retry"; body?: string; scheduledAt?: string; media?: PostMedia[] }): Promise<{ ok: true; permalink?: string | null } | { ok: false; error: string }> {
  try {
    if (!UUID_RE.test(String(input.draftId))) throw new Error("작업할 콘텐츠를 확인해 주세요.");
    if (input.intent === "cancel") {
      await cancelScheduledDraft(input.draftId);
    } else if (input.intent === "retry") {
      await retryFailedDraft(input.draftId);
    } else if (input.intent === "save" || input.intent === "publish" || input.intent === "schedule") {
      if (typeof input.body !== "string") throw new Error("저장할 본문을 확인해 주세요.");
      if (input.intent !== "save" && (!input.body.trim() || input.body.trim().length > 500)) throw new Error("Threads에 올릴 본문은 1~500자로 수정해 주세요.");
      await saveDraft({ draftId: input.draftId, body: input.body, media: input.media });
      if (input.intent === "publish") return { ok: true, ...(await publishDraft(input.draftId)) };
      if (input.intent === "schedule") await scheduleDraft({ draftId: input.draftId, scheduledAt: input.scheduledAt ?? "" });
    } else {
      throw new Error("지원하지 않는 작업입니다.");
    }
    return { ok: true };
  } catch (error) {
    revalidatePath("/threads-content-ops");
    return { ok: false, error: error instanceof Error ? error.message : "작업을 완료하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
}

/**
 * The table already has a per-member scheduled queue.  Keep all queue changes
 * on the server so a browser cannot schedule or cancel another member's post.
 * An unattended worker will consume only these server-owned queue records;
 * the browser never gets authority to publish another member's content.
 */
export async function scheduleDraft(input: { draftId: string; scheduledAt: string }) {
  const scheduledAt = new Date(input.scheduledAt);
  const now = Date.now();
  if (!input.draftId || Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < now + 5 * 60_000) {
    throw new Error("예약 시간은 현재로부터 5분 이후로 지정해 주세요.");
  }
  if (scheduledAt.getTime() > now + 180 * 24 * 60 * 60_000) {
    throw new Error("예약은 180일 이내의 시간만 지정할 수 있습니다.");
  }

  const { supabase, user } = await authorizedUser();
  // v2.08: 회원이 고른 실행 방식 — Vercel(기본, 사이트 1분 호출) 또는 본인 cron-job.org(키 필요, 작업 자동 켜기).
  const service = createServiceClient();
  const mode = await memberSchedulerMode(service, user.id);
  const cronjobKey = mode === "cronjob" ? await memberCronjobKey(service, user.id) : null;
  if (mode === "cronjob" && !cronjobKey) {
    throw new Error("「내 cron-job.org」 방식은 API 키가 필요합니다. API키등록·플랫폼연동 → ⏰ 예약 발행에서 키를 등록하거나 「AIMaster 기본(Vercel)」을 선택해 주세요.");
  }
  if (mode === "vercel" && !platformSchedulerEnabled()) {
    throw new Error("이 사이트는 Vercel 예약 호출이 꺼져 있습니다. API키등록·플랫폼연동 → ⏰ 예약 발행에서 「내 cron-job.org」를 선택하고 키를 등록해 주세요. 「지금 발행」은 그대로 됩니다.");
  }
  const { data, error } = await supabase.from("tco_posts")
    .update({ status: "scheduled", scheduled_at: scheduledAt.toISOString(), error_message: null })
    .eq("id", input.draftId)
    .eq("user_id", user.id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("예약할 수 있는 초안을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
  if (cronjobKey) {
    try {
      await ensureMemberSchedulerRunning(service, user.id, cronjobKey);
    } catch (caught) {
      // 실행 작업을 켜지 못하면 예약을 되돌려, "예약됐는데 안 올라가는" 상태를 만들지 않는다.
      await supabase.from("tco_posts").update({ status: "draft", scheduled_at: null }).eq("id", input.draftId).eq("user_id", user.id).eq("status", "scheduled");
      throw new Error(`예약 실행 작업을 켜지 못해 예약을 취소했습니다. ${caught instanceof Error ? caught.message : ""}`.trim());
    }
  }
  revalidatePath("/threads-content-ops");
}

/**
 * 콘텐츠 생성 화면의 "게시방식 결정" 영역용 (v1.85): 방금 저장한 초안을 바로 발행하거나 예약한다.
 * 같은 규칙(publishDraft·scheduleDraft)을 그대로 쓰되, 화면이 오류 문구를 볼 수 있게 결과 객체로 돌려준다.
 * 발행에 실패해 '발행 실패'가 된 글은 회원이 다시 누른 것이므로 보관함의 "재시도"와 같이 초안으로 되돌린 뒤 다시 발행한다.
 */
export async function publishSavedDraft(draftId: string): Promise<{ ok: true; permalink: string | null } | { ok: false; error: string }> {
  try {
    if (!UUID_RE.test(String(draftId))) throw new Error("발행할 글을 확인해 주세요.");
    const { supabase, user } = await authorizedUser();
    await supabase.from("tco_posts").update({ status: "draft", scheduled_at: null })
      .eq("id", draftId).eq("user_id", user.id).eq("status", "failed");
    const result = await publishDraft(draftId);
    return { ok: true, permalink: result?.permalink ?? null };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "발행하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
}

export async function scheduleSavedDraft(input: { draftId: string; scheduledAt: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!UUID_RE.test(String(input.draftId))) throw new Error("예약할 글을 확인해 주세요.");
    await scheduleDraft(input);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "예약하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
}

export async function cancelScheduledDraft(draftId: string) {
  const { supabase, user } = await authorizedUser();
  const { data, error } = await supabase.from("tco_posts")
    .update({ status: "draft", scheduled_at: null })
    .eq("id", draftId)
    .eq("user_id", user.id)
    .eq("status", "scheduled")
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("취소할 예약을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
  revalidatePath("/threads-content-ops");
}

export async function retryFailedDraft(draftId: string) {
  const { supabase, user } = await authorizedUser();
  const { data, error } = await supabase.from("tco_posts")
    .update({ status: "draft", scheduled_at: null, error_message: null })
    .eq("id", draftId)
    .eq("user_id", user.id)
    .eq("status", "failed")
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("재시도할 실패 기록을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
  revalidatePath("/threads-content-ops");
}

function parseYouTubeVideoId(rawUrl: string) {
  try {
    const url = new URL(rawUrl.trim());
    if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (url.hostname.endsWith("youtube.com")) {
      if (url.pathname === "/watch") return url.searchParams.get("v");
      const [kind, id] = url.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live"].includes(kind)) return id ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

export async function loadYouTubeSource(rawUrl: string) {
  const videoId = parseYouTubeVideoId(rawUrl);
  if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
    throw new Error("YouTube 동영상 주소를 확인해 주세요.");
  }

  const { supabase, user } = await authorizedUser();
  const apiKey = await resolveApiKey(supabase, user.id, "youtube_api_key");
  if (!apiKey) throw new Error("YouTube 소재를 가져오려면 본인의 YouTube Data API 키를 먼저 등록해 주세요.");

  const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({
    part: "snippet",
    id: videoId,
    key: apiKey,
  })}`, { cache: "no-store" });
  const payload = await response.json().catch(() => null) as {
    items?: Array<{ snippet?: { title?: string; description?: string; channelTitle?: string; publishedAt?: string } }>;
  } | null;
  const snippet = payload?.items?.[0]?.snippet;
  if (!response.ok || !snippet?.title) {
    throw new Error(response.status === 403 ? "YouTube API 키 또는 할당량을 확인해 주세요." : "동영상 정보를 찾지 못했습니다. 공개된 동영상 주소인지 확인해 주세요.");
  }

  const description = (snippet.description ?? "").replace(/\s+/g, " ").trim().slice(0, 3_000);
  return {
    title: snippet.title.slice(0, 300),
    channelTitle: (snippet.channelTitle ?? "").slice(0, 200),
    publishedAt: snippet.publishedAt ?? null,
    sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
    prompt: [
      "다음 YouTube 영상의 공개 메타데이터를 바탕으로, 사실을 과장하거나 영상에 없는 경험을 지어내지 않는 한국어 Threads 초안을 작성해 주세요.",
      `영상 제목: ${snippet.title}`,
      snippet.channelTitle ? `채널: ${snippet.channelTitle}` : "",
      description ? `영상 설명: ${description}` : "",
      `출처 링크: https://www.youtube.com/watch?v=${videoId}`,
    ].filter(Boolean).join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 콘텐츠 소스 큐 (v1.28) — 회원이 직접 등록한 포스팅 상품(쿠팡·네이버 브랜드 커넥트). 블로그 등록은 v1.32에서 제거(주인님 지시).
// 이 단계에서는 외부 수집/크롤링을 하지 않고, 회원이 입력한 값만 본인 계정에 저장한다.
// 예상된 오류는 throw하지 않고 결과 객체로 돌려준다(운영 서버에서 Server Action의 throw 메시지가 가려지기 때문).
// ---------------------------------------------------------------------------
const SOURCE_TYPES = ["coupang", "naver_brand_connect"];
const SOURCE_STATUSES = ["ready", "used", "archived"];
const MAX_SOURCES_PER_USER = 200;

type SourceResult = { ok: true } | { ok: false; error: string };

function normalizeSourceUrl(raw: string): string {
  const text = raw.trim();
  if (!text || text.length > 2_000) throw new Error("링크는 1~2,000자로 입력해 주세요.");
  let url: URL;
  try { url = new URL(text); } catch { throw new Error("링크 형식을 확인해 주세요. https://로 시작하는 전체 주소를 입력해야 합니다."); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("http 또는 https 링크만 등록할 수 있습니다.");
  if (url.username || url.password) throw new Error("로그인 정보가 포함된 링크는 등록할 수 없습니다.");
  return url.href;
}

function checkSourceText(title: string, summary: string) {
  if (!title.trim() || title.trim().length > 200) throw new Error("제목은 1~200자로 입력해 주세요.");
  if (summary.length > 1_000) throw new Error("메모는 1,000자 이내로 입력해 주세요.");
}

function sourceFailure(error: unknown, fallback: string): { ok: false; error: string } {
  return { ok: false, error: error instanceof Error ? error.message : fallback };
}

/** 쿠팡 소스는 수수료가 잡히는 제휴 추적 링크만 허용한다(일반 쇼핑 주소는 수수료 0). */
function assertCoupangAffiliateUrl(url: string) {
  const check = checkCoupangAffiliateLink(url);
  if (!check.ok) throw new Error(COUPANG_LINK_MESSAGES[check.reason]);
}

/** 계정 소유 확인 → 개수 제한 → 중복 확인 → 저장. 직접 등록과 쿠팡 검색 결과 저장이 함께 쓴다. */
async function insertContentSource(
  supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"],
  userId: string,
  input: { accountId: string; sourceType: string; title: string; sourceUrl: string; summary: string; metadata?: Record<string, unknown> },
  prepareMetadata?: () => Promise<Record<string, unknown>>,
) {
  const { data: account } = await supabase.from("tco_threads_accounts")
    .select("id").eq("id", input.accountId).eq("user_id", userId).maybeSingle();
  if (!account) throw new Error("내가 연결한 Threads 계정을 찾지 못했습니다.");

  const { count } = await supabase.from("tco_content_sources")
    .select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) >= MAX_SOURCES_PER_USER) throw new Error(`소스는 최대 ${MAX_SOURCES_PER_USER}건까지 등록할 수 있습니다. 사용한 소스를 삭제해 주세요.`);

  const { data: duplicate } = await supabase.from("tco_content_sources")
    .select("id").eq("user_id", userId).eq("account_id", account.id).eq("source_url", input.sourceUrl).maybeSingle();
  if (duplicate) throw new Error("이 계정에 이미 같은 링크가 등록되어 있습니다.");

  const { error } = await supabase.from("tco_content_sources").insert({
    user_id: userId,
    account_id: account.id,
    source_type: input.sourceType,
    title: input.title.trim(),
    source_url: input.sourceUrl,
    summary: input.summary.trim(),
    metadata: prepareMetadata ? await prepareMetadata() : input.metadata ?? {},
    status: "ready",
  });
  if (error) throw new Error("소스를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
}

/** Preview only: no key, affiliate click, storage write or product registration. */
export async function previewCoupangShare(text: string): Promise<
  { ok: true; url: string; name?: string; imageUrl?: string; warning?: string } | { ok: false; error: string }
> {
  try {
    await authorizedUser();
    const parsed = readCoupangShare(text);
    let imageUrl = parsed.imageUrl;
    let warning: string | undefined;
    if (parsed.bannerUrl) {
      try {
        const bytes = await cropPhotoFromCoupangBanner(parsed.bannerUrl);
        if (bytes) imageUrl = `data:image/jpeg;base64,${bytes.toString("base64")}`;
        else warning = "상품 사진을 만들지 못했습니다. 상품명·링크는 등록할 수 있습니다.";
      } catch { warning = "상품 사진을 가져오지 못했습니다. 상품명·링크는 등록할 수 있습니다."; }
    }
    return { ok: true, url: parsed.url, name: parsed.name, imageUrl, warning };
  } catch (error) { return sourceFailure(error, "붙여넣은 코드를 확인하지 못했습니다."); }
}

/** API-free registration: parse the original code again, never trust client image metadata. */
export async function registerCoupangManualSource(input: {
  accountId: string; title: string; shareCode: string; summary: string;
}): Promise<{ ok: true; warning?: string } | { ok: false; error: string }> {
  let uploadedPath: string | undefined;
  let db: Awaited<ReturnType<typeof authorizedUser>>["supabase"] | undefined;
  try {
    const { supabase, user } = await authorizedUser();
    db = supabase;
    const parsed = readCoupangShare(input.shareCode);
    const title = input.title.trim() || parsed.name || "";
    checkSourceText(title, input.summary);
    let warning: string | undefined;
    await insertContentSource(supabase, user.id, {
      accountId: input.accountId, sourceType: "coupang", title,
      sourceUrl: normalizeSourceUrl(parsed.url), summary: input.summary,
    }, async () => {
      let imageUrl = parsed.imageUrl;
      if (parsed.bannerUrl) {
        try {
          const photo = await cropPhotoFromCoupangBanner(parsed.bannerUrl);
          if (!photo) throw new Error("상품 배너 형식을 확인할 수 없습니다.");
          const imagePath = `${memberMediaFolder(user.id, "up")}/coupang-${crypto.randomUUID()}.jpg`;
          const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(imagePath, photo, { contentType: "image/jpeg", upsert: false });
          if (error) throw error;
          uploadedPath = imagePath;
          imageUrl = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(imagePath).data.publicUrl;
        } catch { warning = "상품은 등록했지만 사진을 가져오지 못했습니다. 상품명·제휴 링크는 저장됐습니다."; }
      }
      return { via: "coupang_manual", imageUrl: imageUrl ?? null, savedAt: new Date().toISOString() };
    });
    revalidatePath("/threads-content-ops");
    return { ok: true, warning };
  } catch (error) {
    if (uploadedPath && db) {
      // v2.20: 서버가 이 회원 폴더에 직접 만든 경로만 서버 키로 지운다(새 버킷엔 회원 조회 정책이 없어 회원 세션 삭제는 0개로 끝남).
      try { await createServiceClient().storage.from(MEDIA_BUCKET).remove([uploadedPath]); } catch { /* Own temporary upload only. */ }
    }
    return sourceFailure(error, "상품을 등록하지 못했습니다.");
  }
}

export async function createContentSource(input: {
  accountId: string;
  sourceType: string;
  title: string;
  sourceUrl: string;
  summary: string;
}): Promise<SourceResult> {
  try {
    if (!SOURCE_TYPES.includes(input.sourceType)) throw new Error("지원하지 않는 소스 종류입니다.");
    checkSourceText(input.title, input.summary);
    let sourceUrl = normalizeSourceUrl(input.sourceUrl);
    const { supabase, user } = await authorizedUser();

    if (input.sourceType === "coupang") {
      // 이미 link.coupang.com/a/... 단축 링크가 아니면, 본인 쿠팡 키로 단축 링크 자동 생성 시도
      if (!isCoupangShortUrl(sourceUrl)) {
        try {
          const accessKey = await resolveApiKey(supabase, user.id, "coupang_access_key");
          const secretKey = await resolveApiKey(supabase, user.id, "coupang_secret_key");
          if (accessKey && secretKey) {
            const deeplinks = await createCoupangDeeplink([sourceUrl], { accessKey, secretKey });
            if (deeplinks[0] && isCoupangShortUrl(deeplinks[0])) {
              sourceUrl = deeplinks[0];
            }
          }
        } catch {
          // 키 미등록이거나 변환 실패 시 아래 검사에서 정상 처리 또는 안내
        }
      }
      assertCoupangAffiliateUrl(sourceUrl);
    }

    await insertContentSource(supabase, user.id, { ...input, sourceUrl });
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "소스를 등록하지 못했습니다.");
  }
}

export async function updateContentSource(input: {
  id: string;
  title: string;
  sourceUrl: string;
  summary: string;
}): Promise<SourceResult> {
  try {
    checkSourceText(input.title, input.summary);
    const sourceUrl = normalizeSourceUrl(input.sourceUrl);
    const { supabase, user } = await authorizedUser();

    const { data: current } = await supabase.from("tco_content_sources")
      .select("id, account_id, source_type").eq("id", input.id).eq("user_id", user.id).maybeSingle();
    if (!current) throw new Error("수정할 소스를 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    if (current.source_type === "coupang") assertCoupangAffiliateUrl(sourceUrl);

    const { data: duplicate } = await supabase.from("tco_content_sources")
      .select("id").eq("user_id", user.id).eq("account_id", current.account_id).eq("source_url", sourceUrl).neq("id", current.id).maybeSingle();
    if (duplicate) throw new Error("이 계정에 이미 같은 링크가 등록되어 있습니다.");

    const { error } = await supabase.from("tco_content_sources")
      .update({ title: input.title.trim(), source_url: sourceUrl, summary: input.summary.trim(), updated_at: new Date().toISOString() })
      .eq("id", current.id).eq("user_id", user.id);
    if (error) throw new Error("소스를 수정하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "소스를 수정하지 못했습니다.");
  }
}

export async function setContentSourceStatus(input: { id: string; status: string }): Promise<SourceResult> {
  try {
    if (!SOURCE_STATUSES.includes(input.status)) throw new Error("지원하지 않는 상태입니다.");
    const { supabase, user } = await authorizedUser();
    const { data, error } = await supabase.from("tco_content_sources")
      .update({ status: input.status, error_message: null, updated_at: new Date().toISOString() })
      .eq("id", input.id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) throw new Error("상태를 바꿀 소스를 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "상태를 바꾸지 못했습니다.");
  }
}

export async function deleteContentSource(id: string): Promise<SourceResult> {
  try {
    const { supabase, user } = await authorizedUser();
    const { data, error } = await supabase.from("tco_content_sources")
      .delete().eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) throw new Error("삭제할 소스를 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "소스를 삭제하지 못했습니다.");
  }
}

// ---------------------------------------------------------------------------
// 쿠팡 파트너스 검색 → 소스 저장 (v1.30)
// 회원 본인의 Access/Secret Key(user_api_keys)로만 검색하고, 검색 결과는 저장하지 않는다.
// 회원이 고른 상품만 소스 큐에 저장한다. 키가 없거나 실패하면 안내만 돌려주며 예시 상품은 만들지 않는다.
// ---------------------------------------------------------------------------
type CoupangSearchResult =
  | { ok: true; products: CoupangProduct[] }
  | { ok: false; error: string; needKeys?: boolean };

export async function searchCoupangForSources(keyword: string): Promise<CoupangSearchResult> {
  try {
    const query = keyword.trim();
    if (!query || query.length > 100) throw new Error("검색어는 1~100자로 입력해 주세요.");
    const { supabase, user } = await authorizedUser();
    const [accessKey, secretKey] = await Promise.all([
      resolveApiKey(supabase, user.id, "coupang_access_key"),
      resolveApiKey(supabase, user.id, "coupang_secret_key"),
    ]);
    if (!accessKey || !secretKey) {
      return { ok: false, needKeys: true, error: "쿠팡 파트너스 Access Key와 Secret Key를 먼저 등록해 주세요. API키등록·플랫폼연동에서 본인 키를 저장하면 검색할 수 있습니다." };
    }
    const products = await searchCoupangProducts(query, { accessKey, secretKey, limit: 10 });
    return { ok: true, products };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "쿠팡 상품을 검색하지 못했습니다." };
  }
}

export type CoupangMultiSearchResult =
  | { ok: true; products: CoupangCandidate[]; warnings: string[] }
  | { ok: false; error: string; needKeys?: boolean };

const COUPANG_EXCLUDE_PAGE_SIZE = 1000;
const COUPANG_EXCLUDE_MAX_ROWS = 20_000;
const COUPANG_EXCLUDE_MAX_REQUESTS = 200;

async function loadRegisteredCoupangSourceKeys(
  supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"],
  userId: string,
  accountId: string,
  pageSize = COUPANG_EXCLUDE_PAGE_SIZE,
  maxRows = COUPANG_EXCLUDE_MAX_ROWS,
  maxRequests = COUPANG_EXCLUDE_MAX_REQUESTS,
): Promise<{ ok: true; keys: Set<string>; scanned: number } | { ok: false; error: string }> {
  const cleanAccountId = String(accountId ?? "").trim();
  if (!cleanAccountId) {
    return { ok: false, error: "운영할 Threads 계정을 먼저 선택해 주세요." };
  }
  const { data: account, error: accountError } = await supabase
    .from("tco_threads_accounts")
    .select("id")
    .eq("id", cleanAccountId)
    .eq("user_id", userId)
    .maybeSingle();
  if (accountError) {
    return { ok: false, error: "선택한 Threads 계정을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
  if (!account) {
    return { ok: false, error: "내가 연결한 Threads 계정을 찾지 못했습니다." };
  }

  const keys = new Set<string>();
  let scanned = 0;
  let lastId: string | null = null;

  // 불변 PK(id) 오름차순 키셋 커서 + 빈 페이지 종료:
  // PostgREST max-rows가 pageSize보다 작거나 페이지 사이에 앞쪽 행이 삭제되어도 경계 누락 0.
  for (let req = 0; req < maxRequests; req++) {
    let query = supabase
      .from("tco_content_sources")
      .select("id, source_url, metadata")
      .eq("user_id", userId)
      .eq("account_id", account.id)
      .eq("source_type", "coupang")
      .order("id", { ascending: true })
      .limit(pageSize);
    if (lastId !== null) {
      query = query.gt("id", lastId);
    }
    const { data, error } = await query;
    if (error) {
      return { ok: false, error: "등록된 쿠팡 상품 목록을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
    }
    const rows = Array.isArray(data) ? data : [];
    if (rows.length === 0) {
      return { ok: true, keys, scanned };
    }
    scanned += rows.length;
    if (scanned > maxRows) {
      return { ok: false, error: "등록된 쿠팡 상품이 너무 많아 전체 제외 목록을 확인하지 못했습니다. 관리자에게 문의해 주세요." };
    }
    for (const row of rows) {
      const key = coupangSourceKeyOf({
        source_url: typeof row.source_url === "string" ? row.source_url : null,
        metadata: row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : null,
      });
      if (key) keys.add(key);
    }
    const nextLastId = rows[rows.length - 1]?.id;
    if (typeof nextLastId !== "string" || !nextLastId || (lastId !== null && nextLastId <= lastId)) {
      return { ok: false, error: "등록된 쿠팡 상품 목록을 끝까지 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
    }
    lastId = nextLastId;
  }
  return { ok: false, error: "등록된 쿠팡 상품이 너무 많아 전체 제외 목록을 확인하지 못했습니다. 관리자에게 문의해 주세요." };
}

/** 쿠팡 다중 경로 검색(키워드·골드박스·카테고리 베스트·쿠팡 PL) — 회원 본인 키·계정 권한 검증, DB 저장 없음 */
export async function searchCoupangMultiSourceForSources(
  raw: Record<string, unknown>,
): Promise<CoupangMultiSearchResult> {
  try {
    const settings = normalizeCoupangMultiSearch(raw ?? {});
    const excludeSaved = raw?.excludeSaved === true;
    const accountId = typeof raw?.accountId === "string" ? raw.accountId.trim() : "";
    if (!hasCoupangSearchSource(settings)) {
      return { ok: false, error: "검색 경로(키워드·골드박스·카테고리 베스트·쿠팡 PL)를 하나 이상 선택해 주세요." };
    }
    const terms = splitCoupangKeywords(settings.keywords);
    if (
      settings.keywordSearchIncluded &&
      terms.length === 0 &&
      !settings.goldBoxIncluded &&
      !settings.categoryBestIncluded &&
      !settings.coupangPlIncluded
    ) {
      return { ok: false, error: "검색어를 입력해 주세요. 여러 개는 쉼표로 나눌 수 있습니다(최대 5개)." };
    }

    const { supabase, user } = await authorizedUser();
    let excluded = new Set<string>();
    if (excludeSaved) {
      const loaded = await loadRegisteredCoupangSourceKeys(supabase, user.id, accountId);
      if (!loaded.ok) return { ok: false, error: loaded.error };
      excluded = loaded.keys;
    }

    const [accessKey, secretKey] = await Promise.all([
      resolveApiKey(supabase, user.id, "coupang_access_key"),
      resolveApiKey(supabase, user.id, "coupang_secret_key"),
    ]);
    if (!accessKey || !secretKey) {
      return {
        ok: false,
        needKeys: true,
        error: "쿠팡 파트너스 Access Key와 Secret Key를 먼저 등록해 주세요. API키등록·플랫폼연동에서 본인 키를 저장하면 검색할 수 있습니다.",
      };
    }

    const auth = { accessKey, secretKey };
    const tasks: Array<{ label: string; run: () => Promise<CoupangCandidate[]> }> = [];

    if (settings.keywordSearchIncluded) {
      for (const kw of terms) {
        const query = settings.rocketFreshOnly ? `${kw} 로켓프레시` : kw;
        tasks.push({
          label: `키워드 「${kw}」`,
          run: async () => toCoupangCandidates(await searchCoupangProducts(query, { ...auth, limit: 10 }), "SEARCH"),
        });
      }
    }
    if (settings.goldBoxIncluded) {
      tasks.push({
        label: "골드박스",
        run: async () => toCoupangCandidates(await getCoupangGoldbox(auth), "GOLDBOX"),
      });
    }
    if (settings.categoryBestIncluded) {
      const catName = COUPANG_CATEGORY_OPTIONS.find(([id]) => id === settings.categoryId)?.[1] ?? settings.categoryId;
      tasks.push({
        label: `카테고리 베스트 「${catName}」`,
        run: async () => toCoupangCandidates(await getCoupangBestCategory(settings.categoryId, auth), "CATEGORY_BEST"),
      });
    }
    if (settings.coupangPlIncluded) {
      const brandId = settings.coupangPlBrandId === "ALL" ? undefined : settings.coupangPlBrandId;
      tasks.push({
        label: "쿠팡 PL",
        run: async () => toCoupangCandidates(await getCoupangPl(brandId, auth), "COUPANG_PL"),
      });
    }

    const settled = await Promise.allSettled(tasks.map((t) => t.run()));
    const rawCandidates: CoupangCandidate[] = [];
    const warnings: string[] = [];
    let succeededCount = 0;

    settled.forEach((result, i) => {
      if (result.status === "fulfilled") {
        succeededCount++;
        rawCandidates.push(...result.value);
      } else {
        const reason = result.reason instanceof Error ? result.reason.message : "응답을 받지 못했습니다.";
        warnings.push(`${tasks[i].label}: ${reason}`);
      }
    });

    if (succeededCount === 0 && warnings.length > 0) {
      return { ok: false, error: warnings[0] };
    }

    const selected = selectCoupangProductCandidates(rawCandidates, {
      keywords: terms,
      rocketOnly: settings.rocketOnly,
      rocketFreshOnly: settings.rocketFreshOnly,
      limit: 50,
      excludedSourceKeys: excluded,
    });

    return { ok: true, products: selected, warnings };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "쿠팡 상품을 검색하지 못했습니다." };
  }
}

export async function saveCoupangSearchResult(input: {
  accountId: string;
  product: CoupangProduct;
  summary: string;
}): Promise<SourceResult> {
  try {
    const product = input.product;
    const title = typeof product?.productName === "string" ? product.productName.trim().slice(0, 200) : "";
    if (!title) throw new Error("저장할 상품 정보를 확인해 주세요. 다시 검색해서 선택해 주세요.");
    if (input.summary.length > 1_000) throw new Error("메모는 1,000자 이내로 입력해 주세요.");

    const { supabase, user } = await authorizedUser();
    let sourceUrl = normalizeSourceUrl(String(product.productUrl ?? ""));

    // [쿠팡 공식 단축 링크(link.coupang.com/a/...) 자동 발급]
    // 검색 API의 기본 productUrl(link.coupang.com/re/...)은 220자로 길어 Threads 500자 제한을 많이 소모하므로,
    // 회원 쿠팡 키가 등록되어 있으면 딥링크 API를 자동 호출해 34자 단축 링크로 자동 변환하여 저장한다.
    try {
      const accessKey = await resolveApiKey(supabase, user.id, "coupang_access_key");
      const secretKey = await resolveApiKey(supabase, user.id, "coupang_secret_key");
      if (accessKey && secretKey) {
        const detailUrl = buildProductDetailUrl(product);
        if (detailUrl) {
          const deeplinks = await createCoupangDeeplink([detailUrl], { accessKey, secretKey });
          if (deeplinks[0] && isCoupangShortUrl(deeplinks[0])) {
            sourceUrl = deeplinks[0];
          }
        }
      }
    } catch (deeplinkError) {
      console.warn("쿠팡 단축 링크 자동 생성 건너뜀 (기본 검색 URL 사용):", deeplinkError);
    }

    assertCoupangAffiliateUrl(sourceUrl);

    const price = Number(product.productPrice);
    const productId = Number(product.productId);
    await insertContentSource(supabase, user.id, {
      accountId: input.accountId,
      sourceType: "coupang",
      title,
      sourceUrl,
      summary: input.summary,
      metadata: {
        via: "coupang_search",
        productId: Number.isFinite(productId) ? productId : null,
        price: Number.isFinite(price) && price >= 0 ? price : null,
        imageUrl: typeof product.productImage === "string" && isCoupangImageUrl(product.productImage) ? product.productImage : null,
        isRocket: Boolean(product.isRocket),
        isFreeShipping: Boolean(product.isFreeShipping),
        savedAt: new Date().toISOString(),
      },
    });
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "상품을 소스로 저장하지 못했습니다.");
  }
}

// ---------------------------------------------------------------------------
// 알리익스프레스 상품 등록 (v1.79) — threads-affiliate-poster의 등록 흐름을 이식.
// 상품 주소(단축 주소 포함)를 원본 주소로 확정 → 회원 본인 키로 제휴 링크 생성 → 썸네일 수집 후 소스로 저장한다.
// 이미지를 못 찾아도 상품은 저장하고 경고를 돌려준다(목록의 '이미지 다시 가져오기'로 재시도).
// ---------------------------------------------------------------------------
type AliexpressKeys = { appKey: string; appSecret: string; trackingId: string };

async function loadAliexpressKeys(supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"], userId: string): Promise<AliexpressKeys> {
  const [appKey, appSecret, trackingId] = await Promise.all([
    resolveApiKey(supabase, userId, "aliexpress_app_key"),
    resolveApiKey(supabase, userId, "aliexpress_app_secret"),
    resolveApiKey(supabase, userId, "aliexpress_tracking_id"),
  ]);
  if (!appKey || !appSecret || !trackingId) {
    throw new Error("알리익스프레스 App Key·App Secret·Tracking ID를 먼저 등록해 주세요. API키등록·플랫폼연동에서 본인 키를 저장하면 등록할 수 있습니다.");
  }
  return { appKey, appSecret, trackingId };
}

export async function registerAliexpressSource(input: { accountId: string; title: string; productUrl: string; summary: string }): Promise<{ ok: true; warning?: string } | { ok: false; error: string }> {
  try {
    checkSourceText(input.title, input.summary);
    const productUrl = normalizeSourceUrl(input.productUrl);
    const { supabase, user } = await authorizedUser();
    const keys = await loadAliexpressKeys(supabase, user.id);

    const resolvedUrl = await resolveAliexpressUrl(productUrl);
    const promotionLink = await createAliexpressPromotionLink(resolvedUrl, keys);
    if (!promotionLink) throw new Error("제휴 링크를 만들지 못했습니다. 알리익스프레스 상품 주소를 확인해 주세요.");
    const imageUrl = await findAliexpressImage([resolvedUrl, productUrl], keys);

    await insertContentSource(supabase, user.id, {
      accountId: input.accountId,
      sourceType: "aliexpress",
      title: input.title,
      sourceUrl: normalizeSourceUrl(promotionLink),
      summary: input.summary,
      metadata: { via: "aliexpress_url", originalUrl: productUrl, resolvedUrl, imageUrl, savedAt: new Date().toISOString() },
    });
    revalidatePath("/threads-content-ops");
    return imageUrl ? { ok: true } : { ok: true, warning: ALIEXPRESS_IMAGE_WARNING };
  } catch (error) {
    return sourceFailure(error, "알리익스프레스 상품을 등록하지 못했습니다.") as { ok: false; error: string };
  }
}

export async function refreshAliexpressSourceImage(id: string): Promise<SourceResult> {
  try {
    const { supabase, user } = await authorizedUser();
    const { data: source } = await supabase.from("tco_content_sources")
      .select("id, source_url, metadata").eq("id", id).eq("user_id", user.id).eq("source_type", "aliexpress").maybeSingle();
    if (!source) throw new Error("상품을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    const keys = await loadAliexpressKeys(supabase, user.id);

    const metadata = (source.metadata ?? {}) as Record<string, unknown>;
    const urls = [metadata.resolvedUrl, metadata.originalUrl, source.source_url].filter((value): value is string => typeof value === "string" && Boolean(value));
    const resolved = urls.length ? await resolveAliexpressUrl(urls[0]) : "";
    const imageUrl = await findAliexpressImage([resolved, ...urls].filter(Boolean), keys);
    if (!imageUrl) throw new Error("이번에도 이미지를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.");

    const { error } = await supabase.from("tco_content_sources")
      .update({ metadata: { ...metadata, imageUrl }, updated_at: new Date().toISOString() }).eq("id", source.id).eq("user_id", user.id);
    if (error) throw new Error("이미지를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "이미지를 다시 가져오지 못했습니다.");
  }
}

// ---------------------------------------------------------------------------
// 토스쇼핑 쉐어링크 상품 등록 (v1.80) — threads-affiliate-poster의 토스 등록 흐름을 이식.
// 토스는 키워드 검색이 없어 베스트·카테고리별·오늘의 특가 목록에서 상품을 고른다. 목록은 저장하지 않고,
// 회원이 '소스로 저장'을 누를 때만 쉐어링크(제휴 링크)를 발급한다(발급 한도를 아끼기 위해). 키는 본인 것만 쓴다.
// 고정 IP 프록시(FIXIE_URL)가 서버에 없으면 호출하지 않고 안내만 돌려준다.
// ---------------------------------------------------------------------------
async function loadTossAuth(supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"], userId: string) {
  if (!isTossProxyConfigured()) throw new Error(TOSS_PROXY_MISSING_MESSAGE);
  const [accessKey, secretKey, publisherId] = await Promise.all([
    resolveApiKey(supabase, userId, "toss_access_key"),
    resolveApiKey(supabase, userId, "toss_secret_key"),
    resolveApiKey(supabase, userId, "toss_publisher_id"),
  ]);
  if (!accessKey || !secretKey || !publisherId) {
    throw new Error("토스쇼핑 쉐어링크 Access Key·Secret Key·회원 연동 ID를 먼저 등록해 주세요. API키등록·플랫폼연동에서 본인 키를 저장하면 사용할 수 있습니다.");
  }
  return { accessKey, secretKey, publisherId };
}

export async function browseTossForSources(mode: "best" | "category" | "today", categoryId?: string): Promise<{ ok: true; products: TossProduct[] } | { ok: false; error: string }> {
  try {
    if (!["best", "category", "today"].includes(mode)) throw new Error("지원하지 않는 목록입니다.");
    const { supabase, user } = await authorizedUser();
    const auth = await loadTossAuth(supabase, user.id);
    if (mode === "best") return { ok: true, products: (await getBestSelling(auth)).products };
    if (mode === "today") return { ok: true, products: (await getTodayDeals(auth)).products };
    if (!categoryId || categoryId.length > 100) throw new Error("카테고리를 먼저 선택해 주세요.");
    return { ok: true, products: (await getCategoryBestSelling(auth, categoryId)).products };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "토스쇼핑 상품을 불러오지 못했습니다." };
  }
}

export async function fetchTossCategoriesForSources(): Promise<{ ok: true; categories: TossCategory[] } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await authorizedUser();
    const auth = await loadTossAuth(supabase, user.id);
    return { ok: true, categories: await getCategories(auth) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "토스쇼핑 카테고리를 불러오지 못했습니다." };
  }
}

export async function registerTossSource(input: { accountId: string; product: TossProduct; summary: string }): Promise<SourceResult> {
  try {
    const product = input.product;
    const title = typeof product?.productName === "string" ? product.productName.trim().slice(0, 200) : "";
    const tacaItemId = product?.tacaItemId != null && Number.isFinite(Number(product.tacaItemId)) ? Number(product.tacaItemId) : null;
    const tacaId = product?.tacaId != null && Number.isFinite(Number(product.tacaId)) ? Number(product.tacaId) : null;
    if (!title || (tacaItemId == null && tacaId == null)) throw new Error("상품 정보가 올바르지 않습니다. 목록에서 다시 선택해 주세요.");
    if (input.summary.length > 1_000) throw new Error("메모는 1,000자 이내로 입력해 주세요.");

    const { supabase, user } = await authorizedUser();
    const auth = await loadTossAuth(supabase, user.id);
    const link = await issueShareLink(auth, { tacaItemId, tacaId });

    const price = Number(product.price);
    await insertContentSource(supabase, user.id, {
      accountId: input.accountId,
      sourceType: "toss",
      title,
      sourceUrl: normalizeSourceUrl(link.shortUrl),
      summary: input.summary,
      metadata: {
        via: "toss_browse",
        tacaItemId,
        tacaId,
        originUrl: link.originUrl,
        price: Number.isFinite(price) && price >= 0 ? price : null,
        imageUrl: typeof product.imageUrl === "string" && product.imageUrl.startsWith("https://") ? product.imageUrl : null,
        savedAt: new Date().toISOString(),
      },
    });
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "토스쇼핑 상품을 저장하지 못했습니다.");
  }
}

// ---------------------------------------------------------------------------
// 떡상 콘텐츠 수집 = 글감 수집 (v1.34)
// `threads/`의 글감 수집(HTTP·Perplexity + AI 구조화)을 옮겼다. 회원 본인의 OpenAI/Perplexity 키만 쓰고,
// 원문 전체는 저장하지 않으며 AI가 정리한 후보(제목·본문·키워드)와 출처만 본인 계정에 저장한다.
// 예상된 오류는 throw하지 않고 결과 객체로 돌려준다.
// ---------------------------------------------------------------------------
const MAX_VIRAL_PER_USER = 300;
const VIRAL_STATUSES = ["ready", "used", "archived"];
const MAX_VIRAL_CATEGORIES = 30;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 내 카테고리 id만 통과시킨다(없음/미분류는 null). 남의 카테고리 id나 이상한 값은 오류. */
async function ownedViralCategoryId(supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"], userId: string, categoryId: string | null | undefined): Promise<string | null> {
  if (!categoryId) return null;
  if (!UUID_RE.test(categoryId)) throw new Error("카테고리가 올바르지 않습니다.");
  const { data } = await supabase.from("tco_viral_categories").select("id").eq("id", categoryId).eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("카테고리를 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
  return data.id;
}
type CollectResult =
  | { ok: true; count: number }
  | { ok: false; error: string; needKey?: "openai" | "perplexity"; code?: PerplexityErrorCode | "member_mismatch" };

async function saveViralDrafts(
  supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"],
  userId: string,
  method: "http" | "perplexity",
  sourceInput: string,
  drafts: ViralCandidateDraft[],
  categoryId?: string | null,
) {
  const category = await ownedViralCategoryId(supabase, userId, categoryId);
  const { count } = await supabase.from("tco_viral_candidates")
    .select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) + drafts.length > MAX_VIRAL_PER_USER) {
    throw new Error(`수집한 글감은 최대 ${MAX_VIRAL_PER_USER}건까지 보관할 수 있습니다. 사용한 글감을 삭제한 뒤 다시 수집해 주세요.`);
  }
  const now = Date.now();
  const { error } = await supabase.from("tco_viral_candidates").insert(drafts.map((draft, index) => ({
    user_id: userId,
    method,
    source_input: sourceInput.slice(0, 2_000),
    title: draft.title,
    content: draft.content,
    keywords: draft.keywords,
    category_id: category,
    created_at: new Date(now - index).toISOString(),
  })));
  if (error) throw new Error("수집한 글감을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
}

/** 방식 1: 주소 지정 — 글 1건이면 그 글로, 목록 페이지면 안의 글 중 무작위 5건으로 글감 후보를 만든다. */
export async function collectViralFromUrl(rawUrl: string, categoryId?: string | null): Promise<CollectResult> {
  try {
    const input = rawUrl.trim();
    if (!input || input.length > 2_000) throw new Error("주소를 1~2,000자로 입력해 주세요.");
    const { supabase, user } = await authorizedUser();
    const openaiKey = await resolveApiKey(supabase, user.id, "openai");
    if (!openaiKey) return { ok: false, needKey: "openai", error: "글감을 정리하려면 본인의 OpenAI API 키가 필요합니다. API키등록·플랫폼연동에서 등록해 주세요." };

    const listing = await fetchPublicHtml(rewriteToScrapableListingUrl(input));
    const links = extractArticleLinks(listing.html, listing.finalUrl);
    let rawText: string;
    let maxItems = 1;
    if (links.length >= 3) {
      const picked = pickRandom(links, 5);
      const articles = await Promise.all(picked.map(async (link) => {
        try { return { ...link, text: extractMainText((await fetchPublicHtml(link.url)).html, 2_500) }; } catch { return null; }
      }));
      const valid = articles.filter((article): article is { url: string; title: string; text: string } => Boolean(article && article.text.length > 100));
      if (!valid.length) throw new Error("목록의 게시글 내용을 가져오지 못했습니다. 개별 글 주소로 시도해 주세요.");
      rawText = valid.map((article, index) => `[${index + 1}] ${article.title}\n${article.text}\n출처: ${article.url}`).join("\n\n");
      maxItems = valid.length;
    } else {
      const text = extractMainText(listing.html);
      if (text.length < 100) throw new Error("페이지에서 읽을 수 있는 본문을 찾지 못했습니다. 로그인이 필요하거나 화면이 자바스크립트로 그려지는 페이지일 수 있습니다.");
      rawText = `${text}\n출처: ${listing.finalUrl}`;
    }
    const drafts = await structureCandidates({ rawText, maxItems, apiKey: openaiKey });
    await saveViralDrafts(supabase, user.id, "http", input, drafts, categoryId);
    revalidatePath("/threads-content-ops");
    return { ok: true, count: drafts.length };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "글감을 수집하지 못했습니다." };
  }
}

/** 방식 2: Perplexity — 시드 주제로 최근 72시간 화제 이슈를 찾아 글감 후보를 만든다. */
export async function collectViralFromPerplexity(
  rawTopic: string,
  categoryId?: string | null,
  request?: { expectedMember: string; setting?: unknown },
): Promise<CollectResult> {
  try {
    const topic = rawTopic.trim();
    if (!topic || topic.length > 200) throw new Error("주제를 1~200자로 입력해 주세요.");
    const { supabase, user } = await authorizedUser();
    if (request?.expectedMember !== user.id) {
      return { ok: false, error: MEMBER_MISMATCH_MESSAGE, code: "member_mismatch" };
    }
    const setting = validatePerplexitySetting(request.setting);
    if (!setting.ok) return { ok: false, error: setting.error, code: "setting" };
    const [perplexityKey, openaiKey] = await Promise.all([
      resolveApiKey(supabase, user.id, "perplexity"),
      resolveApiKey(supabase, user.id, "openai"),
    ]);
    if (!perplexityKey) return { ok: false, needKey: "perplexity", error: "화제 검색에는 본인의 Perplexity API 키(pplx-...)가 필요합니다. API키등록·플랫폼연동에서 등록해 주세요." };
    if (!openaiKey) return { ok: false, needKey: "openai", error: "글감을 정리하려면 본인의 OpenAI API 키가 필요합니다. API키등록·플랫폼연동에서 등록해 주세요." };

    const trendText = await searchPerplexityTrending(topic, perplexityKey, setting);
    const drafts = await structureCandidates({ rawText: trendText, maxItems: 5, apiKey: openaiKey });
    await saveViralDrafts(supabase, user.id, "perplexity", topic, drafts, categoryId);
    revalidatePath("/threads-content-ops");
    return { ok: true, count: drafts.length };
  } catch (error) {
    if (isPerplexityRequestError(error)) return { ok: false, error: error.message, code: error.code };
    return { ok: false, error: error instanceof Error ? error.message : "글감을 수집하지 못했습니다." };
  }
}

export async function setViralCandidateStatus(input: { id: string; status: string }): Promise<SourceResult> {
  try {
    if (!VIRAL_STATUSES.includes(input.status)) throw new Error("지원하지 않는 상태입니다.");
    const { supabase, user } = await authorizedUser();
    const { data, error } = await supabase.from("tco_viral_candidates")
      .update({ status: input.status, updated_at: new Date().toISOString() })
      .eq("id", input.id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) throw new Error("상태를 바꿀 글감을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "상태를 바꾸지 못했습니다.");
  }
}

export async function deleteViralCandidate(id: string): Promise<SourceResult> {
  try {
    const { supabase, user } = await authorizedUser();
    const { data, error } = await supabase.from("tco_viral_candidates")
      .delete().eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) throw new Error("삭제할 글감을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "글감을 삭제하지 못했습니다.");
  }
}

/**
 * 글감 일괄 삭제. 보관(archived) 상태의 글감은 어떤 경우에도 삭제하지 않는다(서버에서 강제).
 * ids를 주면 그 중 보관이 아닌 것만, "all_unarchived"면 본인 글감 중 보관이 아닌 전부를 지운다.
 */
export async function deleteViralCandidates(input: { ids: string[] | "all_unarchived" }): Promise<{ ok: true; deleted: number } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await authorizedUser();
    let query = supabase.from("tco_viral_candidates").delete().eq("user_id", user.id).neq("status", "archived");
    if (input.ids !== "all_unarchived") {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!Array.isArray(input.ids) || !input.ids.length || input.ids.length > MAX_VIRAL_PER_USER || !input.ids.every((id) => typeof id === "string" && uuid.test(id))) {
        throw new Error("삭제할 글감을 선택해 주세요.");
      }
      query = query.in("id", input.ids);
    }
    const { data, error } = await query.select("id");
    if (error) throw new Error("글감을 삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true, deleted: data?.length ?? 0 };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "글감을 삭제하지 못했습니다." };
  }
}

// 글감 카테고리 (v1.66) — naver-blog-agent 글감 수집소의 카테고리 등록·수정·삭제·순서·이동을 서버 저장 방식으로 이식.
type CategoryResult = { ok: true } | { ok: false; error: string };
const cleanCategoryName = (raw: unknown) => {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!name || name.length > 20) throw new Error("카테고리 이름은 1~20자로 입력해 주세요.");
  if (name === "미분류") throw new Error('"미분류"는 기본 카테고리로 이미 제공됩니다. 다른 이름을 입력해 주세요.');
  return name;
};

export async function createViralCategory(rawName: string): Promise<CategoryResult> {
  try {
    const name = cleanCategoryName(rawName);
    const { supabase, user } = await authorizedUser();
    const { data: rows } = await supabase.from("tco_viral_categories").select("name, sort_order").eq("user_id", user.id);
    if ((rows?.length ?? 0) >= MAX_VIRAL_CATEGORIES) throw new Error(`카테고리는 최대 ${MAX_VIRAL_CATEGORIES}개까지 만들 수 있습니다.`);
    if (rows?.some((row) => row.name.toLowerCase() === name.toLowerCase())) throw new Error("이미 같은 이름의 카테고리가 있습니다.");
    const next = rows?.length ? Math.max(...rows.map((row) => row.sort_order)) + 1 : 1;
    const { error } = await supabase.from("tco_viral_categories").insert({ user_id: user.id, name, sort_order: next });
    if (error) throw new Error("카테고리를 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "카테고리를 만들지 못했습니다.");
  }
}

export async function renameViralCategory(input: { id: string; name: string }): Promise<CategoryResult> {
  try {
    const name = cleanCategoryName(input.name);
    const { supabase, user } = await authorizedUser();
    const id = await ownedViralCategoryId(supabase, user.id, input.id);
    if (!id) throw new Error("카테고리를 찾지 못했습니다.");
    const { data: rows } = await supabase.from("tco_viral_categories").select("id, name").eq("user_id", user.id);
    if (rows?.some((row) => row.id !== id && row.name.toLowerCase() === name.toLowerCase())) throw new Error("이미 같은 이름의 다른 카테고리가 있습니다.");
    const { error } = await supabase.from("tco_viral_categories").update({ name }).eq("id", id).eq("user_id", user.id);
    if (error) throw new Error("카테고리 이름을 바꾸지 못했습니다.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "카테고리 이름을 바꾸지 못했습니다.");
  }
}

/** 삭제하면 그 카테고리의 글감은 미분류(category_id null)로 남는다(글감은 지워지지 않음). */
export async function deleteViralCategory(idRaw: string): Promise<CategoryResult> {
  try {
    const { supabase, user } = await authorizedUser();
    const id = await ownedViralCategoryId(supabase, user.id, idRaw);
    if (!id) throw new Error("카테고리를 찾지 못했습니다.");
    const { error } = await supabase.from("tco_viral_categories").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw new Error("카테고리를 삭제하지 못했습니다.");
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "카테고리를 삭제하지 못했습니다.");
  }
}

/** 화면에 보이는 순서대로 id 목록을 받아 sort_order를 다시 매긴다. */
export async function reorderViralCategories(ids: string[]): Promise<CategoryResult> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_VIRAL_CATEGORIES || !ids.every((id) => typeof id === "string" && UUID_RE.test(id)) || new Set(ids).size !== ids.length) throw new Error("순서 정보가 올바르지 않습니다.");
    const { supabase, user } = await authorizedUser();
    const { data: rows } = await supabase.from("tco_viral_categories").select("id").eq("user_id", user.id);
    const owned = new Set((rows ?? []).map((row) => row.id));
    if (ids.length !== owned.size || !ids.every((id) => owned.has(id))) throw new Error("카테고리 목록이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.");
    for (let index = 0; index < ids.length; index += 1) {
      const { error } = await supabase.from("tco_viral_categories").update({ sort_order: index + 1 }).eq("id", ids[index]).eq("user_id", user.id);
      if (error) throw new Error("순서를 저장하지 못했습니다.");
    }
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return sourceFailure(error, "순서를 바꾸지 못했습니다.");
  }
}

/** 글감 이동(1건·여러 건 공통). categoryId가 null이면 미분류로 옮긴다. 보관 글감도 이동할 수 있다(삭제만 막힘). */
export async function moveViralCandidates(input: { ids: string[]; categoryId: string | null }): Promise<{ ok: true; moved: number } | { ok: false; error: string }> {
  try {
    if (!Array.isArray(input.ids) || !input.ids.length || input.ids.length > MAX_VIRAL_PER_USER || !input.ids.every((id) => typeof id === "string" && UUID_RE.test(id))) throw new Error("이동할 글감을 선택해 주세요.");
    const { supabase, user } = await authorizedUser();
    const category = await ownedViralCategoryId(supabase, user.id, input.categoryId);
    const { data, error } = await supabase.from("tco_viral_candidates")
      .update({ category_id: category, updated_at: new Date().toISOString() })
      .eq("user_id", user.id).in("id", input.ids).select("id");
    if (error) throw new Error("글감을 이동하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true, moved: data?.length ?? 0 };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "글감을 이동하지 못했습니다." };
  }
}

/** 콘텐츠 보관함 글의 카테고리를 바꾼다(글감 수집과 같은 카테고리 목록을 공유). categoryId가 null이면 미분류. */
export async function moveDrafts(input: { ids: string[]; categoryId: string | null }): Promise<{ ok: true; moved: number } | { ok: false; error: string }> {
  try {
    if (!Array.isArray(input.ids) || !input.ids.length || input.ids.length > 100 || !input.ids.every((id) => typeof id === "string" && UUID_RE.test(id))) throw new Error("이동할 글을 선택해 주세요.");
    const { supabase, user } = await authorizedUser();
    const category = await ownedViralCategoryId(supabase, user.id, input.categoryId);
    const { data, error } = await supabase.from("tco_posts")
      .update({ category_id: category })
      .eq("user_id", user.id).in("id", input.ids).select("id");
    if (error) throw new Error("글을 이동하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    revalidatePath("/threads-content-ops");
    return { ok: true, moved: data?.length ?? 0 };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "글을 이동하지 못했습니다." };
  }
}

// ---------------------------------------------------------------------------
// 유튜브 쇼츠 검색 (v1.37) — shorts-viral-studio의 검색을 옮겼다. 회원 본인의 YouTube Data API 키만 쓴다.
// 검색 결과는 DB에 저장하지 않고, "글감으로 저장"(분석 후 글감 생성)을 누른 영상만 저장된다(아래 analyzeShortToViralCandidates).
// ---------------------------------------------------------------------------
type ShortsSearchResult = { ok: true; videos: ShortVideo[] } | { ok: false; error: string; needKey?: boolean };
const SHORTS_ORDERS = ["viewCount", "relevance", "date"];
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function searchViralShorts(input: { query: string; dateFrom?: string; dateTo?: string; order: string }): Promise<ShortsSearchResult> {
  try {
    const query = input.query?.trim();
    if (!query) throw new Error("검색어를 입력해 주세요. (예: 다이어트, 재테크, 여행)");
    if (query.length > 100) throw new Error("검색어는 100자 이내로 입력해 주세요.");
    if (!SHORTS_ORDERS.includes(input.order)) throw new Error("정렬 기준이 올바르지 않습니다.");
    if ((input.dateFrom && !DAY.test(input.dateFrom)) || (input.dateTo && !DAY.test(input.dateTo))) throw new Error("게시 기간 형식이 올바르지 않습니다.");
    const { supabase, user } = await authorizedUser();
    const apiKey = await resolveApiKey(supabase, user.id, "youtube_api_key");
    if (!apiKey) return { ok: false, needKey: true, error: "YouTube Data API 키가 등록되어 있지 않습니다. API키등록·플랫폼연동에서 본인 키를 등록해 주세요." };
    const videos = await searchYoutubeShorts({ query, dateFrom: input.dateFrom || undefined, dateTo: input.dateTo || undefined, order: input.order as ShortsOrder }, apiKey);
    return { ok: true, videos };
  } catch (error) {
    if (error instanceof YouTubeSearchError) return { ok: false, error: error.message, needKey: error.invalidKey };
    return { ok: false, error: error instanceof Error ? error.message : "유튜브 검색 중 오류가 발생했습니다." };
  }
}

/**
 * 쇼츠 분석 → 글감 (v1.39). Gemini 키가 있으면 영상을 직접 보고, 없으면 OpenAI로 제목·수치·댓글을 근거로 추정 분석해
 * 터진 이유(훅·구조)와 Threads 글감 후보 최대 3건을 저장한다. 영상 대사·자막은 옮기지 않고 새 문장으로 쓰게 한다.
 */
type AnalyzeShortResult = { ok: true; count: number; evidence: "video" | "metadata"; note?: string } | { ok: false; error: string; needKey?: "openai" | "gemini" };

export async function analyzeShortToViralCandidates(input: { id: string; title: string; channelName: string; views: number; subs: number | null; vsRatio: number | null; grade: string; publishedAt: string; categoryId?: string | null }): Promise<AnalyzeShortResult> {
  try {
    if (!YOUTUBE_ID.test(input.id ?? "")) throw new Error("영상 정보가 올바르지 않습니다. 다시 검색해 주세요.");
    const title = String(input.title ?? "").trim().slice(0, 100);
    if (!title) throw new Error("영상 제목이 비어 있습니다.");
    const finite = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);
    const { supabase, user } = await authorizedUser();
    const [geminiKey, openaiKey, youtubeKey] = await Promise.all([
      resolveApiKey(supabase, user.id, "gemini"),
      resolveApiKey(supabase, user.id, "openai"),
      resolveApiKey(supabase, user.id, "youtube_api_key"),
    ]);
    if (!geminiKey && !openaiKey) return { ok: false, needKey: "gemini", error: "영상 분석에는 본인의 Gemini(영상 직접 분석) 또는 OpenAI(제목·댓글 기반 추정) API 키가 필요합니다. API키등록·플랫폼연동에서 등록해 주세요." };

    const sourceInput = `https://www.youtube.com/shorts/${input.id}`;
    const { data: existing } = await supabase.from("tco_viral_candidates").select("id").eq("user_id", user.id).eq("source_input", sourceInput).like("content", "%[영상 분석]%").limit(1);
    if (existing?.length) throw new Error("이미 분석해서 글감으로 만든 영상입니다. 아래 수집한 글감 목록을 확인해 주세요.");

    const extra = youtubeKey ? await fetchShortContext(input.id, youtubeKey) : { description: "", comments: [] as string[] };
    const analysis = await analyzeShortForThreads({
      meta: { id: input.id, title, channelName: String(input.channelName ?? "").slice(0, 80), views: finite(input.views) ?? 0, subs: finite(input.subs), vsRatio: finite(input.vsRatio), grade: String(input.grade ?? "").slice(0, 10), publishedAt: String(input.publishedAt ?? "").slice(0, 10) },
      extra, geminiKey, openaiKey,
    });
    const summary = [analysis.hook && `훅: ${analysis.hook}`, analysis.whyViral && `터진 이유: ${analysis.whyViral}`].filter(Boolean).join(" / ").slice(0, 400);
    const drafts = analysis.candidates.map((draft) => ({ ...draft, content: summary ? `${draft.content}\n\n[영상 분석] ${summary}` : draft.content }));
    await saveViralDrafts(supabase, user.id, "http", sourceInput, drafts, input.categoryId);
    revalidatePath("/threads-content-ops");
    return { ok: true, count: drafts.length, evidence: analysis.evidence, note: analysis.note };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "영상을 분석하지 못했습니다." };
  }
}

// ---------------------------------------------------------------------------
// 주목받는 글 만들기 (v1.41) — threads-easy-planner의 글 생성(4단계 구조 + 5대 훅 유형)을 글감 흐름에 합쳤다.
// 생성 결과는 저장하지 않고 화면에 보여준 뒤, 회원이 고른 글만 초안으로 저장한다(자동 발행 없음).
// ---------------------------------------------------------------------------
type AttentionResult = { ok: true; plan: AttentionPlan } | { ok: false; error: string; needKey?: boolean };
type EngineInput = { provider: string; model: string };
type CustomFields = { product?: string; experience?: string; targetAudience?: string; linkedProduct?: { name: string; summary: string; price?: number | null }; benchmarkPost?: string };

/** 회원 본인이 등록한 상품(쇼핑제휴 상품 등록)을 id로 읽는다. 보관한 상품·다른 회원의 상품은 읽지 않는다. 링크·고지는 항상 서버 값만 쓴다. */
async function loadLinkedProduct(supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"], userId: string, productId: string | undefined): Promise<LinkedProduct | null> {
  if (!productId) return null;
  const { data } = await supabase.from("tco_content_sources")
    .select("id, source_type, title, summary, source_url, metadata")
    .eq("id", productId).eq("user_id", userId).in("source_type", [...PRODUCT_SOURCE_TYPES]).neq("status", "archived").maybeSingle();
  if (!data?.source_url) throw new Error("연결할 상품을 찾지 못했습니다. 쇼핑제휴 상품 등록에서 상품을 확인해 주세요.");
  const price = Number((data.metadata as { price?: unknown } | null)?.price);
  return { id: data.id, source_type: data.source_type, title: data.title ?? "", summary: data.summary ?? "", source_url: data.source_url, price: Number.isFinite(price) && price > 0 ? price : null };
}

/** 클라이언트가 보낸 미디어 목록을 검증한다: 최대 20개, JPEG/PNG/MP4/MOV, 이 회원의 이 프로그램 전용 경로 주소만 허용(다른 회원·외부 주소 거부). */
async function resolveEngine(supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"], userId: string, engine: EngineInput | undefined) {
  const provider = engine?.provider ?? DEFAULT_ENGINE.provider;
  const model = engine?.model ?? DEFAULT_ENGINE.model;
  if (!isKnownEngine(provider, model)) throw new Error("지원하지 않는 AI 엔진 또는 모델입니다. 다시 선택해 주세요.");
  const apiKey = await resolveApiKey(supabase, userId, provider);
  if (!apiKey) {
    const name = provider === "openai" ? "OpenAI" : provider === "anthropic" ? "Claude" : "Gemini";
    return { ok: false as const, error: `${name} API 키가 등록되어 있지 않습니다. API키등록·플랫폼연동에서 본인 키를 등록하거나 다른 AI 엔진을 선택해 주세요.` };
  }
  return { ok: true as const, engine: { provider, model, apiKey } };
}

/** 선택한 계정에 저장된 운영정보(계정 콘셉트 설정)을 읽는다. 내 계정이 아니거나 비어 있으면 undefined. */
async function loadOperationRules(supabase: Awaited<ReturnType<typeof authorizedUser>>["supabase"], userId: string, accountId: unknown): Promise<OperationRules | undefined> {
  if (typeof accountId !== "string" || !UUID_RE.test(accountId)) return undefined;
  const { data } = await supabase.from("tco_operation_profiles")
    .select("topic, personality, tone, target_audience, forbidden_topics, forbidden_expressions")
    .eq("user_id", userId).eq("account_id", accountId).maybeSingle();
  if (!data) return undefined;
  const rules: OperationRules = {
    topic: clean(data.topic, 500), personality: clean(data.personality, 500), tone: clean(data.tone, 500),
    targetAudience: clean(data.target_audience, 500), forbiddenTopics: clean(data.forbidden_topics, 1_000), forbiddenExpressions: clean(data.forbidden_expressions, 1_000),
  };
  return hasOperationRules(rules) ? rules : undefined;
}

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** 글 생성에 함께 보낸 사진·영상 캡처(v2.15)를 검사한다: 최대 5장, JPEG base64, 한 장 1.5MB 이하. 저장하지 않는다. */
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
function cleanAnalysisMedia(media: unknown): AnalysisImages | undefined {
  if (!media || typeof media !== "object") return undefined;
  const { type, base64List } = media as { type?: unknown; base64List?: unknown };
  if (!Array.isArray(base64List) || !base64List.length) return undefined;
  if (type !== "image" && type !== "video") throw new Error("첨부 자료 형식을 확인해 주세요.");
  if (base64List.length > 5) throw new Error("사진·영상 장면은 최대 5장까지 첨부할 수 있습니다.");
  for (const item of base64List) {
    if (typeof item !== "string" || item.length > 2_000_000 || !BASE64_RE.test(item)) throw new Error("첨부 사진을 읽지 못했습니다. 다시 첨부해 주세요.");
  }
  return { type, base64List: base64List as string[] };
}

export async function generateAttentionPost(input: { topic: string; note?: string; personaId?: string; personaTone?: string; custom?: CustomFields; engine?: EngineInput; productId?: string; accountId?: string; media?: AnalysisImages }): Promise<AttentionResult> {
  try {
    const topic = clean(input.topic, 1_201);
    const note = clean(input.note, 301);
    if (!topic || topic.length > 1_200) throw new Error("글감 또는 주제를 1~1,200자로 입력해 주세요.");
    if (note.length > 300) throw new Error("추가 요청은 300자 이내로 입력해 주세요.");
    const persona = input.personaId ? PERSONAS.find((item) => item.id === input.personaId) : undefined;
    if (input.personaId && !persona) throw new Error("지원하지 않는 페르소나입니다.");
    const media = cleanAnalysisMedia(input.media);
    const custom: CustomFields = { product: clean(input.custom?.product, 200), experience: clean(input.custom?.experience, 800), targetAudience: clean(input.custom?.targetAudience, 200), benchmarkPost: clean(input.custom?.benchmarkPost, 2_000) };
    const { supabase, user } = await authorizedUser();
    const linked = await loadLinkedProduct(supabase, user.id, input.productId);
    const range = contentRange(linked); // 일반 글 450~480자 / 상품 글은 고지·링크 포함 합계 450~480자
    if (linked) custom.linkedProduct = { name: linked.title.slice(0, 200), summary: linked.summary.slice(0, 600), price: linked.price ?? null };
    const resolved = await resolveEngine(supabase, user.id, input.engine);
    if (!resolved.ok) return { ok: false, needKey: true, error: resolved.error };
    const operation = await loadOperationRules(supabase, user.id, input.accountId);
    const personaTone = input.personaTone === undefined ? persona?.tonePrompt : clean(input.personaTone, 800);
    return { ok: true, plan: await generateAttentionPlan({ topic, note: note || undefined, personaTone, custom, engine: resolved.engine, range, operation, media }) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "글을 생성하지 못했습니다." };
  }
}

/** 선택한 글 한 편을 7가지 방향 중 하나로 다시 쓴다(저장하지 않음). */
export async function rewriteGeneratedPost(input: { hook: string; content: string; mode: string; engine?: EngineInput; productId?: string; accountId?: string }): Promise<{ ok: true; hook: string; content: string } | { ok: false; error: string }> {
  try {
    const content = clean(input.content, 5_001);
    if (!content || content.length > 5_000) throw new Error("다시 쓸 본문을 1~5,000자로 확인해 주세요.");
    if (!REWRITE_MODES.some((item) => item.mode === input.mode)) throw new Error("지원하지 않는 다시 쓰기 방식입니다.");
    const { supabase, user } = await authorizedUser();
    const linked = await loadLinkedProduct(supabase, user.id, input.productId);
    const resolved = await resolveEngine(supabase, user.id, input.engine);
    if (!resolved.ok) return { ok: false, error: resolved.error };
    const result = await rewriteAttentionPost({ hook: clean(input.hook, 200), content, mode: input.mode as RewriteMode, engine: resolved.engine, productName: linked?.title.slice(0, 200), range: contentRange(linked), operation: await loadOperationRules(supabase, user.id, input.accountId) });
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "글을 다시 쓰지 못했습니다." };
  }
}

/** 마음에 드는 생성 글을 검토 대기 초안으로 저장한다. 글감에서 만든 글이면 그 글감을 사용 완료로 표시한다. */
export async function saveGeneratedDraft(input: { accountId: string; body: string; viralId?: string; productId?: string; media?: PostMedia[] }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    let body = String(input.body ?? "").trim();
    if (!input.accountId || !body || body.length > 5_000) throw new Error("연결 계정과 1~5,000자 본문을 확인해 주세요.");
    const { supabase, user } = await authorizedUser();
    const { data: account } = await supabase.from("tco_threads_accounts").select("id")
      .eq("id", input.accountId).eq("user_id", user.id).maybeSingle();
    if (!account) throw new Error("연결된 Threads 계정을 찾지 못했습니다.");
    // 상품을 연결한 글은 고지 문구(첫 줄)와 상품 링크(끝)를 서버 값으로 항상 다시 붙인다(화면에서 지울 수 없음).
    const linked = await loadLinkedProduct(supabase, user.id, input.productId);
    body = assemblePostBody(body, linked);
    if (body.length > 5_000) throw new Error("본문이 너무 깁니다. 줄여 주세요.");
    const media = sanitizeMedia(user.id, input.media);
    // 글감에서 만든 글이면 그 글감의 카테고리를 그대로 이어받는다(글감 수집과 보관함 카테고리 연계).
    let categoryId: string | null = null;
    if (input.viralId && UUID_RE.test(input.viralId)) {
      const { data: source } = await supabase.from("tco_viral_candidates").select("category_id").eq("id", input.viralId).eq("user_id", user.id).maybeSingle();
      categoryId = source?.category_id ?? null;
    }
    const { data: inserted, error } = await supabase.from("tco_posts").insert({ user_id: user.id, account_id: account.id, body, status: "draft", media, category_id: categoryId }).select("id").single();
    if (error || !inserted) throw new Error("초안을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    if (input.viralId) {
      await supabase.from("tco_viral_candidates").update({ status: "used", updated_at: new Date().toISOString() })
        .eq("id", input.viralId).eq("user_id", user.id);
    }
    revalidatePath("/threads-content-ops");
    return { ok: true, id: inserted.id };
  } catch (error) {
    return sourceFailure(error, "초안을 저장하지 못했습니다.") as { ok: false; error: string };
  }
}

/**
 * 이미지 생성은 두 단계로 나눠 호출한다(v1.54): ① planPostImages — 글 본문에서 장면별 영어 프롬프트 N개를 만들고(선택한 텍스트 엔진),
 * ② generatePostImage — 프롬프트 1개를 회원 본인의 Gemini/OpenAI/Replicate 키로 이미지로 만들어 공개 버킷(ai-image-generations)의 회원별 경로에
 * 올리고 주소를 돌려준다. 화면이 ②를 한 장씩 순서대로 호출하므로 호출 하나가 길어지지 않는다. 버튼을 누를 때만 실행된다.
 */
export async function planPostImages(input: { content: string; count: number; engine?: EngineInput }): Promise<{ ok: true; prompts: string[] } | { ok: false; error: string; needKey?: boolean }> {
  try {
    const content = clean(input.content, 5_001);
    if (!content || content.length > 5_000) throw new Error("이미지를 만들 본문을 1~5,000자로 확인해 주세요.");
    const count = Math.floor(Number(input.count));
    if (!Number.isFinite(count) || count < 1 || count > MAX_GENERATE_COUNT) throw new Error(`생성 장수는 1~${MAX_GENERATE_COUNT}장으로 선택해 주세요.`);
    const { supabase, user } = await authorizedUser();
    const resolved = await resolveEngine(supabase, user.id, input.engine);
    if (!resolved.ok) return { ok: false, needKey: true, error: resolved.error };
    return { ok: true, prompts: await planImagePrompts({ content, count, engine: resolved.engine }) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "이미지 프롬프트를 만들지 못했습니다." };
  }
}

export async function generatePostImage(input: { prompt: string; imageModel: string; ratio: string }): Promise<{ ok: true; url: string; size: number } | { ok: false; error: string; needKey?: boolean }> {
  try {
    const prompt = clean(input.prompt, 1_501);
    if (!prompt || prompt.length > 1_500) throw new Error("이미지 프롬프트를 1~1,500자로 확인해 주세요.");
    const model = findImageModel(input.imageModel);
    if (!model) throw new Error("지원하지 않는 이미지 생성 모델입니다. 다시 선택해 주세요.");
    if (!isKnownRatio(input.ratio)) throw new Error("지원하지 않는 이미지 비율입니다.");
    const { supabase, user } = await authorizedUser();
    const imageKey = await resolveApiKey(supabase, user.id, model.keyProvider);
    if (!imageKey) return { ok: false, needKey: true, error: `${IMAGE_KEY_LABEL[model.keyProvider]} API 키가 등록되어 있지 않습니다. API키등록·플랫폼연동에서 본인 키를 등록하거나 다른 이미지 모델을 선택해 주세요.` };

    const image = await generateImageBytes({ model: model.value, ratio: input.ratio, prompt, apiKey: imageKey });
    if (image.bytes.length > 12_000_000) throw new Error("생성된 이미지가 너무 큽니다. 다른 모델이나 비율로 다시 시도해 주세요.");
    const extension = image.mime.includes("jpeg") ? "jpg" : image.mime.includes("webp") ? "webp" : "png";
    if (extension === "webp") throw new Error("이 모델이 Threads에서 쓸 수 없는 webp 이미지로 돌려주었습니다. 다른 이미지 모델을 선택해 주세요.");
    const path = `${memberMediaFolder(user.id, "ai")}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const service = createServiceClient();
    const { error } = await service.storage.from(MEDIA_BUCKET).upload(path, image.bytes, { contentType: image.mime, upsert: false });
    if (error) throw new Error("생성한 이미지를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    return { ok: true, url: service.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl, size: image.bytes.length };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "이미지를 생성하지 못했습니다." };
  }
}

// ── 무료 사진(v2.17, 2026-10-23) — 공용 기준 코드 `free-photo-search` 사본(lib/photoSearch.ts, 직접 수정 금지) ──
// 회원 본인 Pixabay·Pexels 키(공용 user_api_keys)로만 검색하고, 고른 사진은 직접 올린 이미지와 같은 회원 폴더(up)에 저장 → 30일 정리 그대로.
// Threads는 JPEG·PNG(8MB)만 받으므로 그 두 형식만 저장한다.
export async function searchFreePhotos(input: { provider: string; query: string }): Promise<{ ok: true; photos: Photo[] } | { ok: false; error: string; needKey?: boolean }> {
  try {
    const { supabase, user } = await authorizedUser();
    if (!isPhotoProvider(input.provider)) throw new Error("사진 제공처를 골라 주세요.");
    const query = clean(input.query, 101);
    if (!query || query.length > 100) throw new Error("검색어를 1~100자로 넣어 주세요.");
    const key = await resolveApiKey(supabase, user.id, input.provider);
    if (!key) return { ok: false, needKey: true, error: `${providerLabel(input.provider)} API 키가 없습니다. API키등록·플랫폼연동에서 본인 키를 먼저 등록해 주세요(무료 발급).` };
    return { ok: true, photos: await searchPhotos(input.provider, key, query, "4:5") };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "사진을 검색하지 못했습니다." };
  }
}

export async function addFreePhoto(url: string): Promise<{ ok: true; media: PostMedia } | { ok: false; error: string }> {
  try {
    const { user } = await authorizedUser();
    const photo = await downloadPhoto(url, { maxBytes: MAX_IMAGE_BYTES });
    const extension = photo.mime === "image/jpeg" ? "jpg" : photo.mime === "image/png" ? "png" : null;
    if (!extension) throw new Error("Threads에 올릴 수 없는 형식의 사진입니다. 다른 사진을 골라 주세요.");
    const path = `${memberMediaFolder(user.id, "up")}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const service = createServiceClient();
    const { error } = await service.storage.from(MEDIA_BUCKET).upload(path, photo.bytes, { contentType: photo.mime, upsert: false });
    if (error) throw new Error("사진을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    return { ok: true, media: { url: service.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl, type: "IMAGE", size: photo.bytes.length } };
  } catch (error) {
    if (error instanceof PhotoError) return { ok: false, error: error.message };
    return { ok: false, error: error instanceof Error ? error.message : "사진을 추가하지 못했습니다." };
  }
}


/** 회원이 올리거나 만든 미디어 파일 한 개를 저장소에서 지운다(수동 삭제). 본인의 이 프로그램 전용 경로가 아니면 거부한다. */
export async function deleteMediaFile(url: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { user } = await authorizedUser();
    const path = ownedMediaPath(String(url ?? ""), user.id, process.env.NEXT_PUBLIC_SUPABASE_URL);
    if (!path) throw new Error("내 계정에서 올린 미디어만 삭제할 수 있습니다.");
    const { error } = await createServiceClient().storage.from(MEDIA_BUCKET).remove([path]);
    if (error) throw new Error("파일을 삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "파일을 삭제하지 못했습니다." };
  }
}

// ── 예약 발행 일시정지·재개 (v2.07, 2026-10-19) — 지침: 루트 docs/SCHEDULER_POLICY.md ──
// 예약은 포스팅 쪽에서만 하고(scheduleDraft가 회원 cron-job.org 작업을 자동으로 켬), 회원은 보관함에서 전체 일시정지·재개만 한다.
export async function pauseScheduledPublishing(): Promise<{ ok: true; notice?: string } | { ok: false; error: string }> {
  try {
    const { user } = await authorizedUser();
    const { jobStopped } = await pauseMemberScheduler(createServiceClient(), user.id);
    revalidatePath("/threads-content-ops");
    return jobStopped ? { ok: true } : { ok: true, notice: "일시정지했습니다. cron-job.org 작업 끄기는 실패해 다음 호출 때 다시 시도합니다(그동안에도 실행하지 않습니다)." };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "일시정지하지 못했습니다." };
  }
}

export async function resumeScheduledPublishing(): Promise<{ ok: true; started: boolean } | { ok: false; error: string }> {
  try {
    const { user } = await authorizedUser();
    const result = await resumeMemberScheduler(createServiceClient(), user.id);
    revalidatePath("/threads-content-ops");
    return { ok: true, started: result.started };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "재개하지 못했습니다." };
  }
}

/** 예약 발행 실행 방식 선택(v2.08): "vercel"(기본, 사이트 1분 호출) | "cronjob"(본인 cron-job.org 키) */
export async function setScheduledPublishingMode(mode: SchedulerMode): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (mode !== "vercel" && mode !== "cronjob") throw new Error("지원하지 않는 실행 방식입니다.");
    const { user } = await authorizedUser();
    await setMemberSchedulerMode(createServiceClient(), user.id, mode);
    revalidatePath("/threads-content-ops");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "실행 방식을 바꾸지 못했습니다." };
  }
}
