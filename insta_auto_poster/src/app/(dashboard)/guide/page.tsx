import Link from "next/link";
import { CopyAddress } from "@/components/settings/CopyAddress";
import { GuideWorkbookTabs, type WorkbookTabKey } from "@/components/guide/GuideWorkbookTabs";
import { FACEBOOK_REDIRECT_NEW, FACEBOOK_REDIRECT_OLD, SITE_ORIGIN, UNIFIED_REDIRECT } from "@/lib/oauthRedirect";
import { APP_VERSION } from "@/lib/version";
import { IS_STANDALONE } from "@/lib/deployment";
import { INSTAGRAM_GUIDE_ID, getSettingsManualItems } from "@/lib/settingsManualItems";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata = {
  title: "연동 & 사용 매뉴얼 | INSTA 포스팅 자동화",
  description: "인스타그램 Meta 계정 연동, API 키 발급 요약, 1분 사용법과 핵심 FAQ를 한곳에 모은 매뉴얼",
};

const API_KEY_ROLES: Record<string, string> = {
  OpenAI: "캡션·해시태그 생성 (Claude와 택1)",
  Claude: "캡션·카드뉴스 문구 (OpenAI와 택1)",
  Gemini: "피드·카드뉴스 AI 이미지 생성",
  Perplexity: "실시간 트렌드 주제 수집",
  Pixabay: "카드뉴스 무료 배경 사진 (선택)",
  // Pexels: "카드뉴스 무료 배경 사진 (선택)", // 2026-12-06 주인님 지시: Pexels 신규 API 발급 중지로 숨김
};

