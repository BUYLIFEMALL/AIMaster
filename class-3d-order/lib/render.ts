// © BUYLIFE (buylife.xyz). 로그인·이용 권한을 확인한 회원에게만 바이브코딩 3D 프롬프트 화면을 내보낸다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireProgramAccess } from "@/lib/access";
import { PAGES } from "@/lib/pages";
import { APP_VERSION } from "@/lib/version";

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * 화면 틀에 회원 정보를 채운다. uid는 내 상품 3D 프롬프트의 브라우저 자동 저장을 회원별로 나누는 데만 쓴다.
 * 형식이 맞지 않으면 null을 넣어 화면이 저장·불러오기를 하지 않게 한다(다른 회원 저장분과 섞이지 않게).
 */
export function composePage(template: string, email: string, uid: string) {
  const uidJson = UUID.test(uid) ? JSON.stringify(uid) : "null";
  return template
    .replaceAll("{{email}}", () => esc(email))
    .replaceAll("{{version}}", () => APP_VERSION)
    .replaceAll("{{uid_json}}", () => uidJson);
}

/** page 가 없으면 목록 화면(index), 있으면 목록에 있는 화면만. 목록 밖은 null(호출한 쪽이 404). */
export async function renderPage(page?: string) {
  const name = page ?? "index";
  if (page !== undefined && !PAGES.has(page)) return null;
  const user = await requireProgramAccess();
  const email = (user as { email?: string }).email ?? "";
  const template = await readFile(join(process.cwd(), "content", `${name}.html`), "utf8");
  return new Response(composePage(template, email, user.id), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
