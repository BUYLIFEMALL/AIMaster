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
  for (const bad of ["", ".", "..", "a\\b", "a/b", "c:", 3, null, "NUL", "con", "Com1", "nul.txt", "LPT¹", "Image_Model.", "Image_Model ", " ", "a\u0001b", "a\tb", "IMAGE~1", "Music_Model:alt"]) {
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
  for (const t of [{ state: "unknown" }, { state: "weird" }, null, "empty", { state: "empty" }, { state: "empty", id: "" }, { state: "empty", id: "x:1" }, { state: "empty", id: 77 }, { state: "empty", id: "0:0" }, { state: "empty", id: "5:0" }, { state: "empty", id: "5:00" }, { state: "empty", id: "-1:3" }, { state: "empty", id: "01:3" }]) {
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

test("확정 식별자 경계 — dev 0·inode 1 이상은 인정(Master 반례 0:0은 위에서 보류)", () => {
  const cur = { image: "E:\\Old\\ImageModels", music: "C:\\Data\\acestep" };
  for (const id of ["0:1", "7:4242", "18446744073709551615:9007199254740993"]) {
    const r = planRootMove({ ...base, current: cur, names: NEW, targets: { image: { state: "empty", id } } });
    assert.equal(r.ok, true, id);
    assert.equal(r.steps[0].toId, id);
  }
});

test("따로 고른 종류의 저장 경로와 남은 종류 대상이 같거나 겹치면 400 custom-overlap(받아 둔 것 유무와 무관)", () => {
  const T = "E:\\Free_AI_Model";
  for (const present of [{}, { image: false }]) {
    // 그림을 따로 E:\Free_AI_Model\Music_Model로 지정 — 새 음악 대상과 같음
    const same = planRootMove({ ...base, names: NEW, present, custom: { image: true }, current: { image: `${T}\\Music_Model`, music: "C:\\Data\\acestep" } });
    assert.equal(same.ok, false, JSON.stringify(present));
    assert.equal(same.reason, "custom-overlap");
    // 음악 대상 안쪽·바깥쪽
    assert.equal(planRootMove({ ...base, names: NEW, present, custom: { image: true }, current: { image: `${T}\\Music_Model\\img`, music: "C:\\Data\\acestep" } }).reason, "custom-overlap");
    assert.equal(planRootMove({ ...base, names: NEW, present, custom: { image: true }, current: { image: T, music: "C:\\Data\\acestep" } }).reason, "custom-overlap");
  }
  // 별칭(실제 경로)으로 겹쳐도 거절
  const real = (x) => (x.toLowerCase() === "f:\\alias" ? `${T}\\Music_Model` : x);
  assert.equal(planRootMove({ ...base, names: NEW, real, custom: { image: true }, current: { image: "F:\\alias", music: "C:\\Data\\acestep" } }).reason, "custom-overlap");
  // Win32 끝 구분자·대소문자가 달라도 같은 경로로 보고 거절
  for (const img of [`${T}\\Music_Model\\`, `${T}\\Music_Model/`, "e:\\free_ai_model\\MUSIC_MODEL"]) {
    assert.equal(planRootMove({ ...base, names: NEW, custom: { image: true }, present: { image: false }, current: { image: img, music: "C:\\Data\\acestep" } }).reason, "custom-overlap", img);
  }
  // 겹치지 않으면 정상, 음악만 단계에
  const ok = planRootMove({ ...base, names: NEW, custom: { image: true }, current: { image: "D:\\MyImages", music: "C:\\Data\\acestep" } });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.steps.map((s) => s.kind), ["music"]);
});

test("POSIX — 역슬래시는 이름의 일부: 끝 역슬래시를 구분자로 지우지 않음(Master 재현 → 400 custom-overlap·steps 없음)", () => {
  const px = path.posix;
  const BS = String.fromCharCode(92);
  const R = "/synthetic/custom-image" + BS; // 이름 끝에 역슬래시 글자 하나
  const pb = { current: { image: R, music: "/elsewhere/acestep" }, sizes: { image: 1, music: 1 }, free: () => 1e15, sameVolume: () => true, p: px, names: NEW };
  const r = planRootMove({ ...pb, target: R, custom: { image: true }, present: { image: false } });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "custom-overlap");
  assert.equal("steps" in r, false);
  // 실제 '/' 끝 구분자는 같은 경로
  const r2 = planRootMove({ ...pb, target: "/synthetic/root", custom: { image: true }, present: { image: false }, current: { image: "/synthetic/root/Music_Model/", music: "/elsewhere/acestep" } });
  assert.equal(r2.reason, "custom-overlap");
  // POSIX는 대소문자를 구분 — 다른 폴더면 정상, 음악만 이동
  const r3 = planRootMove({ ...pb, target: "/synthetic/root", custom: { image: true }, present: { image: false }, current: { image: "/synthetic/root/music_model", music: "/elsewhere/acestep" } });
  assert.equal(r3.ok, true);
  assert.deepEqual(r3.steps.map((s) => [s.kind, s.to]), [["music", "/synthetic/root/Music_Model"]]);
  // 이름 끝 역슬래시가 붙은 형제 폴더는 다른 폴더(겹침 아님)
  const r4 = planRootMove({ ...pb, target: "/synthetic/root", custom: { image: true }, current: { image: "/synthetic/root" + BS, music: "/elsewhere/acestep" } });
  assert.equal(r4.ok, true);
});
