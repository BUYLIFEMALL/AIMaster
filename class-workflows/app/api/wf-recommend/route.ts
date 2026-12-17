import { NextRequest, NextResponse } from "next/server";

import { checkProgramAccessApi } from "@/lib/access";
import { normalizeProvider, resolveMemberKey } from "@/lib/apiKeys";
import { resolveModel, DEFAULT_PROVIDER } from "@/lib/workflows/models";
import { recommend } from "@/lib/workflows/recommend";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/**
 * POST { confirmed, text, answers[], provider, model } — 회원 업무 설명을 읽고 맞는 사례를 추천한다.
 * 회원이 고른 제공자(OpenAI·Claude·Gemini)의 본인 키로만 호출(폴백 없음). 응답 JSON 모양은 원본 화면과 동일.
 */
export async function POST(req: NextRequest) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error, code: "disabled" }, { status: access.status });

  let body: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않아요.", code: "unfit" }, { status: 400 });
  }

  if (body.confirmed !== true) return NextResponse.json({ error: "확인 뒤 다시 눌러 주세요.", code: "unfit" }, { status: 400 });
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ error: "업무 설명을 적어 주세요.", code: "unfit" }, { status: 400 });
  const answers = Array.isArray(body.answers) ? body.answers.filter((a): a is string => typeof a === "string").slice(0, 2) : [];

  const provider = normalizeProvider(body.provider) ?? DEFAULT_PROVIDER;
  const model = resolveModel(provider, body.model);

  // 본인 키만 — 없으면 다른 키로 대신 부르지 않고 등록 안내로 끝낸다.
  const apiKey = await resolveMemberKey(access.user.id, provider);
  if (!apiKey) {
    const label = provider === "anthropic" ? "Claude(Anthropic)" : provider === "openai" ? "OpenAI" : "Gemini(Google)";
    return NextResponse.json(
      { error: `회원님의 ${label} API 키가 없어요. 메인 사이트 API 설정에서 등록한 뒤 다시 눌러 주세요.`, code: "nokey" },
      { status: 400 },
    );
  }

  try {
    const result = await recommend({ provider, model, apiKey, text, answers });
    return NextResponse.json(result);
  } catch (e) {
    const status = (e as { status?: number }).status;
    // 로그에 회원 키·요청 원문이 섞이지 않도록 제공자·상태·오류 이름만 남긴다(메시지 본문 금지).
    console.error("[class-workflows wf-recommend]", provider, status ?? "", (e as Error).name ?? "error");
    if (status === 401) return NextResponse.json({ error: "API 키가 맞지 않아요. API 설정에서 키를 확인해 주세요.", code: "nokey" }, { status: 400 });
    if (status === 429) return NextResponse.json({ error: "AI 사용 한도에 걸렸어요. 잠시 뒤 다시 눌러 주세요.", reason: "limit" }, { status: 429 });
    return NextResponse.json({ error: "추천을 만들지 못했어요. 다시 누르거나 아래에서 직접 찾아보세요.", code: "unfit" }, { status: 502 });
  }
}
