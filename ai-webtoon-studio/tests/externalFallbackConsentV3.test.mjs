// 외부 대체 동의 v3 — 설정 창 표시·저장 보존 · 외부 직전 인증 확인 (2026-11-28, CC-SNS-01, Master msg_17220537c65d)
// 독립 검수(Codex-mactest msg_a14f5479673d) 보류 2건: ① 설정 창이 저장값을 늦게 반영해 동의를 덮어쓸 수 있음 ② 다른 탭 로그아웃·유료 401에도 외부 1회.
// 인증·외부 모두 가짜 응답. 실제 세션·외부 전송 없음. 합성 회원 ID만.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mem = new Map();
globalThis.window = globalThis.window ?? {};
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { runImageRoute, verifyExternalNow, ImageGenerationError } = await import("../src/lib/aiModels.ts");
const { getStoredSettings, saveStoredSettings, setCurrentAccountId, getCurrentAccountId, revokeCurrentAccount, settingsForSave } = await import("../src/lib/storage.ts");

const A = "aaaaaaaa-1111-4222-8333-444455556666";
const B = "bbbbbbbb-1111-4222-8333-444455556666";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const reset = () => { mem.clear(); revokeCurrentAccount(null); setCurrentAccountId(null); };
const ON = { textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true };

function deps(over = {}) {
  return { startAccount: A, getCurrentAccount: getCurrentAccountId, getSettings: getStoredSettings, verifyUser: async () => A, timeoutMs: 50, ...over };
}

test("외부 직전 인증: 인증 서버가 같은 계정을 돌려주고 지금 동의가 있으면 허용", async () => {
  reset(); setCurrentAccountId(A); saveStoredSettings(ON);
  assert.equal(await verifyExternalNow({ kind: "fallback", paidStatus: 429 }, deps()), true);
  assert.equal(await verifyExternalNow({ kind: "fallback", paidStatus: 502 }, deps()), true, "기존 허용 오류(5xx)도 유지");
});

test("유료 401·403이면 인증 확인도 하지 않고 거부", async () => {
  reset(); setCurrentAccountId(A); saveStoredSettings(ON);
  let called = 0;
  for (const s of [401, 403]) {
    assert.equal(await verifyExternalNow({ kind: "fallback", paidStatus: s }, deps({ verifyUser: async () => { called++; return A; } })), false, String(s));
  }
  assert.equal(called, 0);
});

test("인증 확인 실패·없음·다른 사용자·예외·시간 초과면 거부", async () => {
  reset(); setCurrentAccountId(A); saveStoredSettings(ON);
  for (const verifyUser of [async () => null, async () => B, async () => { throw new Error("network"); }, () => new Promise(() => {})]) {
    assert.equal(await verifyExternalNow({ kind: "fallback", paidStatus: 500 }, deps({ verifyUser })), false);
  }
});

test("인증 확인을 기다리는 동안 로그아웃·계정 전환·동의 철회가 일어나면 거부", async () => {
  reset(); setCurrentAccountId(A); saveStoredSettings(ON);
  const cases = [
    () => revokeCurrentAccount(A),
    () => { setCurrentAccountId(B); },
    () => saveStoredSettings({ ...getStoredSettings(), allowExternalFallback: false }),
  ];
  for (const during of cases) {
    reset(); setCurrentAccountId(A); saveStoredSettings(ON);
    const ok = await verifyExternalNow({ kind: "fallback", paidStatus: 500 }, deps({ verifyUser: async () => { during(); return A; } }));
    assert.equal(ok, false);
  }
});

test("페이지 메모리만으로는 허용하지 않음: 시작 계정이 메모리와 같아도 인증 서버가 다른 사용자면 거부", async () => {
  reset(); setCurrentAccountId(A); saveStoredSettings(ON);
  assert.equal(await verifyExternalNow({ kind: "direct" }, deps({ verifyUser: async () => B })), false);
});

test("무효화된 계정은 다시 렌더돼도 되살아나지 않는다(다른 탭 로그아웃 뒤 같은 화면)", () => {
  reset(); setCurrentAccountId(A);
  revokeCurrentAccount(A);
  setCurrentAccountId(A);
  assert.equal(getCurrentAccountId(), null);
  setCurrentAccountId(B);
  assert.equal(getCurrentAccountId(), B, "다른 계정 등록은 가능(서버가 새로 그린 화면)");
});

test("runImageRoute가 유료 실패 상태를 외부 판정에 넘기고, 판정이 거짓이면 외부 0", async () => {
  const seen = [];
  let external = 0;
  await assert.rejects(runImageRoute({
    paid: true,
    externalAllowed: async (kind, ctx) => { seen.push([kind, ctx?.paidStatus]); return false; },
    callPaid: async () => ({ ok: false, status: 401 }),
    callExternal: async () => { external++; return "x"; },
  }), (e) => e instanceof ImageGenerationError);
  assert.deepEqual(seen, [["fallback", 401]]);
  assert.equal(external, 0);
});

test("설정 저장 합치기: 건드리지 않은 동의·숨은 칸은 지금 저장값 그대로", () => {
  const fresh = { textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true };
  // 설정 창이 늦게 불러와 화면에는 false였지만 동의 칸을 건드리지 않고 글 모델만 바꿈 → 동의 유지
  assert.equal(settingsForSave(fresh, { textModel: "gemini-3.5-flash-lite", imageModel: "nano-banana-2", allowExternalFallback: false }, { consentTouched: false }).allowExternalFallback, true);
  // 무료 렌더러를 골라 체크 칸이 숨었어도 동의 값은 그대로
  assert.equal(settingsForSave(fresh, { textModel: "gemini-3.8-flash", imageModel: "pollinations-flux", allowExternalFallback: false }, { consentTouched: false }).allowExternalFallback, true);
  // 회원이 직접 끄면 꺼짐
  assert.equal(settingsForSave(fresh, { textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: false }, { consentTouched: true }).allowExternalFallback, false);
  // 직접 켜면 켜짐
  assert.equal(settingsForSave({ ...fresh, allowExternalFallback: false }, { textModel: "gemini-3.8-flash", imageModel: "nano-banana-2", allowExternalFallback: true }, { consentTouched: true }).allowExternalFallback, true);
});

test("설정 창 연결: 열 때마다 저장값을 다시 읽고 저장은 settingsForSave로", () => {
  const m = read("src/components/SettingsModal.tsx");
  assert.match(m, /useEffect\(\(\) => \{\s*if \(!isOpen\) return;\s*const fresh = getStoredSettings\(\);/);
  assert.match(m, /settingsForSave\(getStoredSettings\(\), \{ textModel, imageModel, allowExternalFallback \}, \{ consentTouched \}\)/);
  assert.match(m, /setConsentTouched\(true\)/);
});

test("작업 화면 연결: 인증 이벤트(로그아웃·다른 사용자)·탭 복귀는 무효화에만, 구독 해제", () => {
  const ws = read("src/components/StudioWorkspace.tsx");
  assert.match(ws, /onAuthStateChange\(/);
  assert.match(ws, /event === "SIGNED_OUT"/);
  assert.match(ws, /revokeCurrentAccount\(userId \?\? null\)/);
  assert.match(ws, /subscription\.unsubscribe\(\)/);
  assert.match(ws, /visibilitychange/);
  assert.doesNotMatch(ws, /setCurrentAccountId\(session/, "이벤트로 계정을 허용(등록)하지 않음");
  const gen = read("src/lib/imageGen.ts");
  assert.match(gen, /auth\.getUser\(\)/);
  assert.match(gen, /verifyExternalNow\(/);
});
