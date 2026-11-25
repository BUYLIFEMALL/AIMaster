// ENGINE-MODEL-ROOT-P6-PREPARE-MARK / -IDENTITY(Master msg_05557aa7612c·msg_64e43315f394) — 새 대상 폴더·소유 표식 만들기 시험.
// 지정 mkdtemp 폴더의 실제 파일과 주입 오류만 쓴다(사용자 폴더·완료 표식·복사/이동/삭제·운영 연결·네이티브 의존성 0).
// testOwner는 「이 시험 폴더 안에는 시험 말고 다른 손이 없다」는 시험 전용 신뢰로만 소유권 계약을 흉내 낸다(운영용 아님).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, open, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prepareMarkedTarget, prepareMarkedTargetNative } from "../src/modelPrepare.mjs";
import { MARKER_PREFIX, createModelProbe } from "../src/modelProbe.mjs";
import { createNativePrepareJournal, decodeNativePrepareRecord } from "../src/persist.mjs";

const PREFIX = "fms-prepare-fixture-";
const dirs = new Set();
after(async () => {
  if (!dirs.size) return;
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

function memoryNative({ both = false, fault, onStageOpen, onStageClose, onDirectory, onMkdir, onMarker, observeMarker } = {}) {
  const p = path.win32;
  const parent = "D:\\Root";
  const image = p.join(parent, "Image_Model");
  const music = p.join(parent, "Music_Model");
  const steps = [
    { kind: "image", method: "copy", from: "E:\\OldImage", fromId: "2:1", to: image },
    ...(both ? [{ kind: "music", method: "copy", from: "E:\\OldMusic", fromId: "2:2", to: music }] : []),
  ];
  const plan = { steps, genBefore: 7 };
  const settings = { gen: 7, imageDir: "E:\\OldImage", modelsDir: both ? "E:\\OldMusic" : "E:\\Unchanged" };
  const disk = { bytes: null, effectiveOwner: true, settings, stages: new Map(), records: [], calls: [], events: [] };
  const directoryIds = new Map([[parent, 1n]]);
  const markers = new Map();
  let acquired = false;
  let nextStage = 0;
  const inspect = async () => ({ bytes: disk.bytes, settings: disk.settings, stages: [...disk.stages.keys()] });
  const cause = (op, rev) => fault?.op === op && fault.rev === rev;
  const acquire = async () => {
    if (acquired) return null;
    acquired = true;
    return {
      inspect,
      owns: async () => acquired && disk.effectiveOwner,
      release: async () => {
        acquired = false;
        disk.events.push("release");
        return true;
      },
      openStage: async () => {
        const rev = nextStage++;
        const id = `stage-${rev}`;
        disk.stages.set(id, null);
        disk.events.push(`open:${rev}`);
        if (cause("open", rev)) throw new Error("open reply lost");
        onStageOpen?.({ rev, disk });
        return {
          id,
          write: async (bytes) => {
            disk.events.push(`write:${rev}`);
            disk.stages.set(id, Buffer.from(cause("partial", rev) ? bytes.subarray(0, 3) : bytes));
            return disk.stages.get(id).length;
          },
          sync: async () => (disk.events.push(`sync:${rev}`), !cause("sync", rev)),
          close: async () => {
            disk.events.push(`close:${rev}`);
            onStageClose?.({ rev, disk });
            return !cause("close", rev);
          },
        };
      },
      replace: async (id) => {
        const rev = Number(id.slice(6));
        disk.events.push(`replace:${rev}`);
        if (cause("replace-before", rev)) return false;
        disk.bytes = disk.stages.get(id);
        disk.stages.delete(id);
        const record = decodeNativePrepareRecord(disk.bytes, p);
        assert.ok(record);
        disk.records.push(record);
        if (cause("replace-after", rev)) throw new Error("replace reply lost");
        if (cause("reread", rev)) disk.bytes = Buffer.concat([disk.bytes, Buffer.from("\n")]);
        return true;
      },
    };
  };
  const newJournal = () => createNativePrepareJournal({ acquire, p, issueJobId: () => "job-mock" });
  const probe = {
    directory: async (dir) => {
      onDirectory?.({ dir, disk, directoryIds });
      return directoryIds.has(dir) ? { realpath: dir, dev: 1n, ino: directoryIds.get(dir) } : null;
    },
    children: async (dir) => markers.has(dir) ? [MARKER_PREFIX + "job-mock"] : [],
    readMarker: async (dir) => {
      const marker = markers.get(dir);
      return observeMarker ? observeMarker(marker) : marker;
    },
  };
  const owner = {
    mkdirOwned: async (dir, parentId, name) => {
      const target = p.join(dir, name);
      disk.calls.push(["W1", name, disk.records.at(-1).rev]);
      assert.equal(parentId, "1:1");
      const create = () => {
        const ino = target === image ? 2n : 3n;
        directoryIds.set(target, ino);
        return { ok: true, id: `1:${ino}` };
      };
      return onMkdir ? onMkdir({ create, disk }) : create();
    },
    openOwned: async (dir, targetId, jobId) => {
      disk.calls.push(["W2", p.basename(dir), disk.records.at(-1).rev]);
      assert.equal(targetId, `1:${directoryIds.get(dir)}`);
      const write = () => {
        const bytes = Buffer.from(jobId);
        markers.set(dir, { bytes, entryId: "1:4", openedId: "1:4", finalId: "1:4", sizeBefore: bytes.length, sizeAfter: bytes.length, eof: true });
        return { ok: true, written: true };
      };
      return onMarker ? onMarker({ write, disk, directoryIds }) : write();
    },
  };
  const journal = newJournal();
  const run = (next = journal) => prepareMarkedTargetNative({ plan, probe, owner, journal: next });
  return { run, newJournal, disk, markers, image, music, plan };
}

test("모의 W1/W2 — 복사 대상 순서, 매 단계 기록, 마지막 표식과 상위 완료는 한 번에 교체", async () => {
  const f = memoryNative({ both: true });
  assert.deepEqual(await f.run(), { state: "prepared", jobId: "job-mock", rev: 8 });
  assert.deepEqual(f.disk.calls, [["W1", "Image_Model", 1], ["W2", "Image_Model", 3], ["W1", "Music_Model", 5], ["W2", "Music_Model", 7]]);
  assert.deepEqual(f.disk.records.map((r) => r.rev), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(f.disk.records.map((r) => r.prepareNative.map((t) => t.phase)), [
    ["pending", "pending"], ["mkdir-intent", "pending"], ["mkdir-confirmed", "pending"], ["marker-intent", "pending"],
    ["marker-confirmed", "pending"], ["marker-confirmed", "mkdir-intent"], ["marker-confirmed", "mkdir-confirmed"],
    ["marker-confirmed", "marker-intent"], ["marker-confirmed", "marker-confirmed"],
  ]);
  assert.deepEqual(f.disk.records.map((r) => r.plan.intents[0].state), [...Array(8).fill("intent"), "done"]);
  assert.deepEqual(f.disk.events, [...Array(9).keys()].flatMap((rev) => ["open", "write", "sync", "close", "replace"].map((op) => `${op}:${rev}`)).concat("release"));
  const before = Buffer.from(f.disk.bytes);
  assert.deepEqual(await f.run(f.newJournal()), { state: "needs-check", detail: "prior-record" });
  assert.deepEqual(await f.run(), { state: "needs-check", detail: "prior-attempt" });
  assert.deepEqual(f.disk.bytes, before);
  assert.equal(f.disk.calls.length, 4);
});

test("모의 W1/W2 — 각 기록 경계에서 불명·부분 기록·재읽기 불일치이면 그 다음 호출 0", async () => {
  for (const op of ["open", "partial", "sync", "close", "replace-before", "replace-after", "reread"]) {
    for (let rev = 0; rev <= 4; rev += 1) {
      const f = memoryNative({ fault: { op, rev } });
      const beforeNext = await f.run();
      assert.equal(beforeNext.state, "needs-check", `${op}:${rev}`);
      assert.equal(f.disk.calls.length, rev < 2 ? 0 : rev < 4 ? 1 : 2, `${op}:${rev}`);
      const events = f.disk.events.length;
      const bytes = f.disk.bytes;
      assert.equal((await f.run(f.newJournal())).detail, "prior-record", `${op}:${rev}`);
      assert.equal(f.disk.events.length, events + 1); // 점유 반환 한 번, 기록 동작 없음
      assert.equal(f.disk.bytes, bytes);
      assert.equal(f.disk.calls.length, rev < 2 ? 0 : rev < 4 ? 1 : 2);
    }
  }
});

test("모의 W1/W2 — 기존 대상·확정 거절·응답 유실·부분 표식은 증거 보존 후 보류", async () => {
  const cases = [
    [{ onMkdir: () => ({ ok: false, code: "EEXIST", created: false }) }, "mkdir-rejected", 1, "mkdir-intent"],
    [{ onMkdir: ({ create }) => { create(); throw new Error("lost"); } }, "mkdir-unknown", 1, "mkdir-intent"],
    [{ onMarker: () => ({ ok: false, code: "OWNER_MISMATCH", created: false }) }, "marker-rejected", 2, "marker-intent"],
    [{ onMarker: ({ write }) => { write(); return { ok: false, code: "IO", created: "unknown", needsCheck: true }; } }, "marker-unknown", 2, "marker-intent"],
    [{ onMarker: ({ write }) => { write(); throw new Error("lost"); } }, "marker-unknown", 2, "marker-intent"],
    [{ observeMarker: (m) => ({ ...m, bytes: m.bytes.subarray(0, 2) }) }, "marker-unproven", 2, "marker-intent"],
    [{ observeMarker: (m) => ({ ...m, bytes: Buffer.concat([m.bytes, Buffer.from("\n")]) }) }, "marker-unproven", 2, "marker-intent"],
    [{ observeMarker: (m) => ({ ...m, finalId: "1:8" }) }, "marker-unproven", 2, "marker-intent"],
    [{ observeMarker: (m) => ({ ...m, eof: false }) }, "marker-unproven", 2, "marker-intent"],
  ];
  for (const [options, detail, calls, phase] of cases) {
    const f = memoryNative(options);
    assert.deepEqual(await f.run(), { state: "needs-check", detail });
    const last = f.disk.records.at(-1);
    assert.equal(last.prepareNative[0].phase, phase);
    assert.equal(last.plan.intents[0].state, "intent");
    assert.equal(f.disk.calls.length, calls);
    const marker = f.markers.get(f.image);
    assert.deepEqual(await f.run(f.newJournal()), { state: "needs-check", detail: "prior-record" });
    assert.equal(f.disk.calls.length, calls);
    assert.equal(f.markers.get(f.image), marker);
  }
});

test("모의 W1/W2 — 호출 직전 작업·세대·경로·rev·기록 바이트·소유가 바뀌면 실행하지 않음", async () => {
  const cases = [
    ["journal-changed", (d) => { d.bytes = Buffer.from(JSON.stringify({ ...d.records.at(-1), rev: d.records.at(-1).rev + 1 }, null, 2)); }],
    ["journal-changed", (d) => { d.bytes = Buffer.from(JSON.stringify({ ...d.records.at(-1), plan: { ...d.records.at(-1).plan, jobId: "new-job" } }, null, 2)); }],
    ["journal-changed", (d) => { d.bytes = Buffer.concat([d.bytes, Buffer.from("\n")]); }],
    ["settings-changed", (d) => { d.settings.gen += 1; }],
    ["settings-changed", (d) => { d.settings.modelsDir = "E:\\Moved"; }],
    ["ownership-lost", (d) => { d.effectiveOwner = false; }],
  ];
  for (const rev of [1, 3]) {
    for (const [detail, rotate] of cases) {
      const f = memoryNative({ onDirectory: ({ disk }) => {
        if (disk.records.at(-1).rev === rev) rotate(disk);
      } });
      assert.deepEqual(await f.run(), { state: "needs-check", detail });
      assert.equal(f.disk.calls.length, rev === 1 ? 0 : 1);
    }
  }
});

test("모의 W1/W2 — 임시 기록을 닫는 사이 교체된 저널이나 새 임시 기록을 건드리지 않음", async () => {
  const replacement = Buffer.from('{"format":3}');
  for (const targetRev of [1, 3]) {
    for (const rotate of [
      (d) => { d.bytes = replacement; },
      (d) => { d.stages.set("another-stage", Buffer.from("ownership unknown")); },
    ]) {
      const f = memoryNative({ onStageClose: ({ rev, disk }) => {
        if (rev === targetRev) rotate(disk);
      } });
      assert.deepEqual(await f.run(), { state: "needs-check", detail: "journal-changed" });
      assert.equal(f.disk.calls.length, targetRev === 1 ? 0 : 1);
      assert.equal(f.disk.records.at(-1).rev, targetRev - 1);
      assert.ok(!f.disk.events.includes(`replace:${targetRev}`));
      assert.ok(f.disk.bytes === replacement || f.disk.stages.has("another-stage"));
    }
  }
});

test("모의 W1/W2 — 임시 기록 열기 뒤 소유권을 잃으면 쓰기와 교체도 중단한다", async () => {
  const f = memoryNative({ onStageOpen: ({ rev, disk }) => {
    if (rev === 1) disk.effectiveOwner = false;
  } });
  assert.deepEqual(await f.run(), { state: "needs-check", detail: "ownership-lost" });
  assert.deepEqual(f.disk.events.slice(-3), ["open:1", "close:1", "release"]);
  assert.equal(f.disk.stages.get("stage-1"), null);
  assert.equal(f.disk.records.at(-1).rev, 0);
  assert.deepEqual(f.disk.calls, []);
});

test("모의 W1/W2 — 대상 교체와 표식 직후 부모 교체는 확정하지 않는다", async () => {
  const existing = memoryNative({ onDirectory: ({ dir, directoryIds }) => {
    if (dir.endsWith("Image_Model")) directoryIds.set(dir, 5n);
  } });
  assert.deepEqual(await existing.run(), { state: "needs-check", detail: "mkdir-unproven" });
  assert.equal(existing.disk.calls.length, 0);
  const first = memoryNative({ onDirectory: ({ dir, disk, directoryIds }) => {
    if (dir.endsWith("Image_Model") && disk.records.at(-1).rev === 3) directoryIds.set(dir, 5n);
  } });
  assert.deepEqual(await first.run(), { state: "needs-check", detail: "target-unproven" });
  assert.equal(first.disk.calls.length, 1);
  const second = memoryNative({ onMarker: ({ write, directoryIds }) => {
    const reply = write();
    directoryIds.set("D:\\Root", 9n);
    return reply;
  } });
  assert.deepEqual(await second.run(), { state: "needs-check", detail: "marker-unproven" });
  assert.equal(second.disk.records.at(-1).plan.intents[0].state, "intent");
});

test("모의 W1/W2 — 실행 중인 호출과 별도 기록 인스턴스의 중복은 busy", async () => {
  let resume;
  let entered;
  const gate = new Promise((resolve) => { resume = resolve; });
  const started = new Promise((resolve) => { entered = resolve; });
  const f = memoryNative({ onMkdir: async ({ create }) => {
    entered();
    await gate;
    return create();
  } });
  const first = f.run();
  try {
    await started;
    assert.deepEqual(await f.run(), { state: "busy" });
    assert.deepEqual(await f.run(f.newJournal()), { state: "busy" });
    assert.equal(f.disk.calls.length, 1);
    assert.ok(!f.disk.events.includes("release"));
  } finally {
    resume();
  }
  assert.equal((await first).state, "prepared");
  assert.equal(f.disk.calls.length, 2);
});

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
