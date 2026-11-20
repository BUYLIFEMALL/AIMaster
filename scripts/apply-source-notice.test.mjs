// apply-source-notice.mjs 「로그인 미들웨어가 고지 파일을 막음」 정적 추정 시험(2026-11-20 NOTICE-MW-CHECK, A2: 맥미니 검수 반영).
// 실행: node --test scripts/apply-source-notice.test.mjs  (저장소 파일 읽기 + OS 임시 폴더만 씀, 네트워크 없음)
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { classifyMiddleware, middlewareNoticeProblem, noticeProblems } from "./apply-source-notice.mjs";

// 같은 뼈대 앱의 실제 모양(공개 경로 밖이면 /login 으로) — 고지 통과 처리 없음
const SKELETON = (matcher, head = "", early = "") => `
import { NextResponse, type NextRequest } from "next/server";
${head}
const PUBLIC_PATHS = ["/login", "/signup"];
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
${early}
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));
  if (!user && !isPublicPath && pathname !== "/") {
    const redirectUrl = new URL("/login", request.url);
    return NextResponse.redirect(redirectUrl);
  }
  return NextResponse.next();
}
export const config = { ${matcher} };
`;
const IMG_ONLY = 'matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|.*\\\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]';
const HELPER_IMPORT = 'import { isNoticeFile } from "./lib/noticeFiles";';
const HELPER_EARLY = "  if (isNoticeFile(request.nextUrl.pathname)) {\n    return NextResponse.next();\n  }";

// ── 진짜 양성(정상 경고 회귀) ──
test("진짜 양성 — 이미지만 빼는 matcher + 거부 기본 로그인 이동 → 두 경로 모두 막힘", () => {
  const r = classifyMiddleware(SKELETON(IMG_ONLY));
  assert.equal(r.verdict, "blocks", r.reason);
  assert.equal(r.paths["/robots.txt"], "blocks");
  assert.equal(r.paths["/ai.txt"], "blocks");
});

test("matcher 가 없으면 모든 경로에 돌므로 막힘", () => {
  assert.equal(classifyMiddleware(SKELETON("runtime: 'nodejs'")).verdict, "blocks");
});

// ── 경로별 판정 ──
test("경로별 — robots 만 바로 통과시키면 ai 는 여전히 막힘", () => {
  const r = classifyMiddleware(SKELETON(IMG_ONLY, "", '  if (pathname === "/robots.txt") return NextResponse.next();'));
  assert.equal(r.paths["/robots.txt"], "ok:통과 처리");
  assert.equal(r.paths["/ai.txt"], "blocks");
  assert.equal(r.verdict, "blocks");
});

test("경로별 — 두 경로 모두 바로 통과(글자 비교·includes)면 ok", () => {
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", '  if (pathname === "/robots.txt" || pathname === "/ai.txt") { return NextResponse.next(); }')).verdict, "ok");
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", '  if (["/robots.txt", "/ai.txt"].includes(pathname)) return NextResponse.next();')).verdict, "ok");
});

test("경로별 — matcher 가 robots.txt 만 빼면 ai 는 막힘", () => {
  const m = 'matcher: ["/((?!_next/static|robots\\\\.txt$).*)"]';
  const r = classifyMiddleware(SKELETON(m));
  assert.equal(r.paths["/robots.txt"], "ok:matcher 가 뺌");
  assert.equal(r.paths["/ai.txt"], "blocks");
});

test("isNoticeFile — 불러온 모듈의 경로 목록대로 경로별 판정, 목록을 못 읽으면 판정 불가", () => {
  const src = SKELETON(IMG_ONLY, HELPER_IMPORT, HELPER_EARLY);
  assert.equal(classifyMiddleware(src, ["/robots.txt", "/ai.txt"]).verdict, "ok");
  const onlyRobots = classifyMiddleware(src, ["/robots.txt"]);
  assert.equal(onlyRobots.paths["/ai.txt"], "blocks");
  const unread = classifyMiddleware(src, null);
  assert.equal(unread.verdict, "unknown");
  assert.match(unread.paths["/robots.txt"], /^unknown:isNoticeFile/);
});

