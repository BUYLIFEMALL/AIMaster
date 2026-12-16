// 이관 후보 middleware.ts를 그대로 변환해, 옛 주소 이동(경로·쿼리 보존)과 /api 비이동을 확인한다.
import fs from "node:fs"; import ts from "file:///D:/AIMaster/node_modules/typescript/lib/typescript.js";
const src = fs.readFileSync(process.argv[2], "utf8");
let js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
js = js.replace(/^import .*$/gm, "");
const head = `const NextResponse={redirect:(u,s)=>({redirect:String(u),status:s}),next:()=>({next:true,cookies:{set(){}}})};
const createServerClient=()=>({auth:{getUser:async()=>({data:{user:{id:"u"}}})}});const cookieDomainForHost=()=>undefined;`;
const mod = await import("data:text/javascript;base64," + Buffer.from(head + js).toString("base64"));
const req = (host, path, method = "GET") => { const u = new URL("https://" + host + path); return { method, headers: new Map([["host", host]]), nextUrl: { pathname: u.pathname, search: u.search }, cookies: { getAll: () => [], set() {} }, url: u.href }; };
const cases = [["screen-word-note.buylife.xyz","/?view=all"],["screen-word-note.buylife.xyz","/?view=fav"],["screen-word-note.buylife.xyz","/?cat=layout"],["screen-word-note.buylife.xyz","/u/data-table"],["screen-word-note.buylife.xyz","/guide"],["screen-word-note.buylife.xyz","/robots.txt"],["screen-word-note.buylife.xyz","/api/favorites","PUT"],["screen-word-note.buylife.xyz","/api/favorites"],["screen-word-note.buylife.xyz","/logout","POST"],["x-buylife.vercel.app","/u/a?b=1"],["class-ui-dict.buylife.xyz","/?view=all"]];
for (const [h,p,m] of cases) { const r = await mod.middleware(req(h,p,m)); console.log((m||"GET").padEnd(4), h.padEnd(30), p.padEnd(16), "→", r.redirect ? r.status + " " + r.redirect : "이동 없음"); }
