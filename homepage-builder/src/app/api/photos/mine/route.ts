import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { listMyImages, signRefs } from "@/lib/userFiles";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** 이 회원이 AIMaster 여러 프로그램에서 만든 본인 그림(회원 폴더만). 다른 회원 자료는 보이지 않는다. */
export async function GET() {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const files = await listMyImages(a.user.id);
  const urls = await signRefs(a.user.id, files.map((f) => f.ref), 1800);
  return NextResponse.json({ items: files.filter((f) => urls.has(f.ref)).map((f) => ({ ...f, url: urls.get(f.ref) })) });
}
