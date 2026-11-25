// ENGINE-STARTUP-P5-RESTART-FIXTURE(Master msg_16513df4cd7c) — 강제 종료 뒤 재기동 복구 시험(실제 자식 프로세스).
// mkdtemp 시험 폴더의 합성 모델 폴더·임시 기록/설정에 실제 createMoveJournal·createSettingsStore·planRecovery·dispatcher를 쓴다.
// 이 시험이 만든 자식만 멈춤 지점에서 강제 종료하고, 다시 켠 자식이 복구한다. 운영 47821·사용자 폴더·다른 프로세스·제품 코드 0.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rootMoveOps } from "../src/modelRoot.mjs";

const CHILD = fileURLToPath(new URL("./restartRecoveryChild.mjs", import.meta.url));
const WAIT_MS = 15_000;
const PREFIX = "fms-restart-fixture-";
const children = new Set();
const dirs = new Set();

after(async () => {
  const errors = await cleanupAll();
  if (errors.length) throw new Error(`시험 정리 실패: ${errors.join(" / ")}`);
});

async function withTimeout(promise, ms, message) {
  let t;
  try {
    return await Promise.race([promise, new Promise((_, j) => (t = setTimeout(() => j(new Error(message)), ms)))]);
  } finally {
    clearTimeout(t);
  }
}
const isDone = (c) => c.exitCode !== null || c.signalCode !== null || !!c.spawnError;

/** 이 시험이 만든 자식만 강제 종료하고 실제 종료를 확인(못 하면 오류) */
async function killChild(c, ms = 10_000) {
  if (!children.has(c)) throw new Error("이 시험이 만든 자식이 아닙니다.");
  if (!isDone(c)) c.kill("SIGKILL");
  return withTimeout(c.exited, ms, `강제 종료 뒤에도 끝나지 않음(pid ${c.pid})`);
}
async function removeTempDir(d) {
  const abs = path.resolve(d);
  // 실제 OS 임시 폴더 바로 아래·접두사(짧은 이름·긴 이름 차이는 실제 경로로 비교)
  const tmpReal = await realpath(os.tmpdir());
  const parentReal = await realpath(path.dirname(abs)).catch(() => "");
  if (parentReal !== tmpReal || !path.basename(abs).startsWith(PREFIX)) throw new Error(`시험 폴더가 아님: ${abs}`);
  await rm(abs, { recursive: true, force: true });
  if (!(await stat(abs).then(() => false, (e) => e.code === "ENOENT"))) throw new Error(`시험 폴더가 남음: ${abs}`);
  dirs.delete(d);
}
/** 종료 미확인 자식이 쓰던 폴더는 보존·오류 보고, 나머지 추적 폴더만 삭제 */
async function cleanupAll() {
  const errors = [];
  const keep = new Set();
  for (const c of children) {
    try {
      await killChild(c);
    } catch (e) {
      errors.push(e.message);
      if (c.dir) keep.add(path.resolve(c.dir));
    }
  }
  for (const d of [...dirs]) {
    if (keep.has(path.resolve(d))) {
      errors.push(`종료 미확인 자식이 쓰던 시험 폴더를 보존함: ${d}`);
      continue;
    }
    try {
      await removeTempDir(d);
    } catch (e) {
      errors.push(e.message);
    }
  }
  return errors;
}

