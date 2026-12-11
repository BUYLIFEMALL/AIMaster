"use server";
// 출처: Threads 포스팅(threads/src) 「게시글 주제 수집」 — 2026-12-06 쇼핑제휴 /trends로 이식(Claude-sns, 주인님 지시). 주제·분류 표는 쓰레드 포스팅과 함께 씀.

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
  searchPerplexityTrending,
  structureThreadsCandidates,
  CollectorProviderError,
  TopicUserError,
  type ThreadsCandidateDraft,
} from "@/lib/topics/collector";
import type { ThreadsSourceType } from "@/lib/topics/types";
import { EXPECTED_MEMBER_HEADER, MEMBER_MISMATCH_MESSAGE } from "@/lib/expectedMember";
import { isPerplexityRequestError, type PerplexityErrorCode } from "@/lib/perplexityErrors";
import { validatePerplexitySetting } from "@/lib/perplexityModels";

export interface CollectState {
  error?: string;
  success?: boolean;
  count?: number;
  code?: PerplexityErrorCode | "member_mismatch" | "no_key";
}

export interface MoveCandidatesState {
  error?: string;
  count?: number;
}

const GENERIC_COLLECT_ERROR = "글감을 수집하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

/** 회원에게 보여 줄 문구: 이 기능이 직접 쓴 안내만 그대로, 그 밖(DB·네트워크·라이브러리 오류 원문)은 일반 문구로(2026-12-06 Master msg_0657f70f06b1). */
function userFacingError(err: unknown): string {
  if (err instanceof TopicUserError || err instanceof CollectorProviderError || isPerplexityRequestError(err)) {
    return (err as Error).message;
  }
  console.error("[topics] 수집 실패", err instanceof Error ? err.name : typeof err);
  return GENERIC_COLLECT_ERROR;
}

/** 공용 분류 표: 고른 카테고리가 이 회원의 것인지 확인(다른 회원 카테고리 번호를 넣어 저장·이동하지 못하게). */
async function assertOwnCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  categoryId: string | null,
): Promise<boolean> {
  if (!categoryId) return true;
  const { data } = await supabase.from("threads_categories").select("id").eq("id", categoryId).eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

export async function moveCandidatesToCategoryAction(formData: FormData): Promise<MoveCandidatesState> {
  const user = await requireProgramAccess();
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;

  if (ids.length === 0) return { error: "이동할 글감 후보를 선택해주세요." };

  const supabase = await createClient();
  if (!(await assertOwnCategory(supabase, user.id, categoryId))) return { error: "선택한 카테고리를 찾을 수 없습니다. 화면을 새로고침해 주세요." };

  const { error } = await supabase
    .from("threads_candidates")
    .update({ category_id: categoryId })
    .in("id", ids)
    .eq("user_id", user.id);
  if (error) return { error: "카테고리 이동에 실패했습니다. 잠시 뒤 다시 시도해 주세요." };

  revalidatePath("/trends");
  return { count: ids.length };
}

async function insertCandidates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  sourceType: ThreadsSourceType,
  sourceInput: string,
  drafts: ThreadsCandidateDraft[],
  categoryId?: string | null,
) {
  if (!(await assertOwnCategory(supabase, userId, categoryId ?? null))) {
    throw new TopicUserError("선택한 카테고리를 찾을 수 없습니다. 화면을 새로고침해 주세요.");
  }
  const now = Date.now();

  // 1. 후보 insert
  const { error } = await supabase
    .from("threads_candidates")
    .insert(
      drafts.map((d, i) => ({
        user_id: userId,
        source_type: sourceType,
        source_input: sourceInput,
        title: d.title,
        content: d.content,
        keywords: d.keywords ?? [],
        category_id: categoryId || null,
        created_at: new Date(now - i).toISOString(),
      })),
    )
    .select("id");

  if (error) throw new Error("주제 저장 실패");
}

const CATEGORY_PAGE_MIN_LINKS = 3;
const CATEGORY_PAGE_PICK_COUNT = 5;

