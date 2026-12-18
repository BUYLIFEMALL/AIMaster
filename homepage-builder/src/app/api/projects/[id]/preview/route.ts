import { checkProgramAccessApi } from "@/lib/access";
import { loadProject, renderPreview } from "@/lib/projectServer";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return new Response(a.error, { status: a.status });
  const p = await loadProject(a.user.id, (await params).id);
  if (!p) return new Response("프로젝트를 찾을 수 없습니다.", { status: 404 });
  const html = p.doc.blocks.length ? await renderPreview(a.user.id, p.doc) : `<!DOCTYPE html><meta charset="utf-8"><body style="font-family:sans-serif;color:#64748b;display:grid;place-items:center;height:90vh">왼쪽에서 블록을 추가해 주세요.</body>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
