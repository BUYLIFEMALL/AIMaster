import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { checkTextsInput, makeTexts } from "@/lib/platformTexts";
import { loadTexts, saveTexts } from "@/lib/platformTextsStore";
import { resolveTextAccess } from "@/lib/textAccess";
import { providerLabel } from "@/lib/textChoice";
import { textClient } from "@/lib/textClient";
import { defaultModelOf } from "@/lib/textModels";
import { classifyTextFailure, textFailureMessage } from "@/lib/textOutput";
import { TEXT_FAILURE_STATUS } from "@/lib/textRoute";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 90;

/** GET ?historyId= — 이 사진에 저장된 글(2026-11-24, 표 aif_platform_texts). 없으면 texts: null */
export async function GET(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const texts = await loadTexts(access.user.id, new URL(request.url).searchParams.get("historyId"));
  return NextResponse.json({ texts });
}

/** POST — 플랫폼별 글 다섯 칸. 저장한 모델(없으면 Claude 균형)과 회원 본인 키로 한 번 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const input = checkTextsInput(raw);
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  const text = await resolveTextAccess(access.user.id, defaultModelOf("anthropic"));
  if (!text.ok) return NextResponse.json({ error: text.error, needApiKey: text.needApiKey }, { status: text.status });
  const { apiKey, choice } = text;

  try {
    const ai = textClient(apiKey, choice);
    const out = await makeTexts(input.value, (r) => ai.models.generateContent({
      model: choice.id,
      contents: r.prompt,
      config: { systemInstruction: r.system, responseMimeType: "application/json", responseJsonSchema: r.schema },
    }));
    if (!out.ok) return NextResponse.json({ error: out.error }, { status: 502 });
    // 2026-11-24 갤러리 사진이면 글을 저장(실패해도 글은 그대로 돌려줌)
    const saved = await saveTexts(access.user.id, raw?.historyId, out.texts);
    return NextResponse.json({ texts: out.texts, saved });
  } catch (e) {
    const kind = classifyTextFailure(e);
    return NextResponse.json({ error: textFailureMessage(kind, providerLabel(choice.provider)) }, { status: TEXT_FAILURE_STATUS[kind] });
  }
}
