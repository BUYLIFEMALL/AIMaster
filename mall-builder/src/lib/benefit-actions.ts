"use server";

// 쿠폰·포인트(D17·D18) 저장 동작 — 운영사: 설정·쿠폰 만들기/끄기/발급·포인트 지급/차감, 유저: 쿠폰 받기·코드 등록
// 권한은 표 규칙(운영사만 쓰기)과 DB 함수(발급·받기·지급)가 다시 검사한다
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validateCouponForm } from "@/lib/benefits";

function go(path: string, error?: string | null, ok?: string): never {
  const q = error ? `error=${encodeURIComponent(error)}` : `ok=1&msg=${encodeURIComponent(ok ?? "처리했습니다.")}`;
  redirect(`${path}${path.includes("?") ? "&" : "?"}${q}`);
}

async function staffStore(slug: string, back: string) {
  const supabase = await createClient();
  const { data: store } = await supabase.from("mall_builder_stores").select("id").eq("slug", slug).maybeSingle();
  if (!store) go(back, "몰을 찾을 수 없습니다.");
  const { data: staff } = await supabase.rpc("mall_builder_is_store_staff", { p_store_id: store.id });
  if (staff !== true) go(back, "이 몰을 고칠 권한이 없습니다.");
  return { supabase, storeId: store.id as string };
}

// 포인트 설정은 「유저·쿠폰·포인트」(customers) 권한 — 화면 메뉴(/coupons)·0118 함수와 같은 기준(대표는 항상 통과).
// 확인 자체가 실패하면 권한 없음으로 단정하지 않고 저장하지 않은 채 다시 시도하게 한다. 표 규칙(RLS)은 마지막 방어로 그대로 둔다
async function checkCustomers(supabase: Awaited<ReturnType<typeof createClient>>, storeId: string, back: string, failMsg: string, denyMsg: string) {
  const { data, error } = await supabase.rpc("mall_builder_staff_can", { p_store_id: storeId, p_perm: "customers" });
  if (error) go(back, failMsg);
  if (data !== true) go(back, denyMsg);
}
async function requireCustomers(supabase: Awaited<ReturnType<typeof createClient>>, storeId: string, back: string) {
  await checkCustomers(supabase, storeId, back,
    "권한을 확인하지 못해 포인트 설정을 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요.",
    "포인트 설정은 「유저·쿠폰·포인트」 권한이 있는 직원만 바꿀 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.");
}
// 쿠폰 만들기·켜기/끄기·포인트 직접 조정도 같은 기준. 각 동작이 실행되지 않았다는 것을 문구로 분명히 한다
const ASK_OWNER = "대표 운영사에게 권한을 요청해 주세요.";
const GATE = {
  couponCreate: ["권한을 확인하지 못해 쿠폰을 만들지 않았습니다. 잠시 뒤 다시 시도해 주세요.", `쿠폰은 「유저·쿠폰·포인트」 권한이 있는 직원만 만들 수 있습니다. ${ASK_OWNER} 쿠폰을 만들지 않았습니다.`],
  couponToggle: ["권한을 확인하지 못해 쿠폰을 켜거나 끄지 않았습니다. 잠시 뒤 다시 시도해 주세요.", `쿠폰 켜기·끄기는 「유저·쿠폰·포인트」 권한이 있는 직원만 할 수 있습니다. ${ASK_OWNER} 쿠폰 상태는 그대로입니다.`],
  pointsAdjust: ["권한을 확인하지 못해 포인트를 지급·차감하지 않았습니다. 잠시 뒤 다시 시도해 주세요.", `포인트 지급·차감은 「유저·쿠폰·포인트」 권한이 있는 직원만 할 수 있습니다. ${ASK_OWNER} 포인트는 바뀌지 않았습니다.`],
} as const;

// 0118 함수 결과 구분 — DB가 확실히 거부(SQLSTATE·PGRST 코드가 있음)한 경우만 「저장 안 됨」으로 말한다.
// 연결이 끊김·예외·응답 모양이 기대와 다름은 「모름」: 저장됐을 수도 있으니 다시 보내지 않고 다시 읽어 확인하게 한다
// 코드가 있어도 결과를 DB 스스로 모른다고 하는 두 코드도 「모름」: 08007 transaction_resolution_unknown, 40003 statement_completion_unknown
const OUTCOME_UNKNOWN_CODES = new Set(["08007", "40003"]);
type RateOutcome = { kind: "saved" } | { kind: "rejected"; message: string } | { kind: "unknown" };
async function saveGradeRates(supabase: Awaited<ReturnType<typeof createClient>>, storeId: string, rates: { grade_id: string; rate: number | null }[]): Promise<RateOutcome> {
  try {
    const { data, error } = await supabase.rpc("mall_builder_grade_point_rates_save", { p_store_id: storeId, p_rates: rates });
    if (error) {
      const code = String((error as { code?: unknown }).code ?? "");
      if (OUTCOME_UNKNOWN_CODES.has(code)) return { kind: "unknown" };
      return /^([0-9A-Z]{5}|PGRST\d+)$/.test(code) ? { kind: "rejected", message: error.message } : { kind: "unknown" };
    }
    const total = (data as { total?: unknown } | null)?.total;
    return total === rates.length ? { kind: "saved" } : { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  }
}

const int = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/,/g, "").trim();
  return s === "" ? null : Number(s);
};

