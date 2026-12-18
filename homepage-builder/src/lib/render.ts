import type { BlockCode } from "./blockSource";

export type Area = "header" | "content" | "footer";
export type RenderBlock = { code: BlockCode; area: Area };

const KIT_CSS = ["/kit/css/plugin.css", "/kit/css/setting.css", "/kit/css/aimaster.css", "/kit/icon/AIMaster-Icon.css"];
// 원본 공개 페이지와 같은 순서(plugin → setting → aimaster). jQuery는 plugin.js 안에 들어 있다.
const KIT_JS = ["/kit/js/plugin.js", "/kit/js/setting.js", "/kit/js/aimaster.js"];
const FONT_CSS = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css";

/** 블록 안의 상대 이미지 주소(../../resources/images/x.webp 등)를 자산 주소로 바꾼다. */
export function rewriteAssetPaths(src: string, templateId: number, base: string): string {
  return src.replace(/((?:\.\.\/)+)(?:resources\/)?(images|icons|videos)\//g, `${base}/assets/${templateId}/resources/$2/`);
}

/** 블록 최상위 div에 블록 id를 붙인다(블록 JS가 [id='…']로 자기 블록을 찾는다). */
export function withBlockId(html: string, id: string): string {
  return html.replace(/^(\s*<div\s+class="[^"]*")/, `$1 id="${id}"`);
}

function escapeScript(js: string): string {
  return js.replace(/<\/script/gi, "<\\/script");
}

function escapeStyle(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

/** 블록들을 헤더·본문·푸터 순서로 이어 붙인 완성 HTML 문서를 만든다(미리보기·내보내기 공용). */
export function buildDocument(blocks: RenderBlock[], opts: { title: string; assetBase: string }): string {
  const parts: Record<Area, string[]> = { header: [], content: [], footer: [] };
  const css: string[] = [];
  const js: string[] = [];
  for (const { code, area } of blocks) {
    const html = withBlockId(rewriteAssetPaths(code.html || "", code.templateId, opts.assetBase), code.id);
    parts[area].push(html);
    if (code.css) css.push(rewriteAssetPaths(code.css, code.templateId, opts.assetBase));
    if (code.js) js.push(code.js);
  }
  const title = opts.title.replace(/[<>&"]/g, "");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="format-detection" content="telephone=no" />
<title>${title}</title>
<!-- 홈페이지 제작 자동화 구성 요소 © BUYLIFE. 무단 복제·추출·재배포·분석 금지. https://www.buylife.xyz/terms -->
<link rel="stylesheet" href="${FONT_CSS}" />
${KIT_CSS.map((h) => `<link rel="stylesheet" href="${h}" />`).join("\n")}
<style>${escapeStyle(css.join("\n"))}</style>
</head>
<body>
<header class="am-layout-header">${parts.header.join("\n")}</header>
<main class="am-layout-main">${parts.content.join("\n")}</main>
<footer class="am-layout-footer">${parts.footer.join("\n")}</footer>
${KIT_JS.map((s) => `<script src="${s}"></script>`).join("\n")}
<script>${escapeScript(js.join("\n;\n"))}</script>
</body>
</html>`;
}