// ── 문자열 토큰은 통과 근거가 아님 ──
test("고지 경로 글자가 바로 통과 조건 밖(목록 상수·로그·잘못된 반환)에 있으면 근거로 보지 않음", () => {
  const constOnly = SKELETON(IMG_ONLY, 'const NOTICE = ["/robots.txt", "/ai.txt"];');
  assert.equal(classifyMiddleware(constOnly).verdict, "blocks");
  const logOnly = SKELETON(IMG_ONLY, "", '  console.log("skip /robots.txt and /ai.txt later");');
  assert.equal(classifyMiddleware(logOnly).verdict, "blocks");
  const redirectInstead = SKELETON(IMG_ONLY, "", '  if (pathname === "/robots.txt") return NextResponse.redirect(new URL("/x", request.url));');
  assert.equal(classifyMiddleware(redirectInstead).paths["/robots.txt"], "blocks");
  const helperNotReturning = SKELETON(IMG_ONLY, HELPER_IMPORT, "  const n = isNoticeFile(pathname);");
  assert.equal(classifyMiddleware(helperNotReturning, ["/robots.txt", "/ai.txt"]).verdict, "blocks");
});

// ── A3(맥미니 msg_4689b38ec6c5): 부정·복합 조건·문자열 속 가짜 if-return 은 근거가 아님 ──
test("부정 조건(!==·!=·!isNoticeFile)은 통과 근거가 아님 → 막힘", () => {
  for (const early of [
    '  if (pathname !== "/robots.txt") return NextResponse.next();',
    '  if (pathname != "/robots.txt" && pathname != "/ai.txt") { return NextResponse.next(); }',
    '  if ("/ai.txt" !== pathname) return NextResponse.next();',
  ]) assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", early)).verdict, "blocks", early);
  const negHelper = classifyMiddleware(SKELETON(IMG_ONLY, HELPER_IMPORT, "  if (!isNoticeFile(pathname)) return NextResponse.next();"), ["/robots.txt", "/ai.txt"]);
  assert.equal(negHelper.verdict, "blocks");
});

test("복합 조건(&&·함수 섞임)에 고지 경로·isNoticeFile 이 있으면 그 경로는 판정 불가(근거로 인정 안 함)", () => {
  const and = classifyMiddleware(SKELETON(IMG_ONLY, "", '  if (pathname === "/robots.txt" && isBot(request)) return NextResponse.next();'));
  assert.equal(and.paths["/robots.txt"], "unknown:통과 조건을 확실히 읽지 못함");
  assert.equal(and.paths["/ai.txt"], "blocks");
  const mixed = classifyMiddleware(SKELETON(IMG_ONLY, "", '  if (pathname === "/robots.txt" || pathname.startsWith("/x")) return NextResponse.next();'));
  assert.equal(mixed.paths["/robots.txt"], "unknown:통과 조건을 확실히 읽지 못함");
  const helperAnd = classifyMiddleware(SKELETON(IMG_ONLY, HELPER_IMPORT, "  if (isNoticeFile(pathname) && flag) return NextResponse.next();"), ["/robots.txt", "/ai.txt"]);
  assert.equal(helperAnd.verdict, "unknown");
  // 비교마다 따로 괄호를 씌운 모양은 문법 밖이라 보수적으로 판정 불가, 전체를 한 번 감싼 긍정 비교 묶음은 인정
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", '  if ((pathname === "/robots.txt") || (pathname === "/ai.txt")) return NextResponse.next();')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", '  if ((pathname === "/robots.txt" || pathname === "/ai.txt")) return NextResponse.next();')).verdict, "ok");
});

