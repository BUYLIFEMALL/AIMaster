// ENGINE-MODEL-ROOT-LOCAL 1단계 — 계획 헬퍼 모의 시험(파일을 건드리지 않음, 윈도우 경로 규칙 path.win32)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { checkOutputTarget, defaultLayout, defaultModelRoot, outputNameCandidates, outputSaveFailure, planRootMove, recoveryOps, resolveMusicDir, resolveOutputDirs, rootMoveOps, safeBaseName, uniqueOutputName } from "../src/modelRoot.mjs";

const p = path.win32;
const GB = 1024 ** 3;
const LAD = "C:\\Users\\u\\AppData\\Local";
const DATA = `${LAD}\\FreeMusicEngine`;

test("루트 — 그림 폴더 상위, 없으면 지금 그림 기본 규칙과 같은 …\\AIMaster", () => {
  assert.equal(defaultModelRoot({ imageDir: "E:\\AIMaster\\ImageModels", p }), "E:\\AIMaster");
  assert.equal(defaultModelRoot({ modelsDir: "D:\\Models\\FreeMusicEngine", p }), "D:\\AIMaster");
  assert.equal(defaultModelRoot({ localAppData: LAD, p }), `${LAD}\\AIMaster`);
  assert.deepEqual(defaultLayout("E:\\AIMaster", p), { root: "E:\\AIMaster", image: "E:\\AIMaster\\ImageModels", music: "E:\\AIMaster\\MusicModels", imageOut: "E:\\AIMaster\\그림", songs: "E:\\AIMaster\\노래" });
});

test("음악 자리 — 고른 폴더·받아 둔 기본 폴더는 그대로(다시 받기·자동 이동 0), 아무것도 없을 때만 루트\\MusicModels", () => {
  assert.deepEqual(resolveMusicDir({ modelsDir: "D:\\M", hasMusicModels: true, dataDir: DATA, root: "E:\\AIMaster", p }), { dir: "D:\\M", save: false, reason: "custom" });
  assert.deepEqual(resolveMusicDir({ hasMusicModels: true, dataDir: DATA, root: "E:\\AIMaster", p }), { dir: DATA, save: false, reason: "existing" });
  assert.deepEqual(resolveMusicDir({ hasMusicModels: false, dataDir: DATA, root: "E:\\AIMaster", p }), { dir: "E:\\AIMaster\\MusicModels", save: true, reason: "fresh-root" });
});

test("결과 폴더 — 기본은 루트\\그림·루트\\노래, 고른 폴더·곡이 있는 예전 노래 폴더는 그대로", () => {
  const fresh = resolveOutputDirs({ root: "E:\\AIMaster", p });
  assert.equal(fresh.imageOut.dir, "E:\\AIMaster\\그림");
  assert.equal(fresh.songs.dir, "E:\\AIMaster\\노래");
  assert.ok(fresh.imageOut.save && fresh.songs.save);
  const legacy = resolveOutputDirs({ root: "E:\\AIMaster", legacyLibraryDir: "C:\\Users\\u\\Music\\무료음악", hasLegacySongs: true, imageOutDir: "F:\\그림모음", p });
  assert.deepEqual(legacy.songs, { dir: "C:\\Users\\u\\Music\\무료음악", save: false, reason: "existing" });
  assert.deepEqual(legacy.imageOut, { dir: "F:\\그림모음", save: false, reason: "custom" });
  const picked = resolveOutputDirs({ root: "E:\\AIMaster", libraryDir: "G:\\Songs", p });
  assert.deepEqual(picked.songs, { dir: "G:\\Songs", save: false, reason: "custom" });
});

const base = { current: { image: `${LAD}\\AIMaster\\ImageModels`, music: DATA }, sizes: { image: 8 * GB, music: 30 * GB }, p };

test("루트 옮기기 — 다른 드라이브는 복사, 그림 먼저, 필요 공간 = 합계 + 2GB", () => {
  const plan = planRootMove({ ...base, target: "E:\\Engine", free: () => 100 * GB });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.steps.map((s) => [s.kind, s.method, s.to]), [["image", "copy", "E:\\Engine\\ImageModels"], ["music", "copy", "E:\\Engine\\MusicModels"]]);
  assert.equal(plan.needBytes, 38 * GB);
});

