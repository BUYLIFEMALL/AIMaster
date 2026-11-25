// ENGINE-089-N1-DEFAULTS(Master msg_3abe1aed097a) — 0.8.9 새 기본 이름·후보 선택 시험(메모리 fs 주입, 실제 파일·설정 기록 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { IMAGE_SUB, MUSIC_SUB, NAMES_089, chooseModelDir, classifySetting, defaultPaths089, observeCandidate, selectModelDir } from "../src/modelRoot.mjs";

const err = (code) => Object.assign(new Error(code), { code });

/**
 * 메모리 fs(읽기 셋만) — tree: { [경로]: "dir" | "file" | "link" | { deny: code } }, 하위 항목은 경로 접두로 계산.
 * alias: { [경로]: 다른 실제 경로 }. 읽기 셋 밖 속성(쓰기 등)에 접근하면 기록 → 시험에서 0 확인.
 */
function memFs(p, tree, alias = {}) {
  const touched = [];
  const node = (x) => tree[x];
  const parentIsFile = (x) => {
    let d = p.dirname(x);
    while (d !== p.dirname(d)) {
      if (node(d) === "file") return true;
      d = p.dirname(d);
    }
    return false;
  };
  const base = {
    async lstat(x) {
      const n = node(x);
      if (n && typeof n === "object" && n.deny) throw err(n.deny);
      if (!n) throw err(parentIsFile(x) ? "ENOTDIR" : "ENOENT");
      return { isSymbolicLink: () => n === "link", isDirectory: () => n === "dir" };
    },
    async realpath(x) {
      if (!node(x)) throw err("ENOENT");
      return alias[x] ?? x;
    },
    async readdir(x) {
      const pre = x.endsWith(p.sep) ? x : x + p.sep;
      return Object.keys(tree).filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes(p.sep)).map((k) => k.slice(pre.length));
    },
  };
  const fs = new Proxy(base, {
    get(t, k) {
      if (!["lstat", "realpath", "readdir"].includes(k) && typeof k === "string") touched.push(k);
      return t[k];
    },
  });
  return { fs, touched };
}

test("새 기본 이름 — 네 이름은 분리 상수, 기존 상수(ImageModels·MusicModels)는 그대로", () => {
  assert.deepEqual({ ...NAMES_089 }, { image: "Image_Model", music: "Music_Model", imageOut: "Image_Output", songs: "Music_Output" });
  assert.ok(Object.isFrozen(NAMES_089));
  assert.deepEqual([IMAGE_SUB, MUSIC_SUB], ["ImageModels", "MusicModels"]); // 활성 기본값 변경 0
  assert.deepEqual({ ...defaultPaths089("E:\\Free_AI_Model", path.win32) }, {
    image: "E:\\Free_AI_Model\\Image_Model",
    music: "E:\\Free_AI_Model\\Music_Model",
    imageOut: "E:\\Free_AI_Model\\Image_Output",
    songs: "E:\\Free_AI_Model\\Music_Output",
  });
  assert.equal(defaultPaths089("/Volumes/Free_AI_Model", path.posix).music, "/Volumes/Free_AI_Model/Music_Model");
  for (const bad of ["", "rel", "E:\\Free_AI_Model\\", "E:\\a\\..\\b", null]) assert.throws(() => defaultPaths089(bad, path.win32), TypeError, String(bad));
});

test("설정 칸 판정 — 미기록(undefined)·빈 문자열은 같은 「기록 없음」, 문자열 아닌 값은 보류", () => {
  assert.equal(classifySetting(undefined), "unrecorded");
  assert.equal(classifySetting(""), "unrecorded");
  assert.equal(classifySetting("D:\\x"), "set");
  for (const v of [null, 0, 1, false, true, {}, [], () => {}]) assert.equal(classifySetting(v), "invalid", String(v));
});

test("단일 규칙 6분기·비문자 보류 — 순수 판정(모의 예 표 그대로)", () => {
  const O = "C:\\U\\AppData\\Local\\AIMaster\\ImageModels";
  const N = "E:\\Free_AI_Model\\Image_Model";
  const pick = (setting, oldState, newState) => ({ ...chooseModelDir({ setting, oldDir: O, oldState, newDir: N, newState }) });
  // 1 명시 경로 우선 — 다른 후보가 무엇이든
  assert.deepEqual(pick("D:\\Mine\\Pics", "content", "content"), { dir: "D:\\Mine\\Pics", rule: 1, saveOnFirstDownload: false });
  assert.deepEqual(pick("D:\\Mine\\Pics", "unknown", "unknown"), { dir: "D:\\Mine\\Pics", rule: 1, saveOnFirstDownload: false });
  // 비문자
  for (const v of [null, 5, {}]) assert.deepEqual(pick(v, "content", "missing"), { needsCheck: true, rule: 1, reason: "setting-invalid" });
  // 미기록·빈 문자열은 같은 결과
  for (const s of [undefined, ""]) {
    assert.deepEqual(pick(s, "unknown", "missing"), { needsCheck: true, rule: 2, reason: "candidate-unknown" });
    assert.deepEqual(pick(s, "content", "unknown"), { needsCheck: true, rule: 2, reason: "candidate-unknown" });
    assert.deepEqual(pick(s, "content", "missing"), { dir: O, rule: 3, saveOnFirstDownload: false });
    assert.deepEqual(pick(s, "content", "empty"), { dir: O, rule: 3, saveOnFirstDownload: false });
    assert.deepEqual(pick(s, "missing", "content"), { dir: N, rule: 4, saveOnFirstDownload: false });
    assert.deepEqual(pick(s, "empty", "content"), { dir: N, rule: 4, saveOnFirstDownload: false });
    assert.deepEqual(pick(s, "content", "content"), { needsCheck: true, rule: 5, reason: "both-content" });
    assert.deepEqual(pick(s, "empty", "empty"), { dir: N, rule: 6, saveOnFirstDownload: true }); // 주인님 사례(빈 E:\Free_AI_Model\Image_Model)
    assert.deepEqual(pick(s, "missing", "missing"), { dir: N, rule: 6, saveOnFirstDownload: true });
  }
  // 알 수 없는 상태 값은 판정 불가로
  assert.deepEqual(pick(undefined, "weird", "missing"), { needsCheck: true, rule: 2, reason: "candidate-unknown" });
  assert.ok(Object.isFrozen(chooseModelDir({ setting: "D:\\x" })));
});