test("문자열 안의 가짜 if-return·isNoticeFile·경로는 코드로 읽지 않음 → 막힘", () => {
  const fakes = [
    `const doc = "if (pathname === '/robots.txt') return NextResponse.next();";`,
    "const doc = `if (isNoticeFile(pathname)) { return NextResponse.next(); } /ai.txt /robots.txt`;",
    `const doc = 'if ([\\"/robots.txt\\", \\"/ai.txt\\"].includes(p)) return NextResponse.next()';`,
  ];
  for (const head of fakes) assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, head), ["/robots.txt", "/ai.txt"]).verdict, "blocks", head);
  // 문자열 안의 /login 은 로그인 이동 근거가 아님(허용) — 진짜 redirect 가 없으면 ok
  const onlyString = 'const PUBLIC_PATHS = ["/x"];\nconst msg = "new URL(\\"/login\\") redirect(login) !isPublicPath";\nexport const config = { matcher: ["/((?!_next).*)"] };';
  assert.equal(classifyMiddleware(onlyString).verdict, "ok");
});

test("matcher 가 템플릿 문자열(${})이면 판정 불가", () => {
  assert.equal(classifyMiddleware(SKELETON("matcher: [`/${BASE}/(.*)`]")).verdict, "unknown");
});

test("isNoticeFile 모듈의 목록에 변수가 섞이면 목록을 못 읽은 것으로(판정 불가)", () => {
  const root = mkdtempSync(join(tmpdir(), "notice-mw-"));
  try {
    mkdirSync(join(root, "mix", "src", "lib"), { recursive: true });
    writeFileSync(join(root, "mix", "src", "proxy.ts"), SKELETON(IMG_ONLY, 'import { isNoticeFile } from "@/lib/noticeFiles";', HELPER_EARLY));
    writeFileSync(join(root, "mix", "src", "lib", "noticeFiles.ts"), 'const EXTRA = "/x"; export const NOTICE_FILE_PATHS = ["/robots.txt", EXTRA];');
    assert.match(middlewareNoticeProblem("mix", root), /^\[정적 추정·판정 불가\]/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// ── A4(맥미니 msg_74058b2f209d): 경로 출처·실행 순서가 확인될 때만 통과, 이어 붙인 matcher 는 판정 불가 ──
test("반례 1 — 요청 경로가 아닌 값(request.method·다른 변수)과 비교하면 통과로 인정하지 않음(판정 불가)", () => {
  const method = classifyMiddleware(SKELETON(IMG_ONLY, "", '  if (request.method === "/robots.txt" || request.method === "/ai.txt") return NextResponse.next();'));
  assert.equal(method.verdict, "unknown");
  assert.equal(method.paths["/robots.txt"], "unknown:통과 조건을 확실히 읽지 못함");
  const other = classifyMiddleware(SKELETON(IMG_ONLY, "", '  const p = guess(request);\n  if (p === "/robots.txt" || p === "/ai.txt") return NextResponse.next();'));
  assert.equal(other.verdict, "unknown");
  const helperOther = classifyMiddleware(SKELETON(IMG_ONLY, HELPER_IMPORT, "  if (isNoticeFile(request.url)) return NextResponse.next();"), ["/robots.txt", "/ai.txt"]);
  assert.equal(helperOther.verdict, "unknown");
  // 요청 경로를 받은 별명·직접 접근은 인정
  const alias = 'const NOTE = 1;\n  const { pathname: p } = request.nextUrl;\n  if (p === "/robots.txt" || p === "/ai.txt") return NextResponse.next();';
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", alias)).verdict, "ok");
  const direct = '  const path = request.nextUrl.pathname;\n  if (["/robots.txt", "/ai.txt"].includes(path)) return NextResponse.next();';
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", direct)).verdict, "ok");
});

test("반례 2 — 로그인 차단 뒤·중첩 블록 안·함수 밖의 통과 처리는 실행이 보장되지 않아 판정 불가", () => {
  const after = SKELETON(IMG_ONLY).replace("  return NextResponse.next();\n}", '  if (pathname === "/robots.txt" || pathname === "/ai.txt") return NextResponse.next();\n  return NextResponse.next();\n}');
  assert.equal(classifyMiddleware(after).verdict, "unknown");
  const nested = SKELETON(IMG_ONLY, "", '  if (flag) {\n    if (pathname === "/robots.txt" || pathname === "/ai.txt") return NextResponse.next();\n  }');
  assert.equal(classifyMiddleware(nested).verdict, "unknown");
  const outside = SKELETON(IMG_ONLY, 'function helper(pathname) { if (pathname === "/robots.txt" || pathname === "/ai.txt") return NextResponse.next(); }');
  assert.equal(classifyMiddleware(outside).verdict, "unknown");
  // 함수 맨 바깥·차단 앞이면 인정(정상 회귀)
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, HELPER_IMPORT, HELPER_EARLY), ["/robots.txt", "/ai.txt"]).verdict, "ok");
});

test("반례 3 — 문자열을 이어 붙인 matcher(하나·배열)는 판정 불가(경고)", () => {
  assert.equal(classifyMiddleware(SKELETON('matcher: "/((?!_next/static" + "|robots\\\\.txt).*)"')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/((?!_next" + "|.*\\\\.txt$).*)"]')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: [BASE + "/(.*)"]')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: "/a".concat("/b")')).verdict, "unknown");
  // 글자 하나·배열 그 자체는 그대로 판정
  assert.equal(classifyMiddleware(SKELETON('matcher: "/dashboard/(.*)"')).verdict, "ok");
});

// ── A5(맥미니 msg_df293a64fb3b): 요청 매개변수에서 왔다는 근거 없는 객체는 불인정, 내부 표식 충돌·분석 예외는 경고로(종료 0) ──
test("반례 — 요청 매개변수가 아닌 객체의 nextUrl.pathname 은 통과로 인정하지 않음(판정 불가)", () => {
  const fakeObj = '  const fake = { nextUrl: { pathname: "/robots.txt" } };\n  if (fake.nextUrl.pathname === "/robots.txt" || fake.nextUrl.pathname === "/ai.txt") return NextResponse.next();';
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", fakeObj)).verdict, "unknown");
  const fakeBound = '  const other = makeReq();\n  const { pathname: q } = other.nextUrl;\n  if (q === "/robots.txt" || q === "/ai.txt") return NextResponse.next();';
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", fakeBound)).verdict, "unknown");
  const letBound = '  let p = request.nextUrl.pathname;\n  p = "/robots.txt";\n  if (p === "/robots.txt" || p === "/ai.txt") return NextResponse.next();';
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, "", letBound)).verdict, "unknown");
  // 매개변수 이름이 req 이면 req.nextUrl 만 인정, request.nextUrl 은 불인정
  const reqParam = SKELETON(IMG_ONLY, "", '  if (req.nextUrl.pathname === "/robots.txt" || req.nextUrl.pathname === "/ai.txt") return NextResponse.next();').replace("proxy(request: NextRequest)", "proxy(req: NextRequest)");
  assert.equal(classifyMiddleware(reqParam).verdict, "ok");
  const wrongName = SKELETON(IMG_ONLY, "", '  if (request.nextUrl.pathname === "/robots.txt" || request.nextUrl.pathname === "/ai.txt") return NextResponse.next();').replace("proxy(request: NextRequest)", "proxy(req: NextRequest)");
  assert.equal(classifyMiddleware(wrongName).verdict, "unknown");
  // 구조 분해 매개변수는 요청 이름이 없어 불인정
  const destructured = SKELETON(IMG_ONLY, "", '  if (nextUrl.pathname === "/robots.txt" || nextUrl.pathname === "/ai.txt") return NextResponse.next();').replace("proxy(request: NextRequest)", "proxy({ nextUrl }: NextRequest)");
  assert.equal(classifyMiddleware(destructured).verdict, "unknown");
});