/**
 * 방식 1: HTTP — 주어진 URL이 특정 게시글이면 그 글로 게시글 주제 1건을,
 * 여러 게시글이 나열된 카테고리/목록 페이지(예: 네이버 뉴스 섹션)면
 * 그중 무작위 5건을 골라 각각 게시글 주제를 생성한다.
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
      const drafts = await structureThreadsCandidates({ rawText, maxItems: valid.length, apiKey: apiKey ?? "" });
      await insertCandidates(supabase, user.id, "http", url, drafts, categoryId);
      revalidatePath("/trends");
      return { success: true, count: drafts.length };
    }

    // 개별 게시글 페이지
    const text = await fetchUrlText(url);
    const drafts = await structureThreadsCandidates({ rawText: text, maxItems: 1, apiKey: apiKey ?? "" });
    await insertCandidates(supabase, user.id, "http", url, drafts, categoryId);
    revalidatePath("/trends");
    return { success: true, count: drafts.length };
  } catch (err) {
    return { error: userFacingError(err) };
  }
}

/** 방식 2: RSS(NewsBlur) — 연결된 NewsBlur 계정에서 선택한 구독 피드의 최근 글로 게시글 주제 후보를 생성한다. */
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
    const drafts = await structureThreadsCandidates({ rawText, maxItems: items.length, apiKey: apiKey ?? "" });
    await insertCandidates(supabase, user.id, "rss", feedTitle || feedId, drafts, categoryId);
    revalidatePath("/trends");
    return { success: true, count: drafts.length };
  } catch (err) {
    return { error: userFacingError(err) };
  }
}

/** 방식 3: Perplexity — 시드 주제로 현재 트렌딩 앵글을 찾아 게시글 주제 후보를 생성한다. */
export async function collectFromPerplexityAction(
  _prevState: CollectState,
  formData: FormData,
): Promise<CollectState> {
  const user = await requireProgramAccess();
  // The server action carries the screen's member in FormData and checks it against the signed-in member.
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
      return {
        error: "Perplexity API 키가 등록되어 있지 않습니다. [설정 페이지](/settings)에서 Perplexity API 키(pplx-...)를 먼저 등록해 주세요.",
        code: "no_key",
      };
    }

    const openaiKey = await resolveApiKey(supabase, user.id, "openai");
    const trendText = await searchPerplexityTrending(topic, perplexityKey, setting);
    const drafts = await structureThreadsCandidates({ rawText: trendText, maxItems: 5, apiKey: openaiKey ?? "" });
    await insertCandidates(supabase, user.id, "perplexity", topic, drafts, categoryId);
    revalidatePath("/trends");
    return { success: true, count: drafts.length };
  } catch (err) {
    if (isPerplexityRequestError(err)) {
      if (err.status === 403) {
        return {
          error: "Perplexity가 이 키의 요청을 허용하지 않았습니다(403). Perplexity 설정에서 이 키가 속한 API 프로젝트(그룹)에 API 사용 권한이 켜져 있는지 확인해 주세요.",
          code: "forbidden",
        };
      }
      if (err.code === "auth") {
        return {
          error: "Perplexity API 키 인증에 실패했습니다(401). Perplexity에서 키를 확인하거나 재발급한 뒤 [설정 페이지](/settings)에 Perplexity API 키(pplx-...)를 다시 입력해 주세요.",
          code: "auth",
        };
      }
      return { error: err.message, code: err.code };
    }
    if (err instanceof CollectorProviderError) {
      if (err.provider === "openai" && (err.status === 401 || err.status === 403)) {
        return {
          error: `OpenAI API 키가 유효하지 않거나 권한이 없습니다(${err.status}). [설정 페이지](/settings)에서 본인 OpenAI API 키를 다시 확인해 주세요.`,
        };
      }
      return { error: err.message };
    }
    const msg = userFacingError(err);
    return { error: msg };
  }
}

export async function deleteCandidateAction(formData: FormData) {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();

  await supabase.from("threads_candidates").delete().eq("user_id", user.id).eq("id", id);

  revalidatePath("/trends");
}
