import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getKakaoAccount } from "@/lib/kakao/memberAccount";
import { resolveApiKey as resolveKakaoKey } from "@/lib/apiKeys";
import { PROVIDER_LABELS, maskApiKey } from "@/lib/apiKeys";
import { ApiKeyRow } from "@/components/settings/ApiKeyRow";
import { PerplexityPreference } from "@/components/settings/PerplexityPreference";
import { KakaoAccountSection } from "@/components/settings/KakaoAccountSection";
import { SmtpAccountSection } from "@/components/settings/SmtpAccountSection";
import { SolapiAccountSection } from "@/components/settings/SolapiAccountSection";
import { TelegramSection } from "@/components/settings/TelegramSection";
import { GuideLinkButton } from "@/components/settings/GuideLinkButton";
import type { ApiKeyProvider } from "@/types/database.types";
import { KAKAO_REDIRECT_NEW, KAKAO_REDIRECT_OLD } from "@/lib/oauthRedirect";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberSchedulerState } from "@/lib/schedulerMember/memberScheduler";
import { SchedulerModePicker } from "@/components/settings/SchedulerModePicker";

const TELEGRAM_PROGRAM_SLUG = "kakao-auto-posting";

// 카카오 로그인("나에게 보내기") 연동에 필요한 회원 본인의 카카오 앱 자격증명 — 2026-09-16부터
// 앱(운영자) 공용 카카오 앱 대신 회원 각자 본인 앱을 등록하는 BYOK 방식으로 전환했다(카카오
// 앱이 "비즈니스 앱 전환" 심사를 받지 않은 동안은 테스터로 등록된 계정만 로그인이 가능해,
// 공용 앱 하나로는 운영자 본인 외 다른 회원이 연결할 수 없었기 때문 — threads의
// meta_app_id/meta_app_secret 전환과 동일한 이유).
// kakao_js_key(2026-11-13): 리포트 「카카오톡 공유」 버튼도 회원 본인 카카오 앱으로 연다 — 같은 앱의 [앱 키 › JavaScript 키] +
// [플랫폼 › Web › 사이트 도메인]에 이 프로그램 주소 등록. 예전에는 운영자 앱 키(NEXT_PUBLIC_KAKAO_JS_KEY)를 썼다(최상위 규칙 위반).
const KAKAO_PROVIDERS: ApiKeyProvider[] = ["kakao_rest_api_key", "kakao_client_secret", "kakao_js_key"];

// 항목 옆 「발급 방법」 버튼(2026-11-13 전체 점검) — 맨 아래 「📖 연동 매뉴얼」 상자와 같은 매뉴얼 글을
// 각 키 입력 칸 바로 아래에서도 열 수 있게 한다. cron-job.org는 매뉴얼 글이 없어 넣지 않았다.
const PROVIDER_GUIDES: Partial<Record<ApiKeyProvider, { guideId: string; label: string }>> = {
  perplexity: { guideId: "1df95d8b-6a27-4de0-b1d9-8bbc218534ad", label: "Perplexity 키 발급 방법" },
  openai: { guideId: "1c5c24e2-15d4-49b8-b907-0ac6843dee3a", label: "OpenAI 키 발급 방법" },
  anthropic: { guideId: "d03f65c2-efbb-421f-a041-a075562e3b7a", label: "Claude 키 발급 방법" },
  gemini: { guideId: "f442cd37-f1e0-42a7-a3de-f9a9acf47cc4", label: "Gemini 키 발급 방법" },
};