test("반례 — 코드에 내부 표식과 같은 글자(__S숫자__)가 있으면 예외 없이 판정 불가", () => {
  for (const head of ["const __S0__ = 1;", "const __S999__ = 2;", "const x = __S3__;"]) {
    const r = classifyMiddleware(SKELETON(IMG_ONLY, head, '  if (pathname === "/robots.txt" || pathname === "/ai.txt") return NextResponse.next();'));
    assert.equal(r.verdict, "unknown", head);
    assert.match(r.paths["/robots.txt"], /^unknown:코드에 내부 표식/);
  }
  const root = mkdtempSync(join(tmpdir(), "notice-mw-"));
  try {
    mkdirSync(join(root, "tok", "src", "lib"), { recursive: true });
    writeFileSync(join(root, "tok", "src", "proxy.ts"), SKELETON(IMG_ONLY, "const __S7__ = 0;"));
    assert.match(middlewareNoticeProblem("tok", root), /^\[정적 추정·판정 불가\] tok\/src\/proxy\.ts — .*내부 표식/);
    // 도우미 모듈 쪽 충돌 → 목록 못 읽음 → 판정 불가
    writeFileSync(join(root, "tok", "src", "proxy.ts"), SKELETON(IMG_ONLY, 'import { isNoticeFile } from "@/lib/noticeFiles";', HELPER_EARLY));
    writeFileSync(join(root, "tok", "src", "lib", "noticeFiles.ts"), 'const __S0__ = 1; export const NOTICE_FILE_PATHS = ["/robots.txt", "/ai.txt"];');
    assert.match(middlewareNoticeProblem("tok", root), /^\[정적 추정·판정 불가\]/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("CLI --check 는 경고가 있어도 종료 코드 0(배포를 막지 않음)", () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("./apply-source-notice.mjs", import.meta.url)), "--check", "ai-doc-chatbot", "seller-label-docs", "no-such-folder"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\[저작권 고지\] 고칠 곳 \d+개/);
});

test("단어가 주석에만 있으면 없는 것으로 본다 — 통과 처리 주석은 무시(막힘), 로그인 이동 주석은 무시(ok)", () => {
  const commentOnlyExempt = SKELETON(IMG_ONLY, '// TODO: isNoticeFile(pathname) 로 "/robots.txt" 통과\n/* if (isNoticeFile(p)) return NextResponse.next(); */');
  assert.equal(classifyMiddleware(commentOnlyExempt, ["/robots.txt", "/ai.txt"]).verdict, "blocks");
  const commentOnlyRedirect = `
const PUBLIC_PATHS = ["/x"];
export function middleware(request) {
  // if (!isPublicPath) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static).*)"] };`;
  assert.equal(classifyMiddleware(commentOnlyRedirect).verdict, "ok");
});

test("주소 글자 안의 // 는 주석으로 오인하지 않음", () => {
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY, 'const SITE = "https://www.buylife.xyz";')).verdict, "blocks");
});

