import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { assembleApplyRoute, isDevMode, parseOriginList } from "../src/lib/mallPhotoApplyAssemble.ts";
import { handleApplyPost, normalizeTrustedOrigin, originAllowed } from "../src/lib/mallPhotoApplyRoute.ts";
import { applyProposal } from "../src/lib/mallPhotoApply.ts";

// 메이커 M3 R3 조립 격리 시험(2026-11-21, B2B-M3-R3-ASSEMBLE — PLAN_20261119_MAKER_M2_PROPOSALS §20-5 C1~C16).
// 가짜 env·가짜 회원 세션 Supabase·가짜 fetch·가짜 디코더만. 실제 DB·Storage·sharp·열쇠·네트워크·활성 route 0. 열쇠는 합성 값.
// 각 항목은 응답 코드와 함께 §20-4-1의 「허용 읽기」 호출 수를 단언한다.
const KEY = createHash("sha256").update("qa-m3-assemble-synthetic-key").digest("base64");
const SUPA = "https://qa.supabase.test";
const U = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const STORE_A = U(1), STORE_B = U(5), PRODUCT = U(2), UID = U(3), PROPOSAL = U(10), APPLY = U(20);
const SLUG = "shop-a";
const ROOT = "malls.example";
const SUB_A = `https://${SLUG}.${ROOT}`;
const SUB_B = `https://shop-b.${ROOT}`;
const CUSTOM = "shop-a.co.kr";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const jpeg = (n = 100, fill = 7) => { const b = new Uint8Array(n).fill(fill); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[n - 2] = 0xff; b[n - 1] = 0xd9; return b; };
const ORIGINAL = new Uint8Array([9, 9, 9, 9, 9, 9]);
const CLEAN = jpeg(200, 5);
const ENV = { NODE_ENV: "production", MALL_ROOT_DOMAIN: ROOT, MALL_APPLY_SIGNING_KEY: KEY, NEXT_PUBLIC_SUPABASE_URL: SUPA };

const streamOf = (chunks) => new ReadableStream({ start(c) { for (const x of chunks) c.enqueue(x); c.close(); } });

/** 가짜 회원 세션: 몰 행·제안 행·인증·RPC·Storage 호출을 모두 기록 */
function fake(s = {}) {
  const log = []; const objects = new Map();
  const proposalStore = s.proposalStore ?? STORE_A;
  objects.set(`mall-builder-proposals/${proposalStore}/${PROPOSAL}.jpg`, ORIGINAL);
  const supabase = {
    from(table) { return { select(cols) { return { eq(col, v) { return { async maybeSingle() {
      log.push(["select", table, col, v]);
      if (table === "mall_builder_stores") {
        if (s.storeError) return { error: { message: "db password=hunter2" } };
        if (s.storeRow !== undefined) return { data: s.storeRow };
        if (v !== SLUG) return { data: null };
        return { data: { id: STORE_A, slug: SLUG, custom_domain: s.customDomain === undefined ? null : s.customDomain } };
      }
      if (table === "mall_builder_photo_proposals") return { data: { store_id: proposalStore, product_id: PRODUCT, file_path: `${proposalStore}/${PROPOSAL}.jpg` } };
      return { error: { message: "unknown table" } };
    } }; } }; } }; },
    auth: { async getUser() {
      log.push(["auth"]);
      if (s.authThrow) throw new Error("auth down");
      return s.noUser ? { data: { user: null }, error: { message: "Auth session missing" } } : { data: { user: { id: UID } } };
    } },
    async rpc(fn, args) {
      log.push(["rpc", fn, args]);
      if (fn === "mall_builder_photo_apply_begin") return { data: { ok: true, state: "applying", apply_id: APPLY, role: "operator" } };
      if (fn === "mall_builder_photo_apply_commit") return { data: { ok: true, state: "done" } };
      return { error: { message: "unknown fn" } };
    },
    storage: { from(bucket) { return {
      async createSignedUrl(path) { log.push(["sign", bucket, path]); return { data: { signedUrl: `https://signed.test/${bucket}/${path}?token=t` } }; },
      async upload(path, body) { log.push(["upload", bucket, path]); objects.set(`${bucket}/${path}`, body); return {}; },
    }; } },
  };
  const fetchFn = async (url) => {
    log.push(["fetch", url]);
    let key = null;
    if (url.startsWith("https://signed.test/")) key = url.slice("https://signed.test/".length).split("?")[0];
    else if (url.startsWith(`${SUPA}/storage/v1/object/public/`)) key = url.slice(`${SUPA}/storage/v1/object/public/`.length);
    const b = key ? objects.get(key) : null;
    if (!b) return { ok: false, body: null, headers: { get: () => null } };
    return { ok: true, body: streamOf([b]), headers: { get: () => null } };
  };
  const decode = async () => { log.push(["decode"]); return { bytes: CLEAN, width: 640, height: 480 }; };
  const deps = assembleApplyRoute({
    env: { ...ENV, ...(s.env ?? {}) }, supabase, slug: s.slug ?? SLUG, decode, fetch: fetchFn,
    sha256: async (b) => sha(b), nowSeconds: () => 1_900_000_000,
  });
  const n = (kind, table) => log.filter((e) => e[0] === kind && (table === undefined || e[1] === table)).length;
  const counts = () => ({
    store: n("select", "mall_builder_stores"), auth: n("auth"), proposal: n("select", "mall_builder_photo_proposals"),
    begin: n("rpc", "mall_builder_photo_apply_begin"), sign: n("sign"), upload: n("upload"),
    fetch: n("fetch"), commit: n("rpc", "mall_builder_photo_apply_commit"),
  });
  return { deps, log, counts };
}
const ZERO = { store: 0, auth: 0, proposal: 0, begin: 0, sign: 0, upload: 0, fetch: 0, commit: 0 };
const only = (o) => ({ ...ZERO, ...o });

