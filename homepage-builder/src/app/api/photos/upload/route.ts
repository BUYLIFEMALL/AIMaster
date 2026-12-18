import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { loadProject } from "@/lib/projectServer";
import { saveUserFile, signRefs } from "@/lib/userFiles";
import { errorResponse } from "../../ai/errors";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
const MAX = 4 * 1024 * 1024; // 서버 요청 한도(4.5MB) 안
const TYPES = ["image/webp", "image/png", "image/jpeg", "image/gif"];

/** 내 사진 올리기(회원 폴더, 용량 확인) 또는 외부 무료 사진을 내 공간에 저장(url). */
export async function POST(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  try {
    const ct = req.headers.get("content-type") ?? "";
    let projectId = "", data: Uint8Array, type: string;
    if (ct.includes("application/json")) {
      const b = (await req.json()) as { projectId?: string; url?: string };
      projectId = String(b.projectId ?? "");
      const url = String(b.url ?? "");
      if (!/^https:\/\/(images\.unsplash\.com|images\.pexels\.com|pixabay\.com|cdn\.pixabay\.com)\//.test(url)) return NextResponse.json({ error: "가져올 수 없는 주소입니다." }, { status: 400 });
      const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      type = r.headers.get("content-type")?.split(";")[0] ?? "";
      data = new Uint8Array(await r.arrayBuffer());
      if (!r.ok) return NextResponse.json({ error: "사진을 받지 못했습니다." }, { status: 502 });
    } else {
      const form = await req.formData();
      projectId = String(form.get("projectId") ?? "");
      const file = form.get("file");
      if (!(file instanceof File)) return NextResponse.json({ error: "파일을 골라 주세요." }, { status: 400 });
      type = file.type; data = new Uint8Array(await file.arrayBuffer());
    }
    if (!TYPES.includes(type)) return NextResponse.json({ error: "webp·png·jpg·gif 그림만 올릴 수 있습니다." }, { status: 400 });
    if (data.length > MAX) return NextResponse.json({ error: "4MB 이하 그림만 올릴 수 있습니다." }, { status: 400 });
    if (!(await loadProject(a.user.id, projectId))) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
    const ref = await saveUserFile(a.user.id, projectId, data, type);
    const url = (await signRefs(a.user.id, [ref])).get(ref);
    return NextResponse.json({ ref, url });
  } catch (e) {
    return errorResponse(e);
  }
}
