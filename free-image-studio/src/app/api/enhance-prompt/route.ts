import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserApiKey } from "@/lib/apiKeys";
import { handleEnhancePost } from "@/lib/enhance/handler";

// AI 프롬프트 생성기(선택 기능) — 회원이 누를 때만, 회원 본인 user_api_keys 키로 글 모델을 한 번 부른다(재시도 0).
// 처리 순서는 src/lib/enhance/handler.ts. 아이디어·결과는 저장하지 않는다.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 90;

const NO_STORE = { "Cache-Control": "private, no-store" };

async function checkAccess() {
  const access = await checkProgramAccessApi();
  return access.allowed ? ({ allowed: true, userId: access.user.id } as const) : access;
}

export async function POST(request: Request) {
  const reply = await handleEnhancePost(request, { checkAccess, getKey: getUserApiKey });
  return NextResponse.json(reply.body, { status: reply.status, headers: NO_STORE });
}