const req = (o = {}) => {
  const headers = { "content-type": "application/json", ...(o.headers ?? {}) };
  if (o.origin !== null) headers.origin = o.origin ?? SUB_A;
  const method = o.method ?? "POST";
  return new Request(`${SUB_A}/s/${SLUG}/admin/products/proposals/apply`, {
    method, headers, ...(method === "POST" ? { body: o.body ?? JSON.stringify({ proposalId: PROPOSAL }) } : {}),
  });
};
const run = async (s, r) => {
  const f = fake(s);
  const res = await handleApplyPost(r, f.deps);
  const body = await res.json();
  return { status: res.status, code: body.code, calls: f.counts(), log: f.log, text: JSON.stringify(body) };
};

// ---- C1~C16 ----
test("C1: GET = 405, 호출 0", async () => {
  const r = await run({}, req({ method: "GET" }));
  assert.equal(r.status, 405); assert.deepEqual(r.calls, ZERO);
});

test("C2: Origin 없음 = 403, 몰 행도 읽지 않음", async () => {
  const r = await run({}, req({ origin: null }));
  assert.equal(r.status, 403); assert.equal(r.code, "forbidden"); assert.deepEqual(r.calls, ZERO);
});

test("C3: Origin 정규형 아님(대문자·끝 /·기본 포트·null·스킴 없음) = 403, 호출 0", async () => {
  // 표준 Request/Headers가 그대로 전달하는 값만(아래 C3b의 앞뒤 공백은 Headers가 떼므로 여기서 다루지 않음)
  for (const origin of [`https://SHOP-A.${ROOT}`, `${SUB_A}/`, `${SUB_A}:443`, "null", "shop-a.malls.example"]) {
    const h = new Headers({ origin });
    assert.equal(h.get("origin"), origin, `Headers가 바꾸지 않는 값: ${origin}`);
    const r = await run({}, req({ origin }));
    assert.equal(r.status, 403, origin); assert.deepEqual(r.calls, ZERO, origin);
  }
});

