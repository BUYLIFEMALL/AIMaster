// 이 브라우저 저장 작품 상태(소유 계정·깨진 저장값) — 가짜 저장소로 시험(무료)
import test from "node:test";
import assert from "node:assert/strict";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
function fakeStorage() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), data };
}
const KEY = "ai_webtoon_studio_project_v1";

test("저장값 상태 판정: 없음·정상·깨진 JSON·옛 형식·소유 표시", async () => {
  const { parseStoredProjectMeta } = await import("../src/lib/storage.ts");
  assert.deepEqual(parseStoredProjectMeta(null), { stored: false, corrupt: false, owner: null, updatedAt: null });
  assert.equal(parseStoredProjectMeta("{not json").corrupt, true);
  assert.equal(parseStoredProjectMeta("[1,2]").corrupt, true);
  assert.equal(parseStoredProjectMeta("null").corrupt, true);
  assert.equal(parseStoredProjectMeta('"문자"').corrupt, true);
  assert.equal(parseStoredProjectMeta('{"title":"a","characters":"x"}').corrupt, true);
  assert.equal(parseStoredProjectMeta('{"title":"a","cuts":{}}').corrupt, true);
  assert.equal(parseStoredProjectMeta('{"title":5}').corrupt, true);
  const ok = parseStoredProjectMeta(JSON.stringify({ title: "t", cuts: [], updatedAt: "2026-12-07T01:00:00.000Z", projectOwner: A }));
  assert.deepEqual(ok, { stored: true, corrupt: false, owner: A, updatedAt: "2026-12-07T01:00:00.000Z" });
  assert.equal(parseStoredProjectMeta(JSON.stringify({ title: "t" })).owner, null, "소유 표시 없는 옛 저장값");
  assert.equal(parseStoredProjectMeta(JSON.stringify({ title: "t", projectOwner: "admin" })).owner, null, "정규 회원 ID가 아니면 무시");
});

test("저장: 지금 계정을 소유로 기록, 계정 미확인이면 null, 다른 계정이 열기만 하면 소유가 바뀌지 않음", async () => {
  const s = await import("../src/lib/storage.ts");
  globalThis.window = {};
  globalThis.localStorage = fakeStorage();
  try {
    s.setCurrentAccountId(A);
    assert.equal(s.saveStoredProject({ ...s.DEFAULT_PROJECT, title: "A의 작품" }), true);
    assert.equal(s.readStoredProjectMeta().owner, A);
    // 계정 B로 바꿔 읽기만 하면 저장값·소유는 그대로(자동 귀속 없음), 불러온 작품 객체에는 소유 칸이 없다
    s.setCurrentAccountId(B);
    const loaded = s.getStoredProject();
    assert.equal(loaded.title, "A의 작품");
    assert.equal("projectOwner" in loaded, false);
    assert.equal(s.readStoredProjectMeta().owner, A);
    s.setCurrentAccountId(null);
    s.saveStoredProject({ ...loaded, projectOwner: A });
    assert.equal(s.readStoredProjectMeta().owner, null, "계정 미확인 저장은 소유 없음(넘겨받은 projectOwner는 무시)");
  } finally {
    s.setCurrentAccountId(null);
    delete globalThis.window; delete globalThis.localStorage;
  }
});

test("깨진 저장값: 기본 작품으로 열리고 원문은 지우지 않음, 지우기는 discardStoredProject를 불렀을 때만", async () => {
  const s = await import("../src/lib/storage.ts");
  globalThis.window = {};
  globalThis.localStorage = fakeStorage();
  const warn = console.warn; console.warn = () => {};
  try {
    for (const raw of ["{broken", "[]", '{"characters":"x","cuts":"y","title":"옛"}']) {
      globalThis.localStorage.setItem(KEY, raw);
      const p = s.getStoredProject();
      assert.ok(Array.isArray(p.characters) && Array.isArray(p.cuts), raw);
      assert.equal(s.readStoredProjectMeta().corrupt, true);
      assert.equal(s.readRawStoredProject(), raw, "원문 보존");
    }
    assert.equal(s.discardStoredProject(), true);
    assert.equal(s.readStoredProjectMeta().stored, false);
  } finally {
    console.warn = warn;
    delete globalThis.window; delete globalThis.localStorage;
  }
});
