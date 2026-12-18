"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  FolderCog,
  Gem,
  Globe,
  Lock,
  Plus,
  Save,
  ShieldOff,
  Sparkles,
  Square,
} from "lucide-react";
import Badge, { sortBadges } from "@/components/ui/Badge";
import {
  categoryName,
  DEFAULT_REFERENCE_HERO,
  moveItem,
  normalizeReferenceUrl,
  parseReferenceLayout,
  referenceSites,
  type ReferenceBadgeKey,
  type ReferenceCardPosition,
  type ReferenceLayout,
} from "@/lib/references/catalog";
import { savePublicSwitch, saveReferenceLayout } from "./actions";
import ReferenceCategoryModal from "./reference-category-modal";
import type { PublicSwitchState } from "@/lib/references/publicSwitch";
import {
  PUBLIC_SWITCH_DEFAULT_HOURS,
  PUBLIC_SWITCH_HOURS,
  publicSwitchHoursLabel,
  type PublicSwitchSlug,
} from "@/lib/references/publicSwitchRules";

const DEMO_SWITCH_SLUG_BY_REF: Record<string, PublicSwitchSlug> = {
  "shinhwa-ai": "shinhwa-ai-demo",
  "dream-ai-studio": "dream-ai-demo",
  "edward-parts-platform": "edward-parts-demo",
};

const formatSwitchUntil = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export interface ReferenceGradeOption {
  id: string;
  name: string;
  sort_order: number;
  color: string;
}

const AVAILABLE_BADGES = [
  { key: "free", label: "FREE", emoji: "✨" },
  { key: "new", label: "NEW", emoji: "🔥" },
  { key: "best", label: "BEST", emoji: "👑" },
  { key: "sale", label: "SALE", emoji: "🏷️" },
  { key: "recommended", label: "추천", emoji: "⭐" },
  { key: "premium", label: "프리미엄", emoji: "💎" },
  { key: "coming", label: "작업중", emoji: "🛠️" },
] as const;

const field = "min-h-10 min-w-0 rounded-lg border border-white/15 bg-dark px-3 text-sm text-white focus:border-gold focus:outline-none";
const selectClass = "rounded-xl border border-white/15 bg-[#16161d] px-3 py-2 text-sm text-white focus:border-gold/60 focus:outline-none";
const button = "inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-xs font-medium text-white hover:border-gold/60 focus-visible:outline focus-visible:outline-gold disabled:opacity-40";
const sitesBySlug = new Map(referenceSites.map((site) => [site.slug, site]));

