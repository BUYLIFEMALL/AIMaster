// 원본 저장 시험 계정 한정 shadow 판정 (격리 후보, 2026-11-28, CC-SNS-01, Master msg_8f1020c8d066)
// 규칙: 서버가 인증한 회원 ID가 기능 전용 단일 시험 ID(서버 설정)와 **정확히 같을 때만** shadow. 그 밖은 전부 off.
//   * 내부 열람·수동 열외·관리자 표시는 판정에 쓰지 않는다. 요청 본문·머리글·이메일은 무시한다.
//   * 설정이 없거나 비었거나 잘못됐거나, 로그인 실패·권한 없음이면 off. 정리(cleanup)·예약은 전역 off 그대로.
// 합성 ID만 쓴다. 실제 DB·저장소·키·AI 호출·환경변수 설정 없음(시험 안에서만 process.env를 잠시 바꿨다가 되돌린다).
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/access": stub("export const checkProgramAccessApi = (...a) => globalThis.__aifGate.checkAccess(...a);"),
  "@/lib/supabase/admin": stub("export const createAdminClient = (...a) => globalThis.__aifGate.createAdminClient(...a);"),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "next/server") return n("next/server.js", c);
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const { resolveAssetsMode, shadowUserIdFrom, effectiveAssetsMode, assetsModeForUser, SHADOW_USER_ENV } = await import("../src/lib/assets/shadowGate.ts");
const { AIF_ASSETS_MODE } = await import("../src/lib/assets/generation.ts");
const { handleGetAsset } = await import("../src/lib/assets/read.ts");
const { handlePostAsset } = await import("../src/lib/assets/upload.ts");
const { GET: GET_ASSET } = await import("../src/app/api/aif/assets/[id]/route.ts");
const { POST: POST_ASSET } = await import("../src/app/api/aif/assets/route.ts");

// 합성 ID(운영 계정 아님)
const SHADOW = "5a5a5a5a-1111-4222-8333-444455556666";
const OTHER = "6b6b6b6b-1111-4222-8333-444455556666";
const ADMINLIKE = "7c7c7c7c-1111-4222-8333-444455556666";
const ASSET = "0a0b0c0d-1111-4222-8333-444455556666";

function withEnv(value, fn) {
  const had = Object.prototype.hasOwnProperty.call(process.env, SHADOW_USER_ENV);
  const prev = process.env[SHADOW_USER_ENV];
  if (value === undefined) delete process.env[SHADOW_USER_ENV]; else process.env[SHADOW_USER_ENV] = value;
  const done = () => { if (had) process.env[SHADOW_USER_ENV] = prev; else delete process.env[SHADOW_USER_ENV]; };
  try { const r = fn(); if (r && typeof r.then === "function") return r.finally(done); done(); return r; } catch (e) { done(); throw e; }
}
function world(access) {
  const n = { access: 0, admin: 0 };
  globalThis.__aifGate = {
    checkAccess: async () => { n.access++; return access; },
    createAdminClient: () => { n.admin++; throw new Error("STOP_AFTER_GATE"); },   // 판정을 통과하면 여기서 멈춘다(실제 DB 0)
  };
  return n;
}
const allowed = (id) => ({ allowed: true, user: { id } });

test("전역 상수는 그대로 off", () => {
  assert.equal(AIF_ASSETS_MODE, "off");
  assert.equal(SHADOW_USER_ENV, "AIF_ASSETS_SHADOW_USER_ID");
});

test("판정: 전역 off에서 회원 ID가 설정 ID와 정확히 같을 때만 shadow", () => {
  assert.equal(resolveAssetsMode("off", SHADOW, SHADOW), "shadow");
  for (const uid of [OTHER, ADMINLIKE, "", null, undefined, SHADOW.toUpperCase(), ` ${SHADOW}`, `${SHADOW} `, "not-a-uuid"]) {
    assert.equal(resolveAssetsMode("off", uid, SHADOW), "off", String(uid));
  }
  for (const cfg of [null, undefined, "", " ", "abc", SHADOW.toUpperCase(), `${SHADOW},${OTHER}`]) {
    assert.equal(resolveAssetsMode("off", SHADOW, cfg), "off", String(cfg));
  }
});

test("판정: 전역이 off가 아니면 지금 동작 그대로(회원 판정이 바꾸지 않음)", () => {
  assert.equal(resolveAssetsMode("shadow", OTHER, null), "shadow");
  assert.equal(resolveAssetsMode("on", OTHER, SHADOW), "on");
});

test("설정 읽기: 정규 소문자 UUID 하나만 받는다(공백·대문자·여러 개·빈 값 = 없음)", () => {
  assert.equal(shadowUserIdFrom({ [SHADOW_USER_ENV]: SHADOW }), SHADOW);
  for (const v of [undefined, "", " ", `${SHADOW} `, SHADOW.toUpperCase(), `${SHADOW},${OTHER}`, "00000000-0000-0000-0000-000000000000x"]) {
    assert.equal(shadowUserIdFrom({ [SHADOW_USER_ENV]: v }), null, String(v));
  }
  assert.equal(shadowUserIdFrom(undefined), null);
});

test("실효 모드: modeFor가 없으면 mode, 던지거나 이상한 값이면 off", () => {
  assert.equal(effectiveAssetsMode({ mode: "off" }, SHADOW), "off");
  assert.equal(effectiveAssetsMode({ mode: "off", modeFor: () => "shadow" }, SHADOW), "shadow");
  assert.equal(effectiveAssetsMode({ mode: "off", modeFor: () => { throw new Error("x"); } }, SHADOW), "off");
  assert.equal(effectiveAssetsMode({ mode: "off", modeFor: () => "ON" }, SHADOW), "off");
  assert.equal(effectiveAssetsMode({ mode: "off", modeFor: () => undefined }, SHADOW), "off");
});

