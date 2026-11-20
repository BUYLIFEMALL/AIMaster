import "server-only";

const KOREAN_REGEX = /[가-힣]/;

export function containsKorean(text: string): boolean {
  return KOREAN_REGEX.test(text);
}

// 2026-11-21 IMPROVEMENTS #11: 기본 AI = Claude. Claude 키만 등록한 회원도 번역되게 회원 본인 anthropic 키를 먼저 쓴다.
// 짧은 번역이라 저가 모델, 재시도 없음(회원 키 이중 과금 방지).
export const TRANSLATE_CLAUDE_MODEL = "claude-haiku-5-5";

// A2(Master msg_68b73a3348c1): 요청과 본문 수신 전체를 마감 하나로 묶는다. 마감이 되면 fetch 취소 신호를 보내고
// 실패로 처리해 원본 키워드로 돌아간다(재시도·다른 제공자 호출 없음). 15초 = 이 앱의 다른 외부 호출 제한
// (lib/youtube/youtubeData.ts 기본 15초, lib/schedulerMember/cronJobOrg.ts 15초)과 같고, 알림 예약 작업(maxDuration 300초)이
// 여러 검색어를 차례로 번역해도 한 건이 예산을 다 쓰지 않게 하는 값이다.
export const TRANSLATE_CLAUDE_TIMEOUT_MS = 15_000;

async function callClaude(apiKey: string, prompt: string): Promise<string> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Claude 번역 시간 초과"));
    }, TRANSLATE_CLAUDE_TIMEOUT_MS);
  });
  const work = (async () => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({ model: TRANSLATE_CLAUDE_MODEL, max_tokens: 64, messages: [{ role: "user", content: prompt }] }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Claude 호출 실패 (${res.status})`);
    const data = await res.json();
    const block = Array.isArray(data.content) ? data.content.find((b: { type?: string }) => b?.type === "text") : null;
    return (block?.text ?? "").trim();
  })();
  work.catch(() => {}); // 마감 뒤 늦게 끝나는 실패가 처리되지 않은 오류로 남지 않게
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAI(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI 호출 실패 (${res.status})`);
  const data = await res.json();
  return (data.choices?.[0]?.message?.content ?? "").trim();
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0 } }),
    },
  );
  if (!res.ok) throw new Error(`Gemini 호출 실패 (${res.status})`);
  const data = await res.json();
  return (data.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim();
}

/**
 * 알리익스프레스 Affiliate API(aliexpress.affiliate.product.query)의 keywords
 * 파라미터는 한글 검색어를 사실상 무시한다 — 에러 없이 "Call succeeds"로 응답하지만
 * 키워드와 무관한 인기상품(판매량 기준 베스트셀러로 추정)을 반환한다. 실계정으로
 * 직접 확인됨(2026-09-01): "자전거 렌턴"/"자전거 랜턴" → 무관 상품, "bike light"/
 * "bicycle lantern" → 정확한 자전거 라이트 상품. 그래서 한글 키워드는 검색 전에
 * 영어로 번역한다. 번역용 AI 키가 없거나 번역이 실패하면 원본 키워드로 폴백한다
 * (전혀 검색을 안 하는 것보다는, 부정확하더라도 시도하는 편이 낫다는 판단).
 */
export async function translateToEnglishKeyword(
  keyword: string,
  keys: { anthropic?: string | null; openai?: string | null; gemini?: string | null },
): Promise<{ keyword: string; translated: boolean }> {
  if (!containsKorean(keyword)) return { keyword, translated: false };
  if (!keys.anthropic && !keys.openai && !keys.gemini) return { keyword, translated: false };

  const prompt = `다음 한글 쇼핑 검색어를 알리익스프레스(AliExpress)에서 검색하기 좋은 간결한 영어 검색어 1개로 번역해줘. 설명이나 따옴표 없이 번역된 영어 검색어만 출력해:\n"${keyword}"`;

  try {
    // 한 제공자만 한 번 부른다(실패해도 다른 제공자로 다시 부르지 않음 — 원본 키워드로 폴백)
    const result = keys.anthropic
      ? await callClaude(keys.anthropic, prompt)
      : keys.openai
        ? await callOpenAI(keys.openai, prompt)
        : await callGemini(keys.gemini!, prompt);
    const cleaned = result.replace(/^["'“”]|["'“”]$/g, "").trim();
    return cleaned ? { keyword: cleaned, translated: true } : { keyword, translated: false };
  } catch {
    return { keyword, translated: false };
  }
}
