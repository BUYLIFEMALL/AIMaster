"use client";

import { useState } from "react";
import { Settings } from "lucide-react";
import Modal from "@/components/ui/Modal";
import {
  createCategoryId,
  moveItem,
  type ClassCardSetting,
  type ClassSubCategory,
} from "@/lib/class/catalog";

interface ClassCategoryModalProps {
  categories: ClassSubCategory[];
  cards: ClassCardSetting[];
  busy: boolean;
  onCommit: (
    nextCategories: ClassSubCategory[],
    nextCards: ClassCardSetting[],
    successText: string
  ) => Promise<string | null>;
}

// 기존 프로그램 관리(components/admin/CategoryManagerButton.tsx)의 플랫폼 표준 카테고리 관리
// 팝업 패턴(설명 문구 → ➕ 새 카테고리 추가 → 📋 현재 등록된 카테고리 목록(N개) — 항목마다
// ▲▼ 순서 이동 + 수정/삭제 텍스트 링크 → 하단 닫기 버튼)을 AI Class 소분류 관리에 그대로 적용.
export default function ClassCategoryModal({
  categories,
  cards,
  busy,
  onCommit,
}: ClassCategoryModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");

  const validateName = (raw: string, excludeId?: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return "카테고리명을 입력해주세요.";
    const lower = trimmed.toLocaleLowerCase("ko");
    if (
      lower === "전체" ||
      lower === "미분류" ||
      categories.some(
        (c) => c.id !== excludeId && c.name.trim().toLocaleLowerCase("ko") === lower
      )
    ) {
      return "서로 다른 카테고리 이름을 입력해주세요. 전체와 미분류는 기본 분류입니다.";
    }
    return null;
  };

  const handleAddCategory = async () => {
    if (busy) return;
    setCategoryError("");
    if (categories.length >= 20) {
      setCategoryError("카테고리는 최대 20개까지 추가할 수 있습니다.");
      return;
    }
    const err = validateName(newCategoryName);
    if (err) {
      setCategoryError(err);
      return;
    }
    const trimmed = newCategoryName.trim().slice(0, 40);
    const id = createCategoryId(
      trimmed,
      categories.map((c) => c.id)
    );
    const nextCategories = [...categories, { id, name: trimmed }];
    const saveErr = await onCommit(nextCategories, cards, `「${trimmed}」 카테고리를 추가했습니다.`);
    if (saveErr) {
      setCategoryError(saveErr);
      return;
    }
    setNewCategoryName("");
  };

  const startEditCategory = (cat: ClassSubCategory) => {
    setEditingCategoryId(cat.id);
    setEditCategoryName(cat.name);
    setCategoryError("");
  };

  const handleSaveCategory = async (id: string) => {
    if (busy) return;
    setCategoryError("");
    const err = validateName(editCategoryName, id);
    if (err) {
      setCategoryError(err);
      return;
    }
    const trimmed = editCategoryName.trim().slice(0, 40);
    const nextCategories = categories.map((c) => (c.id === id ? { ...c, name: trimmed } : c));
    const saveErr = await onCommit(nextCategories, cards, `카테고리명을 「${trimmed}」(으)로 수정했습니다.`);
    if (saveErr) {
      setCategoryError(saveErr);
      return;
    }
    setEditingCategoryId(null);
  };

  const handleDeleteCategory = async (cat: ClassSubCategory) => {
    if (busy) return;
    setCategoryError("");
    const assignedCount = cards.filter((card) => card.categoryId === cat.id).length;
    const msg =
      assignedCount > 0
        ? `「${cat.name}」 카테고리를 삭제할까요? 속한 프로그램 ${assignedCount}개는 미분류로 이동합니다.`
        : `「${cat.name}」 카테고리를 삭제할까요?`;
    if (!window.confirm(msg)) return;

    const nextCategories = categories.filter((c) => c.id !== cat.id);
    const nextCards = cards.map((card) =>
      card.categoryId === cat.id ? { ...card, categoryId: null } : card
    );
    const saveErr = await onCommit(nextCategories, nextCards, `「${cat.name}」 카테고리를 삭제했습니다.`);
    if (saveErr) {
      setCategoryError(saveErr);
      return;
    }
    if (editingCategoryId === cat.id) setEditingCategoryId(null);
  };

  const handleMoveCategory = async (index: number, delta: -1 | 1) => {
    if (busy) return;
    setCategoryError("");
    const nextCategories = moveItem(categories, index, delta);
    const saveErr = await onCommit(nextCategories, cards, "카테고리 순서를 저장했습니다.");
    if (saveErr) {
      setCategoryError(saveErr);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCategoryError("");
          setIsOpen(true);
        }}
        className="shrink-0 flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-black transition-all duration-200 hover:opacity-90 hover:scale-[1.02]"
        style={{ background: "linear-gradient(135deg, #d4af37, #f5c842)" }}
      >
        <Settings size={13} /> 카테고리 관리
      </button>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="🗂 카테고리 관리" size="lg">
        <div className="p-6 space-y-6">
          <p className="text-xs text-subtext">
            카테고리를 만들어두면 AI Class 관리(/admin/class)에서 프로그램을 분류할 수 있고, 공개
            페이지(/class)에서 프로그램이 1개 이상 배정된 카테고리 단위로 필터 탭이 노출됩니다.
          </p>

          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void handleAddCategory();
            }}
          >
            <label htmlFor="class-new-category-name" className="text-xs font-bold text-white">
              ➕ 새 카테고리 추가
            </label>
            <div className="flex items-center gap-2">
              <input
                id="class-new-category-name"
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                maxLength={40}
                disabled={busy}
                className="input-dark flex-1 text-sm"
                placeholder="새 카테고리명 (예: 바이브코딩 기초)"
              />
              <button
                type="submit"
                disabled={busy || !newCategoryName.trim()}
                className="shrink-0 rounded-lg bg-gold/10 text-gold px-3 py-2 text-xs font-bold hover:bg-gold/20 disabled:opacity-40"
              >
                추가
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <label className="text-xs font-bold text-white">
              📋 현재 등록된 카테고리 목록 ({categories.length}개)
            </label>
            {categories.length === 0 ? (
              <div className="py-8 text-center text-xs text-subtext">
                등록된 카테고리가 없습니다.
              </div>
            ) : (
              <ul className="space-y-2">
                {categories.map((cat, index) => {
                  const count = cards.filter((card) => card.categoryId === cat.id).length;
                  return (
                    <li key={cat.id} className="rounded-lg border border-white/10 p-2">
                      {editingCategoryId === cat.id ? (
                        <form
                          className="flex items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveCategory(cat.id);
                          }}
                        >
                          <input
                            type="text"
                            aria-label="카테고리명 수정"
                            value={editCategoryName}
                            onChange={(e) => setEditCategoryName(e.target.value)}
                            maxLength={40}
                            disabled={busy}
                            className="input-dark flex-1 text-sm"
                            placeholder="카테고리명"
                          />
                          <button
                            type="submit"
                            disabled={busy || !editCategoryName.trim()}
                            className="shrink-0 text-xs font-bold text-gold hover:underline disabled:opacity-40"
                          >
                            저장
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEditingCategoryId(null)}
                            className="shrink-0 text-xs font-bold text-subtext hover:underline disabled:opacity-40"
                          >
                            취소
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <button
                              type="button"
                              title="위로 이동"
                              aria-label={`${cat.name} 위로 이동`}
                              disabled={busy || index === 0}
                              onClick={() => void handleMoveCategory(index, -1)}
                              className="rounded px-1.5 py-0.5 text-xs text-subtext hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              title="아래로 이동"
                              aria-label={`${cat.name} 아래로 이동`}
                              disabled={busy || index === categories.length - 1}
                              onClick={() => void handleMoveCategory(index, 1)}
                              className="rounded px-1.5 py-0.5 text-xs text-subtext hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              ▼
                            </button>
                            <span className="ml-1 text-sm font-medium text-white truncate">
                              {cat.name}
                            </span>
                            <span className="shrink-0 text-xs text-subtext">{count}개</span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => startEditCategory(cat)}
                              className="text-xs font-bold text-gold hover:underline disabled:opacity-40"
                            >
                              수정
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteCategory(cat)}
                              className="text-xs font-bold text-red-400 hover:underline disabled:opacity-40"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {categoryError && <p className="text-xs text-red-400">{categoryError}</p>}

          <div className="flex justify-end border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-xl bg-white/10 px-5 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              닫기
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
