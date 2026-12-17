"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  Gem,
  Megaphone,
  Pencil,
  Save,
  Sparkles,
  Square,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import { normalizeReferenceUrl } from "@/lib/references/catalog";
import {
  mergeClassLayout,
  moveItem,
  type ClassCardSetting,
  type ClassLayout,
  type ClassSubCategory,
} from "@/lib/class/catalog";
import type { MemberGrade, Program } from "@/types/database.types";
import {
  saveClassLayout,
  updateClassProgramBadges,
  updateClassProgramGrade,
} from "./actions";
import ClassCategoryModal from "./class-category-modal";

type BadgeValue = Program["badges"][number];

export interface ClassAdminProgram {
  id: string;
  slug: string;
  name: string;
  short_desc: string | null;
  version: string | null;
  app_url: string | null;
  is_active: boolean;
  required_grade_id: string | null;
  badges: BadgeValue[];
  like_count?: number;
}

interface ClassManagerProps {
  initialLayout: ClassLayout;
  initialRevision: string | null;
  programs: ClassAdminProgram[];
  grades: MemberGrade[];
}

const STATUS_OPTIONS = [
  { value: "all", label: "공개유무" },
  { value: "visible", label: "공개" },
  { value: "hidden", label: "숨김" },
] as const;

const BADGE_OPTIONS: { value: BadgeValue; label: string }[] = [
  { value: "free", label: "✨ FREE" },
  { value: "new", label: "🔥 NEW" },
  { value: "best", label: "👑 BEST" },
  { value: "sale", label: "🏷️ SALE" },
  { value: "recommended", label: "⭐ 추천" },
  { value: "premium", label: "💎 프리미엄" },
  { value: "coming", label: "🛠️ 작업중" },
];

const NONE_VALUE = "__none__";
const UNCATEGORIZED_KEY = "__uncategorized__";
const NETWORK_ERR_TEXT =
  "네트워크 오류로 저장 결과를 확인하지 못했습니다. 서버 반영 여부가 불확실하므로 새로고침해 최신 상태를 확인해 주세요.";

