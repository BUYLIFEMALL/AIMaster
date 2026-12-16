import { NextRequest, NextResponse } from "next/server";

import { resolveApiKey } from "@/lib/apiKeys";
import { askAboutFeature, buildFeatureContext, MAX_QUESTION_CHARS } from "@/lib/references/aimaster-class/ask";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/** POST { id, question } — AIMaster Class 기능 하나에 대한 질문을 회원 본인 Claude 키로 답한다. */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인한 회원만 AI에게 물어볼 수 있어요." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const id = String(body.id ?? "").toUpperCase().slice(0, 10);
  const question = String(body.question ?? "").trim();
  if (!question) return NextResponse.json({ error: "질문을 적어 주세요." }, { status: 400 });
  if (question.length > MAX_QUESTION_CHARS)
    return NextResponse.json({ error: `질문은 ${MAX_QUESTION_CHARS}자까지 적을 수 있어요.` }, { status: 400 });

  const context = buildFeatureContext(id);
  if (!context) return NextResponse.json({ error: "없는 기능 번호입니다." }, { status: 400 });

  // 본인 키만 — 키가 없으면 다른 키로 대신 부르지 않고 등록 안내로 끝낸다.
  const apiKey = await resolveApiKey(createServiceClient(), user.id, "anthropic");
  if (!apiKey)
    return NextResponse.json(
      { error: "회원님의 Claude(Anthropic) API 키가 없어요. API 설정에서 등록한 뒤 다시 물어봐 주세요.", needKey: true },
      { status: 400 },
    );

  try {
    const answer = await askAboutFeature(apiKey, context, question);
    return NextResponse.json({ answer });
  } catch (e) {
    const status = (e as { status?: number }).status;
    console.error("[aimaster-class ask]", status ?? "", (e as Error).message?.slice(0, 200));
    const msg =
      status === 401 ? "Claude API 키가 맞지 않아요. API 설정에서 키를 확인해 주세요."
      : status === 429 ? "Claude API 사용 한도에 걸렸어요. 잠시 뒤 다시 물어봐 주세요."
      : "AI 답변을 받지 못했어요. 결과를 모르는 채로 자동으로 다시 묻지 않으니, 필요하면 한 번 더 눌러 주세요.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
