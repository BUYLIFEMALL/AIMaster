// © BUYLIFE (buylife.xyz). 로그인·이용 권한을 확인한 회원에게만 Claude Code(클로드 코드) 바이블 화면을 내보낸다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireProgramAccess } from "@/lib/access";
import { APP_VERSION } from "@/lib/version";

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 화면 틀에 회원 이메일과 버전을 채운다(이 공부자료는 브라우저 저장을 쓰지 않는다). */
export function composePage(template: string, email: string) {
  return template.replaceAll("{{email}}", () => esc(email)).replaceAll("{{version}}", () => APP_VERSION);
}

/** 한 화면짜리 공부자료: content/index.html 하나만 내보낸다. */
export async function renderPage() {
  const user = await requireProgramAccess();
  const email = (user as { email?: string }).email ?? "";
  const template = await readFile(join(process.cwd(), "content", "index.html"), "utf8");
  return new Response(composePage(template, email), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
