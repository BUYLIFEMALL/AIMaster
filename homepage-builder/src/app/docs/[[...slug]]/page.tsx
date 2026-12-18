import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getDoc, getDocs, neighbors } from "@/lib/docs";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ slug: [] }, ...getDocs().map((d) => ({ slug: d.slug.split("/") }))];
}

export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> {
  const doc = getDoc((await params).slug?.join("/") || "intro");
  return { title: doc ? `${doc.title} | 홈페이지 제작 자동화 사용법` : "사용법" };
}

export default async function DocPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const slug = (await params).slug?.join("/") || "intro";
  const doc = getDoc(slug);
  if (!doc) notFound();
  const { prev, next } = neighbors(slug);
  const toc = doc.sections.filter((s) => s.title);
  return (
    <div className="docs-page">
      <article className="docs-article">
        <p className="docs-crumb">사용법 / {doc.group}{doc.badge && <em className="docs-badge is-next">{doc.badge}</em>}</p>
        {doc.badge === "2단계에서 열림" && <p className="docs-callout">🛠️ 이 쪽에서 설명하는 기능은 다음 판(2단계)에서 열립니다. 지금은 블록 서재와 미리보기를 쓸 수 있습니다.</p>}
        {doc.badge === "준비 중" && <p className="docs-callout">⏳ 이 기능은 준비 중입니다. 열리면 이 쪽에서 바로 안내합니다.</p>}
        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className="docs-section" dangerouslySetInnerHTML={{ __html: s.html }} />
        ))}
        <nav className="docs-pager">
          {prev ? <a href={`/docs/${prev.slug}`}><small>이전</small>{prev.title}</a> : <span />}
          {next ? <a href={`/docs/${next.slug}`} className="is-next"><small>다음</small>{next.title}</a> : <span />}
        </nav>
      </article>
      {toc.length > 1 && (
        <aside className="docs-toc">
          <p>이 쪽 목차</p>
          {toc.map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}
        </aside>
      )}
    </div>
  );
}
