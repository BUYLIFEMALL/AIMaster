"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, Pencil, X, Check, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import GoldButton from "@/components/ui/GoldButton";
import RichTextEditor from "@/components/ui/RichTextEditor";
import type { Program, Category, MemberGrade } from "@/types/database.types";
import DetailSectionsEditor, { toEditable } from "@/components/admin/DetailSectionsEditor";
import { groupCategoriesBySection, type CategorySectionKey } from "@/components/admin/categorySections";
import { toDetailSectionsValue } from "@/lib/programs/detailSections";
import { updateDedicatedProgramCategory } from "@/app/admin/programs/[id]/edit/actions";
import { applyCategoryLoadResult } from "@/lib/admin/programReturnPath";

const DEDICATED_SLUGS = new Set(["class", "reference"]);

interface PricingPlanInput {
  id?: string;
  name: string;
  billing_type: string;
  price: string;
  original_price: string;
  is_active: boolean;
  sort_order: number;
}

interface ProgramFormProps {
  program?: Program & { pricing_plans?: PricingPlanInput[] };
  dedicatedScope?: "program" | "class" | "reference";
  dedicatedCategories?: { id: string; name: string }[];
  initialDedicatedCategoryId?: string;
}

// 실제 뱃지 색상(components/ui/Badge.tsx)과 동일하게 맞춰서, 편집 화면에서도
// 어떤 색으로 노출되는지 미리 볼 수 있게 한다.
const BADGE_OPTIONS: {
  value: Program["badges"][number];
  label: string;
  selectedClassName: string;
  idleClassName: string;
}[] = [
  {
    value: "free",
    label: "✨ FREE",
    selectedClassName: "bg-green-500 text-black border-green-500",
    idleClassName: "bg-white/5 text-green-400 border-green-500/40 hover:bg-white/10",
  },
  {
    value: "new",
    label: "🔥 NEW",
    selectedClassName: "bg-red-500 text-black border-red-500",
    idleClassName: "bg-white/5 text-red-400 border-red-500/40 hover:bg-white/10",
  },
  {
    value: "best",
    label: "👑 BEST",
    selectedClassName: "bg-gold text-black border-gold",
    idleClassName: "bg-white/5 text-[#f5c842] border-[#f5c842]/40 hover:bg-white/10",
  },
  {
    value: "sale",
    label: "🏷️ SALE",
    selectedClassName: "bg-orange-500 text-black border-orange-500",
    idleClassName: "bg-white/5 text-orange-400 border-orange-500/40 hover:bg-white/10",
  },
  {
    value: "recommended",
    label: "⭐ 추천",
    selectedClassName: "bg-violet-500 text-white border-violet-500",
    idleClassName: "bg-white/5 text-violet-300 border-violet-500/40 hover:bg-white/10",
  },
  {
    value: "premium",
    label: "💎 프리미엄",
    selectedClassName: "bg-amber-400 text-black border-amber-400",
    idleClassName: "bg-white/5 text-amber-300 border-amber-400/40 hover:bg-white/10",
  },
  {
    value: "coming",
    label: "🛠️ 작업중",
    selectedClassName: "bg-neutral-500 text-black border-neutral-500",
    idleClassName: "bg-white/5 text-neutral-400 border-neutral-500/40 hover:bg-white/10",
  },
];

const BILLING_OPTIONS = [
  { value: "monthly", label: "1개월" },
  { value: "bimonthly", label: "2개월" },
  { value: "quarterly", label: "3개월" },
  { value: "biannual", label: "6개월" },
  { value: "annual", label: "12개월" },
  { value: "lifetime", label: "평생" },
];

