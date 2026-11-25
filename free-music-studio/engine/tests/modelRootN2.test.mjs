// 0.8.9 N2(문서 13-1) — planRootMove 선택 입력: 새 이름·따로 고른 종류 제외·사전 존재 빈 대상(preexisting·toId·복사만)
// 순수 함수 시험 — 실제 폴더·설정·엔진은 건드리지 않는다.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { planRootMove, NAMES_089 } from "../src/modelRoot.mjs";

const p = path.win32;
const GB = 1024 ** 3;
const base = {
  target: "E:\\Free_AI_Model",
  current: { image: "C:\\U\\AppData\\Local\\AIMaster\\ImageModels", music: "C:\\Data\\acestep" },
  sizes: { image: 2 * GB, music: 10 * GB },
  free: () => 100 * GB,
  sameVolume: (a, b) => a[0] === b[0], // 같은 드라이브면 이름 바꾸기
  p,
};
const NEW = { image: NAMES_089.image, music: NAMES_089.music };

test("입력을 주지 않으면 이전과 같은 결과(옛 이름·두 종류·관측 없음)", () => {
  const r = planRootMove(base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.to, { image: "E:\\Free_AI_Model\\ImageModels", music: "E:\\Free_AI_Model\\MusicModels" });
  assert.deepEqual(r.steps.map((s) => [s.kind, s.method]), [["image", "copy"], ["music", "copy"]]);
  assert.equal(r.steps.some((s) => "preexisting" in s || "toId" in s), false);
  assert.equal(r.needBytes, 12 * GB);
});

test("새 이름 — names로 Image_Model·Music_Model, 잘못된 이름은 400 bad-name", () => {
  const r = planRootMove({ ...base, names: NEW });
  assert.deepEqual(r.to, { image: "E:\\Free_AI_Model\\Image_Model", music: "E:\\Free_AI_Model\\Music_Model" });
  for (const bad of ["", ".", "..", "a\\b", "a/b", "c:", 3, null]) {
    const x = planRootMove({ ...base, names: { image: bad } });
    assert.equal(x.ok, false, String(bad));
    assert.equal(x.reason, "bad-name");
  }
});

test("따로 고른 종류는 루트를 바꿔도 단계에서 빠진다 — 둘 다 따로면 noop", () => {
  const r = planRootMove({ ...base, names: NEW, custom: { music: true } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.steps.map((s) => s.kind), ["image"]);
  assert.equal(r.needBytes, 2 * GB);
  const both = planRootMove({ ...base, custom: { image: true, music: true } });
  assert.equal(both.noop, true);
  assert.deepEqual(both.steps, []);
  // true만 제외(진짜 참 값만) — "true"·1은 제외 아님
  assert.equal(planRootMove({ ...base, custom: { music: "true", image: 1 } }).steps.length, 2);
});

test("사전 존재 빈 대상 — 정체성 확정이면 preexisting·toId, 같은 드라이브여도 이름 바꾸기 대신 복사", () => {
  const cur = { image: "E:\\Old\\ImageModels", music: "C:\\Data\\acestep" };
  const before = planRootMove({ ...base, current: cur, names: NEW });
  assert.equal(before.steps[0].method, "rename"); // 관측 없으면 이전처럼 이름 바꾸기
  const r = planRootMove({ ...base, current: cur, names: NEW, targets: { image: { state: "empty", id: "7:4242" }, music: { state: "missing" } } });
  assert.equal(r.ok, true);
  assert.deepEqual({ ...r.steps[0] }, { kind: "image", from: cur.image, to: "E:\\Free_AI_Model\\Image_Model", method: "copy", bytes: 2 * GB, preexisting: true, toId: "7:4242" });
  assert.equal("preexisting" in r.steps[1], false); // missing은 새로 만듦
  assert.equal(r.needBytes, 12 * GB); // 복사로 바뀐 만큼 공간 검사에 들어감
});

test("받아 둔 것이 없는 쪽(set)은 빈 대상이어도 쓰기 0 — 표시 없음", () => {
  const r = planRootMove({ ...base, present: { music: false }, targets: { music: { state: "empty", id: "1:2" } } });
  const m = r.steps.find((s) => s.kind === "music");
  assert.equal(m.method, "set");
  assert.equal("preexisting" in m, false);
});

test("관측이 불명·열거 밖·정체성 없음이면 409 target-unknown(보류)", () => {
  for (const t of [{ state: "unknown" }, { state: "weird" }, null, "empty", { state: "empty" }, { state: "empty", id: "" }, { state: "empty", id: "x:1" }, { state: "empty", id: 77 }]) {
    const r = planRootMove({ ...base, targets: { image: t } });
    assert.equal(r.ok, false, JSON.stringify(t));
    assert.equal(r.status, 409);
    assert.equal(r.reason, "target-unknown");
    assert.equal("steps" in r, false);
  }
});

test("내용 있는 대상 — 관측 content도 409 target-not-empty, set+adopt만 채택(이전 규칙 그대로)", () => {
  const r = planRootMove({ ...base, targets: { image: { state: "content" } } });
  assert.equal(r.reason, "target-not-empty");
  const a = planRootMove({ ...base, present: { image: false }, adopt: { image: true }, targets: { image: { state: "content" } } });
  assert.equal(a.ok, true);
  assert.equal(a.steps.find((s) => s.kind === "image").adopted, true);
  // 따로 고른 종류의 관측은 보지 않음(단계에서 빠졌으므로)
  assert.equal(planRootMove({ ...base, custom: { image: true }, targets: { image: { state: "unknown" } } }).ok, true);
});
