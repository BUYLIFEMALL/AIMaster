import { NextResponse, type NextRequest } from "next/server";
import { renderPage } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

/** 왼쪽 메뉴별 페이지(/extreme, /cards …). 첫 메뉴는 "/" 한 주소만 쓴다. */
export const GET = async (req: NextRequest, { params }: { params: { page: string } }) =>
  params.page === "diff" ? NextResponse.redirect(new URL("/", req.url), 308) : ((await renderPage(params.page)) as Response);
