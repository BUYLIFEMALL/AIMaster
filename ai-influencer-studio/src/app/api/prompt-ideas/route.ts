import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { deleteUserAnthropicApiKey, getUserAnthropicApiKey, maskApiKey, saveUserAnthropicApiKey } from "@/lib/apiKeys";
import { checkIdeaInput, ideaModel, makeIdeas } from "@/lib/promptIdeas";
import { providerLabel } from "@/lib/textChoice";
import { resolveTextAccess } from "@/lib/textAccess";
import { textClient } from "@/lib/textClient";
import { classifyTextFailure, textFailureMessage } from "@/lib/textOutput";
import { TEXT_FAILURE_STATUS } from "@/lib/textRoute";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 90;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** GET — 본인 Claude 키 등록 상태(가린 값) */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  const key = await getUserAnthropicApiKey(access.user.id);
  return NextResponse.json({ key: key ? maskApiKey(key) : null });
}

/** PUT — 본인 Claude 키 저장(다른 프로그램과 함께 쓰는 값) */
export async function PUT(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  const body = (await request.json().catch(() => null)) as { apiKey?: unknown } | null;
  const key = typeof body?.apiKey === "string" ? body.apiKey.trim() : "";
  if (!key.startsWith("sk-ant-") || key.length > 300 || /\s/.test(key)) return fail("Claude API 키(sk-ant-…)를 확인해 주세요.", 400);
  if (!(await saveUserAnthropicApiKey(access.user.id, key))) return fail("키를 저장하지 못했습니다.", 500);
  return NextResponse.json({ key: maskApiKey(key) });
}

/** DELETE — 본인 Claude 키 지우기(공용 표라 다른 프로그램에서도 사라짐). 요청 내용은 읽지 않는다 — 로그인 회원·anthropic만 */
export async function DELETE() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  // 저장소 준비 예외도 원문 없이 같은 고정 문구로
  const ok = await deleteUserAnthropicApiKey(access.user.id).catch(() => false);
  if (!ok) return fail("키를 지우지 못했습니다. 잠시 뒤 다시 시도해 주세요.", 500);
  return NextResponse.json({ key: null });
}

/** POST — 주제·키워드로 장면 프롬프트 5개. 저장한 텍스트·분석 모델(없으면 Claude 균형)과 회원 본인 키로 한 번만 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  const input = checkIdeaInput(await request.json().catch(() => null));
  if (!input.ok) return fail(input.error, 400);
  const text = await resolveTextAccess(access.user.id, ideaModel(undefined));
  if (!text.ok) return NextResponse.json({ error: text.error, needApiKey: text.needApiKey }, { status: text.status });
  const { apiKey, choice } = text;

  try {
    const ai = textClient(apiKey, choice);
    const out = await makeIdeas({ ...input.value, model: choice.id }, async (body) => {
      const res = await ai.models.generateContent({
        model: body.model,
        contents: body.messages[0].content,
        config: { systemInstruction: body.system, responseMimeType: "application/json", responseJsonSchema: body.output_config.format.schema },
      });
      return { stop_reason: res.stop ?? "end_turn", content: [{ type: "text", text: res.text }] };
    });
    return out.ok ? NextResponse.json({ ideas: out.ideas }) : fail(out.error, 502);
  } catch (e) {
    const kind = classifyTextFailure(e);
    return fail(textFailureMessage(kind, providerLabel(choice.provider)), TEXT_FAILURE_STATUS[kind]);
  }
}
