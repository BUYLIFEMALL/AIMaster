"use server";

// T1 등급·할인 서버 동작 — 권한·값 검사는 DB 함수·보안 규칙(0057)이 다시 한다
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const field = (form: FormData, k: string) => String(form.get(k) ?? "").trim();

// 숫자 칸 — 원문을 다듬어 정말 비었을 때만 null(기존처럼 호출한 쪽이 0·지우기로 처리).
// 모양을 먼저 검사한 뒤에만 읽는다: 천 단위 쉼표는 1,000처럼 세 자리 묶음만, %는 비율 칸 끝에 한 번만. 그 밖(%·쉼표만, 1,00, 음수, 1e2 등)은 undefined(거부)
function numberField(raw: string, opts: { decimal?: boolean; percent?: boolean } = {}): number | null | undefined {
  const s = raw.trim();
  if (s === "") return null;
  const body = opts.percent ? s.replace(/\s*%$/, "") : s;
  const shape = new RegExp(`^(\\d+|[1-9]\\d{0,2}(,\\d{3})+)${opts.decimal ? "(\\.\\d+)?" : ""}$`);
  return shape.test(body) ? Number(body.replace(/,/g, "")) : undefined;
}

// 보안 규칙 거부(42501)는 영문 원문 대신 안내 문구로
function saveError(error: { code?: string; message: string }, what: string) {
  return error.code === "42501" || /row-level security/i.test(error.message) ? `${what} 저장할 권한이 없습니다. 대표 운영사에게 권한을 요청해 주세요.` : error.message;
}

