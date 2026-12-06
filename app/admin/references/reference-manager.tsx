"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus } from "lucide-react";
import { categoryName, moveItem, normalizeReferenceUrl, parseReferenceLayout, referenceSites, type ReferenceLayout } from "@/lib/references/catalog";
import { saveReferenceLayout } from "./actions";

const field = "min-h-10 min-w-0 rounded-lg border border-white/15 bg-dark px-3 text-sm text-white focus:border-gold focus:outline-none";
const button = "inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-sm font-medium text-white hover:border-gold/60 focus-visible:outline focus-visible:outline-gold disabled:opacity-40";
const sitesBySlug = new Map(referenceSites.map((site) => [site.slug, site]));

function MoveButtons({ name, index, size, move }: {
  name: string; index: number; size: number; move: (direction: -1 | 1) => void;
}) {
  return (
    <div className="flex shrink-0 gap-1">
      <button type="button" className="inline-flex size-9 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-gold-light focus-visible:outline focus-visible:outline-gold disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400" disabled={index === 0} aria-label={name + " 위로 이동"} onClick={() => move(-1)}>
        <ArrowUp size={16} aria-hidden="true" />
      </button>
      <button type="button" className="inline-flex size-9 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-gold-light focus-visible:outline focus-visible:outline-gold disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400" disabled={index === size - 1} aria-label={name + " 아래로 이동"} onClick={() => move(1)}>
        <ArrowDown size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ReferenceManager({ initialLayout, initialRevision }: {
  initialLayout: ReferenceLayout; initialRevision: string | null;
}) {
  const [layout, setLayout] = useState(initialLayout);
  const [revision, setRevision] = useState(initialRevision);
  const [saved, setSaved] = useState(() => JSON.stringify(initialLayout));
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [editingUrl, setEditingUrl] = useState<{ slug: string; value: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = saved !== JSON.stringify(layout);

  function update(next: ReferenceLayout) {
    if (!parseReferenceLayout(next)) {
      setError("서로 다른 카테고리 이름을 50자 이내로 입력해 주세요. 전체와 미분류는 기본 분류입니다.");
      return false;
    }
    setLayout(next);
    setError("");
    setNotice("");
    return true;
  }

  function removeCategory(id: string) {
    if (layout.cards.some((card) => card.categoryId === id)) {
      setError("이 카테고리에 속한 카드의 분류를 먼저 변경해 주세요.");
      setNotice("");
      return;
    }
    const category = layout.categories.find((item) => item.id === id);
    if (!category || !window.confirm(category.name + " 카테고리를 삭제할까요?")) return;
    if (update({ ...layout, categories: layout.categories.filter((item) => item.id !== id) }) && editing?.id === id) {
      setEditing(null);
    }
  }

  function updateUrl(slug: string, value: string, defaultUrl: string) {
    const href = normalizeReferenceUrl(value);
    if (!href) {
      setError("http:// 또는 https://로 시작하는 올바른 주소를 입력해 주세요. 계정 정보는 주소에 넣을 수 없습니다.");
      setNotice("");
      return;
    }
    if (update({ ...layout, cards: layout.cards.map((card) =>
      card.slug === slug ? { ...card, href: href === defaultUrl ? undefined : href } : card) })) setEditingUrl(null);
  }

  async function save() {
    if (busy || !dirty) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveReferenceLayout(layout, revision);
      if (!result.ok) { setError(result.message); return; }
      setRevision(result.revision);
      setSaved(JSON.stringify(layout));
      setNotice("변경 내용을 저장했습니다.");
    } catch {
      setError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const unclassifiedCards = layout.cards.filter((card) => card.categoryId === null);
  const groups = layout.categories.map((category) => ({
    ...category,
    cards: layout.cards.filter((card) => card.categoryId === category.id),
  }));

  function renderCards(cards: ReferenceLayout["cards"]) {
    if (cards.length === 0) {
      return <p className="px-5 py-4 text-sm text-gray-400">등록된 카드가 없습니다.</p>;
    }
    return (
      <ul className="divide-y divide-white/5">
        {cards.map((card, index) => {
          const site = sitesBySlug.get(card.slug);
          const title = site?.name ?? card.slug;
          const href = card.href ?? site?.href;
          const urlDraft = editingUrl?.slug === card.slug ? editingUrl : null;
          return (
            <li key={card.slug} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-3 hover:bg-white/[0.025] sm:grid-cols-[auto_minmax(0,1fr)_minmax(10rem,13rem)] sm:gap-x-5 sm:px-5">
              <MoveButtons name={title} index={index} size={cards.length} move={(direction) => {
                const adjacent = cards[index + direction];
                if (!adjacent) return;
                const positions = [...layout.cards];
                const source = positions.indexOf(card);
                const target = positions.indexOf(adjacent);
                positions[source] = adjacent;
                positions[target] = card;
                update({ ...layout, cards: positions });
              }} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-words text-sm font-semibold text-white">{title}</span>
                  {href && (
                    <a href={href} target="_blank" rel="noopener noreferrer"
                      aria-label={title + " 운영 사이트 (새 탭)"}
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-gold/10 text-gold-light hover:bg-gold/20 focus-visible:outline focus-visible:outline-gold">
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                </div>
                {href && <p className="break-all text-xs text-gray-400">{href}</p>}
              </div>
              <div className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto">
                <select className={field + " flex-1"} aria-label={title + " 카테고리"} value={card.categoryId ?? ""}
                  onChange={(event) => update({ ...layout, cards: layout.cards.map((item) =>
                    item.slug === card.slug ? { ...item, categoryId: event.target.value || null } : item) })}>
                  <option value="">미분류</option>
                  {layout.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
                {site && !urlDraft && (
                  <button type="button" className={button} aria-label={title + " 주소 수정"}
                    onClick={() => setEditingUrl({ slug: card.slug, value: href ?? site.href })}>주소 수정</button>
                )}
              </div>
              {site && urlDraft && (
                <form className="col-span-full flex flex-wrap items-center gap-2 border-t border-white/5 pt-2"
                  onSubmit={(event) => { event.preventDefault(); updateUrl(card.slug, urlDraft.value, site.href); }}>
                  <input type="url" autoComplete="off" spellCheck={false} required maxLength={2048}
                    aria-label={title + " 운영 사이트 주소"} className={field + " min-w-[12rem] flex-1"}
                    value={urlDraft.value} onChange={(event) => setEditingUrl({ slug: card.slug, value: event.target.value })} />
                  <button type="submit" className={button}>적용</button>
                  <button type="button" className={button} onClick={() => { setEditingUrl(null); setError(""); }}>취소</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-5">
      <form className="flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (update({ ...layout, categories: [...layout.categories, { id: crypto.randomUUID(), name: categoryName(name) }] })) {
          setName("");
        }
      }}>
        <input aria-label="새 카테고리 이름" placeholder="새 카테고리 이름" className={field + " w-full sm:w-64"} value={name} onChange={(event) => setName(event.target.value)} maxLength={50} required />
        <button type="submit" className={button} disabled={!name.trim()}><Plus size={16} aria-hidden="true" />카테고리 등록</button>
      </form>

      {groups.map((category, index) => (
        <section key={category.id} aria-labelledby={"reference-category-" + category.id} className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/20 bg-gold/5 px-3 py-2 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span aria-hidden="true" className="h-7 w-1 shrink-0 rounded-full bg-gold/60" />
              <h2 id={"reference-category-" + category.id} className="min-w-0 break-words font-bold text-white">{category.name}</h2>
              <span className="shrink-0 rounded-full bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold-light">{category.cards.length}개</span>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {editing?.id !== category.id && (
                <>
                  <button type="button" className={button} aria-label={category.name + " 수정"} onClick={() => setEditing(category)}>수정</button>
                  <button type="button" className={button} aria-label={category.name + " 삭제"} onClick={() => removeCategory(category.id)}>삭제</button>
                </>
              )}
              <MoveButtons name={category.name} index={index} size={groups.length}
                move={(direction) => update({ ...layout, categories: moveItem(layout.categories, index, direction) })} />
            </div>
          </header>
          {editing?.id === category.id && (
            <form className="flex flex-wrap gap-2 border-b border-white/10 px-3 py-3 sm:px-5" onSubmit={(event) => {
              event.preventDefault();
              if (update({ ...layout, categories: layout.categories.map((item) =>
                item.id === category.id ? { ...item, name: categoryName(editing.name) } : item) })) setEditing(null);
            }}>
              <input aria-label="카테고리 이름 수정" className={field + " flex-1"} value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} maxLength={50} required />
              <button type="submit" className={button} disabled={!editing.name.trim()}>적용</button>
              <button type="button" className={button} onClick={() => setEditing(null)}>취소</button>
            </form>
          )}
          {renderCards(category.cards)}
        </section>
      ))}

      {unclassifiedCards.length > 0 && (
        <section aria-labelledby="reference-category-uncategorized" className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
          <header className="flex items-center gap-3 border-b border-gold/20 bg-gold/5 px-3 py-4 sm:px-5">
            <span aria-hidden="true" className="h-7 w-1 shrink-0 rounded-full bg-gold/60" />
            <h2 id="reference-category-uncategorized" className="font-bold text-white">미분류</h2>
            <span className="rounded-full bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold-light">{unclassifiedCards.length}개</span>
          </header>
          {renderCards(unclassifiedCards)}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div aria-live="polite" className="text-sm">
          {error ? <p role="alert" className="text-red-300">{error}</p> : <p className="text-gray-300">{notice || (dirty ? "저장하지 않은 변경이 있습니다." : "")}</p>}
        </div>
        <button type="button" disabled={!dirty || busy || editing !== null || editingUrl !== null} onClick={save}
          className="min-h-10 rounded-lg bg-gold px-4 text-sm font-bold text-black disabled:opacity-40">
          {busy ? "저장 중" : "변경 내용 저장"}
        </button>
      </div>
    </fieldset>
  );
}
