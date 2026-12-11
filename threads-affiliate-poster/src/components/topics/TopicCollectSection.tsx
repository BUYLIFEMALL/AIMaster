// 출처: Threads 포스팅(threads/src/app/(dashboard)/candidates/page.tsx) 「게시글 주제 수집 및 분류」 — 2026-12-06 쇼핑제휴 /trends 탭으로 이식(Claude-sns, 주인님 지시).
// 주제·분류 표(threads_candidates·threads_categories)와 NewsBlur 계정(newsblur_accounts)은 쓰레드 포스팅과 함께 쓴다(주인님 결정 2026-12-06) — 회원 본인 행만(RLS).
// 탭을 눌렀을 때(/trends?tab=topics)만 서버에서 읽는다(NewsBlur 로그인이 매번 트렌드 화면을 느리게 하지 않도록).
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TopicUserError, newsblurLogin, fetchNewsblurFeeds, type NewsblurFeedSummary } from "@/lib/topics/collector";
import { getRegisteredProviders } from "@/lib/apiKeys";
import { CandidateCollector, CandidateMemberBoundary } from "@/components/topics/CandidateCollector";
import { CandidateList } from "@/components/topics/CandidateList";
import { CategoryManager } from "@/components/topics/CategoryManager";
import { MissingApiKeyNotice } from "@/components/topics/MissingApiKeyNotice";
import { getThreadsCategories } from "@/lib/actions/topicCategories";
import type { ApiKeyProvider } from "@/types/database.types";
import type { ThreadsSourceType } from "@/lib/topics/types";

const REQUIRED_PROVIDERS: ApiKeyProvider[] = ["openai", "perplexity"];

const SOURCE_LABELS: Record<ThreadsSourceType, string> = {
  http: "HTTP",
  rss: "RSS",
  perplexity: "Perplexity",
};

export async function TopicCollectSection({ userId }: { userId: string }) {
  const supabase = await createClient();

  const [{ data: candidates }, { data: newsblurAccount }, registeredProviders, categories] = await Promise.all([
    supabase.from("threads_candidates").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("newsblur_accounts").select("username").eq("user_id", userId).maybeSingle(),
    getRegisteredProviders(supabase, userId),
    getThreadsCategories(supabase, userId),
  ]);

  const missingProviders = REQUIRED_PROVIDERS.filter((p) => !registeredProviders.has(p));

  const sourceCounts: Record<ThreadsSourceType, number> = { http: 0, rss: 0, perplexity: 0 };
  for (const c of candidates ?? []) sourceCounts[c.source_type] += 1;

  let newsblurFeeds: NewsblurFeedSummary[] = [];
  let newsblurError: string | null = null;
  if (newsblurAccount) {
    try {
      const { data: full } = await supabase.from("newsblur_accounts").select("username, password").eq("user_id", userId).single();
      const sessionCookie = await newsblurLogin(full!.username, full!.password);
      newsblurFeeds = await fetchNewsblurFeeds(sessionCookie);
    } catch (err) {
      newsblurError = err instanceof TopicUserError ? err.message : "NewsBlur 피드 목록을 불러오지 못했습니다.";
    }
  }

  return (
    <CandidateMemberBoundary key={userId} userId={userId} className="space-y-6">
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-white">📝 게시글 주제 수집 및 분류</h2>
          <Link href="/posts/new" className="text-sm font-medium text-neutral-200 hover:text-white hover:underline">
            수집 없이 바로 글쓰기 →
          </Link>
        </div>
        <p className="text-sm leading-relaxed text-neutral-200">
          HTTP(특정 URL), RSS(구독 피드), Perplexity(트렌드 검색) 중 하나로 제휴 홍보글에 쓸 게시글 주제와 초안을 만들고 카테고리별로 분류합니다.
          모은 주제는 Threads 포스팅 자동화의 「게시글 주제 수집」과 함께 보입니다.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {(Object.keys(sourceCounts) as ThreadsSourceType[]).map((type) => (
          <div key={type} className="rounded-lg border border-neutral-200 bg-white p-4">
            <div className="text-2xl font-semibold text-neutral-900">{sourceCounts[type]}</div>
            <div className="mt-1 text-sm text-neutral-500">{SOURCE_LABELS[type]}로 수집</div>
          </div>
        ))}
      </div>

      <MissingApiKeyNotice missing={missingProviders} />

      <div className="space-y-3">
        <CategoryManager categories={categories} />
        <CandidateCollector
          newsblurConnected={!!newsblurAccount}
          newsblurUsername={newsblurAccount?.username ?? null}
          newsblurFeeds={newsblurFeeds}
          newsblurError={newsblurError}
          categories={categories}
        />
      </div>

      <div className="rounded-2xl border-2 border-neutral-300 bg-neutral-100 p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-neutral-900">📖 게시글 주제 수집 및 카테고리 분류 사용법</h3>
        <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-neutral-700">
          <li>
            <strong>🗂️ 카테고리 관리</strong> — <strong>[⚙️ 카테고리 추가·수정·삭제]</strong> 버튼으로 주제별 카테고리(예: 리빙, 뷰티, 디지털가전)를 만들고 순서를 정리합니다.
          </li>
          <li>
            <strong>🔍 3가지 글감 수집 방식</strong>
            <br />• <strong>HTTP (URL 지정)</strong>: 웹사이트·블로그·뉴스 URL에서 본문을 추출해 주제로 바꿉니다.
            <br />• <strong>RSS (NewsBlur)</strong>: 구독 중인 RSS 피드의 최신 소식에서 주제를 수집합니다.
            <br />• <strong>Perplexity (트렌드 검색)</strong>: 입력한 키워드의 최신 트렌드와 이슈를 AI가 찾아 줍니다.
          </li>
          <li>
            <strong>📂 수집 시 카테고리 지정</strong> — 수집 도구의 <strong>&quot;저장할 카테고리&quot;</strong>를 고르면 새 주제가 그 카테고리로 저장됩니다.
          </li>
          <li>
            <strong>⚡ 이 주제로 글쓰기</strong> — 주제와 초안이 본문에 채워진 새 게시글 화면으로 이동합니다. 그 화면에서 제휴 상품을 골라 홍보글을 완성하세요.
          </li>
        </ol>
      </div>

      <div>
        <h3 className="mb-3 text-lg font-semibold text-white">수집된 게시글 주제 ({candidates?.length ?? 0}건)</h3>
        <CandidateList candidates={candidates ?? []} categories={categories} />
      </div>
    </CandidateMemberBoundary>
  );
}
