import { requireProgramAccess } from "@/lib/access";
import { Shell } from "@/components/layout/Shell";
import { getKinds, getTemplates } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const CAT_ORDER = ["싱글 페이지", "메인 페이지", "랜딩 페이지", "멀티 페이지", "웹사이트", "쇼핑몰", "모바일"];

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await requireProgramAccess();
  const counts = new Map<string, number>();
  for (const t of getTemplates()) for (const c of t.category) counts.set(c, (counts.get(c) ?? 0) + 1);
  const templateCats = [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => (CAT_ORDER.indexOf(a.name) + 99) % 99 - (CAT_ORDER.indexOf(b.name) + 99) % 99);
  const blockKinds = getKinds().map((k) => ({ name: k.kind, count: k.count }));
  return <Shell email={user.email} nav={{ templateCats, blockKinds, templateTotal: getTemplates().length, blockTotal: blockKinds.reduce((a, b) => a + b.count, 0) }}>{children}</Shell>;
}
