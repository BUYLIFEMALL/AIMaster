"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Edit2, Plus, Trash2, X } from "lucide-react";
import type { ReferenceCategory } from "@/lib/references/catalog";

interface ReferenceCategoryModalProps {
  open: boolean;
  onClose: () => void;
  categories: ReferenceCategory[];
  countsByCategoryId: Record<string, number>;
  busy?: boolean;
  onAdd: (name: string) => boolean;
  onRename: (id: string, name: string) => boolean;
  onDelete: (id: string) => void;
  onMove: (index: number, direction: -1 | 1) => void;
}

export default function ReferenceCategoryModal({
  open,
  onClose,
  categories,
  countsByCategoryId,
  busy = false,
  onAdd,
  onRename,
  onDelete,
  onMove,
}: ReferenceCategoryModalProps) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    if (onAdd(newName)) setNewName("");
  }

  function handleSaveRename(id: string) {
    if (!editName.trim()) return;
    if (onRename(id, editName)) {
      setEditingId(null);
      setEditName("");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reference-category-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121217] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 id="reference-category-modal-title" className="text-lg font-bold text-white">
              레퍼런스 카테고리 관리
            </h2>
            <p className="mt-0.5 text-xs text-gray-400">
              공개 페이지(/references)에 표시할 카테고리를 추가·수정·순서 변경·삭제할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="inline-flex size-9 items-center justify-center rounded-lg text-gray-400 hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2 border-b border-white/10 px-5 py-3.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="새 카테고리 이름 (예: 금융 · 커머스)"
            maxLength={50}
            disabled={busy}
            className="min-h-10 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm text-white placeholder:text-gray-500 focus:border-gold/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !newName.trim()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gold px-4 text-sm font-semibold text-black hover:bg-gold-light disabled:opacity-40"
          >
            <Plus size={15} />
            추가
          </button>
        </form>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {categories.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">등록된 카테고리가 없습니다.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {categories.map((cat, idx) => {
                const count = countsByCategoryId[cat.id] ?? 0;
                const isEditing = editingId === cat.id;
                return (
                  <li key={cat.id} className="flex items-center justify-between gap-2 py-2.5">
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={50}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveRename(cat.id);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          className="min-h-9 flex-1 rounded-lg border border-gold/50 bg-black/40 px-3 text-sm text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(cat.id)}
                          className="inline-flex size-9 items-center justify-center rounded-lg bg-gold/15 text-gold-light hover:bg-gold/25"
                          aria-label="저장"
                        >
                          <Check size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex size-9 items-center justify-center rounded-lg bg-white/5 text-gray-300 hover:bg-white/10"
                          aria-label="취소"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="truncate text-sm font-medium text-white">{cat.name}</span>
                          <span className="shrink-0 rounded-full bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold-light">
                            {count}개
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busy || idx === 0}
                            onClick={() => onMove(idx, -1)}
                            aria-label={`${cat.name} 위로 이동`}
                            className="inline-flex size-8 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-gold-light disabled:opacity-30"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={busy || idx === categories.length - 1}
                            onClick={() => onMove(idx, 1)}
                            aria-label={`${cat.name} 아래로 이동`}
                            className="inline-flex size-8 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-gold-light disabled:opacity-30"
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditName(cat.name);
                            }}
                            aria-label={`${cat.name} 이름 수정`}
                            className="inline-flex size-8 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-white disabled:opacity-30"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={busy || count > 0}
                            title={count > 0 ? "카드가 속한 카테고리는 먼저 분류를 변경해 주세요." : "삭제"}
                            onClick={() => onDelete(cat.id)}
                            aria-label={`${cat.name} 삭제`}
                            className="inline-flex size-8 items-center justify-center rounded-md text-gray-400 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-30"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-white/10 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 rounded-lg border border-white/15 px-4 text-sm font-medium text-gray-200 hover:bg-white/5"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
