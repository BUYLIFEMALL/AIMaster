import { createClient } from "@/lib/supabase/server";
import { readHqGalleryRows, type HqGalleryRow } from "@/lib/builder/hq-gallery";
import { buildSourceSnapshot, consistentSnapshot, type HqStatus } from "@/lib/builder/hq-admin-rules";

// 디자인 빌더 E12 — 본사 템플릿 서버 읽기(DB 0083 가칭). 로그인한 사람의 권한으로만 읽는다(관리자 키 0)
// 실패하면 모두 「없음」 쪽으로: 관리자 판정 false(fail-closed), 목록 [] → 갤러리는 등록표만, 관리 화면은 404
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §5 · §6. canCreateStore(platform-admin.ts)는 Lab에서 누구나 true라 쓰지 않는다

/** 본사 관리자인가 — DB mall_builder_is_hq_admin(). 함수가 없거나(0083 전) 오류면 false */
export async function isHqAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mall_builder_is_hq_admin");
  return !error && data === true;
}

/** 갤러리용 공개 판 — 실패하면 [](등록표만 보여 줌, 오류는 화면에 띄우지 않음) */
export async function getPublishedHqRows(): Promise<HqGalleryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mall_builder_hq_templates_published");
  if (error) return [];
  return readHqGalleryRows(data);
}

export type HqTemplateRow = {
  id: string;
  template_key: string;
  version: number;
  status: HqStatus;
  name: string;
  description: string;
  industries: string[];
  moods: string[];
  default_color: string | null;
  color_picker: boolean;
  design: Record<string, unknown>;
  timesale_days: Record<string, unknown>;
  revision: number;
  source_store_id: string | null;
  checklist: Record<string, unknown> | null;
  reject_reason: string | null;
  updated_at: string;
  published_at: string | null;
};
// 본사 관리자 화면 전용(RLS가 관리자만 표를 읽게 함). 몰 운영사 갤러리는 getPublishedHqRows(공개 칸 RPC)만 쓴다
const COLUMNS = "id, template_key, version, status, name, description, industries, moods, default_color, color_picker, design, timesale_days, revision, source_store_id, checklist, reject_reason, updated_at, published_at";

/** 관리 화면 목록(본사 관리자만 RLS로 전부 보임). 최근 변경부터 200개 */
export async function listHqTemplates(): Promise<HqTemplateRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("mall_builder_hq_templates").select(COLUMNS).order("updated_at", { ascending: false }).limit(200);
  if (error || !data) return [];
  return data as HqTemplateRow[];
}

export async function getHqTemplate(id: string): Promise<HqTemplateRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("mall_builder_hq_templates").select(COLUMNS).eq("id", id).maybeSingle();
  return (data as HqTemplateRow | null) ?? null;
}

/**
 * 원본 몰 사본(검수 보완 2) — 최신 게시 기록(DB 0081, 첫 화면 + 6조각을 한 번에 찍은 묶음)을 쓰고,
 * 그 기록이 지금 게시본과 같은지 대조한다. 읽기 실패·기록 없음·서로 다름이면 저장 없이 멈추도록 ok:false.
 * 표 읽기는 RLS상 그 몰 운영사만 된다(기록·게시본 모두)
 */
export async function readSourceSnapshot(storeId: string): Promise<{ ok: true; snapshot: Record<string, unknown> } | { ok: false; error: string }> {
  const supabase = await createClient();
  const [h, a, b] = await Promise.all([
    supabase.from("mall_builder_design_history").select("snapshot").eq("store_id", storeId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("mall_builder_pages").select("published_blocks").eq("store_id", storeId).eq("kind", "home").maybeSingle(),
    supabase.from("mall_builder_design").select("kind, published").eq("store_id", storeId),
  ]);
  const home = (a.data as { published_blocks?: unknown } | null)?.published_blocks ?? null;
  return consistentSnapshot(
    { ok: !h.error, snapshot: (h.data as { snapshot?: unknown } | null)?.snapshot ?? null },
    { ok: !a.error && !b.error, snapshot: buildSourceSnapshot((b.data ?? []) as { kind: string; published: unknown }[], home) },
  );
}
