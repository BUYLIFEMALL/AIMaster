// ENGINE-MODEL-ROOT-P6-PREPARE-MARK(Master msg_05557aa7612c) — 새 대상 폴더·소유 표식 만들기 시험.
// 지정 mkdtemp 폴더의 실제 파일과 주입 오류만 쓴다(사용자 폴더·완료 표식·복사/이동/삭제·운영 연결 0).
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
const realFs = { lstat, mkdir, open, readdir, realpath };

async function rig() {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(root);
  const parent = path.join(root, "R");
  await mkdir(parent);
  return { root, parent, target: path.join(parent, "MusicModels") };
}
const tree = async (d) => (await readdir(d, { recursive: true })).sort();
const markerOf = (t, job = "job1") => path.join(t, `${MARKER_PREFIX}${job}`);
/** 호출 기록 fs — over로 바꿔 끼움 */
function spyFs(over = {}) {
  const calls = [];
  const fs = {};
  for (const k of Object.keys(realFs)) fs[k] = async (...a) => (calls.push([k, a[0], a[1]]), (over[k] ?? realFs[k])(...a));
  return { calls, fs };
}

test("정상 — 없는 대상 하나를 만들고 작업 표시만 배타 기록, 읽기 probe가 true, 정체성 보고", async () => {
  const { parent, target } = await rig();
  const r = await prepareMarkedTarget({ parent, target, jobId: "job1" });
  assert.equal(r.ok, true);
  assert.equal(r.created, true);
  const st = await lstat(target, { bigint: true });
  assert.equal(r.id, `${st.dev}:${st.ino}`);
  assert.deepEqual(await readdir(target), [`${MARKER_PREFIX}job1`]); // 표시 하나뿐(완료 표시 없음)
  assert.equal(await readFile(markerOf(target), "utf8"), "job1");
  const probe = createModelProbe({ allowed: [target] });
  assert.equal(await probe.marker(target, "job1"), true);
  assert.equal(await probe.complete(target, "job1"), false);
  assert.ok(Object.isFrozen(r));
});

test("잘못된 입력 — 파일 시스템 호출 0", async () => {
  const { parent, target } = await rig();
  const s = spyFs();
  for (const args of [
    { parent, target, jobId: "../x" },
    { parent, target, jobId: "" },
    { parent: "rel", target, jobId: "job1" },
    { parent, target: `${target}${path.sep}`, jobId: "job1" },
    { parent, target: path.join(parent, "a", "b"), jobId: "job1" }, // 부모의 바로 아래가 아님
    { parent: path.dirname(parent), target, jobId: "job1" },
    { parent, target: parent, jobId: "job1" },
  ]) assert.deepEqual({ ...(await prepareMarkedTarget({ ...args, fs: s.fs })) }, { ok: false, reason: "invalid-input", created: false }, JSON.stringify(args));
  assert.deepEqual(s.calls, []);
});

test("기존 대상 보존 — 빈 폴더·모델 있음·링크·표식 포함·파일이면 target-exists, 표식·덮어쓰기 0", async () => {
  const cases = {
    "빈 폴더": async (t) => mkdir(t),
    "모델 있음": async (t) => (await mkdir(t), writeFile(path.join(t, "model.bin"), "MUS")),
    "표식 포함": async (t) => (await mkdir(t), writeFile(markerOf(t, "job9"), "job9")),
    "같은 작업 표식 포함": async (t) => (await mkdir(t), writeFile(markerOf(t), "job1")),
    "파일": async (t) => writeFile(t, "file"),
  };
  for (const [name, make] of Object.entries(cases)) {
    const { root, parent, target } = await rig();
    await make(target);
    const before = await tree(root);
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1" });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "target-exists", false], name);
    assert.deepEqual(await tree(root), before, name);
  }
  // 링크(정션) — 가리키는 바깥 폴더에도 아무것도 쓰지 않음
  const { root, parent, target } = await rig();
  const outside = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(outside);
  await symlink(outside, target, linkType);
  try {
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1" });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "target-exists", false]);
    assert.deepEqual(await readdir(outside), []);
  } finally {
    await rm(target, { force: true });
  }
  void root;
});

test("동시 경쟁 — 같은 대상에 8개가 동시에 만들면 하나만 성공, 나머지는 target-exists, 표식은 승자 하나", async () => {
  const { parent, target } = await rig();
  const jobs = Array.from({ length: 8 }, (_, i) => `job${i}`);
  const rs = await Promise.all(jobs.map((jobId) => prepareMarkedTarget({ parent, target, jobId })));
  const won = rs.filter((r) => r.ok);
  assert.equal(won.length, 1);
  for (const r of rs.filter((x) => !x.ok)) assert.deepEqual([r.reason, r.created], ["target-exists", false]);
  const winner = jobs[rs.indexOf(won[0])];
  assert.deepEqual(await readdir(target), [`${MARKER_PREFIX}${winner}`]);
});