test("C3b: 앞뒤 공백 Origin — 표준 Headers가 공백을 떼므로 실제 요청은 정상 Origin과 같게 처리, 원문 공백 값은 판정 함수가 거절", async () => {
  // 실제 동작(정규화): Request에 넣으면 공백이 사라져 정상 출처로 판정된다 — 몰 행 1회 읽고 끝까지 진행
  for (const origin of [` ${SUB_A}`, `${SUB_A} `, `\t${SUB_A}`]) {
    assert.equal(new Headers({ origin }).get("origin"), SUB_A, JSON.stringify(origin));
    const r = await run({}, req({ origin }));
    assert.equal(r.status, 200, JSON.stringify(origin)); assert.equal(r.calls.store, 1);
  }
  // 원문 판정(정규화 전 값이 직접 들어오는 경우 — 예: 다른 Headers 구현): 공백이 있으면 정규형 아님 = 거절
  for (const raw of [` ${SUB_A}`, `${SUB_A} `, `\t${SUB_A}`]) assert.equal(normalizeTrustedOrigin(raw), null, JSON.stringify(raw));
  const rawHeaders = { get: (n) => (n === "origin" ? ` ${SUB_A}` : null) };
  assert.equal(originAllowed(rawHeaders, [SUB_A]), false);
});

test("C4: 몰 이름 없음(행 0) + Origin 정상 모양 = 403, 몰 select 1", async () => {
  const r = await run({ slug: "no-such-mall" }, req({ origin: `https://no-such-mall.${ROOT}` }));
  assert.equal(r.status, 403); assert.deepEqual(r.calls, only({ store: 1 }));
});

test("C4b: URL 몰 이름 형식 오류(대문자·예약어·짧음) = 403, DB 읽기 0", async () => {
  for (const slug of ["Shop-A", "admin", "ab", "shop-a ", "shop--a"]) {
    const r = await run({ slug }, req());
    assert.equal(r.status, 403, slug); assert.deepEqual(r.calls, ZERO, slug);
  }
});

test("C4c: 몰 행 모양 이상(id 형식·slug 불일치·custom_domain 타입) = 403, 몰 select 1", async () => {
  for (const storeRow of [{ id: "x", slug: SLUG, custom_domain: null }, { id: STORE_A, slug: "shop-b", custom_domain: null }, { id: STORE_A, slug: SLUG, custom_domain: 5 }]) {
    const r = await run({ storeRow }, req());
    assert.equal(r.status, 403, JSON.stringify(storeRow)); assert.deepEqual(r.calls, only({ store: 1 }));
  }
});

test("C5: 몰 행 읽기 오류 = 502 unknown, 몰 select 1, 원문 오류 미노출", async () => {
  const r = await run({ storeError: true }, req());
  assert.equal(r.status, 502); assert.equal(r.code, "unknown"); assert.deepEqual(r.calls, only({ store: 1 }));
  assert.ok(!/hunter2|password/.test(r.text));
});

test("C6: 몰 있음 + Origin이 다른 몰 서브도메인 = 403, 몰 select 1", async () => {
  const r = await run({}, req({ origin: SUB_B }));
  assert.equal(r.status, 403); assert.deepEqual(r.calls, only({ store: 1 }));
});

test("C7: 플랫폼 출처 설정이 잘못된 값 = 맞는 Origin도 403, 몰 select 1", async () => {
  for (const MALL_APP_ORIGINS of [`https://App.${ROOT}`, `https://app.${ROOT},`, `https://app.${ROOT},,https://x.${ROOT}`, "http://app.malls.example", "https://localhost", "https://10.0.0.1"]) {
    const r = await run({ env: { MALL_APP_ORIGINS } }, req());
    assert.equal(r.status, 403, MALL_APP_ORIGINS); assert.deepEqual(r.calls, only({ store: 1 }), MALL_APP_ORIGINS);
  }
  // 잘못된 루트 도메인도 같다(앞뒤 공백·대문자)
  for (const MALL_ROOT_DOMAIN of [` ${ROOT}`, "Malls.Example"]) {
    const r = await run({ env: { MALL_ROOT_DOMAIN } }, req());
    assert.equal(r.status, 403, MALL_ROOT_DOMAIN); assert.deepEqual(r.calls, only({ store: 1 }));
  }
});

test("C7b: 플랫폼 출처 설정 정상 = 그 출처에서 적용 통과(쉼표 뒤 공백 허용)", async () => {
  const r = await run({ env: { MALL_APP_ORIGINS: `https://app.${ROOT}, https://dev-app.${ROOT}` } }, req({ origin: `https://dev-app.${ROOT}` }));
  assert.equal(r.status, 200); assert.equal(r.code, "done");
});