test("드라이브 맨 위를 고르면 그 아래 AIMaster, 이미 그 자리면 할 일 없음", () => {
  assert.equal(planRootMove({ ...base, target: "E:\\", free: () => 100 * GB }).root, "E:\\AIMaster");
  const here = planRootMove({ current: { image: "E:\\AIMaster\\ImageModels", music: "e:\\aimaster\\musicmodels\\" }, target: "E:\\AIMaster", p });
  assert.equal(here.noop, true); // 대소문자·끝 구분자 다른 별칭도 같은 자리
});

test("출발·대상 겹침·별칭 거절 — 지금 모델 폴더 안쪽, 정션으로 같은 곳", () => {
  assert.match(planRootMove({ ...base, target: `${DATA}\\sub` }).error, /겹치는|안쪽/);
  assert.match(planRootMove({ ...base, target: `${LAD}\\AIMaster\\ImageModels\\x` }).error, /겹치는|안쪽/);
  const real = (x) => (x.toLowerCase().startsWith("j:\\link") ? x.replace(/^j:\\link/i, DATA) : x);
  assert.match(planRootMove({ ...base, target: "J:\\Link", real }).error, /겹치는|안쪽/);
});

test("노래 저장 폴더·그림 결과 폴더·엔진 데이터 폴더와 겹치면 거절, 루트 안 형제 폴더는 괜찮음", () => {
  assert.match(planRootMove({ ...base, target: "G:\\Songs\\Models", libraryDirs: ["G:\\Songs"] }).error, /노래 저장 폴더/);
  assert.match(planRootMove({ ...base, target: "G:\\R", libraryDirs: ["G:\\R\\MusicModels\\곡"] }).error, /노래 저장 폴더/);
  assert.match(planRootMove({ ...base, target: "G:\\R", outputDirs: ["G:\\R\\ImageModels\\out"] }).error, /노래 저장 폴더/);
  assert.equal(planRootMove({ ...base, target: "G:\\R", libraryDirs: ["G:\\R\\노래"], outputDirs: ["G:\\R\\그림"], free: () => 100 * GB }).ok, true);
  assert.match(planRootMove({ current: { image: "E:\\I\\ImageModels", music: "E:\\M" }, target: `${DATA}\\x`, protectedDirs: [DATA], p }).error, /엔진 데이터/);
});

test("공간 부족은 거절, 같은 볼륨 이름 바꾸기는 공간 계산에서 빠짐", () => {
  assert.match(planRootMove({ ...base, target: "E:\\R", free: () => 30 * GB }).error, /필요 약 40GB, 남은 30GB/);
  const sameVol = planRootMove({ ...base, target: "C:\\R", sameVolume: () => true, free: () => 1 * GB });
  assert.equal(sameVol.ok, true);
  assert.equal(sameVol.needBytes, 0);
});

test("실행 순서 — 복사 → 이름 바꾸기 → 둘 다 확인 → 설정 저장 → 원본 정리(맨 끝, 복사한 원본만)", () => {
  const plan = planRootMove({ ...base, target: "C:\\R", sameVolume: (a) => a.includes("ImageModels"), free: () => 100 * GB });
  const ops = rootMoveOps(plan);
  assert.deepEqual(ops.map((o) => o.op + (o.kind ? `:${o.kind}` : "")), ["prepare", "copy:music", "rename:image", "verify", "commit", "cleanup-originals"]);
  const commit = ops.find((o) => o.op === "commit");
  assert.deepEqual(commit.set, { imageDir: "C:\\R\\ImageModels", modelsDir: "C:\\R\\MusicModels" });
  assert.deepEqual(commit.previous, { imageDir: base.current.image, modelsDir: DATA });
  assert.deepEqual(ops.at(-1).paths, [DATA]);
  assert.ok(ops.findIndex((o) => o.op === "commit") > ops.findIndex((o) => o.op === "verify"));
});

