import { NextResponse } from "next/server";
import { createPromptHandlers } from "@/lib/prompts/handlers";
import { NO_STORE, promptDeps } from "./_deps";

// 화풍 프롬프트 기본 예시(공용 표 style_preset_prompts, 읽기 전용). 고치는 곳은 AI 이미지 스튜디오 관리 화면.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const h = createPromptHandlers(promptDeps);

export async function GET(request: Request) {
  const r = await h.listPresets(request);
  return NextResponse.json(r.body, { status: r.status, headers: NO_STORE });
}
