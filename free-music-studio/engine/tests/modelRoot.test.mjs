// ENGINE-MODEL-ROOT-LOCAL 1단계 — 계획 헬퍼 모의 시험(파일을 건드리지 않음, 윈도우 경로 규칙 path.win32)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { MOVE_STATES, SCOPED_MESSAGES, checkOutputTarget, defaultLayout, defaultModelRoot, normalizeResult, scopedMove, outputNameCandidates, outputSaveFailure, planRootMove, recoverFromObservation, recoveryOps, redactPaths, resolveMusicDir, resolveOutputDirs, rootMoveOps, safeBaseName, uniqueOutputName } from "../src/modelRoot.mjs";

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

// ── ENGINE-MODEL-ROOT-CONTRACT: 격리 응답 고정 문구·허용 칸, 중단 복구(의도 + 관측 + 정체성) ──
test("격리 응답 — 내부 오류 글은 내보내지 않고 사유별 고정 문구만", () => {
  const nasty = ["E:\\My Files\\그림 폴더 에 쓸 수 없음", "C:/Program Files/x 실패", "\\\\NAS\\share\\a", "open '/Users/kim/a.png' failed", "D:My Docs\\x", "relative\\path\\secret 실패"];
  for (const e of nasty) {
    for (const reason of [undefined, "no-space", "bogus"]) {
      const r = normalizeResult({ ok: false, status: 400, reason, error: e, message: e });
      assert.equal(r.error, SCOPED_MESSAGES[r.reason]);
      assert.ok(!r.error.includes("My") && !r.error.includes("secret") && !/[\\/]/.test(r.error), r.error);
    }
  }
  assert.deepEqual(normalizeResult({ ok: false, status: 400, error: "D:\\M 안쪽" }), { ok: false, status: 400, reason: "rejected", error: SCOPED_MESSAGES.rejected });
  assert.equal(normalizeResult({ ok: false, status: 409, pending: true, reason: "free-unknown" }).reason, "free-unknown");
  assert.equal(normalizeResult({ ok: false, status: 500 }).reason, "failed");
  assert.equal(planRootMove({ ...base, target: "E:\\R", free: () => 1 * GB }).reason, "no-space");
});

test("격리 응답 — 성공은 허용 칸만(경로·바이트·내부 칸 버림)", () => {
  const r = normalizeResult({ ok: true }, { name: "My\\Pics", drive: "e", set: true, underRoot: false, root: "E:\\AIMaster", path: "E:\\x", plan: { steps: [{ kind: "image", method: "copy", from: "C:\\a", to: "E:\\b", bytes: 5 }], needBytes: 5 }, move: { state: "copying", kind: "image", done: 1, total: 2, message: "C:\\a 복사 중" } });
  assert.deepEqual(r, { ok: true, name: "Pics", drive: "E", set: true, underRoot: false, plan: { steps: [{ kind: "image", method: "copy" }] }, move: { state: "copying", done: 1, total: 2, kind: "image" } });
  assert.deepEqual(scopedMove({ state: "failed", reason: "needs-check", message: "D:\\x 확인" }), { state: "failed", done: 0, total: 0, reason: "needs-check", message: SCOPED_MESSAGES["needs-check"] });
  assert.equal(scopedMove({ state: "weird" }).state, "failed"); // 불명 상태는 idle이 아니라 쓰기 보류
  assert.equal("drive" in normalizeResult({ ok: true }, { drive: "C:\\" }), false);
});

