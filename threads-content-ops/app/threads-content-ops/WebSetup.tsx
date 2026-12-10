"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, Copy, ExternalLink } from "lucide-react";
import { IS_STANDALONE } from "@/lib/deployment";
import SchedulerModePicker from "./SchedulerModePicker";
import { PhotoKeyCheck } from "./PhotoKeyCheck";
import { PerplexityPreference } from "./PerplexityPreference";
import {
  deleteMemberCredential,
  disconnectThreadsAccount,
  saveMemberCredentials,
  startThreadsOAuth,
} from "./web-actions";

type Provider = "openai" | "perplexity" | "gemini" | "anthropic" | "replicate" | "youtube_api_key" | "coupang_access_key" | "coupang_secret_key" | "aliexpress_app_key" | "aliexpress_app_secret" | "aliexpress_tracking_id" | "toss_access_key" | "toss_secret_key" | "toss_publisher_id" | "threads_app_id" | "threads_app_secret" | "cronjob_org_api_key" | "pixabay" | "pexels";
type SavePayload = {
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
};
type ConnectedAccount = { id: string; username: string | null; tokenExpiresAt: string | null };

const PROVIDER_FIELD: Record<Provider, keyof SavePayload> = {
  openai: "openaiKey",
  youtube_api_key: "youtubeApiKey",
  perplexity: "perplexityKey",
  gemini: "geminiKey",
  anthropic: "anthropicKey",
  replicate: "replicateKey",
  coupang_access_key: "coupangAccessKey",
  coupang_secret_key: "coupangSecretKey",
  aliexpress_app_key: "aliexpressAppKey",
  aliexpress_app_secret: "aliexpressAppSecret",
  aliexpress_tracking_id: "aliexpressTrackingId",
  toss_access_key: "tossAccessKey",
  toss_secret_key: "tossSecretKey",
  toss_publisher_id: "tossPublisherId",
  threads_app_id: "threadsAppId",
  threads_app_secret: "threadsAppSecret",
  cronjob_org_api_key: "cronjobOrgKey",
  pixabay: "pixabayKey",
  pexels: "pexelsKey",
};


const PLATFORM_LINKS: Partial<Record<Provider, { keyUrl: string; keyLabel: string; signupUrl: string; signupLabel: string }>> = {
  threads_app_id: {
    keyUrl: "https://developers.facebook.com/apps/",
    keyLabel: "🔑 Meta 앱 키 발급",
    signupUrl: "https://developers.facebook.com/",
    signupLabel: "🌐 Meta 개발자 콘솔",
  },
  openai: {
    keyUrl: "https://platform.openai.com/api-keys",
    keyLabel: "🔑 OpenAI 키 발급",
    signupUrl: "https://platform.openai.com/signup",
    signupLabel: "🌐 가입/콘솔",
  },
  perplexity: {
    keyUrl: "https://www.perplexity.ai/settings/api",
    keyLabel: "🔑 Perplexity 키 발급",
    signupUrl: "https://www.perplexity.ai/",
    signupLabel: "🌐 공식 사이트",
  },
  gemini: {
    keyUrl: "https://aistudio.google.com/app/apikey",
    keyLabel: "🔑 Gemini 키 발급",
    signupUrl: "https://aistudio.google.com/",
    signupLabel: "🌐 Google AI Studio",
  },
  anthropic: {
    keyUrl: "https://console.anthropic.com/settings/keys",
    keyLabel: "🔑 Claude 키 발급",
    signupUrl: "https://console.anthropic.com/",
    signupLabel: "🌐 Anthropic 콘솔",
  },
  replicate: {
    keyUrl: "https://replicate.com/account/api-tokens",
    keyLabel: "🔑 Replicate 키 발급",
    signupUrl: "https://replicate.com/signin",
    signupLabel: "🌐 회원가입",
  },
  pixabay: {
    keyUrl: "https://pixabay.com/api/docs/",
    keyLabel: "🔑 Pixabay 키 발급",
    signupUrl: "https://pixabay.com/accounts/register/",
    signupLabel: "🌐 무료 가입",
  },
  pexels: {
    keyUrl: "https://www.pexels.com/api/new/",
    keyLabel: "🔑 Pexels 키 발급",
    signupUrl: "https://www.pexels.com/onboarding/",
    signupLabel: "🌐 무료 가입",
  },
  youtube_api_key: {
    keyUrl: "https://console.cloud.google.com/apis/credentials",
    keyLabel: "🔑 YouTube 키 발급",
    signupUrl: "https://console.cloud.google.com/",
    signupLabel: "🌐 Cloud 콘솔",
  },
  coupang_access_key: {
    keyUrl: "https://partners.coupang.com/#affiliate/api",
    keyLabel: "🔑 쿠팡 API 키 발급",
    signupUrl: "https://partners.coupang.com/",
    signupLabel: "🌐 파트너스 가입",
  },
  aliexpress_app_key: {
    keyUrl: "https://portals.aliexpress.com/",
    keyLabel: "🔑 알리 API 키 발급",
    signupUrl: "https://portals.aliexpress.com/",
    signupLabel: "🌐 포털 가입",
  },
  toss_access_key: {
    keyUrl: "https://business.toss.im/",
    keyLabel: "🔑 토스 키 발급",
    signupUrl: "https://business.toss.im/",
    signupLabel: "🌐 비즈니스 가입",
  },
  cronjob_org_api_key: {
    keyUrl: "https://console.cron-job.org/api",
    keyLabel: "🔑 cron-job 키 발급",
    signupUrl: "https://console.cron-job.org/signup",
    signupLabel: "🌐 무료 가입",
  },
};

