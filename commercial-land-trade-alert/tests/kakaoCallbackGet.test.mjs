// 2026-11-21(A2, Mac msg_31990e055b35): 카카오 콜백 GET을 모의 의존성으로 실제 호출 — 저장 실패(반환 오류·동기 throw·비동기 reject) 모두
// 고정 안내 redirect·상태 쿠키 정리, DB 오류 원문 비노출. 정상·동의 누락·공급자 오류 분기와 순서는 그대로인지도 확인.
// 외부 호출 0: fetch·세션·DB·저장 함수·next/headers는 모의. 실제 OAuth·운영 DB 없음.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { registerHooks, createRequire } from "node:module";

// ── 프로그램별 설정 ──
const ROUTE = new URL("../src/app/api/kakao/callback/route.ts", import.meta.url);
const STATE_COOKIE = "clta_kakao_state";
const DB_MODULE = { spec: "@/lib/supabase/admin", fn: "createAdminClient" };
const PROGRAM_SLUG = "commercial-land-trade-alert";
// ─────────────────

const RAW = 'duplicate key value violates unique constraint "member_platform_accounts_user_platform_key" Key (user_id, platform)=(secret-user-id, kakao)';
const KM = (globalThis.__KM = {});
const dataUrl = (code) => "data:text/javascript," + encodeURIComponent(code);
const MOCKS = {
  // 진짜 next/server(CommonJS)를 그대로 다시 내보냄 — ESM은 확장자 없는 "next/server"를 못 찾아서(ERR_MODULE_NOT_FOUND) 연결만 함
  "next/server": `import { createRequire } from "node:module"; const s = createRequire(${JSON.stringify(import.meta.url)})("next/server"); export const NextResponse = s.NextResponse; export const NextRequest = s.NextRequest;`,
  "next/headers": `export async function cookies(){ return { get: () => ({ value: "state-ok" }) }; }`,
  "@/lib/access": `export async function getSessionUser(){ return globalThis.__KM.user; } export async function checkProgramAccessApi(){ return { allowed: globalThis.__KM.allowed !== false }; } export const PROGRAM_SLUG = ${JSON.stringify(PROGRAM_SLUG)};`,
  [DB_MODULE.spec]: `export function ${DB_MODULE.fn}(){ return { from(){ globalThis.__KM.dbCalls = (globalThis.__KM.dbCalls ?? 0) + 1; const q = { select(){ return q; }, eq(){ return q; }, async maybeSingle(){ return { data: { api_key: "rest-key" } }; } }; return q; } }; }`,
  "@/lib/memberIntegrations": `export function saveMemberAccount(db, a){ return globalThis.__KM.save(a); }`,
  "@/lib/kakaoOAuth": `export const KAKAO_REDIRECT_URI = "https://example.invalid/cb"; export const KAKAO_SCOPES = ["talk_message"]; export const STATE_COOKIE = ${JSON.stringify(STATE_COOKIE)}; export function checkState(){ return true; }`,
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    // registerHooks는 require()에도 걸리므로 next/server 연결은 라우트 파일이 부를 때만(연결 모듈 안의 진짜 require는 그대로)
    if (specifier === "next/server" && !String(context.parentURL ?? "").endsWith("route.ts")) return nextResolve(specifier, context);
    if (Object.hasOwn(MOCKS, specifier)) return { url: dataUrl(MOCKS[specifier]), shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { NextRequest } = createRequire(import.meta.url)("next/server");
let GET;
before(async () => {
  ({ GET } = await import(ROUTE.href));
});

/** 공급자 응답 모의 */
function mockFetch({ tokenOk = true, scope = "talk_message", noScope, scopesStatus = 200, scopesAgreed, scopesThrow, providerError, providerCode, tokenThrow, tokenBadJson, meThrow, meStatus = 200, meBadJson, meNoId } = {}) {
  globalThis.fetch = async (url) => {
    KM.fetchCalls = (KM.fetchCalls ?? 0) + 1;
    if (String(url).includes("oauth/token")) {
      if (tokenThrow) throw new TypeError(tokenThrow);
      if (tokenBadJson) return new Response("<html>" + tokenBadJson + "</html>", { status: 200 });
      return tokenOk
        ? new Response(JSON.stringify({ access_token: "at", refresh_token: "rt", expires_in: 100, scope: noScope ? undefined : scope }), { status: 200 })
        : new Response(JSON.stringify({ error_description: providerError, error_code: providerCode }), { status: 400 });
    }
    if (String(url).includes("/v2/user/scopes")) {
      KM.scopesCalls = (KM.scopesCalls ?? 0) + 1;
      if (scopesThrow) throw new TypeError(scopesThrow);
      return new Response(JSON.stringify({ id: 123, scopes: [{ id: "talk_message", agreed: scopesAgreed === true }] }), { status: scopesStatus });
    }
    if (meThrow) throw new TypeError(meThrow);
    if (meBadJson) return new Response("<html>" + meBadJson + "</html>", { status: meStatus });
    return new Response(JSON.stringify(meNoId ? { msg: "profile raw detail" } : { id: 123, properties: { nickname: "n" } }), { status: meStatus });
  };
}
/** console.error 호출 기록(원문이 로그로 가는지 확인) */
function captureErrors(fn) {
  const orig = console.error;
  const logs = [];
  console.error = (...a) => logs.push(a.map(String).join(" "));
  return fn().finally(() => { console.error = orig; }).then((r) => ({ ...r, logs }));
}
async function call(save, fetchOpts, query = "code=c&state=s", { allowed = true } = {}) {
  KM.user = { id: "u1" };
  KM.allowed = allowed;
  KM.dbCalls = 0;
  KM.fetchCalls = 0;
  KM.save = save;
  mockFetch(fetchOpts);
  const res = await GET(new NextRequest(`https://example.invalid/api/kakao/callback?${query}`));
  const loc = res.headers.get("location") ?? "";
  const cookie = res.headers.get("set-cookie") ?? "";
  return { res, loc, cookie, q: new URL(loc).searchParams };
}
const SAVE_FAILED = "카카오 연결 정보를 저장하지 못했어요. 잠시 뒤 「카카오 연결하기」를 다시 눌러 주세요.";
function assertClearedCookie(cookie) {
  assert.match(cookie, new RegExp(`${STATE_COOKIE}=;`));
  assert.match(cookie, /Path=\/api\/kakao/i);
  assert.match(cookie, /Max-Age=0/i);
}
function assertNoRaw(loc) {
  const text = decodeURIComponent(loc);
  for (const leak of [RAW, "duplicate key", "member_platform_accounts", "secret-user-id", "저장 실패:"]) assert.ok(!text.includes(leak), leak);
}

test("저장 반환 오류(문자열) → 고정 안내 redirect, 쿠키 정리, 원문 없음", async () => {
  const r = await call(async () => ({ error: RAW }));
  assert.equal(r.res.status, 307);
  assert.equal(r.q.get("kakao_error"), SAVE_FAILED);
  assert.ok(r.loc.endsWith("#kakao-card"));
  assertClearedCookie(r.cookie);
  assertNoRaw(r.loc);
});

test("저장 비동기 reject → 같은 고정 안내, 원문 없음", async () => {
  const r = await call(async () => { throw new Error(RAW); });
  assert.equal(r.q.get("kakao_error"), SAVE_FAILED);
  assertClearedCookie(r.cookie);
  assertNoRaw(r.loc);
});

test("저장 동기 throw → 같은 고정 안내, 원문 없음", async () => {
  const r = await call(() => { throw new Error(RAW); });
  assert.equal(r.q.get("kakao_error"), SAVE_FAILED);
  assertClearedCookie(r.cookie);
  assertNoRaw(r.loc);
});

test("저장 실패가 메시지 동의 누락보다 먼저(순서 유지)", async () => {
  const r = await call(async () => ({ error: RAW }), { scope: "profile_nickname" });
  assert.equal(r.q.get("kakao_error"), SAVE_FAILED);
});

test("정상 저장 + talk_message → kakao=connected, 쿠키 정리", async () => {
  let saved;
  const r = await call(async (a) => { saved = a; return { error: null }; });
  assert.equal(r.q.get("kakao"), "connected");
  assert.equal(r.q.get("kakao_error"), null);
  assertClearedCookie(r.cookie);
  assert.equal(saved.platform, "kakao");
  assert.equal(saved.connectedVia, PROGRAM_SLUG);
});

const CONSENT_MISSING = "「카카오톡 메시지 전송」 동의가 빠졌어요. 「카카오 연결하기」를 다시 눌러 동의 화면에서 그 항목에 체크해 주세요(항목이 안 보이면 카카오 개발자 콘솔 동의항목에서 켜 주세요).";

// 2026-11-23 403 사고: 토큰 응답에 scope가 없으면 「있음」으로 넘겨짚지 않고 동의 내역(/v2/user/scopes)을 묻는다
test("scope 없음 + 동의 내역 「동의함」 → talk_message 저장, kakao=connected", async () => {
  let saved;
  KM.scopesCalls = 0;
  const r = await call(async (a) => { saved = a; return { error: null }; }, { noScope: true, scopesAgreed: true });
  assert.equal(r.q.get("kakao"), "connected");
  assert.deepEqual(saved.grantedScopes, ["talk_message"]);
  assert.equal(KM.scopesCalls, 1);
});

test("scope 없음 + 동의 내역 「동의 안 함」 → 빈 목록 저장, 동의 안내(이전엔 talk_message로 저장됐음)", async () => {
  let saved;
  const r = await call(async (a) => { saved = a; return { error: null }; }, { noScope: true, scopesAgreed: false });
  assert.deepEqual(saved.grantedScopes, []);
  assert.equal(r.q.get("kakao_error"), CONSENT_MISSING);
  assert.equal(r.q.get("kakao"), null);
});

test("scope 없음 + 동의 내역 조회 실패(500·예외) → 빈 목록, 동의 안내", async () => {
  for (const opts of [{ scopesStatus: 500 }, { scopesThrow: "network down" }]) {
    let saved;
    const r = await call(async (a) => { saved = a; return { error: null }; }, { noScope: true, scopesAgreed: true, ...opts });
    assert.deepEqual(saved.grantedScopes, [], JSON.stringify(opts));
    assert.equal(r.q.get("kakao_error"), CONSENT_MISSING);
  }
});

test("scope 있음 → 동의 내역을 따로 묻지 않음(호출 1회 줄임)", async () => {
  KM.scopesCalls = 0;
  await call(async () => ({ error: null }));
  assert.equal(KM.scopesCalls, 0);
});

test("정상 저장 + 메시지 동의 누락 → 동의 안내", async () => {
  const r = await call(async () => ({ error: null }), { scope: "profile_nickname" });
  assert.equal(r.q.get("kakao_error"), CONSENT_MISSING);
});

// 2026-11-21: 외부 오류 문구 고정 안내 — 콜백 주소 error_description·토큰 오류 원문 비노출
const PROVIDER_RAW = "authorization code not found for code=c (internal trace 7f3a)";
const NO_CALL = async () => { throw new Error("저장이 호출되면 안 됨"); };

test("공급자(토큰) 오류: 알려진 코드는 회원 안내, 원문 비노출, 저장 미호출, 쿠키 정리", async () => {
  const r = await call(NO_CALL, { tokenOk: false, providerError: PROVIDER_RAW, providerCode: "KOE320" });
  assert.equal(r.q.get("kakao_error"), "연결 확인 코드가 만료됐거나 이미 쓰였어요. 「카카오 연결하기」를 다시 눌러 주세요.");
  assert.ok(!decodeURIComponent(r.loc).includes("authorization code not found"));
  assertClearedCookie(r.cookie);
  for (const [code, part] of [["KOE006", "리다이렉트 URI"], ["KOE010", "Client Secret"], ["KOE101", "REST API 키"]]) {
    const x = await call(NO_CALL, { tokenOk: false, providerError: PROVIDER_RAW, providerCode: code });
    assert.ok(x.q.get("kakao_error").includes(part), code);
    assert.ok(!decodeURIComponent(x.loc).includes(PROVIDER_RAW), code);
  }
});

test("공급자 오류: 모르는 코드는 코드만 붙인 일반 안내, 형식이 틀린 코드·코드 없음은 코드 없이", async () => {
  const unknown = await call(NO_CALL, { tokenOk: false, providerError: PROVIDER_RAW, providerCode: "KOE999" });
  assert.equal(unknown.q.get("kakao_error"), "카카오에서 연결을 확인하지 못했어요(오류 코드 KOE999). 「카카오 연결하기」를 다시 눌러 주세요.");
  const forged = await call(NO_CALL, { tokenOk: false, providerError: PROVIDER_RAW, providerCode: "KOE1<script>" });
  assert.equal(forged.q.get("kakao_error"), "카카오에서 연결을 확인하지 못했어요. 「카카오 연결하기」를 다시 눌러 주세요.");
  const none = await call(NO_CALL, { tokenOk: false, providerError: PROVIDER_RAW });
  assert.equal(none.q.get("kakao_error"), "카카오에서 연결을 확인하지 못했어요. 「카카오 연결하기」를 다시 눌러 주세요.");
  for (const r of [unknown, forged, none]) assert.ok(!decodeURIComponent(r.loc).includes(PROVIDER_RAW));
});

test("콜백 주소의 error_description(누구나 넣을 수 있는 문구)은 화면으로 가지 않음", async () => {
  const injected = "보안 점검: 010-0000-0000 으로 전화 주세요";
  const q = (err) => `error=${err}&error_description=${encodeURIComponent(injected)}&state=s`;
  const denied = await call(NO_CALL, undefined, q("access_denied"));
  assert.equal(denied.q.get("kakao_error"), "카카오 동의가 취소됐어요.");
  const other = await call(NO_CALL, undefined, q("server_error"));
  assert.equal(other.q.get("kakao_error"), "카카오 연결이 끝나지 않았어요. 「카카오 연결하기」를 다시 눌러 주세요.");
  const noCode = await call(NO_CALL, undefined, "state=s");
  assert.equal(noCode.q.get("kakao_error"), "카카오 동의가 취소됐어요.");
  for (const r of [denied, other, noCode]) {
    assert.ok(!decodeURIComponent(r.loc).includes(injected));
    assertClearedCookie(r.cookie);
  }
});

// 2026-11-21(Master msg_6af44322c0a2): 바깥 catch 고정 일반 안내 · 프로필 실패 · KOE303 · 네트워크/JSON 오류 — 주소·화면·로그 원문 비노출
const UNEXPECTED = "카카오 연결 중 문제가 생겼어요. 잠시 뒤 「카카오 연결하기」를 다시 눌러 주세요.";
const NET_RAW = "fetch failed: connect ECONNREFUSED 10.0.0.7:443 (secret-trace)";
const assertNoNetRaw = (r) => {
  const text = decodeURIComponent(r.loc) + "\n" + r.logs.join("\n");
  for (const leak of ["ECONNREFUSED", "10.0.0.7", "secret-trace", "fetch failed", "profile raw detail", "<html>"]) assert.ok(!text.includes(leak), leak);
};

test("토큰 요청 네트워크 예외 → 고정 일반 안내, 로그엔 종류 이름만, 쿠키 정리", async () => {
  const r = await captureErrors(() => call(NO_CALL, { tokenThrow: NET_RAW }));
  assert.equal(r.q.get("kakao_error"), UNEXPECTED);
  assertClearedCookie(r.cookie);
  assertNoNetRaw(r);
  assert.deepEqual(r.logs, ["카카오 연결 처리 중 예외"]);
});

test("프로필 요청 네트워크 예외 → 같은 고정 일반 안내", async () => {
  const r = await captureErrors(() => call(NO_CALL, { meThrow: NET_RAW }));
  assert.equal(r.q.get("kakao_error"), UNEXPECTED);
  assertNoNetRaw(r);
});

test("토큰 응답 JSON 오류 → 토큰 일반 안내(원문 없음)", async () => {
  const r = await captureErrors(() => call(NO_CALL, { tokenBadJson: NET_RAW }));
  assert.equal(r.q.get("kakao_error"), "카카오에서 연결을 확인하지 못했어요. 「카카오 연결하기」를 다시 눌러 주세요.");
  assertNoNetRaw(r);
});

test("프로필 실패(상태 오류·JSON 오류·id 없음) → 프로필 고정 안내, 저장 미호출", async () => {
  for (const opts of [{ meStatus: 401 }, { meBadJson: NET_RAW }, { meNoId: true }]) {
    const r = await captureErrors(() => call(NO_CALL, opts));
    assert.equal(r.q.get("kakao_error"), "카카오 계정 정보를 읽지 못했어요.", JSON.stringify(opts));
    assertClearedCookie(r.cookie);
    assertNoNetRaw(r);
  }
});

test("KOE303(토큰 요청 리다이렉트 URI 불일치) 고정 안내", async () => {
  const r = await call(NO_CALL, { tokenOk: false, providerError: PROVIDER_RAW, providerCode: "KOE303" });
  assert.equal(r.q.get("kakao_error"), "카카오 토큰 요청의 리다이렉트 URI가 로그인 때와 달라요. 개발자 콘솔에 연동 매뉴얼의 주소를 그대로 등록한 뒤 다시 연결해 주세요.");
  assert.ok(!decodeURIComponent(r.loc).includes(PROVIDER_RAW));
});

// 2026-11-21(A3, Master msg_8147cd5d0d55): 로그는 고정 이벤트만 — 예외 이름·메시지 미출력 / 권한 거절 시 공급자 호출·쓰기 0
test("예외 이름을 임의로 바꿔도 로그엔 고정 이벤트 한 줄만(이름·메시지 없음)", async () => {
  const weird = new Error("token=SECRET-123 inner detail");
  weird.name = "Injected<010-0000-0000>";
  const r = await captureErrors(async () => {
    KM.user = { id: "u1" };
    KM.allowed = true;
    KM.save = NO_CALL;
    globalThis.fetch = async () => { throw weird; };
    const res = await GET(new NextRequest("https://example.invalid/api/kakao/callback?code=c&state=s"));
    const loc = res.headers.get("location") ?? "";
    return { res, loc, cookie: res.headers.get("set-cookie") ?? "", q: new URL(loc).searchParams };
  });
  assert.equal(r.q.get("kakao_error"), UNEXPECTED);
  assertClearedCookie(r.cookie);
  assert.deepEqual(r.logs, ["카카오 연결 처리 중 예외"]);
  const text = [decodeURIComponent(r.loc), ...r.logs].join(" ");
  for (const leak of ["Injected", "010-0000-0000", "SECRET-123", "inner detail"]) assert.ok(!text.includes(leak), leak);
});

test("권한 거절: 기존 안내로 redirect·쿠키 정리, 카카오 호출 0·DB 조회 0·저장 0", async () => {
  let saved = false;
  const r = await call(async () => { saved = true; return { error: null }; }, {}, "code=c&state=s", { allowed: false });
  assert.equal(r.res.status, 307);
  assert.equal(r.q.get("kakao_error"), "이 프로그램 이용 권한이 없어요.");
  assert.ok(r.loc.endsWith("#kakao-card"));
  assertClearedCookie(r.cookie);
  assert.equal(KM.fetchCalls, 0, "카카오 호출 0");
  assert.equal(KM.dbCalls, 0, "DB 조회 0(키 읽기 전에 멈춤)");
  assert.equal(saved, false, "저장 0");
});
