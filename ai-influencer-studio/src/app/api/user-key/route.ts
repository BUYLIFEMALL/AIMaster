import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { deleteUserApiKey, getUserGeminiApiKey, getUserHostedApiKey, getUserOpenAIApiKey, maskApiKey, saveUserApiKey } from "@/lib/apiKeys";
import { IMAGE_PROVIDERS, type ImageProvider } from "@/lib/imageModels";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 2026-11-23: Gemini·OpenAI·Replicate·fal 네 곳. 회원 본인 키의 가린 값만 돌려준다. hasKey·maskedKey는 예전 그대로 Gemini.
export async function GET() {
  const auth = await checkProgramAccessApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = auth.user.id;
  const [gemini, openai, replicate, fal] = await Promise.all([
    getUserGeminiApiKey(id), getUserOpenAIApiKey(id), getUserHostedApiKey(id, "replicate"), getUserHostedApiKey(id, "fal"),
  ]);
  const mask = (key: string | null) => (key ? maskApiKey(key) : null);
  return NextResponse.json({
    hasKey: !!gemini,
    maskedKey: mask(gemini),
    keys: { gemini: mask(gemini), openai: mask(openai), replicate: mask(replicate), fal: mask(fal) },
  });
}

export async function POST(req: Request) {
  const auth = await checkProgramAccessApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await req.json().catch(() => null)) as { provider?: unknown; apiKey?: unknown } | null;
  const provider = (body?.provider ?? "gemini") as ImageProvider;
  const apiKey = typeof body?.apiKey === "string" ? body.apiKey.trim() : "";
  // 키는 HTTP 머리글로 나가므로 공백·줄바꿈·한글이 없는 값만
  if (!IMAGE_PROVIDERS.includes(provider) || !/^[\x21-\x7e]{1,512}$/.test(apiKey)) {
    return NextResponse.json({ error: "올바른 API 키를 입력해주세요." }, { status: 400 });
  }

  const res = await saveUserApiKey(auth.user.id, provider, apiKey);
  if (!res.success) {
    return NextResponse.json({ error: "키를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
  }
  return NextResponse.json({ success: true, maskedKey: maskApiKey(apiKey) });
}

// 2026-11-24: 회원 본인 키 지우기. 로그인 회원 id로만, 네 제공자 중 하나만. 공용 표라 다른 프로그램에서도 사라진다(화면에서 두 번 확인).
export async function DELETE(req: Request) {
  const auth = await checkProgramAccessApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const provider = new URL(req.url).searchParams.get("provider") as ImageProvider;
  if (!IMAGE_PROVIDERS.includes(provider)) {
    return NextResponse.json({ error: "지울 키를 알 수 없습니다." }, { status: 400 });
  }

  const res = await deleteUserApiKey(auth.user.id, provider);
  if (!res.success) {
    return NextResponse.json({ error: "키를 지우지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