test("C8: 출처 틀림 + 회원 없음 + 본문 틀림(동시) = 403(출처 우선), 인증 0", async () => {
  const r = await run({ noUser: true }, req({ origin: SUB_B, body: "{" }));
  assert.equal(r.status, 403); assert.deepEqual(r.calls, only({ store: 1 }));
});

test("C9: 출처 정상 + 본문 틀림 + 회원 없음(동시) = 400(본문 우선), 인증 0", async () => {
  const r = await run({ noUser: true }, req({ body: JSON.stringify({ proposalId: PROPOSAL, path: "x" }) }));
  assert.equal(r.status, 400); assert.deepEqual(r.calls, only({ store: 1 }));
  const t = await run({ noUser: true }, req({ headers: { "content-type": "text/plain" } }));
  assert.equal(t.status, 415); assert.deepEqual(t.calls, only({ store: 1 }));
});

test("C10: 출처·본문 정상 + 회원 없음 = 401, 몰 1 + 인증 1, 제안 0", async () => {
  const r = await run({ noUser: true }, req());
  assert.equal(r.status, 401); assert.deepEqual(r.calls, only({ store: 1, auth: 1 }));
});

test("C10b: 인증 조회 예외 = 502 unknown, 제안 0", async () => {
  const r = await run({ authThrow: true }, req());
  assert.equal(r.status, 502); assert.deepEqual(r.calls, only({ store: 1, auth: 1 }));
});

test("C11: 회원 있음 + 서명 설정 없음·형식 오류 = 503, 제안 0·RPC 0", async () => {
  for (const env of [{ MALL_APPLY_SIGNING_KEY: undefined }, { MALL_APPLY_SIGNING_KEY: "short" }, { NEXT_PUBLIC_SUPABASE_URL: undefined }, { MALL_APPLY_KID: "K!" }]) {
    const r = await run({ env }, req());
    assert.equal(r.status, 503, JSON.stringify(env)); assert.equal(r.code, "config"); assert.deepEqual(r.calls, only({ store: 1, auth: 1 }));
  }
});

test("C12: URL은 A몰, 제안은 B몰 것 = 403, 몰 1 + 인증 1 + 제안 1, begin 0", async () => {
  const r = await run({ proposalStore: STORE_B }, req());
  assert.equal(r.status, 403); assert.equal(r.code, "forbidden"); assert.deepEqual(r.calls, only({ store: 1, auth: 1, proposal: 1 }));
});

test("C13: 커스텀 도메인 Origin + 몰 행 custom_domain 일치 = 통과, 몰 select 1(같은 행)", async () => {
  const r = await run({ customDomain: CUSTOM }, req({ origin: `https://${CUSTOM}` }));
  assert.equal(r.status, 200); assert.equal(r.code, "done"); assert.equal(r.calls.store, 1);
});

test("C14: 커스텀 도메인 Origin + 회원 세션이 custom_domain을 못 읽음(null) = 403, 몰 1", async () => {
  const r = await run({ customDomain: null }, req({ origin: `https://${CUSTOM}` }));
  assert.equal(r.status, 403); assert.deepEqual(r.calls, only({ store: 1 }));
});

test("C15: 개발 모드 아님 + Origin http://localhost:3000 = 403(개발 출처 설정이 있어도), 몰 1", async () => {
  for (const NODE_ENV of ["production", "test", undefined, "Development"]) {
    const r = await run({ env: { NODE_ENV, MALL_APP_DEV_ORIGINS: "http://localhost:3000" } }, req({ origin: "http://localhost:3000" }));
    assert.equal(r.status, 403, String(NODE_ENV)); assert.deepEqual(r.calls, only({ store: 1 }));
  }
});

test("C15b: 개발 모드 + 개발 출처 설정 = localhost 통과, 설정 없으면 403", async () => {
  const ok = await run({ env: { NODE_ENV: "development", MALL_APP_DEV_ORIGINS: "http://localhost:3000" } }, req({ origin: "http://localhost:3000" }));
  assert.equal(ok.status, 200);
  const no = await run({ env: { NODE_ENV: "development" } }, req({ origin: "http://localhost:3000" }));
  assert.equal(no.status, 403);
});

