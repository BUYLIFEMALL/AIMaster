const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadTsModule(relPath) {
  const fullPath = path.resolve(__dirname, relPath);
  const src = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  new Function("exports", "require", "module", outputText)(mod.exports, require, mod);
  return mod.exports;
}

const {
  SCROLL_ID_KEY,
  readScrollIdFromState,
  mergeScrollIdIntoState,
  setScrollPosition,
  parseStoredPositions,
  resolveNavigationKeyTransition,
  resolveScrollTransition,
} = loadTsModule("../lib/scrollShellHistory.ts");

test("직접 진입: 기존 state ID가 없으면 새 ID를 발급하고 상단(0)으로 진입한다", () => {
  let n = 0;
  const res = resolveScrollTransition({
    kind: "direct",
    stateScrollId: null,
    positions: {},
    createId: () => `id_${++n}`,
  });
  assert.deepEqual(res, { scrollId: "id_1", targetScrollTop: 0, shouldReplaceState: true });
});

test("새 탭 진입(push): 이전 방문에 저장값이 있어도 새 ID를 발급하고 항상 상단(0)으로 이동한다", () => {
  let n = 1;
  const res = resolveScrollTransition({
    kind: "push",
    stateScrollId: "id_1",
    positions: { id_1: 540 },
    createId: () => `id_${++n}`,
  });
  assert.deepEqual(res, { scrollId: "id_2", targetScrollTop: 0, shouldReplaceState: true });
});

test("뒤로/앞으로(pop): 해당 방문 ID의 저장된 scrollTop을 정확히 복원한다", () => {
  const positions = { id_1: 420, id_2: 310, id_3: 180 };
  const backTo2 = resolveScrollTransition({
    kind: "pop",
    stateScrollId: "id_2",
    positions,
    createId: () => "unused",
  });
  assert.deepEqual(backTo2, { scrollId: "id_2", targetScrollTop: 310, shouldReplaceState: false });

  const backTo1 = resolveScrollTransition({
    kind: "pop",
    stateScrollId: "id_1",
    positions,
    createId: () => "unused",
  });
  assert.deepEqual(backTo1, { scrollId: "id_1", targetScrollTop: 420, shouldReplaceState: false });

  const forwardTo3 = resolveScrollTransition({
    kind: "pop",
    stateScrollId: "id_3",
    positions,
    createId: () => "unused",
  });
  assert.deepEqual(forwardTo3, { scrollId: "id_3", targetScrollTop: 180, shouldReplaceState: false });
});

test("history.state 병합: 기존 Next.js state 속성을 보존하면서 __tcoScrollId만 추가한다", () => {
  const merged = mergeScrollIdIntoState({ __NA: true, _N: true }, "id_9");
  assert.equal(merged.__NA, true);
  assert.equal(merged._N, true);
  assert.equal(merged[SCROLL_ID_KEY], "id_9");
  assert.equal(readScrollIdFromState(merged), "id_9");
});

test("저장 위치 상한: 최대 개수를 넘으면 가장 오래된 항목부터 정리한다", () => {
  let map = {};
  map = setScrollPosition(map, "a", 100, 3);
  map = setScrollPosition(map, "b", 200, 3);
  map = setScrollPosition(map, "c", 300, 3);
  map = setScrollPosition(map, "d", 400, 3);
  assert.deepEqual(Object.keys(map), ["b", "c", "d"]);
  assert.equal(map.d, 400);
});

test("sessionStorage 역직렬화: 깨진 JSON이나 음수 값은 안전하게 무시한다", () => {
  assert.deepEqual(parseStoredPositions("{broken"), {});
  assert.deepEqual(parseStoredPositions(JSON.stringify({ ok: 123.6, neg: -5, bad: "x" })), { ok: 124 });
});

test("Navigation API 전환: 미저장 새 방문 키는 항상 상단(0), 기존 저장 키는 popstate 순서와 무관하게 복원한다", () => {
  const positions = { "nav:k1": 610, "nav:k2": 260 };
  assert.deepEqual(resolveNavigationKeyTransition("nav:k3", positions), {
    scrollId: "nav:k3",
    targetScrollTop: 0,
    shouldReplaceState: false,
  });
  assert.deepEqual(resolveNavigationKeyTransition("nav:k1", positions), {
    scrollId: "nav:k1",
    targetScrollTop: 610,
    shouldReplaceState: false,
  });
  assert.deepEqual(resolveNavigationKeyTransition("nav:k2", positions), {
    scrollId: "nav:k2",
    targetScrollTop: 260,
    shouldReplaceState: false,
  });
});