function spawnChild(dir, role, pause = 0) {
  const c = spawn(process.execPath, [CHILD], {
    env: { ...process.env, FMS_RESTART_FIXTURE: "1", FMS_RESTART_DIR: dir, FMS_RESTART_ROLE: role, FMS_RESTART_PAUSE: String(pause) },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  children.add(c);
  c.dir = dir;
  c.events = [];
  c.stderrText = "";
  let buf = "";
  c.stdout.setEncoding("utf8");
  c.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) c.events.push(JSON.parse(line));
      c.emit("event");
    }
  });
  c.stderr.setEncoding("utf8");
  c.stderr.on("data", (d) => (c.stderrText += d));
  c.exited = new Promise((r) => {
    c.once("exit", (code, signal) => r({ code, signal }));
    c.once("error", (e) => {
      c.spawnError = e;
      r({ code: null, signal: null, error: e.code ?? "spawn-error" });
    });
  });
  return c;
}
function waitEvent(c, pred, ms = WAIT_MS) {
  return withTimeout(
    new Promise((resolve, reject) => {
      const check = () => {
        const e = c.events.find(pred);
        if (e) {
          c.off("event", check);
          resolve(e);
        }
      };
      c.on("event", check);
      c.exited.then(() => setImmediate(() => {
        check();
        c.off("event", check);
        reject(new Error(`자식이 끝남: ${JSON.stringify(c.events)} ${c.stderrText}`));
      }));
      check();
    }),
    ms,
    `시간 초과: ${role(c)}`
  );
}
const role = (c) => c.spawnargs?.join(" ") ?? "";

/** 시험 폴더 준비 — 합성 모델 폴더(정체성 .id)·설정 gen 7 */
async function makeDir() {
  const dir = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX))); // 자식은 실제 경로만 받는다
  dirs.add(dir);
  const L = (...p) => path.join(dir, ...p);
  await mkdir(L("old", "ImageModels"), { recursive: true });
  await mkdir(L("old", "MusicModels"), { recursive: true });
  await writeFile(L("old", "ImageModels", ".id"), "100");
  await writeFile(L("old", "ImageModels", "model.bin"), "IMG");
  await writeFile(L("old", "MusicModels", ".id"), "200");
  await writeFile(L("old", "MusicModels", "model.bin"), "MUS");
  await writeFile(L("old", "MusicModels", "extra.bin"), "MUS2");
  await writeFile(L("engine-settings.json"), JSON.stringify({ gen: 7, lastJob: "old", imageDir: L("old", "ImageModels"), modelsDir: L("old", "MusicModels"), tier: "xl" }, null, 2));
  return { dir, L };
}
/** 폴더 전체(상대 경로 → 내용) */
async function tree(dir, base = dir, out = {}) {
  for (const e of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {
      out[`${path.relative(base, f)}/`] = "";
      await tree(f, base, out);
    } else out[path.relative(base, f)] = await readFile(f, "utf8");
  }
  return out;
}
/** 멈춤 지점까지 옮기다 강제 종료 */
async function moveAndKill(dir, pause) {
  const m = spawnChild(dir, "mover", pause);
  await waitEvent(m, (e) => e.event === "paused" && e.at === pause);
  const ex = await killChild(m);
  assert.ok(ex.code !== 0 || ex.signal, `강제 종료 확인: ${JSON.stringify(ex)}`);
}
/** 다시 켠 자식으로 복구 — 결과·효과 목록 */
async function recoverOnce(dir) {
  const r = spawnChild(dir, "recover");
  const res = await waitEvent(r, (e) => e.event === "result" || e.event === "error");
  assert.deepEqual(await withTimeout(r.exited, WAIT_MS, "복구 자식 종료 시간 초과"), { code: 0, signal: null }, JSON.stringify(r.events));
  assert.equal(res.event, "result", JSON.stringify(r.events));
  return { result: res.result, fx: r.events.filter((e) => e.event === "fx").map(({ pid, event, ...x }) => x) };
}
const J = (...p) => path.join(...p);
const ORIGINAL = {
  "old/": "",
  [J("old", "ImageModels") + "/"]: "",
  [J("old", "ImageModels", ".id")]: "100",
  [J("old", "ImageModels", "model.bin")]: "IMG",
  [J("old", "MusicModels") + "/"]: "",
  [J("old", "MusicModels", ".id")]: "200",
  [J("old", "MusicModels", "extra.bin")]: "MUS2",
  [J("old", "MusicModels", "model.bin")]: "MUS",
};
const settingsOf = async (L) => JSON.parse(await readFile(L("engine-settings.json"), "utf8"));
const pick = (t, keys) => Object.fromEntries(Object.entries(t).filter(([k]) => keys(k)));

