"use client";
// 글감 분류 관리 창 — 기준 wp-blogger-auto/src/components/collector/CategoryManagementModal.tsx 그대로(2026-11-28 SEO 스튜디오로 옮김, 클래스·안내 문구만 바꿈).
// 이 분류는 글감 정리용이며, SEO 스튜디오의 원고 분류(생성 기록 분류)·네이버 블로그 카테고리와는 별개다.
import { askConfirm } from "@/lib/collector/uiDialog";
import { useState } from "react";
import { X, Plus, Edit2, Trash2, ChevronUp, ChevronDown, Check } from "lucide-react";
import type { CollectorCategory } from "@/lib/collector/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: CollectorCategory[];
  onUpdateCategories: (updated: CollectorCategory[]) => boolean | void;
  onCategoryDeleted?: (deletedCategoryName: string) => void;
}

function generateSlug(name: string): string {
  const clean = name.toLowerCase().trim().replace(/[^\w\s가-힣-]/g, "").replace(/\s+/g, "-");
  return clean || `cat-${Date.now().toString(36)}`;
}

export function CategoryManagementModal({ isOpen, onClose, categories, onUpdateCategories, onCategoryDeleted }: Props) {
  const [newCatName, setNewCatName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const commitCategories = (updated: CollectorCategory[]) => {
    if (onUpdateCategories(updated) === false) {
      setErrorMsg("분류를 저장하지 못했습니다. 브라우저 저장 공간을 확인한 후 다시 시도해 주세요.");
      return false;
    }
    return true;
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) { setErrorMsg("이미 동일한 이름의 분류가 있습니다."); return; }
    const nextOrder = categories.length > 0 ? Math.max(...categories.map((c) => c.sort_order || 0)) + 1 : 1;
    const newCat: CollectorCategory = { id: `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name: trimmed, slug: generateSlug(trimmed), sort_order: nextOrder };
    if (!commitCategories([...categories, newCat])) return;
    setNewCatName("");
    setErrorMsg(null);
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.id !== id && c.name.toLowerCase() === trimmed.toLowerCase())) { setErrorMsg("이미 동일한 이름의 다른 분류가 있습니다."); return; }
    if (!commitCategories(categories.map((c) => (c.id === id ? { ...c, name: trimmed, slug: generateSlug(trimmed) } : c)))) return;
    setEditingId(null);
    setEditingName("");
    setErrorMsg(null);
  };

  const handleDeleteCategory = async (cat: CollectorCategory) => {
    if (categories.length <= 1) { setErrorMsg("최소 1개 이상의 분류는 유지되어야 합니다."); return; }
    if (!await askConfirm(`"${cat.name}" 분류를 목록에서 삭제하시겠습니까?\n기존 글감과 원고 본문은 삭제되지 않습니다.`)) return;
    if (!commitCategories(categories.filter((c) => c.id !== cat.id))) return;
    onCategoryDeleted?.(cat.name);
    setErrorMsg(null);
  };

  const handleMoveCategory = (index: number, direction: "up" | "down") => {
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= categories.length) return;
    const currentList = categories.map((category) => ({ ...category }));
    const currentItem = currentList[index];
    const swapItem = currentList[swapIndex];
    const currentOrder = currentItem.sort_order;
    currentItem.sort_order = swapItem.sort_order;
    swapItem.sort_order = currentOrder;
    currentList[index] = swapItem;
    currentList[swapIndex] = currentItem;
    if (!commitCategories(currentList)) return;
    setErrorMsg(null);
  };

  return (
    <div className="col-modal-backdrop">
      <div role="dialog" aria-modal="true" aria-labelledby="content-category-manager-title" className="col-modal">
        <div className="col-modal-head">
          <div>
            <h3 id="content-category-manager-title">🗂 글감 분류 관리</h3>
            <p className="col-small">분류 추가·수정·삭제 및 위/아래 순서 정렬 (원고 분류·네이버 블로그 카테고리와는 별개)</p>
          </div>
          <button type="button" aria-label="분류 관리 닫기" onClick={onClose} className="text-button"><X size={16} /></button>
        </div>

        <div className="col-modal-body">
          {errorMsg && <div className="col-msg error">{errorMsg}</div>}
          <form onSubmit={handleAddCategory} className="col-form">
            <label className="col-label">➕ 새 분류 추가</label>
            <div className="col-inline">
              <input type="text" placeholder="예: 생활꿀팁, 제품 리뷰, IT·테크, 여행..." value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="col-input" />
              <button type="submit" disabled={!newCatName.trim()} className="col-run"><Plus size={14} /> 추가</button>
            </div>
          </form>

          <div className="col-row between"><span className="col-label">📋 등록된 분류 목록 ({categories.length}개)</span><span className="col-small">▲▼ 버튼으로 순서 변경</span></div>
          {categories.length === 0 ? (
            <div className="col-empty">등록된 분류가 없습니다. 위에서 분류를 추가해 보세요.</div>
          ) : (
            <div className="col-cat-list">
              {categories.map((cat, index) => (
                <div key={cat.id} className="col-cat-item">
                  {editingId === cat.id ? (
                    <div className="col-inline">
                      <input type="text" value={editingName} onChange={(e) => setEditingName(e.target.value)} className="col-input" autoFocus />
                      <button type="button" onClick={() => handleSaveEdit(cat.id)} className="col-run small"><Check size={12} /> 저장</button>
                      <button type="button" onClick={() => { setEditingId(null); setEditingName(""); }} className="secondary compact">취소</button>
                    </div>
                  ) : (
                    <>
                      <div className="col-row">
                        <span className="col-updown">
                          <button type="button" onClick={() => handleMoveCategory(index, "up")} disabled={index === 0} title="위로 이동" aria-label="위로 이동"><ChevronUp size={14} /></button>
                          <button type="button" onClick={() => handleMoveCategory(index, "down")} disabled={index === categories.length - 1} title="아래로 이동" aria-label="아래로 이동"><ChevronDown size={14} /></button>
                        </span>
                        <span className="col-tag">{index + 1}</span>
                        <strong>{cat.name}</strong>
                        <span className="col-small">({cat.slug})</span>
                      </div>
                      <div className="col-row">
                        <button type="button" onClick={() => { setEditingId(cat.id); setEditingName(cat.name); }} className="secondary compact"><Edit2 size={11} /> 수정</button>
                        <button type="button" onClick={() => handleDeleteCategory(cat)} className="text-button danger"><Trash2 size={11} /> 삭제</button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="col-modal-foot"><button type="button" onClick={onClose} className="col-run">완료 및 닫기</button></div>
      </div>
    </div>
  );
}
