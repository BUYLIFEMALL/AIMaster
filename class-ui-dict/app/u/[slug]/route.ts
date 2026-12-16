import { findItem } from "@/lib/catalog";
import { renderPage } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

export const GET = (_req: Request, { params }: { params: { slug: string } }) =>
  renderPage({ kind: "detail", slug: params.slug }, findItem(params.slug) ? 200 : 404);
