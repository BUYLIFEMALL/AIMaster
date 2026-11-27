import "server-only";
// 글 수집이 쓰는 회원 본인 키 읽기(2026-11-28 키워드 분석기) — 공용 user_api_keys에서 이 회원 것만. 운영자·다른 회원 키로 대신하지 않는다.
// 글 수집 서비스가 시험에서 가짜 DB를 넣을 수 있게 DB 연결을 인수로 받는다(SEO 스튜디오 lib/apiKeys.ts resolveApiKey와 같은 모양).
type Db = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
export type CollectorKeyProvider = "gemini" | "perplexity" | "youtube_api_key";

export async function resolveApiKey(db: Db, userId: string, provider: CollectorKeyProvider): Promise<string | null> {
  const { data } = await db.from("user_api_keys").select("api_key").eq("user_id", userId).eq("provider", provider).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return typeof data?.api_key === "string" && data.api_key ? data.api_key : null;
}
