// ENGINE-MODEL-ROOT-LOCAL 1단계 — 계획 헬퍼 모의 시험(파일을 건드리지 않음, 윈도우 경로 규칙 path.win32)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { checkOutputTarget, defaultLayout, defaultModelRoot, normalizeResult, outputNameCandidates, outputSaveFailure, planRootMove, recoverFromObservation, recoveryOps, redactPaths, resolveMusicDir, resolveOutputDirs, rootMoveOps, safeBaseName, uniqueOutputName } from "../src/modelRoot.mjs";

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

// ── ENGINE-MODEL-ROOT-CONTRACT: 경로 가리기·응답 모양·중단 복구(합성 중단 지점) ──
test("경로 가리기 — 드라이브·UNC·확장·유닉스 경로가 응답에 남지 않음", () => {
  for (const s of ["E:\\AIMaster\\그림 에 쓸 수 없음", "C:/Users/u/x.png 실패", "\\\\NAS\\share\\a 연결 끊김", "\\\\?\\D:\\long\\path 오류", "open '/Users/kim/Music/a.png' failed", "EACCES: permission denied, open \"D:\\out\\a.png\""]) {
    const r = redactPaths(s);
    assert.doesNotMatch(r, /[A-Za-z]:[\\/]|\\\\|\/Users\//, r);
    assert.match(r, /\(폴더\)/);
  }
  assert.equal(redactPaths("공간 부족(필요 약 40GB)"), "공간 부족(필요 약 40GB)"); // 경로 없는 문구는 그대로
  assert.deepEqual(normalizeResult({ ok: false, status: 400, error: "D:\\M 안쪽은 고를 수 없습니다." }), { ok: false, status: 400, reason: "rejected", error: "(폴더) 안쪽은 고를 수 없습니다." });
  assert.equal(normalizeResult({ ok: false, status: 409, pending: true, reason: "free-unknown", error: "x" }).reason, "free-unknown");
  assert.deepEqual(normalizeResult({ ok: true }, { name: "그림", drive: "E" }), { ok: true, name: "그림", drive: "E" });
});

// 계획: 그림 = 이름 바꾸기(C:\Old\ImageModels → C:\R\ImageModels), 음악 = 복사(D:\M → C:\R\MusicModels)
const J = {
  jobId: "job1",
  genBefore: 7,
  steps: [
    { kind: "image", method: "rename", from: "C:\\Old\\ImageModels", to: "C:\\R\\ImageModels" },
    { kind: "music", method: "copy", from: "D:\\M", to: "C:\\R\\MusicModels" },
  ],
};
const before = { gen: 7, lastJob: "old", imageDir: "C:\\Old\\ImageModels", modelsDir: "D:\\M" };
const after = { gen: 8, lastJob: "job1", imageDir: "C:\\R\\ImageModels", modelsDir: "C:\\R\\MusicModels" };
const obs = (settings, dirs) => ({ settings, dirs });
const E = { exists: true };
const OUR = { exists: true, marker: true };
const DONE = { exists: true, marker: true, complete: true };

test("중단 복구 — 설정 저장 전 각 지점은 관측으로 원래대로(우리 표시 있는 대상만 지움)", () => {
  // 준비만 하고 끊김
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(before, { "C:\\Old\\ImageModels": E, "D:\\M": E }) }), { state: "idle", ops: [], committed: false });
  // 음악 복사 중 끊김
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(before, { "C:\\Old\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": OUR }) }).ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }]);
  // 그림 이름 바꾸기 직후, 기록 전 끊김 — 기록에는 intent뿐이어도 관측으로 되돌림
  const r = recoverFromObservation({ journal: J, observed: obs(before, { "C:\\R\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": DONE }) });
  assert.deepEqual(r.ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }, { op: "rename", kind: "image", from: "C:\\R\\ImageModels", to: "C:\\Old\\ImageModels" }]);
  assert.ok(!r.ops.some((o) => o.op === "cleanup-original"));
});

test("중단 복구 — 설정 교체 직후 기록 전 끊김은 관측(lastJob)으로 저장된 것으로 보고 원본 정리만", () => {
  const r = recoverFromObservation({ journal: J, observed: obs(after, { "C:\\R\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": DONE }) });
  assert.equal(r.committed, true);
  assert.deepEqual(r.ops, [{ op: "cleanup-original", kind: "music", path: "D:\\M" }]);
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(after, { "C:\\R\\ImageModels": E, "C:\\R\\MusicModels": DONE }) }), { state: "idle", ops: [], committed: true }); // 정리까지 끝남
});

