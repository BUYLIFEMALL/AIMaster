import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserAnthropicApiKey, maskApiKey, saveUserAnthropicApiKey } from "@/lib/apiKeys";
import { checkIdeaInput, makeIdeas } from "@/lib/promptIdeas";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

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

/** POST — 주제·키워드로 장면 프롬프트 5개. 회원 본인 키로 한 번만 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  const input = checkIdeaInput(await request.json().catch(() => null));
  if (!input.ok) return fail(input.error, 400);
  const apiKey = await getUserAnthropicApiKey(access.user.id);
  if (!apiKey) return NextResponse.json({ error: "Claude API 키가 필요합니다. 「API키등록·플랫폼연동」에서 본인 키를 넣어 주세요.", needApiKey: true }, { status: 400 });

  try {
    const client = new Anthropic({ apiKey, authToken: null, baseURL: "https://api.anthropic.com", maxRetries: 0, timeout: 50_000 });
    const out = await makeIdeas(input.value, (body) => client.messages.create(body));
    return out.ok ? NextResponse.json({ ideas: out.ideas }) : fail(out.error, 502);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return fail("Claude API 키가 올바르지 않거나 이 모델을 쓸 권한이 없습니다.", 400);
    if (e instanceof Anthropic.RateLimitError) return fail("Claude API 사용 한도에 걸렸습니다. 잠시 뒤 다시 눌러 주세요.", 429);
    if (e instanceof Anthropic.APIConnectionTimeoutError) return fail("시간 안에 응답이 오지 않았습니다. 사용량은 차감됐을 수 있습니다.", 504);
    if (e instanceof Anthropic.BadRequestError) return fail("Claude가 요청을 받지 않았습니다. 본인 계정의 결제 잔액과 모델 사용 가능 여부를 확인해 주세요.", 400);
    return fail("Claude 호출에 실패했습니다. 잠시 뒤 다시 눌러 주세요.", 502);
  }
}
