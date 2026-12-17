import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import GoldGradientText from "@/components/ui/GoldGradientText";
import ProgramForm from "@/components/admin/ProgramForm";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { readClassSettings } from "@/lib/class/settings";
import { readReferenceSettings } from "@/lib/references/settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProgramPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const service = createServiceClient();

  const { data: program } = await supabase
    .from("programs")
    .select("*, pricing_plans(*)")
    .eq("id", id)
    .single();

  if (!program) notFound();

  let dedicatedScope: "program" | "class" | "reference" = "program";
  let dedicatedCategories: { id: string; name: string }[] = [];
  let initialDedicatedCategoryId = "";

  let catSlug = "";
  if (program.category_id) {
    const { data: cat } = await service
      .from("categories")
      .select("slug")
      .eq("id", program.category_id)
      .maybeSingle();
    catSlug = (cat?.slug || "").trim().toLowerCase();
  }

  const progSlug = (program.slug || "").trim().toLowerCase();
  const appUrl = (program.app_url || "").trim().toLowerCase();
  const isClassByUrlOrSlug =
    progSlug.startsWith("class-") || /^https?:\/\/class-[a-z0-9-]+\.buylife\.xyz/.test(appUrl);

  if (catSlug === "class" || isClassByUrlOrSlug) {
    dedicatedScope = "class";
    const { layout } = await readClassSettings();
    dedicatedCategories = layout.categories.map((c) => ({ id: c.id, name: c.name }));
    initialDedicatedCategoryId =
      layout.cards.find((c) => c.slug === program.slug)?.categoryId ?? "";
  } else if (catSlug === "reference") {
    dedicatedScope = "reference";
    const { layout } = await readReferenceSettings();
    dedicatedCategories = layout.categories.map((c) => ({ id: c.id, name: c.name }));
    initialDedicatedCategoryId =
      layout.cards.find((c) => c.slug === program.slug)?.categoryId ?? "";
  }

  const backHref =
    dedicatedScope === "class"
      ? "/admin/class"
      : dedicatedScope === "reference"
        ? "/admin/references"
        : "/admin/programs";
  const backLabel =
    dedicatedScope === "class"
      ? "AI Class 목록"
      : dedicatedScope === "reference"
        ? "레퍼런스 목록"
        : "프로그램 목록";

  return (
    <div>
      <div className="mb-8">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-subtext hover:text-white text-sm mb-4 transition-colors"
        >
          <ArrowLeft size={14} />
          {backLabel}
        </Link>
        <h1 className="text-2xl font-bold text-white">
          프로그램 <GoldGradientText>수정</GoldGradientText>
        </h1>
        <p className="text-subtext mt-1">{program.name}</p>
      </div>
      <ProgramForm
        program={program}
        dedicatedScope={dedicatedScope}
        dedicatedCategories={dedicatedCategories}
        initialDedicatedCategoryId={initialDedicatedCategoryId}
      />
    </div>
  );
}
