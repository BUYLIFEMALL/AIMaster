import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { blockFields } from "@/lib/projectServer";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const f = await blockFields(Number((await params).id));
  return f ? NextResponse.json(f) : NextResponse.json({ error: "블록을 찾을 수 없습니다." }, { status: 404 });
}
