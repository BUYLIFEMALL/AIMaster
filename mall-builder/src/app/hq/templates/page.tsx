import { notFound } from "next/navigation";
import { getMyStores, requireUser } from "@/lib/store";
import { COLOR_PRESETS, INDUSTRIES, INDUSTRY_LABEL } from "@/lib/builder/templates";
import { isHqAdmin, listHqTemplates } from "@/lib/builder/hq-store";
import { checklistMatches, verifyHqDesign } from "@/lib/builder/hq-admin-rules";
import HqTemplatesAdmin from "./hq-templates-admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 디자인 빌더 E12 — 본사 템플릿 관리(본사 관리자만). 관리자가 아니면 404(화면이 있다는 것도 숨김)
// 플랜 docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §5-1. DB 0083(가칭) 적용 전에는 관리자 판정이 false라 404
export default async function HqTemplatesPage() {
  const user = await requireUser("/hq/templates");
  if (!(await isHqAdmin())) notFound();
  const [rows, stores] = await Promise.all([listHqTemplates(), getMyStores(user.id)]);
  const publishedKeys = new Set(rows.filter((r) => r.status === "published").map((r) => r.template_key));
  const items = rows.map((r) => ({
    id: r.id,
    key: r.template_key,
    version: r.version,
    revision: r.revision,
    status: r.status,
    name: r.name,
    description: r.description,
    industries: r.industries,
    moods: r.moods,
    defaultColor: r.default_color,
    colorPicker: r.color_picker,
    rejectReason: r.reject_reason,
    updatedAt: r.updated_at,
    publishedAt: r.published_at,
    hasChecklist: checklistMatches(r.checklist, r.revision), // 지금 내용 판을 점검한 표만(다시 공개 조건)
    otherPublished: r.status !== "published" && publishedKeys.has(r.template_key),
    problems: verifyHqDesign(r.design), // 자동 검사(허용 칸·구조·html·남은 몰 자료) — 서버 저장 검사와 같은 함수
  }));
  return (
    <div className="min-h-screen bg-gray-100 px-4 py-4" data-hq-templates-page>
      <div className="mx-auto max-w-6xl">
        <h1 className="text-xl font-black tracking-tight text-gray-900">🏢 본사 템플릿 관리</h1>
        <p className="mt-1 text-sm text-gray-600">
          몰 게시본에서 그림·상품·몰 정보를 뺀 사본을 만들고, 점검표 5개를 모두 확인한 뒤 공개합니다. 공개하면 모든 몰의 템플릿 갤러리에 「본사 추천」으로 보입니다. 철회하면 바로 사라지고, 이미 적용한 몰은 영향이 없습니다.
        </p>
        <HqTemplatesAdmin
          items={items}
          stores={stores.map((s) => ({ id: s.id, name: s.name, slug: s.slug }))}
          colors={COLOR_PRESETS.map((c) => ({ id: c.id, name: c.name }))}
          industries={INDUSTRIES.map((i) => ({ id: i, label: INDUSTRY_LABEL[i] }))}
        />
      </div>
    </div>
  );
}
