"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";

type Nav = { group: string; items: { slug: string; title: string; badge: string | null }[] }[];

export function DocsNav({ nav }: { nav: Nav }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const current = path.replace(/^\/docs\/?/, "") || "intro";
  return (
    <aside className={`docs-nav ${open ? "is-open" : ""}`}>
      <button type="button" className="docs-nav-toggle" onClick={() => setOpen((v) => !v)}>{open ? "목차 닫기 ✕" : "☰ 목차 보기"}</button>
      <div className="docs-nav-body">
        {nav.map((g) => (
          <div key={g.group} className="docs-nav-group">
            <p className="docs-nav-caption">{g.group}</p>
            {g.items.map((it) => (
              <a key={it.slug} href={`/docs/${it.slug}`} aria-current={current === it.slug ? "page" : undefined}>
                <span>{it.title}</span>
                {it.badge && <em className={`docs-badge ${it.badge === "개발자용" ? "is-dev" : it.badge === "준비 중" ? "is-soon" : "is-next"}`}>{it.badge}</em>}
              </a>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}
