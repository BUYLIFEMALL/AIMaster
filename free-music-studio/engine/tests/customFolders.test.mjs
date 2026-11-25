// N4 custom 칸 — 순수 함수 + 실제 설정 저장소(createSettingsStore, mkdtemp 시험 폴더)로 저장 모양 확인
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import * as fsp from "node:fs/promises";
import { customOf, pickCustomPatch, resetDefaultPatch } from "../src/customFolders.mjs";
import { createSettingsStore } from "../src/persist.mjs";

const w = path.win32;

test("customOf — 없음은 둘 다 false, true만 표시, 형식이 틀리면 보류", () => {
  assert.deepEqual({ ...customOf({}).custom }, { image: false, music: false });
  assert.deepEqual({ ...customOf({ custom: { music: true } }).custom }, { image: false, music: true });
  assert.deepEqual({ ...customOf({ custom: { image: false, extra: 1 } }).custom }, { image: false, music: false });
  for (const custom of [null, [], "x", 1, { image: "true" }, { music: 1 }, { image: null }]) {
    assert.equal(customOf({ custom }).why, "custom-unknown", JSON.stringify(custom));
  }
  assert.equal(customOf(null).why, "settings-unknown");
});

test("pickCustomPatch — 그 종류 칸과 custom만, 다른 표시 보존, 잘못된 경로·종류·형식은 거절", () => {
  const r = pickCustomPatch({ settings: { custom: { music: true }, tier: "x" }, kind: "image", dir: "D:\\MyImages", p: w });
  assert.deepEqual({ ...r.patch }, { imageDir: "D:\\MyImages", custom: { music: true, image: true } });
  assert.deepEqual({ ...pickCustomPatch({ settings: {}, kind: "music", dir: "E:\\M", p: w }).patch }, { modelsDir: "E:\\M", custom: { music: true } });
  for (const dir of ["", "rel\\x", "E:\\a\\..\\b", "E:/a", "E:\\a\u0001", null, 3]) {
    assert.equal(pickCustomPatch({ settings: {}, kind: "image", dir, p: w }).why, "invalid-dir", String(dir));
  }
  assert.equal(pickCustomPatch({ settings: {}, kind: "video", dir: "E:\\V", p: w }).why, "invalid-kind");
  assert.equal(pickCustomPatch({ settings: { custom: 1 }, kind: "image", dir: "E:\\I", p: w }).why, "custom-unknown");
});

test("Master 재현 — 호스트 작업 위치가 POSIX여도 볼륨 없는 윈도우 경로는 거절, 드라이브·완전한 UNC·POSIX는 유지", () => {
  const orig = process.cwd;
  process.cwd = () => "/home/user"; // POSIX 호스트에서 path.win32를 쓰는 상황 흉내
  try {
    assert.equal(w.resolve("\\Models\\Example"), "\\Models\\Example"); // 이전 실패 조건 재현(원문 그대로 정규화 통과)
    for (const dir of ["\\Models\\Example", "\\", "C:Models", "\\\\srv", "\\\\srv\\share", "\\\\?\\C:\\x", "\\\\.\\C:\\x", "\\\\?\\UNC\\srv\\share\\x"]) {
      assert.equal(pickCustomPatch({ settings: {}, kind: "image", dir, p: w }).why, "invalid-dir", dir);
    }
    for (const dir of ["C:\\Models", "e:\\Free_AI_Model\\Image_Model", "\\\\nas\\share\\Models", "\\\\nas\\share\\"]) {
      assert.equal(pickCustomPatch({ settings: {}, kind: "image", dir, p: w }).ok, true, dir);
    }
  } finally {
    process.cwd = orig;
  }
  // POSIX 기존 동작
  const px = path.posix;
  assert.equal(pickCustomPatch({ settings: {}, kind: "music", dir: "/Volumes/Data/Music_Model", p: px }).ok, true);
  assert.equal(pickCustomPatch({ settings: {}, kind: "music", dir: "rel/x", p: px }).why, "invalid-dir");
  assert.equal(pickCustomPatch({ settings: {}, kind: "music", dir: "/a/../b", p: px }).why, "invalid-dir");
});

test("resetDefaultPatch — 그 종류 칸·표시를 미기록으로, 다른 표시 보존, 마지막이면 custom 칸도 미기록", () => {
  assert.deepEqual({ ...resetDefaultPatch({ settings: { custom: { image: true, music: true } }, kind: "image" }).patch }, { imageDir: undefined, custom: { music: true } });
  assert.deepEqual({ ...resetDefaultPatch({ settings: { custom: { music: true } }, kind: "music" }).patch }, { modelsDir: undefined, custom: undefined });
  assert.equal(resetDefaultPatch({ settings: { custom: [] }, kind: "music" }).why, "custom-unknown");
  assert.equal(resetDefaultPatch({ settings: {}, kind: "x" }).why, "invalid-kind");
});

test("실제 설정 저장소에 넘기면 — 고른 값 저장, 되돌리면 칸이 파일에서 빠지고 모르는 칸·gen·lastJob 보존", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fms-custom-"));
  try {
    const file = path.join(dir, "engine-settings.json");
    await writeFile(file, JSON.stringify({ tier: "base", gen: 4, lastJob: "job1", modelsDir: "C:\\Data\\acestep" }));
    const store = createSettingsStore({ file, fs: fsp });
    const picked = pickCustomPatch({ settings: (await store.read()).value, kind: "image", dir: path.join(dir, "Pics") });
    await store.update(picked.patch);
    let disk = JSON.parse(await readFile(file, "utf8"));
    assert.equal(disk.imageDir, path.join(dir, "Pics"));
    assert.deepEqual(disk.custom, { image: true });
    const back = resetDefaultPatch({ settings: disk, kind: "image" });
    await store.update(back.patch);
    disk = JSON.parse(await readFile(file, "utf8"));
    assert.equal("imageDir" in disk, false);
    assert.equal("custom" in disk, false);
    assert.deepEqual({ tier: disk.tier, gen: disk.gen, lastJob: disk.lastJob, modelsDir: disk.modelsDir }, { tier: "base", gen: 4, lastJob: "job1", modelsDir: "C:\\Data\\acestep" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
