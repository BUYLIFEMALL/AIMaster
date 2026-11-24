// 화풍 프롬프트 게시판 서버 처리 — 순수 함수(의존성 주입)라 시험에서 가짜 DB로 확인한다.
// 나만의 프롬프트 처리는 ai-image-studio/lib/prompts/customPromptHandlers.ts와 같은 규칙(기본 예시를 바탕으로 복사, 본인 행만, 30일)이다.
// - DB는 로그인 세션 클라이언트(RLS 적용)로 읽고 쓴다. 본인 행 조건(user_id)도 코드에서 한 번 더 건다.
// - 기본 예시(style_preset_prompts)는 읽기만 한다. 고치는 곳은 AI 이미지 스튜디오 관리 화면 한 곳.
import { CUSTOM_PROMPT_FIELDS, PRESET_FIELDS, isPromptId, validateCustomPrompt } from "./board.ts";
import { isStyleId } from "./styles.ts";
import { sameOrigin } from "../convert/handler.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };
export type PromptDeps = {
  authorize: () => Promise<{ allowed: true; userId: string } | { allowed: false; error: string; status: number }>;
  client: () => Promise<Db>;
  now?: () => Date;
};
type Reply = { status: number; body: Record<string, unknown> };

const ok = (body: Record<string, unknown>, status = 200): Reply => ({ status, body });
const bad = (error: string, status = 400): Reply => ({ status, body: { error } });
const missing = () => bad("내 프롬프트를 찾을 수 없습니다. 지웠거나 보관 기간(30일)이 끝났을 수 있습니다.", 404);
function failed(error: { code?: string } | null): Reply {
  const unavailable = error?.code === "42P01" || error?.code === "PGRST205";
  return bad(unavailable ? "프롬프트 보관함을 준비 중입니다. 잠시 뒤 다시 시도해 주세요." : "프롬프트를 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.", unavailable ? 503 : 500);
}

export function createPromptHandlers(deps: PromptDeps) {
  const nowIso = () => (deps.now ? deps.now() : new Date()).toISOString();
  /** write: 추가·수정·삭제 — 같은 사이트(정확한 origin)에서 온 요청만 받는다 */
  async function gate(req?: Request): Promise<Reply | { userId: string; db: Db }> {
    const auth = await deps.authorize();
    if (!auth.allowed) return bad(auth.error, auth.status);
    if (req && !sameOrigin(req.headers.get("origin"), req.url)) return bad("이 사이트 화면에서만 저장할 수 있습니다.", 403);
    return { userId: auth.userId, db: await deps.client() };
  }
  const readJson = async (req: Request): Promise<unknown> => {
    const text = await req.text();
    if (text.length > 64_000) throw new Error("too-big");
    return JSON.parse(text);
  };

  return {
    /** 기본 예시 — 화풍 하나 또는 전체 */
    async listPresets(req: Request): Promise<Reply> {
      const g = await gate();
      if ("status" in g) return g;
      const style = new URL(req.url).searchParams.get("style_id");
      if (style && !isStyleId(style)) return bad("화풍 이름을 확인해 주세요.");
      let q = g.db.from("style_preset_prompts").select(PRESET_FIELDS);
      if (style) q = q.eq("style_id", style);
      const { data, error } = await q.order("style_id", { ascending: true }).order("display_order", { ascending: true });
      return error ? failed(error) : ok({ prompts: (data ?? []).filter((p: { style_id: unknown }) => isStyleId(p.style_id)) });
    },

    async listCustom(req: Request): Promise<Reply> {
      const g = await gate();
      if ("status" in g) return g;
      const style = new URL(req.url).searchParams.get("style_id");
      if (style && !isStyleId(style)) return bad("화풍 이름을 확인해 주세요.");
      let q = g.db.from("ais_user_style_prompts").select(CUSTOM_PROMPT_FIELDS).eq("user_id", g.userId).gt("expires_at", nowIso());
      if (style) q = q.eq("style_id", style);
      const { data, error } = await q.order("display_order", { ascending: true }).order("created_at", { ascending: false });
      return error ? failed(error) : ok({ prompts: data ?? [] });
    },

    async createCustom(req: Request): Promise<Reply> {
      const g = await gate(req);
      if ("status" in g) return g;
      let body: unknown;
      try {
        body = await readJson(req);
      } catch {
        return bad("입력 내용을 확인해 주세요.");
      }
      const checked = validateCustomPrompt(body);
      if (!checked.ok) return bad(checked.error);
      const sourceId = (body as Record<string, unknown>).source_prompt_id;
      if (!isPromptId(sourceId)) return bad("바탕으로 쓸 기본 예시를 골라 주세요.");
      const source = await g.db.from("style_preset_prompts").select("id").eq("id", sourceId).maybeSingle();
      if (source.error) return failed(source.error);
      if (!source.data) return bad("기본 예시를 찾을 수 없습니다. 목록을 새로고침해 주세요.", 404);
      const { data, error } = await g.db
        .from("ais_user_style_prompts")
        .insert({ ...checked.data, user_id: g.userId, source_prompt_id: sourceId })
        .select(CUSTOM_PROMPT_FIELDS)
        .single();
      return error ? failed(error) : ok({ prompt: data }, 201);
    },

    async updateCustom(req: Request): Promise<Reply> {
      const g = await gate(req);
      if ("status" in g) return g;
      let body: unknown;
      try {
        body = await readJson(req);
      } catch {
        return bad("입력 내용을 확인해 주세요.");
      }
      const checked = validateCustomPrompt(body);
      if (!checked.ok) return bad(checked.error);
      const id = (body as Record<string, unknown>).id;
      if (!isPromptId(id)) return bad("프롬프트 번호를 확인해 주세요.");
      const { data, error } = await g.db
        .from("ais_user_style_prompts")
        .update(checked.data)
        .eq("id", id)
        .eq("user_id", g.userId)
        .gt("expires_at", nowIso())
        .select(CUSTOM_PROMPT_FIELDS)
        .maybeSingle();
      return error ? failed(error) : data ? ok({ prompt: data }) : missing();
    },

    async deleteCustom(req: Request): Promise<Reply> {
      const g = await gate(req);
      if ("status" in g) return g;
      const id = new URL(req.url).searchParams.get("id");
      if (!isPromptId(id)) return bad("프롬프트 번호를 확인해 주세요.");
      const { data, error } = await g.db.from("ais_user_style_prompts").delete().eq("id", id).eq("user_id", g.userId).select("id").maybeSingle();
      return error ? failed(error) : data ? ok({ success: true }) : missing();
    },
  };
}
