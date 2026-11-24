// 화풍 프롬프트 게시판 — 브라우저에서 이 프로그램 서버 경로(/api/prompts…)를 부르는 함수.
// 화면 파일은 fetch를 직접 쓰지 않고 이 함수만 부른다(tests/screens.test.mjs 규칙).
import type { CustomPrompt, PresetPrompt } from "./board.ts";

type Fetcher = typeof fetch;
export type BoardData = { defaults: PresetPrompt[] | null; personal: CustomPrompt[] | null; error: string };
export type SaveInput = { id?: string; sourceId: string; style_id: string; label: string; prompt: string };

async function body(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}
const errorOf = (d: Record<string, unknown>, fallback: string) => (typeof d.error === "string" && d.error ? d.error : fallback);

/** 기본 예시와 나만의 프롬프트를 함께 읽는다. 한쪽이 실패해도 다른 쪽은 보여 준다(null = 못 읽음) */
export async function loadPromptBoard(fetcher: Fetcher): Promise<BoardData> {
  const [a, b] = await Promise.allSettled([fetcher("/api/prompts", { cache: "no-store" }), fetcher("/api/prompts/custom", { cache: "no-store" })]);
  const errors: string[] = [];
  let defaults: PresetPrompt[] | null = null;
  let personal: CustomPrompt[] | null = null;
  if (a.status === "fulfilled") {
    const d = await body(a.value);
    if (a.value.ok && Array.isArray(d.prompts)) defaults = d.prompts as PresetPrompt[];
    else errors.push(errorOf(d, "기본 예시를 불러오지 못했습니다."));
  } else errors.push("기본 예시를 불러오지 못했습니다.");
  if (b.status === "fulfilled") {
    const d = await body(b.value);
    if (b.value.ok && Array.isArray(d.prompts)) personal = d.prompts as CustomPrompt[];
    else errors.push(errorOf(d, "나만의 프롬프트를 불러오지 못했습니다."));
  } else errors.push("나만의 프롬프트를 불러오지 못했습니다.");
  return { defaults, personal, error: [...new Set(errors)].join(" ") };
}

/** 나만의 프롬프트 저장(id가 있으면 고치기). 실패하면 회원에게 보일 문구로 던진다 */
export async function saveCustomPrompt(fetcher: Fetcher, input: SaveInput): Promise<void> {
  const res = await fetcher("/api/prompts/custom", {
    method: input.id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: input.id, source_prompt_id: input.sourceId, style_id: input.style_id, label: input.label, prompt: input.prompt, display_order: 0 }),
  });
  if (!res.ok) throw new Error(errorOf(await body(res), "저장하지 못했습니다."));
}

export async function deleteCustomPrompt(fetcher: Fetcher, id: string): Promise<void> {
  const res = await fetcher(`/api/prompts/custom?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(errorOf(await body(res), "지우지 못했습니다."));
}