test("assetsModeForUser: 서버 설정(env 객체)과 전역 모드로만 판정", () => {
  assert.equal(assetsModeForUser("off", SHADOW, { [SHADOW_USER_ENV]: SHADOW }), "shadow");
  assert.equal(assetsModeForUser("off", OTHER, { [SHADOW_USER_ENV]: SHADOW }), "off");
  assert.equal(assetsModeForUser("off", SHADOW, {}), "off");
});

test("처리 함수: modeFor는 인증된 회원 ID로만 불리고, 권한 실패면 불리지 않는다", async () => {
  const seen = [];
  const deps = { mode: "off", modeFor: (u) => { seen.push(u); return "off"; }, checkAccess: async () => allowed(OTHER), getReadDeps: () => { throw new Error("불리면 안 됨"); } };
  const r = await handleGetAsset(deps, ASSET);
  assert.equal(r.status, 404); assert.equal(r.body.code, "ASSET_FEATURE_OFF"); assert.deepEqual(seen, [OTHER]);
  const denied = await handleGetAsset({ ...deps, checkAccess: async () => ({ allowed: false, error: "권한 없음", status: 403 }) }, ASSET);
  assert.equal(denied.status, 403); assert.deepEqual(seen, [OTHER]);
});

test("실제 조회 라우트: 등록된 합성 ID만 판정 통과, 다른 회원·관리자 같은 특권 회원은 404·관리자 클라이언트 0", async () => {
  await withEnv(SHADOW, async () => {
    for (const uid of [OTHER, ADMINLIKE]) {
      const n = world(allowed(uid));
      const res = await GET_ASSET(new Request("http://x/api/aif/assets/" + ASSET), { params: Promise.resolve({ id: ASSET }) });
      assert.equal(res.status, 404); assert.equal((await res.json()).code, "ASSET_FEATURE_OFF"); assert.equal(n.admin, 0);
    }
    const n = world(allowed(SHADOW));
    const res = await GET_ASSET(new Request("http://x/api/aif/assets/" + ASSET), { params: Promise.resolve({ id: ASSET }) });
    assert.notEqual((await res.json()).code, "ASSET_FEATURE_OFF");
    assert.equal(n.admin, 1, "판정을 통과해 조회 의존성까지 갔다(가짜에서 멈춤)");
  });
});

test("위조 요청: 머리글·본문·이메일에 shadow나 합성 ID를 실어도 다른 회원은 off", async () => {
  await withEnv(SHADOW, async () => {
    const n = world(allowed(OTHER));
    const req = new Request("http://x/api/aif/assets", {
      method: "POST",
      headers: { "content-type": "application/json", "x-aif-assets-mode": "shadow", "x-user-id": SHADOW, "x-user-email": "test@example.com" },
      body: JSON.stringify({ mode: "shadow", userId: SHADOW, kind: "ref_face", image: "data:image/png;base64,AAAA" }),
    });
    const res = await POST_ASSET(req);
    assert.equal(res.status, 404); assert.equal((await res.json()).code, "ASSET_FEATURE_OFF"); assert.equal(n.admin, 0);
  });
});

test("설정 없음·빈 값·잘못된 값이면 등록 대상 ID도 off", async () => {
  for (const v of [undefined, "", " ", SHADOW.toUpperCase(), "garbage"]) {
    await withEnv(v, async () => {
      const n = world(allowed(SHADOW));
      const res = await GET_ASSET(new Request("http://x/api/aif/assets/" + ASSET), { params: Promise.resolve({ id: ASSET }) });
      assert.equal((await res.json()).code, "ASSET_FEATURE_OFF", String(v)); assert.equal(n.admin, 0);
    });
  }
});

test("로그인 실패·권한 없음: 판정 전에 끝나고 관리자 클라이언트 0", async () => {
  await withEnv(SHADOW, async () => {
    const n = world({ allowed: false, error: "로그인이 필요합니다.", status: 401 });
    const res = await GET_ASSET(new Request("http://x/api/aif/assets/" + ASSET), { params: Promise.resolve({ id: ASSET }) });
    assert.equal(res.status, 401); assert.equal(n.admin, 0);
  });
});

test("업로드 처리 함수도 같은 판정: 합성 ID만 본문 검사로 진행", async () => {
  const mk = (uid) => ({ mode: "off", modeFor: (u) => assetsModeForUser("off", u, { [SHADOW_USER_ENV]: SHADOW }), checkAccess: async () => allowed(uid) });
  const bad = () => new Request("http://x", { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal((await handlePostAsset(bad(), mk(OTHER))).body.code, "ASSET_FEATURE_OFF");
  assert.notEqual((await handlePostAsset(bad(), mk(SHADOW))).body.code, "ASSET_FEATURE_OFF");
});

test("정리 경로와 생성 경로 연결: cleanup은 판정을 쓰지 않고, 원본 관련 라우트 4곳만 modeFor를 넘긴다", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  assert.doesNotMatch(read("src/app/api/aif/assets/cleanup/route.ts"), /modeFor|shadowGate/);
  for (const p of ["src/app/api/generate-image/route.ts", "src/app/api/aif/generations/route.ts", "src/app/api/aif/assets/route.ts", "src/app/api/aif/assets/[id]/route.ts"]) {
    const s = read(p);
    assert.match(s, /modeFor: \(userId\) => assetsModeForUser\(AIF_ASSETS_MODE, userId, process\.env\)/, p);
  }
  assert.doesNotMatch(read("src/lib/assets/shadowGate.ts"), /can_view_internal|retention_exempt|is_admin|email/i);
});