test("이동 상태 — 작업 없음만 idle, 명시적 불명·부적합은 failed+needs-check(원문·경로 보존 0)", () => {
  const HOLD = { state: "failed", done: 0, total: 0, reason: "needs-check", message: SCOPED_MESSAGES["needs-check"] };
  assert.deepEqual(scopedMove(undefined), { state: "idle", done: 0, total: 0 });
  assert.deepEqual(scopedMove(null), { state: "idle", done: 0, total: 0 });
  for (const bad of [{}, { state: "weird" }, { state: "IDLE" }, { state: "C:\\x" }, { state: ["copying"] }, "copying", "C:\\move", 3, true, ["idle"], { state: { toString: () => "idle" } }]) {
    const r = scopedMove(bad);
    assert.deepEqual(r, HOLD, JSON.stringify(bad));
    assert.doesNotMatch(JSON.stringify(r), /C:|weird|IDLE/);
  }
  // 정상 10개는 그대로(실패·대기만 사유·문구)
  for (const st of MOVE_STATES) {
    const r = scopedMove({ state: st, kind: "music", done: 2, total: 5 });
    assert.equal(r.state, st);
    assert.deepEqual([r.kind, r.done, r.total], ["music", 2, 5]);
    assert.equal("reason" in r, st === "failed" || st === "pending");
  }
  assert.deepEqual(scopedMove({ state: "failed", reason: "no-space" }), { state: "failed", done: 0, total: 0, reason: "no-space", message: SCOPED_MESSAGES["no-space"] });
  assert.equal(scopedMove({ state: "pending" }).reason, "pending");
  // 성공 응답 안에서도 같은 규칙 — move 칸이 있으면 검사, 없으면 칸 없음
  assert.deepEqual(normalizeResult({ ok: true }, { move: { state: "bogus" } }).move, HOLD);
  assert.deepEqual(normalizeResult({ ok: true }, { move: undefined }).move, { state: "idle", done: 0, total: 0 });
  assert.equal("move" in normalizeResult({ ok: true }, { name: "그림" }), false);
});

test("격리 응답 값 검사 — 번호·참거짓·열거·상태 번호·이름 한 칸, 경로 값 출력 0", () => {
  const id = "0123456789abcdef0123456789abcdef";
  assert.equal(normalizeResult({ ok: true }, { pickId: id }).pickId, id);
  assert.equal(normalizeResult({ ok: true }, { pickId: null }).pickId, null); // 취소(계약)
  for (const bad of ["0123", id.toUpperCase(), `${id}0`, "C:\\x", 123, undefined, {}]) assert.equal("pickId" in normalizeResult({ ok: true }, { pickId: bad }), false, String(bad));
  for (const k of ["set", "underRoot", "exists", "modelsTogether", "outputsUnderRoot"]) {
    assert.equal(normalizeResult({ ok: true }, { [k]: true })[k], true);
    for (const bad of ["true", 1, 0, null, "C:\\x"]) assert.equal(k in normalizeResult({ ok: true }, { [k]: bad }), false, `${k}=${bad}`);
  }
  assert.deepEqual(normalizeResult({ ok: true }, { plan: { steps: [{ kind: "image", method: "copy" }, { kind: "video", method: "copy" }, { kind: "music", method: "delete" }, null, { kind: "music", method: "set" }] } }).plan, { steps: [{ kind: "image", method: "copy" }, { kind: "music", method: "set" }] });
  assert.equal("plan" in normalizeResult({ ok: true }, { plan: "C:\\x" }), false);
  assert.deepEqual(scopedMove({ state: "copying", kind: "C:\\x", done: -1, total: 1.5 }), { state: "copying", done: 0, total: 0 });
  assert.deepEqual(scopedMove({ state: "failed", reason: { toString: () => "no-space" } }).reason, "failed");
  assert.deepEqual(scopedMove(null), { state: "idle", done: 0, total: 0 });
  for (const [v, want] of [["E:\\AIMaster\\그림", "그림"], ["/Users/kim/그림", "그림"], ["\\\\NAS\\share\\out\\", "out"], ["C:", undefined], ["..", undefined], ["con", "_con"], [42, undefined]]) {
    const out = normalizeResult({ ok: true }, { name: v });
    assert.equal(out.name, want, String(v));
  }
  for (const [s, want] of [[404, 404], [599, 599], [200, 500], [302, 500], ["400", 500], [404.5, 500], [undefined, 500], [999, 500]]) {
    assert.equal(normalizeResult({ ok: false, status: s }).status, want, String(s));
  }
  assert.equal(normalizeResult({ ok: false, status: 400, reason: ["no-space"] }).reason, "rejected");
  assert.equal(normalizeResult({ ok: "yes" }, { name: "x" }).ok, false); // ok는 진짜 true만
  // 어떤 입력이든 결과 값에 경로 모양이 남지 않음
  const junk = { name: "D:\\a\\b", drive: "/", set: "C:\\", pickId: "\\\\x", plan: { steps: [{ kind: "image", method: "copy", to: "E:\\y" }] }, move: { state: "failed", reason: "C:\\z", message: "C:\\z" }, path: "E:\\p", root: "/Users/k" };
  const text = JSON.stringify(normalizeResult({ ok: true }, junk));
  assert.doesNotMatch(text, /[A-Za-z]:\\\\|\\\\\\\\|\/Users|E:|D:|C:/, text);
  // 이전 정상 계약 응답은 그대로
  assert.deepEqual(normalizeResult({ ok: true }, { name: "그림", drive: "e", set: true, underRoot: true, exists: true }), { ok: true, name: "그림", drive: "E", set: true, underRoot: true, exists: true });
  assert.deepEqual(normalizeResult({ ok: true }, { pickId: id, name: "ImageModels", drive: "D" }), { ok: true, name: "ImageModels", drive: "D", pickId: id });
});