const GUIDES = [
  ["1c5c24e2-15d4-49b8-b907-0ac6843dee3a", "OpenAI API 키 발급받기"],
  ["343996d3-8c77-455d-9bd4-54bcd47a34cd", "Threads 계정 연동하기"],
  ["117ffedb-c554-458a-9b92-e9ed6ee33988", "쿠팡 파트너스 API 발급받기"],
  ["0eb4180e-a076-4ee6-b75e-6b3c3c9ec442", "알리익스프레스 API 키 발급받기"],
  ["de6e2878-1615-455a-a219-c9b0b3d0795a", "토스쇼핑 쉐어링크 API 키 발급받기"],
  ["1df95d8b-6a27-4de0-b1d9-8bbc218534ad", "Perplexity API 키 발급받기"],
] as const;

export default function WebSetup({
  userId,
  connectedAccounts: initialAccounts,
  maskedCredentials,
  redirectUri,
  scheduler,
}: {
  userId: string;
  connectedAccounts: ConnectedAccount[];
  maskedCredentials: Record<string, string>;
  redirectUri: string;
  scheduler?: { mode: "vercel" | "cronjob"; defaultMode: "vercel" | "cronjob"; platformAvailable: boolean };
}) {
  const [message, setMessage] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [saving, setSaving] = useState<Provider | null>(null);
  const [removing, setRemoving] = useState<Provider | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [credentials, setCredentials] = useState(maskedCredentials);
  const [editing, setEditing] = useState<Provider | null>(null);
  const [connectedAccounts, setConnectedAccounts] = useState(initialAccounts);

  const save = async (provider: Provider, value: string) => {
    if (!value.trim()) return;
    setSaving(provider);
    setMessage("");
    try {
      const normalized = value.trim();
      await saveMemberCredentials({ [PROVIDER_FIELD[provider]]: normalized } as SavePayload);
      setCredentials((previous) => ({ ...previous, [provider]: maskCredential(normalized) }));
      setEditing(null);
      setMessage("연동 정보를 저장했습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "연동 정보 저장에 실패했습니다.");
    } finally {
      setSaving(null);
    }
  };

  const remove = async (provider: Provider) => {
    if (!window.confirm("저장된 연동 정보를 삭제할까요? 이 작업은 되돌릴 수 없습니다.")) return;
    setRemoving(provider);
    setMessage("");
    try {
      await deleteMemberCredential(provider);
      setCredentials((previous) => {
        const next = { ...previous };
        delete next[provider];
        return next;
      });
      setEditing(null);
      setMessage("연동 정보를 삭제했습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "연동 정보 삭제에 실패했습니다.");
    } finally {
      setRemoving(null);
    }
  };

  const copyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopyStatus("주소를 복사했습니다.");
    } catch {
      setCopyStatus("주소를 선택해 직접 복사해 주세요.");
    }
  };

  const connect = async () => {
    setMessage("");
    try {
      const { authorizeUrl } = await startThreadsOAuth();
      window.location.assign(authorizeUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "계정 연결을 시작하지 못했습니다.");
    }
  };

  const disconnect = async (account: ConnectedAccount) => {
    if (!window.confirm("연결된 Threads 계정을 해제할까요? 저장된 초안과 발행 이력은 삭제하지 않습니다.")) return;
    setDisconnecting(true);
    setMessage("");
    try {
      await disconnectThreadsAccount(account.id);
      setConnectedAccounts((previous) => previous.filter((item) => item.id !== account.id));
      setMessage("Threads 계정 연결을 해제했습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "계정 연결 해제에 실패했습니다.");
    } finally {
      setDisconnecting(false);
    }
  };

  return <div className="space-y-5">
    <section className="rounded-2xl border p-4 shadow-sm sm:p-5 border-sky-200 bg-sky-50">
      <SectionTitle title="Threads 앱 설정·연동" description="게시글을 자동으로 게시할 Threads 계정을 연결합니다(OAuth)." />
      <div className="mb-4 space-y-2 text-xs leading-relaxed text-neutral-600">
        <p>Meta 앱이 개발(Development) 모드이면, 앱의 역할 메뉴에서 테스터로 등록한 본인 계정만 연결할 수 있습니다.</p>
        <p><span className="font-semibold text-neutral-800">Meta 앱 대시보드 → 사용 사례 → Threads API 액세스 → 설정</span>의 <span className="font-semibold text-neutral-800">유효한 OAuth 리디렉션 URI</span>에 아래 주소를 한 글자도 바꾸지 않고 추가한 뒤 저장하세요. 웹훅 URL이나 Facebook 로그인 URL 칸에 넣으면 연결되지 않습니다.</p>
        <div className="rounded-lg border border-sky-200 bg-white p-3">
          <p className="mb-1 font-semibold text-slate-800">OAuth 리디렉션 URI</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all text-slate-700">{redirectUri}</code>
            <button type="button" onClick={() => void copyRedirectUri()} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-sky-300 px-3 font-semibold text-sky-800 hover:bg-sky-50">
              <Copy size={14} aria-hidden="true" /> 복사
            </button>
          </div>
          {copyStatus && <p role="status" className="mt-1 text-slate-700">{copyStatus}</p>}
        </div>
        <p>그 다음 역할 메뉴에서 연결할 Threads 계정을 테스터로 추가하고, 앱 ID와 앱 시크릿 코드를 저장한 뒤 연결을 시작하세요.</p>
      </div>
      <div className="space-y-3 border-t border-sky-200 pt-4">
        <h3 className="text-sm font-semibold text-slate-900">Threads 앱 ID · 시크릿 코드 입력</h3>
        <CredentialRow provider="threads_app_id" label="Threads 앱 ID (Meta 앱 설정 > 기본 설정 하단의 Threads 앱 ID)" maskedValue={credentials.threads_app_id} editing={editing === "threads_app_id"} saving={saving === "threads_app_id"} removing={removing === "threads_app_id"} onEdit={setEditing} onSave={save} onDelete={remove} />
        <CredentialRow provider="threads_app_secret" label="Threads 앱 시크릿 코드 (기본 설정 하단의 Threads 앱 시크릿 코드)" maskedValue={credentials.threads_app_secret} editing={editing === "threads_app_secret"} saving={saving === "threads_app_secret"} removing={removing === "threads_app_secret"} onEdit={setEditing} onSave={save} onDelete={remove} />
      </div>
      <div className="mt-4 rounded-lg border border-sky-200 bg-white p-4">
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Threads 계정 연결</h3>
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-neutral-500">연결된 계정 {connectedAccounts.length ? `(${connectedAccounts.length})` : ""}</p><button type="button" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-[#ffffff] hover:bg-sky-700" onClick={() => void connect()}>Threads 계정 추가 연결</button></div>
          {connectedAccounts.length ? <div className="space-y-2">{connectedAccounts.map((account) => <div key={account.id} className="rounded-lg border border-neutral-200 p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-base font-medium text-neutral-900"><CheckCircle2 size={18} aria-hidden="true" className="text-emerald-600" />@{account.username ?? "Threads 계정"}</p>{account.tokenExpiresAt && <p className="mt-1 text-xs text-neutral-500">토큰 만료: {new Date(account.tokenExpiresAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</p>}</div><button type="button" aria-busy={disconnecting} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#e7000b] px-4 py-2 text-sm font-medium text-[#ffffff] transition-colors hover:bg-[#c90009] disabled:cursor-not-allowed disabled:bg-[#f3a0a5]" disabled={disconnecting} onClick={() => void disconnect(account)}>{disconnecting ? "해제 중…" : "연결 해제"}</button></div></div>)}</div> : <p className="text-sm text-neutral-600">앱 ID와 앱 시크릿을 모두 저장한 뒤 첫 Threads 계정을 연결하세요.</p>}
        </div>
      </div>
    </section>

    <section className="rounded-2xl border p-4 shadow-sm sm:p-5 border-indigo-200 bg-indigo-50">
      <SectionTitle title="콘텐츠 생성 AI 키" description="초안 작성, 영상 분석, 화제 검색에 쓰는 본인의 API 키를 등록하세요." />
      <div className="space-y-3">
        <CredentialRow provider="openai" label="OpenAI API 키" maskedValue={credentials.openai} editing={editing === "openai"} saving={saving === "openai"} removing={removing === "openai"} onEdit={setEditing} onSave={save} onDelete={remove} />
        <CredentialRow provider="gemini" label="Google Gemini API 키 (영상 분석)" maskedValue={credentials.gemini} editing={editing === "gemini"} saving={saving === "gemini"} removing={removing === "gemini"} onEdit={setEditing} onSave={save} onDelete={remove} />
        <CredentialRow provider="perplexity" label="Perplexity API 키 (화제 검색)" maskedValue={credentials.perplexity} editing={editing === "perplexity"} saving={saving === "perplexity"} removing={removing === "perplexity"} onEdit={setEditing} onSave={save} onDelete={remove} />
        <PerplexityPreference key={userId} userId={userId} />
        <details className="group rounded-lg border border-indigo-200 bg-white">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 text-indigo-900 hover:bg-indigo-50">
            Claude · Replicate 키
            <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="space-y-3 p-3 pt-0">
            <CredentialRow provider="anthropic" label="Claude API 키 (글 생성)" maskedValue={credentials.anthropic} editing={editing === "anthropic"} saving={saving === "anthropic"} removing={removing === "anthropic"} onEdit={setEditing} onSave={save} onDelete={remove} />
            <CredentialRow provider="replicate" label="Replicate API 키 (이미지 생성)" maskedValue={credentials.replicate} editing={editing === "replicate"} saving={saving === "replicate"} removing={removing === "replicate"} onEdit={setEditing} onSave={save} onDelete={remove} />
          </div>
        </details>
      </div>
    </section>

    {/* v2.17: 작성 탭 「📷 무료 사진」 키(공용 user_api_keys — 감성 글귀·INSTA·쓰레드 포스팅에서 넣은 키 그대로) */}
    <section className="rounded-2xl border p-4 shadow-sm sm:p-5 border-emerald-200 bg-emerald-50" data-photo-keys>
      <SectionTitle title="📷 글 첨부 무료 사진 (선택)" description="콘텐츠 생성 「📷 무료 사진」에서 씁니다. 무료 발급입니다(pixabay.com/api/docs). 다른 프로그램에서 이미 넣었다면 「등록됨」입니다." />
      <div className="space-y-3">
        <CredentialRow provider="pixabay" label="Pixabay API 키" maskedValue={credentials.pixabay} editing={editing === "pixabay"} saving={saving === "pixabay"} removing={removing === "pixabay"} onEdit={setEditing} onSave={save} onDelete={remove} />
        {/* 2026-12-06 주인님 지시: Pexels가 API 신규 발급을 중지해 화면에서 숨김(기존 등록 키는 사진 검색에서 그대로 사용)
        <CredentialRow provider="pexels" label="Pexels API 키" maskedValue={credentials.pexels} editing={editing === "pexels"} saving={saving === "pexels"} removing={removing === "pexels"} onEdit={setEditing} onSave={save} onDelete={remove} /> */}
        {(["pixabay"] as const).filter((provider) => Boolean(credentials[provider])).map((provider) => <PhotoKeyCheck key={provider} provider={provider} />)}
      </div>
    </section>

    <section className="rounded-2xl border p-4 shadow-sm sm:p-5 border-amber-200 bg-amber-50">
      <SectionTitle title="⏰ 예약 발행" description={scheduler?.defaultMode === "cronjob" ? "예약한 글을 정한 시각에 자동으로 올리는 방식을 고릅니다. 기본은 「내 cron-job.org」(무료 — 아래에 키만 등록)이고, Vercel 유료(Pro)라면 「Vercel 예약 호출」을 켜고 고를 수 있습니다. 예약은 콘텐츠 생성·보관함에서 하고, 「지금 발행」은 방식과 상관없이 됩니다." : "예약한 글을 정한 시각에 자동으로 올리는 방식을 고릅니다. 기본은 「AIMaster 기본(Vercel)」이라 따로 할 일이 없고, 본인 계정으로 돌리고 싶으면 「내 cron-job.org」를 고르세요. 예약은 콘텐츠 생성·보관함에서 하고, 「지금 발행」은 방식과 상관없이 됩니다."} />
      {scheduler && <SchedulerModePicker initialMode={scheduler.mode} defaultMode={scheduler.defaultMode} platformAvailable={scheduler.platformAvailable} hasKey={Boolean(credentials.cronjob_org_api_key)} />}
      <p className="mb-2 text-xs font-semibold text-neutral-800">cron-job.org API 키 (「내 cron-job.org」를 쓸 때만)</p>
      <ol className="mb-3 list-decimal space-y-1 pl-4 text-xs text-neutral-600">
        <li><a className="font-semibold underline" href="https://console.cron-job.org/signup" target="_blank" rel="noopener noreferrer">cron-job.org</a> 무료 가입 → 이메일 인증 → 로그인</li>
        <li>콘솔 <strong>Settings → API</strong> → <strong>Create API key</strong> → 키 복사 (<strong>IP 제한은 켜지 마세요</strong>)</li>
        <li>아래에 붙여 넣고 저장 → 위에서 「내 cron-job.org」 선택. 이 키는 예약 기능이 있는 다른 프로그램에서도 그대로 씁니다.</li>
      </ol>
      <div className="space-y-3">
        <CredentialRow provider="cronjob_org_api_key" label="cron-job.org API 키" maskedValue={credentials.cronjob_org_api_key} editing={editing === "cronjob_org_api_key"} saving={saving === "cronjob_org_api_key"} removing={removing === "cronjob_org_api_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
      </div>
    </section>

    <section className="rounded-2xl border p-4 shadow-sm sm:p-5 border-violet-200 bg-violet-50">
      <h2 className="mb-1 text-sm font-bold text-neutral-900">📖 연동 매뉴얼</h2>
      <p className="mb-4 text-xs text-neutral-500">API 키와 플랫폼 연동 방법을 새 창에서 확인할 수 있습니다.</p>
      {IS_STANDALONE ? <p className="text-xs text-neutral-600">설치 키트의 <code>KIT/PLATFORMS.md</code>에 플랫폼별 가입·키 발급 방법이 있습니다.</p> : <div className="flex flex-wrap gap-2">{GUIDES.map(([id, label]) => <button key={id} type="button" onClick={() => window.open(`/guides/${id}`, "_blank", "noopener,noreferrer")} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50">{label}<ExternalLink size={13} aria-hidden="true" /></button>)}</div>}
    </section>

    <details className="group rounded-2xl border border-slate-200 bg-white">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 text-slate-800 hover:bg-slate-50">
        YouTube · 쇼핑 제휴 연동
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-4 pb-4">
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <SectionTitle title="YouTube 콘텐츠 소스" description="YouTube 채널과 영상 기반 콘텐츠 수집 작업에 사용할 API 키입니다." />
          <CredentialRow provider="youtube_api_key" label="YouTube Data API 키" maskedValue={credentials.youtube_api_key} editing={editing === "youtube_api_key"} saving={saving === "youtube_api_key"} removing={removing === "youtube_api_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
        </section>
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <SectionTitle title="쿠팡 파트너스" description="상품 소스와 제휴 콘텐츠 작업에 사용할 Access Key와 Secret Key입니다." />
          <div className="space-y-3">
            <CredentialRow provider="coupang_access_key" label="쿠팡 파트너스 Access Key" maskedValue={credentials.coupang_access_key} editing={editing === "coupang_access_key"} saving={saving === "coupang_access_key"} removing={removing === "coupang_access_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
            <CredentialRow provider="coupang_secret_key" label="쿠팡 파트너스 Secret Key" maskedValue={credentials.coupang_secret_key} editing={editing === "coupang_secret_key"} saving={saving === "coupang_secret_key"} removing={removing === "coupang_secret_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <SectionTitle title="🌏 알리익스프레스" description="상품 주소를 제휴 링크로 바꾸고 상품 이미지를 가져오는 데 쓰는 App Key·App Secret·Tracking ID입니다(portals.aliexpress.com에서 발급)." />
          <div className="space-y-3">
            <CredentialRow provider="aliexpress_app_key" label="알리익스프레스 App Key" maskedValue={credentials.aliexpress_app_key} editing={editing === "aliexpress_app_key"} saving={saving === "aliexpress_app_key"} removing={removing === "aliexpress_app_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
            <CredentialRow provider="aliexpress_app_secret" label="알리익스프레스 App Secret" maskedValue={credentials.aliexpress_app_secret} editing={editing === "aliexpress_app_secret"} saving={saving === "aliexpress_app_secret"} removing={removing === "aliexpress_app_secret"} onEdit={setEditing} onSave={save} onDelete={remove} />
            <CredentialRow provider="aliexpress_tracking_id" label="알리익스프레스 Tracking ID" maskedValue={credentials.aliexpress_tracking_id} editing={editing === "aliexpress_tracking_id"} saving={saving === "aliexpress_tracking_id"} removing={removing === "aliexpress_tracking_id"} onEdit={setEditing} onSave={save} onDelete={remove} />
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <SectionTitle title="🛍️ 토스쇼핑 쉐어링크" description="베스트·카테고리별·오늘의 특가 상품을 불러와 쉐어링크(제휴 링크)를 만드는 데 쓰는 Access Key·Secret Key·회원 연동 ID입니다." />
          <div className="space-y-3">
            <CredentialRow provider="toss_access_key" label="토스쇼핑 Access Key" maskedValue={credentials.toss_access_key} editing={editing === "toss_access_key"} saving={saving === "toss_access_key"} removing={removing === "toss_access_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
            <CredentialRow provider="toss_secret_key" label="토스쇼핑 Secret Key" maskedValue={credentials.toss_secret_key} editing={editing === "toss_secret_key"} saving={saving === "toss_secret_key"} removing={removing === "toss_secret_key"} onEdit={setEditing} onSave={save} onDelete={remove} />
            <CredentialRow provider="toss_publisher_id" label="토스쇼핑 회원 연동 ID" maskedValue={credentials.toss_publisher_id} editing={editing === "toss_publisher_id"} saving={saving === "toss_publisher_id"} removing={removing === "toss_publisher_id"} onEdit={setEditing} onSave={save} onDelete={remove} />
          </div>
        </section>
      </div>
    </details>

    {message && <p className="text-sm text-neutral-700" role="status" aria-live="polite">{message}</p>}
  </div>;
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return <div className="mb-4"><h2 className="text-sm font-bold text-neutral-900">{title}</h2><p className="mt-1 text-xs text-neutral-500">{description}</p></div>;
}

function CredentialRow({
  provider, label, maskedValue, editing, saving, removing, onEdit, onSave, onDelete,
}: {
  provider: Provider;
  label: string;
  maskedValue?: string;
  editing: boolean;
  saving: boolean;
  removing: boolean;
  onEdit: (provider: Provider | null) => void;
  onSave: (provider: Provider, value: string) => Promise<void>;
  onDelete: (provider: Provider) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const registered = Boolean(maskedValue);
  const links = PLATFORM_LINKS[provider];
  const linkStyle = "inline-flex min-h-11 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors";

  const actionButtons = links ? (
    <div className="flex items-center gap-1.5 flex-wrap">
      <a href={links.keyUrl} target="_blank" rel="noreferrer" className={`${linkStyle} border-sky-200 text-sky-800 hover:bg-sky-50`} title={`${label} 키 발급 공식 페이지로 이동`}>
        <span>{links.keyLabel}</span>
        <ExternalLink size={11} />
      </a>
      <a href={links.signupUrl} target="_blank" rel="noreferrer" className={`${linkStyle} border-slate-200 text-slate-700 hover:bg-slate-50`} title={`${label} 공식 회원가입/콘솔로 이동`}>
        <span>{links.signupLabel}</span>
        <ExternalLink size={11} />
      </a>
    </div>
  ) : null;

  if (registered && !editing) {
    return <div className="rounded-lg border border-neutral-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="text-sm font-bold text-neutral-900">{label}</p>
        <div className="flex flex-wrap items-center gap-2">
          {actionButtons}
          <div className="flex gap-1 text-xs font-semibold">
            <button type="button" className="inline-flex min-h-11 items-center rounded-lg px-2 text-sky-700 hover:bg-sky-50 hover:underline" onClick={() => onEdit(provider)}>수정</button>
            <button type="button" aria-busy={removing} className="inline-flex min-h-11 items-center rounded-lg px-2 text-red-600 hover:bg-red-50 hover:underline disabled:opacity-50" disabled={removing} onClick={() => void onDelete(provider)}>{removing ? "삭제 중…" : "삭제"}</button>
          </div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm"><span className="font-mono text-neutral-700 font-semibold bg-neutral-100 px-2 py-0.5 rounded">{maskedValue}</span><span className="text-emerald-700 text-xs font-bold">✓ 등록됨</span></div>
    </div>;
  }

  const inputId = `cred-${provider}`;
  return <div className="rounded-lg border border-neutral-200 bg-white p-3">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <label htmlFor={inputId} className="text-sm font-bold text-neutral-900">{label}</label>
      {actionButtons}
    </div>
    <div className="flex flex-col gap-2 sm:flex-row">
      <input id={inputId} className="min-h-11 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 font-mono" type="password" autoComplete="off" placeholder={registered ? "새 값을 입력하면 기존 값이 교체됩니다" : `${label} 입력`} value={value} onChange={(event) => setValue(event.target.value)} />
      <div className="flex gap-2"><button type="button" aria-busy={saving} className="btn-3d-amber min-h-11" disabled={saving || !value.trim()} onClick={() => void onSave(provider, value).then(() => setValue(""))}>{saving ? "저장 중…" : "저장"}</button>{registered && <button type="button" className="min-h-11 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50" onClick={() => { setValue(""); onEdit(null); }}>취소</button>}</div>
    </div>
  </div>;
}

function maskCredential(value: string) {
  if (value.length <= 8) return "•".repeat(value.length);
  return `${value.slice(0, 4)}${"•".repeat(Math.min(10, value.length - 8))}${value.slice(-4)}`;
}
