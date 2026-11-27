import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { PerplexityRequestError } from "@/lib/ai/perplexityErrors";

// 기존 Make 시나리오는 매물마다 Perplexity를 호출해서 낭비가 컸다 (같은 자치구면 결과가
// 거의 같은데도 매번 재호출). 자치구+날짜 단위로 캐싱해서 하루 1회만 호출하도록 개선했다.
// 2026-10-17 v1.12: 캐시는 회원별(user_id)로만 저장·조회한다 — 다른 회원의 키로 만든 결과를 공유하지 않는다(최상위 규칙). 30일 지나면 /api/cron/cleanup-sentiment가 지운다.
export async function getDistrictSentiment(
  supabase: SupabaseClient<Database>,
  userId: string,
  sggNm: string,
  perplexityApiKey: string,
): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);

  const { data: cached } = await supabase
    .from("real_estate_district_sentiment")
    .select("content")
    .eq("user_id", userId)
    .eq("sgg_nm", sggNm)
    .eq("sentiment_date", today)
    .maybeSingle();

  if (cached?.content) return cached.content;

  const content = await fetchMarketSentiment(sggNm, perplexityApiKey);

  await supabase
    .from("real_estate_district_sentiment")
    .upsert(
      { user_id: userId, sgg_nm: sggNm, sentiment_date: today, content },
      { onConflict: "user_id,sgg_nm,sentiment_date" },
    );

  return content;
}

// 2026-11-27 (RE-PPLX-ERROR-REDACTION-ISOLATED, Master msg_e3812b815006): 실패 문구에 Perplexity 응답 본문·키 조각·영어 원문을 넣지 않는다.
// 상태별 안내는 공용 사본 perplexityErrors.ts(기준 ai-auto-blog)를 쓰고, 연결·응답 해석 실패는 고정 한국어 문구. 로그는 상태·분류 코드만. 재시도 0.
async function fetchMarketSentiment(sggNm: string, apiKey: string): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);

  let res: Response;
  try {
    res = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "sonar",
        messages: [
          {
            role: "user",
            content: `[기준 연도 엄수: 현재 연도는 ${today.slice(0, 4)}년입니다. 모든 연도 표기와 정보는 ${today.slice(0, 4)}년(당해 연도) 기준으로 쓰고 과거 연도로 퇴행하지 마세요.]
오늘(${today}) 기준 최근 1주일 이내의 한국 부동산 정책·시장 동향·추이를 조사하고,
그 내용을 바탕으로 ${sggNm} 지역의 부동산 분위기를 정리하라.

조사 대상:
- 검색엔진(구글/네이버 등)의 최신 부동산 관련 뉴스
- 주요 뉴스 포털(경제지, 부동산 전문지 등)의 최근 1주일 보도
- 국토교통부·기획재정부 등 정부 부동산 정책 공시/보도자료 사이트

조사 결과에는 (1) 최근 1주일 이내 발표된 주요 부동산 정책 변화, (2) 전국 및 ${sggNm}
지역의 최근 거래·가격 동향, (3) 시장 참여자들의 전반적 심리(상승/하락/관망) 를
포함해서 정리하라.`,
          },
        ],
        temperature: 0.3,
        search_recency_filter: "week",
      }),
    });
  } catch {
    console.error("시장 분위기 조사 연결 실패(Perplexity)");
    throw new Error("Perplexity 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new PerplexityRequestError(res.status, body, "sonar");
    console.error(`시장 분위기 조사 실패(Perplexity): status=${res.status} code=${err.code}`);
    throw err;
  }

  let data: { choices?: { message?: { content?: string } }[] };
  try {
    data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  } catch {
    console.error("시장 분위기 조사 응답 해석 실패(Perplexity)");
    throw new Error("Perplexity 응답을 해석하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  }
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Perplexity가 빈 응답을 반환했습니다.");
  return content;
}
