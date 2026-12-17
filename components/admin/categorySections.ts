import type { Category } from "@/types/database.types";

export type CategorySectionKey = "program" | "class" | "reference";

export interface CategorySectionGroup {
  key: CategorySectionKey;
  label: string;
  description: string;
  accentClass: string;
  /** 이 섹션에 새 카테고리를 추가할 때 사용할 parent_id (Program=null, Class=class루트ID, Reference=reference루트ID) */
  parentId: string | null;
  /** Class/Reference의 루트 카테고리 자체 (존재할 경우) */
  rootCategory: Category | null;
  /** 이 섹션에 속한 카테고리 목록 (루트 포함, 드롭다운·관리 공용) */
  items: Category[];
}

/**
 * 관리자 프로그램 편집/카테고리 관리 화면에서 카테고리를 Program / Class / Reference 3개 섹션으로 구분한다.
 * - Program: parent_id가 null이고 slug가 class/reference가 아닌 카테고리(새 항목 추가 시 parent_id=null)
 * - Class: slug='class' 루트 카테고리 및 parent_id가 해당 루트인 하위 카테고리
 * - Reference: slug='reference' 루트 카테고리 및 parent_id가 해당 루트인 하위 카테고리
 */
export function groupCategoriesBySection(categories: Category[]): CategorySectionGroup[] {
  const classRoot =
    categories.find((c) => !c.parent_id && (c.slug || "").trim().toLowerCase() === "class") ?? null;
  const refRoot =
    categories.find((c) => !c.parent_id && (c.slug || "").trim().toLowerCase() === "reference") ?? null;

  const programItems: Category[] = [];
  const classItems: Category[] = [];
  const referenceItems: Category[] = [];

  if (classRoot) classItems.push(classRoot);
  if (refRoot) referenceItems.push(refRoot);

  for (const cat of categories) {
    if (classRoot && cat.id === classRoot.id) continue;
    if (refRoot && cat.id === refRoot.id) continue;

    if (classRoot && cat.parent_id === classRoot.id) {
      classItems.push(cat);
    } else if (refRoot && cat.parent_id === refRoot.id) {
      referenceItems.push(cat);
    } else {
      programItems.push(cat);
    }
  }

  return [
    {
      key: "program",
      label: "Program",
      description: "프로그램 카테고리",
      accentClass: "text-gold border-gold/30 bg-gold/10",
      parentId: null,
      rootCategory: null,
      items: programItems,
    },
    {
      key: "class",
      label: "Class",
      description: "AI Class 카테고리",
      accentClass: "text-teal-300 border-teal-400/30 bg-teal-400/10",
      parentId: classRoot?.id ?? null,
      rootCategory: classRoot,
      items: classItems,
    },
    {
      key: "reference",
      label: "Reference",
      description: "레퍼런스 카테고리",
      accentClass: "text-sky-300 border-sky-400/30 bg-sky-400/10",
      parentId: refRoot?.id ?? null,
      rootCategory: refRoot,
      items: referenceItems,
    },
  ];
}
