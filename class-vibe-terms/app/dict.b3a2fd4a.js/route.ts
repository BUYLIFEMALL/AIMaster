// © BUYLIFE (buylife.xyz). 용어 193개 데이터(window.DICT)를 로그인·이용 권한을 확인한 회원에게만 내보낸다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { checkProgramAccessApi } from "@/lib/access";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) {
    return new Response(`/* ${access.error} */`, {
      status: access.status,
      headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "private, no-store" },
    });
  }
  const body = await readFile(join(process.cwd(), "content", "dict.b3a2fd4a.js"), "utf8");
  return new Response(body, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "private, no-store" },
  });
}