test("경로 가리기(엔진 기록·무료음악용) — 드라이브·UNC·확장·유닉스 경로", () => {
  for (const s of ["E:\\AIMaster\\그림 에 쓸 수 없음", "C:/Users/u/x.png 실패", "\\\\NAS\\share\\a 연결 끊김", "\\\\?\\D:\\long\\path 오류", "open '/Users/kim/Music/a.png' failed"]) {
    assert.match(redactPaths(s), /\(폴더\)/);
  }
  assert.equal(redactPaths("공간 부족(필요 약 40GB)"), "공간 부족(필요 약 40GB)");
});

// 계획: 그림 = 이름 바꾸기(C:\Old\ImageModels → C:\R\ImageModels), 음악 = 복사(D:\M → C:\R\MusicModels)
const planned = (j) => ({ ...j, ops: rootMoveOps({ ok: true, steps: j.steps }) });
const J = planned({
  jobId: "job1",
  genBefore: 7,
  steps: [
    { kind: "image", method: "rename", from: "C:\\Old\\ImageModels", to: "C:\\R\\ImageModels", fromId: "id-img" },
    { kind: "music", method: "copy", from: "D:\\M", to: "C:\\R\\MusicModels", fromId: "id-mus" },
  ],
  intents: [{ i: 0, op: "prepare", state: "done" }],
});
const withIntents = (...ops) => ({ ...J, intents: ops.map((op, i) => ({
  i, op: op.split(":")[0], kind: op.split(":")[1], state: i === 0 || i < ops.length - 1 ? "done" : "intent",
})) });
const before = { gen: 7, lastJob: "old", imageDir: "C:\\Old\\ImageModels", modelsDir: "D:\\M" };
const after = { gen: 8, lastJob: "job1", imageDir: "C:\\R\\ImageModels", modelsDir: "C:\\R\\MusicModels" };
const obs = (settings, dirs) => ({ settings, dirs });
const IMG = { exists: true, id: "id-img" };
const MUS = { exists: true, id: "id-mus" };
const OTHER = { exists: true, id: "someone-else" };
const OUR = { exists: true, id: "new1", marker: true };
const DONE = { exists: true, id: "new1", marker: true, complete: true };

