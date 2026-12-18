import "server-only";
import catalogData from "../../data/catalog.json";

export type CatalogBlock = { id: number; name: string; title: string; kind: string; area: "header" | "content" | "footer"; keyword: string };
export type CatalogTemplate = { id: number; name: string; description: string; category: string[]; blocks: CatalogBlock[] };
type Catalog = { generatedAt: string; templates: CatalogTemplate[] };

const catalog = catalogData as unknown as Catalog;

export function getTemplates(): CatalogTemplate[] {
  return catalog.templates;
}

export function getTemplate(id: number): CatalogTemplate | undefined {
  return catalog.templates.find((t) => t.id === id);
}

/** 블록 id로 블록 정보와 그 블록이 속한 템플릿을 찾는다. */
export function findBlock(id: number): { block: CatalogBlock; template: CatalogTemplate } | undefined {
  for (const template of catalog.templates) {
    const block = template.blocks.find((b) => b.id === id);
    if (block) return { block, template };
  }
  return undefined;
}

/** 블록 종류(헤더·메인비주얼 등)를 많이 쓰인 순서로 돌려준다. */
export function getKinds(): { kind: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const t of catalog.templates) for (const b of t.blocks) counts.set(b.kind, (counts.get(b.kind) ?? 0) + 1);
  return [...counts.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count);
}
