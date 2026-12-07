import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { SCHEDULER_POSTS_TABLE } from "@/lib/instagram/schedulerConfig";
import { loadBoard, type BoardDb } from "@/lib/boardQueries";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 📋 상황판 전용 읽기(웹툰 전용, 2026-12-07) — 다가오는 예약(지금 이후만·정확한 전체 수)·최근 7일 게시·최근 게시·최근 실패를 GET 한 번으로.
// 공용 기준 코드 /api/instagram/posts(insta-posts-route)는 그대로 두고 이 라우트만 상황판이 부른다. 본인 행만 읽고 쓰지 않는다.
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const board = await loadBoard(createAdminClient() as unknown as BoardDb, SCHEDULER_POSTS_TABLE, access.user.id);
  return NextResponse.json(board);
}
