// 블로그 프로그램의 모든 API·서버 액션이 공통 이용 권한 판정을 거치는지 검사한다(읽기만, 외부 호출 0).
// 실행: node --test scripts/check-blog-api-access.test.mjs
//
// 새 API가 실패하면 그 프로그램의 판정 함수(아래 guards)를 호출한다.
// 로그인 전에 실행돼야 하는 등 정말 공개여야 할 때만 publicExports에 이유와 함께 적는다.
// 한계: 판정 함수를 「부르는지」를 본다. 결과를 올바르게 쓰는지·소유자 조건은 각 프로그램 시험이 본다.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// 루트에 설치가 없는 PC도 있어 블로그 프로그램의 typescript를 빌려 쓴다.
const ts = createRequire(path.join(root, "naver-blog-seo-studio/package.json"))("typescript");

const API = ["checkProgramAccessApi", "requireProgramAccess"];
const CRON = "CRON_SECRET";
const SIGN = "로그인·로그아웃은 권한 판정보다 먼저 실행된다";

const PROGRAMS = {
  "naver-blog-agent": {
    guards: [...API, "checkAccessScopeApi", "evaluateAccessScope", "authenticateExtension", CRON],
    publicExports: {
      "src/app/api/extension/version/route.ts#GET": "설치된 확장이 최신 버전 번호만 읽는다",
      "src/lib/actions/auth.ts#*": SIGN,
    },
  },
  "naver-blog-seo-studio": { guards: [...API, "verifyExtensionToken", CRON] },
  "ai-auto-blog": {
    guards: [...API, "verifyExtensionToken", CRON],
    publicExports: { "app/auth/confirm/route.ts#GET": SIGN, "app/auth/actions.ts#*": SIGN },
  },
  "naver-blog-allinone": {
    guards: [...API, "authorize", CRON],
    publicExports: { "src/lib/actions/auth.ts#*": SIGN },
  },
  "blog-workroom": {
    guards: [...API, "guard", CRON],
    publicExports: { "src/app/api/auth/logout/route.ts#POST": SIGN },
  },
  "blog-keyword": {
    guards: [...API, "guardRoute"],
    publicExports: { "src/app/api/auth/logout/route.ts#POST": SIGN },
  },
  "tistory-auto-blog": {
    guards: [...API, "verifyExtensionToken", CRON],
    publicExports: { "app/auth/confirm/route.ts#GET": SIGN, "app/auth/actions.ts#*": SIGN },
  },
  "blog-content-maker": {
    guards: [...API, "guard", "checkProgramAccess"],
    publicExports: { "src/app/api/auth/logout/route.ts#POST": SIGN },
  },
  "wp-blogger-auto": {
    guards: [...API, CRON],
    publicExports: { "src/lib/actions/auth.ts#*": SIGN },
  },
  "blog-neighbor-care": {
    // 이 프로그램은 판정 함수를 *Dependencies에 담아 handler 공장에 넣는다(아래 연결 시험이 내용을 확인).
    guards: [...API, "authorizeMember", "authorizeProgramUser", "analysisDependencies", "readerDependencies", "importDependencies", "executionDependencies", CRON],
    publicExports: {
      "src/app/api/auth/logout/route.ts#POST": SIGN,
      "src/app/api/extension/version/route.ts#GET": "설치된 확장이 최신 버전 번호만 읽는다",
    },
  },
};

// 어디에 있든 건너뛰는 폴더와, 프로그램 맨 위에 있을 때만 건너뛰는 폴더(app/api/extension은 검사 대상).
const SKIP_DIRS = new Set(["node_modules", ".next", ".vercel"]);
const SKIP_TOP = new Set(["KIT", "extension", "public", "scripts", "tests", "docs"]);
const HTTP = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

function sourceFiles(dir, top = true) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) || (top && SKIP_TOP.has(entry.name)) ? [] : sourceFiles(full, false);
    return /\.[cm]?[jt]sx?$/.test(entry.name) && !entry.name.endsWith(".d.ts") ? [full] : [];
  });
}

const startsWithDirective = (statements, text) => {
  for (const s of statements ?? []) {
    if (!ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression)) return false;
    if (s.expression.text === text) return true;
  }
  return false;
};

