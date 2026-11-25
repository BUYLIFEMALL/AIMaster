// ENGINE-STARTUP-SETTINGS-P2 — 엔진 설정 쓰기 단일화 시험(메모리 fs 주입, 실제 파일·사용자 폴더 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bootSettings, createEngineSettings, SETTINGS_HOLD_MESSAGE } from "../src/engineSettings.mjs";
import { settleImageDir } from "../src/imageArt.mjs";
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
  // P2-FRESH: 한 번 읽은 판정(boot)의 settleImage로 막고, current·target도 같은 boot 값
  assert.ok(at("const boot = bootSettings(bootGate.open ? await engineSettings.status()") < at("let imageDir = !boot.settleImage"));
  assert.ok(at("let imageDir = !boot.settleImage") < at("await settleImageDir({"));
  assert.ok(at("current: boot.imageDir,") > at("await settleImageDir({") && at("target: defaultImageDir({ modelsDir: boot.modelsDir, fallback: dataDir })") > at("await settleImageDir({"));
  assert.ok(at("applyHeavyDir(boot.heavyDir, boot.custom);") < at("await settleImageDir({") && at("profile = boot.profile;") < at("await settleImageDir({"));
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

// ── P2-FRESH(Master msg_76a1df708b2c, Mac msg_b716b393653e) — 포트 확보 뒤 한 번 읽은 최신 설정으로 일관 적용 ──
const DATA = "C:\\Users\\u\\AppData\\Local\\FreeMusicEngine";
const OPTS = [{ id: "turbo", supported: true }, { id: "xl", supported: true }, { id: "xl-big", supported: false }];
const DEF = { id: "turbo", label: "기본" };
const boot = async (s) => bootSettings(await s.status(), { dataDir: DATA, options: OPTS, defaultProfile: DEF });

test("기동 판정 — 파일 없음·정상·손상·권한 실패에서 폴더·음질·그림 폴더·자동 정리 여부가 같은 한 번의 값으로", async () => {
  // 파일 없음: 기본 폴더·기본 음질·그림 폴더 없음 → 자동 정리 허용
  assert.deepEqual({ ...(await boot(make().s)) }, { hold: "", modelsDir: "", heavyDir: DATA, custom: false, tier: "", profile: DEF, imageDir: "", settleImage: true });
  // 정상: 저장된 값 그대로
  const v = { modelsDir: "D:\\AIMaster\\MusicModels", imageDir: "D:\\AIMaster\\ImageModels", tier: "xl" };
  assert.deepEqual({ ...(await boot(make(JSON.stringify(v)).s)) }, { hold: "", modelsDir: v.modelsDir, heavyDir: v.modelsDir, custom: true, tier: "xl", profile: OPTS[1], imageDir: v.imageDir, settleImage: true });
  // 지원하지 않는 음질·이상한 값 → 기본 음질, 문자열 아닌 경로는 없는 것으로
  const odd = await boot(make(JSON.stringify({ tier: "xl-big", modelsDir: 5, imageDir: ["x"] })).s);
  assert.deepEqual([odd.profile, odd.heavyDir, odd.custom, odd.imageDir], [DEF, DATA, false, ""]);
  // 손상·권한 실패: 보류 — 기본 폴더·기본 음질·자동 정리 0
  const c = await boot(make("{bad").s);
  assert.deepEqual([c.hold, c.heavyDir, c.profile, c.settleImage, c.imageDir], ["corrupt-parse", DATA, DEF, false, ""]);
  const e = make(JSON.stringify(v));
  e.fs.readFail = "EACCES";
  const r = await boot(e.s);
  assert.deepEqual([r.hold, r.heavyDir, r.custom, r.profile, r.settleImage], ["read-EACCES", DATA, false, DEF, false]);
  assert.ok(Object.isFrozen(r));
  // 모양이 이상한 status도 보류
  assert.equal(bootSettings(undefined, { dataDir: DATA, options: OPTS, defaultProfile: DEF }).hold, "unknown");
});

test("재현 — 포트를 잡기 전 읽은 낡은 값 대신, 앞 엔진이 포트를 놓기 전에 쓴 최신 기록으로", async () => {
  const { fs, s } = make(JSON.stringify({ tier: "turbo" })); // 새 엔진이 켜질 때(포트 잡기 전) 디스크
  const stale = { ...(await s.read()) }; // 0.8.8·P2 방식: 포트 잡기 전에 읽어 둔 값
  // 앞 엔진(아직 포트 소유)이 끄기 직전에 모델 폴더·그림 폴더·음질을 저장
  fs.files.set(FILE, JSON.stringify({ tier: "xl", modelsDir: "E:\\Models", imageDir: "E:\\Img\\ImageModels" }));
  // (여기서 새 엔진이 포트를 잡고, 보관함 초기화가 늦게 끝난 뒤) 한 번 읽어 판정
  const b = await boot(s);
  assert.deepEqual([b.heavyDir, b.profile.id, b.imageDir], ["E:\\Models", "xl", "E:\\Img\\ImageModels"]);
  assert.deepEqual(stale, { tier: "turbo" }); // 낡은 값이었다면 기본 폴더·turbo·그림 폴더 없음(자동 이동 대상)으로 켜졌을 것
});

test("재현 — 낡은 값에는 imageDir가 없었어도 최신 설정의 지정 폴더를 그대로(자동 이동·저장 0)", async () => {
  const { fs, s } = make(JSON.stringify({}));
  fs.files.set(FILE, JSON.stringify({ imageDir: "F:\\Pick\\ImageModels" }));
  const b = await boot(s);
  assert.equal(b.settleImage, true);
  let saves = 0;
  const out = await settleImageDir({ current: b.imageDir, legacy: `${DATA}\\engines\\image-sdcpp`, target: "Z:\\nowhere\\ImageModels", save: async () => saves++, log: () => {} });
  assert.deepEqual(out, { dir: "F:\\Pick\\ImageModels", moved: false, kept: false });
  assert.equal(saves, 0);
  assert.equal(fs.writes, 0);
});
