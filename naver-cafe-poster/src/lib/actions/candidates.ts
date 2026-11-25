"use server";

import { revalidatePath } from "next/cache";
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { resolveApiKey } from "@/lib/apiKeys";
import {
  fetchUrlText,
  fetchHtmlForLinks,
  extractArticleLinks,
  rewriteToScrapableListingUrl,
  pickRandom,
  newsblurLogin,
  fetchNewsblurStories,
  searchPerplexityManually,
  structureCafeCandidates,
  type CafeCandidateDraft,
} from "@/lib/ai/collector";
import type { CandidateSourceType } from "@/types/post";
import { EXPECTED_MEMBER_HEADER, MEMBER_MISMATCH_MESSAGE } from "@/lib/expectedMember";
import { isPerplexityRequestError, type PerplexityErrorCode } from "@/lib/perplexityErrors";
import { validatePerplexitySetting } from "@/lib/perplexityModels";

export interface CollectState {
  error?: string;
  success?: boolean;
  count?: number;
  code?: PerplexityErrorCode | "member_mismatch" | "no_key";
}

async function insertCandidates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  sourceType: CandidateSourceType,
  sourceInput: string,
  drafts: CafeCandidateDraft[],
  categoryId: string | null,
) {
  // 한 배치로 여러 건을 insert하면 DB가 모든 행에 동일한 트랜잭션 시각을 created_at으로
  // 부여해서, "최신 생성 순" 정렬(created_at desc)이 배치 내에서는 순서를 보장하지 못한다.
  const now = Date.now();
  const { error } = await supabase.from("ncafe_candidates").insert(
    drafts.map((d, i) => ({
      user_id: userId,
      source_type: sourceType,
      source_input: sourceInput,
      title: d.title,
      content: d.content,
      keywords: d.keywords ?? [],
      category_id: categoryId,
      created_at: new Date(now - i).toISOString(),
    })),
  );
  if (error) throw new Error(error.message);
}

const CATEGORY_PAGE_MIN_LINKS = 3;
const CATEGORY_PAGE_PICK_COUNT = 5;

/**
 * 방식 1: HTTP — 주어진 URL이 특정 게시글이면 그 글로 게시글 후보 1건을,
 * 여러 게시글이 나열된 카테고리/목록 페이지면 그중 무작위 5건을 골라 각각 후보를 생성한다.
 */
