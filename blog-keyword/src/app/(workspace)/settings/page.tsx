import { KeyManager } from "@/components/workspace/KeyManager";
import { PerplexityPreference } from "@/components/workspace/PerplexityPreference";
import { requireUser } from "@/lib/auth";
import { PageHero } from "@/components/ui/PageHero";
import { GEMINI_GUIDE_URL, NAVER_ADS_GUIDE_URL, NAVER_SEARCH_GUIDE_URL } from "@/lib/guides";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHero
        badge="🔑 내 계정 연결"
        title="API키등록·플랫폼연동"
        description="AI 분석에 쓸 Google Gemini 키와, 상위 블로그·뉴스·트렌드 조회에 쓸 네이버 검색 API 키를 본인 것으로 등록합니다. 검색광고 키는 선택입니다."
        tip="등록 후 각 칸의 [연결 확인]으로 키가 동작하는지 바로 확인하세요."
      />
      <KeyManager guides={{ gemini: GEMINI_GUIDE_URL, naver: NAVER_SEARCH_GUIDE_URL, ads: NAVER_ADS_GUIDE_URL }} />
      {/* 2026-11-28 🧲 글 수집: Perplexity 화제 검색 방식(이 브라우저에 회원별로 기억, DB 변경 없음) */}
      <section className="card kw-pplx" id="perplexity">
        <h2>🧲 글 수집 · Perplexity 검색 방식</h2>
        <p className="muted">글 수집의 「화제 검색(Perplexity)」이 어떤 방식으로 자료를 모을지 고릅니다. 글감 정리는 방식과 상관없이 본인 Gemini 키로 1번 합니다.</p>
        <PerplexityPreference userId={user.id} />
      </section>
    </>
  );
}
