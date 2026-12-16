// 로컬 미리보기 전용(로그인 없이). 운영과 같은 composePage 로 화면을 만든다.
import { createServer } from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
// 사용: node scripts/preview.mjs [프로그램 폴더]  (인자 없으면 이 프로그램 폴더, 포트 4815, 로그인 없이 화면만)
const ROOT = (process.argv[2] || fileURLToPath(new URL("..", import.meta.url))).replace(/[\\/]$/, "");
const { composePage } = await import(pathToFileURL(ROOT + "/lib/compose.ts").href);
const port = 4815;
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let view;
    if (url.pathname === "/") view = { kind: "list" };
    else if (url.pathname === "/guide") view = { kind: "guide" };
    else if (url.pathname.startsWith("/u/")) view = { kind: "detail", slug: decodeURIComponent(url.pathname.slice(3)) };
    else { res.writeHead(404); return res.end("not found"); }
    const html = await composePage(view, "preview@example.com", ROOT);
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); }
}).listen(port, () => console.log("preview on http://localhost:" + port));
