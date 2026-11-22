"use server";

// 메이커 M3 R4-1(2026-11-22) — 사진 제안 거절(0108 mall_builder_photo_proposal_reject)·되돌리기(0107 mall_builder_photo_apply_revert).
// 회원 세션으로 DB 함수만 부른다(권한·상태·잠금은 DB가 매번 판정 — 여기서 권한을 미리 판정하지 않음). 서버 키 0, 표 직접 쓰기 0.
// 응답 문구는 고정(lib/proposalDecide) — 원문 오류를 주소에 싣지 않는다.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { decideMessage, isProposalId, DECIDE_FAILED, type DecideKind } from "@/lib/proposalDecide";
import { slugError } from "@/lib/slug";

function go(slug: string, r: { ok: boolean; message: string }): never {
  // .bind 인자는 브라우저를 거쳐 오므로 몰 이름 형식을 다시 본다(틀리면 첫 화면으로)
  if (typeof slug !== "string" || slug !== slug.trim().toLowerCase() || slugError(slug) !== null) redirect("/");
  const base = `/s/${slug}/admin/products/proposals`;
  redirect(r.ok ? `${base}?ok=1&msg=${encodeURIComponent(r.message)}` : `${base}?error=${encodeURIComponent(r.message)}`);
}

async function decide(kind: DecideKind, slug: string, proposalId: string) {
  if (typeof slug !== "string" || slugError(slug) !== null) redirect("/");
  if (!isProposalId(proposalId)) go(slug, { ok: false, message: DECIDE_FAILED });
  const supabase = await createClient();
  let res: { data?: unknown; error?: unknown } | null = null;
  try {
    res = kind === "reject"
      ? await supabase.rpc("mall_builder_photo_proposal_reject", { p_id: proposalId })
      : await supabase.rpc("mall_builder_photo_apply_revert", { p_proposal: proposalId });
  } catch {
    res = null;
  }
  const r = decideMessage(kind, res);
  revalidatePath(`/s/${slug}/admin/products`, "layout");
  go(slug, r);
}

export async function rejectProposalAction(slug: string, proposalId: string) {
  await decide("reject", slug, proposalId);
}

export async function revertProposalAction(slug: string, proposalId: string) {
  await decide("revert", slug, proposalId);
}