test("지점 1(의도 기록 뒤·동작 전)·2(rename 뒤·done 전) — 강제 종료 뒤 재기동 복구로 원래대로, 다시 복구해도 효과 0", { timeout: 120_000 }, async () => {
  for (const [pause, expectFx] of [
    [1, [{ op: "remove-marked", path: J("R", "MusicModels") }]],
    [2, [{ op: "remove-marked", path: J("R", "MusicModels") }, { op: "rename", from: J("R", "ImageModels"), to: J("old", "ImageModels") }]],
  ]) {
    const { dir, L } = await makeDir();
    await moveAndKill(dir, pause);
    const first = await recoverOnce(dir);
    assert.deepEqual(first.fx, expectFx, `지점 ${pause}`);
    assert.deepEqual([first.result.state, first.result.settled], ["idle", true], JSON.stringify(first.result));
    const t = await tree(dir);
    assert.deepEqual(pick(t, (k) => k.startsWith("old")), ORIGINAL, `지점 ${pause}`);
    assert.equal(t[J("R", "ImageModels") + "/"], undefined);
    assert.equal(t[J("R", "MusicModels") + "/"], undefined);
    assert.equal(t["model-root-move.json"], undefined); // 기록 정리됨
    const s = await settingsOf(L);
    assert.deepEqual([s.gen, s.lastJob, s.imageDir, s.modelsDir, s.tier], [7, "old", L("old", "ImageModels"), L("old", "MusicModels"), "xl"]);
    const again = await recoverOnce(dir);
    assert.deepEqual([again.fx, again.result.state, again.result.settled, again.result.done], [[], "idle", true, 0]);
    assert.deepEqual(await tree(dir), t); // 중복 효과 0
  }
});

test("지점 3(설정 교체 뒤·응답 전)·4(정리 뒤·기록 삭제 전) — 확정 뒤 정리만 이어서(또는 0), 다시 복구해도 효과 0", { timeout: 120_000 }, async () => {
  for (const [pause, expectFx] of [
    [3, [{ op: "remove-original", path: J("old", "MusicModels") }]],
    [4, []],
  ]) {
    const { dir, L } = await makeDir();
    await moveAndKill(dir, pause);
    const first = await recoverOnce(dir);
    assert.deepEqual(first.fx, expectFx, `지점 ${pause}`);
    assert.deepEqual([first.result.state, first.result.settled], ["idle", true], JSON.stringify(first.result));
    const t = await tree(dir);
    assert.deepEqual(pick(t, (k) => k.startsWith("R")), {
      "R/": "",
      [J("R", "ImageModels") + "/"]: "",
      [J("R", "ImageModels", ".id")]: "100", // 이름 바꾼 그림 폴더(같은 정체성)
      [J("R", "ImageModels", "model.bin")]: "IMG",
      [J("R", "MusicModels") + "/"]: "",
      [J("R", "MusicModels", ".aimaster-move-job1")]: "job1",
      [J("R", "MusicModels", ".complete-job1")]: "job1",
      [J("R", "MusicModels", ".id")]: "300", // 복사본(새 정체성)
      [J("R", "MusicModels", "extra.bin")]: "MUS2",
      [J("R", "MusicModels", "model.bin")]: "MUS",
    }, `지점 ${pause}`);
    assert.deepEqual(pick(t, (k) => k.startsWith("old")), { "old/": "" }, `지점 ${pause}: 원본 모델 폴더 정리됨(빈 상위 폴더만)`);
    assert.equal(t["model-root-move.json"], undefined);
    const s = await settingsOf(L);
    assert.deepEqual([s.gen, s.lastJob, s.imageDir, s.modelsDir, s.tier], [8, "job1", L("R", "ImageModels"), L("R", "MusicModels"), "xl"]);
    const again = await recoverOnce(dir);
    assert.deepEqual([again.fx, again.result.state, again.result.settled, again.result.done], [[], "idle", true, 0]);
    assert.deepEqual(await tree(dir), t);
  }
});