test("중단 복구 — 애매·충돌이면 자동 삭제·되돌리기 0(needs-check)", () => {
  const fails = [
    obs({ ...before, gen: 9, lastJob: "other" }, { "C:\\Old\\ImageModels": E, "D:\\M": E }), // 다른 일이 설정을 바꿈
    obs(after, { "C:\\R\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": OUR }), // 저장됐는데 음악 대상 미완성
    obs({ ...after, modelsDir: "D:\\M" }, { "C:\\R\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": DONE }), // 설정이 반쪽만
    obs(after, { "D:\\M": E, "C:\\R\\MusicModels": DONE }), // 저장됐는데 그림 대상이 없음
    obs(before, { "C:\\Old\\ImageModels": E, "C:\\R\\ImageModels": E, "D:\\M": E }), // 이름 바꾸기 양쪽 다 있음
    obs(before, { "D:\\M": E }), // 그림 원본·대상 모두 없음
    obs(before, { "C:\\Old\\ImageModels": E, "C:\\R\\MusicModels": OUR }), // 음악 원본이 사라짐
  ];
  for (const o of fails) {
    const r = recoverFromObservation({ journal: J, observed: o });
    assert.equal(r.state, "failed");
    assert.equal(r.reason, "needs-check");
    assert.deepEqual(r.ops, []);
  }
  // 표시 없는 대상(우리 것이 아닐 수 있음)은 지우지 않음
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(before, { "C:\\Old\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": E }) }).ops, []);
  assert.deepEqual(recoverFromObservation({ journal: null, observed: obs(before, {}) }), { state: "idle", ops: [] });
});

// ── Mac msg_0435f742a65c·Master 재현 보강 ──
test("그림·음악 출발 폴더끼리 같거나 상하위면 거절", () => {
  const go = (image, music) => planRootMove({ current: { image, music }, sizes: { image: GB, music: GB }, target: "E:\\R", free: () => 100 * GB, p });
  assert.equal(go("D:\\M", "D:\\M").reason, "sources-overlap");
  assert.equal(go("D:\\M\\ImageModels", "D:\\M").reason, "sources-overlap");
  assert.equal(go("D:\\M", "d:\\m\\sub\\").reason, "sources-overlap");
  assert.equal(go("D:\\I", "D:\\..I").ok, true); // 「..I」는 형제
});

test("두 대상의 실제 경로가 같거나 상하위(정션 별칭)면 거절", () => {
  const real = (x) => (x.toLowerCase() === "e:\\r\\musicmodels" ? "E:\\R\\ImageModels\\x" : x);
  const r = planRootMove({ ...base, target: "E:\\R", free: () => 100 * GB, real });
  assert.equal(r.reason, "targets-overlap");
  assert.equal(rootMoveOps(r).length, 0);
});

test("설정만 바꾸는 쪽도 내용 있는 대상은 409·파일 처리 0, 명시적 연결(adopt)일 때만 채택", () => {
  const args = { current: { image: `${LAD}\\AIMaster\\ImageModels`, music: "" }, present: { image: true }, sizes: { image: GB }, target: "E:\\R", free: () => 100 * GB, nonEmpty: (d) => d.endsWith("MusicModels"), p };
  const no = planRootMove(args);
  assert.equal(no.status, 409);
  assert.equal(no.reason, "target-not-empty");
  assert.deepEqual(rootMoveOps(no), []);
  assert.equal(planRootMove({ ...args, adopt: { image: true } }).reason, "target-not-empty"); // 다른 쪽 연결은 소용없음
  const yes = planRootMove({ ...args, adopt: { music: true } });
  assert.equal(yes.ok, true);
  const music = yes.steps.find((s) => s.kind === "music");
  assert.deepEqual([music.method, music.adopted], ["set", true]);
  const ops = rootMoveOps(yes);
  assert.ok(!ops.some((o) => (o.op === "copy" || o.op === "rename" || o.op === "remove-marked") && o.kind === "music"));
  assert.ok(!ops.find((o) => o.op === "prepare").dirs.includes("E:\\R\\MusicModels")); // 채택 폴더에 표시 파일도 안 만듦
  // 옮기는 쪽은 adopt가 있어도 내용 있는 대상 거절(덮어쓰기 0)
  assert.equal(planRootMove({ ...base, target: "E:\\R", free: () => 100 * GB, nonEmpty: (d) => d.endsWith("ImageModels"), adopt: { image: true } }).reason, "target-not-empty");
});

test("완료 기록만으로 되돌리지 않음 — 기록은 다 done인데 실제 설정은 그대로면 관측대로 원래대로", () => {
  const allDone = { ...J, intents: ["prepare", "copy", "rename", "verify", "commit", "cleanup-originals"].map((op, i) => ({ i, op, state: "done" })) };
  const r = recoverFromObservation({ journal: allDone, observed: obs(before, { "C:\\R\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": DONE }) });
  assert.equal(r.committed, false);
  assert.ok(!r.ops.some((o) => o.op === "cleanup-original"));
  // 기록은 intent뿐인데 실제 설정은 이 작업으로 바뀜 → 저장된 것으로
  const early = { ...J, intents: [{ i: 0, op: "commit", state: "intent" }] };
  assert.equal(recoverFromObservation({ journal: early, observed: obs(after, { "C:\\R\\ImageModels": E, "D:\\M": E, "C:\\R\\MusicModels": DONE }) }).committed, true);
});
