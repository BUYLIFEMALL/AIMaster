import { NextResponse } from "next/server";
import { cleanupExpired } from "@/lib/userFiles";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

/** 하루 한 번: 일반 회원의 30일 지난 회원 파일 정리(관리자·시험·저장 구독 회원 제외). 운영 정리 작업. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "권한이 없습니다." }, { status: 401 });
  return NextResponse.json(await cleanupExpired(30));
}
