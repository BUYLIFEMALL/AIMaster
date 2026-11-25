// ENGINE-MODEL-ROOT-P6-PREPARE-MARK / -IDENTITY(Master msg_05557aa7612c·msg_64e43315f394) — 새 대상 폴더·소유 표식 만들기 시험.
// 지정 mkdtemp 폴더의 실제 파일과 주입 오류만 쓴다(사용자 폴더·완료 표식·복사/이동/삭제·운영 연결·네이티브 의존성 0).
// testOwner는 「이 시험 폴더 안에는 시험 말고 다른 손이 없다」는 시험 전용 신뢰로만 소유권 계약을 흉내 낸다(운영용 아님).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, open, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prepareMarkedTarget } from "../src/modelPrepare.mjs";
import { MARKER_PREFIX, createModelProbe } from "../src/modelProbe.mjs";

const PREFIX = "fms-prepare-fixture-";
const dirs = new Set();
after(async () => {
  const tmp = await realpath(os.tmpdir());
  for (const d of dirs) {
    if (path.dirname(d) !== tmp || !path.basename(d).startsWith(PREFIX)) throw new Error(`시험 폴더가 아님: ${d}`);
    await rm(d, { recursive: true, force: true });
  }
});
const linkType = process.platform === "win32" ? "junction" : "dir";
const realFs = { lstat, open, readdir, realpath };

async function rig() {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(root);
  const parent = path.join(root, "R");
  await mkdir(parent);
  return { root, parent, target: path.join(parent, "MusicModels") };
}
const tree = async (d) => (await readdir(d, { recursive: true })).sort();
const markerOf = (t, job = "job1") => path.join(t, `${MARKER_PREFIX}${job}`);
const idOf = async (d) => {
  const st = await lstat(d, { bigint: true });
  return { dev: st.dev, ino: st.ino };
};
/** 같은 경로의 폴더를 다른 폴더로 바꿔치기(지우고 다시 만들어 정체성이 바뀜) */
async function swapDir(t) {
  const before = await idOf(t);
  await rm(t, { recursive: true, force: true });
  await mkdir(t);
  const after1 = await idOf(t);
  assert.notDeepEqual(after1, before, "바꿔치기 뒤 정체성이 달라야 함");
  return after1;
}
/** 시험 전용 소유자 — 시험 폴더 안에서만 믿는 계약 흉내. 호출 기록·끼워 넣기 지점 제공 */
function testOwner({ afterMkdir, beforeOpen, mkdirImpl = mkdir, openImpl = open, idPatch } = {}) {
  const calls = [];
  return {
    calls,
    async mkdirOwned(t) {
      calls.push(["mkdirOwned", t]);
      await mkdirImpl(t); // 비재귀 — 있으면 EEXIST
      let id = await idOf(t);
      if (idPatch) id = idPatch(id);
      await afterMkdir?.(t);
      return id;
    },
    async openOwned(t, id, name) {
      calls.push(["openOwned", t, name]);
      await beforeOpen?.(t);
      const now = await idOf(t);
      if (now.dev !== id.dev || now.ino !== id.ino) throw Object.assign(new Error("다른 폴더"), { code: "OWNER_MISMATCH" });
      return openImpl(path.join(t, name), "wx");
    },
  };
}
/** 호출 기록 fs(확인·읽기용) */
function spyFs(over = {}) {
  const calls = [];
  const fs = {};
  for (const k of Object.keys(realFs)) fs[k] = async (...a) => (calls.push([k, a[0], a[1]]), (over[k] ?? realFs[k])(...a));
  return { calls, fs };
}
const reasonOf = (r) => [r.ok, r.reason, r.created];

test("기본 fs만(소유자 없음·모양 틀림) — 소유권 증명 불가로 보류, 파일 시스템 호출 0·만들기·표식 0", async () => {
  const { root, parent, target } = await rig();
  const s = spyFs();
  for (const owner of [undefined, null, {}, { mkdirOwned: () => {} }, { mkdirOwned: 1, openOwned: () => {} }]) {
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner, fs: s.fs })), [false, "ownership-unprovable", false]);
  }
  assert.deepEqual(s.calls, []);
  assert.deepEqual(await tree(root), ["R"]);
});

test("정상(시험 소유자) — 없는 대상 하나를 만들고 작업 표시만, 읽기 probe true, 정체성 = 만든 그 폴더", async () => {
  const { parent, target } = await rig();
  const owner = testOwner();
  const r = await prepareMarkedTarget({ parent, target, jobId: "job1", owner });
  assert.equal(r.ok, true);
  const id = await idOf(target);
  assert.equal(r.id, `${id.dev}:${id.ino}`);
  assert.deepEqual(await readdir(target), [`${MARKER_PREFIX}job1`]);
  assert.equal(await readFile(markerOf(target), "utf8"), "job1");
  const probe = createModelProbe({ allowed: [target] });
  assert.equal(await probe.marker(target, "job1"), true);
  assert.equal(await probe.complete(target, "job1"), false);
  assert.deepEqual(owner.calls.map((c) => c[0]), ["mkdirOwned", "openOwned"]);
  assert.ok(Object.isFrozen(r));
});

