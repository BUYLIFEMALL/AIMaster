"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** 카드 결제 주문인지(0028) — 취소·부분 취소는 카드 환불과 함께 하는 DB 함수로 보낸다 */
async function isCardOrder(supabase: Awaited<ReturnType<typeof createClient>>, orderId: string): Promise<boolean> {
  const { data } = await supabase.from("mall_builder_orders").select("is_card").eq("id", orderId).maybeSingle();
  return Boolean(data?.is_card);
}

// 주문 상태 바꾸기 — 유저 화면·운영사 화면 공통. 누가 무엇을 바꿀 수 있는지는 DB 함수가 이동표로 검사한다
// 카드 주문을 운영사가 취소·반품 승인하면 mall_builder_card_cancel_order가 상태를 바꾸고 카드 환불까지(환불 실패면 전부 되돌림)
export async function changeOrderStatusAction(slug: string, orderId: string, to: string, backPath: string, form: FormData) {
  const supabase = await createClient();
  const note = String(form.get("note") ?? "");
  const card = (to === "cancelled" || to === "returned") && backPath.includes("/admin/") && (await isCardOrder(supabase, orderId));
  const { data, error } = card
    ? await supabase.rpc("mall_builder_card_cancel_order", { p_order_id: orderId, p_to: to, p_note: note })
    : await supabase.rpc("mall_builder_change_order_status", {
        p_order_id: orderId,
        p_to: to,
        p_note: note,
        p_courier: String(form.get("courier") ?? ""),
        p_tracking: String(form.get("tracking_no") ?? ""),
      });
  revalidatePath(`/s/${slug}`, "layout");
  // backPath는 화면이 넘기는 고정 경로 — 같은 몰 안 주소만 허용
  const path = backPath.startsWith(`/s/${slug}/`) ? backPath : `/s/${slug}/orders/${orderId}`;
  if (error) redirect(`${path}?error=${encodeURIComponent(error.message)}`);
  redirect(`${path}?ok=1${card && typeof data === "string" ? `&msg=${encodeURIComponent(data)}` : ""}`);
}

type PartialCancelItem = {
  id: string;
  name_snapshot: string;
  option_snapshot: string;
  unit_price: number;
  qty: number;
  cancelled_qty: number;
};

type PartialCancelSnapshot = {
  version: string;
  is_credit: boolean;
  used_benefits: boolean;
  items: PartialCancelItem[];
};

export type PartialCancelResult =
  | "done" | "unknown" | "not_allowed" | "invalid_request" | "invalid_items"
  | "version_conflict" | "request_conflict";

const PARTIAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PARTIAL_VERSION = /^[0-9a-f]{64}$/;
const PARTIAL_REFRESH = "주문 상세를 새로고침한 뒤 다시 시도해 주세요.";

function isPartialItem(item: unknown): item is PartialCancelItem {
  if (typeof item !== "object" || item === null) return false;
  const row = item as Record<string, unknown>;
  return typeof row.id === "string" && PARTIAL_UUID.test(row.id)
    && typeof row.name_snapshot === "string" && typeof row.option_snapshot === "string"
    && typeof row.unit_price === "number" && Number.isSafeInteger(row.unit_price)
    && typeof row.qty === "number" && Number.isInteger(row.qty) && row.qty >= 1 && row.qty <= 999
    && typeof row.cancelled_qty === "number" && Number.isInteger(row.cancelled_qty)
    && row.cancelled_qty >= 0 && row.cancelled_qty <= row.qty;
}

function asPartialSnapshot(data: unknown): PartialCancelSnapshot | null {
  if (typeof data !== "object" || data === null) return null;
  const row = data as Record<string, unknown>;
  if (typeof row.version !== "string" || !PARTIAL_VERSION.test(row.version)
      || typeof row.is_credit !== "boolean" || typeof row.used_benefits !== "boolean"
      || !Array.isArray(row.items) || !row.items.every(isPartialItem)
      || new Set(row.items.map((item) => item.id)).size !== row.items.length) return null;
  return { version: row.version, is_credit: row.is_credit, used_benefits: row.used_benefits, items: row.items };
}

/** 0112의 한 읽기에서 반환한 품목과 버전으로만 비카드 확인 폼을 구성한다. */
export async function loadPartialCancelConfirmation(storeId: string, orderId: string): Promise<{
  actorId: string;
  snapshot: PartialCancelSnapshot | null;
} | null> {
  if (![storeId, orderId].every((id) => typeof id === "string" && PARTIAL_UUID.test(id))) return null;
  let actorId: string | null = null;
  try {
    const supabase = await createClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user || !PARTIAL_UUID.test(auth.user.id)) return null;
    actorId = auth.user.id;
    const { data, error } = await supabase.rpc("mall_builder_admin_partial_cancel_snapshot", {
      p_store_id: storeId, p_order_id: orderId,
    });
    return { actorId, snapshot: error ? null : asPartialSnapshot(data) };
  } catch {
    return actorId === null ? null : { actorId, snapshot: null };
  }
}

function partialItems(form: FormData) {
  const ids = new Set<string>();
  const items: { item_id: string; qty: number }[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("cancel_")) continue;
    const id = key.slice("cancel_".length).toLowerCase();
    if (!PARTIAL_UUID.test(id) || ids.has(id) || typeof value !== "string") return null;
    ids.add(id);
    const qty = value.trim();
    if (qty === "" || qty === "0") continue;
    if (!/^[1-9][0-9]{0,2}$/.test(qty)) return null;
    items.push({ item_id: id, qty: Number(qty) });
  }
  return items.length ? items : null;
}

