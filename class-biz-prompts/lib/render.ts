// © BUYLIFE (buylife.xyz). 로그인·이용 권한을 확인한 회원에게만 바이브코딩 업종별 프롬프트 화면을 내보낸다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireProgramAccess } from "@/lib/access";
import { APP_VERSION } from "@/lib/version";

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * 화면 틀에 회원 정보를 채운다. uid는 브라우저 자동 저장을 회원별로 나누는 데만 쓴다(R3).
 * 형식이 맞지 않으면 null을 넣어 화면이 저장·불러오기를 하지 않게 한다(다른 회원 저장분과 섞이지 않게).
 */
export function composePage(template: string, email: string, uid: string) {
  const uidJson = UUID.test(uid) ? JSON.stringify(uid) : "null";
  return template
    .replaceAll("{{email}}", () => esc(email))
    .replaceAll("{{version}}", () => APP_VERSION)
    .replaceAll("{{uid_json}}", () => uidJson);
}

export async function renderPage(file: "app.html" | "booking.html" | "ledger.html" = "app.html") {
  const user = await requireProgramAccess();
  const email = (user as { email?: string }).email ?? "";
  const template = await readFile(join(process.cwd(), "content", file), "utf8");
  return new Response(composePage(template, email, user.id), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
