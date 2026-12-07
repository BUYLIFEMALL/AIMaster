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

// ── R6(주인님 결정 「예전 작품 인정」, Master msg_e086effc24b9) ──
const C = "33333333-3333-4333-8333-333333333333";
const v137 = (extra = {}) =>
  JSON.stringify({ id: "p1", title: "주인 모를 원고", characters: [], cuts: [], updatedAt: "2026-11-30T00:00:00.000Z", ...extra });
/** 탭 사이 잠금 흉내: 요청을 들어온 순서대로 하나씩, 각 콜백 앞에 한 번 양보 */
function fakeLocks() {
  let chain = Promise.resolve();
  const names = [];
  return {
    names,
    request(name, opts, cb) {
      names.push([name, opts.mode]);
      const run = chain.then(async () => {
        await new Promise((r) => setTimeout(r, 0));
        return cb();
      });
      chain = run.catch(() => {});
      return run;
    },
  };
}

test("R6 인정 대상 형식: projectOwner 칸이 아예 없는 v1.37 작품만", async () => {
  const { isOwnerlessLegacyProject: ok } = await import("../src/lib/storage.ts");
  assert.equal(ok(v137()), true);
  for (const bad of [
    v137({ projectOwner: null }),
    v137({ projectOwner: "admin" }),
    v137({ projectOwner: 123 }),
    v137({ projectOwner: "" }),
    v137({ projectOwner: B }),
    JSON.stringify({}),
    JSON.stringify({ title: "t", cuts: [] }),
    JSON.stringify({ id: "p1", title: "t", characters: [], cuts: [] }),
    v137({ updatedAt: "어제" }),
    v137({ characters: "x" }),
    v137({ id: 1 }),
    "[]",
    "{x",
    null,
  ]) assert.equal(ok(bad), false, String(bad));
});

test("R6 처음 확인된 A가 잠금 안에서 한 번 가져가고 B는 다른 계정 안내, 단일 키 그대로", () =>
  withStore(async (s, ls) => {
    const legacy = v137();
    ls.setItem(KEY, legacy);
    const locks = fakeLocks();
    s.setCurrentAccountId(A);
    assert.equal(s.migrateLegacyProjectForAccount(), false, "동기 이전은 소유 일치만(R4 그대로)");
    let seen = null;
    assert.equal(await s.claimOwnerlessLegacyProject(() => { seen = ls.getItem(`${KEY}:${A}`); }, locks), true);
    assert.deepEqual(locks.names, [[s.LEGACY_CLAIM_LOCK, "exclusive"]]);
    assert.equal(seen, legacy, "화면 갱신 콜백은 복사 직후 잠금 안에서");
    assert.equal(ls.getItem(`${KEY}:${A}`), legacy, "원문 그대로 복사");
    assert.equal(ls.getItem(s.LEGACY_CLAIM_KEY), A);
    assert.equal(s.getStoredProject().title, "주인 모를 원고");
    const ma = s.readStoredProjectMeta();
    assert.deepEqual([ma.source, ma.owner, ma.updatedAt], ["account", A, "2026-11-30T00:00:00.000Z"]);
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, locks), false, "두 번째는 없음");
    s.setCurrentAccountId(B);
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, locks), false, "B는 가져가지 못함");
    assert.equal(s.getStoredProject(), s.DEFAULT_PROJECT);
    assert.equal(s.readRawStoredProject(), null);
    assert.equal(s.hasStoredProject(), false);
    const mb = s.readStoredProjectMeta();
    assert.deepEqual([mb.source, mb.owner, mb.updatedAt], ["legacy", A, null], "B 상황판 = 다른 계정 작업");
    assert.equal(ls.getItem(`${KEY}:${B}`), null);
    assert.equal(ls.getItem(KEY), legacy, "단일 키 바이트 그대로");
  }));

test("R6 서로 다른 계정의 동시 탭(별도 모듈·같은 저장소): 정확히 한 번만 인정", async () => {
  globalThis.window = {};
  globalThis.localStorage = fakeStorage();
  const ls = globalThis.localStorage;
  try {
    for (let round = 0; round < 20; round++) {
      ls.data.clear();
      const legacy = v137({ title: `원고 ${round}` });
      ls.setItem(KEY, legacy);
      const tabs = await Promise.all(
        [A, B, C].map(async (who, i) => {
          const m = await import(`../src/lib/storage.ts?tab=${round}-${i}`);
          m.setCurrentAccountId(who);
          return m;
        }),
      );
      const locks = fakeLocks();
      const order = round % 2 ? [...tabs].reverse() : tabs;
      const results = await Promise.all(order.map((m) => m.claimOwnerlessLegacyProject(undefined, locks)));
      assert.equal(results.filter(Boolean).length, 1, `round ${round}: 한 번만`);
      const winner = ls.getItem(tabs[0].LEGACY_CLAIM_KEY);
      const accountKeys = [A, B, C].filter((who) => ls.getItem(`${KEY}:${who}`) !== null);
      assert.deepEqual(accountKeys, [winner], "가져간 계정 키만 생김");
      assert.equal(ls.getItem(`${KEY}:${winner}`), legacy);
      assert.equal(ls.getItem(KEY), legacy);
      tabs.forEach((m) => m.setCurrentAccountId(null));
    }
  } finally {
    delete globalThis.window; delete globalThis.localStorage;
  }
});

