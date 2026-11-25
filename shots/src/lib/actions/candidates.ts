"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { resolveApiKey } from "@/lib/apiKeys";
import { EXPECTED_MEMBER_HEADER, MEMBER_MISMATCH_MESSAGE } from "@/lib/expectedMember";
import { PerplexityRequestError } from "@/lib/perplexityErrors";
import {
  fetchUrlText,
  fetchHtmlForLinks,
  extractArticleLinks,
  rewriteToScrapableListingUrl,
  pickRandom,
  newsblurLogin,
  fetchNewsblurStories,
  searchPerplexityTrending,
  structureCandidates,
  type ShortsCandidateDraft,
} from "@/lib/ai/collector";
import type { ShortsSourceType } from "@/types/database.types";

export interface CollectState {
  error?: string;
  code?: "member_mismatch";
  success?: boolean;
  count?: number;
}

async function insertCandidates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  sourceType: ShortsSourceType,
  sourceInput: string,
  drafts: ShortsCandidateDraft[],
) {
  // 한 배치로 여러 건을 insert하면 DB가 모든 행에 동일한 트랜잭션 시각을 created_at으로
  // 부여해서, "최신 생성 순" 정렬(created_at desc)이 배치 내에서는 순서를 보장하지 못한다.
  // 배치 내 순서(=생성 순서)를 유지하도록 1ms씩 차이 나는 타임스탬프를 명시적으로 부여한다.
  const now = Date.now();
  const { error } = await supabase.from("shorts_candidates").insert(
    drafts.map((d, i) => ({
      user_id: userId,
      source_type: sourceType,
      source_input: sourceInput,
      title: d.title,
      hook: d.hook ?? null,
      content: d.content,
      keywords: d.keywords ?? [],
      created_at: new Date(now - i).toISOString(),
    })),
  );
  if (error) throw new Error(error.message);
}

const CATEGORY_PAGE_MIN_LINKS = 3;
const CATEGORY_PAGE_PICK_COUNT = 5;

/**
 * 방식 1: HTTP — 주어진 URL이 특정 게시글이면 그 글로 쇼츠 주제 1건을,
 * 여러 게시글이 나열된 카테고리/목록 페이지(예: 네이버 뉴스 섹션)면
 * 그중 무작위 5건을 골라 각각 쇼츠 주제를 생성한다.
 */
export async function collectFromHttpAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  const user = await requireProgramAccess();
  const url = String(formData.get("url") ?? "").trim();
  if (!url) return { error: "URL을 입력해주세요." };

  try {
    const supabase = await createClient();
    const apiKey = await resolveApiKey(supabase, user.id, "openai");
    const listingUrl = rewriteToScrapableListingUrl(url);
    const html = await fetchHtmlForLinks(listingUrl);
    const links = extractArticleLinks(html, listingUrl);

    if (links.length >= CATEGORY_PAGE_MIN_LINKS) {
      // 카테고리/목록 페이지로 판단 → 무작위 게시글 몇 건을 골라 각각 본문을 가져온다.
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
      const drafts = await structureCandidates({ rawText, maxItems: valid.length, apiKey: apiKey ?? "" });
      await insertCandidates(supabase, user.id, "http", url, drafts);
      revalidatePath("/candidates");
      return { success: true, count: drafts.length };
    }

    // 개별 게시글 페이지
    const text = await fetchUrlText(url);
    const drafts = await structureCandidates({ rawText: text, maxItems: 1, apiKey: apiKey ?? "" });
    await insertCandidates(supabase, user.id, "http", url, drafts);
    revalidatePath("/candidates");
    return { success: true, count: drafts.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다." };
  }
}

/** 방식 2: RSS(NewsBlur) — 연결된 NewsBlur 계정에서 선택한 구독 피드의 최근 글로 쇼츠 주제 후보를 생성한다. */
export async function collectFromRssAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  const user = await requireProgramAccess();
  const feedId = String(formData.get("feedId") ?? "").trim();
  const feedTitle = String(formData.get("feedTitle") ?? "").trim();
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
    const drafts = await structureCandidates({ rawText, maxItems: items.length, apiKey: apiKey ?? "" });
    await insertCandidates(supabase, user.id, "rss", feedTitle || feedId, drafts);
    revalidatePath("/candidates");
    return { success: true, count: drafts.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다." };
  }
}

/** 방식 3: Perplexity — 시드 주제로 현재 트렌딩 앵글을 찾아 쇼츠 주제 후보를 생성한다. */
export async function collectFromPerplexityAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  let failureMessage = "이용 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  try {
    const user = await requireProgramAccess();
    const expectedMember = formData.get(EXPECTED_MEMBER_HEADER);
    if (typeof expectedMember !== "string" || expectedMember.trim() !== user.id) {
      return { error: MEMBER_MISMATCH_MESSAGE, code: "member_mismatch" };
    }
    const topic = String(formData.get("topic") ?? "").trim();
    if (!topic) return { error: "주제를 입력해주세요." };

    failureMessage = "API 키를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    const supabase = await createClient();
    const perplexityKey = await resolveApiKey(supabase, user.id, "perplexity");
    const openaiKey = await resolveApiKey(supabase, user.id, "openai");
    if (!perplexityKey?.trim()) {
      return { error: "설정에서 본인의 Perplexity API 키를 등록해 주세요." };
    }
    if (!openaiKey?.trim()) {
      return { error: "설정에서 본인의 OpenAI API 키를 등록해 주세요." };
    }

    failureMessage = "Perplexity 검색 결과를 받지 못했습니다. 잠시 후 다시 시도해 주세요.";
    const trendText = await searchPerplexityTrending(topic, perplexityKey);
    failureMessage = "검색 결과로 쇼츠 주제 후보를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.";
    const drafts = await structureCandidates({ rawText: trendText, maxItems: 5, apiKey: openaiKey });
    if (drafts.some(({ title, content, hook, keywords }) =>
      typeof title !== "string" ||
      typeof content !== "string" ||
      (hook != null && typeof hook !== "string") ||
      (keywords != null && (!Array.isArray(keywords) || keywords.some((keyword) => typeof keyword !== "string")))
    )) return { error: failureMessage };

    failureMessage = "쇼츠 주제 후보가 저장됐는지 확인하지 못했습니다. 후보 목록을 확인해 주세요.";
    await insertCandidates(supabase, user.id, "perplexity", topic, drafts);
    failureMessage = "저장한 쇼츠 주제 후보를 화면에 표시하지 못했습니다. 후보 목록을 다시 열어 주세요.";
    revalidatePath("/candidates");
    return { success: true, count: drafts.length };
  } catch (err) {
    // 기존 로그인·이용권 리다이렉트를 유지한다.
    unstable_rethrow(err);
    return { error: err instanceof PerplexityRequestError ? err.message : failureMessage };
  }
}

export async function deleteCandidateAction(formData: FormData) {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();

  await supabase.from("shorts_candidates").delete().eq("user_id", user.id).eq("id", id);

  revalidatePath("/candidates");
}