// 새 프로그램을 등록할 때마다 매번 플랜을 처음부터 입력하는 게 번거롭다는 피드백으로
// 추가한 기본값 — 등록 화면에 미리 채워두고, 필요하면 그 자리에서 바로 수정/삭제해서
// 쓴다. 2026-09-07부터 1/2/3개월(1만/2만/3만원) 3단계 구성을 기본값으로 채택했다
// (kakao-auto-posting 등록 시 사용자가 이 구성을 요청해 전체 기본값으로 반영함).
const DEFAULT_PLANS: PricingPlanInput[] = [
  { name: "1개월", billing_type: "monthly", price: "10000", original_price: "10000", is_active: true, sort_order: 0 },
  { name: "2개월", billing_type: "bimonthly", price: "20000", original_price: "20000", is_active: true, sort_order: 1 },
  { name: "3개월", billing_type: "quarterly", price: "30000", original_price: "30000", is_active: true, sort_order: 2 },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <h2 className="text-base font-bold text-white whitespace-nowrap">{children}</h2>
      <div className="flex-1 h-px bg-white/10" />
    </div>
  );
}

function FieldRow({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_1fr] md:items-start md:gap-4 py-3 border-b border-white/5">
      <label className="text-sm text-subtext md:pt-2.5 flex items-center gap-1">
        {label}
        {required && <span className="text-gold text-xs">*</span>}
      </label>
      <div>{children}</div>
    </div>
  );
}