test("잘못된 입력 — 파일 시스템·소유자 호출 0", async () => {
  const { parent, target } = await rig();
  const s = spyFs();
  const owner = testOwner();
  for (const args of [
    { parent, target, jobId: "../x" },
    { parent, target, jobId: "" },
    { parent: "rel", target, jobId: "job1" },
    { parent, target: `${target}${path.sep}`, jobId: "job1" },
    { parent, target: path.join(parent, "a", "b"), jobId: "job1" },
    { parent: path.dirname(parent), target, jobId: "job1" },
    { parent, target: parent, jobId: "job1" },
  ]) assert.deepEqual(reasonOf(await prepareMarkedTarget({ ...args, owner, fs: s.fs })), [false, "invalid-input", false], JSON.stringify(args));
  assert.deepEqual([s.calls, owner.calls], [[], []]);
});

test("기존 대상 보존 — 빈 폴더·모델 있음·표식 포함·파일·정션이면 target-exists, 표식·덮어쓰기 0", async () => {
  const cases = {
    "빈 폴더": async (t) => mkdir(t),
    "모델 있음": async (t) => (await mkdir(t), writeFile(path.join(t, "model.bin"), "MUS")),
    "다른 작업 표식": async (t) => (await mkdir(t), writeFile(markerOf(t, "job9"), "job9")),
    "같은 작업 표식": async (t) => (await mkdir(t), writeFile(markerOf(t), "job1")),
    "파일": async (t) => writeFile(t, "file"),
  };
  for (const [name, make] of Object.entries(cases)) {
    const { root, parent, target } = await rig();
    await make(target);
    const before = await tree(root);
    const owner = testOwner();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner })), [false, "target-exists", false], name);
    assert.deepEqual(await tree(root), before, name);
    assert.equal(owner.calls.filter((c) => c[0] === "openOwned").length, 0);
  }
  const { parent, target } = await rig();
  const outside = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(outside);
  await symlink(outside, target, linkType);
  try {
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner() })), [false, "target-exists", false]);
    assert.deepEqual(await readdir(outside), []);
  } finally {
    await rm(target, { force: true });
  }
});

test("동시 경쟁 — 같은 대상에 8개가 동시에 만들면 하나만 성공, 표식은 승자 하나", async () => {
  const { parent, target } = await rig();
  const jobs = Array.from({ length: 8 }, (_, i) => `job${i}`);
  const rs = await Promise.all(jobs.map((jobId) => prepareMarkedTarget({ parent, target, jobId, owner: testOwner() })));
  const won = rs.filter((r) => r.ok);
  assert.equal(won.length, 1);
  for (const r of rs.filter((x) => !x.ok)) assert.deepEqual([r.reason, r.created], ["target-exists", false]);
  assert.deepEqual(await readdir(target), [`${MARKER_PREFIX}${jobs[rs.indexOf(won[0])]}`]);
});

test("바꿔치기(Master 재현) — 만든 직후·표식 열기 직전에 다른 폴더로 바뀌면 대체 폴더에 표식 0, target-replaced", async () => {
  // 만든 직후(첫 경로 조회 전) 바꿔치기
  {
    const { parent, target } = await rig();
    const owner = testOwner({ afterMkdir: swapDir });
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner })), [false, "target-replaced", true]);
    assert.deepEqual(await readdir(target), []); // 대체 폴더에 표식 0
    assert.equal(owner.calls.filter((c) => c[0] === "openOwned").length, 0);
  }
  // 표식 열기 직전(우리 마지막 비교 뒤, 소유자 열기 안) 바꿔치기 — 소유자 계약이 거절
  {
    const { parent, target } = await rig();
    const owner = testOwner({ beforeOpen: swapDir });
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner })), [false, "target-replaced", true]);
    assert.deepEqual(await readdir(target), []);
  }
  // 소유자가 확정 정체성을 주지 못함 → 증명 불가, 표식 0
  {
    const { parent, target } = await rig();
    const owner = testOwner({ idPatch: (id) => ({ ...id, ino: 0n }) });
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner })), [false, "ownership-unprovable", true]);
    assert.deepEqual(await readdir(target), []);
  }
  // 소유자가 다른 정체성을 보고(예: 1:2 생성 보고인데 경로는 1:3) → 표식 0
  {
    const { parent, target } = await rig();
    const owner = testOwner({ idPatch: (id) => ({ ...id, ino: id.ino + 1n }) });
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner })), [false, "target-replaced", true]);
    assert.deepEqual(await readdir(target), []);
  }
});