test("대조 — 같은 세대 경로 변경·손상 기록이면 동작 0·기록 삭제 0·폴더 그대로", { timeout: 120_000 }, async () => {
  // 같은 세대에서 이전 버전이 모델 경로만 바꿈(지점 2에서 강제 종료 뒤)
  {
    const { dir, L } = await makeDir();
    await moveAndKill(dir, 2);
    const s = await settingsOf(L);
    await writeFile(L("engine-settings.json"), JSON.stringify({ ...s, modelsDir: L("elsewhere", "MusicModels") }, null, 2));
    const before = await tree(dir);
    const r = await recoverOnce(dir);
    assert.deepEqual([r.fx, r.result.state, r.result.reason, r.result.detail], [[], "failed", "needs-check", "settings-changed"]);
    assert.deepEqual(await tree(dir), before);
  }
  // 손상 기록(지점 1에서 강제 종료 뒤 기록 파일이 깨짐)
  {
    const { dir, L } = await makeDir();
    await moveAndKill(dir, 1);
    await writeFile(L("model-root-move.json"), "{bad");
    const before = await tree(dir);
    const r = await recoverOnce(dir);
    assert.deepEqual([r.fx, r.result.state, r.result.reason], [[], "failed", "needs-check"]);
    assert.match(r.result.detail, /^journal-/);
    assert.deepEqual(await tree(dir), before);
  }
});

test("fixture 안전 — 시험 환경값 없이 실행하면 아무것도 하지 않고 종료 0", { timeout: 30_000 }, async () => {
  const c = spawn(process.execPath, [CHILD], { env: { ...process.env, FMS_RESTART_FIXTURE: "" }, stdio: "ignore", windowsHide: true });
  children.add(c);
  c.exited = new Promise((res) => c.once("exit", (code, signal) => res({ code, signal })));
  assert.deepEqual(await withTimeout(c.exited, WAIT_MS, "종료 시간 초과"), { code: 0, signal: null });
});

// ── P5-CONTAINMENT(Master msg_59289206ed70) — 시험 루트 밖 경로 회귀(합성 sibling sentinel 보존) ──
/** 루트 밖 확인용 폴더 — 같은 임시 폴더 아래의 형제(추적·정리 대상), 안에 표시·정체성·데이터 */
async function makeSentinel(sub, id) {
  const s = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(s);
  await mkdir(path.join(s, sub), { recursive: true });
  await writeFile(path.join(s, sub, ".id"), String(id));
  await writeFile(path.join(s, sub, ".aimaster-move-job1"), "job1");
  await writeFile(path.join(s, sub, "keep.bin"), "SENTINEL");
  return s;
}
/** 손으로 만든 작업 기록(모양은 정상) */
async function writeJournal(L, steps, intents) {
  await writeFile(L("model-root-move.json"), JSON.stringify({ jobId: "job1", genBefore: 7, steps, ops: rootMoveOps({ ok: true, noop: false, steps }), intents }, null, 2));
}
const linkType = process.platform === "win32" ? "junction" : "dir";

