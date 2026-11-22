import Link from "next/link";
import { getMySupplierProducts } from "@/lib/supplier-store";
import { createClient } from "@/lib/supabase/server";
import { getSupplierContext, NotSupplier, SupplierShell } from "../../supplier-shell";
import { ProposalPreview } from "../../../admin/products/proposals/preview";
import { DecideButton } from "../../../admin/products/proposals/decide-button";
import { withdrawProposalAction } from "./actions";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 메이커 M3 R4-2(2026-11-22) 공급사 「내 사진 제안」 — 바나나로 보낸 대표사진 후보와 처리 상태, 본인이 만든 제안만 「철회」(0108).
// 행은 회원 세션으로 읽는다(0106 RLS: 공급사는 「제안의 공급사 = 지금 상품의 공급사 = 본인 활성 공급사」인 supplier 제안만). 손님에게 보이지 않음.
const STATUS_LABEL: Record<string, string> = { proposed: "운영사 확인 중", applied: "적용됨", rejected: "거절됨" };
const STATUS_TONE: Record<string, string> = { proposed: "bg-amber-50 text-amber-800", applied: "bg-emerald-50 text-emerald-800", rejected: "bg-gray-100 text-gray-700" };

type Row = { id: string; product_id: string; status: string; created_by: string; decided_by: string | null; file_path: string; created_at: string };

export default async function SupplierProposalsPage({ params, searchParams }: { params: Promise<{ store: string }>; searchParams: Promise<{ error?: string; ok?: string; msg?: string }> }) {
  const { store: slug } = await params;
  const notice = await searchParams;
  const { user, store, me } = await getSupplierContext(slug, `/s/${slug}/supplier/products/proposals`);
  let rows: Row[] = [];
  const names = new Map<string, string>();
  if (me) {
    const supabase = await createClient();
    const { data } = await supabase.from("mall_builder_photo_proposals")
      .select("id, product_id, status, created_by, decided_by, file_path, created_at")
      .eq("store_id", store.id).eq("origin", "supplier").in("status", ["proposed", "applied", "rejected"])
      .order("created_at", { ascending: false }).limit(100);
    rows = (data ?? []) as Row[];
    for (const p of await getMySupplierProducts(me.id)) names.set(p.id, p.name);
  }

  return (
    <SupplierShell slug={store.slug} storeName={store.name} email={user.email ?? ""} active="/products" notice={notice}>
      {!me ? (
        <NotSupplier />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-lg font-semibold">내 사진 제안</h1>
            <Link href={`/s/${store.slug}/supplier/products`} className="text-sm underline">← 내 상품</Link>
          </div>
          <p className="mt-1 text-xs text-gray-500">바나나에서 보낸 대표사진 후보입니다. 운영사가 적용해야 상품 사진이 바뀌고, 손님에게는 보이지 않습니다. 운영사 확인 전에는 「철회」할 수 있습니다.</p>
          {rows.length === 0 ? (
            <p className="mt-6 rounded border border-dashed p-8 text-center text-sm text-gray-500">사진 제안이 없습니다.</p>
          ) : (
            <ul className="mt-4 divide-y rounded border" data-supplier-proposals>
              {rows.map((r) => {
                const name = names.get(r.product_id) ?? "상품";
                const label = r.status === "rejected" && r.decided_by === user.id ? "철회함" : STATUS_LABEL[r.status] ?? r.status;
                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-2 p-3 text-sm" data-supplier-proposal>
                    <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_TONE[r.status] ?? "bg-gray-100"}`} data-status>{label}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                    <span className="text-xs text-gray-500">{new Date(r.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}</span>
                    {r.status === "proposed" && <ProposalPreview path={r.file_path} />}
                    {r.status === "proposed" && r.created_by === user.id && me.status === "active" && (
                      <DecideButton kind="withdraw" productName={name} action={withdrawProposalAction.bind(null, store.slug, r.id)} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </SupplierShell>
  );
}