/** 파일 하나에서 판정 없이 열려 있는 진입점 이름을 돌려준다. */
export function unguardedEntries(fileName, source, guards) {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const isRoute = /(^|[\\/])route\.[cm]?[jt]sx?$/.test(fileName);
  const isActions = startsWithDirective(file.statements, "use server");
  const local = new Map();
  const entries = new Map();
  const add = (name, node) => {
    if (isActions || (isRoute && HTTP.has(name))) entries.set(name, node);
  };

  for (const s of file.statements) {
    const exported = s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (ts.isFunctionDeclaration(s)) {
      const name = s.name?.text ?? "default";
      local.set(name, s);
      if (exported) add(name, s);
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        const name = d.name.getText(file);
        if (d.initializer) local.set(name, d.initializer);
        if (exported) add(name, d.initializer ?? d);
      }
    }
  }
  for (const s of file.statements) {
    if (!ts.isExportDeclaration(s) || s.isTypeOnly || !s.exportClause || !ts.isNamedExports(s.exportClause)) continue;
    // 다른 파일에서 그대로 다시 내보낸 것은 여기서 확인할 수 없으므로 열린 것으로 본다.
    for (const e of s.exportClause.elements) add(e.name.text, s.moduleSpecifier ? e : local.get((e.propertyName ?? e.name).text) ?? e);
  }
  // 컴포넌트 안에 적은 서버 액션
  const findInline = (node) => {
    if (ts.isFunctionLike(node) && node.body && ts.isBlock(node.body) && startsWithDirective(node.body.statements, "use server")) {
      entries.set(`inline@${file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1}`, node);
    }
    ts.forEachChild(node, findInline);
  };
  findInline(file);

  const guarded = (node, seen = new Set()) => {
    if (seen.has(node)) return false;
    seen.add(node);
    // 주석·문자열에 이름만 적힌 것은 세지 않도록 식별자만 본다.
    if (ts.isIdentifier(node)) {
      if (guards.includes(node.text)) return true;
      const target = local.get(node.text);
      if (target && guarded(target, seen)) return true;
    }
    if (ts.isTypeNode(node)) return false;
    return Boolean(ts.forEachChild(node, (child) => guarded(child, seen) || undefined));
  };
  const only405 = (node) => {
    const text = node.getText(file).replace(/\s+/g, "");
    return text.length < 180 && /newResponse\(null,\{status:405/.test(text) && !text.includes("await");
  };

  return [...entries].filter(([, node]) => !only405(node) && !guarded(node)).map(([name]) => name);
}

for (const [program, config] of Object.entries(PROGRAMS)) {
  test(`${program}: every API and server action goes through the access check`, () => {
    const base = path.join(root, program);
    const files = sourceFiles(base);
    assert.ok(files.some((f) => /[\\/]route\.[cm]?[jt]sx?$/.test(f)), "API 파일을 찾지 못했습니다(폴더 구조 확인).");

    const allowed = config.publicExports ?? {};
    const used = new Set();
    const open = [];
    for (const full of files) {
      const source = readFileSync(full, "utf8");
      if (!/[\\/]route\.[cm]?[jt]sx?$/.test(full) && !source.includes("use server")) continue;
      const rel = path.relative(base, full).replaceAll("\\", "/");
      for (const name of unguardedEntries(rel, source, config.guards)) {
        const key = [`${rel}#${name}`, `${rel}#*`].find((k) => k in allowed);
        if (key) used.add(key);
        else open.push(`${program}/${rel}#${name}`);
      }
    }
    assert.deepEqual(open, [], "이용 권한 판정이 없는 진입점");
    assert.deepEqual(Object.keys(allowed).filter((k) => !used.has(k)), [], "더는 필요 없는 예외(목록에서 지울 것)");
  });
}

test("wrapper guards still reach the program access check", () => {
  for (const [file, pattern] of [
    ["naver-blog-agent/src/lib/extensionBridge.ts", /await evaluateAccessScope\(/],
    ["naver-blog-allinone/src/lib/apiAccess.ts", /await checkProgramAccess\(/],
    ["blog-workroom/src/lib/route.ts", /await checkProgramAccessApi\(/],
    ["blog-content-maker/src/lib/route.ts", /await checkProgramAccessApi\(/],
    ["blog-keyword/src/lib/aiRoute.ts", /await checkProgramAccessApi\(/],
    ["ai-auto-blog/utils/extensionAuth.ts", /await checkProgramAccess\(/],
    ["tistory-auto-blog/utils/extensionAuth.ts", /await checkProgramAccess\(/],
    ["naver-blog-seo-studio/lib/extensionAuth.ts", /if \(!allowed\) return null/],
    ["blog-neighbor-care/src/lib/access.ts", /await checkProgramAccess\(/],
    ["blog-neighbor-care/src/lib/analysis/server.ts", /member:\s*authorizeMember/],
    ["blog-neighbor-care/src/lib/reader/server.ts", /member:\s*authorizeMember/],
    ["blog-neighbor-care/src/lib/execution/server.ts", /member:\s*authorizeProgramUser/],
  ]) {
    assert.match(readFileSync(path.join(root, file), "utf8"), pattern, file);
  }
});

test("the scanner catches open entries and accepts guarded ones", () => {
  const scan = (name, source) => unguardedEntries(name, source, ["check"]);
  assert.deepEqual(scan("a/route.ts", "export async function GET(){ return load() }"), ["GET"]);
  assert.deepEqual(scan("a/route.ts", "export async function GET(){ await check() }\nexport const POST = async () => load()"), ["POST"]);
  assert.deepEqual(scan("a/route.ts", "import { check } from 'x'\n// check()\nexport function GET(){ return 'check' }"), ["GET"]);
  assert.deepEqual(scan("a/route.ts", "export { GET } from './other'"), ["GET"]);
  assert.deepEqual(scan("a.ts", "'use server'\nexport async function save(){ return write() }"), ["save"]);
  assert.deepEqual(scan("a.tsx", "export function Page(){ async function act(){ 'use server'; await write() } return act }"), ["inline@1"]);
  assert.deepEqual(scan("a/route.ts", "async function run(){ await check() }\nexport const POST = () => run()"), []);
  assert.deepEqual(scan("a/route.ts", "export const POST = createHandler(check)"), []);
  assert.deepEqual(scan("a/route.ts", "const GETx = () => check()\nexport { GETx as GET }"), []);
});

test("nested extension API folders are scanned, the packaged extension is not", () => {
  const base = path.join(root, "tistory-auto-blog");
  const files = sourceFiles(base).map((f) => path.relative(base, f).replaceAll(path.sep, "/"));
  assert.ok(files.includes("app/api/extension/whoami/route.ts"));
  assert.ok(!files.some((f) => f.startsWith("extension/")));
});