test("루트 밖 경로 — 복사 대상·이름 바꾸기 출발이 루트 밖인 기록은 동작 0·기록 그대로·sentinel 보존", { timeout: 60_000 }, async () => {
  // (가) 복사 대상이 루트 밖(표시까지 있음) → 예전에는 remove-marked로 지울 수 있었음
  {
    const { dir, L } = await makeDir();
    const s = await makeSentinel("MusicModels", 999);
    await writeJournal(L, [
      { kind: "image", method: "rename", from: L("old", "ImageModels"), to: L("R", "ImageModels"), fromId: "1:100" },
      { kind: "music", method: "copy", from: L("old", "MusicModels"), to: path.join(s, "MusicModels"), fromId: "1:200" },
    ], [{ i: 0, op: "prepare", state: "done" }, { i: 1, op: "copy", kind: "music", state: "intent" }]);
    const before = await tree(dir);
    const sBefore = await tree(s);
    const r = await recoverOnce(dir);
    assert.deepEqual([r.fx, r.result.state, r.result.reason], [[], "failed", "needs-check"]);
    assert.deepEqual(await tree(dir), before);
    assert.deepEqual(await tree(s), sBefore);
  }
  // (나) 이름 바꾸기 출발이 루트 밖(설정도 그 경로) → 예전에는 루트 안 폴더를 바깥으로 이름 바꿀 수 있었음
  {
    const { dir, L } = await makeDir();
    const s = await makeSentinel("Other", 555);
    const outsideImg = path.join(s, "ImageModels"); // 없음 — 되돌리면 여기로 옮겨짐
    await mkdir(L("R"), { recursive: true });
    await writeFile(L("engine-settings.json"), JSON.stringify({ gen: 7, lastJob: "old", imageDir: outsideImg, tier: "xl" }, null, 2));
    // 루트 안 대상 자리에 출발 정체성(1:100)을 가진 폴더를 둠
    await mkdir(L("R", "ImageModels"));
    await writeFile(L("R", "ImageModels", ".id"), "100");
    await writeJournal(L, [{ kind: "image", method: "rename", from: outsideImg, to: L("R", "ImageModels"), fromId: "1:100" }], [{ i: 0, op: "prepare", state: "done" }, { i: 1, op: "rename", kind: "image", state: "intent" }]);
    const before = await tree(dir);
    const sBefore = await tree(s);
    const r = await recoverOnce(dir);
    assert.deepEqual([r.fx, r.result.state, r.result.reason], [[], "failed", "needs-check"]);
    assert.deepEqual(await tree(dir), before);
    assert.deepEqual(await tree(s), sBefore);
  }
});

test("링크·정션 — 루트 안 폴더가 바깥을 가리키면 동작 0, 루트 자체가 정션이면 자식이 아무것도 하지 않음", { timeout: 60_000 }, async () => {
  // (다) 지점 1에서 강제 종료 뒤 R을 바깥 sentinel을 가리키는 정션으로 바꿔 둠(그 안에 표시 있는 MusicModels)
  {
    const { dir, L } = await makeDir();
    await moveAndKill(dir, 1);
    const s = await makeSentinel("MusicModels", 300);
    await rm(L("R"), { recursive: true });
    await symlink(s, L("R"), linkType);
    const sBefore = await tree(s);
    const jBefore = await readFile(L("model-root-move.json"), "utf8");
    try {
      const r = await recoverOnce(dir);
      assert.deepEqual([r.fx, r.result.state, r.result.reason], [[], "failed", "needs-check"]);
      assert.equal(await readFile(L("model-root-move.json"), "utf8"), jBefore); // 기록 삭제 0
      assert.deepEqual(await tree(s), sBefore); // 바깥 그대로
    } finally {
      await rm(L("R"), { force: true }); // 정션만 지움(가리키는 곳은 그대로)
    }
    assert.deepEqual(await tree(s), sBefore);
  }
  // (라) 루트 자체가 정션 → 자식은 bad-args로 종료 2, 아무것도 바꾸지 않음
  {
    const { dir } = await makeDir();
    const link = path.join(await realpath(os.tmpdir()), `${PREFIX}link-${process.pid}-${Date.now()}`);
    await symlink(dir, link, linkType);
    const before = await tree(dir);
    try {
      const c = spawnChild(link, "recover");
      await waitEvent(c, (e) => e.event === "bad-args");
      assert.deepEqual(await withTimeout(c.exited, WAIT_MS, "종료 시간 초과"), { code: 2, signal: null });
      // 실제 OS 임시 폴더 밖·접두사 없는 루트도 거절
      for (const bad of [path.join(dir, "old"), path.join(path.dirname(dir), "not-fixture")]) {
        const b = spawnChild(bad, "recover");
        await waitEvent(b, (e) => e.event === "bad-args");
        assert.equal((await withTimeout(b.exited, WAIT_MS, "종료 시간 초과")).code, 2);
      }
    } finally {
      await rm(link, { force: true });
    }
    assert.deepEqual(await tree(dir), before);
  }
});