test("직접 복구 판정도 v2·미래 형식과 시작되지 않았거나 미확정인 복사 준비를 보류한다", () => {
  const v2 = { format: 2, rev: 3, plan: J, prepareNative: [] };
  const cases = [
    [{ ...J, intents: [] }, "prepare-pending"],
    [{ ...J, intents: [{ i: 0, op: "prepare", state: "intent" }] }, "prepare-pending"],
    [v2, "journal-version-2"],
    [{ ...J, ...v2 }, "journal-version-2"],
    [{ ...v2, format: 3 }, "journal-version-unsupported"],
    [Object.defineProperty({ ...J }, "format", { get() { assert.fail("형식 접근자를 실행함"); } }), "journal-version-unsupported"],
    [undefined, "journal-shape"],
  ];
  for (const [journal, detail] of cases) {
    const observed = { get settings() { assert.fail("보류된 기록의 설정을 읽음"); } };
    assert.deepEqual(recoverFromObservation({ journal, observed }), { state: "failed", reason: "needs-check", detail, ops: [] });
  }
});

test("복사 없는 이름 변경 계획은 비어 있는 준비 단계가 끝나지 않아도 기존 판단을 유지한다", () => {
  const steps = [J.steps[0]];
  for (const intents of [[], [{ i: 0, op: "prepare", state: "intent" }]]) {
    const journal = planned({ ...J, steps, intents });
    const observed = obs(before, { [steps[0].from]: IMG, [steps[0].to]: OUR });
    assert.deepEqual(recoverFromObservation({ journal, observed }), { state: "idle", ops: [], committed: false });
  }
});

test("중단 복구 — 저장 전: 관측으로 원래대로(우리 표시 있는 대상만 지움)", () => {
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(before, { "C:\\Old\\ImageModels": IMG, "D:\\M": MUS }) }), { state: "idle", ops: [], committed: false });
  assert.deepEqual(recoverFromObservation({ journal: withIntents("prepare", "copy:music"), observed: obs(before, { "C:\\Old\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": OUR }) }).ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }]);
  // 이름 바꾸기 직후·기록 전 끊김 — 의도 기록 있음 + 대상 자리 폴더가 원래 그림 폴더(정체성 같음)일 때만 되돌림
  const r = recoverFromObservation({ journal: withIntents("prepare", "copy:music", "rename:image"), observed: obs(before, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }) });
  assert.deepEqual(r.ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }, { op: "rename", kind: "image", from: "C:\\R\\ImageModels", to: "C:\\Old\\ImageModels" }]);
});

test("중단 복구 — 대상만 보여도 이름 바꾸기 의도가 없거나 정체성이 다르면 역 rename 0", () => {
  // 의도 기록 없음 + 원본 없음 + 대상만 있음 → 되돌리지 않음
  const noIntent = recoverFromObservation({ journal: withIntents("prepare"), observed: obs(before, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS }) });
  assert.deepEqual([noIntent.state, noIntent.ops], ["failed", []]);
  // 의도는 있는데 대상 자리 폴더가 다른 폴더
  const other = recoverFromObservation({ journal: withIntents("prepare", "copy:music", "rename:image"), observed: obs(before, { "C:\\R\\ImageModels": OTHER, "D:\\M": MUS }) });
  assert.deepEqual([other.state, other.reason, other.ops], ["failed", "needs-check", []]);
  // 의도 없음 + 원본 있음 + 대상 자리에 남의 폴더 → 그대로(손대지 않음)
  assert.deepEqual(recoverFromObservation({ journal: withIntents("prepare"), observed: obs(before, { "C:\\Old\\ImageModels": IMG, "C:\\R\\ImageModels": OTHER, "D:\\M": MUS }) }).ops, []);
  // 출발 정체성을 모름
  const noId = { ...J, steps: J.steps.map((s) => ({ ...s, fromId: undefined })) };
  assert.equal(recoverFromObservation({ journal: noId, observed: obs(before, { "C:\\Old\\ImageModels": IMG, "D:\\M": MUS }) }).detail, "journal-shape");
});

