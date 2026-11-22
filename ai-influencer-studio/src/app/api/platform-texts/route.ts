import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { checkTextsInput, makeTexts } from "@/lib/platformTexts";
import { resolveTextAccess } from "@/lib/textAccess";
import { providerLabel } from "@/lib/textChoice";
import { textClient } from "@/lib/textClient";
import { defaultModelOf } from "@/lib/textModels";
import { classifyTextFailure, textFailureMessage } from "@/lib/textOutput";
import { TEXT_FAILURE_STATUS } from "@/lib/textRoute";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 90;

/** POST — 플랫폼별 글 다섯 칸. 저장한 모델(없으면 Claude 균형)과 회원 본인 키로 한 번 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const input = checkTextsInput(await request.json().catch(() => null));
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
    return out.ok ? NextResponse.json({ texts: out.texts }) : NextResponse.json({ error: out.error }, { status: 502 });
  } catch (e) {
    const kind = classifyTextFailure(e);
    return NextResponse.json({ error: textFailureMessage(kind, providerLabel(choice.provider)) }, { status: TEXT_FAILURE_STATUS[kind] });
  }
}