export async function collectFromHttpAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  const user = await requireProgramAccess();
  const url = String(formData.get("url") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;
  if (!url) return { error: "URL을 입력해주세요." };

  try {
    const supabase = await createClient();
    const apiKey = await resolveApiKey(supabase, user.id, "openai");
    const listingUrl = rewriteToScrapableListingUrl(url);
    const html = await fetchHtmlForLinks(listingUrl);
    const links = extractArticleLinks(html, listingUrl);

    if (links.length >= CATEGORY_PAGE_MIN_LINKS) {
      const picked = pickRandom(links, CATEGORY_PAGE_PICK_COUNT);
      const articles = await Promise.all(
        picked.map(async (link) => {
          try {
            const text = await fetchUrlText(link.url, 2500);
            return { ...link, text };
          } catch {
            return null;
          }
        }),
      );
      const valid = articles.filter((a): a is { url: string; title: string; text: string } => !!a);
      if (valid.length === 0) {
        return { error: "선택된 게시글 내용을 가져오지 못했습니다." };
      }

      const rawText = valid
        .map((a, i) => `[${i + 1}] ${a.title}\n${a.text}\n출처: ${a.url}`)
        .join("\n\n");
      const drafts = await structureCafeCandidates({ rawText, maxItems: valid.length, apiKey: apiKey ?? "" });
      await insertCandidates(supabase, user.id, "http", url, drafts, categoryId);
      revalidatePath("/candidates");
      return { success: true, count: drafts.length };
    }

    const text = await fetchUrlText(url);
    const drafts = await structureCafeCandidates({ rawText: text, maxItems: 1, apiKey: apiKey ?? "" });
    await insertCandidates(supabase, user.id, "http", url, drafts, categoryId);
    revalidatePath("/candidates");
    return { success: true, count: drafts.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다." };
  }
}

/** 방식 2: RSS(NewsBlur) — 연결된 NewsBlur 계정에서 선택한 구독 피드의 최근 글로 게시글 후보를 생성한다. */
export async function collectFromRssAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  const user = await requireProgramAccess();
  const feedId = String(formData.get("feedId") ?? "").trim();
  const feedTitle = String(formData.get("feedTitle") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;
  if (!feedId) return { error: "구독 피드를 선택해주세요." };

  try {
    const supabase = await createClient();
    const { data: account } = await supabase
      .from("newsblur_accounts")
      .select("username, password")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!account) return { error: "먼저 NewsBlur 계정을 연결해주세요." };

    const apiKey = await resolveApiKey(supabase, user.id, "openai");
    const sessionCookie = await newsblurLogin(account.username, account.password);
    const items = await fetchNewsblurStories(sessionCookie, feedId, 5);
    if (items.length === 0) return { error: "가져올 글이 없습니다." };

    const rawText = items
      .map((item, i) => `[${i + 1}] ${item.title}\n${item.text}\n출처: ${item.link}`)
      .join("\n\n");
    const drafts = await structureCafeCandidates({ rawText, maxItems: items.length, apiKey: apiKey ?? "" });
    await insertCandidates(supabase, user.id, "rss", feedTitle || feedId, drafts, categoryId);
    revalidatePath("/candidates");
    return { success: true, count: drafts.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다." };
  }
}

/** 방식 3: Perplexity — 시드 주제로 현재 트렌딩 앵글을 찾아 게시글 후보를 생성한다. */
export async function collectFromPerplexityAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  const user = await requireProgramAccess();
  // Server Actions carry the screen's member in FormData. The authenticated member still owns the request.
  const expected = formData.get(EXPECTED_MEMBER_HEADER);
  if (typeof expected !== "string" || expected.trim() !== user.id) {
    return { error: MEMBER_MISMATCH_MESSAGE, code: "member_mismatch" };
  }
  const topic = String(formData.get("topic") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;
  if (!topic) return { error: "주제를 입력해주세요." };
  let saved: unknown = null;
  const submitted = formData.get("perplexitySetting");
  if (submitted !== null) {
    if (typeof submitted !== "string" || submitted.length > 1000) {
      return { error: "Perplexity 검색 방식 설정을 확인해 주세요.", code: "setting" };
    }
    try { saved = JSON.parse(submitted); }
    catch { return { error: "Perplexity 검색 방식 설정을 확인해 주세요.", code: "setting" }; }
  }
  const setting = validatePerplexitySetting(saved);
  if (!setting.ok) return { error: setting.error, code: "setting" };

  try {
    const supabase = await createClient();
    const perplexityKey = await resolveApiKey(supabase, user.id, "perplexity");
    if (!perplexityKey) {
      return { error: "Perplexity API 키가 없습니다. 설정 페이지에서 본인의 Perplexity API 키를 등록해주세요.", code: "no_key" };
    }
    const openaiKey = await resolveApiKey(supabase, user.id, "openai");
    if (!openaiKey) {
      return { error: "OpenAI API 키가 없습니다. 설정 페이지에서 본인의 OpenAI API 키를 등록해주세요.", code: "no_key" };
    }
    const trendText = await searchPerplexityManually(topic, perplexityKey, setting);
    const drafts = await structureCafeCandidates({ rawText: trendText, maxItems: 5, apiKey: openaiKey });
    await insertCandidates(supabase, user.id, "perplexity", topic, drafts, categoryId);
    revalidatePath("/candidates");
    return { success: true, count: drafts.length };
  } catch (err) {
    if (isPerplexityRequestError(err)) return { error: err.message, code: err.code };
    return { error: "글감 수집 결과를 확인하지 못했습니다. 다시 실행하기 전에 후보 목록을 확인해 주세요." };
  }
}

/** 게시글 후보 하나를 예약포스팅 대상에서 포함/제외한다 — 새로 수집된 후보는 기본이
 * 포함(ON)이고, 특정 글만 candidate_pool 예약 소스의 자동 발행 대상에서 빼고 싶을 때
 * OFF로 끈다(engine.ts의 pickFromCandidatePool 참고). */
export async function setCandidateUseForScheduleAction(formData: FormData) {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const useForSchedule = formData.get("useForSchedule") === "true";
  const supabase = await createClient();

  await supabase
    .from("ncafe_candidates")
    .update({ use_for_schedule: useForSchedule })
    .eq("user_id", user.id)
    .eq("id", id);

  revalidatePath("/candidates");
}

export async function deleteCandidateAction(formData: FormData) {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();

  await supabase.from("ncafe_candidates").delete().eq("user_id", user.id).eq("id", id);

  revalidatePath("/candidates");
}

export interface MoveCandidatesState {
  error?: string;
  count?: number;
}

/** 선택한 게시글 후보 여러 건을 한 번에 다른 카테고리로 옮긴다(categoryId 빈 값 = 카테고리 없음). */
export async function moveCandidatesToCategoryAction(formData: FormData): Promise<MoveCandidatesState> {
  const user = await requireProgramAccess();
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;

  if (ids.length === 0) return { error: "이동할 후보를 선택해주세요." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("ncafe_candidates")
    .update({ category_id: categoryId })
    .eq("user_id", user.id)
    .in("id", ids);

  if (error) return { error: error.message };

  revalidatePath("/candidates");
  return { count: ids.length };
}
