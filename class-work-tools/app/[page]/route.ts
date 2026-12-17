import { notFound } from "next/navigation";
import { renderPage } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { page: string } }) {
  const res = await renderPage(params.page);
  if (!res) notFound();
  return res;
}
