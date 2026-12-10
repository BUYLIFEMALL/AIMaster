import { Fragment } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getInstaAccountForUser } from "@/lib/instagram/memberAccount";
import { PROVIDER_LABELS, maskApiKey } from "@/lib/apiKeys";
import { ApiKeyRow } from "@/components/settings/ApiKeyRow";
import { GuideLinkButton } from "@/components/settings/GuideLinkButton";
import { Button } from "@/components/ui/Button";
import { connectInstagramAccountAction, disconnectInstagramAccountAction } from "@/lib/actions/accounts";
import type { ApiKeyProvider } from "@/types/database.types";
import { FACEBOOK_REDIRECT_NEW, FACEBOOK_REDIRECT_OLD } from "@/lib/oauthRedirect";
import { RETIRED_AUTH_MESSAGE, isRetiredAuthMethod } from "@/lib/instagram/retiredAuth";
import { IS_STANDALONE } from "@/lib/deployment";
import { GUIDE_LINKS, INSTAGRAM_GUIDE_ID } from "@/lib/settingsManualItems";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberSchedulerState } from "@/lib/posts/memberScheduler";
import { SchedulerModePicker } from "@/components/settings/SchedulerModePicker";
import { PhotoKeyCheckButton } from "@/components/settings/PhotoKeyCheckButton";
import { PerplexityPreference } from "@/components/settings/PerplexityPreference";

const AUTH_METHOD_LABELS: Record<string, string> = {
  facebook_login: "Facebook 계정 연동",
  instagram_login: "예전 Instagram 로그인 방식 (지원 종료)",
};

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 키 칸마다 옆에 붙는 「📖 발급 방법」 링크(2026-11-13 전체 점검). Apify·cron-job.org는 매뉴얼 항목이 없어 제외.
const GUIDE_BY_PROVIDER: Partial<Record<ApiKeyProvider, string>> = {
  openai: "1c5c24e2-15d4-49b8-b907-0ac6843dee3a",
  anthropic: "d03f65c2-efbb-421f-a041-a075562e3b7a",
  gemini: "f442cd37-f1e0-42a7-a3de-f9a9acf47cc4",
  perplexity: "1df95d8b-6a27-4de0-b1d9-8bbc218534ad",
  youtube_api_key: "72d39d06-a7ca-4ab0-8327-f9bb085ac394",
  pixabay: "c315c6d7-4187-446a-86da-5c37d4274d54",
  pexels: "ff6c331e-74a8-4b00-99c9-3b91f44f41f7",
  meta_app_id: INSTAGRAM_GUIDE_ID,
  meta_app_secret: INSTAGRAM_GUIDE_ID,
  facebook_app_id: INSTAGRAM_GUIDE_ID,
  facebook_app_secret: INSTAGRAM_GUIDE_ID,
  meta_login_config_id: INSTAGRAM_GUIDE_ID,
};
/** 배포판(독립 모드)은 AIMaster 매뉴얼 버튼을 숨기므로 칸 옆 링크도 숨긴다 */
const guideFor = (provider: ApiKeyProvider) => (IS_STANDALONE ? undefined : GUIDE_BY_PROVIDER[provider]);

// 무료 사진 키 발급 주소(v1.63)
const PHOTO_KEY_HELP: Partial<Record<ApiKeyProvider, { url: string; label: string }>> = {
  pixabay: { url: "https://pixabay.com/api/docs/", label: "Pixabay에서 무료 키 받기" },
  pexels: { url: "https://www.pexels.com/api/", label: "Pexels에서 무료 키 받기" },
};
// Meta 앱 ID·시크릿 — 통합 로그인·Facebook 페이지 방식 공용(2026-12-02 예전 Instagram 앱 ID 칸은 삭제)
const FACEBOOK_PROVIDERS: ApiKeyProvider[] = ["facebook_app_id", "facebook_app_secret"];