function MoveButtons({ name, index, size, move }: {
  name: string; index: number; size: number; move: (direction: -1 | 1) => void;
}) {
  return (
    <div className="flex shrink-0 gap-0.5">
      <button type="button" className="inline-flex size-8 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-gold-light focus-visible:outline focus-visible:outline-gold disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400" disabled={index === 0} aria-label={name + " 위로 이동"} onClick={() => move(-1)}>
        <ArrowUp size={15} aria-hidden="true" />
      </button>
      <button type="button" className="inline-flex size-8 items-center justify-center rounded-md text-gray-400 hover:bg-white/5 hover:text-gold-light focus-visible:outline focus-visible:outline-gold disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400" disabled={index === size - 1} aria-label={name + " 아래로 이동"} onClick={() => move(1)}>
        <ArrowDown size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ReferenceManager({
  initialLayout,
  initialRevision,
  grades = [],
  initialPublicSwitches = [],
}: {
  initialLayout: ReferenceLayout;
  initialRevision: string | null;
  grades?: ReferenceGradeOption[];
  initialPublicSwitches?: PublicSwitchState[];
}) {
  const router = useRouter();
  const [layout, setLayout] = useState(initialLayout);
  const [revision, setRevision] = useState(initialRevision);
  const [publicSwitches, setPublicSwitches] = useState<Record<string, PublicSwitchState>>(() =>
    Object.fromEntries(initialPublicSwitches.map((s) => [s.slug, s])),
  );
  const [switchHours, setSwitchHours] = useState<Record<string, number>>({});
  const [switchBusy, setSwitchBusy] = useState<PublicSwitchSlug | null>(null);
  const [saved, setSaved] = useState(() => JSON.stringify(initialLayout));
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [editingUrl, setEditingUrl] = useState<{ slug: string; value: string } | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);

  // 4종 필터 (메인 프로그램 관리 동일)
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterVisibility, setFilterVisibility] = useState<"" | "public" | "hidden">("");
  const [filterGrade, setFilterGrade] = useState<string>("");
  const [filterBadge, setFilterBadge] = useState<string>("");

  // 일괄 선택 & 일괄 변경 툴바
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState<string>("");
  const [bulkVisibility, setBulkVisibility] = useState<string>("");
  const [bulkGrade, setBulkGrade] = useState<string>("");
  const [bulkBadges, setBulkBadges] = useState<string[]>([]);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const dirty = saved !== JSON.stringify(layout);
  const gradeMap = useMemo(() => new Map(grades.map((g) => [g.id, g])), [grades]);

  async function handleToggleDemoAccess(refSlug: string, title: string) {
    const demoSlug = DEMO_SWITCH_SLUG_BY_REF[refSlug];
    if (!demoSlug) return;
    const current = publicSwitches[demoSlug];
    const nextHours = current?.open ? null : (switchHours[demoSlug] ?? PUBLIC_SWITCH_DEFAULT_HOURS);
    setSwitchBusy(demoSlug);
    setError("");
    setNotice("");
    const result = await savePublicSwitch(demoSlug, nextHours);
    setSwitchBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPublicSwitches((prev) => ({
      ...prev,
      [demoSlug]: {
        slug: demoSlug,
        name: prev[demoSlug]?.name ?? title,
        open: nextHours !== null,
        expiresAt: result.expiresAt ?? null,
      },
    }));
    setNotice(
      nextHours === null
        ? `${title} 일반회원 체험 사이트 접근을 차단했습니다.`
        : `${title} 일반회원 체험 사이트 접근을 허용했습니다(${result.expiresAt ? formatSwitchUntil(result.expiresAt) : ""}까지).`,
    );
    router.refresh();
  }

  function update(next: ReferenceLayout, nextNotice = "") {
    if (!parseReferenceLayout(next)) {
      setError("서로 다른 카테고리 이름을 50자 이내로 입력해 주세요. 전체와 미분류는 기본 분류입니다.");
      return false;
    }
    setLayout(next);
    setError("");
    setNotice(nextNotice);
    return true;
  }

  function addCategory(rawName: string) {
    const ok = update({
      ...layout,
      categories: [...layout.categories, { id: crypto.randomUUID(), name: categoryName(rawName) }],
    });
    return ok;
  }

  function renameCategory(id: string, rawName: string) {
    return update({
      ...layout,
      categories: layout.categories.map((item) =>
        item.id === id ? { ...item, name: categoryName(rawName) } : item,
      ),
    });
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
    if (update({
      ...layout,
      cards: layout.cards.map((card) =>
        card.slug === slug ? { ...card, href: href === defaultUrl ? undefined : href } : card,
      ),
    })) {
      setEditingUrl(null);
    }
  }

  function updateCards(
    slugs: Set<string>,
    updater: (card: ReferenceCardPosition) => ReferenceCardPosition,
    msg?: string,
  ) {
    update(
      {
        ...layout,
        cards: layout.cards.map((card) => (slugs.has(card.slug) ? updater(card) : card)),
      },
      msg ?? "",
    );
  }

  function toggleVisibility(slug: string) {
    updateCards(new Set([slug]), (card) => {
      const nextHidden = !card.hidden;
      const copy = { ...card };
      if (nextHidden) copy.hidden = true;
      else delete copy.hidden;
      return copy;
    });
  }

  function toggleCardBadge(slug: string, badgeKey: string) {
    updateCards(new Set([slug]), (card) => {
      const current = card.badges ?? [];
      const nextBadges = current.includes(badgeKey)
        ? current.filter((b) => b !== badgeKey)
        : [...current, badgeKey];
      const copy = { ...card };
      if (nextBadges.length > 0) copy.badges = nextBadges;
      else delete copy.badges;
      return copy;
    });
  }

  function removeCardBadge(slug: string, badgeKey: string) {
    updateCards(new Set([slug]), (card) => {
      const nextBadges = (card.badges ?? []).filter((b) => b !== badgeKey);
      const copy = { ...card };
      if (nextBadges.length > 0) copy.badges = nextBadges;
      else delete copy.badges;
      return copy;
    });
  }

  // 일괄 적용 핸들러
  async function persistNextLayout(next: ReferenceLayout, successMsg: string) {
    const normalized = parseReferenceLayout(next);
    if (!normalized) {
      setError("서로 다른 카테고리 이름을 50자 이내로 입력해 주세요. 전체와 미분류는 기본 분류입니다.");
      return false;
    }
    if (busy) return false;
    const prev = layout;
    setLayout(normalized);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveReferenceLayout(normalized, revision);
      if (!result.ok) {
        setLayout(prev);
        setError(result.message);
        return false;
      }
      setLayout(normalized);
      setRevision(result.revision);
      setSaved(JSON.stringify(normalized));
      setNotice(successMsg);
      return true;
    } catch {
      setLayout(prev);
      setError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCardCategory(slug: string, nextCategoryId: string) {
    const normalizedId = nextCategoryId || null;
    const current = layout.cards.find((c) => c.slug === slug);
    if (!current || current.categoryId === normalizedId) return;
    const next: ReferenceLayout = {
      ...layout,
      cards: layout.cards.map((item) =>
        item.slug === slug ? { ...item, categoryId: normalizedId } : item,
      ),
    };
    await persistNextLayout(next, "카테고리를 이동하고 저장했습니다.");
  }

  async function applyBulkCategory() {
    if (selectedSlugs.size === 0 || !bulkCategory) return;
    const nextCatId = bulkCategory === "_uncategorized" ? null : bulkCategory;
    const count = selectedSlugs.size;
    const next: ReferenceLayout = {
      ...layout,
      cards: layout.cards.map((card) =>
        selectedSlugs.has(card.slug) ? { ...card, categoryId: nextCatId } : card,
      ),
    };
    const ok = await persistNextLayout(next, `${count}개 카드의 카테고리를 이동하고 저장했습니다.`);
    if (ok) {
      setSelectedSlugs(new Set());
      setBulkCategory("");
    }
  }

  function applyBulkVisibility() {
    if (selectedSlugs.size === 0 || !bulkVisibility) return;
    const hide = bulkVisibility === "hidden";
    updateCards(
      selectedSlugs,
      (card) => {
        const copy = { ...card };
        if (hide) copy.hidden = true;
        else delete copy.hidden;
        return copy;
      },
      `${selectedSlugs.size}개 카드를 ${hide ? "비공개" : "공개"}로 변경했습니다. 저장을 눌러 반영하세요.`,
    );
    setBulkVisibility("");
  }

  function applyBulkGrade() {
    if (selectedSlugs.size === 0 || !bulkGrade) return;
    const nextGradeId = bulkGrade === "_none" ? null : bulkGrade;
    updateCards(
      selectedSlugs,
      (card) => {
        const copy = { ...card };
        if (nextGradeId) copy.requiredGradeId = nextGradeId;
        else delete copy.requiredGradeId;
        return copy;
      },
      `${selectedSlugs.size}개 카드의 접근등급을 변경했습니다. 저장을 눌러 반영하세요.`,
    );
    setBulkGrade("");
  }

  function applyBulkBadges() {
    if (selectedSlugs.size === 0) return;
    const nextBadges = [...bulkBadges];
    updateCards(
      selectedSlugs,
      (card) => {
        const copy = { ...card };
        if (nextBadges.length > 0) copy.badges = nextBadges;
        else delete copy.badges;
        return copy;
      },
      `${selectedSlugs.size}개 카드의 추천 뱃지를 적용했습니다. 저장을 눌러 반영하세요.`,
    );
  }

  async function save() {
    if (busy || !dirty) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const normalized = parseReferenceLayout(layout) ?? layout;
      const result = await saveReferenceLayout(normalized, revision);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setLayout(normalized);
      setRevision(result.revision);
      setSaved(JSON.stringify(normalized));
      setNotice("변경 내용을 저장했습니다.");
    } catch {
      setError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  // 필터 적용
  const filteredCards = useMemo(() => {
    return layout.cards.filter((card) => {
      if (filterCategory) {
        if (filterCategory === "_uncategorized" && card.categoryId !== null) return false;
        if (filterCategory !== "_uncategorized" && card.categoryId !== filterCategory) return false;
      }
      if (filterVisibility === "public" && card.hidden) return false;
      if (filterVisibility === "hidden" && !card.hidden) return false;
      if (filterGrade) {
        if (filterGrade === "_none" && card.requiredGradeId) return false;
        if (filterGrade !== "_none" && card.requiredGradeId !== filterGrade) return false;
      }
      if (filterBadge) {
        const b = card.badges ?? [];
        if (filterBadge === "_none" && b.length > 0) return false;
        if (filterBadge !== "_none" && !b.includes(filterBadge)) return false;
      }
      return true;
    });
  }, [layout.cards, filterCategory, filterVisibility, filterGrade, filterBadge]);

  const countsByCategoryId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of layout.cards) {
      if (c.categoryId) map[c.categoryId] = (map[c.categoryId] ?? 0) + 1;
    }
    return map;
  }, [layout.cards]);

  const isFiltered = Boolean(filterCategory || filterVisibility || filterGrade || filterBadge);

  const visibleGroups = useMemo(() => {
    return layout.categories
      .map((category, index) => ({
        ...category,
        index,
        cards: filteredCards.filter((card) => card.categoryId === category.id),
      }))
      .filter((g) => !isFiltered || g.cards.length > 0 || filterCategory === g.id);
  }, [layout.categories, filteredCards, isFiltered, filterCategory]);

  const unclassifiedCards = useMemo(
    () => filteredCards.filter((card) => card.categoryId === null),
    [filteredCards],
  );

  const allVisibleSelected =
    filteredCards.length > 0 && filteredCards.every((c) => selectedSlugs.has(c.slug));

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const next = new Set(selectedSlugs);
      for (const c of filteredCards) next.delete(c.slug);
      setSelectedSlugs(next);
    } else {
      const next = new Set(selectedSlugs);
      for (const c of filteredCards) next.add(c.slug);
      setSelectedSlugs(next);
    }
  }

  function toggleSelectGroup(cards: ReferenceCardPosition[]) {
    const allIn = cards.length > 0 && cards.every((c) => selectedSlugs.has(c.slug));
    const next = new Set(selectedSlugs);
    for (const c of cards) {
      if (allIn) next.delete(c.slug);
      else next.add(c.slug);
    }
    setSelectedSlugs(next);
  }

  function toggleSelectOne(slug: string) {
    const next = new Set(selectedSlugs);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    setSelectedSlugs(next);
  }

  function renderCards(cards: ReferenceCardPosition[]) {
    if (cards.length === 0) {
      return <p className="px-5 py-4 text-sm text-gray-400">표시할 카드가 없습니다.</p>;
    }
    return (
      <ul className="divide-y divide-white/5">
        {cards.map((card, index) => {
          const site = sitesBySlug.get(card.slug);
          const title = site?.name ?? card.slug;
          const href = card.href ?? site?.href;
          const urlDraft = editingUrl?.slug === card.slug ? editingUrl : null;
          const grade = card.requiredGradeId ? gradeMap.get(card.requiredGradeId) : null;
          const badges = card.badges ?? [];
          const isPremium = badges.includes("premium");
          const isNew = badges.includes("new");
          const isSelected = selectedSlugs.has(card.slug);

          return (
            <li
              key={card.slug}
              className={`px-3 py-3 transition hover:bg-white/[0.025] sm:px-5 ${
                isSelected ? "bg-gold/[0.04]" : ""
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <MoveButtons
                  name={title}
                  index={index}
                  size={cards.length}
                  move={(direction) => {
                    const adjacent = cards[index + direction];
                    if (!adjacent) return;
                    const positions = [...layout.cards];
                    const source = positions.indexOf(card);
                    const target = positions.indexOf(adjacent);
                    positions[source] = adjacent;
                    positions[target] = card;
                    update({ ...layout, cards: positions });
                  }}
                />
                <button
                  type="button"
                  onClick={() => toggleSelectOne(card.slug)}
                  aria-label={`${title} 선택`}
                  aria-pressed={isSelected}
                  className="shrink-0 text-subtext hover:text-gold transition-colors"
                >
                  {isSelected ? (
                    <CheckSquare size={16} className="text-gold" aria-hidden="true" />
                  ) : (
                    <Square size={16} aria-hidden="true" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words text-sm font-semibold text-white">{title}</span>
                    {href && (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={title + " 운영 사이트 (새 탭)"}
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-gold/10 text-gold-light hover:bg-gold/20 focus-visible:outline focus-visible:outline-gold"
                      >
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {href && <span className="break-all text-xs text-gray-400">{href}</span>}
                    {grade && (
                      <span
                        className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium"
                        style={{
                          borderColor: `${grade.color}66`,
                          backgroundColor: `${grade.color}22`,
                          color: "#ffffff",
                        }}
                      >
                        <Lock size={10} aria-hidden="true" />
                        {grade.name}
                      </span>
                    )}
                    {sortBadges(badges).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => removeCardBadge(card.slug, b)}
                        title="클릭하여 뱃지 해제"
                        className="cursor-pointer transition hover:opacity-75"
                      >
                        <Badge variant={b as ReferenceBadgeKey} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* 중앙 일반회원 체험 사이트 접근 허용/차단 버튼 */}
                {(() => {
                  const demoSlug = DEMO_SWITCH_SLUG_BY_REF[card.slug];
                  if (!demoSlug) return null;
                  const sw = publicSwitches[demoSlug];
                  const isOpen = Boolean(sw?.open);
                  const chosenHours = switchHours[demoSlug] ?? PUBLIC_SWITCH_DEFAULT_HOURS;
                  const isSwBusy = switchBusy === demoSlug;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <select
                        className="min-h-8 rounded-lg border border-white/15 bg-dark px-2 text-xs text-gray-200 focus:border-gold focus:outline-none disabled:opacity-40"
                        aria-label={title + " 일반회원 체험 허용 시간"}
                        value={chosenHours}
                        disabled={switchBusy !== null || isOpen}
                        title={isOpen ? "허용 중에는 차단 후 시간을 다시 선택할 수 있습니다" : "허용 시 자동 차단 시간"}
                        onChange={(e) => setSwitchHours((prev) => ({ ...prev, [demoSlug]: Number(e.target.value) }))}
                      >
                        {PUBLIC_SWITCH_HOURS.map((h) => (
                          <option key={h} value={h}>
                            {publicSwitchHoursLabel(h)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={switchBusy !== null}
                        onClick={() => void handleToggleDemoAccess(card.slug, title)}
                        title={
                          isOpen && sw?.expiresAt
                            ? `현재 일반회원 체험 허용 중 (${formatSwitchUntil(sw.expiresAt)} 자동 차단) — 클릭하여 차단`
                            : "현재 일반회원 체험 차단 (권한 회원만) — 클릭하여 허용"
                        }
                        className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition disabled:opacity-40 ${
                          isOpen
                            ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                            : "border-white/15 bg-white/[0.04] text-gray-300 hover:border-gold/50 hover:text-gold-light"
                        }`}
                      >
                        {isOpen ? <Globe size={13} aria-hidden="true" /> : <ShieldOff size={13} aria-hidden="true" />}
                        {isSwBusy
                          ? "변경 중..."
                          : isOpen
                            ? `일반회원 체험 허용${sw?.expiresAt ? ` (~${formatSwitchUntil(sw.expiresAt)})` : ""}`
                            : "일반회원 체험 차단"}
                      </button>
                    </div>
                  );
                })()}

                {/* 우측 카테고리 직접 이동 + 빠른 액션 + 주소 수정 (프로그램 관리·AI Class 관리와 동일 순서·정렬) */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <select
                    className="min-h-8 w-[152px] rounded-lg border border-white/15 bg-dark px-2.5 text-xs text-white focus:border-gold focus:outline-none disabled:opacity-40"
                    aria-label={title + " 카테고리"}
                    value={card.categoryId ?? ""}
                    disabled={busy}
                    onChange={(event) => void handleCardCategory(card.slug, event.target.value)}
                  >
                    <option value="">미분류</option>
                    {layout.categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => toggleVisibility(card.slug)}
                    className={`inline-flex min-h-8 min-w-[66px] items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
                      card.hidden
                        ? "border-white/15 bg-white/5 text-gray-400 hover:border-white/30"
                        : "border-gold/40 bg-gold/15 text-gold-light hover:bg-gold/25"
                    }`}
                  >
                    {card.hidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                    {card.hidden ? "비공개" : "공개"}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCardBadge(card.slug, "premium")}
                    className={`inline-flex min-h-8 min-w-[92px] items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                      isPremium
                        ? "border-amber-400/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                        : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <Gem size={12} aria-hidden="true" />
                    {isPremium ? "프리미엄 해제" : "프리미엄"}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCardBadge(card.slug, "new")}
                    className={`inline-flex min-h-8 min-w-[78px] items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                      isNew
                        ? "border-rose-400/50 bg-rose-400/15 text-rose-200 hover:bg-rose-400/25"
                        : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    {isNew ? "최신 해제" : "최신 등록"}
                  </button>

                  {site && !urlDraft && (
                    <button
                      type="button"
                      className={button}
                      aria-label={title + " 주소 수정"}
                      onClick={() => setEditingUrl({ slug: card.slug, value: href ?? site.href })}
                    >
                      주소 수정
                    </button>
                  )}
                </div>
              </div>

              {site && urlDraft && (
                <form
                  className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    updateUrl(card.slug, urlDraft.value, site.href);
                  }}
                >
                  <input
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    maxLength={2048}
                    aria-label={title + " 운영 사이트 주소"}
                    className={field + " min-w-[12rem] flex-1"}
                    value={urlDraft.value}
                    onChange={(event) =>
                      setEditingUrl({ slug: card.slug, value: event.target.value })
                    }
                  />
                  <button type="submit" className={button}>적용</button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      setEditingUrl(null);
                      setError("");
                    }}
                  >
                    취소
                  </button>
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
      {/* 상단 저장 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <div aria-live="polite" className="text-sm">
          {error ? (
            <p role="alert" className="text-red-300">{error}</p>
          ) : notice ? (
            <p className="text-emerald-300">{notice}</p>
          ) : dirty ? (
            <p className="text-amber-300">저장하지 않은 변경사항이 있습니다.</p>
          ) : (
            <p className="text-gray-400">
              목록 숨김·접근등급 제한은 /references 목록·상세·직접 체험 진입에 서버에서 일관 적용됩니다. (체험 스위치·허용 계정은 기존 정책 유지, 외부 도메인 직접 접속은 외부 사이트 관할)
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={!dirty || busy || editing !== null || editingUrl !== null}
          onClick={save}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gold px-4 text-sm font-semibold text-black hover:bg-gold-light disabled:opacity-40"
        >
          <Save size={16} aria-hidden="true" />
          {busy ? "저장 중..." : "변경사항 저장"}
        </button>
      </div>

      {/* 1. 상단 소개 문구 (기존 기능 100% 유지) */}
      <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <h2 className="text-base font-semibold text-white">1. 상단 소개 문구</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="text-gray-300">배지 문구</span>
            <input
              type="text"
              value={layout.heroBadge ?? DEFAULT_REFERENCE_HERO.heroBadge}
              onChange={(event) => {
                setLayout((prev) => ({ ...prev, heroBadge: event.target.value }));
                setError("");
                setNotice("");
              }}
              maxLength={80}
              className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-gold/50 focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-gray-300">제목</span>
            <input
              type="text"
              value={layout.heroTitle ?? DEFAULT_REFERENCE_HERO.heroTitle}
              onChange={(event) => {
                setLayout((prev) => ({ ...prev, heroTitle: event.target.value }));
                setError("");
                setNotice("");
              }}
              maxLength={140}
              className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-gold/50 focus:outline-none"
            />
          </label>
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="text-gray-300">설명</span>
          <textarea
            rows={2}
            value={layout.heroDescription ?? DEFAULT_REFERENCE_HERO.heroDescription}
            onChange={(event) => {
              setLayout((prev) => ({ ...prev, heroDescription: event.target.value }));
              setError("");
              setNotice("");
            }}
            maxLength={400}
            className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-gold/50 focus:outline-none"
          />
        </label>
      </section>

      {/* 2. 상단 4종 필터 바 + 카테고리 관리 (메인 프로그램 관리 동일) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="카테고리 필터"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className={selectClass}
          >
            <option value="">전체 카테고리</option>
            {layout.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
            <option value="_uncategorized">미분류</option>
          </select>

          <select
            aria-label="공개유무 필터"
            value={filterVisibility}
            onChange={(e) => setFilterVisibility(e.target.value as "" | "public" | "hidden")}
            className={selectClass}
          >
            <option value="">공개유무</option>
            <option value="public">공개</option>
            <option value="hidden">비공개</option>
          </select>

          <select
            aria-label="접근등급 필터"
            value={filterGrade}
            onChange={(e) => setFilterGrade(e.target.value)}
            className={selectClass}
          >
            <option value="">전체 접근등급</option>
            <option value="_none">등급 미지정</option>
            {grades.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>

          <select
            aria-label="추천뱃지 필터"
            value={filterBadge}
            onChange={(e) => setFilterBadge(e.target.value)}
            className={selectClass}
          >
            <option value="">전체 추천뱃지</option>
            <option value="_none">뱃지 없음</option>
            {AVAILABLE_BADGES.map((b) => (
              <option key={b.key} value={b.key}>
                {b.emoji} {b.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-gray-400">
            {filteredCards.length}개 표시 중 (전체 {layout.cards.length}개)
          </span>
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gold px-3.5 text-xs font-bold text-black hover:bg-gold-light"
          >
            <FolderCog size={15} aria-hidden="true" />
            카테고리 관리
          </button>
        </div>
      </div>

      {/* 3. 일괄 툴바 (메인 프로그램 관리 동일) */}
      <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#14141a] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={toggleSelectAllVisible}
            aria-pressed={allVisibleSelected}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-subtext hover:text-white transition-colors shrink-0"
          >
            {allVisibleSelected ? (
              <CheckSquare size={16} className="text-gold" aria-hidden="true" />
            ) : (
              <Square size={16} aria-hidden="true" />
            )}
            <span>현재 목록 전체 선택</span>
          </button>
          <span className="font-semibold text-gold-light">{selectedSlugs.size}개 선택됨</span>

          <div className="h-4 w-px bg-white/10" />

          <div className="flex items-center gap-1.5">
            <select
              aria-label="일괄 카테고리 변경"
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              disabled={selectedSlugs.size === 0}
              className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white disabled:opacity-40"
            >
              <option value="">카테고리 변경...</option>
              {layout.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
              <option value="_uncategorized">미분류</option>
            </select>
            <button
              type="button"
              onClick={applyBulkCategory}
              disabled={selectedSlugs.size === 0 || !bulkCategory}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white hover:border-gold/50 disabled:opacity-40"
            >
              적용
            </button>
          </div>

          <div className="h-4 w-px bg-white/10" />

          <div className="flex items-center gap-1.5">
            <select
              aria-label="일괄 공개유무 변경"
              value={bulkVisibility}
              onChange={(e) => setBulkVisibility(e.target.value)}
              disabled={selectedSlugs.size === 0}
              className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white disabled:opacity-40"
            >
              <option value="">공개유무 변경...</option>
              <option value="public">공개</option>
              <option value="hidden">비공개</option>
            </select>
            <button
              type="button"
              onClick={applyBulkVisibility}
              disabled={selectedSlugs.size === 0 || !bulkVisibility}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white hover:border-gold/50 disabled:opacity-40"
            >
              적용
            </button>
          </div>

          <div className="h-4 w-px bg-white/10" />

          <div className="flex items-center gap-1.5">
            <select
              aria-label="일괄 접근등급 변경"
              value={bulkGrade}
              onChange={(e) => setBulkGrade(e.target.value)}
              disabled={selectedSlugs.size === 0}
              className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white disabled:opacity-40"
            >
              <option value="">접근등급 변경...</option>
              <option value="_none">등급 제한 없음</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={applyBulkGrade}
              disabled={selectedSlugs.size === 0 || !bulkGrade}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white hover:border-gold/50 disabled:opacity-40"
            >
              적용
            </button>
          </div>
        </div>

        {/* 추천 뱃지 복수 선택 줄 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-medium text-gold-light">추천 뱃지(복수 선택)</span>
            {AVAILABLE_BADGES.map((b) => {
              const checked = bulkBadges.includes(b.key);
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-pressed={checked}
                  onClick={() =>
                    setBulkBadges((prev) =>
                      prev.includes(b.key) ? prev.filter((k) => k !== b.key) : [...prev, b.key],
                    )
                  }
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 transition ${
                    checked
                      ? "border-gold/50 bg-gold/10 text-white"
                      : "border-white/10 bg-black/30 text-gray-300 hover:border-white/25"
                  }`}
                >
                  {checked ? (
                    <CheckSquare size={14} className="text-gold shrink-0" aria-hidden="true" />
                  ) : (
                    <Square size={14} className="text-subtext shrink-0" aria-hidden="true" />
                  )}
                  <span>{b.emoji} {b.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={applyBulkBadges}
              disabled={selectedSlugs.size === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-gold/40 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-light hover:bg-gold/25 disabled:opacity-40"
            >
              <Check size={12} aria-hidden="true" />
              적용
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedSlugs(new Set());
              setBulkBadges([]);
            }}
            disabled={selectedSlugs.size === 0 && bulkBadges.length === 0}
            className="text-xs text-gray-400 hover:text-white disabled:opacity-30"
          >
            선택 해제
          </button>
        </div>
      </div>

      {/* 기존 빠른 카테고리 등록 폼 (유지) */}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (addCategory(name)) setName("");
        }}
      >
        <input
          aria-label="새 카테고리 이름"
          placeholder="새 카테고리 이름"
          className={field + " w-full sm:w-64"}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={50}
          required
        />
        <button type="submit" className={button + " min-h-10 px-3 text-sm"} disabled={!name.trim()}>
          <Plus size={16} aria-hidden="true" />
          카테고리 등록
        </button>
      </form>

      {/* 카테고리별 그룹 목록 */}
      {visibleGroups.map((category) => {
        const groupAllSelected =
          category.cards.length > 0 && category.cards.every((c) => selectedSlugs.has(c.slug));
        return (
          <section
            key={category.id}
            aria-labelledby={"reference-category-" + category.id}
            className="overflow-hidden rounded-2xl border border-white/10 bg-surface"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/20 bg-gold/5 px-3 py-2 sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  disabled={category.cards.length === 0}
                  onClick={() => toggleSelectGroup(category.cards)}
                  aria-label={`${category.name} 전체 선택`}
                  aria-pressed={groupAllSelected}
                  title="그룹 전체 선택/해제"
                  className="shrink-0 text-subtext hover:text-gold transition-colors disabled:opacity-30"
                >
                  {groupAllSelected ? (
                    <CheckSquare size={18} className="text-gold" aria-hidden="true" />
                  ) : (
                    <Square size={18} aria-hidden="true" />
                  )}
                </button>
                <span aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-gold/60" />
                <h2
                  id={"reference-category-" + category.id}
                  className="min-w-0 break-words font-bold text-white"
                >
                  {category.name}
                </h2>
                <span className="shrink-0 rounded-full bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold-light">
                  {category.cards.length}개
                </span>
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {editing?.id !== category.id && (
                  <>
                    <button
                      type="button"
                      className={button}
                      aria-label={category.name + " 수정"}
                      onClick={() => setEditing({ id: category.id, name: category.name })}
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      className={button}
                      aria-label={category.name + " 삭제"}
                      onClick={() => removeCategory(category.id)}
                    >
                      삭제
                    </button>
                  </>
                )}
                <MoveButtons
                  name={category.name}
                  index={category.index}
                  size={layout.categories.length}
                  move={(direction) =>
                    update({
                      ...layout,
                      categories: moveItem(layout.categories, category.index, direction),
                    })
                  }
                />
              </div>
            </header>

            {editing?.id === category.id && (
              <form
                className="flex flex-wrap gap-2 border-b border-white/10 px-3 py-3 sm:px-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (renameCategory(category.id, editing.name)) setEditing(null);
                }}
              >
                <input
                  aria-label="카테고리 이름 수정"
                  className={field + " flex-1"}
                  value={editing.name}
                  onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                  maxLength={50}
                  required
                />
                <button type="submit" className={button} disabled={!editing.name.trim()}>
                  적용
                </button>
                <button type="button" className={button} onClick={() => setEditing(null)}>
                  취소
                </button>
              </form>
            )}
            {renderCards(category.cards)}
          </section>
        );
      })}

      {unclassifiedCards.length > 0 && (
        <section
          aria-labelledby="reference-category-uncategorized"
          className="overflow-hidden rounded-2xl border border-white/10 bg-surface"
        >
          <header className="flex items-center gap-3 border-b border-gold/20 bg-gold/5 px-3 py-3.5 sm:px-5">
            <button
              type="button"
              onClick={() => toggleSelectGroup(unclassifiedCards)}
              aria-label="미분류 전체 선택"
              aria-pressed={unclassifiedCards.every((c) => selectedSlugs.has(c.slug))}
              title="그룹 전체 선택/해제"
              className="shrink-0 text-subtext hover:text-gold transition-colors"
            >
              {unclassifiedCards.every((c) => selectedSlugs.has(c.slug)) ? (
                <CheckSquare size={18} className="text-gold" aria-hidden="true" />
              ) : (
                <Square size={18} aria-hidden="true" />
              )}
            </button>
            <span aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-gold/60" />
            <h2 id="reference-category-uncategorized" className="font-bold text-white">
              미분류
            </h2>
            <span className="rounded-full bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold-light">
              {unclassifiedCards.length}개
            </span>
          </header>
          {renderCards(unclassifiedCards)}
        </section>
      )}

      {isFiltered && visibleGroups.length === 0 && unclassifiedCards.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-surface px-5 py-10 text-center text-sm text-gray-400">
          선택한 필터 조건에 맞는 레퍼런스 사이트가 없습니다.
        </div>
      )}

      {/* 하단 저장 바 (기존 유지) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div aria-live="polite" className="text-sm">
          {error ? (
            <p role="alert" className="text-red-300">{error}</p>
          ) : (
            <p className="text-gray-300">
              {notice || (dirty ? "저장하지 않은 변경이 있습니다." : "")}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={!dirty || busy || editing !== null || editingUrl !== null}
          onClick={save}
          className="min-h-10 rounded-lg bg-gold px-4 text-sm font-bold text-black hover:bg-gold-light disabled:opacity-40"
        >
          {busy ? "저장 중" : "변경 내용 저장"}
        </button>
      </div>

      <ReferenceCategoryModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        categories={layout.categories}
        countsByCategoryId={countsByCategoryId}
        busy={busy}
        onAdd={addCategory}
        onRename={renameCategory}
        onDelete={removeCategory}
        onMove={(idx, dir) =>
          update({ ...layout, categories: moveItem(layout.categories, idx, dir) })
        }
      />
    </fieldset>
  );
}
