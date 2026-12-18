import { checkProgramAccessApi } from "@/lib/access";
import { findBlock } from "@/lib/catalog";
import { getBlockCode, assetBase } from "@/lib/blockSource";
import { buildDocument } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** 블록 하나를 kit과 함께 완성 문서로 돌려준다(블록 서재 미리보기 iframe용). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return new Response(access.error, { status: access.status });
  const id = Number((await params).id);
  const found = findBlock(id);
  const code = found ? await getBlockCode(id) : null;
  if (!found || !code) return new Response("블록을 찾을 수 없습니다.", { status: 404 });
  const html = buildDocument([{ code, area: found.block.area }], { title: found.block.title, assetBase: assetBase() });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
