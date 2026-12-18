import { checkProgramAccessApi } from "@/lib/access";
import { getTemplate } from "@/lib/catalog";
import { getBlockCode, assetBase } from "@/lib/blockSource";
import { buildDocument, type RenderBlock } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** 템플릿 하나의 블록 전체를 헤더·본문·푸터 순서로 이어 붙인 미리보기 문서. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return new Response(access.error, { status: access.status });
  const template = getTemplate(Number((await params).id));
  if (!template) return new Response("템플릿을 찾을 수 없습니다.", { status: 404 });
  const codes = await Promise.all(template.blocks.map((b) => getBlockCode(b.id)));
  const blocks: RenderBlock[] = [];
  template.blocks.forEach((b, i) => { const code = codes[i]; if (code) blocks.push({ code, area: b.area }); });
  // 헤더·푸터는 하나씩만 쓴다(원본 템플릿에는 헤더·푸터 시안이 여러 개 들어 있다).
  const header = blocks.find((b) => b.area === "header");
  const footer = blocks.find((b) => b.area === "footer");
  const content = blocks.filter((b) => b.area === "content");
  const ordered = [...(header ? [header] : []), ...content, ...(footer ? [footer] : [])];
  const html = buildDocument(ordered, { title: template.name, assetBase: assetBase() });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
