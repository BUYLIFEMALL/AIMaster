import { Fragment } from "react";
import { requireUser } from "@/lib/auth";
import { getThreadsAccountForUser } from "@/lib/threads/memberAccount";
import { createClient } from "@/lib/supabase/server";
import { PROVIDER_LABELS, maskApiKey } from "@/lib/apiKeys";
import { ApiKeyRow } from "@/components/settings/ApiKeyRow";
import { PerplexityPreference } from "@/components/settings/PerplexityPreference";
import { PhotoKeyCheckButton } from "@/components/settings/PhotoKeyCheckButton";
import { Button } from "@/components/ui/Button";
import { connectThreadsAccountAction, disconnectThreadsAccountAction } from "@/lib/actions/accounts";
import { SITE_ORIGIN, THREADS_REDIRECT_OLD } from "@/lib/oauthRedirect";
import { IS_STANDALONE } from "@/lib/deployment";
import { GuideLinkButton } from "@/components/settings/GuideLinkButton";
import { ThreadsMetaAddressSummary } from "@/components/settings/ThreadsMetaAddressSummary";
import type { ApiKeyProvider } from "@/types/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberSchedulerState } from "@/lib/posts/memberScheduler";
import { SchedulerModePicker } from "@/components/settings/SchedulerModePicker";

const PROVIDERS: ApiKeyProvider[] = ["openai", "gemini", "perplexity"];
const META_PROVIDERS: ApiKeyProvider[] = ["threads_app_id", "threads_app_secret"];

// app/(main)/guides의 platform_guides.id — 이 프로그램이 실제로 쓰는 API/플랫폼에 해당하는
// 매뉴얼만 골랐다(2026-09-13, naver-cafe-poster에서 시작된 플랫폼 표준을 그대로 적용).
const GUIDE_LINKS: { guideId: string; label: string }[] = [
  { guideId: "1c5c24e2-15d4-49b8-b907-0ac6843dee3a", label: "OpenAI API 키 발급받기" },
  { guideId: "f442cd37-f1e0-42a7-a3de-f9a9acf47cc4", label: "Google Gemini API 키 발급받기" },
  { guideId: "1df95d8b-6a27-4de0-b1d9-8bbc218534ad", label: "Perplexity API 키 발급받기" },
  { guideId: "343996d3-8c77-455d-9bd4-54bcd47a34cd", label: "쓰레드(Threads) 계정 연동하기" },
];

