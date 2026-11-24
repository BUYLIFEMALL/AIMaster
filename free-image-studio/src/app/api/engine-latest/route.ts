import { NextResponse } from "next/server";
import { ENGINE_MANIFEST_URL, parseLatest } from "@/lib/studio/engineDownload";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 「내 PC 엔진」 화면의 최신 버전 표시 — 무료음악 사이트의 공개 engine-latest.json을 읽어 필요한 칸만 돌려준다(못 읽으면 latest: null).
export async function GET() {
  try {
    const res = await fetch(ENGINE_MANIFEST_URL, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    return NextResponse.json({ latest: res.ok ? parseLatest(await res.json()) : null });
  } catch {
    return NextResponse.json({ latest: null });
  }
}