export default async function GuidePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab: WorkbookTabKey =
    tab === "usage" ? "usage" : tab === "faq" ? "faq" : "connect";

  const apiKeyItems = getSettingsManualItems().filter((it) => it.id !== INSTAGRAM_GUIDE_ID);
  const focusItemId =
    tab && (tab === INSTAGRAM_GUIDE_ID || apiKeyItems.some((it) => it.id === tab))
      ? tab
      : undefined;
  const fbOldHost = new URL(FACEBOOK_REDIRECT_OLD()).host;
  const oldHost = fbOldHost.endsWith("buylife.xyz") ? null : fbOldHost;

  /* 탭 1: 연동 · API 키 */
  const connectNode = (
    <div className="space-y-5">
      {/* 인스타 계정 연동 핵심 카드 */}
      <section
        id={`guide-item-${INSTAGRAM_GUIDE_ID}`}
        className={`scroll-mt-20 rounded-2xl border border-emerald-500/35 bg-[#161922] p-5 sm:p-6 space-y-4 ${
          focusItemId === INSTAGRAM_GUIDE_ID ? "ring-2 ring-emerald-400/50" : ""
        }`}
        data-new-meta-app-guide
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
            <span>🧭</span> 인스타그램(Meta) 계정 연동
          </h2>
          <span className="text-[11px] text-slate-400">
            비즈니스·크리에이터 계정 전용 (개인 계정 불가)
          </span>
        </div>

        {/* 주인님 확정 7단계 문구 원문 보존 */}
        {!IS_STANDALONE && (
          <div
            className="space-y-3 rounded-xl border border-emerald-500/35 bg-[#0d0f17]/80 p-4 text-xs leading-relaxed text-slate-200"
            data-connection-steps
          >
            <p className="text-sm font-bold text-slate-100">🆕 인스타 연결 방식 2가지</p>
            <div className="space-y-1.5">
              <p className="font-bold text-emerald-300">1. 통합 로그인 (추천)</p>
              <p className="text-slate-300">
                Facebook 페이지가 없어도 연결할 수 있습니다. 내 Meta 앱이 비즈니스 포트폴리오에 연결되어 있어야 합니다.
              </p>
              <ul className="list-disc space-y-1 pl-5 text-slate-300">
                <li>1단계. Meta 개발자 센터(developers.facebook.com)에서 「내 앱」을 누르고 내 앱을 엽니다.</li>
                <li>2단계. 왼쪽 메뉴에서 「비즈니스용 Facebook 로그인」 › 「구성」으로 들어가 「구성 만들기」를 클릭.</li>
                <li>
                  3단계. 구성 화면에서 아래처럼 고르고 저장.
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    <li>액세스 토큰: 「시스템 사용자 액세스 토큰」</li>
                    <li>자산: 「Instagram 계정」</li>
                  </ul>
                </li>
                <li>4단계. 저장하면 나오는 「구성 ID」(숫자)를 복사.</li>
                <li>5단계. 같은 메뉴의 「설정」 &gt; 「유효한 OAuth 리디렉션 URI」에 아래 2번 주소를 붙여 넣고, 맨 아래 [변경 내용 저장]</li>
                <li>6단계. 설정 화면 「Meta 로그인 구성 ID」 칸에 4단계에서 복사한 「구성 ID」 붙여넣기. 「Meta 앱 ID / 시크릿」 칸도 채워져 있어야 합니다.</li>
                <li>7단계. 「통합 로그인으로 연결하기」를 누르고 연결할 인스타 계정 선택.</li>
              </ul>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-blue-300">2. Facebook 페이지 방식 (파란 버튼)</p>
              <p className="text-slate-300">
                인스타 계정이 이미 Facebook 페이지에 연결돼 있을 때 사용. 「Facebook 로그인이 포함된 API 설정」 버튼으로 연결
              </p>
              <p className="text-[11px] text-slate-400" data-facebook-button-note>
                ※ 「Facebook 로그인이 포함된 API 설정」은 Meta 개발자 화면의 메뉴 이름이고, 설정 화면에서 누르는 버튼은 파란 「Facebook 페이지로 연결하기」입니다.
              </p>
            </div>
          </div>
        )}

        {/* 복사할 주소 3개 */}
        <div className="space-y-2.5 text-xs text-slate-200">
          <div className="space-y-1.5 rounded-xl border border-[#262c3d] bg-[#0d0f17]/80 p-3">
            <p className="font-semibold text-slate-200">1. 앱 도메인 (앱 설정 › 기본 설정)</p>
            <CopyAddress value={IS_STANDALONE ? new URL(SITE_ORIGIN).host : "buylife.xyz"} touchFriendly />
            {oldHost && <CopyAddress value={oldHost} touchFriendly />}
          </div>

          {!IS_STANDALONE && (
            <div className="space-y-1.5 rounded-xl border border-emerald-500/35 bg-[#0d0f17]/80 p-3">
              <p className="font-semibold text-emerald-300">
                2. 통합 로그인 (추천) — 유효한 OAuth 리디렉션 URI
              </p>
              <CopyAddress value={UNIFIED_REDIRECT} touchFriendly />
              <p className="text-[11px] leading-relaxed text-slate-400">
                권한 5개: <code>instagram_basic</code> · <code>instagram_content_publish</code> ·{" "}
                <code>pages_show_list</code> · <code>pages_read_engagement</code> ·{" "}
                <code>business_management</code>
              </p>
            </div>
          )}

          <div className="space-y-1.5 rounded-xl border border-blue-500/30 bg-[#0d0f17]/80 p-3">
            <p className="font-semibold text-blue-300">
              {!IS_STANDALONE ? "3." : "2."} Facebook 페이지 방식 — 유효한 OAuth 리디렉션 URI
            </p>
            <CopyAddress value={FACEBOOK_REDIRECT_NEW} touchFriendly />
            {FACEBOOK_REDIRECT_OLD() !== FACEBOOK_REDIRECT_NEW && (
              <CopyAddress value={FACEBOOK_REDIRECT_OLD()} touchFriendly />
            )}
          </div>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          ※ 기존 주소는 지우지 말고 추가 후 <b>[변경 내용 저장]</b>. 개발 모드 앱은 <b>앱 역할(테스터)</b>에 본인 계정을 추가해야 연결됩니다.
        </p>
      </section>

      {/* AI 검색/콘텐츠생성/이미지생성 API키발급 */}
      <section className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
            <span>🔑</span> AI 검색/콘텐츠생성/이미지생성 API키발급
          </h2>
          <Link
            href="/settings"
            className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-pink-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-pink-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
          >
            설정에서 키 입력 →
          </Link>
        </div>

        <div className="divide-y divide-[#262c3d] rounded-xl border border-[#262c3d] bg-[#0d0f17]">
          {apiKeyItems.map((item) => {
            const highlighted = tab === item.id;
            return (
              <div
                key={item.id}
                id={`guide-item-${item.id}`}
                className={`scroll-mt-24 flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 text-xs ${
                  highlighted ? "bg-emerald-500/10 ring-1 ring-inset ring-emerald-400/40" : ""
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-slate-100">{item.shortLabel}</strong>
                    <span className="text-slate-400">{API_KEY_ROLES[item.shortLabel] ?? item.summary}</span>
                  </div>
                  {item.tip && <p className="text-[11px] text-slate-500">{item.tip}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {item.consoleUrl && (
                    <a
                      href={item.consoleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/20 transition-colors"
                    >
                      콘솔 ↗
                    </a>
                  )}
                  {item.fullGuideUrl && (
                    <a
                      href={item.fullGuideUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center rounded-lg border border-[#262c3d] bg-[#161922] px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
                    >
                      상세 보기 ↗
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );

  /* 탭 2: 1분 사용법 */
  const usageNode = (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
          <span>⚡</span> 1분 포스팅 흐름 (5단계)
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            { step: "1", title: "API 키 등록", desc: "캡션(OpenAI/Claude) · 이미지(Gemini) · 트렌드(Perplexity) 키 저장", href: "/settings", cta: "설정 →" },
            { step: "2", title: "인스타 계정 연결", desc: "Meta 통합 로그인(추천) 또는 Facebook 페이지 방식으로 연결", href: "/settings", cta: "연결 →" },
            { step: "3", title: "주제 수집", desc: "URL · RSS · Perplexity 실시간 트렌드로 글감을 모아 선택", href: "/candidates", cta: "주제 수집 →" },
            { step: "4", title: "캡션 · 이미지 생성", desc: "피드(1장) 또는 카드뉴스(4장) 생성. 내 사진 직접 첨부도 가능", href: "/posts", cta: "게시글 관리 →" },
            { step: "5", title: "즉시 · 예약 게시", desc: "임시저장 · 예약 게시 · 즉시 게시 선택 후 대시보드에서 확인", href: "/dashboard", cta: "대시보드 →" },
          ].map((item) => (
            <li
              key={item.step}
              className="flex flex-col justify-between rounded-xl border border-[#262c3d] bg-[#0d0f17] p-4"
            >
              <div className="space-y-1.5">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-pink-500/40 bg-pink-500/15 text-xs font-bold text-pink-300">
                  {item.step}
                </span>
                <h3 className="font-bold text-slate-100 text-sm">{item.title}</h3>
                <p className="text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
              <Link
                href={item.href}
                className="mt-3 inline-flex min-h-11 items-center text-xs font-bold text-pink-300 hover:underline"
              >
                {item.cta}
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
          <span>🎯</span> 꼭 알아둘 핵심 팁 3가지
        </h2>
        <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <li className="rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-3">
            <strong className="text-pink-300">피드 vs 카드뉴스</strong>: 일반 피드는 9:16·1:1·16:9 중 선택, 글자가 들어간 4:5 세로 카드뉴스(4~10장)는 좌측 <b>「🎨 카드뉴스 홈」</b>에서 만듭니다.
          </li>
          <li className="rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-3">
            <strong className="text-amber-300">반응 높은 캡션</strong>: 첫 125자 안에 핵심 후킹 문장을 두고, 마지막에 저장·공유 유도 문구(CTA)와 해시태그 5~10개를 넣습니다.
          </li>
          <li className="rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-3">
            <strong className="text-emerald-300">AI 없이 올리기</strong>: 새 글 화면에서 내 사진을 직접 첨부하거나{!IS_STANDALONE && " 무료 사진(Pixabay)을 고른 뒤"} 캡션만 쓰면 AI 비용 없이 바로 예약·게시됩니다.
          </li>
        </ul>
      </section>
    </div>
  );

  /* 탭 3: FAQ (4개 핵심 접이식) */
  const faqNode = (
    <section className="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 sm:p-6 space-y-3">
      <h2 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
        <span>❓</span> 자주 묻는 질문 (핵심 4가지)
      </h2>

      <div className="space-y-2.5 text-xs">
        <details open className="group rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold text-pink-300 [&::-webkit-details-marker]:hidden">
            <span>Q1. 연결할 때 &apos;차단된 URL&apos; 또는 &apos;리디렉션 URI 없음&apos; 오류가 떠요.</span>
            <span aria-hidden="true" className="shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180">▾</span>
          </summary>
          <p className="pb-2 pt-1 text-slate-300 leading-relaxed">
            Meta 앱 › 비즈니스용 Facebook 로그인 › 설정의 <b>유효한 OAuth 리디렉션 URI</b>에 쓰는 방식의 주소(통합 로그인{" "}
            <code className="break-all text-emerald-200">{UNIFIED_REDIRECT}</code>, Facebook 페이지{" "}
            <code className="break-all text-blue-200">{FACEBOOK_REDIRECT_NEW}</code>)를 오타 없이 추가하고 <b>[변경 내용 저장]</b>을 눌렀는지 확인해 주세요.
          </p>
        </details>

        <details className="group rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold text-pink-300 [&::-webkit-details-marker]:hidden">
            <span>Q2. 통합 로그인이 「연결 중단」으로 끝나거나 계정이 안 보여요.</span>
            <span aria-hidden="true" className="shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180">▾</span>
          </summary>
          <p className="pb-2 pt-1 text-slate-300 leading-relaxed">
            1) 시간이 지나 보안 확인값이 만료되면 Meta 창을 닫고 다시 눌러 주세요. 2) 앱이 <b>개발 모드</b>면 <b>앱 역할 › 역할</b>에 본인 Facebook·인스타 계정을 테스터로 추가해야 합니다. 3) 인스타가 <b>비즈니스·크리에이터(전문) 계정</b>이고 비즈니스 포트폴리오에 연결됐는지 확인해 주세요(개인 계정 불가).
          </p>
        </details>

        <details className="group rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold text-pink-300 [&::-webkit-details-marker]:hidden">
            <span>Q3. 예약 포스팅이 지정한 시간에 자동으로 안 올라가요.</span>
            <span aria-hidden="true" className="shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180">▾</span>
          </summary>
          <p className="pb-2 pt-1 text-slate-300 leading-relaxed">
            {IS_STANDALONE ? (
              <><b>설정 → ⏰ 예약 발행</b>에서 「내 cron-job.org」를 고르고 본인 API 키를 저장해 두어야 합니다. 게시글 관리 위 상태가 「일시정지됨」이면 재개해 주세요. 예약 시각이 24시간 지난 글은 자동 발행되지 않습니다.</>
            ) : (
              <><b>설정 → ⏰ 예약 발행</b>에서 기본 「AIMaster 기본(Vercel)」(5분 이내) 또는 「내 cron-job.org」(1분 이내)를 고릅니다. 게시글 관리 상태가 「일시정지됨」이면 재개하고, 메인 사이트 프로필에 <b>핸드폰 번호</b>가 등록돼 있는지 확인해 주세요.</>
            )}
          </p>
        </details>

        <details className="group rounded-xl border border-[#262c3d] bg-[#0d0f17] px-4 py-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold text-pink-300 [&::-webkit-details-marker]:hidden">
            <span>Q4. 만든 글과 이미지는 언제까지 보관되나요?</span>
            <span aria-hidden="true" className="shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180">▾</span>
          </summary>
          <p className="pb-2 pt-1 text-slate-300 leading-relaxed">
            카드뉴스 예약·게시 기록과 이미지는 30일 뒤 자동 삭제됩니다. 일반 회원은 500MB·30일 보관(저장 구독으로 연장) 기준이므로 오래 쓸 이미지는 PC에 따로 저장해 두세요.
          </p>
        </details>
      </div>
    </section>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* 상단 슬림 헤더 */}
      <div className="rounded-2xl border border-pink-500/30 bg-gradient-to-r from-pink-500/15 via-rose-500/10 to-purple-600/15 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-base">
              📸
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-100">
              INSTA 연동 &amp; 사용 매뉴얼
            </h1>
            <span className="rounded-full border border-pink-500/30 bg-pink-500/20 px-2.5 py-0.5 text-xs font-bold text-pink-300">
              {APP_VERSION}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/settings"
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
            >
              🔑 설정으로 이동 →
            </Link>
            <Link
              href="/candidates"
              className="inline-flex min-h-11 items-center gap-1 rounded-xl btn-3d-insta-sunset px-4 py-2 text-xs font-bold text-white transition-all"
            >
              + 새 포스팅 시작
            </Link>
          </div>
        </div>
      </div>

      {/* 1안 · 3탭 초간결 워크북 */}
      <GuideWorkbookTabs
        initialTab={initialTab}
        focusItemId={focusItemId}
        focusBlock={focusItemId === INSTAGRAM_GUIDE_ID ? "start" : "center"}
        connectNode={connectNode}
        usageNode={usageNode}
        faqNode={faqNode}
      />
    </div>
  );
}
