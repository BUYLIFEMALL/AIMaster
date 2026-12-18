import { notFound } from "next/navigation";
import { requireProgramAccess } from "@/lib/access";
import { getTemplates } from "@/lib/catalog";
import { assetBase } from "@/lib/blockSource";
import { loadProject } from "@/lib/projectServer";
import { StudioClient, type LiteBlock } from "@/components/studio/StudioClient";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireProgramAccess();
  const p = await loadProject(user.id, (await params).id);
  if (!p) notFound();
  const blocks: LiteBlock[] = getTemplates().flatMap((t) => t.blocks.map((b) => ({ id: b.id, title: b.title, kind: b.kind, area: b.area, template: t.name })));
  return <StudioClient projectId={p.id} initialName={p.name} assetBase={assetBase()} blocks={blocks} owner={user.email ?? ""} publishedUrl={p.published_url} />;
}
