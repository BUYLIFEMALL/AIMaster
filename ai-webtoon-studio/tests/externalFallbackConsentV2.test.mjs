// 외부 대체 동의 v2 — 대기 중 철회·세션 미확인·계정 전환 (2026-11-28, CC-SNS-01, Master msg_c14f3ed45a35)
// 독립 검수(Codex-mactest msg_e6fadd8fb5ac) 미통과 2건 보완: ① 유료 대기 중 동의를 끄면 외부 0 ② 같은 브라우저에서 계정이 바뀌면 이전 동의·무료 렌더러 선택을 승계하지 않음.
// 무료 시험 — 실제 외부 전송·AI 호출 없음. 외부 호출은 가짜 함수로 횟수만 센다. 합성 회원 ID만.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// storage.ts가 쓰는 브라우저 저장소 대역(시험 안에서만)
const mem = new Map();
globalThis.window = globalThis.window ?? {};
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { runImageRoute, externalStillAllowed, ImageGenerationError } = await import("../src/lib/aiModels.ts");
const storage = await import("../src/lib/storage.ts");
const { getStoredSettings, saveStoredSettings, setCurrentAccountId, getCurrentAccountId } = storage;

const A = "aaaaaaaa-1111-4222-8333-444455556666";
const B = "bbbbbbbb-1111-4222-8333-444455556666";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const KEY = "ai_webtoon_studio_settings_v1";
const reset = () => { mem.clear(); setCurrentAccountId(null); };

/** imageGen.ts와 같은 연결: 시작 계정을 기억하고, 외부 직전에 지금 계정·지금 설정으로 다시 판정 */
function route({ paidResult, onPaid }) {
  const calls = { paid: 0, external: 0 };
  const start = getCurrentAccountId();
  const settings = getStoredSettings();
  const p = runImageRoute({
    paid: settings.imageModel !== "pollinations-flux",
    externalAllowed: (kind) => externalStillAllowed(kind, start, getCurrentAccountId(), getStoredSettings()),
    callPaid: async () => { calls.paid++; await onPaid?.(); return paidResult; },
    callExternal: async () => { calls.external++; return "data:image/png;base64,EXT"; },
  });
  return { p, calls };
}

test("계정 구분 저장: A가 켠 동의는 A에게만, B·계정 미확인에는 꺼짐으로 보인다", () => {
  reset();
  setCurrentAccountId(A);
  saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true });
  assert.equal(getStoredSettings().allowExternalFallback, true);
  setCurrentAccountId(B);
  assert.equal(getStoredSettings().allowExternalFallback, false);
  setCurrentAccountId(null);
  assert.equal(getStoredSettings().allowExternalFallback, false);
  setCurrentAccountId(A);
  assert.equal(getStoredSettings().allowExternalFallback, true, "A로 돌아오면 유지");
});

test("계정 표시가 없는 예전 저장값의 true(문자열·불리언 모두)는 기본 꺼짐", () => {
  reset();
  setCurrentAccountId(A);
  for (const v of [true, "true"]) {
    mem.set(KEY, JSON.stringify({ textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: v }));
    assert.equal(getStoredSettings().allowExternalFallback === true, false, String(v));
  }
});

test("다른 계정이 고른 「무료 렌더러 직접 선택」도 승계하지 않는다(B에게는 기본 유료 모델)", () => {
  reset();
  setCurrentAccountId(A);
  saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "pollinations-flux", allowExternalFallback: false });
  assert.equal(getStoredSettings().imageModel, "pollinations-flux");
  setCurrentAccountId(B);
  assert.equal(getStoredSettings().imageModel, "nano-banana-2");
  const { p, calls } = route({ paidResult: { ok: true, dataUrl: "data:image/png;base64,PAID" } });
  return p.then((out) => { assert.equal(out, "data:image/png;base64,PAID"); assert.deepEqual(calls, { paid: 1, external: 0 }); });
});

test("현재 계정이 직접 고른 무료 렌더러는 지금처럼 외부 1회(유료 0)", async () => {
  reset();
  setCurrentAccountId(A);
  saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "pollinations-flux", allowExternalFallback: false });
  const { p, calls } = route({ paidResult: { ok: true, dataUrl: "x" } });
  assert.equal(await p, "data:image/png;base64,EXT");
  assert.deepEqual(calls, { paid: 0, external: 1 });
});

