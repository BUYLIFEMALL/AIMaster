import { NextResponse } from "next/server";
import { ENGINE_FALLBACK_URL, ENGINE_MANIFEST_URL, engineInstallerUrl } from "@/lib/studio/engineDownload";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 「엔진 받기」 — 최신 엔진 설치 파일로 바로 보낸다(무료음악 사이트 로그인 불필요). 정보를 못 읽으면 엔진 안내 화면으로.
export async function GET() {
  try {
    const res = await fetch(ENGINE_MANIFEST_URL, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    const target = res.ok ? engineInstallerUrl(await res.json()) : null;
    return NextResponse.redirect(target ?? ENGINE_FALLBACK_URL, 302);
  } catch {
    return NextResponse.redirect(ENGINE_FALLBACK_URL, 302);
  }
}
