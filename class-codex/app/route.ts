import { renderPage } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

export const GET = async () => (await renderPage()) as Response;