test("대기 중 철회: 동의 true로 시작 → 유료 대기 중 false 저장 → 유료 실패 → 외부 0", async () => {
  reset();
  setCurrentAccountId(A);
  saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true });
  const { p, calls } = route({
    paidResult: { ok: false, status: 429 },
    onPaid: async () => saveStoredSettings({ ...getStoredSettings(), allowExternalFallback: false }),
  });
  await assert.rejects(p, (e) => e instanceof ImageGenerationError);
  assert.deepEqual(calls, { paid: 1, external: 0 });
});

test("세션 미확인·로그아웃: 대기 중 현재 계정이 사라지면 외부 0", async () => {
  reset();
  setCurrentAccountId(A);
  saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true });
  const { p, calls } = route({ paidResult: { ok: false, status: 502 }, onPaid: async () => setCurrentAccountId(null) });
  await assert.rejects(p, (e) => e instanceof ImageGenerationError);
  assert.equal(calls.external, 0);
});

test("계정 전환 A→B: 두 계정 모두 동의해 두었어도 A가 시작한 요청은 외부 0", async () => {
  reset();
  for (const id of [B, A]) { setCurrentAccountId(id); saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true }); }
  // 저장 키가 하나라 마지막 저장(A)만 남지만, B 쪽도 동의한 상황을 만들기 위해 전환 직후 B로 다시 저장한다
  setCurrentAccountId(A);
  const { p, calls } = route({
    paidResult: { ok: false, status: 500 },
    onPaid: async () => { setCurrentAccountId(B); saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true }); },
  });
  await assert.rejects(p, (e) => e instanceof ImageGenerationError);
  assert.equal(calls.external, 0);
});

test("무료 렌더러 직접 선택도 대기 없이 외부 직전에 다시 확인: 시작 뒤 계정이 바뀌면 외부 0", async () => {
  reset();
  setCurrentAccountId(A);
  saveStoredSettings({ textModel: "gemini-3.8-flash", imageModel: "pollinations-flux", allowExternalFallback: false });
  const start = getCurrentAccountId();
  const s = getStoredSettings();
  setCurrentAccountId(B);
  let external = 0;
  await assert.rejects(runImageRoute({
    paid: s.imageModel !== "pollinations-flux",
    externalAllowed: (kind) => externalStillAllowed(kind, start, getCurrentAccountId(), getStoredSettings()),
    callPaid: async () => ({ ok: true, dataUrl: "x" }),
    callExternal: async () => { external++; return "x"; },
  }), (e) => e instanceof ImageGenerationError);
  assert.equal(external, 0);
});

test("판정 함수: 시작 계정 없음·다름·동의 없음은 거부, 같은 계정 + 현재 동의만 허용", () => {
  const on = { imageModel: "nano-banana-2", allowExternalFallback: true };
  const free = { imageModel: "pollinations-flux" };
  assert.equal(externalStillAllowed("fallback", A, A, on), true);
  assert.equal(externalStillAllowed("fallback", A, B, on), false);
  assert.equal(externalStillAllowed("fallback", null, null, on), false);
  assert.equal(externalStillAllowed("fallback", A, A, { ...on, allowExternalFallback: false }), false);
  assert.equal(externalStillAllowed("direct", A, A, free), true);
  assert.equal(externalStillAllowed("direct", A, A, on), false, "지금은 무료 렌더러를 고르지 않았음");
  assert.equal(externalStillAllowed("direct", A, B, free), false);
});

test("연결: 서버 page가 인증 회원 ID를 넘기고, 작업 화면이 현재 계정으로 등록, imageGen은 외부 직전 재확인·로그에 원문 없음", () => {
  assert.match(read("src/app/page.tsx"), /<StudioWorkspace userEmail=\{[^}]+\} userId=\{user\.id\} \/>/);
  const ws = read("src/components/StudioWorkspace.tsx");
  assert.match(ws, /setCurrentAccountId\(userId\)/);
  assert.match(ws, /setCurrentAccountId\(null\)/);
  const gen = read("src/lib/imageGen.ts");
  assert.match(gen, /const startAccount = getCurrentAccountId\(\);/);
  // v3: 외부 직전 판정은 verifyExternalNow(인증 서버 확인 포함)로 — 시작 계정·현재 계정·지금 설정을 그대로 넘김
  assert.match(gen, /externalAllowed: \(kind, ctx\) => verifyExternalNow\(\{ kind, paidStatus: ctx\.paidStatus \}, \{\s*startAccount,\s*getCurrentAccount: getCurrentAccountId,\s*getSettings: getStoredSettings,/);
  assert.doesNotMatch(gen, /console\.warn\([^)]*err\)/, "외부 오류 객체(주소·컷 설명이 섞일 수 있음)를 로그에 남기지 않음");
});
