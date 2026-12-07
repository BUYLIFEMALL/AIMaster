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

test("저장(R4): 지금 회원 키에만 기록, 계정 미확인이면 쓰지 않음, 단일 키는 건드리지 않음", async () => {
  const s = await import("../src/lib/storage.ts");
  globalThis.window = {};
  globalThis.localStorage = fakeStorage();
  try {
    s.setCurrentAccountId(A);
    assert.equal(s.saveStoredProject({ ...s.DEFAULT_PROJECT, title: "A의 작품", projectOwner: B }), true);
    assert.deepEqual([...globalThis.localStorage.data.keys()], [`${KEY}:${A}`], "회원 키 하나만");
    assert.equal(JSON.parse(globalThis.localStorage.getItem(`${KEY}:${A}`)).projectOwner, A, "넘겨받은 projectOwner는 무시");
    assert.equal(s.readStoredProjectMeta().owner, A);
    const loaded = s.getStoredProject();
    assert.equal(loaded.title, "A의 작품");
    assert.equal("projectOwner" in loaded, false);
    s.setCurrentAccountId(null);
    const before = new Map(globalThis.localStorage.data);
    assert.equal(s.saveStoredProject({ ...s.DEFAULT_PROJECT, title: "미확인" }), true);
    assert.deepEqual(globalThis.localStorage.data, before, "계정 미확인이면 아무것도 쓰지 않음");
    assert.equal(s.getStoredProject(), s.DEFAULT_PROJECT, "계정 미확인이면 원고를 읽지 않음");
  } finally {
    s.setCurrentAccountId(null);
    delete globalThis.window; delete globalThis.localStorage;
  }
});

test("손상값(R4): 회원 키 손상값은 본인 것 — 원문 내보내기·삭제 가능, 단일 키 손상값은 소유 확인 불가 — 막고 보존", async () => {
  const s = await import("../src/lib/storage.ts");
  globalThis.window = {};
  globalThis.localStorage = fakeStorage();
  const warn = console.warn; console.warn = () => {};
  try {
    s.setCurrentAccountId(A);
    for (const raw of ["{broken", "[]", '{"characters":"x","cuts":"y","title":"옛"}']) {
      globalThis.localStorage.setItem(`${KEY}:${A}`, raw);
      const p = s.getStoredProject();
      assert.ok(Array.isArray(p.characters) && Array.isArray(p.cuts), raw);
      const m = s.readStoredProjectMeta();
      assert.equal(m.corrupt, true);
      assert.equal(m.source, "account");
      assert.equal(s.readRawStoredProject(), raw, "원문 보존·본인 것이라 내보내기 가능");
    }
    assert.equal(s.discardStoredProject(), true);
    assert.equal(globalThis.localStorage.getItem(`${KEY}:${A}`), null);
    // 단일 키 손상값
    globalThis.localStorage.setItem(KEY, "{legacy-broken");
    const m = s.readStoredProjectMeta();
    assert.deepEqual([m.corrupt, m.owner, m.source, m.unreadable], [false, null, "legacy", true], "소유 확인 불가 → 복구 카드 아님(중립)");
    assert.equal(s.readRawStoredProject(), null, "단일 키 원문은 내보내지 않음");
    assert.equal(s.discardStoredProject(), true, "회원 키만 지움(없음)");
    assert.equal(globalThis.localStorage.getItem(KEY), "{legacy-broken", "단일 키 손상값은 그대로");
    assert.equal(s.migrateLegacyProjectForAccount(), false);
    assert.equal(s.getStoredProject(), s.DEFAULT_PROJECT);
  } finally {
    console.warn = warn;
    s.setCurrentAccountId(null);
    delete globalThis.window; delete globalThis.localStorage;
  }
});