// app/(main)/guides의 platform_guides.id — 이 프로그램이 실제로 쓰는 API/플랫폼에 해당하는
// 매뉴얼만 골랐다(naver-cafe-poster에서 만든 "연동 매뉴얼" 패턴을 전 서브프로젝트로 확장,
// 2026-09-13). 카카오 로그인("나에게 보내기")은 아직 매뉴얼이 없어 대상에서 뺐다.
const GUIDE_LINKS: { guideId: string; label: string }[] = [
  { guideId: "4042a4b3-e573-4baa-8f70-103f52b1cbbd", label: "카카오 플랫폼 계정 연동하기 (로그인·나에게 보내기)" },
  { guideId: "1df95d8b-6a27-4de0-b1d9-8bbc218534ad", label: "Perplexity API 키 발급받기" },
  { guideId: "1c5c24e2-15d4-49b8-b907-0ac6843dee3a", label: "OpenAI API 키 발급받기" },
  { guideId: "d03f65c2-efbb-421f-a041-a075562e3b7a", label: "Anthropic Claude API 키 발급받기" },
  { guideId: "f442cd37-f1e0-42a7-a3de-f9a9acf47cc4", label: "Google Gemini API 키 발급받기" },
  { guideId: "eb8f5eaf-6ef7-46b8-9b05-994e944fe69a", label: "SOLAPI(카카오톡 알림톡/친구톡) API 키 발급받기" },
  { guideId: "f43e8ebe-a930-4933-b965-7068b38d79aa", label: "텔레그램 봇 만들기" },
  { guideId: "1dbea19b-4c83-4453-ae41-0b59d7f27b5f", label: "네이버 메일(SMTP) 연동하기" },
];

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 성격별로 묶어서 어떤 키가 어떤 기능에 쓰이는지 한눈에 구분되도록 그룹핑한다
// (insta_auto_poster/settings/page.tsx와 동일 패턴).
const SECTIONS: { title: string; description: string; providers: ApiKeyProvider[] }[] = [
  {
    title: "🔍 뉴스/정보 검색 AI",
    description: "관심 주제와 관련된 최신 뉴스/정책/트렌드를 실시간으로 검색하는 데 쓰입니다. 필수입니다.",
    providers: ["perplexity"],
  },
  {
    title: "✍️ 콘텐츠 생성 AI",
    description: "검색된 정보를 카카오톡 발송용 요약과 웹 리포트 본문으로 정리하는 데 쓰입니다. 관심 주제마다 「AI 모델」에서 OpenAI·Claude·Gemini 중 하나를 고르고, 고른 플랫폼의 본인 키가 필요합니다(기본은 OpenAI GPT-6.1 Terra). Gemini를 고르면 아래 이미지용 Gemini 키를 함께 씁니다.",
    providers: ["openai", "anthropic"],
  },
  {
    title: "🎨 이미지 생성 AI",
    description: "리포트를 생성할 때마다 주제에 맞는 대표 이미지를 함께 만드는 데 쓰입니다. 필수입니다.",
    providers: ["gemini"],
  },
];

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ kakao_connected?: string; error?: string }>;
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const { kakao_connected, error } = await searchParams;

  const [{ data: keys }, { data: kakaoAccount }, { data: smtpAccount }, { data: solapiAccount }, { data: telegramLink }] =
    await Promise.all([
      supabase.from("user_api_keys").select("provider, api_key").eq("user_id", user.id),
      (async () => ({ data: await getKakaoAccount(supabase, user.id, await resolveKakaoKey(supabase, user.id, "kakao_rest_api_key")).then((a) => (a ? { nickname: a.nickname } : null)) }))(),
      supabase
        .from("user_smtp_accounts")
        // 다른 프로그램에서 이미 여러 개(예: Gmail+네이버) 등록해둔 경우를 대비해 배열로
        // 받는다 — .maybeSingle()은 행이 2개 이상이면 에러를 던진다.
        .select("id, smtp_host, smtp_port, smtp_user, from_name, is_active, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("user_solapi_accounts")
        .select("api_key, sender_phone, kakao_pf_id, rcs_brand_id, channel_friend_url, alimtalk_template_id")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("user_telegram_links")
        .select("bot_username")
        .eq("user_id", user.id)
        .eq("program_slug", TELEGRAM_PROGRAM_SLUG)
        .maybeSingle(),
    ]);

  const keyMap = new Map((keys ?? []).map((k) => [k.provider, k.api_key]));
  const scheduler = await memberSchedulerState(createAdminClient() as unknown as SupabaseClient, user.id);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-2xl font-semibold text-neutral-900">API 키 설정</h1>
      <p className="mb-6 text-sm text-neutral-600">
        정보 콘텐츠 생성 기능 사용 전 본인의 API 키를 등록해야 합니다.
      </p>

      {kakao_connected && (
        <div className="mb-5 rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-800">
          카카오 로그인이 성공적으로 연동되었습니다.
        </div>
      )}
      {error === "kakao_app_missing" && (
        <div className="mb-5 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          카카오 로그인으로 연동하려면 먼저 아래 &quot;💛 카카오 로그인으로 받기&quot; 섹션에서
          본인의 카카오 REST API 키를 등록해주세요.
        </div>
      )}
      {error && error !== "kakao_app_missing" && (
        <div className="mb-5 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          카카오 로그인 연동에 실패했습니다. 다시 시도해주세요.
        </div>
      )}

      <div className="space-y-5">
        {SECTIONS.map((section) => (
          <div key={section.title} className="rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
            <div className="mb-3">
              <h2 className="text-sm font-bold text-neutral-900">{section.title}</h2>
              <p className="text-xs text-neutral-500">{section.description}</p>
            </div>
            <div className="space-y-3">
              {section.providers.map((provider) => (
                <div key={provider} id={provider === "perplexity" ? "perplexity-settings" : undefined} className="space-y-1.5 scroll-mt-24">
                  <ApiKeyRow
                    provider={provider}
                    label={PROVIDER_LABELS[provider]}
                    maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
                  />
                  {PROVIDER_GUIDES[provider] && (
                    <GuideLinkButton guideId={PROVIDER_GUIDES[provider]!.guideId} label={PROVIDER_GUIDES[provider]!.label} />
                  )}
                  {provider === "perplexity" && <PerplexityPreference key={user.id} userId={user.id} />}
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className="rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
          <div className="mb-4 space-y-2 text-xs text-neutral-500">
            <p className="text-sm font-bold text-neutral-900">🔑 카카오 앱 등록 (카카오 로그인 연동용)</p>
            <GuideLinkButton guideId="4042a4b3-e573-4baa-8f70-103f52b1cbbd" label="카카오 앱 만들기·연동 방법" />
            <p>
              카카오 로그인은 developers.kakao.com에서 <b>본인 명의로 카카오 앱을 직접 만들고</b>
              아래 REST API 키를 등록해야 연동할 수 있습니다(앱이 카카오의 &quot;비즈니스 앱
              전환&quot; 심사를 받지 않은 동안은, 그 앱의 &quot;앱 설정 &gt; 카카오 로그인 &gt;
              보안&quot; 또는 &quot;역할&quot; 메뉴에서 테스터로 등록된 계정만 로그인을 완료할 수
              있으니, 본인 카카오 계정도 함께 테스터로 추가해주세요).
            </p>
            <p>
              앱 생성 후 &quot;제품 설정 &gt; 카카오 로그인 &gt; Redirect URI&quot;에 아래 콜백
              주소를 등록하고, &quot;앱 설정 &gt; 앱 키&quot;에서 REST API 키를 복사해 아래에
              입력해주세요. Client Secret은 &quot;보안 &gt; Client Secret&quot;을 활성화한
              경우에만 필요합니다(활성화하지 않았다면 비워둬도 됩니다).
            </p>
            {KAKAO_REDIRECT_OLD() !== KAKAO_REDIRECT_NEW && (
              <p className="font-semibold text-neutral-700">아래 두 주소를 모두 Redirect URI에 등록해주세요(기존 주소는 곧 정리될 예정이라 새 주소도 꼭 추가).</p>
            )}
            <code className="block break-all rounded bg-neutral-200 px-2 py-1.5 text-neutral-800">{KAKAO_REDIRECT_OLD()}</code>
            {KAKAO_REDIRECT_OLD() !== KAKAO_REDIRECT_NEW && (
              <code className="block break-all rounded bg-neutral-200 px-2 py-1.5 text-neutral-800">{KAKAO_REDIRECT_NEW}</code>
            )}
          </div>

          <div className="mb-4 space-y-3">
            {KAKAO_PROVIDERS.map((provider) => (
              <ApiKeyRow
                key={provider}
                provider={provider}
                label={PROVIDER_LABELS[provider]}
                maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
              />
            ))}
          </div>

          <KakaoAccountSection account={kakaoAccount ?? null} showNewCallback={KAKAO_REDIRECT_OLD() !== KAKAO_REDIRECT_NEW} />
        </div>

        <div className="rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
          <SolapiAccountSection account={solapiAccount ?? null} />
          <div className="mt-2">
            <GuideLinkButton guideId="eb8f5eaf-6ef7-46b8-9b05-994e944fe69a" label="SOLAPI 키 발급 방법" />
          </div>
          <p className="mt-3 border-t border-neutral-200 pt-3 text-xs text-neutral-500">
            리포트를 함께 받아볼 사람들은{" "}
            <a href="/recipients" className="font-medium text-yellow-700 hover:underline">
              카카오톡 수신자 목록
            </a>{" "}
            메뉴에서 등록/관리합니다.
          </p>
        </div>

        <div className="rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
          <SmtpAccountSection accounts={smtpAccount ?? []} />
          <div className="mt-2">
            <GuideLinkButton guideId="1dbea19b-4c83-4453-ae41-0b59d7f27b5f" label="네이버 메일(SMTP) 연동 방법" />
          </div>
        </div>

        <div className="rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
          <TelegramSection link={telegramLink ?? null} />
          <div className="mt-2">
            <GuideLinkButton guideId="f43e8ebe-a930-4933-b965-7068b38d79aa" label="텔레그램 봇 만드는 방법" />
          </div>
        </div>

        {/* ⏰ 정기 자동 생성 실행 방식(v1.21, 지침 docs/SCHEDULER_POLICY.md) — 예약 켜기/끄기는 「관심 주제」에서 주제마다 한다 */}
        <div className="rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-neutral-900">⏰ 예약 발행</h2>
            <p className="text-xs text-neutral-500">
              주제별 정기 자동 생성을 무엇으로 돌릴지 고릅니다. 기본은 「AIMaster 기본(Vercel)」이라 따로 할 일이 없고,
              본인 계정으로 돌리고 싶으면 「내 cron-job.org」를 고르세요. 예약 켜기/끄기는 「관심 주제」에서 주제마다 합니다. 주제에서 「💬 카카오톡」 칩을 켜 두면 예약으로 만든 리포트가 검토 없이 바로 카카오톡으로 발송되니, 확인 후 보내려면 텔레그램 칩만 켜 두세요.
            </p>
          </div>
          <SchedulerModePicker initialMode={scheduler.mode} platformAvailable={scheduler.platformAvailable} hasKey={scheduler.hasKey} />
          <p className="mb-2 text-xs font-semibold text-neutral-800">cron-job.org API 키 (「내 cron-job.org」를 쓸 때만)</p>
          <ol className="mb-3 list-decimal space-y-1 pl-4 text-xs text-neutral-600">
            <li><a className="font-semibold underline" href="https://console.cron-job.org/signup" target="_blank" rel="noopener noreferrer">cron-job.org</a> 무료 가입 → 이메일 인증 → 로그인</li>
            <li>콘솔 <strong>Settings → API</strong> → <strong>Create API key</strong> → 키 복사 (<strong>IP 제한은 켜지 마세요</strong>)</li>
            <li>아래에 붙여 넣고 저장 → 위에서 「내 cron-job.org」 선택. 이 키는 예약 기능이 있는 다른 프로그램에서도 그대로 씁니다.</li>
          </ol>
          <ApiKeyRow
            provider="cronjob_org_api_key"
            label={PROVIDER_LABELS.cronjob_org_api_key}
            maskedValue={keyMap.has("cronjob_org_api_key") ? maskApiKey(keyMap.get("cronjob_org_api_key")!) : null}
          />
        </div>

        <div className="rounded-2xl border-2 border-neutral-300 bg-neutral-100 p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-neutral-900">📖 연동 매뉴얼</h2>
            <p className="text-xs text-neutral-500">
              이 프로그램에서 사용하는 API 키·플랫폼 연동 방법을 팝업창으로 열어 옆에 두고 그대로
              따라 할 수 있습니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {GUIDE_LINKS.map((guide) => (
              <GuideLinkButton key={guide.guideId} guideId={guide.guideId} label={guide.label} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
