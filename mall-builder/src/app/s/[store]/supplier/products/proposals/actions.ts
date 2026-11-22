"use server";

// 메이커 M3 R4-2(2026-11-22) — 공급사 본인 사진 제안 철회(0108 mall_builder_photo_proposal_reject, 공급사는 직접 만든 supplier 제안만).
// 회원 세션으로 DB 함수만 부른다(권한·상태·적용 중 여부는 DB가 판정). 서버 키 0, 표 직접 쓰기 0, 응답은 고정 문구.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { decideMessage, isProposalId, DECIDE_FAILED } from "@/lib/proposalDecide";
import { slugError } from "@/lib/slug";

function go(slug: string, r: { ok: boolean; message: string }): never {
  // .bind 인자는 브라우저를 거쳐 오므로 몰 이름 형식을 다시 본다(틀리면 첫 화면으로)
  if (typeof slug !== "string" || slug !== slug.trim().toLowerCase() || slugError(slug) !== null) redirect("/");
  const base = `/s/${slug}/supplier/products/proposals`;
  redirect(r.ok ? `${base}?ok=1&msg=${encodeURIComponent(r.message)}` : `${base}?error=${encodeURIComponent(r.message)}`);
}

export async function withdrawProposalAction(slug: string, proposalId: string) {
  if (typeof slug !== "string" || slugError(slug) !== null) redirect("/");
  if (!isProposalId(proposalId)) go(slug, { ok: false, message: DECIDE_FAILED });
  const supabase = await createClient();
  let res: { data?: unknown; error?: unknown } | null = null;
  try {
    res = await supabase.rpc("mall_builder_photo_proposal_reject", { p_id: proposalId });
  } catch {
    res = null;
  }
  const r = decideMessage("withdraw", res);
  revalidatePath(`/s/${slug}/supplier/products`, "layout");
  go(slug, r);
}
