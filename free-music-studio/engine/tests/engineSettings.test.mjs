// ENGINE-STARTUP-SETTINGS-P2 — 엔진 설정 쓰기 단일화 시험(메모리 fs 주입, 실제 파일·사용자 폴더 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createEngineSettings, SETTINGS_HOLD_MESSAGE } from "../src/engineSettings.mjs";
import { SettingsCorruptError } from "../src/persist.mjs";

const p = path.win32;
const FILE = "C:\\Users\\u\\AppData\\Local\\FreeMusicEngine\\engine-settings.json";
const err = (code) => Object.assign(new Error(code), { code });

/** 메모리 fs — readFail(코드)면 읽기 실패, writes는 쓰기 기록 */
function memFs(initial) {
  const files = new Map(initial === undefined ? [] : [[FILE, initial]]);
  const fs = {
    files,
    writes: 0,
    readFail: null,
    async readFile(f) {
      await new Promise((r) => setImmediate(r)); // 실제처럼 비동기로(경합 확인)
      if (fs.readFail) throw err(fs.readFail);
      if (!files.has(f)) throw err("ENOENT");
      return files.get(f);
    },
    async writeFile(f, t) {
      fs.writes += 1;
      files.set(f, String(t));
    },
    async rename(a, b) {
      files.set(b, files.get(a));
      files.delete(a);
    },
    async rm(f) {
      files.delete(f);
    },
  };
  return fs;
}
const make = (initial) => {
  const fs = memFs(initial);
  let n = 0;
  return { fs, s: createEngineSettings({ file: FILE, fs, p, rand: () => `r${n++}` }) };
};
const disk = (fs) => JSON.parse(fs.files.get(FILE));

test("평상시·파일 없음 — 빈 설정이 기본값, 저장하면 바꾼 칸만 생김", async () => {
  const { fs, s } = make();
  assert.deepEqual(await s.read(), {});
  assert.deepEqual(await s.status(), { ok: true, value: {} });
  assert.equal(await s.holdIfBroken(), "");
  await s.save({ tier: "xl" });
  assert.deepEqual(disk(fs), { tier: "xl" });
  assert.deepEqual([...fs.files.keys()], [FILE]); // 임시 파일 남지 않음
});

test("모르는 칸·gen·lastJob·경로 보존 — tier/modelsDir/imageDir 저장해도 그대로", async () => {
  const before = { gen: 3, lastJob: "job-a", modelsDir: "D:\\AIMaster\\MusicModels", imageDir: "D:\\AIMaster\\ImageModels", tier: "base", futureField: { a: 1 } };
  const { fs, s } = make(JSON.stringify(before));
  await s.save({ tier: "xl" });
  await s.save({ imageDir: "E:\\Img\\ImageModels" });
  assert.deepEqual(disk(fs), { ...before, tier: "xl", imageDir: "E:\\Img\\ImageModels" });
});

test("손상 설정 — 보기만 빈 설정, 쓰기는 거절하고 파일 그대로(빈 설정으로 덮지 않음), 보류 사유", async () => {
  for (const [text, why] of [["{bad", "corrupt-parse"], ["[1,2]", "corrupt-not-object"], ["null", "corrupt-not-object"]]) {
    const { fs, s } = make(text);
    assert.deepEqual(await s.read(), {}, text);
    assert.deepEqual(await s.status(), { ok: false, why }, text);
    assert.equal(await s.holdIfBroken(), why, text);
    await assert.rejects(s.save({ tier: "xl" }), SettingsCorruptError, text);
    await assert.rejects(s.commit({ jobId: "j1", set: { modelsDir: "X" } }), SettingsCorruptError, text);
    assert.deepEqual([fs.files.get(FILE), fs.writes], [text, 0], text);
  }
});

test("권한·읽기 실패 — 보기만 빈 설정, 쓰기는 그 오류 그대로, 쓰기 0", async () => {
  for (const code of ["EACCES", "EPERM", "EIO"]) {
    const { fs, s } = make(JSON.stringify({ tier: "base", modelsDir: "D:\\M" }));
    fs.readFail = code;
    assert.deepEqual(await s.read(), {});
    assert.equal(await s.holdIfBroken(), `read-${code}`);
    await assert.rejects(s.save({ tier: "xl" }), (e) => e.code === code);
    assert.equal(fs.writes, 0);
    fs.readFail = null;
    assert.deepEqual(disk(fs), { tier: "base", modelsDir: "D:\\M" }); // 원본 그대로
    assert.equal(await s.holdIfBroken(), ""); // 다시 읽히면 보류 풀림
  }
});