function partialResult(data: unknown): PartialCancelResult {
  const row = (typeof data === "object" && data !== null) ? data as Record<string, unknown> : null;
  if (row?.ok === true) return "done";
  if (row?.ok !== false) return "unknown";
  switch (row.code) {
    case "not_allowed":
    case "invalid_request":
    case "invalid_items":
    case "version_conflict":
    case "request_conflict":
      return row.code;
    default:
      return "unknown";
  }
}

/** 비카드 제출. 네트워크 결과를 모르면 같은 버전·요청 ID·품목을 다시 보내 영수증을 확인한다. */
export async function versionedPartialCancelAction(
  slug: string, storeId: string, orderId: string, actorId: string,
  requestId: string, version: string, form: FormData,
): Promise<PartialCancelResult> {
  if (![storeId, orderId, actorId, requestId].every((id) => typeof id === "string" && PARTIAL_UUID.test(id))
      || typeof version !== "string" || !PARTIAL_VERSION.test(version) || !(form instanceof FormData)) return "invalid_request";
  const items = partialItems(form);
  const notes = form.getAll("note");
  const note = notes[0] ?? "";
  if (!items || notes.length > 1 || typeof note !== "string" || [...note].length > 200) return "invalid_request";

  try {
    const supabase = await createClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || auth.user?.id !== actorId) return "not_allowed";
    const { data, error } = await supabase.rpc("mall_builder_admin_cancel_order_items_v1", {
      p_store_id: storeId, p_order_id: orderId, p_request_id: requestId,
      p_expected_version: version, p_items: items, p_note: note,
    });
    if (error) return "unknown";
    const result = partialResult(data);
    if (result === "done") revalidatePath("/s/" + slug, "layout");
    return result;
  } catch {
    return "unknown";
  }
}

/** 기존 카드 서명과 문자열 수량은 유지한다. 구형 비카드 화면에서는 새로 확인해야 한다. */
export async function partialCancelAction(slug: string, orderId: string, form: FormData) {
  const items = [...form.entries()]
    .filter(([k, v]) => k.startsWith("cancel_") && String(v).trim() !== "" && String(v).trim() !== "0")
    .map(([k, v]) => ({ item_id: k.slice("cancel_".length), qty: String(v).trim() }));
  const back = (q: string) => redirect("/s/" + slug + "/admin/orders/" + orderId + "?" + q);
  if (!items.length) back("error=" + encodeURIComponent("취소할 수량을 1개 이상 넣어 주세요."));
  const supabase = await createClient();
  const { data: order, error: readError } = await supabase.from("mall_builder_orders")
    .select("is_card").eq("id", orderId).maybeSingle();
  if (readError || order?.is_card !== true) back("error=" + encodeURIComponent(PARTIAL_REFRESH));

  const note = String(form.get("note") ?? "");
  const { error } = await supabase.rpc("mall_builder_card_cancel_items", { p_order_id: orderId, p_items: items, p_note: note });
  revalidatePath("/s/" + slug, "layout");
  back(error ? "error=" + encodeURIComponent(error.message) : "ok=partial");
}

const TOSS_STATUS_LABEL: Record<string, string> = {
  DONE: "결제 완료",
  CANCELED: "전액 환불",
  PARTIAL_CANCELED: "일부 환불",
  ABORTED: "승인 실패(결제되지 않음)",
  EXPIRED: "기한 만료(결제되지 않음)",
  IN_PROGRESS: "결제 진행 중",
  READY: "결제 전",
  WAITING_FOR_DEPOSIT: "입금 대기",
};

/** 결과가 불확실한 카드 결제를 토스에 다시 물어 맞춘다 — 운영사 또는 그 주문의 유저(0029 mall_builder_card_recheck) */
export async function recheckCardAction(slug: string, orderId: string, who: "staff" | "customer" = "staff") {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mall_builder_card_recheck", { p_order_id: orderId });
  revalidatePath(`/s/${slug}`, "layout");
  const r = (data ?? {}) as { toss_status?: string; note?: string; mismatch?: boolean };
  const label = TOSS_STATUS_LABEL[r.toss_status ?? ""] ?? r.toss_status ?? "알 수 없음";
  const msg = r.mismatch
    ? "카드사 기록이 이 주문과 맞지 않습니다. 쇼핑몰이 확인합니다."
    : r.note === "refund_needed"
      ? `카드사 상태: ${label} — 주문이 이미 끝나 「남은 결제 금액 환불」이 필요합니다.`
      : r.note === "refund_mismatch"
        ? `카드사 상태: ${label} — 환불 기록이 다릅니다(아래 빨간 글씨 확인).`
        : `카드사 상태: ${label}`;
  const back = who === "customer" ? `/s/${slug}/orders/${orderId}` : `/s/${slug}/admin/orders/${orderId}`;
  redirect(`${back}?${error ? `error=${encodeURIComponent(error.message)}` : `ok=1&msg=${encodeURIComponent(msg)}`}`);
}

/** 운영사: 결제는 됐는데 취소·반품으로 끝난 카드 주문의 남은 결제 금액 환불(0029 mall_builder_card_refund_remaining) */
export async function refundRemainingAction(slug: string, orderId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mall_builder_card_refund_remaining", { p_order_id: orderId, p_note: "" });
  revalidatePath(`/s/${slug}`, "layout");
  redirect(`/s/${slug}/admin/orders/${orderId}?${error ? `error=${encodeURIComponent(error.message)}` : `ok=1&msg=${encodeURIComponent(String(data ?? "환불했습니다."))}`}`);
}