// ── 공개 예외 ──
test("공개 예외 — matcher 가 .txt 를 빼면 ok", () => {
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\\\.(?:svg|png|txt)$).*)"]')).verdict, "ok");
});

test("공개 예외 — 허용 기본(로그인 필요 경로 목록만 막는 mbti·tarot 방식)은 ok", () => {
  const allow = `
const AUTH_REQUIRED_PATHS = ["/dashboard"];
export async function middleware(request) {
  const isAuthRequired = AUTH_REQUIRED_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!user && isAuthRequired) { const loginUrl = new URL("/login", request.url); return NextResponse.redirect(loginUrl); }
}
export const config = { matcher: ["/((?!_next/static).*)"] };`;
  assert.equal(classifyMiddleware(allow).verdict, "ok");
});

// ── 여러 개·Next 문법·해석 불가 matcher ──
test("여러 matcher — 하나라도 잡으면 막힘, 모두 확실히 빼면 ok", () => {
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/dashboard/(.*)", "/((?!_next/static|.*\\\\.png$).*)"]')).verdict, "blocks");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/dashboard/(.*)", "/settings/(.*)"]')).verdict, "ok");
});

test("Next 문법 /:path* — 앞쪽 고정 부분이 다르면 확실히 안 잡음(ok), 같거나 비어 있으면 판정 불가", () => {
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/dashboard/:path*"]')).verdict, "ok");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/:path*"]')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/:file.txt"]')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/{robots,ai}.txt"]')).verdict, "unknown");
  // (?:…) 의 콜론은 매개변수가 아님 — 정규식으로 정상 판정
  assert.equal(classifyMiddleware(SKELETON(IMG_ONLY)).verdict, "blocks");
});