export default function ProgramForm({
  program,
  dedicatedScope = "program",
  dedicatedCategories = [],
  initialDedicatedCategoryId = "",
}: ProgramFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const isEdit = !!program;
  const [dedicatedCategoryId, setDedicatedCategoryId] = useState(initialDedicatedCategoryId);
  // 저장·취소 뒤 돌아갈 목록 — 들어온 메뉴(프로그램·AI Class·레퍼런스)와 같게.
  const cancelPath =
    dedicatedScope === "class"
      ? "/admin/class"
      : dedicatedScope === "reference"
        ? "/admin/references"
        : "/admin/programs";

  const [categories, setCategories] = useState<Category[]>([]);
  const [grades, setGrades] = useState<MemberGrade[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [newCategoryInputs, setNewCategoryInputs] = useState<
    Record<CategorySectionKey, { name: string; slug: string }>
  >({
    program: { name: "", slug: "" },
    class: { name: "", slug: "" },
    reference: { name: "", slug: "" },
  });
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");
  const [editCategorySlug, setEditCategorySlug] = useState("");

  const [name, setName] = useState(program?.name ?? "");
  const [slug, setSlug] = useState(program?.slug ?? "");
  const [categoryId, setCategoryId] = useState(program?.category_id ?? "");
  const [requiredGradeId, setRequiredGradeId] = useState(program?.required_grade_id ?? "");
  const [shortDesc, setShortDesc] = useState(program?.short_desc ?? "");
  const [description, setDescription] = useState(program?.description ?? "");
  const [detailSections, setDetailSections] = useState(toEditable(program?.detail_sections));
  const [thumbnailUrl, setThumbnailUrl] = useState(program?.thumbnail_url ?? "");
  const [badges, setBadges] = useState<Set<Program["badges"][number]>>(new Set(program?.badges ?? []));
  const [videoUrl, setVideoUrl] = useState(program?.video_url ?? "");
  const [appUrl, setAppUrl] = useState(program?.app_url ?? "");
  const [isActive, setIsActive] = useState(program?.is_active ?? true);
  const [sortOrder, setSortOrder] = useState(String(program?.sort_order ?? 0));
  const [version, setVersion] = useState(program?.version ?? "v1.01");
  const [affiliateRate, setAffiliateRate] = useState("10");

  const [plans, setPlans] = useState<PricingPlanInput[]>(
    program?.pricing_plans && program.pricing_plans.length > 0
      ? program.pricing_plans.map((p) => ({
          ...p,
          price: String(p.price),
          original_price: String(p.original_price ?? ""),
        }))
      : DEFAULT_PLANS
  );

  // 카테고리 조회 요청 번호 — 처음 조회와 재조회(추가·수정·삭제 뒤)가 함께 쓴다.
  const categoriesReqIdRef = useRef(0);

  // 처음 조회와 재조회의 단일 경로.
  // 실패하거나 data가 없으면 마지막으로 성공한 목록을 유지하고,
  // 겹친 요청 중 늦게 도착한 오래된 응답은 무시한다(applyCategoryLoadResult).
  const refreshCategories = async () => {
    const requestId = ++categoriesReqIdRef.current;
    const { data, error } = await supabase.from("categories").select("*").order("sort_order");
    setCategories(
      (prev) =>
        applyCategoryLoadResult(
          { categories: prev, loaded: true },
          { requestId, latestRequestId: categoriesReqIdRef.current, data, error }
        ).categories
    );
  };

  useEffect(() => {
    void refreshCategories();
    supabase.from("member_grades").select("*").order("sort_order").then(({ data }) => {
      setGrades(data ?? []);
      // 새 프로그램 등록 시 기본값은 "전체 공개"가 아니라 가장 낮은 등급("일반")으로 시작한다.
      // 등록 후에는 이 화면에서 언제든 다른 등급/전체 공개로 바꿀 수 있다.
      if (!isEdit) {
        const basicGrade = (data ?? []).find((g) => g.slug === "basic") ?? (data ?? [])[0];
        if (basicGrade) setRequiredGradeId(basicGrade.id);
      }
    });
    if (isEdit && program?.id) {
      supabase.from("affiliate_rates").select("rate").eq("program_id", program.id).single()
        .then(({ data }) => { if (data) setAffiliateRate(String(data.rate)); });
    }
  }, []);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEdit) {
      setSlug(val.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-"));
    }
  };

  const slugify = (val: string) =>
    val.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");

  const handleAddCategory = async (sectionKey: CategorySectionKey, parentId: string | null) => {
    setCategoryError("");
    const input = newCategoryInputs[sectionKey];
    const name = input.name.trim();
    const slug = input.slug.trim() || slugify(name);
    if (!name || !slug) { setCategoryError("카테고리명과 슬러그를 입력해주세요."); return; }

    const nextSortOrder = categories.length > 0 ? Math.max(...categories.map((c) => c.sort_order)) + 1 : 1;
    const { data, error: e } = await supabase
      .from("categories")
      .insert({ name, slug, sort_order: nextSortOrder, parent_id: parentId })
      .select("id")
      .single();
    if (e) { setCategoryError(e.message); return; }

    setNewCategoryInputs((prev) => ({ ...prev, [sectionKey]: { name: "", slug: "" } }));
    await refreshCategories();
    if (data?.id) setCategoryId(data.id);
  };

  const startEditCategory = (cat: Category) => {
    setEditingCategoryId(cat.id);
    setEditCategoryName(cat.name);
    setEditCategorySlug(cat.slug);
    setCategoryError("");
  };

  const handleSaveCategory = async (id: string) => {
    setCategoryError("");
    const name = editCategoryName.trim();
    const slug = editCategorySlug.trim();
    if (!name || !slug) { setCategoryError("카테고리명과 슬러그를 입력해주세요."); return; }

    const { error: e } = await supabase.from("categories").update({ name, slug }).eq("id", id);
    if (e) { setCategoryError(e.message); return; }

    setEditingCategoryId(null);
    await refreshCategories();
  };

  const handleDeleteCategory = async (id: string) => {
    setCategoryError("");
    const { error: e } = await supabase.from("categories").delete().eq("id", id);
    if (e) { setCategoryError("이 카테고리를 사용 중인 프로그램이 있으면 삭제할 수 없습니다. 먼저 해당 프로그램의 카테고리를 변경해주세요."); return; }

    if (categoryId === id) setCategoryId("");
    await refreshCategories();
  };

  const addPlan = () => {
    setPlans([...plans, { name: "", billing_type: "monthly", price: "", original_price: "", is_active: true, sort_order: plans.length }]);
  };

  const removePlan = (i: number) => setPlans(plans.filter((_, idx) => idx !== i));

  const toggleBadge = (value: Program["badges"][number]) => {
    setBadges((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      // 프리미엄은 FREE 와 함께 쓸 수 없다(FREE 면 누구나 열리므로 DB 도 자동으로 FREE 를 뗀다).
      if (value === "premium" && next.has("premium")) next.delete("free");
      if (value === "free" && next.has("free")) next.delete("premium");
      return next;
    });
  };

  const updatePlan = (i: number, field: keyof PricingPlanInput, value: string | boolean | number) => {
    setPlans(plans.map((p, idx) => (idx === i ? { ...p, [field]: value } : p)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    if (!name || !slug) { setError("프로그램명과 슬러그는 필수입니다."); setLoading(false); return; }
    if (!/^v\d+\.\d{2}$/.test(version)) { setError("버전은 v1.01처럼 'v숫자.두자리숫자' 형식으로 입력해주세요."); setLoading(false); return; }

    try {
      const programData = {
        name, slug,
        category_id: categoryId || null,
        required_grade_id: requiredGradeId || null,
        short_desc: shortDesc || null,
        description: description || null,
        detail_sections: toDetailSectionsValue(detailSections),
        thumbnail_url: thumbnailUrl || null,
        badges: [...badges],
        video_url: videoUrl || null,
        app_url: appUrl || null,
        is_active: isActive,
        sort_order: parseInt(sortOrder) || 0,
        version,
      };

      let programId = program?.id;

      if (isEdit && programId) {
        const { data: saved, error: e } = await supabase.from("programs").update(programData).eq("id", programId).select("id");
        if (e) throw e;
        // 권한 규칙에 막히면 오류 없이 0건만 바뀐다(2026-11-03) — 저장된 것처럼 넘어가지 않게 한다.
        if (!saved?.length) throw new Error("저장되지 않았습니다. 관리자 계정으로 다시 로그인한 뒤 다시 시도해 주세요.");
      } else {
        const { data, error: e } = await supabase.from("programs").insert(programData).select("id").single();
        if (e) throw e;
        programId = data.id;
      }

      if (programId) {
        // 예전엔 매번 전체 삭제 후 재삽입했는데, 이미 결제(subscriptions)된 플랜은 FK
        // 제약(ON DELETE NO ACTION) 때문에 삭제가 통째로 실패하면서도 에러를 확인하지
        // 않아 무시되고, 그 뒤 insert만 계속 쌓여 저장할 때마다 플랜이 중복되는 버그가
        // 있었다(2026-08-21, ai-auto-blog에서 28개까지 쌓인 것을 발견해 수정). 이제
        // 기존 id가 있으면 update, 없으면 insert, 폼에서 빠진 기존 항목만 delete하는
        // 방식으로 바꿔서 이미 결제 이력이 있는 플랜은 건드리지 않는다.
        const existingIds = new Set((program?.pricing_plans ?? []).map((p) => p.id).filter(Boolean));
        const currentIds = new Set(plans.map((p) => p.id).filter(Boolean));
        const idsToDelete = [...existingIds].filter((id) => !currentIds.has(id));

        if (idsToDelete.length > 0) {
          const { error: de } = await supabase.from("pricing_plans").delete().in("id", idsToDelete as string[]);
          if (de) {
            throw new Error(
              `일부 플랜은 이미 결제(구독) 이력이 있어 삭제할 수 없습니다. 삭제 대신 "비활성화"를 사용해주세요. (${de.message})`
            );
          }
        }

        for (const [i, p] of plans.entries()) {
          const payload = {
            program_id: programId!,
            name: p.name || BILLING_OPTIONS.find((b) => b.value === p.billing_type)?.label || p.billing_type,
            billing_type: p.billing_type,
            price: parseInt(p.price) || 0,
            original_price: p.original_price ? parseInt(p.original_price) : null,
            is_active: p.is_active,
            sort_order: i,
          };
          if (p.id) {
            const { data: savedPlan, error: ue } = await supabase.from("pricing_plans").update(payload).eq("id", p.id).select("id");
            if (ue) throw ue;
            if (!savedPlan?.length) throw new Error("요금제가 저장되지 않았습니다. 관리자 계정으로 다시 로그인해 주세요.");
          } else {
            const { error: ie } = await supabase.from("pricing_plans").insert(payload);
            if (ie) throw ie;
          }
        }
      }

      if (programId) {
        const { error: ae } = await supabase.from("affiliate_rates").upsert({ program_id: programId, rate: parseFloat(affiliateRate) || 10 });
        if (ae) throw ae;
      }

      if (dedicatedScope === "class" || dedicatedScope === "reference") {
        const res = await updateDedicatedProgramCategory(dedicatedScope, slug, dedicatedCategoryId || null);
        if (!res.ok) throw new Error(res.message || "카테고리 저장 중 오류가 발생했습니다.");
      }

      const nextPath = cancelPath;
      router.push(nextPath);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "저장 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="max-w-3xl space-y-8">

        {/* ── 기본 정보 ── */}
        <div className="glass-card rounded-2xl p-6">
          <SectionTitle>기본 정보</SectionTitle>
          <div>
            <FieldRow label="프로그램명" required>
              <input type="text" value={name} onChange={(e) => handleNameChange(e.target.value)}
                className="input-dark w-full" placeholder="예: SNS 자동화 마스터" required />
            </FieldRow>
            <FieldRow label="슬러그 (URL)" required>
              <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)}
                className="input-dark w-full" placeholder="예: sns-automation-master" required />
              <p className="text-xs text-subtext mt-1">/programs/<span className="text-gold">{slug || "slug"}</span></p>
            </FieldRow>
            <FieldRow
              label={
                dedicatedScope === "class"
                  ? "AI Class 카테고리"
                  : dedicatedScope === "reference"
                    ? "레퍼런스 카테고리"
                    : "카테고리"
              }
            >
              {dedicatedScope === "class" || dedicatedScope === "reference" ? (
                <div className="space-y-1.5">
                  <select
                    value={dedicatedCategoryId}
                    onChange={(e) => setDedicatedCategoryId(e.target.value)}
                    className="input-dark w-full"
                  >
                    <option value="">미분류</option>
                    {dedicatedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-subtext">
                    {dedicatedScope === "class"
                      ? "AI Class 전용 카테고리만 표시됩니다. 카테고리 추가·순서 변경은 AI Class 관리에서 할 수 있습니다."
                      : "레퍼런스 전용 카테고리만 표시됩니다. 카테고리 추가·순서 변경은 레퍼런스 관리에서 할 수 있습니다."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input-dark w-full">
                      <option value="">카테고리 선택</option>
                      {categories
                        .filter((c) => !c.parent_id && !DEDICATED_SLUGS.has((c.slug || "").trim().toLowerCase()))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowCategoryManager(!showCategoryManager)}
                      className="shrink-0 flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2.5 text-xs text-subtext hover:text-white hover:bg-white/5 transition-colors"
                    >
                      <Settings size={14} /> 카테고리 관리
                    </button>
                  </div>

              {showCategoryManager && (
                <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-4 space-y-4">
                  <p className="text-[11px] text-subtext">
                    AI Class와 레퍼런스 카테고리는 좌측 전용 관리 메뉴(AI Class 관리 · 레퍼런스 관리)에서 따로 관리됩니다.
                  </p>
                  {groupCategoriesBySection(categories)
                    .filter((section) => section.key === "program")
                    .map((section) => {
                    const input = newCategoryInputs[section.key];
                    const canAddInSection = section.key === "program" || section.parentId !== null;
                    return (
                      <div key={section.key} className="rounded-lg border border-white/10 bg-black/20 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold tracking-wide ${section.accentClass}`}>
                              {section.label}
                            </span>
                            <span className="text-[11px] text-subtext">{section.description}</span>
                          </div>
                          <span className="text-[11px] text-subtext">{section.items.length}개</span>
                        </div>

                        <div className="space-y-1.5">
                          {section.items.length === 0 ? (
                            <p className="text-xs text-subtext py-1">등록된 카테고리가 없습니다.</p>
                          ) : (
                            section.items.map((cat) => (
                              <div key={cat.id} className="flex items-center gap-2">
                                {editingCategoryId === cat.id ? (
                                  <>
                                    <input
                                      type="text"
                                      value={editCategoryName}
                                      onChange={(e) => setEditCategoryName(e.target.value)}
                                      className="input-dark flex-1 text-sm"
                                      placeholder="카테고리명"
                                    />
                                    <input
                                      type="text"
                                      value={editCategorySlug}
                                      onChange={(e) => setEditCategorySlug(e.target.value)}
                                      className="input-dark flex-1 text-sm"
                                      placeholder="슬러그"
                                    />
                                    <button type="button" onClick={() => handleSaveCategory(cat.id)}
                                      className="shrink-0 p-1.5 rounded hover:bg-white/10 text-gold">
                                      <Check size={14} />
                                    </button>
                                    <button type="button" onClick={() => setEditingCategoryId(null)}
                                      className="shrink-0 p-1.5 rounded hover:bg-white/10 text-subtext">
                                      <X size={14} />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <span className={`flex-1 text-sm ${cat.parent_id ? "pl-3 text-white/90" : "text-white font-medium"}`}>
                                      {cat.parent_id ? `└ ${cat.name}` : cat.name}
                                    </span>
                                    <span className="text-xs text-subtext">{cat.slug}</span>
                                    <button type="button" onClick={() => startEditCategory(cat)}
                                      className="shrink-0 p-1.5 rounded hover:bg-white/10 text-subtext hover:text-white">
                                      <Pencil size={14} />
                                    </button>
                                    <button type="button" onClick={() => handleDeleteCategory(cat.id)}
                                      className="shrink-0 p-1.5 rounded hover:bg-red-500/10 text-red-400 hover:text-red-300">
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            ))
                          )}
                        </div>

                        {canAddInSection && (
                          <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                            <input
                              type="text"
                              value={input.name}
                              onChange={(e) =>
                                setNewCategoryInputs((prev) => ({
                                  ...prev,
                                  [section.key]: { ...prev[section.key], name: e.target.value },
                                }))
                              }
                              className="input-dark flex-1 text-sm"
                              placeholder={`${section.label} 새 카테고리명`}
                            />
                            <input
                              type="text"
                              value={input.slug}
                              onChange={(e) =>
                                setNewCategoryInputs((prev) => ({
                                  ...prev,
                                  [section.key]: { ...prev[section.key], slug: e.target.value },
                                }))
                              }
                              className="input-dark flex-1 text-sm"
                              placeholder="슬러그 (비우면 자동 생성)"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddCategory(section.key, section.parentId)}
                              className="shrink-0 flex items-center gap-1 rounded-lg bg-gold/10 text-gold px-3 py-2 text-xs font-medium hover:bg-gold/20"
                            >
                              <Plus size={14} /> 추가
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {categoryError && <p className="text-xs text-red-400">{categoryError}</p>}
                </div>
              )}
                </>
              )}
            </FieldRow>
            <FieldRow label="접근가능 등급">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRequiredGradeId("")}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                    requiredGradeId === ""
                      ? "bg-gold text-black border-gold"
                      : "bg-white/5 text-subtext border-white/10 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  전체 공개 (등급 제한 없음)
                </button>
                {grades.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setRequiredGradeId(g.id)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                      requiredGradeId === g.id
                        ? "bg-gold text-black border-gold"
                        : "bg-white/5 text-subtext border-white/10 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
              <p className="text-xs text-subtext mt-2">
                선택한 등급 이상의 회원만 접근 가능합니다. &lsquo;일반&rsquo;을 선택하면 회원가입만 한
                모든 사용자(무료)가 접근 가능하고, &lsquo;실버/골드/VIP&rsquo;를 선택하면 해당 등급
                이상인 사용자만 접근 가능합니다.
              </p>
            </FieldRow>
            <FieldRow label="한줄 설명">
              <input type="text" value={shortDesc} onChange={(e) => setShortDesc(e.target.value)}
                className="input-dark w-full" placeholder="프로그램을 한 문장으로 소개하세요" />
            </FieldRow>
            <FieldRow label="공개 여부">
              <div className="flex items-center gap-3 pt-2">
                <button type="button" onClick={() => setIsActive(!isActive)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${isActive ? "bg-gold" : "bg-white/20"}`}>
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${isActive ? "translate-x-5" : ""}`} />
                </button>
                <span className="text-sm text-white">{isActive ? "공개" : "비공개"}</span>
              </div>
            </FieldRow>
            <FieldRow label="정렬 순서">
              <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}
                className="input-dark w-32" placeholder="0" />
            </FieldRow>
            <FieldRow label="버전">
              <input value={version} onChange={(e) => setVersion(e.target.value.trim())}
                className="input-dark w-32" placeholder="v1.01" />
              <p className="text-xs text-subtext mt-1">수정할 때마다 v1.01 → v1.02, 큰 변경은 v2.01 (프로그램 코드의 lib/version.ts와 같은 값)</p>
            </FieldRow>
          </div>
        </div>

        {/* ── 실행형 프로그램 (platform-hub) ── */}
        <div className="glass-card rounded-2xl p-6">
          <SectionTitle>실행형 프로그램 (선택)</SectionTitle>
          <p className="text-xs text-subtext mb-4">
            threads처럼 실제로 배포된 AI 웹앱이 있는 프로그램이면 실행 URL을 입력하세요.
            대시보드의 구독 카드에 &quot;실행하기&quot; 버튼이 표시됩니다. 비워두면 일반 판매 프로그램으로 동작합니다.
          </p>
          <FieldRow label="앱 실행 URL">
            <input type="url" value={appUrl} onChange={(e) => setAppUrl(e.target.value)}
              className="input-dark w-full" placeholder="https://threads.buylife.xyz" />
          </FieldRow>
        </div>

        {/* ── 미디어 ── */}
        <div className="glass-card rounded-2xl p-6">
          <SectionTitle>미디어</SectionTitle>
          <div>
            <FieldRow label="썸네일 URL">
              <input type="url" value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)}
                className="input-dark w-full" placeholder="https://..." />
            </FieldRow>
            <FieldRow label="추천 뱃지(복수 선택)">
              <div className="flex flex-wrap gap-2">
                {BADGE_OPTIONS.map((opt) => {
                  const checked = badges.has(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all border cursor-pointer select-none ${
                        checked ? opt.selectedClassName : opt.idleClassName
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBadge(opt.value)}
                        className="rounded border-white/20"
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-subtext mt-2">
                카드 썸네일 왼쪽 위에 표시됩니다. 여러 개를 동시에 체크하면(예: FREE + NEW) 모두 함께 표시됩니다. 전부 해제하면 뱃지가 표시되지 않습니다.
              </p>
              <label className="mt-3 inline-flex items-center gap-2 text-sm text-gold-light cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={badges.has("new")}
                  onChange={() => toggleBadge("new")}
                  className="rounded border-white/20 accent-gold"
                />
                최신 프로그램으로 표시
              </label>
              <p className="text-xs text-subtext mt-1">
                새 프로그램은 등록일 기준으로 자동 최신 노출되며, 이 옵션을 켜면 기존 프로그램도 최신 목록 3개에 우선 노출됩니다.
              </p>
            </FieldRow>
            <FieldRow label="영상 URL">
              <input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)}
                className="input-dark w-full" placeholder="https://www.youtube.com/embed/..." />
              <p className="text-xs text-subtext mt-1">YouTube embed URL 형식으로 입력 (예: https://www.youtube.com/embed/xxxxx)</p>
            </FieldRow>
            <FieldRow label="상세 설명">
              <RichTextEditor
                value={description}
                onChange={setDescription}
                placeholder="프로그램 상세 설명을 입력하세요"
              />
            </FieldRow>
            <FieldRow label="핵심 특징 · 사용 순서">
              <DetailSectionsEditor value={detailSections} onChange={setDetailSections} />
            </FieldRow>
          </div>
        </div>

        {/* ── 가격 플랜 ── */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3 flex-1">
              <h2 className="text-base font-bold text-white whitespace-nowrap">가격 플랜</h2>
              <div className="flex-1 h-px bg-white/10" />
            </div>
            <div className="flex items-center gap-2 ml-4 flex-shrink-0">
              <button
                type="button"
                onClick={() => setPlans(DEFAULT_PLANS)}
                className="px-3 py-1.5 rounded-lg border border-gold/40 text-gold text-xs hover:bg-gold/10 transition-colors"
                title="기본 1/2/3개월(1만/2만/3만원) 플랜으로 초기화"
              >
                기본 플랜(1/2/3개월) 불러오기
              </button>
              <GoldButton type="button" variant="outline" size="sm" onClick={addPlan}>
                <Plus size={14} /> 플랜 추가
              </GoldButton>
            </div>
          </div>

          {plans.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-white/10 rounded-xl">
              <p className="text-subtext text-sm">플랜이 없습니다.</p>
              <div className="flex items-center justify-center gap-3 mt-2">
                <button type="button" onClick={() => setPlans(DEFAULT_PLANS)} className="text-gold text-sm hover:underline">
                  + 기본 플랜(1/2/3개월) 채우기
                </button>
                <span className="text-white/20">|</span>
                <button type="button" onClick={addPlan} className="text-subtext text-sm hover:text-white">
                  + 빈 플랜 직접 추가
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left text-xs text-subtext font-medium pb-3 pr-3">구독 유형</th>
                    <th className="text-left text-xs text-subtext font-medium pb-3 pr-3">플랜명</th>
                    <th className="text-left text-xs text-subtext font-medium pb-3 pr-3">판매가 (원)</th>
                    <th className="text-left text-xs text-subtext font-medium pb-3 pr-3">정가 (할인 전)</th>
                    <th className="text-left text-xs text-subtext font-medium pb-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((plan, i) => (
                    <tr key={i} className="border-b border-white/5">
                      <td className="py-2 pr-3">
                        <select value={plan.billing_type} onChange={(e) => updatePlan(i, "billing_type", e.target.value)}
                          className="input-dark w-full text-sm">
                          {BILLING_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                      <td className="py-2 pr-3">
                        <input type="text" value={plan.name} onChange={(e) => updatePlan(i, "name", e.target.value)}
                          className="input-dark w-full text-sm" placeholder="예: 스탠다드" />
                      </td>
                      <td className="py-2 pr-3">
                        <input type="number" value={plan.price} onChange={(e) => updatePlan(i, "price", e.target.value)}
                          className="input-dark w-full text-sm" placeholder="29000" required />
                      </td>
                      <td className="py-2 pr-3">
                        <input type="number" value={plan.original_price} onChange={(e) => updatePlan(i, "original_price", e.target.value)}
                          className="input-dark w-full text-sm" placeholder="39000" />
                      </td>
                      <td className="py-2">
                        <button type="button" onClick={() => removePlan(i)}
                          className="text-red-400 hover:text-red-300 p-1.5 rounded hover:bg-red-500/10 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── 어필리에이트 ── */}
        <div className="glass-card rounded-2xl p-6">
          <SectionTitle>어필리에이트 설정</SectionTitle>
          <div>
            <FieldRow label="수수료율">
              <div className="flex items-center gap-2">
                <input type="number" value={affiliateRate} onChange={(e) => setAffiliateRate(e.target.value)}
                  className="input-dark w-28" placeholder="10" min="0" max="100" step="0.5" />
                <span className="text-subtext">%</span>
                <span className="text-xs text-subtext ml-2">추천인에게 지급되는 판매 수수료</span>
              </div>
            </FieldRow>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="flex gap-3 pb-8">
          <GoldButton type="submit" size="lg" disabled={loading}>
            <Save size={18} />
            {loading ? "저장 중..." : isEdit ? "수정 저장" : "프로그램 등록"}
          </GoldButton>
          <GoldButton type="button" variant="outline" size="lg" onClick={() => router.push(cancelPath)}>
            취소
          </GoldButton>
        </div>

      </div>
    </form>
  );
}
