// © BUYLIFE (buylife.xyz). 로그인·이용 권한을 확인한 회원에게만 바이브코딩 애니메이션 프롬프트 화면을 내보낸다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireProgramAccess } from "@/lib/access";
import { PAGES } from "@/lib/pages";
import { APP_VERSION } from "@/lib/version";

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 화면 틀에 회원 이메일과 버전을 채운다(이 사전은 브라우저 저장을 쓰지 않는다). */
export function composePage(shell: string, page: string, slug: string, email: string) {
  const menu = `class="aim-sb-catbtn" href="${slug === "diff" ? "/" : `/${slug}`}"`;
  return shell
    .replace("{{page}}", () => page)
    .replaceAll("{{title}}", () => (slug === "diff" ? "🎬 바이브코딩 애니메이션 바이블" : `${PAGES[slug]} · 바이브코딩 애니메이션 바이블`))
    .replaceAll("{{path}}", () => (slug === "diff" ? "/" : `/${slug}`))
    .replace(menu, () => menu.replace('btn"', 'btn is-active" aria-current="page"'))
    .replaceAll("{{email}}", () => esc(email)).replaceAll("{{version}}", () => APP_VERSION);
}

/** 틀(content/shell.html)에 메뉴별 페이지(content/pages/<주소>.html)를 끼워 내보낸다. */
export async function renderPage(slug = "diff") {
  if (!Object.hasOwn(PAGES, slug)) return new Response("없는 페이지입니다.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const user = await requireProgramAccess();
  const email = (user as { email?: string }).email ?? "";
  const dir = join(process.cwd(), "content");
  const [shell, page] = await Promise.all([
    readFile(join(dir, "shell.html"), "utf8"),
    readFile(join(dir, "pages", slug === "diff" ? "index.html" : `${slug}.html`), "utf8"),
  ]);
  return new Response(composePage(shell, page, slug, email), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