/** 운영사: 포인트 설정 + 등급별 적립률(비우면 몰 기본) */
export async function savePointSettingsAction(slug: string, form: FormData) {
  const back = `/s/${slug}/admin/coupons`;
  const v = {
    enabled: form.get("enabled") === "on",
    earn_rate: Number(form.get("earn_rate")),
    min_use: int(form.get("min_use")) ?? 0,
    use_unit: int(form.get("use_unit")) ?? 100,
    max_use_rate: int(form.get("max_use_rate")) ?? 100,
    expire_months: int(form.get("expire_months")) ?? 12,
    expire_notice: form.get("expire_notice") === "on",
  };
  if (!Number.isFinite(v.earn_rate) || v.earn_rate < 0 || v.earn_rate > 50) go(back, "적립률은 0~50%로 입력해 주세요.");
  if (!Number.isInteger(v.min_use) || v.min_use < 0) go(back, "최소 보유 포인트를 다시 입력해 주세요.");
  if (!Number.isInteger(v.use_unit) || v.use_unit < 1 || v.use_unit > 10000) go(back, "사용 단위는 1~10,000점으로 입력해 주세요.");
  if (!Number.isInteger(v.max_use_rate) || v.max_use_rate < 1 || v.max_use_rate > 100) go(back, "최대 사용 비율은 1~100%로 입력해 주세요.");
  if (!Number.isInteger(v.expire_months) || v.expire_months < 1 || v.expire_months > 60) go(back, "소멸 기간은 1~60개월로 입력해 주세요.");
  // 등급별 적립률: grade_rate_<id> 칸, 비우면 null(몰 기본). 어떤 저장보다 먼저 모든 칸을 검사한다
  // (값 0~50, 등급 id는 UUID 모양·소문자로 맞춘 뒤 중복 없음, 20개까지 — 0118 함수의 입력 규칙과 같음)
  const rates: { grade_id: string; rate: number | null }[] = [];
  const seen = new Set<string>();
  for (const [key, raw] of form.entries()) {
    if (!key.startsWith("grade_rate_")) continue;
    const id = key.slice(11).toLowerCase();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) go(back, "등급을 찾을 수 없습니다. 화면을 새로 열어 다시 저장해 주세요.");
    if (seen.has(id)) go(back, "같은 등급이 두 번 들어 있습니다. 화면을 새로 열어 다시 저장해 주세요.");
    seen.add(id);
    const s = String(raw).trim();
    const rate = s === "" ? null : Number(s);
    if (rate != null && (!Number.isFinite(rate) || rate < 0 || rate > 50)) go(back, "등급별 적립률은 0~50%로 입력해 주세요.");
    rates.push({ grade_id: id, rate: rate == null ? null : Math.round(rate * 10) / 10 });
  }
  if (rates.length > 20) go(back, "등급별 적립률은 한 번에 20개까지 저장할 수 있습니다.");
  const { supabase, storeId } = await staffStore(slug, back);
  await requireCustomers(supabase, storeId, back);
  const { error } = await supabase.from("mall_builder_point_settings").upsert({ store_id: storeId, ...v, earn_rate: Math.round(v.earn_rate * 10) / 10, updated_at: new Date().toISOString() });
  if (error) go(back, error.message);
  // 등급 표 직접 쓰기 대신 0118 함수 한 번으로 전부 저장 — 유저 권한·같은 몰·값 범위를 DB가 검사하고, 한 칸이라도 틀리면 아무 칸도 안 바뀜
  if (rates.length) {
    const outcome = await saveGradeRates(supabase, storeId, rates);
    if (outcome.kind !== "saved") {
      revalidatePath(`/s/${slug}`, "layout");
      go(back, outcome.kind === "rejected"
        ? `포인트 설정은 저장했지만 등급별 적립률은 하나도 저장하지 못했습니다. ${outcome.message}`
        : "포인트 설정은 저장했지만 등급별 적립률이 저장됐는지 확인하지 못했습니다(연결 문제). 다시 누르지 말고 이 화면을 새로 열어 지금 값을 확인해 주세요.");
    }
  }
  revalidatePath(`/s/${slug}`, "layout");
  go(back, null, "포인트 설정을 저장했습니다.");
}