test("부모 확인 — 실제 경로가 다르거나 링크·정체성 불명이면 만들기 0", async () => {
  // 부모 실제 경로 별칭(주입)
  {
    const { root, parent, target } = await rig();
    const s = spyFs({ realpath: async (f) => `${f}-alias` });
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: s.fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "parent-unknown", false]);
    assert.equal(s.calls.filter(([k]) => k === "mkdir").length, 0);
    assert.deepEqual(await tree(root), ["R"]);
  }
  // 부모가 정션
  {
    const { root } = await rig();
    const realParent = path.join(root, "real");
    await mkdir(realParent);
    const parent = path.join(root, "R2");
    await symlink(realParent, parent, linkType);
    try {
      const r = await prepareMarkedTarget({ parent, target: path.join(parent, "MusicModels"), jobId: "job1" });
      assert.deepEqual([r.ok, r.reason, r.created], [false, "parent-unknown", false]);
      assert.deepEqual(await readdir(realParent), []);
    } finally {
      await rm(parent, { force: true });
    }
  }
  // 부모 정체성 불명(ino 0)
  {
    const { parent, target } = await rig();
    const s = spyFs({ lstat: async (f, o) => Object.assign(await lstat(f, o), { ino: 0n }) });
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: s.fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "parent-unknown", false]);
  }
});

test("만든 뒤 변경·권한·쓰기 실패·부분 표식 — 보류하고 만든 것은 지우지 않음(증거)", async () => {
  // mkdir 권한 실패
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ mkdir: async () => Promise.reject(Object.assign(new Error("x"), { code: "EACCES" })) }).fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "mkdir-failed", false]);
  }
  // 만든 직후 다른 무언가가 들어옴(비어 있지 않음) → 표식 0, 폴더 그대로
  {
    const { parent, target } = await rig();
    const s = spyFs({ readdir: async () => ["intruder"] });
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: s.fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "target-not-empty", true]);
    assert.deepEqual(await readdir(target), []);
    assert.equal(s.calls.filter(([k]) => k === "open").length, 0);
  }
  // 만든 뒤 부모 정체성이 바뀜(주입: 두 번째 부모 lstat부터 다른 ino)
  {
    const { parent, target } = await rig();
    let parentLstats = 0;
    const s = spyFs({ lstat: async (f, o) => {
      const st = await lstat(f, o);
      return f === parent && parentLstats++ > 0 ? Object.assign(st, { ino: st.ino + 1n }) : st;
    } });
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: s.fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "parent-changed", true]);
    assert.deepEqual(await readdir(target), []); // 표식 0, 폴더는 증거로 남김
  }
  // 대상 실제 경로 불일치(주입)
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ realpath: async (f) => (f === target ? `${f}-alias` : realpath(f)) }).fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "target-changed", true]);
    assert.deepEqual(await readdir(target), []);
  }
  // 표식 열기 권한 실패
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ open: async (f, m) => (m === "wx" ? Promise.reject(Object.assign(new Error("x"), { code: "EPERM" })) : open(f, m)) }).fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "marker-open-failed", true]);
    assert.deepEqual(await readdir(target), []);
  }
  // 동시에 다른 소유자가 표식을 먼저 만듦(배타 열기 EEXIST) → 덮어쓰기 0
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ open: async (f, m) => {
      if (m === "wx") {
        await writeFile(f, "other");
        return open(f, "wx");
      }
      return open(f, m);
    } }).fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "marker-exists", true]);
    assert.equal(await readFile(markerOf(target), "utf8"), "other"); // 남의 표식 그대로
  }
  // 부분 표식 — 두 바이트 쓴 뒤 실패 → 보류, 부분 파일은 지우지 않음
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ open: async (f, m) => {
      const h = await open(f, m);
      if (m !== "wx") return h;
      let n = 0;
      return { write: async (buf, off, len, pos) => (n++ === 0 ? h.write(buf, off, 2, pos) : Promise.reject(Object.assign(new Error("x"), { code: "ENOSPC" }))), sync: () => h.sync(), close: () => h.close() };
    } }).fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "marker-write-failed", true]);
    assert.equal(await readFile(markerOf(target), "utf8"), "jo"); // 증거 보존
    await assert.rejects(createModelProbe({ allowed: [target] }).marker(target, "job1"), (e) => e.code === "PROBE_MARK_BAD"); // 읽기 계약은 손상으로 봄
  }
  // 0바이트 쓰기 응답 → 보류
  {
    const { parent, target } = await rig();
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ open: async (f, m) => {
      const h = await open(f, m);
      return m !== "wx" ? h : { write: async (buf) => ({ bytesWritten: 0, buffer: buf }), sync: () => h.sync(), close: () => h.close() };
    } }).fs });
    assert.deepEqual([r.ok, r.reason, r.created], [false, "marker-write-failed", true]);
  }
  // 쓴 뒤 대상 정체성이 바뀜(주입: 마지막 확인에서 다른 ino)
  {
    const { parent, target } = await rig();
    let targetLstats = 0;
    const r = await prepareMarkedTarget({ parent, target, jobId: "job1", fs: spyFs({ lstat: async (f, o) => {
      const st = await lstat(f, o);
      return f === target && ++targetLstats >= 3 ? Object.assign(st, { ino: st.ino + 7n }) : st;
    } }).fs });
    assert.equal(r.ok, false);
    assert.equal(r.created, true);
    assert.equal(await readFile(markerOf(target), "utf8"), "job1"); // 지우지 않음
  }
});
