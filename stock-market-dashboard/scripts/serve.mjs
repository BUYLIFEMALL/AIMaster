// 합성 미리보기 전용 로컬 서버 — 의존성 없음, 127.0.0.1에서만 연다.
// 세 화면(S3·S1·S4) HTML에서 시작해 실제로 불러오는 파일(<link>·<script>·import)만 따라가 허용 목록을 만든다.
// 목록에 없는 경로(저장소 루트, tests/, docs/, NOTICE, 다른 src 파일 등)는 모두 404. 외부 요청·키·자료 저장 없음.
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { dirname, extname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "127.0.0.1";
const ENTRIES = ["/public/index.html", "/public/radar.html", "/public/drafts.html"];
const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

// 상대 경로만 따라간다. 바깥 주소(http:, //)나 ROOT 밖으로 나가는 경로는 목록에 넣지 않는다.
export function buildAllowList(root = ROOT, entries = ENTRIES) {
  const allowed = new Set();
  const queue = [...entries];
  while (queue.length) {
    const url = queue.shift();
    if (allowed.has(url)) continue;
    const file = join(root, url);
    if (!existsSync(file)) throw new Error(`불러오는 파일이 없습니다: ${url}`);
    allowed.add(url);
    const text = readFileSync(file, "utf8");
    const refs = extname(url) === ".html"
      ? [...text.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)].map((m) => m[1])
      : extname(url) === ".mjs"
        ? [...text.matchAll(/^\s*import\s[^"']*["']([^"']+)["']/gm)].map((m) => m[1])
        : [];
    for (const ref of refs) {
      if (!ref.startsWith("./") && !ref.startsWith("../")) continue;
      const next = posix.normalize(posix.join(posix.dirname(url), ref));
      if (!next.startsWith("/") || next.includes("..") || !TYPES[extname(next)]) continue;
      queue.push(next);
    }
  }
  return allowed;
}

export function createPreviewServer(allowed = buildAllowList(), root = ROOT) {
  return createServer((req, res) => {
    const send = (code, body = "", type = "text/plain; charset=utf-8", extra = {}) => {
      res.writeHead(code, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-store", ...extra });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    if (req.method !== "GET" && req.method !== "HEAD") return send(405, "허용하지 않는 요청입니다.", undefined, { allow: "GET, HEAD" });
    let path;
    try { path = decodeURIComponent(new URL(req.url, "http://localhost").pathname); } catch { return send(400, "잘못된 주소입니다."); }
    if (path === "/" || path === "/public" || path === "/public/") return send(302, "", undefined, { location: "/public/index.html" });
    if (!allowed.has(path)) return send(404, "미리보기에 쓰지 않는 경로입니다.");
    send(200, readFileSync(join(root, path)), TYPES[extname(path)]);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? process.argv[2] ?? 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`포트 번호가 맞지 않습니다: ${port}`);
  const allowed = buildAllowList();
  createPreviewServer(allowed).listen(port, HOST, () => {
    console.log(`합성 미리보기: http://${HOST}:${port}/public/index.html (허용 파일 ${allowed.size}개, 이 PC에서만 열림)`);
  });
}