export default function ClassManager({
  initialLayout,
  initialRevision,
  programs: initialPrograms,
  grades,
}: ClassManagerProps) {
  const [programs, setPrograms] = useState<ClassAdminProgram[]>(initialPrograms);
  const programBySlug = useMemo(
    () => new Map(programs.map((p) => [p.slug, p])),
    [programs]
  );
  const programSlugs = useMemo(() => programs.map((p) => p.slug), [programs]);
  const gradeMeta = useMemo(() => new Map(grades.map((g) => [g.id, g])), [grades]);

  const [heroBadge, setHeroBadge] = useState(initialLayout.heroBadge);
  const [heroTitle, setHeroTitle] = useState(initialLayout.heroTitle);
  const [heroDescription, setHeroDescription] = useState(initialLayout.heroDescription);
  const [heroDirty, setHeroDirty] = useState(false);

  const [categories, setCategories] = useState<ClassSubCategory[]>(initialLayout.categories);
  const [cards, setCards] = useState<ClassCardSetting[]>(() =>
    mergeClassLayout(initialLayout, initialPrograms.map((p) => p.slug))
  );

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]["value"]>("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [badgeFilter, setBadgeFilter] = useState("all");

  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());
  const [bulkCategoryValue, setBulkCategoryValue] = useState("");
  const [bulkStatusValue, setBulkStatusValue] = useState("");
  const [bulkGradeValue, setBulkGradeValue] = useState("");
  const [bulkBadgeValues, setBulkBadgeValues] = useState<Set<BadgeValue>>(new Set());

  const revisionRef = useRef<string | null>(initialRevision);
  const badgeSavingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const persistLayout = async (
    next: {
      heroBadge?: string;
      heroTitle?: string;
      heroDescription?: string;
      categories?: ClassSubCategory[];
      cards?: ClassCardSetting[];
    },
    successText: string
  ): Promise<string | null> => {
    const prev = {
      heroBadge,
      heroTitle,
      heroDescription,
      categories,
      cards,
    };
    const nextHeroBadge = next.heroBadge ?? heroBadge;
    const nextHeroTitle = next.heroTitle ?? heroTitle;
    const nextHeroDescription = next.heroDescription ?? heroDescription;
    const nextCategories = next.categories ?? categories;
    const nextCards = next.cards ?? cards;

    setCategories(nextCategories);
    setCards(nextCards);
    setSaving(true);
    setStatus(null);

    try {
      const payload: ClassLayout = {
        heroBadge: nextHeroBadge,
        heroTitle: nextHeroTitle,
        heroDescription: nextHeroDescription,
        categories: nextCategories.filter((c) => c.name.trim().length > 0),
        cards: nextCards,
      };
      const res = await saveClassLayout(payload, revisionRef.current);
      if (!res.ok) {
        setCategories(prev.categories);
        setCards(prev.cards);
        const errText = res.error ?? "저장에 실패했습니다.";
        setStatus({ type: "error", text: errText });
        return errText;
      }
      if (res.revision) revisionRef.current = res.revision;
      if (res.layout) {
        setHeroBadge(res.layout.heroBadge);
        setHeroTitle(res.layout.heroTitle);
        setHeroDescription(res.layout.heroDescription);
        setCategories(res.layout.categories);
        setCards(mergeClassLayout(res.layout, programSlugs));
      }
      setHeroDirty(false);
      setStatus({ type: "ok", text: successText });
      return null;
    } catch {
      setCategories(prev.categories);
      setCards(prev.cards);
      setStatus({ type: "error", text: NETWORK_ERR_TEXT });
      return NETWORK_ERR_TEXT;
    } finally {
      setSaving(false);
    }
  };

  const persistProgramBadges = async (
    targetIds: string[],
    nextBadges: BadgeValue[],
    successText: string
  ): Promise<boolean> => {
    if (badgeSavingRef.current) return false;
    badgeSavingRef.current = true;
    const prevPrograms = programs;
    const idSet = new Set(targetIds);
    setPrograms((prev) =>
      prev.map((p) => (idSet.has(p.id) ? { ...p, badges: nextBadges } : p))
    );
    setSaving(true);
    setStatus(null);
    try {
      const res = await updateClassProgramBadges(targetIds, nextBadges);
      if (!res.ok) {
        setPrograms(prevPrograms);
        setStatus({ type: "error", text: res.error ?? "배지 변경에 실패했습니다." });
        return false;
      }
      setStatus({ type: "ok", text: successText });
      return true;
    } catch {
      setPrograms(prevPrograms);
      setStatus({ type: "error", text: NETWORK_ERR_TEXT });
      return false;
    } finally {
      badgeSavingRef.current = false;
      setSaving(false);
    }
  };

  const persistProgramGrade = async (
    targetIds: string[],
    nextGradeId: string | null,
    successText: string
  ): Promise<boolean> => {
    const prevPrograms = programs;
    const idSet = new Set(targetIds);
    setPrograms((prev) =>
      prev.map((p) => (idSet.has(p.id) ? { ...p, required_grade_id: nextGradeId } : p))
    );
    setSaving(true);
    setStatus(null);
    try {
      const res = await updateClassProgramGrade(targetIds, nextGradeId);
      if (!res.ok) {
        setPrograms(prevPrograms);
        setStatus({ type: "error", text: res.error ?? "접근등급 변경에 실패했습니다." });
        return false;
      }
      setStatus({ type: "ok", text: successText });
      return true;
    } catch {
      setPrograms(prevPrograms);
      setStatus({ type: "error", text: NETWORK_ERR_TEXT });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHero = () => {
    if (saving || !heroDirty) return;
    void persistLayout({}, "AI Class 상단 소개 문구를 저장했습니다.");
  };

  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      const prog = programBySlug.get(card.slug);
      if (!prog) return false;
      if (categoryFilter !== "all") {
        const key = card.categoryId ?? UNCATEGORIZED_KEY;
        if (key !== categoryFilter) return false;
      }
      if (statusFilter === "visible" && card.hidden) return false;
      if (statusFilter === "hidden" && !card.hidden) return false;
      if (gradeFilter !== "all") {
        const gKey = prog.required_grade_id ?? NONE_VALUE;
        if (gKey !== gradeFilter) return false;
      }
      if (badgeFilter !== "all") {
        const hasBadge =
          badgeFilter === NONE_VALUE
            ? prog.badges.length === 0
            : prog.badges.includes(badgeFilter as BadgeValue);
        if (!hasBadge) return false;
      }
      return true;
    });
  }, [cards, programBySlug, categoryFilter, statusFilter, gradeFilter, badgeFilter]);

  const groups = useMemo(() => {
    const byCategory = new Map<string, ClassCardSetting[]>();
    for (const card of filteredCards) {
      const key = card.categoryId ?? UNCATEGORIZED_KEY;
      if (!byCategory.has(key)) byCategory.set(key, []);
      byCategory.get(key)!.push(card);
    }

    const showEmptyCategories =
      categoryFilter === "all" &&
      statusFilter === "all" &&
      gradeFilter === "all" &&
      badgeFilter === "all";
    const result: {
      key: string;
      name: string;
      category: ClassSubCategory | null;
      cards: ClassCardSetting[];
    }[] = [];

    for (const cat of categories) {
      const list = byCategory.get(cat.id) ?? [];
      if (list.length > 0 || showEmptyCategories) {
        result.push({ key: cat.id, name: cat.name, category: cat, cards: list });
      }
    }
    const uncategorized = byCategory.get(UNCATEGORIZED_KEY) ?? [];
    if (uncategorized.length > 0) {
      result.push({
        key: UNCATEGORIZED_KEY,
        name: "미분류",
        category: null,
        cards: uncategorized,
      });
    }
    return result;
  }, [categories, filteredCards, categoryFilter, statusFilter, gradeFilter, badgeFilter]);

  const toggleSelect = (slug: string) => {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const toggleSelectGroup = (groupCards: ClassCardSetting[]) => {
    const slugs = groupCards.map((c) => c.slug);
    const allSelected = slugs.length > 0 && slugs.every((s) => selectedSlugs.has(s));
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      for (const s of slugs) {
        if (allSelected) next.delete(s);
        else next.add(s);
      }
      return next;
    });
  };

  const toggleBulkBadge = (value: BadgeValue) => {
    setBulkBadgeValues((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const selectedProgramIds = () =>
    Array.from(selectedSlugs)
      .map((slug) => programBySlug.get(slug)?.id)
      .filter((id): id is string => Boolean(id));

  const handleMoveCategory = (category: ClassSubCategory, delta: -1 | 1) => {
    if (saving) return;
    const index = categories.findIndex((c) => c.id === category.id);
    if (index < 0) return;
    const nextCategories = moveItem(categories, index, delta);
    void persistLayout({ categories: nextCategories }, "카테고리 순서를 저장했습니다.");
  };

  const handleMoveCardWithinGroup = (
    groupCards: ClassCardSetting[],
    indexInGroup: number,
    delta: -1 | 1
  ) => {
    if (saving) return;
    const current = groupCards[indexInGroup];
    const adjacent = groupCards[indexInGroup + delta];
    if (!current || !adjacent) return;
    const nextCards = [...cards];
    const src = nextCards.findIndex((c) => c.slug === current.slug);
    const dst = nextCards.findIndex((c) => c.slug === adjacent.slug);
    if (src < 0 || dst < 0) return;
    [nextCards[src], nextCards[dst]] = [nextCards[dst], nextCards[src]];
    void persistLayout({ cards: nextCards }, "프로그램 순서를 저장했습니다.");
  };

  const handleCardCategory = (slug: string, categoryId: string) => {
    if (saving) return;
    const nextCards = cards.map((card) =>
      card.slug === slug ? { ...card, categoryId: categoryId || null } : card
    );
    void persistLayout({ cards: nextCards }, "프로그램 카테고리를 변경했습니다.");
  };

  const handleToggleHidden = (slug: string) => {
    if (saving) return;
    const target = cards.find((c) => c.slug === slug);
    const nextHidden = target ? !target.hidden : false;
    const nextCards = cards.map((card) =>
      card.slug === slug ? { ...card, hidden: nextHidden } : card
    );
    void persistLayout(
      { cards: nextCards },
      nextHidden ? "프로그램을 숨김 처리했습니다." : "프로그램을 공개 노출했습니다."
    );
  };

  const handleToggleBadgeSingle = (prog: ClassAdminProgram, badge: BadgeValue) => {
    if (saving || badgeSavingRef.current) return;
    const has = prog.badges.includes(badge);
    if (has && badge === "free" && !window.confirm(`「${prog.name}」의 FREE 배지를 해제할까요? 다른 배지는 유지됩니다.`)) return;
    const nextBadges = has
      ? prog.badges.filter((b) => b !== badge)
      : [...prog.badges, badge];
    const label = BADGE_OPTIONS.find((o) => o.value === badge)?.label ?? badge;
    void persistProgramBadges(
      [prog.id],
      nextBadges,
      has ? `「${prog.name}」에서 ${label} 배지를 해제했습니다.` : `「${prog.name}」에 ${label} 배지를 적용했습니다.`
    );
  };

  const handleBulkCategory = async () => {
    if (saving || selectedSlugs.size === 0 || !bulkCategoryValue) return;
    const nextCategoryId = bulkCategoryValue === UNCATEGORIZED_KEY ? null : bulkCategoryValue;
    const nextCards = cards.map((card) =>
      selectedSlugs.has(card.slug) ? { ...card, categoryId: nextCategoryId } : card
    );
    const err = await persistLayout(
      { cards: nextCards },
      `${selectedSlugs.size}개 프로그램의 카테고리를 변경했습니다.`
    );
    if (!err) {
      setBulkCategoryValue("");
      setSelectedSlugs(new Set());
    }
  };

  const handleBulkStatus = async () => {
    if (saving || selectedSlugs.size === 0 || !bulkStatusValue) return;
    const nextHidden = bulkStatusValue === "hidden";
    const nextCards = cards.map((card) =>
      selectedSlugs.has(card.slug) ? { ...card, hidden: nextHidden } : card
    );
    const err = await persistLayout(
      { cards: nextCards },
      `${selectedSlugs.size}개 프로그램을 ${nextHidden ? "숨김" : "공개"} 처리했습니다.`
    );
    if (!err) {
      setBulkStatusValue("");
      setSelectedSlugs(new Set());
    }
  };

  const handleBulkGrade = async () => {
    if (saving || selectedSlugs.size === 0 || !bulkGradeValue) return;
    const ids = selectedProgramIds();
    const nextGradeId = bulkGradeValue === NONE_VALUE ? null : bulkGradeValue;
    const ok = await persistProgramGrade(
      ids,
      nextGradeId,
      `${ids.length}개 프로그램의 접근등급을 변경했습니다.`
    );
    if (ok) {
      setBulkGradeValue("");
      setSelectedSlugs(new Set());
    }
  };

  const handleBulkBadge = async () => {
    if (saving || selectedSlugs.size === 0) return;
    const nextBadges = Array.from(bulkBadgeValues);
    const targets = programs.filter((program) =>
      selectedSlugs.has(program.slug) &&
      (program.badges.length !== nextBadges.length ||
        program.badges.some((badge) => !bulkBadgeValues.has(badge)))
    );
    if (badgeSavingRef.current || targets.length === 0) return;

    const labels = (values: BadgeValue[]) =>
      BADGE_OPTIONS.filter((option) => values.includes(option.value))
        .map((option) => option.label).join(", ") || "없음";
    const previous = targets.slice(0, 3)
      .map((program) => `${program.name} (${labels(program.badges)})`).join(", ");
    const remaining = targets.length > 3 ? ` 외 ${targets.length - 3}개` : "";
    const message = nextBadges.length === 0
      ? `${targets.length}개 프로그램의 배지를 모두 해제할까요?`
      : `${targets.length}개 프로그램의 기존 배지를 ${labels(nextBadges)}로 바꿀까요?`;
    if (!window.confirm(`${message}\n현재 배지 ${previous}${remaining}`)) return;

    const ok = await persistProgramBadges(
      targets.map((program) => program.id),
      nextBadges,
      `${targets.length}개 프로그램의 추천 배지를 저장했습니다.`
    );
    if (ok) {
      setBulkBadgeValues(new Set());
      setSelectedSlugs(new Set());
    }
  };

  return (
    <div className="space-y-6">
      {/* 상단 상태 알림 */}
      {status && (
        <div
          role={status.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            status.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {status.text}
        </div>
      )}

      {/* 상단 소개 문구 */}
      <section className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">상단 소개 문구</h2>
            <p className="text-xs text-subtext mt-0.5">
              DB에서 카테고리「Class」로 지정된 활성 프로그램 {programs.length}개가 자동 연동됩니다.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin/programs/new" className="text-xs text-gold-light hover:underline">
              + 새 프로그램 등록 →
            </Link>
            <button
              type="button"
              onClick={handleSaveHero}
              disabled={saving || !heroDirty}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-xs font-bold text-black hover:bg-gold-light disabled:opacity-40"
            >
              <Save size={14} />
              {saving ? "저장 중..." : "소개 문구 저장"}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-sm">
            <span className="text-gray-300">배지 문구</span>
            <input
              type="text"
              value={heroBadge}
              onChange={(e) => {
                setHeroBadge(e.target.value);
                setHeroDirty(true);
              }}
              maxLength={80}
              className="input-dark text-sm"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-gray-300">제목</span>
            <input
              type="text"
              value={heroTitle}
              onChange={(e) => {
                setHeroTitle(e.target.value);
                setHeroDirty(true);
              }}
              maxLength={140}
              className="input-dark text-sm"
            />
          </label>
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="text-gray-300">설명</span>
          <textarea
            rows={2}
            value={heroDescription}
            onChange={(e) => {
              setHeroDescription(e.target.value);
              setHeroDirty(true);
            }}
            maxLength={400}
            className="input-dark text-sm"
          />
        </label>
      </section>

      {/* 필터 바 — 메인 프로그램 관리(ProgramsAdminBoard)와 동일 4필터 + 카테고리 관리 모달 */}
      <div>
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <select
            aria-label="카테고리 필터"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-dark sm:w-52"
          >
            <option value="all">전체 카테고리</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={UNCATEGORIZED_KEY}>미분류</option>
          </select>
          <select
            aria-label="공개유무 필터"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="input-dark sm:w-36"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            aria-label="접근등급 필터"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="input-dark sm:w-44"
          >
            <option value="all">전체 접근등급</option>
            <option value={NONE_VALUE}>전체 공개 (등급 제한 없음)</option>
            {grades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            aria-label="추천뱃지 필터"
            value={badgeFilter}
            onChange={(e) => setBadgeFilter(e.target.value)}
            className="input-dark sm:w-40"
          >
            <option value="all">전체 추천뱃지</option>
            <option value={NONE_VALUE}>뱃지 없음</option>
            {BADGE_OPTIONS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-3 sm:ml-auto">
            <p className="text-xs text-subtext whitespace-nowrap">
              {filteredCards.length}개 표시 중 (전체 {programs.length}개)
            </p>
            <ClassCategoryModal
              categories={categories}
              cards={cards}
              busy={saving}
              onCommit={(nextCategories, nextCards, successText) =>
                persistLayout({ categories: nextCategories, cards: nextCards }, successText)
              }
            />
          </div>
        </div>

        {/* 상단 고정 일괄 처리 툴바 — 메인 프로그램 관리와 동일 */}
        <div className="flex flex-wrap items-center gap-3 mb-5 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3">
          <button
            type="button"
            onClick={() =>
              setSelectedSlugs(
                filteredCards.length > 0 && filteredCards.every((c) => selectedSlugs.has(c.slug))
                  ? new Set()
                  : new Set(filteredCards.map((c) => c.slug))
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-subtext hover:text-white transition-colors shrink-0"
          >
            {filteredCards.length > 0 && filteredCards.every((c) => selectedSlugs.has(c.slug)) ? (
              <CheckSquare size={16} className="text-gold" />
            ) : (
              <Square size={16} />
            )}
            현재 목록 전체 선택
          </button>

          <span className="text-sm text-white font-medium shrink-0">
            {selectedSlugs.size}개 선택됨
          </span>

          <div className="hidden sm:block w-px h-5 bg-white/10" />

          <div className="flex items-center gap-1.5">
            <select
              aria-label="일괄 카테고리 변경"
              value={bulkCategoryValue}
              onChange={(e) => setBulkCategoryValue(e.target.value)}
              disabled={selectedSlugs.size === 0 || saving}
              className="input-dark text-xs py-1.5 !w-auto disabled:opacity-40"
            >
              <option value="">카테고리 변경...</option>
              <option value={UNCATEGORIZED_KEY}>미분류</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || selectedSlugs.size === 0 || !bulkCategoryValue}
              onClick={() => void handleBulkCategory()}
              className="text-xs font-medium bg-white/10 text-subtext hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
            >
              적용
            </button>
          </div>

          <div className="hidden sm:block w-px h-5 bg-white/10" />

          <div className="flex items-center gap-1.5">
            <select
              aria-label="일괄 공개유무 변경"
              value={bulkStatusValue}
              onChange={(e) => setBulkStatusValue(e.target.value)}
              disabled={selectedSlugs.size === 0 || saving}
              className="input-dark text-xs py-1.5 !w-auto disabled:opacity-40"
            >
              <option value="">공개유무 변경...</option>
              <option value="visible">공개</option>
              <option value="hidden">숨김</option>
            </select>
            <button
              type="button"
              disabled={saving || selectedSlugs.size === 0 || !bulkStatusValue}
              onClick={() => void handleBulkStatus()}
              className="text-xs font-medium bg-white/10 text-subtext hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
            >
              적용
            </button>
          </div>

          <div className="hidden sm:block w-px h-5 bg-white/10" />

          <div className="flex items-center gap-1.5">
            <select
              aria-label="일괄 접근등급 변경"
              value={bulkGradeValue}
              onChange={(e) => setBulkGradeValue(e.target.value)}
              disabled={selectedSlugs.size === 0 || saving}
              className="input-dark text-xs py-1.5 !w-auto disabled:opacity-40"
            >
              <option value="">접근등급 변경...</option>
              <option value={NONE_VALUE}>전체 공개 (등급 제한 없음)</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || selectedSlugs.size === 0 || !bulkGradeValue}
              onClick={() => void handleBulkGrade()}
              className="text-xs font-medium bg-white/10 text-subtext hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
            >
              적용
            </button>
          </div>

          <div className="w-full h-px bg-white/10" />

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-gold shrink-0">추천 뱃지(복수 선택)</span>
            <div className="flex flex-wrap items-center gap-2">
              {BADGE_OPTIONS.map((b) => (
                <label
                  key={b.value}
                  className={`inline-flex items-center gap-1 text-xs text-subtext cursor-pointer select-none ${
                    selectedSlugs.size === 0 ? "opacity-40 cursor-not-allowed" : "hover:text-white"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={bulkBadgeValues.has(b.value)}
                    onChange={() => toggleBulkBadge(b.value)}
                    disabled={selectedSlugs.size === 0 || saving}
                    className="rounded border-white/20 bg-white/5 accent-gold"
                  />
                  {b.label}
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={saving || selectedSlugs.size === 0}
              onClick={() => void handleBulkBadge()}
              className="text-xs font-medium bg-white/10 text-subtext hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40 shrink-0"
            >
              적용
            </button>
          </div>

          <div className="flex-1" />
          <button
            type="button"
            disabled={selectedSlugs.size === 0}
            onClick={() => setSelectedSlugs(new Set())}
            className="text-xs text-subtext hover:text-white px-2 py-1.5 disabled:opacity-40"
          >
            선택 해제
          </button>
        </div>

        {/* 카테고리별 프로그램 그룹 카드 */}
        {groups.length === 0 ? (
          <div className="glass-card rounded-2xl text-center py-12">
            <p className="text-subtext">조건에 맞는 프로그램이 없습니다</p>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => {
              const groupSlugs = group.cards.map((c) => c.slug);
              const allSelected =
                groupSlugs.length > 0 && groupSlugs.every((s) => selectedSlugs.has(s));
              const categoryIndex = group.category
                ? categories.findIndex((c) => c.id === group.category!.id)
                : -1;
              const canReorderCategory = categoryFilter === "all" && group.category !== null;

              return (
                <div key={group.key} className="glass-card rounded-2xl p-0 overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-4 border-b border-gold/20 bg-gold/[0.06]">
                    <button
                      type="button"
                      disabled={group.cards.length === 0}
                      onClick={() => toggleSelectGroup(group.cards)}
                      className="text-subtext hover:text-gold transition-colors shrink-0 disabled:opacity-30"
                      title="그룹 전체 선택/해제"
                    >
                      {allSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                    </button>
                    <span className="w-1 self-stretch rounded-full bg-gold/60 shrink-0" />
                    <h2 className="text-lg font-extrabold tracking-tight text-white">
                      {group.name}
                    </h2>
                    <span className="text-xs font-semibold text-gold bg-gold/10 px-2 py-0.5 rounded-full">
                      {group.cards.length}개
                    </span>
                    {canReorderCategory && group.category && (
                      <div className="ml-auto flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="카테고리 위로 이동"
                          aria-label={`${group.name} 위로 이동`}
                          disabled={saving || categoryIndex <= 0}
                          onClick={() => handleMoveCategory(group.category!, -1)}
                          className="rounded-lg p-1.5 text-subtext hover:bg-white/10 hover:text-gold transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          title="카테고리 아래로 이동"
                          aria-label={`${group.name} 아래로 이동`}
                          disabled={saving || categoryIndex >= categories.length - 1}
                          onClick={() => handleMoveCategory(group.category!, 1)}
                          className="rounded-lg p-1.5 text-subtext hover:bg-white/10 hover:text-gold transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {group.cards.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-subtext">
                      배정된 프로그램이 없습니다. 공개 페이지 필터 탭에는 프로그램이 1개 이상 배정된
                      카테고리만 노출됩니다.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[920px] table-fixed">
                        <colgroup>
                          <col className="w-16" />
                          <col className="w-10" />
                          <col />
                          <col className="w-[152px]" />
                          <col className="w-[78px]" />
                          <col className="w-[330px]" />
                        </colgroup>
                        <tbody>
                          {group.cards.map((card, cardIndex) => {
                            const prog = programBySlug.get(card.slug);
                            if (!prog) return null;
                            const gradeObj = prog.required_grade_id
                              ? gradeMeta.get(prog.required_grade_id)
                              : null;
                            const gradeName =
                              gradeObj?.name ?? (prog.required_grade_id ? "알 수 없음" : "전체 공개");
                            const gradeSlug = gradeObj?.slug || "";
                            const appUrl = prog.app_url ? normalizeReferenceUrl(prog.app_url) : null;
                            let gradeBadgeClass =
                              "bg-slate-800 text-slate-200 border-slate-600/80";
                            let gradeIcon = "🌐";
                            if (prog.required_grade_id) {
                              if (gradeSlug === "basic" || gradeName.includes("일반")) {
                                gradeBadgeClass =
                                  "bg-indigo-950 text-indigo-300 border-indigo-500/60 font-bold";
                                gradeIcon = "🔒";
                              } else if (gradeSlug === "silver" || gradeName.includes("실버")) {
                                gradeBadgeClass =
                                  "bg-slate-300 text-slate-950 border-slate-100 font-extrabold";
                                gradeIcon = "🥈";
                              } else if (
                                gradeSlug === "gold" ||
                                gradeName.includes("골드") ||
                                gradeName.includes("드림팀")
                              ) {
                                gradeBadgeClass =
                                  "bg-amber-400 text-amber-950 border-amber-300 font-extrabold";
                                gradeIcon = "🥇";
                              } else if (
                                gradeSlug === "vip" ||
                                gradeName.includes("VIP") ||
                                gradeName.includes("드림AI팀")
                              ) {
                                gradeBadgeClass =
                                  "bg-purple-600 text-white border-purple-400 font-extrabold";
                                gradeIcon = "👑";
                              } else {
                                gradeBadgeClass =
                                  "bg-blue-900/80 text-blue-200 border-blue-500/50 font-bold";
                                gradeIcon = "🔒";
                              }
                            }

                            return (
                              <tr
                                key={card.slug}
                                className={`border-b border-white/5 last:border-b-0 hover:bg-white/[0.03] transition-colors ${
                                  card.hidden ? "opacity-60" : ""
                                }`}
                              >
                                <td className="p-4 w-16">
                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      title="위로 이동"
                                      aria-label={`${prog.name} 위로 이동`}
                                      disabled={saving || cardIndex === 0}
                                      onClick={() =>
                                        handleMoveCardWithinGroup(group.cards, cardIndex, -1)
                                      }
                                      className="rounded p-1 text-subtext hover:bg-white/10 hover:text-gold transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                                    >
                                      <ArrowUp size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      title="아래로 이동"
                                      aria-label={`${prog.name} 아래로 이동`}
                                      disabled={saving || cardIndex === group.cards.length - 1}
                                      onClick={() =>
                                        handleMoveCardWithinGroup(group.cards, cardIndex, 1)
                                      }
                                      className="rounded p-1 text-subtext hover:bg-white/10 hover:text-gold transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                                    >
                                      <ArrowDown size={13} />
                                    </button>
                                  </div>
                                </td>
                                <td className="p-4 w-10">
                                  <button
                                    type="button"
                                    aria-label={`${prog.name} 선택`}
                                    onClick={() => toggleSelect(card.slug)}
                                    className="text-subtext hover:text-gold transition-colors"
                                  >
                                    {selectedSlugs.has(card.slug) ? (
                                      <CheckSquare size={16} className="text-gold" />
                                    ) : (
                                      <Square size={16} />
                                    )}
                                  </button>
                                </td>
                                <td className="p-4">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-white font-medium text-sm">
                                      {prog.name}
                                    </span>
                                    {prog.version && (
                                      <span className="text-xs text-subtext">{prog.version}</span>
                                    )}
                                    {appUrl ? (
                                      <a
                                        href={appUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center p-1 rounded-md bg-gold/15 hover:bg-gold/30 text-gold hover:text-white transition-all"
                                        title={`실제 프로그램 바로가기 (새 창): ${appUrl}`}
                                      >
                                        <ExternalLink size={13} />
                                      </a>
                                    ) : (
                                      <Link
                                        href={`/programs/${prog.slug}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center p-1 rounded-md bg-white/5 hover:bg-white/15 text-subtext hover:text-white transition-all"
                                        title={`프로그램 상세 페이지 열기 (새 창): /programs/${prog.slug}`}
                                      >
                                        <ExternalLink size={13} />
                                      </Link>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                                    <a
                                      href={appUrl || `/programs/${prog.slug}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-subtext text-xs hover:text-gold hover:underline transition-colors"
                                      title={appUrl ? "실제 프로그램 열기 (새 창)" : "프로그램 상세 페이지 열기 (새 창)"}
                                    >
                                      {appUrl ? appUrl.replace(/^https?:\/\//i, "").replace(/\/$/, "") : `/programs/${prog.slug}`}
                                    </a>
                                    {/* 도메인이 슬러그로 시작하지 않으면 슬러그도 함께 보여 브라우저 찾기(Ctrl+F)로 슬러그 검색이 계속 되게 한다 */}
                                    {appUrl && !new URL(appUrl).hostname.startsWith(`${prog.slug}.`) && (
                                      <span className="text-subtext/70 text-[11px]" title="프로그램 슬러그">{prog.slug}</span>
                                    )}
                                    <span
                                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border select-none ${gradeBadgeClass}`}
                                      title="필수 이용 접근등급"
                                    >
                                      <span className="text-[10px]">{gradeIcon}</span>
                                      <span>{gradeName}</span>
                                    </span>
                                    {prog.badges.map((b) => (
                                      <button
                                        key={b}
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleToggleBadgeSingle(prog, b)}
                                        title={`클릭하면 ${
                                          BADGE_OPTIONS.find((o) => o.value === b)?.label ?? b
                                        } 배지 해제`}
                                        className="group relative inline-flex cursor-pointer rounded-full transition-opacity hover:opacity-70 disabled:opacity-40"
                                      >
                                        <Badge
                                          variant={b}
                                          className="text-[11px] px-1.5 py-0.5 group-hover:line-through"
                                        />
                                        <span className="pointer-events-none absolute -right-1 -top-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-zinc-900 text-[9px] font-bold text-white ring-1 ring-white/40 group-hover:flex">
                                          ×
                                        </span>
                                      </button>
                                    ))}
                                    <span
                                      className="inline-flex items-center gap-1 text-[11px] text-rose-300"
                                      title="회원 추천(♥) 투표 수"
                                    >
                                      ♥ {prog.like_count ?? 0}
                                    </span>
                                  </div>
                                </td>
                                <td className="p-4 whitespace-nowrap">
                                  <select
                                    aria-label={`${prog.name} 카테고리`}
                                    value={card.categoryId ?? ""}
                                    disabled={saving}
                                    onChange={(e) =>
                                      handleCardCategory(card.slug, e.target.value)
                                    }
                                    className="input-dark text-xs py-1.5 w-full disabled:opacity-40"
                                  >
                                    <option value="">미분류</option>
                                    {categories.map((cat) => (
                                      <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="p-4 text-center whitespace-nowrap">
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handleToggleHidden(card.slug)}
                                    title="클릭해서 공개/숨김 전환"
                                    className="disabled:opacity-40"
                                  >
                                    {!card.hidden ? (
                                      <span className="inline-flex items-center justify-center gap-1 text-xs bg-yellow-400/20 text-yellow-300 px-2.5 py-0.5 rounded-full hover:bg-yellow-400/30 transition-colors min-w-[54px]">
                                        <Eye size={10} />
                                        공개
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center justify-center gap-1 text-xs bg-red-500/20 text-red-400 px-2.5 py-0.5 rounded-full hover:bg-red-500/30 transition-colors min-w-[54px]">
                                        <EyeOff size={10} />
                                        숨김
                                      </span>
                                    )}
                                  </button>
                                </td>
                                <td className="p-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleToggleBadgeSingle(prog, "premium")}
                                      className={`inline-flex items-center justify-center gap-1 text-xs px-2 py-1.5 rounded-lg transition-colors min-w-[88px] disabled:opacity-40 ${
                                        prog.badges.includes("premium")
                                          ? "text-amber-300 bg-amber-500/15 hover:bg-amber-500/25"
                                          : "text-subtext hover:text-amber-300 hover:bg-amber-500/10"
                                      }`}
                                      title={
                                        prog.badges.includes("premium")
                                          ? "프리미엄 배지 해제"
                                          : "프리미엄 배지 달기"
                                      }
                                    >
                                      <Gem size={12} />
                                      {prog.badges.includes("premium") ? "프리미엄 해제" : "프리미엄"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleToggleBadgeSingle(prog, "new")}
                                      className={`inline-flex items-center justify-center gap-1 text-xs px-2 py-1.5 rounded-lg transition-colors min-w-[74px] disabled:opacity-40 ${
                                        prog.badges.includes("new")
                                          ? "text-green-300 bg-green-500/10 hover:bg-green-500/20"
                                          : "text-subtext hover:text-gold hover:bg-gold/10"
                                      }`}
                                      title={
                                        prog.badges.includes("new")
                                          ? "최신 프로그램에서 해제"
                                          : "최신 프로그램으로 등록"
                                      }
                                    >
                                      <Sparkles size={12} />
                                      {prog.badges.includes("new") ? "최신 해제" : "최신 등록"}
                                    </button>
                                    <Link
                                      href={`/admin/notices?program=${prog.id}`}
                                      title="이 프로그램 공지 쓰기"
                                      className="inline-flex items-center justify-center gap-1 text-xs text-subtext hover:text-sky-300 hover:bg-sky-500/10 px-2.5 py-1.5 rounded-lg transition-colors"
                                    >
                                      <Megaphone size={13} />
                                      공지
                                    </Link>
                                    <Link
                                      href={`/admin/programs/${prog.id}/edit`}
                                      className="inline-flex items-center justify-center gap-1 text-xs text-subtext hover:text-gold hover:bg-gold/10 px-2.5 py-1.5 rounded-lg transition-colors"
                                    >
                                      <Pencil size={13} />
                                      편집
                                    </Link>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
