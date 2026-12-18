import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { buildExport, loadProject } from "@/lib/projectServer";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** ZIP 내려받기용 목록. 파일은 화면(브라우저)이 받아 묶는다(서버 응답 4.5MB 한도를 넘지 않게). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const p = await loadProject(a.user.id, (await params).id);
  if (!p) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  if (!p.doc.blocks.length && !p.doc.pages?.length) return NextResponse.json({ error: "블록을 하나 이상 넣어 주세요." }, { status: 400 });
  const plan = await buildExport(a.user.id, p.doc, new URL(req.url).origin);
  return NextResponse.json({ name: p.name, ...plan });
}
