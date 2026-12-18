import { notFound } from "next/navigation";
import { getTemplate } from "@/lib/catalog";
import { PreviewFrame } from "@/components/library/PreviewFrame";
import { BookmarkButton } from "@/components/library/BookmarkButton";
import { StartFromTemplate } from "@/components/studio/StartFromTemplate";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function TemplatePreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const t = getTemplate(Number((await params).id));
  if (!t) notFound();
  return (
    <div className="library">
      <a className="subtle-link" href="/library">← 템플릿 목록</a>
      <header className="library-head">
        <div>
          <p className="eyebrow">{t.category.join(" · ")}</p>
          <h1>{t.name}</h1>
          <p className="muted">{t.description}</p>
        </div>
        <div className="head-actions"><BookmarkButton kind="template" id={t.id} title={t.name} /><StartFromTemplate templateId={t.id} name={t.name} /></div>
      </header>
      <PreviewFrame src={`/api/preview/template/${t.id}`} title={`${t.name} 미리보기`} height={900} />
      <section className="block-strip">
        <h2>이 템플릿의 블록 {t.blocks.length}개</h2>
        <ol>
          {t.blocks.map((b) => (
            <li key={b.id}><a href={`/library/block/${b.id}`}><span className="kind-tag">{b.kind}</span> {b.title}</a></li>
          ))}
        </ol>
      </section>
    </div>
  );
}
