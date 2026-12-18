import { notFound } from "next/navigation";
import { findBlock } from "@/lib/catalog";
import { PreviewFrame } from "@/components/library/PreviewFrame";
import { BookmarkButton } from "@/components/library/BookmarkButton";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function BlockPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const found = findBlock(Number((await params).id));
  if (!found) notFound();
  const { block, template } = found;
  return (
    <div className="library">
      <a className="subtle-link" href="/library?view=blocks">← 블록 목록</a>
      <header className="library-head">
        <div>
          <p className="eyebrow">{block.kind} · {template.name}</p>
          <h1>{block.title}</h1>
          {block.keyword && <p className="muted small">{block.keyword.split(",").slice(0, 8).join(" · ")}</p>}
        </div>
        <div className="head-actions"><BookmarkButton kind="block" id={block.id} title={block.title} /><a className="button" href={`/library/template/${template.id}`}>이 블록이 든 템플릿 보기</a></div>
      </header>
      <PreviewFrame src={`/api/preview/block/${block.id}`} title={`${block.title} 미리보기`} height={720} />
    </div>
  );
}
