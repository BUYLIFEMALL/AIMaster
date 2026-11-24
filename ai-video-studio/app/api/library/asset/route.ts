import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/server";
import { signMemberAssetByRef } from "@/lib/memberAssets";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/**
 * 다른 프로그램(예: AI 인플루언서)이 만든 영상을 영상 합치기로 받는 입구 — /edit?asset=<sourceRef>.
 * 「내 자료함」(member_assets)에서 로그인 회원 본인 영상만 찾아 새 서명 주소를 돌려준다(남의 자료·지워진 자료는 404).
 * 서명 주소는 주소창에 싣지 않고 이 응답으로만 넘긴다.
 */
export async function GET(req: Request) {
  const { user, errorResponse } = await checkProgramAccessApi();
  if (errorResponse) return errorResponse;
  const ref = new URL(req.url).searchParams.get("ref") ?? "";
  const notFound = NextResponse.json(
    { error: "영상을 가져오지 못했습니다. 내 영상이 아니거나 지워졌을 수 있습니다. 원래 화면에서 MP4를 내려받아 「영상 넣기」로 넣어 주세요." },
    { status: 404, headers: { "Cache-Control": "private, no-store" } },
  );
  if (!ref || ref.length > 120) return notFound;
  try {
    const asset = await signMemberAssetByRef(createAdminClient(), user.id, ref);
    if (!asset || asset.kind !== "video" || !asset.playUrl || asset.localOnly) return notFound;
    return NextResponse.json(
      { url: asset.playUrl, title: asset.title, source: asset.sourceSlug },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "영상을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
  }
}
