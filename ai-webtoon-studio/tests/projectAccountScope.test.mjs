// 원고 계정 범위(R4, Master msg_c895ee462e63) — 같은 브라우저의 다른 회원 원고를 읽기·내보내기·덮어쓰기 하지 않는지(무료, 가짜 저장소)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const KEY = "ai_webtoon_studio_project_v1";
function fakeStorage() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), data };
}
async function withStore(fn) {
  const s = await import("../src/lib/storage.ts");
  globalThis.window = {};
  globalThis.localStorage = fakeStorage();
  try {
    await fn(s, globalThis.localStorage);
  } finally {
    s.setCurrentAccountId(null);
    delete globalThis.window; delete globalThis.localStorage;
  }
}

test("A 저장 → B 전환: B는 기본 원고, B 저장은 B 키에만, A 원본(회원 키·단일 키) 바이트 그대로", () =>
  withStore(async (s, ls) => {
    s.setCurrentAccountId(A);
    s.saveStoredProject({ ...s.DEFAULT_PROJECT, title: "A의 비밀 원고" });
    const aRaw = ls.getItem(`${KEY}:${A}`);
    const legacyA = JSON.stringify({ title: "A의 옛 원고", cuts: [], projectOwner: A });
    ls.setItem(KEY, legacyA);
    s.setCurrentAccountId(B);
    assert.equal(s.migrateLegacyProjectForAccount(), false, "A 소유 단일 키는 B로 이전하지 않음");
    const p = s.getStoredProject();
    assert.equal(p, s.DEFAULT_PROJECT, "B 작업 화면은 기본 원고");
    assert.doesNotMatch(JSON.stringify(p), /A의/);
    const m = s.readStoredProjectMeta();
    assert.deepEqual([m.source, m.owner, m.updatedAt], ["legacy", A, null], "상황판은 다른 계정 중립 안내, 수정 시각 없음");
    assert.equal(s.readRawStoredProject(), null, "A 원문 내보내기 불가");
    s.saveStoredProject({ ...p, title: "B의 원고" });
    assert.equal(JSON.parse(ls.getItem(`${KEY}:${B}`)).title, "B의 원고");
    assert.equal(ls.getItem(`${KEY}:${A}`), aRaw, "A 회원 키 바이트 그대로");
    assert.equal(ls.getItem(KEY), legacyA, "단일 키 바이트 그대로");
    assert.equal(s.discardStoredProject(), true);
    assert.equal(ls.getItem(`${KEY}:${A}`), aRaw, "B의 삭제는 B 키만");
    assert.equal(ls.getItem(KEY), legacyA);
  }));

test("소유 없는 옛 단일 키: 자동 이전·삭제 없음, 읽기·내보내기 불가, 상황판은 계정 확인 전", () =>
  withStore(async (s, ls) => {
    const legacy = JSON.stringify({ title: "주인 모를 원고", cuts: [] });
    ls.setItem(KEY, legacy);
    for (const who of [A, B]) {
      s.setCurrentAccountId(who);
      assert.equal(s.migrateLegacyProjectForAccount(), false);
      assert.equal(s.getStoredProject(), s.DEFAULT_PROJECT);
      assert.equal(s.readRawStoredProject(), null);
      assert.equal(s.hasStoredProject(), false);
      const m = s.readStoredProjectMeta();
      assert.deepEqual([m.source, m.owner, m.corrupt], ["legacy", null, false]);
    }
    assert.deepEqual([...ls.data.keys()], [KEY], "새 키를 만들지 않음");
    assert.equal(ls.getItem(KEY), legacy, "그대로 보존");
  }));