// threads-affiliate-poster의 /settings와 동일하게, "API키등록"과 "플랫폼연동"(Threads 계정
// 연결)을 별도 메뉴/페이지로 나누지 않고 한 화면에 섹션 블록으로 합쳤다 — 사이드바 메뉴도
// "API키등록·플랫폼연동" 하나로 합치면서 기존 /accounts 페이지를 여기로 흡수했다(2026-09-12).
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const { connected, error } = await searchParams;

  // v1.21: 다른 Threads 프로그램에서 연결한 공용 계정도 「연결됨」으로 보여 준다
  const [{ data: keys }, account] = await Promise.all([
    supabase.from("user_api_keys").select("provider, api_key").eq("user_id", user.id),
    getThreadsAccountForUser(user.id),
  ]);

  const keyMap = new Map((keys ?? []).map((k) => [k.provider, k.api_key]));
  // 예약 발행 실행 방식(v1.19): 기본 Vercel, 원하면 본인 cron-job.org. 지침: 루트 docs/SCHEDULER_POLICY.md
  const scheduler = await memberSchedulerState(createAdminClient() as unknown as SupabaseClient, user.id);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="mb-2 text-2xl font-bold text-slate-900 tracking-tight">API키등록·플랫폼연동</h1>
        <p className="text-sm text-slate-600">
          게시글/이미지 생성요청 전 본인의 API키를 등록하고, 게시글을 올릴 Threads 계정을
          연결해주세요.
        </p>
      </div>

      {connected && (
        <div className="rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-800">
          Threads 계정이 성공적으로 연결되었습니다.
        </div>
      )}
      {error === "meta_app_missing" && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          아래 「Threads 연결 설정」에서 본인의 Threads 앱 ID / Threads 앱 시크릿 코드를 먼저 저장해 주세요.
        </div>
      )}
      {error && error !== "meta_app_missing" && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          Threads 계정 연결에 실패했습니다. 다시 시도해주세요.
        </div>
      )}

      {/* 제거·삭제 콜백: 운영은 threads-affiliate-poster가 이 프로그램 데이터(threads_accounts)까지 처리하고, 독립 운영(배포 키트)은 이 사이트 자체 경로를 쓴다 */}
      <ThreadsMetaAddressSummary
        uninstallUrl={IS_STANDALONE ? `${SITE_ORIGIN}/api/threads/uninstall` : "https://threads-affiliate-poster.buylife.xyz/api/threads/uninstall"}
        deleteUrl={IS_STANDALONE ? `${SITE_ORIGIN}/api/threads/delete` : "https://threads-affiliate-poster.buylife.xyz/api/threads/delete"}
        title={account ? "🧵 Threads 연결 설정 · 연결됨" : "🧵 Threads 연결 설정"}
      >
        <div className="mt-5 space-y-5 border-t border-blue-200 pt-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Threads 앱 ID · 시크릿 코드 입력</h3>
            <p className="mt-1 text-xs text-neutral-600">
              위 ④에서 찾은 두 값을 넣고 저장하세요.
            </p>
            <div className="mt-3 space-y-3">
              {META_PROVIDERS.map((provider) => (
                <ApiKeyRow
                  key={provider}
                  provider={provider}
                  label={PROVIDER_LABELS[provider]}
                  maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
                />
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-neutral-900">Threads 계정 연결</h3>
            <p className="mt-1 text-xs text-neutral-600">
              위 ①~⑤를 마치고 두 값을 저장했다면 연결 버튼을 누르세요. 테스터로 추가한 계정만 연결됩니다.
            </p>
            <div role="note" className="mt-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-amber-900">
              <p className="text-sm font-bold">⚠️ 연결할 Threads 계정으로 먼저 로그인하세요</p>
              <p className="mt-1 text-xs leading-relaxed">
                계정이 여러 개라면 <b>threads.com에서 연결할 계정으로 로그인한 상태</b>에서 연결 버튼을 누르세요. 그러지 않으면 이전에
                로그인한 계정이 연결 화면에 표시됩니다.
              </p>
              <p className="mt-2 text-xs leading-relaxed">
                연결 버튼은 기본 콜백 주소 <code className="break-all rounded bg-white/70 px-1">{THREADS_REDIRECT_OLD()}</code>로
                연결합니다. 이 주소가 Meta 앱의 리디렉션 콜백 URL에 있어야 하며, 새 주소도 함께 등록해 두세요. 연결 중{" "}
                <b>&lsquo;URL이 차단됨&rsquo;</b>이 뜨면 이 기본 주소를 Meta 앱에 추가한 뒤 연결 버튼을 다시 누르세요.
              </p>
            </div>
            <div className="mt-3 rounded-lg border border-blue-200 bg-white p-4">
              {account ? (
                <div>
                  <p className="text-sm text-neutral-500">연결된 계정</p>
                  <p className="mt-1 text-lg font-medium text-neutral-900">
                    @{account.username ?? account.threads_user_id}
                  </p>
                  {account.source === "shared" && account.connected_via && account.connected_via !== "auto-threads-posting" && (
                    <p className="mt-1 text-xs text-neutral-500">다른 프로그램({account.connected_via})에서 연결한 계정을 함께 사용 중입니다.</p>
                  )}
                  {account.token_expires_at && (
                    <p className="mt-1 text-xs text-neutral-500">
                      토큰 만료: {new Date(account.token_expires_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-neutral-500">연결을 해제하면 이 계정을 함께 쓰는 다른 Threads 프로그램에서도 해제됩니다.</p>
                  <form action={disconnectThreadsAccountAction} className="mt-2">
                    <Button type="submit" variant="danger">
                      연결 해제
                    </Button>
                  </form>
                </div>
              ) : (
                <div>
                  <p className="mb-4 text-sm text-neutral-600">
                    게시글을 자동으로 게시하려면 Threads 계정을 연결해야 합니다.
                  </p>
                  <form action={connectThreadsAccountAction}>
                    <Button type="submit">Threads 계정 연결하기</Button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </ThreadsMetaAddressSummary>

      <section className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-5 shadow-sm">
        <div className="mb-3">
          <h2 className="text-sm font-bold text-indigo-950">🤖 콘텐츠 생성 AI 키</h2>
          <p className="text-xs text-indigo-900/75">게시글 작성, 카드뉴스 이미지 생성, 실시간 주제 수집에 쓰이는 AI 키입니다</p>
        </div>
        <div className="space-y-3">
          {PROVIDERS.map((provider) => (
            <Fragment key={provider}>
              <ApiKeyRow
                provider={provider}
                label={PROVIDER_LABELS[provider]}
                maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
              />
              {provider === "perplexity" && <PerplexityPreference key={user.id} userId={user.id} />}
            </Fragment>
          ))}
        </div>
      </section>

      {/* v1.29: 글 첨부 이미지 무료 사진 키(공용 user_api_keys — 감성 글귀·INSTA에서 넣은 키 그대로 재사용) */}
      <section className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-5 shadow-sm" data-photo-keys>
        <div className="mb-3">
          <h2 className="text-sm font-bold text-emerald-950">📷 글 첨부 무료 사진 (선택)</h2>
          <p className="text-xs text-emerald-900/75">
            새 글의 「무료 사진으로 추가」에서 씁니다. 무료 발급:{" "}
            <a href="https://pixabay.com/api/docs/" target="_blank" rel="noopener noreferrer" className="underline">Pixabay 키 받기</a>
            {/* 2026-12-06 주인님 지시: Pexels가 API 신규 발급을 중지해 화면에서 숨김(기존 등록 키는 사진 검색에서 그대로 사용)
            {" · "}
            <a href="https://www.pexels.com/api/" target="_blank" rel="noopener noreferrer" className="underline">Pexels 키 받기</a> */}
            . 다른 프로그램(감성 글귀·INSTA)에서 이미 넣었다면 「등록됨」입니다.
          </p>
        </div>
        <div className="space-y-3">
          {/* 2026-12-06 Pexels 칸 숨김: 원래 (["pixabay", "pexels"] as const) */}
          {(["pixabay"] as const).map((provider) => (
            <ApiKeyRow
              key={provider}
              provider={provider}
              label={PROVIDER_LABELS[provider]}
              maskedValue={keyMap.has(provider) ? maskApiKey(keyMap.get(provider)!) : null}
            />
          ))}
          {(["pixabay"] as const)
            .filter((provider) => keyMap.has(provider))
            .map((provider) => (
              <PhotoKeyCheckButton key={`check-${provider}`} provider={provider} />
            ))}
        </div>
      </section>

      <section className="rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-5 shadow-sm">
        <div className="mb-3">
          <h2 className="text-sm font-bold text-amber-950">⏰ 예약 발행</h2>
          <p className="text-xs text-amber-900/80">
            {IS_STANDALONE
              ? "예약한 글을 정한 시각에 자동으로 올리는 방식을 고릅니다. 기본은 「내 cron-job.org」입니다(Vercel 무료 요금제는 하루 1번만 실행돼 예약에 쓸 수 없음). 아래에 cron-job.org 키를 넣고 고르세요."
              : "예약한 글을 정한 시각에 자동으로 올리는 방식을 고릅니다. 기본은 「AIMaster 기본(Vercel)」이라 따로 할 일이 없고, 본인 계정으로 돌리고 싶으면 「내 cron-job.org」를 고르세요."} 예약은 새 게시글 작성·수정 화면에서 하고, 즉시 게시는 방식과 상관없이 됩니다.
          </p>
        </div>
        <SchedulerModePicker initialMode={scheduler.mode} platformAvailable={scheduler.platformAvailable} hasKey={scheduler.hasKey} />
        <p className="mb-2 text-xs font-semibold text-amber-950">cron-job.org API 키 (「내 cron-job.org」를 쓸 때만)</p>
        <ol className="mb-3 list-decimal space-y-1 pl-4 text-xs text-amber-900/80">
          <li><a className="font-semibold underline" href="https://console.cron-job.org/signup" target="_blank" rel="noopener noreferrer">cron-job.org</a> 무료 가입 → 이메일 인증 → 로그인</li>
          <li>콘솔 <strong>Settings → API</strong> → <strong>Create API key</strong> → 키 복사 (<strong>IP 제한은 켜지 마세요</strong>)</li>
          <li>아래에 붙여 넣고 저장 → 위에서 「내 cron-job.org」 선택. 이 키는 예약 기능이 있는 다른 프로그램에서도 그대로 씁니다.</li>
        </ol>
        <ApiKeyRow
          provider="cronjob_org_api_key"
          label={PROVIDER_LABELS.cronjob_org_api_key}
          maskedValue={keyMap.has("cronjob_org_api_key") ? maskApiKey(keyMap.get("cronjob_org_api_key")!) : null}
        />
      </section>

      {/* 매뉴얼은 AIMaster 메인 사이트 글이라 독립 운영(배포 키트)에서는 숨긴다 — 배포판 안내는 KIT/README.md */}
      {!IS_STANDALONE && (
      <section className="rounded-2xl border-2 border-violet-200 bg-violet-50/70 p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-sm font-bold text-violet-950">📖 연동 매뉴얼</h2>
          <p className="text-xs text-violet-900/75">
            이 프로그램에서 사용하는 API 키·플랫폼 연동 방법을 팝업창으로 열어 옆에 두고 그대로
            따라 할 수 있습니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {GUIDE_LINKS.map((guide) => (
            <GuideLinkButton key={guide.guideId} guideId={guide.guideId} label={guide.label} />
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
