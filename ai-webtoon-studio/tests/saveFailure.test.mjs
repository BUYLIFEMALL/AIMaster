// 원고 브라우저 저장 실패를 회원에게 알리는지(2026-11-24, CC-SNS-01) — 무료 시험(가짜 저장소)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

function fakeStorage({ full = false } = {}) {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => {
      if (full) { const e = new Error("The quota has been exceeded."); e.name = "QuotaExceededError"; throw e; }
      data.set(k, String(v));
    },
    removeItem: (k) => data.delete(k),
    data,
  };
}

test("저장 성공은 true, 저장 공간 가득 참은 false(예외를 밖으로 던지지 않음)", async () => {
  const { saveStoredProject, DEFAULT_PROJECT, setCurrentAccountId } = await import("../src/lib/storage.ts");
  const origErr = console.error; console.error = () => {};
  // R4(2026-12-07): 원고는 확인된 회원 키에만 저장하므로 시험도 회원을 먼저 등록한다
  setCurrentAccountId("11111111-1111-4111-8111-111111111111");
  try {
    globalThis.window = {};
    globalThis.localStorage = fakeStorage();
    assert.equal(saveStoredProject(DEFAULT_PROJECT), true);
    assert.equal(globalThis.localStorage.data.size, 1);
    globalThis.localStorage = fakeStorage({ full: true });
    assert.equal(saveStoredProject(DEFAULT_PROJECT), false);
  } finally {
    console.error = origErr; delete globalThis.window; delete globalThis.localStorage;
    setCurrentAccountId(null);
  }
});

test("화면: 저장 결과를 받아 실패 안내 띠와 「지금 내려받기」를 보이고, 두 저장 지점 모두 연결", () => {
  const ui = read("src/components/StudioWorkspace.tsx");
  assert.match(ui, /const ok = saveStoredProject\(p\);\n\s+queueMicrotask\(\(\) => setSaveFailed\(!ok\)\);/);
  assert.equal((ui.match(/saveAndReport\(merged\)/g) || []).length, 2);
  assert.doesNotMatch(ui, /^\s+saveStoredProject\(merged\);/m);
  assert.match(ui, /\{saveFailed && \(\n\s+<div role="alert" data-save-failed/);
  assert.match(ui, /onClick=\{handleExportProject\}[^>]*>\n\s+지금 내려받기/);
});