test("옛 단일 키 소유 = A: A로 들어오면 회원 키로 이전·읽기, 단일 키는 그대로, 두 번째부터는 회원 키 우선", () =>
  withStore(async (s, ls) => {
    const legacy = JSON.stringify({ title: "A의 옛 원고", cuts: [], updatedAt: "2026-12-01T00:00:00.000Z", projectOwner: A });
    ls.setItem(KEY, legacy);
    s.setCurrentAccountId(A);
    assert.equal(s.migrateLegacyProjectForAccount(), true);
    assert.equal(ls.getItem(`${KEY}:${A}`), legacy, "원문 그대로 복사");
    assert.equal(ls.getItem(KEY), legacy, "단일 키는 지우지 않음");
    assert.equal(s.getStoredProject().title, "A의 옛 원고");
    const m = s.readStoredProjectMeta();
    assert.deepEqual([m.source, m.owner, m.updatedAt], ["account", A, "2026-12-01T00:00:00.000Z"]);
    s.saveStoredProject({ ...s.getStoredProject(), title: "A가 고친 원고" });
    assert.equal(s.migrateLegacyProjectForAccount(), false, "회원 키가 있으면 다시 이전하지 않음");
    assert.equal(s.getStoredProject().title, "A가 고친 원고");
    assert.equal(ls.getItem(KEY), legacy);
    // 이전이 막혀도(회원 키 없음) A 소유 단일 키는 A에게만 읽힌다
    ls.removeItem(`${KEY}:${A}`);
    assert.equal(s.getStoredProject().title, "A의 옛 원고");
    s.setCurrentAccountId(B);
    assert.equal(s.getStoredProject(), s.DEFAULT_PROJECT);
  }));

test("상황판 상태(순수 함수) scopedProjectMeta", async () => {
  const { scopedProjectMeta } = await import("../src/lib/storage.ts");
  const { projectAccess } = await import("../src/lib/boardMetrics.ts");
  const own = JSON.stringify({ title: "t", cuts: [], updatedAt: "2026-12-07T00:00:00.000Z", projectOwner: A });
  assert.equal(projectAccess(scopedProjectMeta(own, null, A), A), "mine");
  assert.equal(projectAccess(scopedProjectMeta("{x", null, A), A), "corrupt", "회원 키 손상값 = 복구 카드");
  assert.equal(projectAccess(scopedProjectMeta(null, "{x", A), A), "unverified", "단일 키 손상값 = 중립(내보내기·삭제 없음)");
  assert.equal(projectAccess(scopedProjectMeta(null, own, B), B), "other");
  assert.equal(projectAccess(scopedProjectMeta(null, JSON.stringify({ title: "t" }), B), B), "unverified");
  assert.equal(projectAccess(scopedProjectMeta(null, null, B), B), "none");
  assert.equal(projectAccess(scopedProjectMeta(own, null, null), null), "none", "계정 미확인이면 회원 키를 보지 않음");
  assert.equal(scopedProjectMeta(null, own, B).updatedAt, null, "다른 회원 수정 시각은 넘기지 않음");
});

test("화면 연결(R4): 이전 호출, 무효화 때 원고 초기화, JSON·ZIP·JPG 계정 가드, 손상 원문은 회원 키만", () => {
  const ws = read("src/components/StudioWorkspace.tsx");
  assert.match(ws, /migrateLegacyProjectForAccount\(\);\n\s+setProject\(getStoredProject\(\)\);/);
  assert.match(ws, /useEffect\(\(\) => \{\n\s+setCurrentAccountId\(userId\);\n\s+return \(\) => setCurrentAccountId\(null\);\n\s+\}, \[userId\]\);/, "재마운트 때도 계정을 다시 등록");
  assert.match(ws, /setAccountLost\(true\);\n\s+setProject\(DEFAULT_PROJECT\);/);
  assert.equal((ws.match(/if \(!canExport\(\)\) return;/g) || []).length, 3, "JSON 내보내기·ZIP·JPG");
  assert.match(ws, /const raw = readRawStoredProject\(\);\n\s+if \(raw === null\) return;/);
  const st = read("src/lib/storage.ts");
  assert.match(st, /localStorage\.setItem\(projectKeyFor\(currentAccountId\), JSON\.stringify\(toSave\)\)/);
  assert.doesNotMatch(st, /localStorage\.(setItem|removeItem)\(PROJECT_KEY/, "단일 키에는 쓰거나 지우지 않음");
  const board = read("src/components/StatusBoard.tsx");
  assert.match(board, /다른 계정으로 저장된 작업이 보관돼 있습니다/);
  assert.match(board, /읽을 수 없는 예전 저장값이 보관돼 있습니다/);
});
