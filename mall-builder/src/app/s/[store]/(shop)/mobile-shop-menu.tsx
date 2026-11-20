"use client";

import { Fragment, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";

type MenuItem = {
  label: string;
  parent: ReactNode;
  linked: boolean;
  links: ReactNode[];
};

export function ShopMenuRow({ categories, items, navClassName, quickBar }: {
  categories: ReactNode;
  items: MenuItem[];
  navClassName: string;
  quickBar: ReactNode;
}) {
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const activeItem = openIndex === null ? undefined : items[openIndex];
  const expanded = Boolean(activeItem?.links.length);

  useEffect(() => {
    const panel = panelRef.current;
    if (expanded && panel) (panel.querySelector("a") ?? panel).focus();
  }, [expanded, openIndex]);

  function closeOnNavigation(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = (event.target as Element).closest?.<HTMLAnchorElement>("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    if (event.currentTarget !== panelRef.current && link.parentElement !== event.currentTarget) return;
    // Let the browser activate the link before the submenu unmounts it.
    setTimeout(() => setOpenIndex((current) => current === openIndex ? null : current), 0);
  }

  return (
    <div onKeyDown={(event) => {
      if (event.key !== "Escape" || !expanded) return;
      if (event.target !== opener.current && !panelRef.current?.contains(event.target as Node)) return;
      event.preventDefault();
      setOpenIndex(null);
      opener.current?.focus();
    }}>
      <div className="flex items-center border-t border-slate-100 bg-white">
        <nav className={navClassName} data-shop-menu>
          {categories}
          {items.map((item, index) => {
            if (!item.links.length) return <Fragment key={index}>{item.parent}</Fragment>;
            return (
              <div key={index} className="group relative shrink-0 max-md:flex max-md:items-center" onClick={expanded && openIndex === index ? closeOnNavigation : undefined}>
                {item.linked ? item.parent : <span className="max-md:hidden">{item.parent}</span>}
                <button
                  type="button"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-[-2px] md:hidden"
                  aria-label={`${item.label} 하위 메뉴`}
                  aria-expanded={expanded && openIndex === index}
                  aria-controls={panelId}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setOpenIndex(openIndex === index ? null : index);
                  }}
                >
                  {!item.linked && item.label}
                  <span aria-hidden="true">▾</span>
                </button>
                <ul className="invisible absolute left-0 top-full z-50 min-w-40 rounded-xl border border-slate-200 bg-white py-1.5 opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 max-md:hidden">
                  {item.links.map((link, index) => <li key={index}>{link}</li>)}
                </ul>
              </div>
            );
          })}
        </nav>
        {quickBar}
      </div>
      <div ref={panelRef} id={panelId} hidden={!expanded} tabIndex={-1} className="border-t border-slate-100 bg-white px-4 py-2 md:hidden" onClick={closeOnNavigation}>
        {expanded && (
          <ul className="flex flex-wrap gap-1" aria-label={`${activeItem?.label} 하위 메뉴`}>
            {activeItem?.links.map((link, index) => <li className="min-w-0 max-w-full" key={index}>{link}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
