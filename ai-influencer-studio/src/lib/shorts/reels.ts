// 인스타 릴스 바로 올리기 — 2026-11-23. 호출 순서는 shots/src/lib/instagram/client.ts(릴스)와 같다.
// 다른 점: 게시 전후 최근 글 확인, 게시 요청은 한 번만, 결과를 모르면 unknown.
export type ReelInput = { base: string; igUserId: string; accessToken: string; videoUrl: string; caption: string };
export type ReelResult = { state: "published" | "duplicate"; permalink: string } | { state: "failed" | "unknown"; error: string };
type Deps = {
  /** 최근 같은 글. 확인하지 못하면 던진다 */
  findSame: () => Promise<{ permalink?: string | null } | null>;
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};
/** 영상 처리 대기(함수 300초 안) */
const READY_MS = 220_000;

class GraphError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function publishReelOnce(input: ReelInput, deps: Deps): Promise<ReelResult> {
  const { base, igUserId, accessToken, videoUrl, caption } = input;
  const get = deps.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  async function call<T>(target: string, params: Record<string, string>, method: "GET" | "POST" = "GET"): Promise<T> {
    const query = new URLSearchParams({ ...params, access_token: accessToken }).toString();
    const res = await get(
      method === "GET" ? `${base}/${target}?${query}` : `${base}/${target}`,
      method === "GET"
        ? { cache: "no-store", signal: AbortSignal.timeout(20_000) }
        : { method, body: query, headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store", signal: AbortSignal.timeout(20_000) },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new GraphError(res.status, String(data?.error?.message ?? res.status));
    return data as T;
  }
  const why = (e: unknown) => String((e as Error)?.message ?? "").split(accessToken).join("***").slice(0, 160);

  let container: string;
  try {
    const same = await deps.findSame();
    if (same) return { state: "duplicate", permalink: same.permalink ?? "" };
    container = (await call<{ id: string }>(`${igUserId}/media`, {
      media_type: "REELS", video_url: videoUrl, caption, share_to_feed: "true", is_ai_generated: "true",
    }, "POST")).id;
    const started = now();
    for (;;) {
      const { status_code: code } = await call<{ status_code?: string }>(container, { fields: "status_code" });
      if (code === "FINISHED") break;
      if (code === "ERROR" || code === "EXPIRED") throw new Error(`영상 처리 실패(${code})`);
      if (now() - started >= READY_MS) throw new Error("영상 처리 시간 초과");
      await sleep(5000);
    }
  } catch (e) {
    return { state: "failed", error: `릴스에 올리지 못했습니다(게시 전 중단). ${why(e)}` };
  }

  let id: string;
  try {
    id = (await call<{ id: string }>(`${igUserId}/media_publish`, { creation_id: container }, "POST")).id;
  } catch (e) {
    const found = await deps.findSame().catch(() => null);
    if (found) return { state: "published", permalink: found.permalink ?? "" };
    if (e instanceof GraphError && e.status >= 400 && e.status < 500) return { state: "failed", error: `인스타그램이 게시를 거절했습니다. ${why(e)}` };
    return { state: "unknown", error: "올라갔는지 확인하지 못했습니다. 다시 누르기 전에 인스타그램에서 확인해 주세요." };
  }
  const link = await call<{ permalink?: string }>(id, { fields: "permalink" }).catch(() => null);
  return { state: "published", permalink: link?.permalink ?? "" };
}