// 성격별로 묶어서 어떤 키가 어떤 기능에 쓰이는지 한눈에 구분되도록 그룹핑한다.
const SECTIONS: { title: string; description: string; providers: ApiKeyProvider[] }[] = [
  {
    title: "🔍 주제 수집 AI",
    description: "실시간 트렌드 기반 게시글 주제 수집 전용입니다.",
    providers: ["perplexity"],
  },
  {
    title: "유튜브 떡상 콘텐츠 조회",
    description: "후보 화면에서 유튜브 쇼츠의 조회수·구독자 지표를 확인할 때 사용합니다.",
    providers: ["youtube_api_key"],
  },
  {
    title: "🔥 인기 게시물 수집 (선택)",
    description: "카드뉴스 「떡상 리메이크」에서 해시태그·다른 계정의 인기 게시물을 가져올 때 씁니다(apify.com 가입 → Settings → API & Integrations의 Personal API token, 매달 무료 크레딧 $5). 파란 버튼(Facebook 페이지 방식)으로 연결했다면 계정 이름 수집은 토큰 없이 인스타 공식 API로 됩니다. 공식 API가 아닌 수집이라 공개 게시물만, 본인 책임으로 사용해 주세요.",
    providers: ["apify"],
  },
  {
    title: "✍️ 캡션/문구 생성 AI",
    description: "게시글 캡션·해시태그 생성에 쓰입니다. 둘 중 1개만 등록해도 됩니다.",
    providers: ["openai", "anthropic"],
  },
  {
    title: "🎨 이미지 생성 AI",
    description: "카드뉴스·피드 이미지 생성 전용입니다.",
    providers: ["gemini"],
  },
  {
    title: "📷 카드뉴스 배경 무료 사진 (선택)",
    // 2026-12-06 주인님 지시: Pexels가 API 신규 발급을 중지해 화면에서 숨김(기존 등록 키는 사진 검색에서 그대로 사용).
    // 원래 문구의 Pexels 안내: 「Pexels(pexels.com/api 가입 후 Your API Key)」, 원래 providers: ["pixabay", "pexels"]
    description: "카드뉴스 4단계 「배경 생성」에서 AI 대신 무료 사진을 고를 때 씁니다. Pixabay(pixabay.com/api/docs 로그인 후 Parameters의 key)는 무료이며, 다른 프로그램(감성 글귀 등)에서 이미 넣었다면 그대로 「등록됨」입니다.",
    providers: ["pixabay"],
  },
];

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string; reason?: string }>;
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const { connected, error, reason } = await searchParams;

  const [{ data: keys }, { data: account }] = await Promise.all([
    supabase.from("user_api_keys").select("provider, api_key").eq("user_id", user.id),
    getInstaAccountForUser(supabase, user.id).then((data) => ({ data })),
  ]);

  const keyMap = new Map((keys ?? []).map((k) => [k.provider, k.api_key]));
  const adminClient = createAdminClient() as unknown as SupabaseClient;
  // 예약 발행 실행 방식(v1.25): 운영 기본 Vercel, 설치 키트 기본 cron-job.org. 지침: 루트 docs/SCHEDULER_POLICY.md
  const scheduler = await memberSchedulerState(adminClient, user.id);

  // Facebook 앱 칸(또는 예전부터 쓰던 기존 칸 — 화면에서는 뺐지만 저장값은 계속 인정)이 있으면 연결 버튼을 보여준다
  const hasMetaKeys =
    (keyMap.has("meta_app_id") && keyMap.has("meta_app_secret")) ||
    (keyMap.has("facebook_app_id") && keyMap.has("facebook_app_secret"));
  // 2026-12-02 통합 로그인(새 Meta 앱 권장): Facebook 앱 ID·시크릿(또는 기존 칸) + 구성 ID
  const hasUnifiedKeys = hasMetaKeys && keyMap.has("meta_login_config_id");
  // 통합 로그인 연결 = facebook_login 저장 + 페이지 없음
  const isUnifiedAccount = !!account && account.auth_method === "facebook_login" && !account.page_id;
  // 2026-12-02 예전 Instagram 로그인 방식으로 남아 있는 연결 — 게시하지 않고 재연결을 안내
  const isRetiredAccount = !!account && isRetiredAuthMethod(account.auth_method);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-pink-500/30 bg-gradient-to-r from-[#131822] via-[#1a1424] to-[#131822] p-6 shadow-[0_4px_25px_rgba(225,48,108,0.15)] relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#833AB4] via-[#FD1D1D] to-[#FCB045] text-lg shadow-[0_4px_12px_rgba(225,48,108,0.4)] ring-2 ring-pink-500/30">
              🔑
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">API키등록·플랫폼연동</h1>
              <p className="mt-1 text-xs text-slate-300">
                Meta 비즈니스 계정 연동과 AI 생성용 본인 API 키를 안전하게 등록합니다.
              </p>
            </div>
          </div>
          <Link
            href="/guide#platform-manual-tabs"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            📖 연동 · 발급 매뉴얼 보기 →
          </Link>
        </div>
      </div>

      {connected && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-medium text-emerald-300">
          <span>✅</span>
          <span>인스타그램 계정이 성공적으로 연결되었습니다.</span>
        </div>
      )}
      {error && (
        <div className="space-y-1 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          <p className="font-bold">❌ 인스타그램 계정 연결에 실패했습니다.</p>
          {reason && <p className="font-mono text-[11px] text-rose-400">사유: {reason}</p>}
        </div>
      )}

      <div className="space-y-5">

        {/* 🔑 Meta 앱 등록 그룹 — 2026-12-02 주인님 지시: 인스타 연동 안내 바로 옆(최상단)에 배치 */}
        <div className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 shadow-xs">
          <div className="mb-3.5">
            <h2 className="text-sm font-bold text-slate-100">🔑 Meta 앱 등록 (Meta Graph API)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              본인 Meta 앱의 값을 저장한 뒤 아래 &quot;연동 계정&quot;에서 인스타그램을 연결합니다.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-bold text-blue-300">📘 Meta 앱 ID / 시크릿 (공통)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Meta 앱 › <b>앱 설정 › 기본 설정</b> 맨 위의 <b>앱 ID</b>와 <b>앱 시크릿 코드</b>
              </p>
            </div>
            {FACEBOOK_PROVIDERS.map((provider, idx) => (
              <ApiKeyRow
                key={provider}
                provider={provider}
                label={PROVIDER_LABELS[provider]}
                maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
                helpUrl="https://developers.facebook.com/apps"
                helpLabel="Meta App Dashboard에서 확인하기"
                guideId={guideFor(provider)}
                hideLinks={idx > 0}
              />
            ))}
          </div>

          {!IS_STANDALONE && (
            <div className="mt-5 space-y-3 border-t border-[#262c3d] pt-4">
              <div>
                <h3 className="text-xs font-bold text-emerald-300">🆕 통합 로그인용 (새 Meta 앱 추천)</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  <b>비즈니스용 Facebook 로그인 › 구성</b>에서 만든 숫자 <b>구성 ID</b> (서버에만 보관)
                </p>
              </div>
              <ApiKeyRow
                provider="meta_login_config_id"
                label={PROVIDER_LABELS.meta_login_config_id}
                maskedValue={keyMap.has("meta_login_config_id") ? maskApiKey(keyMap.get("meta_login_config_id")!) : null}
                helpUrl="https://developers.facebook.com/apps"
                helpLabel="Meta App Dashboard에서 구성 만들기"
                guideId={guideFor("meta_login_config_id")}
              />
            </div>
          )}
        </div>

        {/* 📷 연동 계정 그룹 */}
        <div className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 shadow-xs">
          <div className="mb-3.5">
            <h2 className="text-sm font-bold text-slate-100">📷 연동 계정</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              인스타그램 비즈니스 또는 크리에이터(전문) 계정만 연결할 수 있습니다(개인 계정 불가).
            </p>
          </div>
          <div className="rounded-xl border border-[#262c3d] bg-[#0d0f17] p-4">
            {account ? (
              <div>
                <p className="text-xs text-slate-400">연결된 계정</p>
                <p className="mt-1 text-lg font-bold text-pink-300 font-mono">
                  @{account.ig_username ?? account.ig_user_id}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  연결 방식: {isUnifiedAccount ? "통합 로그인 (Facebook 페이지 없음)" : AUTH_METHOD_LABELS[account.auth_method] ?? account.auth_method}
                </p>
                {account.shared_id && account.connected_via !== "auto-instagram-posting" && (
                  <p className="mt-1 text-xs text-emerald-300">다른 Instagram 프로그램에서 연결한 계정을 함께 쓰고 있어요.</p>
                )}
                {isRetiredAccount && (
                  <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-200" data-retired-connection>
                    <p className="font-bold">⚠️ {RETIRED_AUTH_MESSAGE}</p>
                    <p className="mt-1">이 연결로는 피드·카드뉴스가 게시되지 않습니다. 위 「Meta 로그인 구성 ID」를 등록하면 아래에 「통합 로그인으로 다시 연결」 버튼이 나타납니다.</p>
                  </div>
                )}
                <p className="mt-1 text-xs text-slate-500">연결을 해제하면 이 계정을 함께 쓰는 다른 Instagram 프로그램에서도 해제됩니다.</p>
                {account.token_expires_at ? (
                  <p className="mt-1 text-xs text-slate-400">
                    토큰 만료: {new Date(account.token_expires_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
                  </p>
                ) : isUnifiedAccount ? (
                  <p className="mt-1 text-xs text-slate-400">토큰 만료: 응답에 만료 정보 없음(Meta 통합 로그인 구성 설정을 따릅니다)</p>
                ) : null}
                <form action={disconnectInstagramAccountAction} className="mt-4">
                  <Button type="submit" variant="danger">
                    연결 해제
                  </Button>
                </form>
                {/* 2026-12-03 주인님 지시: 다시 연결 버튼 좌우 순서(좌: Facebook 방식 / 우: 통합 로그인) */}
                <div className="mt-3 flex flex-wrap gap-2" data-reconnect-row>
                  {FACEBOOK_REDIRECT_OLD() !== FACEBOOK_REDIRECT_NEW && (
                    <form action={connectInstagramAccountAction}>
                      <input type="hidden" name="method" value="facebook_login" />
                      <input type="hidden" name="callback" value="new" />
                      <Button type="submit" variant="facebook">Facebook 방식 다시 연결</Button>
                    </form>
                  )}
                  {!IS_STANDALONE && hasUnifiedKeys && (
                    <form action={connectInstagramAccountAction}>
                      <input type="hidden" name="method" value="unified_login" />
                      <Button type="submit">통합 로그인으로 다시 연결</Button>
                    </form>
                  )}
                </div>
                {FACEBOOK_REDIRECT_OLD() !== FACEBOOK_REDIRECT_NEW && (
                  <p className="mt-1 text-[11px] text-slate-400">Facebook 방식 버튼은 Meta 앱에 새 콜백 주소를 등록한 경우에 사용하세요.</p>
                )}
              </div>
            ) : (
              <div>
                <p className="mb-4 text-xs text-slate-300 leading-relaxed">
                  게시글을 자동으로 게시하려면 먼저 위 &quot;Meta 앱 등록&quot;에서 본인 소유의 Meta 앱(App ID/Secret)을 등록한 뒤, 인스타그램 계정을 연결해야 합니다.
                </p>
                {hasMetaKeys ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2" data-connect-row>
                      <form action={connectInstagramAccountAction}>
                        <input type="hidden" name="method" value="facebook_login" />
                        <Button type="submit" variant="facebook">Facebook 페이지로 연결하기</Button>
                      </form>
                      {FACEBOOK_REDIRECT_OLD() !== FACEBOOK_REDIRECT_NEW && (
                        <form action={connectInstagramAccountAction}>
                          <input type="hidden" name="method" value="facebook_login" />
                          <input type="hidden" name="callback" value="new" />
                          <Button type="submit" variant="facebook">Facebook 방식 새 주소로 연결</Button>
                        </form>
                      )}
                      {!IS_STANDALONE && hasUnifiedKeys && (
                        <form action={connectInstagramAccountAction}>
                          <input type="hidden" name="method" value="unified_login" />
                          <Button type="submit">🆕 통합 로그인으로 연결하기 (새 앱 추천)</Button>
                        </form>
                      )}
                    </div>
                    {!IS_STANDALONE && !hasUnifiedKeys && (
                      <p className="text-[11px] text-emerald-300">위 「Meta 로그인 구성 ID」를 저장하면 통합 로그인 버튼이 나타납니다.</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Meta 앱 ID/Secret을 등록하면 연결 버튼이 나타납니다.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {SECTIONS.filter((s) => !(IS_STANDALONE && (s.providers.includes("apify") || s.providers.includes("pixabay")))).map((section) => (
          <div
            key={section.title}
            id={section.providers.includes("youtube_api_key") ? "youtube-api-key" : undefined}
            className="scroll-mt-24 rounded-2xl border border-[#262c3d] bg-[#161922] p-5 shadow-xs"
          >
            <div className="mb-3.5">
              <h2 className="text-sm font-bold text-slate-100">{section.title}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{section.description}</p>
            </div>
            <div className="space-y-3">
              {section.providers.map((provider) => (
                <Fragment key={provider}>
                  <ApiKeyRow
                    provider={provider}
                    label={PROVIDER_LABELS[provider]}
                    maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
                    helpUrl={PHOTO_KEY_HELP[provider]?.url}
                    helpLabel={PHOTO_KEY_HELP[provider]?.label}
                    guideId={guideFor(provider)}
                  />
                  {provider === "perplexity" && <div id="perplexity-settings" className="scroll-mt-24">
                    <PerplexityPreference key={user.id} userId={user.id} />
                  </div>}
                </Fragment>
              ))}
              {section.providers
                .filter((provider): provider is "pixabay" | "pexels" => (provider === "pixabay" || provider === "pexels") && keyMap.has(provider))
                .map((provider) => (
                  <PhotoKeyCheckButton key={`check-${provider}`} provider={provider} />
                ))}
            </div>
          </div>
        ))}

        {/* ⏰ 예약 발행 (v1.25) */}
        <div className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 shadow-xs">
          <div className="mb-3.5">
            <h2 className="text-sm font-bold text-slate-100">⏰ 예약 발행</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {scheduler.defaultMode === "cronjob"
                ? "예약한 글을 정한 시각에 자동으로 올리는 방식을 고릅니다. 기본은 「내 cron-job.org」(무료 — 아래에 키만 등록)이고, Vercel 유료(Pro)라면 「Vercel 예약 호출」을 켜고 고를 수 있습니다."
                : "예약한 글을 정한 시각에 자동으로 올리는 방식을 고릅니다. 기본은 「AIMaster 기본(Vercel)」이라 따로 할 일이 없고, 본인 계정으로 돌리고 싶으면 「내 cron-job.org」를 고르세요."}{" "}
              예약은 게시글 작성·수정 화면에서 하고, 즉시 게시는 방식과 상관없이 됩니다.
              {!IS_STANDALONE && " 카드뉴스 스튜디오 예약도 이 설정 하나로 함께 실행됩니다."}
            </p>
          </div>
          <SchedulerModePicker initialMode={scheduler.mode} defaultMode={scheduler.defaultMode} platformAvailable={scheduler.platformAvailable} hasKey={scheduler.hasKey} />
          <p className="mb-2 text-xs font-semibold text-slate-200">cron-job.org API 키 (「내 cron-job.org」를 쓸 때만)</p>
          <ol className="mb-3 list-decimal space-y-1 pl-4 text-xs text-slate-400">
            <li><a className="font-semibold text-pink-400 underline" href="https://console.cron-job.org/signup" target="_blank" rel="noopener noreferrer">cron-job.org</a> 무료 가입 → 이메일 인증 → 로그인</li>
            <li>콘솔 <strong className="text-slate-200">Settings → API</strong> → <strong className="text-slate-200">Create API key</strong> → 키 복사 (<strong className="text-slate-200">IP 제한은 켜지 마세요</strong>)</li>
            <li>아래에 붙여 넣고 저장 → 위에서 「내 cron-job.org」 선택. 이 키는 예약 기능이 있는 다른 프로그램에서도 그대로 씁니다.</li>
          </ol>
          <ApiKeyRow
            provider="cronjob_org_api_key"
            label={PROVIDER_LABELS.cronjob_org_api_key}
            maskedValue={keyMap.has("cronjob_org_api_key") ? maskApiKey(keyMap.get("cronjob_org_api_key")!) : null}
          />
        </div>

        {/* 📖 연동 매뉴얼 바로 보기 */}
        <div className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 shadow-xs">
          <div className="mb-3.5">
            <h2 className="text-sm font-bold text-slate-100">📖 연동 · 발급 매뉴얼 바로 보기</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              아래 버튼을 누르면 「연동 &amp; 사용 매뉴얼」 페이지의 해당 가이드 탭으로 바로 이동합니다.
            </p>
          </div>
          {IS_STANDALONE ? (
            <p className="text-xs text-slate-300">설치 키트의 <code>KIT/PLATFORMS.md</code>에 플랫폼별 가입·키 발급 방법이 있습니다.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {GUIDE_LINKS.map((guide) => (
                <GuideLinkButton key={guide.guideId} guideId={guide.guideId} label={guide.label} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