test("두 복사 중 하나 실패 — 설정 저장 전이면 이름 바꾼 것 되돌리고 우리가 만든 대상만 지움, 원본·설정 그대로, 다시 하면 같은 계획", () => {
  const plan = planRootMove({ ...base, target: "C:\\R", sameVolume: (a) => a.includes("ImageModels"), free: () => 100 * GB });
  const ops = rootMoveOps(plan);
  const done = ops.slice(0, 1); // prepare만 끝나고 음악 복사 실패
  const rec = recoveryOps(done);
  assert.deepEqual(rec.map((o) => o.op), ["remove-marked"]);
  assert.ok(!rec.some((o) => o.op === "commit" || o.op === "cleanup-originals"));
  // 복사·이름 바꾸기까지 끝난 뒤 확인에서 중단
  const rec2 = recoveryOps(ops.slice(0, 3));
  assert.deepEqual(rec2.map((o) => o.op), ["rename", "remove-marked"]);
  assert.deepEqual([rec2[0].from, rec2[0].to], ["C:\\R\\ImageModels", base.current.image]);
  assert.deepEqual(planRootMove({ ...base, target: "C:\\R", sameVolume: (a) => a.includes("ImageModels"), free: () => 100 * GB }), plan);
});

test("설정 저장 뒤 중단 — 원본 정리만 이어서, 다 끝났으면 할 일 없음", () => {
  const plan = planRootMove({ ...base, target: "E:\\R", free: () => 100 * GB });
  const ops = rootMoveOps(plan);
  const afterCommit = ops.slice(0, ops.findIndex((o) => o.op === "commit") + 1);
  assert.deepEqual(recoveryOps(afterCommit), [{ op: "cleanup-originals", paths: [base.current.image, DATA] }]);
  assert.deepEqual(recoveryOps(ops), []);
});

test("결과 폴더 고르기 — 모델 폴더와 겹치면 거절, 드라이브 맨 위는 AIMaster\\그림", () => {
  const models = { image: "E:\\AIMaster\\ImageModels", music: "E:\\AIMaster\\MusicModels" };
  assert.equal(checkOutputTarget({ target: "F:\\", kind: "image", models, p }).dir, "F:\\AIMaster\\그림");
  assert.equal(checkOutputTarget({ target: "F:\\", kind: "song", models, p }).dir, "F:\\AIMaster\\노래");
  assert.match(checkOutputTarget({ target: "E:\\AIMaster\\ImageModels\\out", kind: "image", models, p }).error, /모델 폴더/);
  assert.match(checkOutputTarget({ target: "E:\\AIMaster", kind: "image", models, p }).error, /모델 폴더/);
  assert.equal(checkOutputTarget({ target: "E:\\AIMaster\\그림", kind: "image", models, p }).ok, true);
  assert.match(checkOutputTarget({ target: `${DATA}\\out`, kind: "image", models, protectedDirs: [DATA], p }).error, /엔진 데이터/);
});

test("이름 충돌 — 기존 파일은 덮어쓰지 않고 (2)(3)…, 금지 글자는 바꿈", () => {
  const have = new Set(["E:\\out\\가을 숲.png", "E:\\out\\가을 숲 (2).png"]);
  assert.equal(uniqueOutputName({ dir: "E:\\out", base: "가을 숲", ext: "png", exists: (f) => have.has(f), p }), "E:\\out\\가을 숲 (3).png");
  assert.equal(uniqueOutputName({ dir: "E:\\out", base: "a/b:c?", ext: ".png", exists: () => false, p }), "E:\\out\\a_b_c_.png");
  assert.equal(uniqueOutputName({ dir: "E:\\out", base: "x", ext: "png", exists: () => true, p, max: 3 }), null);
});

