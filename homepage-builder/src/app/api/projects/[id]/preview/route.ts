import { checkProgramAccessApi } from "@/lib/access";
import { loadProject, renderPreview } from "@/lib/projectServer";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return new Response(a.error, { status: a.status });
  const p = await loadProject(a.user.id, (await params).id);
  if (!p) return new Response("프로젝트를 찾을 수 없습니다.", { status: 404 });
  const q = new URL(req.url).searchParams;
  const html = p.doc.blocks.length || p.doc.pages?.length ? await renderPreview(a.user.id, p.doc, q.get("edit") === "1", q.get("page") || undefined) : `<!DOCTYPE html><meta charset="utf-8"><body style="font-family:sans-serif;color:#64748b;display:grid;place-items:center;height:90vh">왼쪽에서 블록을 추가해 주세요.</body>`;
  if (html === null) return new Response("페이지를 찾을 수 없습니다.", { status: 404 });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", // 주소를 직접 열어도 이 사이트 권한으로 실행되지 않게(회원 편집본 HTML이 들어 있음)
      "Content-Security-Policy": "sandbox allow-scripts allow-popups allow-forms" } });
}
