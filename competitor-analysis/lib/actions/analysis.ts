"use server";

import { revalidatePath } from "next/cache";
import { requireProgramAccess, logProgramUsage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { resolveApiKey } from "@/lib/apiKeys";
import { searchSerp, extractDomain } from "@/lib/serp/client";
import { researchCompanyByDomain, extractCompanyName } from "@/lib/ai/research";
import { isPerplexityRequestError, type PerplexityErrorCode } from "@/lib/ai/perplexityErrors";
import { analyzeKeywordCompetitors } from "@/lib/ai/analysis";
import { generateHtmlReport } from "@/lib/ai/report";
import { latestProfiles } from "@/lib/retention";
import { memberRetentionCutoff } from "@/lib/memberRetention";

export interface RunAnalysisState {
  error?: string;
  needsApiKey?: string; // "serpapi" | "perplexity" | "openai"
  jobId?: string;
  /** 2026-11-27 Master msg_8c4504ccfd49: 방금 실행에서 회사 조사가 실패한 곳 수와 허용 코드별 수만(도메인·원문 없음). 실패가 없으면 넣지 않는다. */
  researchFailures?: { failed: number; codes: Partial<Record<PerplexityErrorCode | "other", number>> };
}

/**
 * 원본 Make.com 시나리오의 2~5단계 전체(SerpApi 호출 → organic/ad/PAA 분류 저장 →
 * 본인의 30일 이내 조사에 없는 도메인만 Perplexity+GPT로 회사정보 리서치 → GPT-4o 키워드
 * 분석)를 서버 액션 하나로 처리한다. Google Docs 중간 저장은 쓰지 않고 DB에서 바로
 * 조회한 데이터를 GPT에 전달한다.
 */
export async function runKeywordAnalysisAction(keywordId: string): Promise<RunAnalysisState> {
  const user = await requireProgramAccess();
  const supabase = await createClient();

  const { data: keyword } = await supabase
    .from("competitor_keywords")
    .select("*")
    .eq("id", keywordId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!keyword) return { error: "키워드를 찾을 수 없습니다." };

  const serpApiKey = await resolveApiKey(supabase, user.id, "serpapi");
  if (!serpApiKey) return { needsApiKey: "serpapi" };
  const perplexityKey = await resolveApiKey(supabase, user.id, "perplexity");
  if (!perplexityKey) return { needsApiKey: "perplexity" };
  const openaiKey = await resolveApiKey(supabase, user.id, "openai");
  if (!openaiKey) return { needsApiKey: "openai" };

  try {
    let researchFailures: RunAnalysisState["researchFailures"];
    const serpResult = await searchSerp(
      keyword.engine,
      {
        keyword: keyword.keyword,
        location: keyword.location,
        googleDomain: keyword.google_domain,
        lang: keyword.lang,
      },
      serpApiKey,
    );

    const { data: job, error: jobError } = await supabase
      .from("competitor_serp_jobs")
      .insert({
        user_id: user.id,
        keyword_id: keyword.id,
        total_results: serpResult.totalResults,
        location: keyword.location,
        google_domain: keyword.google_domain,
        lang: keyword.lang,
        engine: keyword.engine,
        serp_search_id: serpResult.searchId,
      })
      .select("id")
      .single();
    if (jobError || !job) return { error: jobError?.message ?? "검색 작업 저장에 실패했습니다." };

    const itemsWithDomain = serpResult.items.map((item) => ({
      ...item,
      domain: extractDomain(item.link),
    }));

    if (itemsWithDomain.length > 0) {
      const { error: resultsError } = await supabase.from("competitor_serp_results").insert(
        itemsWithDomain.map((item) => ({
          user_id: user.id,
          job_id: job.id,
          position: item.position,
          result_type: item.resultType,
          title: item.title,
          link: item.link,
          snippet: item.snippet,
          domain: item.domain,
        })),
      );
      if (resultsError) return { error: resultsError.message };
    }

    // 다른 회원의 자료는 조회하지 않는다. 본인의 유효한 조사만 재사용한다.
    const uniqueDomains = Array.from(new Set(itemsWithDomain.map((i) => i.domain).filter((d): d is string => !!d)));

    if (uniqueDomains.length > 0) {
      const { data: existingProfiles, error: profilesError } = await supabase
        .from("competitor_company_profiles")
        .select("domain")
        .eq("user_id", user.id)
        .gt("created_at", await memberRetentionCutoff(user.id))
        .in("domain", uniqueDomains);
      if (profilesError) throw new Error("본인의 회사 조사 정보를 조회하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      const existingDomains = new Set((existingProfiles ?? []).map((p) => p.domain));
      const newDomains = uniqueDomains.filter((d) => !existingDomains.has(d));
      // 이번 실행의 실패 수만 센다(도메인·원문은 담지 않음). 실패 결과를 회사 정보가 없다는 이유로 추정하지 않고 catch에서만 센다.
      const failureCodes: Partial<Record<PerplexityErrorCode | "other", number>> = {};

      // 서로 무관한 도메인 리서치라 병렬로 처리한다 — 순차로 하면 도메인이 많을 때
      // Vercel 함수 제한 시간을 넘길 위험이 크다. 개별 실패가 전체 분석을 막지 않도록
      // 도메인별로 독립적으로 catch한다.
      await Promise.all(
        newDomains.map(async (domain) => {
          try {
            const researchText = await researchCompanyByDomain(domain, perplexityKey);
            const companyName = await extractCompanyName(researchText, openaiKey);
            const { error } = await supabase.from("competitor_company_profiles").insert(
              { user_id: user.id, domain, company_name: companyName, summary: researchText },
            );
            if (error) throw error;
          } catch (err) {
            // 2026-11-27 Master msg_11a6e5437824: 원문·키·도메인을 남기지 않고 고정 문구와 허용 코드만 기록한다(Perplexity 분류 코드, 그 밖은 other).
            const code = isPerplexityRequestError(err) ? err.code : "other";
            console.error("경쟁사 회사 조사 실패", code);
            failureCodes[code] = (failureCodes[code] ?? 0) + 1;
          }
        }),
      );
      const failed = Object.values(failureCodes).reduce((sum, n) => sum + (n ?? 0), 0);
      if (failed > 0) researchFailures = { failed, codes: failureCodes };
    }

    const { data: profiles, error: namesError } = await supabase
      .from("competitor_company_profiles")
      .select("domain, company_name")
      .eq("user_id", user.id)
      .gt("created_at", await memberRetentionCutoff(user.id))
      .order("created_at", { ascending: false })
      .in("domain", uniqueDomains.length > 0 ? uniqueDomains : [""]);
    if (namesError) throw new Error("본인의 회사 조사 정보를 조회하지 못했습니다.");
    const competitorNames = new Map(latestProfiles(profiles ?? []).map((p) => [p.domain, p.company_name]));

    const summaryText = await analyzeKeywordCompetitors(
      { keyword: keyword.keyword, items: itemsWithDomain, competitorNames },
      openaiKey,
    );

    const { error: analysisError } = await supabase.from("competitor_analyses").insert({
      user_id: user.id,
      keyword_id: keyword.id,
      job_id: job.id,
      summary_text: summaryText,
    });
    if (analysisError) return { error: analysisError.message };

    await logProgramUsage({
      userId: user.id,
      action: "run_keyword_analysis",
      metadata: { keyword: keyword.keyword, resultCount: itemsWithDomain.length, newDomains: uniqueDomains.length },
    });

    revalidatePath("/keywords");
    revalidatePath(`/keywords/${keyword.id}`);
    return researchFailures ? { jobId: job.id, researchFailures } : { jobId: job.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "분석 중 오류가 발생했습니다." };
  }
}

export interface GenerateReportState {
  error?: string;
  needsApiKey?: string;
}

/** 선택 기능: 분석 텍스트를 Claude로 HTML 리포트로 변환한다(버튼을 눌렀을 때만 호출). */
export async function generateReportAction(analysisId: string): Promise<GenerateReportState> {
  const user = await requireProgramAccess();
  const supabase = await createClient();

  const { data: analysis } = await supabase
    .from("competitor_analyses")
    .select("id, summary_text, keyword_id")
    .eq("id", analysisId)
    .eq("user_id", user.id)
    .gt("created_at", await memberRetentionCutoff(user.id))
    .maybeSingle();
  if (!analysis || !analysis.summary_text) return { error: "분석 결과를 찾을 수 없습니다." };

  const anthropicKey = await resolveApiKey(supabase, user.id, "anthropic");
  if (!anthropicKey) return { needsApiKey: "anthropic" };

  try {
    const html = await generateHtmlReport(analysis.summary_text, anthropicKey);
    const { data: saved, error } = await supabase.from("competitor_analyses").update({ html_report: html })
      .eq("id", analysisId).eq("user_id", user.id).gt("created_at", await memberRetentionCutoff(user.id)).select("id").maybeSingle();
    if (error) return { error: error.message };
    if (!saved) return { error: "분석 결과의 30일 보관기간이 지났거나 삭제되었습니다." };

    await logProgramUsage({ userId: user.id, action: "generate_html_report", metadata: { analysisId } });

    revalidatePath(`/keywords/${analysis.keyword_id}`);
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "리포트 생성 중 오류가 발생했습니다." };
  }
}
