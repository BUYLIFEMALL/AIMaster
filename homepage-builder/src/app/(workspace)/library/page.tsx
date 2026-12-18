import { getTemplates, getKinds } from "@/lib/catalog";
import { assetBase } from "@/lib/blockSource";
import { LibraryBrowser } from "@/components/library/LibraryBrowser";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ view?: string; kind?: string; q?: string; cat?: string }> }) {
  const sp = await searchParams;
  const templates = getTemplates().map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    category: t.category,
    blockCount: t.blocks.length,
    coverBlockId: (t.blocks.find((b) => b.area === "content") ?? t.blocks[0])?.id ?? 0,
  }));
  const blocks = getTemplates().flatMap((t) => t.blocks.map((b) => ({ id: b.id, title: b.title, kind: b.kind, keyword: b.keyword, templateId: t.id, templateName: t.name })));
  return (
    <LibraryBrowser
      templates={templates}
      blocks={blocks}
      kinds={getKinds()}
      assetBase={assetBase()}
      initialView={sp.view === "blocks" ? "blocks" : sp.view === "bookmarks" ? "bookmarks" : "templates"}
      initialCat={sp.cat ?? ""}
      initialKind={sp.kind ?? ""}
      initialQuery={sp.q ?? ""}
    />
  );
}