function back(path: string, error?: string | null, ok?: string): never {
  const [p, hash] = path.split("#");
  redirect(`${p}?${error ? `error=${encodeURIComponent(error)}` : `ok=1&msg=${encodeURIComponent(ok ?? "저장했습니다.")}`}${hash ? `#${hash}` : ""}`);
}

async function storeIdOf(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("mall_builder_stores").select("id").eq("slug", slug).maybeSingle();
  return { supabase, id: (data?.id as string | undefined) ?? null };
}

// 카테고리 할인율·최소 마진 표(0057)는 읽기·쓰기 모두 staff_can(몰, 'products')만 허용한다.
// 같은 함수를 먼저 물어, 권한이 없으면 DB에 쓰지 않고 안내한다. 조회 자체가 실패하면 권한 없음으로 단정하지 않는다(쓰기도 안 함)
async function requireProducts(supabase: Awaited<ReturnType<typeof createClient>>, storeId: string, base: string, what: string) {
  const { data, error } = await supabase.rpc("mall_builder_staff_can", { p_store_id: storeId, p_perm: "products" });
  if (error) back(base, `권한을 확인하지 못해 ${what} 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요.`);
  if (data !== true) back(base, `${what} 「상품·재고·공동구매」 권한이 있는 직원만 바꿀 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.`);
}

/** 등급 추가(gradeId null)·고치기 */
export async function saveGradeAction(slug: string, gradeId: string | null, form: FormData) {
  const base = `/s/${slug}/admin/grades`;
  const rank = numberField(field(form, "rank"));
  if (rank === undefined || (rank ?? 0) > 1000) back(base, "순서는 0~1000 사이 정수로 적어 주세요.");
  const rate = numberField(field(form, "default_rate"), { percent: true });
  if (rate === undefined || (rate ?? 0) > 90) back(base, "기본 할인율은 0~90 사이 정수(%)로 적어 주세요.");
  const { supabase, id } = await storeIdOf(slug);
  if (!id) back(base, "몰을 찾을 수 없습니다.");
  const { error } = await supabase.rpc("mall_builder_grade_save", {
    p_store_id: id,
    p_id: gradeId,
    p_name: field(form, "name"),
    p_is_business: field(form, "type") === "business",
    p_rank: rank ?? 0,
    p_default_rate: rate ?? 0,
  });
  if (error) back(base, error.message);
  revalidatePath(`/s/${slug}`, "layout");
  back(base, null, gradeId ? "등급을 저장했습니다." : "등급을 추가했습니다.");
}

export async function deleteGradeAction(slug: string, gradeId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mall_builder_grade_delete", { p_id: gradeId });
  revalidatePath(`/s/${slug}`, "layout");
  back(`/s/${slug}/admin/grades`, error?.message, "등급을 지웠습니다.");
}

/** 카테고리 × 등급 할인율 한꺼번에 저장 — 칸 이름 rate_<카테고리>_<등급>, 비우면 지움(상위 카테고리·등급 기본율을 따름) */
export async function saveCategoryRatesAction(slug: string, form: FormData) {
  const base = `/s/${slug}/admin/grades#category-rates`;
  const cells: { category_id: string; grade_id: string; value: number | null }[] = [];
  for (const [k, v] of form.entries()) {
    const m = /^rate_([0-9a-f-]{36})_([0-9a-f-]{36})$/.exec(k);
    if (!m) continue;
    const n = numberField(String(v), { percent: true });
    if (n === undefined || (n ?? 0) > 90) back(base, "할인율은 0~90 사이 정수로 적어 주세요. 저장한 칸은 없습니다.");
    cells.push({ category_id: m[1], grade_id: m[2], value: n });
  }
  const { supabase, id } = await storeIdOf(slug);
  if (!id) back(base, "몰을 찾을 수 없습니다.");
  await requireProducts(supabase, id!, base, "카테고리 할인율은");
  const table = "mall_builder_category_grade_rates";
  // 지금 보이는 값과 비교해 바뀐 칸만 쓴다 — 지우기 0행을 「원래 없던 칸」과 「지워지지 않은 칸」으로 나눌 근거
  const { data: rows, error: readError } = await supabase.from(table).select("category_id, grade_id, discount_rate").eq("store_id", id!);
  if (readError) back(base, readError.message);
  const now = new Map(((rows ?? []) as { category_id: string; grade_id: string; discount_rate: number }[]).map((r) => [`${r.category_id}_${r.grade_id}`, r.discount_rate]));
  const key = (c: { category_id: string; grade_id: string }) => `${c.category_id}_${c.grade_id}`;
  const upserts = cells.filter((c) => c.value !== null && now.get(key(c)) !== c.value).map((c) => ({ store_id: id!, category_id: c.category_id, grade_id: c.grade_id, discount_rate: c.value as number }));
  const clears = cells.filter((c) => c.value === null && now.has(key(c)));
  if (!upserts.length && !clears.length) back(base, null, "바뀐 할인율이 없습니다.");
  let saved = 0;
  if (upserts.length) {
    const { data, error } = await supabase.from(table).upsert(upserts, { onConflict: "category_id,grade_id" }).select("category_id");
    if (error) back(base, `${saveError(error, "카테고리 할인율을")} 저장한 칸은 없습니다.`);
    saved = data?.length ?? 0;
  }
  revalidatePath(`/s/${slug}`, "layout");
  const done = () => `저장 ${saved}칸${upserts.length !== saved ? `/${upserts.length}칸` : ""}`;
  let removed = 0;
  for (const c of clears) {
    const { data, error } = await supabase.from(table).delete().eq("store_id", id!).eq("category_id", c.category_id).eq("grade_id", c.grade_id).select("category_id");
    if (error) back(base, `${done()}·지움 ${removed}칸까지 처리하고 멈췄습니다. ${saveError(error, "카테고리 할인율을")}`);
    removed += data?.length ?? 0;
  }
  if (saved !== upserts.length || removed !== clears.length) {
    back(base, `일부 칸이 반영되지 않았습니다(${done()}·지움 ${removed}/${clears.length}칸). 새로고침해 지금 값을 확인해 주세요.`);
  }
  back(base, null, `카테고리 할인율을 저장했습니다(저장 ${saved}칸·지움 ${removed}칸).`);
}

/** 최소 마진 % — 공급사 상품은 공급가 × (1 + 이 값) 밑으로 팔리지 않음 */
export async function saveMinMarginAction(slug: string, form: FormData) {
  const base = `/s/${slug}/admin/grades#margin`;
  const n = numberField(field(form, "min_margin"), { decimal: true, percent: true });
  if (n === undefined || (n ?? 0) > 100) back(base, "최소 마진은 0~100 사이 숫자(%)로 적어 주세요.");
  const v = Math.round((n ?? 0) * 100) / 100;
  const { supabase, id } = await storeIdOf(slug);
  if (!id) back(base, "몰을 찾을 수 없습니다.");
  await requireProducts(supabase, id!, base, "최소 마진은");
  const { data, error } = await supabase.from("mall_builder_price_rules").upsert({ store_id: id!, min_margin_rate: v, updated_at: new Date().toISOString() }, { onConflict: "store_id" }).select("store_id");
  if (error) back(base, saveError(error, "최소 마진을"));
  if (!data?.length) back(base, "최소 마진이 저장되지 않았습니다. 새로고침해 지금 값을 확인해 주세요.");
  revalidatePath(`/s/${slug}`, "layout");
  back(base, null, `최소 마진을 ${v}%로 저장했습니다.`);
}

/** 유저 등급 바꾸기 */
export async function setCustomerGradeAction(slug: string, customerId: string, form: FormData) {
  const base = `/s/${slug}/admin/customers/${customerId}`;
  const supabase = await createClient();
  const { error } = await supabase.rpc("mall_builder_customer_set_grade", { p_customer_id: customerId, p_grade_id: field(form, "grade_id") });
  revalidatePath(`/s/${slug}`, "layout");
  back(base, error?.message, "등급을 바꿨습니다.");
}

/** 공급사 바로 판매 켜기·끄기 */
export async function setSupplierAutoAction(slug: string, supplierId: string, auto: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mall_builder_supplier_set_auto", { p_id: supplierId, p_auto: auto });
  revalidatePath(`/s/${slug}/admin/suppliers`);
  back(`/s/${slug}/admin/suppliers`, error?.message, auto ? "이 공급사 상품은 이제 등록하면 바로 판매됩니다." : "이 공급사 상품은 이제 운영사 승인 뒤 판매됩니다.");
}