test("중단 복구 — 저장 후: 세대·대상·원본 정체성이 맞을 때만 원본 정리", () => {
  const r = recoverFromObservation({ journal: J, observed: obs(after, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }) });
  assert.deepEqual([r.committed, r.ops], [true, [{ op: "cleanup-original", kind: "music", path: "D:\\M" }]]);
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(after, { "C:\\R\\ImageModels": IMG, "C:\\R\\MusicModels": DONE }) }), { state: "idle", ops: [], committed: true });
  for (const [o, why] of [
    [obs({ ...after, gen: 9 }, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }), "generation-mismatch"],
    [obs(after, { "C:\\R\\ImageModels": IMG, "D:\\M": OTHER, "C:\\R\\MusicModels": DONE }), "source-identity-changed"],
    [obs(after, { "C:\\R\\ImageModels": OTHER, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }), "target-identity"],
    [obs(after, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": OUR }), "target-incomplete"],
    [obs({ ...after, modelsDir: "D:\\M" }, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }), "settings-partial"],
  ]) {
    const x = recoverFromObservation({ journal: J, observed: o });
    assert.deepEqual([x.state, x.reason, x.detail, x.ops], ["failed", "needs-check", why, []]);
  }
});

test("중단 복구 — 애매·충돌이면 할 일 0(needs-check)", () => {
  const fails = [
    obs({ ...before, gen: 9, lastJob: "other" }, { "C:\\Old\\ImageModels": IMG, "D:\\M": MUS }),
    obs(before, { "C:\\Old\\ImageModels": IMG, "C:\\R\\ImageModels": IMG, "D:\\M": MUS }),
    obs(before, { "D:\\M": MUS }),
    obs(before, { "C:\\Old\\ImageModels": IMG, "C:\\R\\MusicModels": OUR }),
    obs(before, { "C:\\Old\\ImageModels": IMG, "D:\\M": OTHER }),
  ];
  for (const o of fails) {
    const r = recoverFromObservation({ journal: withIntents("prepare", "copy:music", "rename:image"), observed: o });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []]);
  }
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs(before, { "C:\\Old\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": { exists: true, id: "x" } }) }).ops, []); // 표시 없는 대상 보존
  assert.deepEqual(recoverFromObservation({ journal: null, observed: obs(before, {}) }), { state: "idle", ops: [] });
});

// ── Mac msg_0435f742a65c·Master 재현 보강 ──
test("그림·음악 출발 폴더끼리 같거나 상하위면 거절", () => {
  const go = (image, music) => planRootMove({ current: { image, music }, sizes: { image: GB, music: GB }, target: "E:\\R", free: () => 100 * GB, p });
  assert.equal(go("D:\\M", "D:\\M").reason, "sources-overlap");
  assert.equal(go("D:\\M\\ImageModels", "D:\\M").reason, "sources-overlap");
  assert.equal(go("D:\\M", "d:\\m\\sub\\").reason, "sources-overlap");
  assert.equal(go("D:\\I", "D:\\..I").ok, true);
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
  assert.deepEqual([no.status, no.reason, rootMoveOps(no)], [409, "target-not-empty", []]);
  assert.equal(planRootMove({ ...args, adopt: { image: true } }).reason, "target-not-empty");
  const yes = planRootMove({ ...args, adopt: { music: true } });
  const music = yes.steps.find((s) => s.kind === "music");
  assert.deepEqual([yes.ok, music.method, music.adopted], [true, "set", true]);
  const ops = rootMoveOps(yes);
  assert.ok(!ops.some((o) => (o.op === "copy" || o.op === "rename" || o.op === "remove-marked") && o.kind === "music"));
  assert.ok(!ops.find((o) => o.op === "prepare").dirs.includes("E:\\R\\MusicModels"));
  assert.equal(planRootMove({ ...base, target: "E:\\R", free: () => 100 * GB, nonEmpty: (d) => d.endsWith("ImageModels"), adopt: { image: true } }).reason, "target-not-empty");
});