test("동시 갱신 — 서로 덮지 않음(100개 동시 저장·옮기기 확정이 섞여도 모두 남음)", async () => {
  const { fs, s } = make(JSON.stringify({ gen: 7, keep: true }));
  const jobs = [];
  for (let i = 0; i < 100; i++) jobs.push(s.save({ [`k${i}`]: i }));
  jobs.push(s.save({ tier: "xl" }), s.save({ modelsDir: "D:\\New\\MusicModels" }), s.commit({ jobId: "job-9", set: { imageDir: "D:\\New\\ImageModels" }, genBefore: 7 }), s.save({ imageDir2: "x" }));
  await Promise.all(jobs);
  const d = disk(fs);
  for (let i = 0; i < 100; i++) assert.equal(d[`k${i}`], i);
  assert.deepEqual([d.keep, d.tier, d.modelsDir, d.imageDir, d.gen, d.lastJob, d.imageDir2], [true, "xl", "D:\\New\\MusicModels", "D:\\New\\ImageModels", 8, "job-9", "x"]);
  // 확정은 같은 인스턴스(store)로 — 이후 저장도 gen·lastJob 보존
  assert.equal(s.commit, s.commit);
  await s.save({ tier: "base" });
  assert.deepEqual([disk(fs).gen, disk(fs).lastJob], [8, "job-9"]);
});

test("main.mjs 연결 — 설정 쓰기 다섯 곳 모두 한 인스턴스, 옮기기·정리·자동 그림 폴더 정리 전에 보류 확인", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/main.mjs", import.meta.url)), "utf8");
  // 직접 쓰기 없음, 인스턴스 하나
  assert.doesNotMatch(src, /writeFile\(engineSettingsFile/);
  assert.equal(src.match(/createEngineSettings\(/g).length, 1);
  assert.match(src, /const saveEngineSettings = \(patch\) => engineSettings\.save\(patch\);/);
  assert.match(src, /const readEngineSettings = \(\) => engineSettings\.read\(\);/);
  // 다섯 호출(모델 폴더 2·그림 폴더 2·음질 1)
  const calls = src.match(/saveEngineSettings\(\{ (modelsDir|imageDir|tier):/g);
  assert.deepEqual(calls.map((c) => c.split("{ ")[1]).sort(), ["imageDir:", "imageDir:", "modelsDir:", "modelsDir:", "tier:"]);
  const at = (s, from = 0) => {
    const i = src.indexOf(s, from);
    assert.ok(i >= 0, `없음: ${s}`);
    return i;
  };
  // 자동 그림 폴더 정리 앞에 보류 확인
  assert.ok(at("const imageSettleHold = await engineSettings.holdIfBroken();") < at("await settleImageDir({"));
  // 모델 폴더 옮기기: 보류 확인이 폴더 만들기·옮기기보다 앞
  const mv = at("async function moveModels(");
  assert.ok(at("if (await engineSettings.holdIfBroken()) return { ok: false, status: 409, error: SETTINGS_HOLD_MESSAGE };", mv) < at("await mkdir(to, { recursive: true });", mv));
  // 모델 항목 지우기: 보류 확인이 지우기보다 앞
  const rmv = at("async function removeStorageItem(");
  assert.ok(at("engineSettings.holdIfBroken()", rmv) < at("await removeBestEffort(p)", rmv));
  // 그림 모델 폴더 옮기기: 보류면 옮기기 전에 오류
  const mi = at("const moveImageModels = async (target, mode) => {");
  assert.ok(at("throw new Error(SETTINGS_HOLD_MESSAGE)", mi) < at("return moveImageModelsNow(target, mode);", mi));
  // 음질 저장 실패면 구성 바꾸지 않음
  const sq = at("async function setQuality(");
  assert.ok(at("return { ok: false, status: 409, error: SETTINGS_HOLD_MESSAGE };", sq) < at("profile = tier;", sq));
  assert.ok(SETTINGS_HOLD_MESSAGE.includes("engine-settings.json"));
});