test("C16: 정상 전체 = 200, 몰 1·인증 1·제안 1·begin 1·서명 주소 1·쓰기 1·되읽기 포함 fetch 2·commit 1", async () => {
  const r = await run({}, req());
  assert.equal(r.status, 200); assert.equal(r.code, "done");
  assert.deepEqual(r.calls, { store: 1, auth: 1, proposal: 1, begin: 1, sign: 1, upload: 1, fetch: 2, commit: 1 });
  // 순서: 몰 → 인증 → 제안 → begin → 서명 → 내려받기 → 디코드 → 쓰기 → 되읽기 → commit
  const order = r.log.map((e) => (e[0] === "select" ? e[1] : e[0] === "rpc" ? e[1] : e[0]));
  assert.deepEqual(order, ["mall_builder_stores", "auth", "mall_builder_photo_proposals", "mall_builder_photo_apply_begin", "sign", "fetch", "decode", "upload", "fetch", "mall_builder_photo_apply_commit"]);
  // 몰 행 읽기는 회원 세션으로 slug 정확 일치만
  assert.deepEqual(r.log[0], ["select", "mall_builder_stores", "slug", SLUG]);
});

// ---- 순수 보조 ----
test("parseOriginList·isDevMode: 비움 = null, 빈 항목은 남겨 차단되게, NODE_ENV 정확히 development만", () => {
  assert.equal(parseOriginList(undefined), null); assert.equal(parseOriginList(""), null);
  assert.deepEqual(parseOriginList("https://a.test, https://b.test"), ["https://a.test", "https://b.test"]);
  assert.deepEqual(parseOriginList("https://a.test,,"), ["https://a.test", "", ""]);
  assert.equal(isDevMode({ NODE_ENV: "development" }), true);
  for (const v of ["production", "test", "Development", " development", undefined]) assert.equal(isDevMode({ NODE_ENV: v }), false);
});

test("applyProposal expectedStoreId: 형식 오류 = failed(호출 0), 다르면 forbidden(begin 0), 생략 시 기존 동작", async () => {
  const calls = [];
  const deps = {
    async loadProposal() { calls.push("load"); return { storeId: STORE_B, productId: PRODUCT, filePath: `${STORE_B}/${PROPOSAL}.jpg` }; },
    async begin() { calls.push("begin"); return { data: { ok: false, reason: "forbidden" } }; },
    downloadProposal: async () => null, decode: async () => null, sha256: async () => "", upload: async () => ({}), downloadApplied: async () => null,
    commit: async () => ({}), nowSeconds: () => 0,
  };
  const base = { proposalId: PROPOSAL, force: false, uid: UID, kid: "k1", keyB64: KEY, origin: SUPA };
  assert.equal(await applyProposal({ ...base, expectedStoreId: "x" }, deps), "failed"); assert.deepEqual(calls, []);
  assert.equal(await applyProposal({ ...base, expectedStoreId: STORE_A }, deps), "forbidden"); assert.deepEqual(calls, ["load"]);
  calls.length = 0;
  assert.equal(await applyProposal({ ...base }, deps), "forbidden"); assert.deepEqual(calls, ["load", "begin"]); // 생략 = 몰 일치 검사 없음(begin이 판정)
});

// ---- 소스 계약 ----
test("소스 계약: 조립 파일은 process.env·서버 키·sharp·console 0, 몰 행은 회원 세션 select만", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/lib/mallPhotoApplyAssemble.ts", import.meta.url)), "utf8");
  const code = src.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/process\.env/.test(code));
  assert.ok(!/SERVICE_ROLE|SECRET_KEY|supabase\/admin|createAdminClient/.test(code));
  assert.ok(!/["']sharp["']/.test(code)); assert.ok(!/console\./.test(code)); assert.ok(!/["']use client["']/.test(code));
  assert.ok(!/x-forwarded|headers/i.test(code)); // 요청 머리글은 handleApplyPost만 본다
  assert.equal((code.match(/\.from\(/g) ?? []).length, 1); // 몰 행 select 한 곳(제안·Storage는 makeApplyDeps 안)
  assert.ok(!/staff_can/.test(code)); // 권한 선판정 0(0107 함수가 판정)
});
