// © BUYLIFE (buylife.xyz). 화면 한 장을 조립한다. 서버(render.ts)와 로컬 미리보기가 같이 쓴다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { catalog, findItem } from "./catalog/index.ts";

export type View = { kind: "list" } | { kind: "detail"; slug: string } | { kind: "guide" };

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** 스크립트 안에 넣는 JSON: </script> 로 끊기지 않게 < 를 바꾼다 */
const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

export const PROGRAM_NAME = "바이브코딩 디자인/UI 바이블";

export function titleFor(view: View) {
  if (view.kind === "detail") {
    const it = findItem(view.slug);
    return it ? `${it.ko} (${it.en}) · ${PROGRAM_NAME}` : `찾을 수 없는 항목 · ${PROGRAM_NAME}`;
  }
  if (view.kind === "guide") return `사용 매뉴얼 · ${PROGRAM_NAME}`;
  return `${PROGRAM_NAME} — 화면 이름을 몰라도 찾고, 눌러 보고, AI 프롬프트 복사`;
}

const CAT_ICONS: Record<string, string> = {
  layout: "📐",
  nav: "🧭",
  button: "🔘",
  form: "📝",
  popup: "💬",
  card: "🃏",
  table: "📊",
  chart: "📈",
  work: "📋",
  motion: "✨",
  loading: "⏳",
  search: "🔍",
  chat: "🤖",
  account: "👤",
  shop: "🛍️",
};

/** 왼쪽 메뉴의 분류 목록(B안). 링크라서 스크립트 없이도(사용 매뉴얼 화면 포함) 이동된다. 지금 분류는 표시한다 */
export function navHtml(activeCat: string | null) {
  const { categories, items } = catalog;
  let html = "";
  for (const c of categories) {
    const n = items.filter((i) => i.cat === c.id).length;
    if (!n) continue;
    const on = c.id === activeCat;
    const ic = CAT_ICONS[c.id] ?? "📄";
    html += `<a class="tc${on ? " on" : ""}" href="/?cat=${c.id}" data-cat="${c.id}"${on ? ` aria-current="true"` : ""}><span><i class="tc-ic" aria-hidden="true">${ic}</i> ${esc(c.name)}</span><em>${n}</em></a>`;
  }
  return `<nav class="cats" id="tree" aria-label="분류">${html}</nav>`;
}

export async function composePage(view: View, email: string, root = process.cwd()) {
  const read = (name: string) => readFile(join(root, "content", name), "utf8");
  const [shell, css, js] = await Promise.all([read("shell.html"), read("style.css"), read("app.js")]);
  let body: string;
  if (view.kind === "guide") {
    body = await read("guide.html");
  } else {
    const boot = { view: view.kind, slug: view.kind === "detail" ? view.slug : null };
    body = `<main id="app" class="wrap" aria-live="polite"></main>\n<script>window.SWN=${safeJson(catalog)};window.SWN_BOOT=${safeJson(boot)};</script>\n<script>${js}</script>`;
  }
  return shell
    .replace("{{title}}", () => esc(titleFor(view)))
    .replace("{{css}}", () => css)
    .replace("{{nav}}", () => navHtml(view.kind === "detail" ? findItem(view.slug)?.cat ?? null : null))
    .replace("{{body}}", () => body)
    .replaceAll("{{email}}", () => esc(email));
}
