import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient as createServiceClient } from "@/lib/supabase/admin";
import { sameOrigin, noStoreJson as json } from "@/lib/requestGuard";
import { listCategories, saveCategories } from "@/lib/collector/categories";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

/** 회원별 글감 분류 목록(기준 wp-blogger-auto api/content-categories 그대로, 공용 표 blog_content_categories) */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return json({ error: access.error }, access.status);
  const r = await listCategories(createServiceClient(), access.user.id);
  return json(r.body, r.status);
}

/** 분류 목록 전체 저장(순서·이름 변경·삭제 포함) */
export async function PUT(request: Request) {
  if (!sameOrigin(request)) return json({ error: "잘못된 요청입니다." }, 403);
  const access = await checkProgramAccessApi();
  if (!access.allowed) return json({ error: access.error }, access.status);
  const body = await request.json().catch(() => null);
  const r = await saveCategories(createServiceClient(), access.user.id, body);
  return json(r.body, r.status);
}
