// 쓰레드 바로 올리기 — 2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_PLATFORM_PUBLISH.md.
// 호출 순서(항목 → 처리 완료 확인 → 묶음 → 게시)는 threads-content-ops/lib/threadsPublish.ts와 같다.
// 다른 점: 게시 전후로 최근 글을 확인해 두 번 올리지 않고, 게시 요청은 한 번만, 결과를 모르면 unknown.
const GRAPH = "https://graph.threads.net/v1.0";
/** 이 시간 안의 같은 글은 이미 올라간 것으로 본다 */
const SAME_POST_MS = 10 * 60 * 1000;
/** 사진 처리 전체 대기(함수 300초 안) */
const READY_MS = 180_000;

export type ThreadsInput = { userId: string; accessToken: string; text: string; imageUrls: string[] };
export type ThreadsResult =
  | { state: "published" | "duplicate"; permalink: string }
  | { state: "failed" | "unknown"; error: string };
type Deps = { fetchImpl?: typeof fetch; now?: () => number; sleep?: (ms: number) => Promise<void> };
type Recent = { text?: string; timestamp?: string; permalink?: string };

class GraphError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// 주제 태그는 #이 빠진 채 돌아올 수 있어 빼고 비교한다
const sameKey = (text: string) => text.replace(/#/g, "").replace(/\s+/g, " ").trim();

export async function publishThreadsOnce(input: ThreadsInput, deps: Deps = {}): Promise<ThreadsResult> {
  const { userId, accessToken, text, imageUrls } = input;
  const get = deps.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const startedAt = now();

  async function call<T>(target: string, params: Record<string, string>, method: "GET" | "POST" = "GET"): Promise<T> {
    const query = new URLSearchParams({ ...params, access_token: accessToken }).toString();
    const res = await get(
      method === "GET" ? `${GRAPH}/${target}?${query}` : `${GRAPH}/${target}`,
      method === "GET"
        ? { cache: "no-store", signal: AbortSignal.timeout(20_000) }
        : { method, body: query, headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store", signal: AbortSignal.timeout(20_000) },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new GraphError(res.status, String(data?.error?.message ?? res.status));
    return data as T;
  }
  const why = (e: unknown) => String((e as Error)?.message ?? "").split(accessToken).join("***").slice(0, 160);
  const findSame = async () => {
    const { data } = await call<{ data: Recent[] }>(`${userId}/threads`, { fields: "text,timestamp,permalink", limit: "25" });
    return data.find((p) => sameKey(p.text ?? "") === sameKey(text) && Date.parse(p.timestamp ?? "") >= startedAt - SAME_POST_MS);
  };
  const create = async (params: Record<string, string>) => (await call<{ id: string }>(`${userId}/threads`, params, "POST")).id;
  const waitReady = async (id: string) => {
    while (now() - startedAt < READY_MS) {
      const { status } = await call<{ status?: string }>(id, { fields: "status,error_message" });
      if (status === "FINISHED") return;
      if (status === "ERROR" || status === "EXPIRED") throw new Error(`사진 처리 실패(${status})`);
      await sleep(2000);
    }
    throw new Error("사진 처리 시간 초과");
  };

  let container: string;
  try {
    const same = await findSame();
    if (same) return { state: "duplicate", permalink: same.permalink ?? "" };
    if (imageUrls.length === 1) {
      container = await create({ media_type: "IMAGE", image_url: imageUrls[0], text });
    } else {
      const children: string[] = [];
      for (const url of imageUrls) children.push(await create({ media_type: "IMAGE", image_url: url, is_carousel_item: "true" }));
      for (const id of children) await waitReady(id);
      container = await create({ media_type: "CAROUSEL", children: children.join(","), text });
    }
    await waitReady(container);
  } catch (e) {
    return { state: "failed", error: `쓰레드에 올리지 못했습니다(게시 전 중단). ${why(e)}` };
  }

  let id: string;
  try {
    id = (await call<{ id: string }>(`${userId}/threads_publish`, { creation_id: container }, "POST")).id;
  } catch (e) {
    const found = await findSame().catch(() => undefined);
    if (found) return { state: "published", permalink: found.permalink ?? "" };
    if (e instanceof GraphError && e.status >= 400 && e.status < 500) return { state: "failed", error: `쓰레드가 게시를 거절했습니다. ${why(e)}` };
    return { state: "unknown", error: "올라갔는지 확인하지 못했습니다. 다시 누르기 전에 쓰레드에서 확인해 주세요." };
  }
  const link = await call<{ permalink?: string }>(id, { fields: "permalink" }).catch(() => null);
  return { state: "published", permalink: link?.permalink ?? "" };
}