test("해석 불가 — matcher 가 변수이거나 정규식이 깨지면 unknown", () => {
  assert.equal(classifyMiddleware(SKELETON("matcher: MATCHERS")).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/home", SOME_VAR]')).verdict, "unknown");
  assert.equal(classifyMiddleware(SKELETON('matcher: ["/((?!_next"]')).verdict, "unknown");
});

// ── 읽기 실패·디렉터리(EISDIR) — 격리 임시 폴더 ──
test("미들웨어 이름의 디렉터리·읽기 실패·도우미 경로 해석은 예외 없이 처리", () => {
  const root = mkdtempSync(join(tmpdir(), "notice-mw-"));
  try {
    // 1) src/proxy.ts 가 디렉터리 → 파일 후보에서 빠지고 예외 없음
    mkdirSync(join(root, "appdir", "src", "proxy.ts"), { recursive: true });
    assert.equal(middlewareNoticeProblem("appdir", root), null);
    // 2) 디렉터리 다음 후보(middleware.ts)가 진짜 파일이면 그것을 판정
    writeFileSync(join(root, "appdir", "middleware.ts"), SKELETON(IMG_ONLY));
    assert.match(middlewareNoticeProblem("appdir", root), /^\[정적 추정\] 로그인 미들웨어가 고지 파일을 막을 수 있음: appdir\/middleware\.ts/);
    // 3) isNoticeFile 도우미를 실제 파일에서 읽어 통과 판정(@/ 별칭, src 기준)
    mkdirSync(join(root, "fixed", "src", "lib"), { recursive: true });
    writeFileSync(join(root, "fixed", "src", "proxy.ts"), SKELETON(IMG_ONLY, 'import { isNoticeFile } from "@/lib/noticeFiles";', HELPER_EARLY));
    writeFileSync(join(root, "fixed", "src", "lib", "noticeFiles.ts"), 'export const NOTICE_FILE_PATHS: readonly string[] = ["/robots.txt", "/ai.txt"];');
    assert.equal(middlewareNoticeProblem("fixed", root), null);
    // 4) 도우미 파일이 디렉터리 → 목록 못 읽음 → 판정 불가(예외 없음)
    mkdirSync(join(root, "broken", "src", "lib", "noticeFiles.ts"), { recursive: true });
    writeFileSync(join(root, "broken", "src", "proxy.ts"), SKELETON(IMG_ONLY, 'import { isNoticeFile } from "@/lib/noticeFiles";', HELPER_EARLY));
    assert.match(middlewareNoticeProblem("broken", root), /^\[정적 추정·판정 불가\]/);
    // 5) 폴더 자체가 없음 → null
    assert.equal(middlewareNoticeProblem("nope", root), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ── 저장소 실제 폴더(정상 경고 회귀) ──
test("저장소 — 고친 6개 앱은 경고 없음, 경고 문구는 모두 「[정적 추정」으로 시작", () => {
  for (const f of ["seller-label-docs", "shop-order-report", "smartstore-register", "coupang-ops", "elevenst-register", "esm-register"]) {
    assert.equal(middlewareNoticeProblem(f), null, f);
  }
  assert.ok(!noticeProblems("seller-label-docs").some((p) => p.includes("미들웨어")));
  for (const f of ["ai-doc-chatbot", "ai-mastering-studio", "style-dna-analyzer", "persona-style-studio"]) {
    const p = middlewareNoticeProblem(f);
    if (p) assert.match(p, /^\[정적 추정/, f);
  }
});