/** 운영사: 쿠폰 만들기 */
export async function createCouponAction(slug: string, form: FormData) {
  const back = `/s/${slug}/admin/coupons`;
  const target = String(form.get("target") ?? "all");
  const f = {
    name: String(form.get("name") ?? "").trim(),
    discount_type: String(form.get("discount_type") ?? ""),
    value: int(form.get("value")) ?? 0,
    max_discount: int(form.get("max_discount")),
    min_order: int(form.get("min_order")) ?? 0,
    valid_days: int(form.get("valid_days")),
    ends_at: String(form.get("ends_at") ?? "") ? new Date(`${form.get("ends_at")}T23:59:59+09:00`).toISOString() : null,
    target,
    target_ids: target === "category" ? form.getAll("category_ids").map(String) : target === "product" ? form.getAll("product_ids").map(String) : [],
    issue_mode: String(form.get("issue_mode") ?? ""),
    code: String(form.get("code") ?? "").trim().toUpperCase() || null,
  };
  if (f.discount_type === "amount") f.max_discount = null;
  if (f.issue_mode !== "code") f.code = null;
  const err = validateCouponForm(f);
  if (err) go(back, err);
  const { supabase, storeId } = await staffStore(slug, back);
  await checkCustomers(supabase, storeId, back, ...GATE.couponCreate);
  const { error } = await supabase.from("mall_builder_coupons").insert({ ...f, store_id: storeId, allow_business: form.get("allow_business") === "on" });
  if (error) go(back, error.message.includes("mall_builder_coupons_store_code") ? "이미 쓰고 있는 쿠폰 코드입니다." : error.message);
  revalidatePath(`/s/${slug}`, "layout");
  go(back, null, `쿠폰 「${f.name}」을(를) 만들었습니다.`);
}

/** 운영사: 쿠폰 켜기·끄기(지우지 않음 — 쓴 주문 기록 보존) */
export async function toggleCouponAction(slug: string, couponId: string, active: boolean) {
  const back = `/s/${slug}/admin/coupons`;
  const { supabase, storeId } = await staffStore(slug, back);
  await checkCustomers(supabase, storeId, back, ...GATE.couponToggle);
  const { error } = await supabase.from("mall_builder_coupons").update({ is_active: active }).eq("id", couponId).eq("store_id", storeId);
  revalidatePath(`/s/${slug}`, "layout");
  go(back, error?.message, active ? "쿠폰을 다시 켰습니다." : "쿠폰을 껐습니다. 이미 받은 유저도 쓸 수 없습니다.");
}

/** 운영사: 직접 발급(전체·등급·고른 유저) */
export async function issueCouponAction(slug: string, couponId: string, form: FormData) {
  const back = `/s/${slug}/admin/coupons`;
  const scope = String(form.get("scope") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mall_builder_coupon_issue", {
    p_coupon_id: couponId,
    p_scope: scope,
    p_grade_id: scope === "grade" ? String(form.get("grade_id") ?? "") || null : null,
    p_customer_ids: scope === "customers" ? form.getAll("customer_ids").map(String) : null,
  });
  revalidatePath(`/s/${slug}`, "layout");
  go(back, error?.message, `${Number(data ?? 0)}명에게 발급했습니다. (이미 가진 유저는 건너뜀)`);
}

/** 운영사: 유저 포인트 지급(+)·차감(−) */
export async function adjustPointsAction(slug: string, customerId: string, form: FormData) {
  const back = `/s/${slug}/admin/customers/${customerId}`;
  const amount = int(form.get("amount"));
  const sign = form.get("sign") === "minus" ? -1 : 1;
  if (amount == null || !Number.isInteger(amount) || amount <= 0) go(back, "포인트를 1 이상으로 입력해 주세요.");
  // 앱 확인은 주소의 몰 기준. 유저가 실제로 속한 몰·권한은 함수(0043d staff_can customers)가 다시 검사한다
  const { supabase, storeId } = await staffStore(slug, back);
  await checkCustomers(supabase, storeId, back, ...GATE.pointsAdjust);
  const { data, error } = await supabase.rpc("mall_builder_points_adjust", { p_customer_id: customerId, p_amount: sign * amount, p_note: String(form.get("note") ?? "") });
  revalidatePath(`/s/${slug}`, "layout");
  go(back, error?.message, `포인트를 ${sign > 0 ? "지급" : "차감"}했습니다. 잔액 ${Number(data ?? 0).toLocaleString("ko-KR")}점`);
}

/** 유저: 쿠폰 받기 */
export async function downloadCouponAction(slug: string, couponId: string, back: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mall_builder_coupon_download", { p_coupon_id: couponId });
  revalidatePath(`/s/${slug}`, "layout");
  go(back, error?.message, `「${String(data ?? "쿠폰")}」 쿠폰을 받았습니다. 주문서에서 쓸 수 있습니다.`);
}

/** 유저: 쿠폰 코드 등록(마이페이지) */
export async function redeemCouponAction(slug: string, form: FormData) {
  const back = `/s/${slug}/my`;
  const supabase = await createClient();
  const { data: store } = await supabase.from("mall_builder_stores").select("id").eq("slug", slug).maybeSingle();
  if (!store) go(back, "몰을 찾을 수 없습니다.");
  const { data, error } = await supabase.rpc("mall_builder_coupon_redeem", { p_store_id: store.id, p_code: String(form.get("code") ?? "") });
  revalidatePath(`/s/${slug}`, "layout");
  go(back, error?.message, `「${String(data ?? "쿠폰")}」 쿠폰을 등록했습니다.`);
}