test("저장 실패 — 결과는 그대로 두고 이유만, 응답에 경로 없음(⑤)", () => {
  assert.deepEqual(outputSaveFailure({ code: "ENOSPC", path: "E:\\out\\a.png" }), { kept: true, saved: false, reason: "no-space", message: "결과 저장 폴더에 남은 공간이 없습니다. 그림은 엔진에 그대로 있어 사이트에서 받을 수 있습니다." });
  for (const code of ["ENOENT", "EACCES", "EPERM", "EROFS", "EEXIST", "EIO"]) {
    const r = outputSaveFailure({ code, path: "Z:\\비밀\\x.png", message: "Z:\\비밀\\x.png 실패" });
    assert.equal(r.kept, true);
    assert.doesNotMatch(r.message, /[A-Za-z]:\\|\//);
  }
  assert.equal(outputSaveFailure({ code: "ENOENT" }).reason, "missing");
  assert.equal(outputSaveFailure(new Error("x")).reason, "failed");
});

test("① 이름이 ..로 시작하는 하위 폴더도 안쪽으로 판정", () => {
  assert.match(planRootMove({ current: { image: "E:\\I\\ImageModels", music: "E:\\Old" }, target: "E:\\Old\\..data", free: () => 100 * GB, sizes: { image: 1, music: 1 }, p }).error, /안쪽|겹치는/);
  assert.match(planRootMove({ ...base, target: "G:\\R", libraryDirs: ["G:\\R\\MusicModels\\..곡"], free: () => 100 * GB }).error, /노래 저장 폴더/);
  assert.match(checkOutputTarget({ target: "E:\\M\\..out", kind: "image", models: { music: "E:\\M" }, p }).error, /모델 폴더/);
  assert.equal(checkOutputTarget({ target: "E:\\..M", kind: "image", models: { music: "E:\\M" }, p }).ok, true); // 형제 폴더 「..M」은 겹침 아님
});

test("② 파일 이름 한 칸 — 두 구분자·금지 글자·예약 이름·점/공백 끝", () => {
  assert.equal(safeBaseName("a\\b/c:d"), "a_b_c_d");
  assert.equal(safeBaseName("CON"), "_CON");
  assert.equal(safeBaseName("nul.txt"), "_nul.txt");
  assert.equal(safeBaseName("com1 "), "_com1");
  assert.equal(safeBaseName("LPT9.png"), "_LPT9.png");
  assert.equal(safeBaseName(".."), "그림");
  assert.equal(safeBaseName("  "), "그림");
  assert.equal(safeBaseName("가을 숲. . "), "가을 숲");
  assert.equal(safeBaseName("console"), "console");
  const c = outputNameCandidates({ dir: "E:\\out", base: "..\\..\\Windows\\x", ext: "p/ng", p, max: 2 });
  assert.deepEqual(c, ["E:\\out\\.._.._Windows_x.png", "E:\\out\\.._.._Windows_x (2).png"]);
  for (const f of c) assert.equal(p.dirname(f), "E:\\out"); // 언제나 그 폴더 바로 아래 한 칸
});

test("③ 미설치·폴더 없음 쪽은 옮기지 않고 새 자리만 저장, 이미 그 자리면 그대로", () => {
  const plan = planRootMove({ current: { image: `${LAD}\\AIMaster\\ImageModels`, music: DATA }, present: { image: true, music: false }, sizes: { image: 2 * GB }, target: "E:\\R", free: () => 100 * GB, p });
  assert.deepEqual(plan.steps.map((s) => [s.kind, s.method]), [["image", "copy"], ["music", "set"]]);
  const ops = rootMoveOps(plan);
  assert.deepEqual(ops.find((o) => o.op === "commit").set, { imageDir: "E:\\R\\ImageModels", modelsDir: "E:\\R\\MusicModels" });
  assert.deepEqual(ops.find((o) => o.op === "verify").kinds, ["image"]);
  assert.deepEqual(ops.at(-1).paths, [`${LAD}\\AIMaster\\ImageModels`]); // 음악 원본은 정리 대상 아님
  const onlySet = planRootMove({ current: { image: "", music: "" }, target: "E:\\R", p }); // 둘 다 미설치 — 공간·크기 몰라도 됨
  assert.deepEqual(onlySet.steps.map((s) => s.method), ["set", "set"]);
  assert.deepEqual(rootMoveOps(onlySet).filter((o) => ["copy", "rename"].includes(o.op)), []);
  assert.equal(planRootMove({ current: { image: "E:\\R\\ImageModels", music: "" }, target: "E:\\R", p }).steps.length, 1);
});

test("④ 크기·남은 공간 모름은 0으로 치지 않고 대기, 비어 있지 않은 대상은 거절", () => {
  const noSize = planRootMove({ current: base.current, sizes: { image: 1 * GB }, target: "E:\\R", free: () => 100 * GB, p });
  assert.equal(noSize.pending, true);
  assert.equal(noSize.reason, "size-unknown");
  const noFree = planRootMove({ ...base, target: "E:\\R", free: () => null });
  assert.equal(noFree.pending, true);
  assert.equal(noFree.reason, "free-unknown");
  assert.equal(planRootMove({ ...base, target: "E:\\R", free: () => NaN }).reason, "free-unknown");
  const busy = planRootMove({ ...base, target: "E:\\R", free: () => 100 * GB, nonEmpty: (d) => d.endsWith("MusicModels") });
  assert.equal(busy.status, 409);
  assert.match(busy.error, /비어 있지 않습니다/);
  assert.equal(rootMoveOps(busy).length, 0); // 대기·거절이면 실행 단계 없음
});