test("완료 기록만으로 되돌리지 않음 — 기록은 다 done인데 실제 설정은 그대로면 관측대로", () => {
  const allDone = { ...J, intents: J.ops.map(({ op, kind }, i) => ({ i, op, kind, state: "done" })) };
  const r = recoverFromObservation({ journal: allDone, observed: obs(before, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }) });
  assert.equal(r.committed, false);
  assert.ok(!r.ops.some((o) => o.op === "cleanup-original"));
  const early = { ...J, intents: allDone.intents.slice(0, -1).map((x) => x.op === "commit" ? { ...x, state: "intent" } : x) };
  assert.equal(recoverFromObservation({ journal: early, observed: obs(after, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }) }).committed, true);
});

// ── P3(Master msg_531e97370ccd) — 확정 전 설정 경로 = 단계 출발 경로 ──
const BEFORE_DIRS = { "C:\\Old\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": OUR };
const pre = (settings, journal = withIntents("prepare", "copy:music")) => recoverFromObservation({ journal, observed: obs(settings, BEFORE_DIRS) });
const held = (r, detail) => {
  assert.deepEqual([r.state, r.reason, r.detail, r.ops], ["failed", "needs-check", detail, []]);
};

test("확정 전 — 같은 세대여도 이전 버전이 경로만 바꿨으면 settings-changed·할 일 0(두 단계 중 하나만 어긋나도)", () => {
  // 정상(명시 경로가 출발 경로와 같음) — 기존 롤백 그대로
  assert.deepEqual(pre(before).ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }]);
  // 0.8.8이 모델 폴더만 옮김(gen 그대로)
  held(pre({ ...before, modelsDir: "E:\\Moved" }), "settings-changed");
  // 0.8.8이 그림 폴더만 옮김
  held(pre({ ...before, imageDir: "E:\\Img\\ImageModels" }), "settings-changed");
  // 둘 다
  held(pre({ ...before, imageDir: "E:\\I", modelsDir: "E:\\M" }), "settings-changed");
  // 대소문자·끝 구분자만 달라도 추정하지 않고 보류(확정 뒤 판정과 같은 문자열 비교)
  held(pre({ ...before, modelsDir: "d:\\m" }), "settings-changed");
  held(pre({ ...before, modelsDir: "D:\\M\\" }), "settings-changed");
});

test("확정 전 — 설정 칸 미기록·빈 값은 기본 자리를 추정하지 않음(출발 경로가 있으면 보류, set 단계 빈 출발이면 같음)", () => {
  // 설정에 경로 칸이 없음(기본 자리) — 출발 경로가 기본 자리인지 근거가 없으므로 보류
  held(pre({ gen: 7, lastJob: "old" }), "settings-path-unknown");
  held(pre({ gen: 7, lastJob: "old", imageDir: "C:\\Old\\ImageModels", modelsDir: "" }), "settings-path-unknown");
  held(pre({ gen: 7, lastJob: "old", imageDir: "C:\\Old\\ImageModels", modelsDir: null }), "settings-path-unknown");
  // 문자열이 아닌 값
  held(pre({ ...before, modelsDir: 5 }), "settings-path-unknown");
  held(pre({ ...before, imageDir: { p: "C:\\Old\\ImageModels" } }), "settings-path-unknown");
  // set 단계(받아 둔 것 없음 — 출발 빈 값) + 설정도 빈 칸 → 같음, 할 일 0
  const setOnly = planned({ jobId: "job2", genBefore: 0, steps: [{ kind: "image", method: "set", from: "", to: "C:\\R\\ImageModels" }], intents: [] });
  assert.deepEqual(recoverFromObservation({ journal: setOnly, observed: obs({ gen: 0 }, {}) }), { state: "idle", ops: [], committed: false });
  assert.deepEqual(recoverFromObservation({ journal: setOnly, observed: obs({ gen: 0, imageDir: "" }, {}) }), { state: "idle", ops: [], committed: false });
  assert.deepEqual(recoverFromObservation({ journal: setOnly, observed: obs({ gen: 0, imageDir: undefined }, {}) }), { state: "idle", ops: [], committed: false }); // 관측기가 미기록 키를 undefined로
  // set 단계인데 설정에는 경로가 생김(이전 버전이 기본 폴더를 정해 저장) → 보류
  held(recoverFromObservation({ journal: setOnly, observed: obs({ gen: 0, imageDir: "D:\\AIMaster\\ImageModels" }, {}) }), "settings-changed");
  // P3-NULL: 명시 null·문자열 아닌 값은 빈 출발과 같다고 보지 않음
  for (const v of [null, 0, false, [], {}]) held(recoverFromObservation({ journal: setOnly, observed: obs({ gen: 0, imageDir: v }, {}) }), "settings-path-unknown");
});

