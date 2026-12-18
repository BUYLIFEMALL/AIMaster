"use client";
import { useCallback, useEffect, useState } from "react";

export type BookmarkKind = "template" | "block";
export type Bookmark = { kind: BookmarkKind; id: number; title: string; at: number };

// 계정 북마크는 서버(회원 본인 표)에 저장한다. 화면 안의 여러 버튼이 같은 목록을 쓰도록 한 곳에 모아 둔다.
let store: Bookmark[] = [];
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
const legacyKey = (owner: string) => `hb:bookmarks:v1:${owner || "guest"}`;

async function load(owner: string) {
  const r = await fetch("/api/bookmarks", { credentials: "same-origin", cache: "no-store" });
  if (r.ok) store = ((await r.json()) as { items: Bookmark[] }).items;
  // 예전에 이 브라우저에만 담아 둔 북마크를 한 번 서버로 옮긴다.
  try {
    const old = JSON.parse(localStorage.getItem(legacyKey(owner)) || "[]") as Bookmark[];
    if (old.length) {
      const m = await fetch("/api/bookmarks", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: old }) });
      if (m.ok) {
        localStorage.removeItem(legacyKey(owner));
        const seen = new Set(store.map((b) => `${b.kind}:${b.id}`));
        store = [...old.filter((b) => !seen.has(`${b.kind}:${b.id}`)), ...store];
      }
    }
  } catch { /* 옮기기 실패는 다음에 다시 */ }
  emit();
}

/** 자주 쓰는 템플릿·블록 북마크(계정별, 여러 기기에서 같음). */
export function useBookmarks(owner: string) {
  const [items, setItems] = useState<Bookmark[]>(store);
  useEffect(() => {
    const f = () => setItems([...store]);
    listeners.add(f);
    if (!loaded) loaded = load(owner);
    else f();
    return () => { listeners.delete(f); };
  }, [owner]);
  const has = useCallback((kind: BookmarkKind, id: number) => items.some((b) => b.kind === kind && b.id === id), [items]);
  const toggle = useCallback(async (kind: BookmarkKind, id: number, title: string) => {
    const on = store.some((b) => b.kind === kind && b.id === id);
    const before = store;
    store = on ? store.filter((b) => !(b.kind === kind && b.id === id)) : [{ kind, id, title, at: Date.now() }, ...store];
    emit();
    const r = on
      ? await fetch(`/api/bookmarks?kind=${kind}&id=${id}`, { method: "DELETE", credentials: "same-origin" })
      : await fetch("/api/bookmarks", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, title }) });
    if (!r.ok) { store = before; emit(); }
  }, []);
  return { items, has, toggle };
}
