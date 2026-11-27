import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { checkOptionsInput, optionsRequest, readPickedOptions } from "@/lib/characterOptions";
import { ideaModel } from "@/lib/promptIdeas";
import { providerLabel } from "@/lib/textChoice";
import { resolveTextAccess } from "@/lib/textAccess";
import { textClient } from "@/lib/textClient";
import { classifyTextFailure, textFailureMessage } from "@/lib/textOutput";
import { TEXT_FAILURE_STATUS } from "@/lib/textRoute";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** POST — 적은 스타일 문장으로 캐릭터 외형 옵션을 고른다. 저장한 글 모델(없으면 Claude 균형)과 회원 본인 키로 한 번만(재시도 0). */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  const input = checkOptionsInput(await request.json().catch(() => null));
  if (!input.ok) return fail(input.error, 400);
  const text = await resolveTextAccess(access.user.id, ideaModel(undefined));
  if (!text.ok) return NextResponse.json({ error: text.error, needApiKey: text.needApiKey }, { status: text.status });
  const { apiKey, choice } = text;

  try {
    const body = optionsRequest(input.description, choice.id);
    const res = await textClient(apiKey, choice).models.generateContent({
      model: body.model,
      contents: body.messages[0].content,
      config: { systemInstruction: body.system, responseMimeType: "application/json", responseJsonSchema: body.output_config.format.schema },
    });
    if (res.stop === "refusal") return fail("이 문장으로는 옵션을 고를 수 없다고 AI가 답했습니다. 표현을 바꿔 주세요.", 502);
    const look = readPickedOptions(res.text ?? "");
    return look ? NextResponse.json({ look }) : fail("적은 내용에서 고를 수 있는 옵션을 찾지 못했습니다. 성별·나이·머리 모양처럼 조금 더 구체적으로 적어 주세요.", 422);
  } catch (e) {
    const kind = classifyTextFailure(e);
    return fail(textFailureMessage(kind, providerLabel(choice.provider)), TEXT_FAILURE_STATUS[kind]);
  }
}