test("재현(P3-NULL) — set 빈 출발 그림 + 명시 null + 음악 copy: 정상 음악 롤백이 있어도 전체 계획 동작 0", () => {
  const mixed = planned({
    jobId: "job3",
    genBefore: 7,
    steps: [
      { kind: "image", method: "set", from: "", to: "C:\\R\\ImageModels" },
      { kind: "music", method: "copy", from: "D:\\M", to: "C:\\R\\MusicModels", fromId: "id-mus" },
    ],
    intents: [
      { i: 0, op: "prepare", state: "done" },
      { i: 1, op: "copy", kind: "music", state: "intent" },
    ],
  });
  const dirs = { "D:\\M": MUS, "C:\\R\\MusicModels": OUR };
  // 명시 null → 할 일 0(음악 대상 지우기도 하지 않음)
  held(recoverFromObservation({ journal: mixed, observed: obs({ gen: 7, imageDir: null, modelsDir: "D:\\M" }, dirs) }), "settings-path-unknown");
  // 미기록(undefined)·빈 문자열이면 정상 음악 롤백
  for (const imageDir of [undefined, ""]) {
    assert.deepEqual(recoverFromObservation({ journal: mixed, observed: obs({ gen: 7, imageDir, modelsDir: "D:\\M" }, dirs) }).ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }], String(imageDir));
  }
});

test("확정 전 — 과거 gen 칸 없는 설정(gen 0)·같은 세대 다른 경로", () => {
  const J0 = { ...withIntents("prepare", "copy:music"), genBefore: 0 };
  // gen 칸 없음 = 0으로 보는 것은 관측 쪽 계약(settingsGen) — 여기서는 0 그대로 넘어온 경우
  assert.deepEqual(pre({ gen: 0, imageDir: "C:\\Old\\ImageModels", modelsDir: "D:\\M" }, J0).ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }]);
  held(pre({ gen: 0, imageDir: "C:\\Old\\ImageModels", modelsDir: "F:\\Other" }, J0), "settings-changed");
  held(pre({ gen: 0 }, J0), "settings-path-unknown");
  // 세대가 다르면 기존대로 settings-changed(경로 비교 전)
  held(pre({ ...before, gen: 8 }), "settings-changed");
});

test("확정 전 경로 확인은 음질(tier) 등 다른 칸과 무관, 확정 뒤 정리·판정은 그대로", () => {
  assert.deepEqual(pre({ ...before, tier: "xl", futureField: 1 }).ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }]);
  // 이름 바꾸기 되돌리기(정상)도 그대로
  const r = recoverFromObservation({ journal: withIntents("prepare", "copy:music", "rename:image"), observed: obs({ ...before, tier: "base" }, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }) });
  assert.deepEqual(r.ops, [{ op: "remove-marked", kind: "music", path: "C:\\R\\MusicModels" }, { op: "rename", kind: "image", from: "C:\\R\\ImageModels", to: "C:\\Old\\ImageModels" }]);
  // 확정 뒤 원본 정리 — 설정 경로는 대상(기존 settings-partial 규칙), 출발 경로 비교는 하지 않음
  assert.deepEqual(recoverFromObservation({ journal: J, observed: obs({ ...after, tier: "xl" }, { "C:\\R\\ImageModels": IMG, "D:\\M": MUS, "C:\\R\\MusicModels": DONE }) }).ops, [{ op: "cleanup-original", kind: "music", path: "D:\\M" }]);
});
