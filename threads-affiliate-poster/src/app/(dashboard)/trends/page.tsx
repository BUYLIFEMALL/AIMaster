import { requireProgramAccess } from "@/lib/access";
import { TrendsContainer } from "@/components/trends/TrendsContainer";
import { TopicCollectSection } from "@/components/topics/TopicCollectSection";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function TrendsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireProgramAccess();
  const { tab } = await searchParams;
  // 2026-12-06: 「게시글 주제 수집」 탭은 ?tab=topics일 때만 서버에서 읽는다(다른 탭을 볼 때 NewsBlur·DB 조회를 하지 않음).
  const showTopics = tab === "topics";

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-white">트렌드 &amp; 바이럴 떡상 탐지기</h1>
        <p className="text-base leading-relaxed text-neutral-200">
          키워드로 Threads 게시글을 검색하거나 직접 찾은 떡상글을 가져와 보관하고, 그 글의 문체를 참고한 AI 벤치마킹으로 내 상품 제휴 포스팅을 만들어보세요.
        </p>
      </div>

      <TrendsContainer
        initialTab={showTopics ? "topics" : "viral"}
        topicsPanel={showTopics ? <TopicCollectSection userId={user.id} /> : null}
      />
    </div>
  );
}
