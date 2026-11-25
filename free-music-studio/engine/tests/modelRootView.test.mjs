// N5 3단계 — 모델 루트 상태 스냅숏(주입형) 시험. 메모리 모의만(실제 폴더·설정·엔진 0).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createModelRootView } from "../src/modelRootView.mjs";

const p = path.win32;
const err = (code) => Object.assign(new Error(code), { code });
/** 메모리 파일 시스템: tree 경로 → "dir"(빈 폴더) | ["a.bin"](내용 있는 폴더) */
function memFs(tree) {
  const keys = Object.keys(tree);
  return {
    async lstat(x) {
      if (!(x in tree)) throw err("ENOENT");
      return { isSymbolicLink: () => false, isDirectory: () => true, dev: 1n, ino: BigInt(keys.indexOf(x) + 1) };
    },
    async realpath(x) {
      if (!(x in tree)) throw err("ENOENT");
      return x;
    },
    async readdir(x) {
      if (!(x in tree)) throw err("ENOENT");
      return Array.isArray(tree[x]) ? tree[x] : [];
    },
  };
}
const OLD_IMG = "C:\\Users\\u\\AppData\\Local\\AIMaster\\ImageModels";
const OLD_MUS = "C:\\Data";
function mk({ status = { ok: true, value: {} }, journal = null, moving = false, held = false, tree = {}, counts } = {}) {
  const c = counts ?? { status: 0, journal: 0, moving: 0 };
  const view = createModelRootView({
    readStatus: async () => (c.status++, typeof status === "function" ? status() : status),
    bootHeld: () => held,
    journalState: async () => (c.journal++, typeof journal === "function" ? journal() : journal),
    movingNow: () => (c.moving++, moving),
    fs: memFs(tree),
    dataDir: "C:\\Data",
    localAppData: "C:\\Users\\u\\AppData\\Local",
    oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
    p,
  });
  return { view, c };
}

test("한 번씩 캡처 — 설정·저널·진행 상태를 요청당 한 번만 읽고, 같은 사본으로 N1 선택", async () => {
  const { view, c } = mk({ status: { ok: true, value: { modelRoot: "E:\\Free_AI_Model" } }, tree: { [OLD_IMG]: ["z.gguf"], [OLD_MUS]: "dir" } });
  const v = await view();
  assert.deepEqual([c.status, c.journal, c.moving], [1, 1, 1]);
  assert.equal(v.busy, false);
  assert.equal(v.root, "E:\\Free_AI_Model");
  assert.deepEqual({ ...v.custom }, { image: false, music: false });
  assert.equal(v.image.dir, OLD_IMG); // 옛 기본에 내용 → 규칙 3
  assert.equal(v.image.rule, 3);
  assert.equal(v.music.dir, "E:\\Free_AI_Model\\Music_Model"); // 둘 다 비었거나 없음 → 새 기본(규칙 6)
  assert.equal(Object.isFrozen(v), true);
});

test("루트 — 설정 modelRoot가 없으면 imageDir·modelsDir·LOCALAPPDATA 순서의 기존 기본값", async () => {
  assert.equal((await mk({ status: { ok: true, value: { imageDir: "D:\\Pics\\ImageModels" } } }).view()).root, "D:\\Pics");
  assert.equal((await mk({ status: { ok: true, value: { modelsDir: "F:\\M" } } }).view()).root, "F:\\AIMaster");
  assert.equal((await mk().view()).root, "C:\\Users\\u\\AppData\\Local\\AIMaster");
});

test("보류·바쁨 — 기동 보류·설정 불명·저널 불명·custom 형식 불명은 hold, 이동·채택 진행·진행 불명은 busy", async () => {
  assert.equal((await mk({ held: true }).view()).hold, "boot");
  for (const status of [{ ok: false, why: "corrupt-parse" }, null, { ok: true, value: [] }]) assert.equal((await mk({ status }).view()).hold, "settings");
  for (const journal of [{ state: 1 }, "x", () => { throw new Error("C:\\secret"); }]) {
    const v = await mk({ journal }).view();
    assert.equal(v.busy, true);
    assert.ok(v.hold);
  }
  assert.equal((await mk({ status: { ok: true, value: { custom: { image: "yes" } } } }).view()).hold, "custom");
  assert.equal((await mk({ journal: { state: "copying" } }).view()).busy, true);
  assert.equal((await mk({ journal: { state: "idle" } }).view()).busy, false);
  assert.equal((await mk({ moving: true }).view()).busy, true);
  assert.equal((await mk({ moving: null }).view()).busy, true); // 모르면 바쁨(기본값이 끼지 않게 null)
  // 주입이 빠지면 unwired 보류
  assert.equal((await createModelRootView({})()).hold, "unwired");
});

test("N2 계획 미리보기 — 같은 사본의 선택·custom으로, 바쁘거나 선택이 확인 필요면 409, 적용 0", async () => {
  const tree = { [OLD_IMG]: ["z.gguf"], [OLD_MUS]: ["m.bin"] };
  const v = await mk({ status: { ok: true, value: { modelsDir: "C:\\Data", custom: { music: true } } }, tree }).view();
  const plan = v.plan("E:\\Free_AI_Model", { sizes: { image: 1 }, free: () => 1e15, sameVolume: () => false });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.steps.map((s) => [s.kind, s.to]), [["image", "E:\\Free_AI_Model\\Image_Model"]]); // 따로 고른 음악은 빠짐
  const busy = await mk({ moving: true, tree }).view();
  assert.equal(busy.plan("E:\\R").reason, "busy");
  const both = await mk({ tree: { ...tree, "C:\\Users\\u\\AppData\\Local\\AIMaster\\Image_Model": ["y.gguf"] } }).view();
  // 루트 기본값 C:\…\AIMaster 아래 새 기본에도 내용 → 그림 규칙 5(확인 필요) → 계획 보류
  assert.equal(both.image.needsCheck, true);
  assert.equal(both.plan("E:\\R").reason, "needs-check");
});

test("N4 patch — 같은 사본 기준으로 만들기만, 바쁘면 거절", async () => {
  const v = await mk({ status: { ok: true, value: { custom: { music: true }, tier: "x" } } }).view();
  assert.deepEqual({ ...v.pickPatch("image", "D:\\Pics").patch }, { imageDir: "D:\\Pics", custom: { music: true, image: true } });
  assert.deepEqual({ ...v.resetPatch("music").patch }, { modelsDir: undefined, custom: undefined });
  const b = await mk({ moving: true }).view();
  assert.equal(b.pickPatch("image", "D:\\Pics").why, "busy");
  assert.equal(b.resetPatch("music").why, "busy");
});

test("사본 고정 — 캡처 뒤 원본 설정이 바뀌어도 patch·선택은 캡처한 값", async () => {
  const value = { custom: { music: true } };
  const v = await mk({ status: { ok: true, value } }).view();
  value.custom.image = true; // 캡처 뒤 원본 변경
  assert.deepEqual({ ...v.custom }, { image: false, music: true });
  assert.deepEqual({ ...v.pickPatch("image", "D:\\P").patch.custom }, { music: true, image: true });
});
