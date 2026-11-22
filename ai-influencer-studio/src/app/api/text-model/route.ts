import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { BUCKET } from "@/lib/historyStore";
import { createAdminClient } from "@/lib/supabase/admin";
import { readTextChoice, saveTextChoice } from "@/lib/textChoice";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** GET — 저장한 텍스트·분석 모델(없으면 null) */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    const choice = await readTextChoice(createAdminClient().storage.from(BUCKET), access.user.id);
    return NextResponse.json({ model: choice?.id ?? null });
  } catch {
    return NextResponse.json({ error: "저장한 모델을 불러오지 못했습니다. 다시 골라 주세요." }, { status: 502 });
  }
}

/** PUT — { model } 저장 */
export async function PUT(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = (await request.json().catch(() => null)) as { model?: unknown } | null;
  try {
    const choice = await saveTextChoice(createAdminClient().storage.from(BUCKET), access.user.id, body?.model);
    if (!choice) return NextResponse.json({ error: "고를 수 없는 모델입니다." }, { status: 400 });
    return NextResponse.json({ model: choice.id });
  } catch {
    return NextResponse.json({ error: "모델을 저장하지 못했습니다." }, { status: 500 });
  }
}
