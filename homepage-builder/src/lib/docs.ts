import "server-only";
import docsData from "../../content/docs.json";

export type DocSection = { id: string; title: string; html: string };
export type Doc = { slug: string; group: string; title: string; badge: string | null; lead: string | null; sections: DocSection[] };

const docs = docsData as unknown as Doc[];

export function getDocs(): Doc[] { return docs; }
export function getDoc(slug: string): Doc | undefined { return docs.find((d) => d.slug === slug); }

/** 좌측 목차: 그룹 순서는 문서 순서를 따른다. */
export function getNav(): { group: string; items: { slug: string; title: string; badge: string | null }[] }[] {
  const out: { group: string; items: { slug: string; title: string; badge: string | null }[] }[] = [];
  for (const d of docs) {
    let g = out.find((x) => x.group === d.group);
    if (!g) { g = { group: d.group, items: [] }; out.push(g); }
    g.items.push({ slug: d.slug, title: d.title, badge: d.badge });
  }
  return out;
}

export function neighbors(slug: string): { prev?: Doc; next?: Doc } {
  const i = docs.findIndex((d) => d.slug === slug);
  return { prev: docs[i - 1], next: docs[i + 1] };
}
