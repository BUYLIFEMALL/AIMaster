import { requireProgramAccess } from "@/lib/access";
import { isUuid, loadReport } from "@/lib/reports";
import { CollectorView } from "@/components/collector/CollectorView";
import { PageHero } from "@/components/ui/PageHero";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 2026-11-28 🧲 글 수집(STEP 3) — SEO 스튜디오·워드프레스와 같은 공용 글감 보관함(blog_collected_materials).
// ?keyword-report=<기록 번호>: 분석 결과의 「이 키워드로 수집」. 서버가 이 회원 본인·보관 기간 안 기록만 다시 읽어 키워드를 꺼낸다(주소에 키워드를 싣지 않음).
export default async function CollectorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireProgramAccess();
  const raw = (await searchParams)["keyword-report"];
  const reportId = typeof raw === "string" && isUuid(raw) ? raw : null;
  const report = reportId ? await loadReport(user.id, reportId) : null;
  const initialQuery = typeof report?.keyword === "string" ? report.keyword.trim().slice(0, 100) : "";
  return (
    <>
      <PageHero
        badge="🧲 STEP 3 · 글 수집"
        title="글 수집"
        description="분석한 키워드로 구글 뉴스·웹 페이지·RSS·Perplexity·유튜브 쇼츠·메모에서 글감을 모으고, 고른 글감을 SEO 스튜디오나 워드프레스로 넘겨 원고를 만듭니다."
        tip={initialQuery ? `분석 기록의 키워드 「${initialQuery}」를 뉴스 검색어와 Perplexity 주제에 채워 두었습니다.` : reportId ? "넘어온 분석 기록을 찾지 못해(다른 계정이거나 보관 기간이 지남) 검색어를 비워 두었습니다." : "글감은 30일 뒤 자동 정리됩니다. 다른 블로그 프로그램에서 모은 본인 글감도 함께 보입니다."}
      />
      <CollectorView initialQuery={initialQuery} />
    </>
  );
}
