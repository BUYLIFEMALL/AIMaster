import { NextRequest, NextResponse } from "next/server";

import { checkProgramAccessApi } from "@/lib/access";
import { resolveAnthropicKey } from "@/lib/apiKeys";
import { askAboutFeature, buildFeatureContext, MAX_QUESTION_CHARS } from "@/lib/feature-dict/ask";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/** POST { id, question } — 기능 하나에 대한 질문을 회원 본인 Claude 키로 답한다(메인 사이트 판과 같은 동작). */
export async function POST(req: NextRequest) {
  // 로그인 + 이 프로그램 이용 권한(메인 사이트 판보다 한 단계 더: 판정 순서는 lib/accessRule.ts)
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });

  // 입력 검증은 회원 키 조회·AI 호출보다 먼저 — 잘못된 본문은 모두 400.
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return bad("요청 형식이 올바르지 않아요.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return bad("요청 형식이 올바르지 않아요.");
  const { id: rawId, question: rawQuestion } = body as Record<string, unknown>;
  if (typeof rawId !== "string" || !/^F-\d{3}$/i.test(rawId.trim())) return bad("없는 기능 번호입니다.");
  if (typeof rawQuestion !== "string") return bad("질문을 적어 주세요.");
  const id = rawId.trim().toUpperCase();
  const question = rawQuestion.trim();
  if (!question) return bad("질문을 적어 주세요.");
  if (question.length > MAX_QUESTION_CHARS) return bad(`질문은 ${MAX_QUESTION_CHARS}자까지 적을 수 있어요.`);

  const context = buildFeatureContext(id);
  if (!context) return bad("없는 기능 번호입니다.");

  // 본인 키만 — 키가 없으면 다른 키로 대신 부르지 않고 등록 안내로 끝낸다.
  const apiKey = await resolveAnthropicKey(access.user.id);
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
    console.error("[class-feature-dict ask]", status ?? "", (e as Error).message?.slice(0, 200));
    const msg =
      status === 401 ? "Claude API 키가 맞지 않아요. API 설정에서 키를 확인해 주세요."
      : status === 429 ? "Claude API 사용 한도에 걸렸어요. 잠시 뒤 다시 물어봐 주세요."
      : "AI 답변을 받지 못했어요. 결과를 모르는 채로 자동으로 다시 묻지 않으니, 필요하면 한 번 더 눌러 주세요.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
