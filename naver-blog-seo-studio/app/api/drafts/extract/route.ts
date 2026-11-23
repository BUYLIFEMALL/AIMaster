import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { fetchPublicArticle } from "@/lib/safeFetch";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const input = await request.json().catch(() => null) as { url?: string } | null;
  const rawUrl = input?.url?.trim() ?? "";
  if (!rawUrl || rawUrl.length > 2_000) return NextResponse.json({ error: "가져올 블로그 주소를 입력해주세요." }, { status: 400 });

  let host = "unknown";
  let stage = "fetch-page";
  try {
    // 2026-11-23: 주소 검사·리디렉트·연결 고정은 공용 safe-fetch 사본을 쓰는 lib/safeFetch.ts에서 한다.
    const article = await fetchPublicArticle(rawUrl, 12_000, {
      strictFrame: true,
      onStage: (name, detail) => {
        stage = name === "naver-main-frame" ? "fetch-naver-main-frame" : "fetch-page";
        if (typeof detail.host === "string") host = detail.host;
        console.info(`[drafts/extract] ${name === "naver-main-frame" ? "Naver mainFrame response" : "response"} received`, detail);
      },
    });
    stage = "extract-body";
    if (article.body.length < 50) throw new Error("본문을 충분히 찾지 못했습니다. 글을 직접 붙여넣어주세요.");
    console.info("[drafts/extract] article extracted", { host, characters: article.body.length });
    return NextResponse.json({ article });
  } catch (error) {
    const message = error instanceof Error ? error.message : "글을 가져오는 중 오류가 발생했습니다.";
    console.error("[drafts/extract] failed", { host, stage, message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