test("R6 보존: 잘못된 표시·일반 JSON·손상값·다른 회원 소유·계정 미확인·잠금 없음·잠금 중 계정 변경", () =>
  withStore(async (s, ls) => {
    const locks = fakeLocks();
    for (const raw of [v137({ projectOwner: null }), v137({ projectOwner: "admin" }), JSON.stringify({ title: "t", cuts: [] }), JSON.stringify({}), "{x", v137({ projectOwner: B })]) {
      ls.data.clear();
      ls.setItem(KEY, raw);
      s.setCurrentAccountId(A);
      assert.equal(await s.claimOwnerlessLegacyProject(undefined, locks), false, raw);
      assert.deepEqual([...ls.data.keys()], [KEY], "표시·회원 키를 만들지 않음");
      assert.equal(ls.getItem(KEY), raw);
    }
    ls.data.clear();
    const legacy = v137();
    ls.setItem(KEY, legacy);
    s.setCurrentAccountId(null);
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, locks), false, "계정 미확인");
    s.setCurrentAccountId(A);
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, null), false, "탭 사이 잠금이 없으면 가져가지 않음");
    const p = s.claimOwnerlessLegacyProject(undefined, locks);
    s.setCurrentAccountId(B);
    assert.equal(await p, false, "잠금을 기다리는 사이 계정이 바뀌면 가져가지 않음");
    assert.deepEqual([...ls.data.keys()], [KEY]);
    assert.equal(ls.getItem(KEY), legacy);
  }));

test("R6 저장 실패 복구·한 번만: 복사 실패면 표시를 되돌려 재시도, 가져간 뒤 「새로 시작」이면 다시 가져가지 않음", () =>
  withStore(async (s, ls) => {
    const legacy = v137();
    ls.setItem(KEY, legacy);
    const locks = fakeLocks();
    s.setCurrentAccountId(A);
    const realSet = ls.setItem;
    ls.setItem = (k, v) => { if (k === `${KEY}:${A}`) throw new Error("QuotaExceededError"); realSet(k, v); };
    let called = false;
    assert.equal(await s.claimOwnerlessLegacyProject(() => { called = true; }, locks), false);
    assert.equal(called, false);
    assert.equal(ls.getItem(s.LEGACY_CLAIM_KEY), null, "표시 되돌림");
    assert.deepEqual([...ls.data.keys()], [KEY]);
    ls.setItem = realSet;
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, locks), true, "다음 시도에서 가져감");
    assert.equal(s.discardStoredProject(), true);
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, locks), false, "한 번만");
    assert.equal(s.migrateLegacyProjectForAccount(), false);
    assert.equal(s.getStoredProject(), s.DEFAULT_PROJECT);
    assert.equal(s.readStoredProjectMeta().stored, false, "가져간 A에게는 없음");
    assert.equal(ls.getItem(KEY), legacy);
  }));

test("R6 이미 회원 키가 있으면(회원이 먼저 저장) 가져가지 않음", () =>
  withStore(async (s, ls) => {
    ls.setItem(KEY, v137());
    s.setCurrentAccountId(A);
    s.saveStoredProject({ ...s.DEFAULT_PROJECT, title: "A 새 원고" });
    assert.equal(await s.claimOwnerlessLegacyProject(undefined, fakeLocks()), false);
    assert.equal(s.getStoredProject().title, "A 새 원고");
    assert.equal(ls.getItem(s.LEGACY_CLAIM_KEY), null);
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
  const ownerless = v137();
  assert.equal(projectAccess(scopedProjectMeta(null, ownerless, B, A), B), "other", "R6 A가 가져간 뒤 B = 다른 계정");
  assert.equal(projectAccess(scopedProjectMeta(null, ownerless, A, A), A), "none", "R6 가져간 A가 지운 뒤 = 없음");
  assert.equal(projectAccess(scopedProjectMeta(null, ownerless, null, A), null), "unverified", "계정 미확인 = 중립");
  assert.equal(projectAccess(scopedProjectMeta(null, v137({ projectOwner: "admin" }), B, A), B), "unverified", "R6 잘못된 표시에는 가져간 계정을 붙이지 않음");
  assert.equal(projectAccess(scopedProjectMeta(null, null, B), B), "none");
  assert.equal(projectAccess(scopedProjectMeta(own, null, null), null), "none", "계정 미확인이면 회원 키를 보지 않음");
  assert.equal(scopedProjectMeta(null, own, B).updatedAt, null, "다른 회원 수정 시각은 넘기지 않음");
});

test("화면 연결(R4): 이전 호출, 무효화 때 원고 초기화, JSON·ZIP·JPG 계정 가드, 손상 원문은 회원 키만", () => {
  const ws = read("src/components/StudioWorkspace.tsx");
  assert.match(ws, /migrateLegacyProjectForAccount\(\);\n\s+setProject\(getStoredProject\(\)\);/);
  assert.match(ws, /void claimOwnerlessLegacyProject\(\(\) => \{\n\s+setProject\(getStoredProject\(\)\);\n\s+setProjectMeta\(readStoredProjectMeta\(\)\);\n\s+\}\);/, "R6 잠금 안 인정 뒤 화면 갱신");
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
