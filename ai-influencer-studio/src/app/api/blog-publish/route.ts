import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { parseBlogRequest } from "@/lib/blog/blogRules";
import { publishToBlog } from "@/lib/blog/blogPublish";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 120;

// 워드프레스·구글 블로그 올리기 — 2026-11-23, SNS 담당 CC-SNS-01. 회원이 고른 방식(초안·바로 발행·예약)으로 공식 API 1회. 재시도 0.
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const parsed = parseBlogRequest(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const r = await publishToBlog(access.user.id, parsed.value);
  return NextResponse.json(r.body, { status: r.status });
}