test("부모 확인 — 실제 경로 별칭·부모 정션·정체성 불명이면 소유자 생성 호출 0", async () => {
  {
    const { root, parent, target } = await rig();
    const owner = testOwner();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner, fs: spyFs({ realpath: async (f) => `${f}-alias` }).fs })), [false, "parent-unknown", false]);
    assert.deepEqual([owner.calls, await tree(root)], [[], ["R"]]);
  }
  {
    const { root } = await rig();
    const realParent = path.join(root, "real");
    await mkdir(realParent);
    const parent = path.join(root, "R2");
    await symlink(realParent, parent, linkType);
    try {
      assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target: path.join(parent, "MusicModels"), jobId: "job1", owner: testOwner() })), [false, "parent-unknown", false]);
      assert.deepEqual(await readdir(realParent), []);
    } finally {
      await rm(parent, { force: true });
    }
  }
  {
    const { parent, target } = await rig();
    const owner = testOwner();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner, fs: spyFs({ lstat: async (f, o) => Object.assign(await lstat(f, o), { ino: 0n }) }).fs })), [false, "parent-unknown", false]);
    assert.deepEqual(owner.calls, []);
  }
});

test("만든 뒤 변경·권한·쓰기 실패·부분 표식 — 보류하고 만든 것은 지우지 않음(증거)", async () => {
  const fail = (code) => Promise.reject(Object.assign(new Error(code), { code }));
  {
    const { parent, target } = await rig();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner({ mkdirImpl: () => fail("EACCES") }) })), [false, "mkdir-failed", false]);
  }
  {
    const { parent, target } = await rig();
    const owner = testOwner();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner, fs: spyFs({ readdir: async () => ["intruder"] }).fs })), [false, "target-not-empty", true]);
    assert.deepEqual(await readdir(target), []);
    assert.equal(owner.calls.filter((c) => c[0] === "openOwned").length, 0);
  }
  {
    const { parent, target } = await rig();
    let n = 0;
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner(), fs: spyFs({ lstat: async (f, o) => {
      const st = await lstat(f, o);
      return f === parent && n++ > 0 ? Object.assign(st, { ino: st.ino + 1n }) : st;
    } }).fs });
    assert.deepEqual(reasonOf(r), [false, "parent-changed", true]);
    assert.deepEqual(await readdir(target), []);
  }
  {
    const { parent, target } = await rig();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner(), fs: spyFs({ realpath: async (f) => (f === target ? `${f}-alias` : realpath(f)) }).fs })), [false, "target-changed", true]);
    assert.deepEqual(await readdir(target), []);
  }
  {
    const { parent, target } = await rig();
    assert.deepEqual(reasonOf(await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner({ openImpl: () => fail("EPERM") }) })), [false, "marker-open-failed", true]);
    assert.deepEqual(await readdir(target), []);
  }
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner({ openImpl: async (f, m) => (await writeFile(f, "other"), open(f, m)) }) });
    assert.deepEqual(reasonOf(r), [false, "marker-exists", true]);
    assert.equal(await readFile(markerOf(target), "utf8"), "other");
  }
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner({ openImpl: async (f, m) => {
      const h = await open(f, m);
      let n = 0;
      return { write: async (buf, off, len, pos) => (n++ === 0 ? h.write(buf, off, 2, pos) : fail("ENOSPC")), sync: () => h.sync(), close: () => h.close() };
    } }) });
    assert.deepEqual(reasonOf(r), [false, "marker-write-failed", true]);
    assert.equal(await readFile(markerOf(target), "utf8"), "jo");
    await assert.rejects(createModelProbe({ allowed: [target] }).marker(target, "job1"), (e) => e.code === "PROBE_MARK_BAD");
  }
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner({ openImpl: async (f, m) => {
      const h = await open(f, m);
      return { write: async (buf) => ({ bytesWritten: 0, buffer: buf }), sync: () => h.sync(), close: () => h.close() };
    } }) });
    assert.deepEqual(reasonOf(r), [false, "marker-write-failed", true]);
  }
  {
    const { parent, target } = await rig();
    let t = 0;
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", owner: testOwner(), fs: spyFs({ lstat: async (f, o) => {
      const st = await lstat(f, o);
      return f === target && ++t >= 4 ? Object.assign(st, { ino: st.ino + 7n }) : st;
    } }).fs });
    assert.equal(r.ok, false);
    assert.equal(r.created, true);
    assert.equal(await readFile(markerOf(target), "utf8"), "job1"); // 지우지 않음
  }
});
