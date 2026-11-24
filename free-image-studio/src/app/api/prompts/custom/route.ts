import { NextResponse } from "next/server";
import { createPromptHandlers } from "@/lib/prompts/handlers";
import { NO_STORE, promptDeps } from "../_deps";

// 나만의 화풍 프롬프트(공용 표 ais_user_style_prompts) — 회원 본인 행만, 30일 보관(DB 트리거가 정함).
// AI 이미지 스튜디오와 같은 표라 한쪽에서 저장한 프롬프트가 다른 쪽에서도 보인다.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const h = createPromptHandlers(promptDeps);
const send = (r: { status: number; body: Record<string, unknown> }) => NextResponse.json(r.body, { status: r.status, headers: NO_STORE });

export async function GET(request: Request) {
  return send(await h.listCustom(request));
}
export async function POST(request: Request) {
  return send(await h.createCustom(request));
}
export async function PUT(request: Request) {
  return send(await h.updateCustom(request));
}
export async function DELETE(request: Request) {
  return send(await h.deleteCustom(request));
}
