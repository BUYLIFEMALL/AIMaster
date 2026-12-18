"use client";
import { Star } from "lucide-react";
import { useBookmarks, type BookmarkKind } from "@/lib/client/bookmarks";
import { useOwner } from "@/components/layout/OwnerContext";

export function BookmarkButton({ kind, id, title, compact = false }: { kind: BookmarkKind; id: number; title: string; compact?: boolean }) {
  const owner = useOwner();
  const { has, toggle } = useBookmarks(owner);
  const on = has(kind, id);
  return (
    <button type="button" className={`bm-btn ${on ? "is-on" : ""} ${compact ? "is-compact" : ""}`} aria-pressed={on} title={on ? "북마크 해제" : "북마크에 담기"}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(kind, id, title); }}>
      <Star size={compact ? 16 : 17} fill={on ? "currentColor" : "none"} />{!compact && (on ? "북마크됨" : "북마크")}
    </button>
  );
}