test("후보 관측 — 없음·빈 폴더·내용·링크·폴더 아님·실제 경로 다름·권한 불명(Windows 모의)", async () => {
  const p = path.win32;
  const { fs, touched } = memFs(p, {
    "E:\\R": "dir",
    "E:\\R\\Empty": "dir",
    "E:\\R\\Full": "dir",
    "E:\\R\\Full\\model.bin": "file",
    "E:\\R\\Link": "link",
    "E:\\R\\AFile": "file",
    "E:\\R\\Alias": "dir",
    "E:\\R\\Deny": { deny: "EACCES" },
  }, { "E:\\R\\Alias": "F:\\Real" });
  const o = (d) => observeCandidate(d, { fs, p });
  assert.equal(await o("E:\\R\\None"), "missing");
  assert.equal(await o("E:\\R\\AFile\\Sub"), "missing"); // ENOTDIR
  assert.equal(await o("E:\\R\\Empty"), "empty");
  assert.equal(await o("E:\\R\\Full"), "content");
  assert.equal(await o("E:\\R\\Link"), "unknown");
  assert.equal(await o("E:\\R\\AFile"), "unknown");
  assert.equal(await o("E:\\R\\Alias"), "unknown");
  assert.equal(await o("E:\\R\\Deny"), "unknown");
  for (const bad of ["rel", "E:\\R\\Full\\", "", null]) assert.equal(await o(bad), "unknown");
  assert.deepEqual(touched, []); // 읽기 셋 밖 접근(쓰기 등) 0
});

test("읽기 전용 선택 — Windows·POSIX 모의 경로에서 6분기, 명시 경로면 후보를 읽지도 않음, 쓰기 0", async () => {
  for (const [p, root, oldBase] of [
    [path.win32, "E:\\Free_AI_Model", "C:\\U\\AppData\\Local\\AIMaster"],
    [path.posix, "/Volumes/Free_AI_Model", "/Users/u/Library/Application Support/AIMaster"],
  ]) {
    const O = p.join(oldBase, "ImageModels");
    const N = p.join(root, "Image_Model");
    const run = async (tree, setting, alias) => {
      const m = memFs(p, tree, alias);
      const calls = [];
      const spy = new Proxy(m.fs, { get: (t, k) => (typeof t[k] === "function" ? (...a) => (calls.push(k), t[k](...a)) : t[k]) });
      const r = await selectModelDir({ kind: "image", setting, oldDir: O, root, fs: spy, p });
      assert.deepEqual(m.touched, [], `${p.sep} 쓰기 접근`);
      return { r: { ...r }, calls };
    };
    const full = (d) => ({ [d]: "dir", [p.join(d, "model.bin")]: "file" });
    // 명시 경로 — 읽기 0
    const explicit = await run({ ...full(O), ...full(N) }, p.join(root, "Mine"));
    assert.deepEqual([explicit.r.rule, explicit.r.dir, explicit.calls], [1, p.join(root, "Mine"), []]);
    // 3 옛만 내용
    assert.deepEqual((await run({ ...full(O) }, undefined)).r, { dir: O, rule: 3, saveOnFirstDownload: false });
    // 4 새만 내용(빈 문자열 설정도 같음)
    assert.deepEqual((await run({ ...full(N) }, "")).r, { dir: N, rule: 4, saveOnFirstDownload: false });
    // 5 둘 다
    assert.deepEqual((await run({ ...full(O), ...full(N) }, undefined)).r, { needsCheck: true, rule: 5, reason: "both-content" });
    // 6 둘 다 빈 폴더 / 둘 다 없음
    assert.deepEqual((await run({ [O]: "dir", [N]: "dir" }, undefined)).r, { dir: N, rule: 6, saveOnFirstDownload: true });
    assert.deepEqual((await run({}, undefined)).r, { dir: N, rule: 6, saveOnFirstDownload: true });
    // 2 권한 불명·링크
    assert.deepEqual((await run({ [O]: { deny: "EACCES" } }, undefined)).r, { needsCheck: true, rule: 2, reason: "candidate-unknown" });
    assert.deepEqual((await run({ [N]: "link" }, undefined)).r, { needsCheck: true, rule: 2, reason: "candidate-unknown" });
    // 비문자 설정 — 읽기 0·보류
    const inv = await run({ ...full(O) }, null);
    assert.deepEqual([inv.r.reason, inv.calls], ["setting-invalid", []]);
  }
  // 음악도 같은 규칙(새 기본 Music_Model)
  const p = path.win32;
  const m = memFs(p, {});
  assert.deepEqual({ ...(await selectModelDir({ kind: "music", oldDir: "C:\\Data\\acestep", root: "E:\\Free_AI_Model", fs: m.fs, p })) }, { dir: "E:\\Free_AI_Model\\Music_Model", rule: 6, saveOnFirstDownload: true });
  await assert.rejects(selectModelDir({ kind: "video", root: "E:\\R", fs: m.fs, p }), TypeError);
});
