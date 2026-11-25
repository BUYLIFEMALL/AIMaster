// 0.8.9 폴더 위치 표시(문서 13-2) — shownPath: 사용자 프로필 한 칸만 「…」로, 불명이면 null(기존 표시)
// 주입한 realpath만 쓰는 순수 시험 — 실제 폴더·프로필·엔진은 건드리지 않는다.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { shownPath, SHOWN_MAX } from "../src/modelRoot.mjs";

const w = path.win32;
const px = path.posix;
const PROF = "C:\\Users\\홍길동";
/** 지도에 있는 것만 실제 경로로 풀고, 그 밖은 그대로 돌려주는 realpath(없음 목록은 ENOENT) */
const fsOf = (map = {}, missing = []) => ({
  async realpath(x) {
    if (missing.includes(x)) throw Object.assign(new Error("x"), { code: "ENOENT" });
    return Object.prototype.hasOwnProperty.call(map, x) ? map[x] : x;
  },
});
const show = (dir, opts = {}) => shownPath({ path: dir, profileDir: "profileDir" in opts ? opts.profileDir : PROF, fs: opts.fs ?? fsOf(), p: opts.p ?? w });

test("프로필 밖 경로는 그대로 전체 경로", async () => {
  assert.equal(await show("E:\\Free_AI_Model\\Image_Model"), "E:\\Free_AI_Model\\Image_Model");
  assert.equal(await show("D:\\AI-Music"), "D:\\AI-Music");
  assert.equal(await show("E:\\"), "E:\\");
});

test("프로필 안은 사용자 이름 한 칸만 가림 — 프로필 자체·하위", async () => {
  assert.equal(await show("C:\\Users\\홍길동\\Documents\\AI"), "C:\\Users\\…\\Documents\\AI");
  assert.equal(await show("C:\\Users\\홍길동"), "C:\\Users\\…");
  // 이름이 프로필 이름으로 시작하는 형제 폴더는 프로필 안이 아님
  assert.equal(await show("C:\\Users\\홍길동2\\Music"), "C:\\Users\\홍길동2\\Music");
});

test("대소문자가 달라도 실제 프로필 안이면 가림(가리는 쪽으로)", async () => {
  const prof = "C:\\Users\\Hong";
  // 앞부분은 실제 프로필 경로의 표기, 뒷부분은 실제 경로 표기
  assert.equal(await show("C:\\USERS\\HONG\\Music", { profileDir: prof }), "C:\\Users\\…\\Music");
});

test("8.3 짧은 이름·정션 별칭은 실제 경로로 푼 뒤 판정 — 풀리면 가림, 안 풀리면 null", async () => {
  const fs = fsOf({ "C:\\Users\\HONGGI~1\\Music": "C:\\Users\\홍길동\\Music", "D:\\link": "C:\\Users\\홍길동\\AI" });
  assert.equal(await show("C:\\Users\\HONGGI~1\\Music", { fs }), "C:\\Users\\…\\Music");
  assert.equal(await show("D:\\link", { fs }), "C:\\Users\\…\\AI"); // 정션 → 실제 위치를 가려서 보임
  // 프로필 쪽이 정션(실제 D:\Profiles\홍길동)
  const fs2 = fsOf({ [PROF]: "D:\\Profiles\\홍길동", "C:\\Users\\홍길동\\AI": "D:\\Profiles\\홍길동\\AI" });
  assert.equal(await show("C:\\Users\\홍길동\\AI", { fs: fs2 }), "D:\\Profiles\\…\\AI");
  // 프로필 안 링크가 밖을 가리키면 실제 위치(이름 없음)를 보임
  assert.equal(await show("C:\\Users\\홍길동\\big", { fs: fsOf({ "C:\\Users\\홍길동\\big": "E:\\Big" }) }), "E:\\Big");
  // realpath 뒤에도 8.3 모양이 남으면 불명
  assert.equal(await show("C:\\PROGRA~1\\X"), null);
});

test("해석 불명은 null — 경로·프로필 realpath 실패, 잘못된 입력", async () => {
  assert.equal(await show("E:\\Gone", { fs: fsOf({}, ["E:\\Gone"]) }), null);
  assert.equal(await show("E:\\A", { fs: fsOf({}, [PROF]) }), null);
  for (const bad of ["", "relative\\x", "E:\\a\\..\\b", "E:/a", null, 3, "E:\\a\u0001b"]) assert.equal(await show(bad), null, String(bad));
  for (const prof of ["", null, "Users\\x", "C:\\"]) assert.equal(await show("E:\\A", { profileDir: prof }), null, String(prof));
  // realpath가 이상한 값을 주면 null
  assert.equal(await show("E:\\A", { fs: fsOf({ "E:\\A": "rel" }) }), null);
});

test("UNC·장치 경로는 첫 범위에서 null(기존 표시)", async () => {
  for (const d of ["\\\\server\\share\\AI", "\\\\?\\C:\\Users\\홍길동", "\\\\.\\C:\\x"]) assert.equal(await show(d), null, d);
  // 실제 경로가 UNC로 풀려도 null
  assert.equal(await show("Z:\\AI", { fs: fsOf({ "Z:\\AI": "\\\\nas\\music\\AI" }) }), null);
});

test("너무 긴 결과는 null", async () => {
  const long = "E:\\" + "a".repeat(SHOWN_MAX);
  assert.equal(await show(long), null);
});

test("POSIX(맥) — /Users/이름 한 칸 가림, 역슬래시는 이름의 일부", async () => {
  const BS = String.fromCharCode(92);
  const o = { p: px, profileDir: "/Users/hong" };
  assert.equal(await show("/Users/hong/Music/AI", o), "/Users/…/Music/AI");
  assert.equal(await show("/Volumes/Data/Free_AI_Model", o), "/Volumes/Data/Free_AI_Model");
  assert.equal(await show("/Users/hong" + BS + "x", o), "/Users/hong" + BS + "x"); // 형제 이름
  assert.equal(await show("/Users/HONG/Music", o), "/Users/…/Music"); // 대소문자 무시(가리는 쪽)
});
