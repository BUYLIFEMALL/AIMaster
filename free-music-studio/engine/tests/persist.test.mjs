// ENGINE-MODEL-ROOT-EXEC-PERSISTENCE — 메모리 저장소와 합성 폴더의 작업 기록 읽기 시험
import test from "node:test";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, rmdir, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CommitConflictError, createMoveJournal, createNativePrepareJournal, createSettingsStore, decodeNativePrepareRecord, journalShapeOk, recoveryInput, SettingsCorruptError, JournalBusyError, writeAtomic } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";

const p = path.win32;
const DIR = "C:\\Users\\u\\AppData\\Local\\FreeMusicEngine";
const SETTINGS = `${DIR}\\engine-settings.json`;
const JOURNAL = `${DIR}\\model-root-move.json`;
const err = (code) => Object.assign(new Error(code), { code });

/** 메모리 fs — fail.{write,rename,rm}(path, phase)가 참이면 그 시점에 실패. phase: "before"(아무것도 안 함) | "partial"(쓰다 만 내용 남김) | "after"(일은 됐는데 오류) */
function memFs(initial = {}) {
  const files = new Map(Object.entries(initial));
  const fail = { write: () => null, rename: () => null, rm: () => null };
  const log = [];
  return {
    files,
    fail,
    log,
    async readFile(f) {
      if (!files.has(f)) throw err("ENOENT");
      return files.get(f);
    },
    async writeFile(f, text) {
      log.push(["write", f]);
      const ph = fail.write(f);
      if (ph === "before") throw err("EIO");
      if (ph === "partial") {
        files.set(f, String(text).slice(0, 5));
        throw err("ENOSPC");
      }
      files.set(f, String(text));
      if (ph === "after") throw err("EIO");
    },
    async rename(a, b) {
      log.push(["rename", a, b]);
      const ph = fail.rename(a);
      if (ph === "before") throw err("EPERM");
      if (!files.has(a)) throw err("ENOENT");
      files.set(b, files.get(a));
      files.delete(a);
      if (ph === "after") throw err("EIO");
    },
    async rm(f) {
      log.push(["rm", f]);
      if (fail.rm(f) === "before") throw err("EBUSY");
      if (!files.has(f)) throw err("ENOENT");
      files.delete(f);
    },
  };
}
const tmpNames = (fs) => [...fs.files.keys()].filter((k) => k.includes(".tmp-"));
const json = (fs, f) => JSON.parse(fs.files.get(f));

test("원자 쓰기 — 같은 폴더 임시 파일에 쓰고 교체, 실패하면 원본 그대로·임시 파일 정리", async () => {
  const fs = memFs({ [SETTINGS]: '{"a":1}' });
  await writeAtomic(fs, SETTINGS, '{"a":2}', { p, rand: () => "r1" });
  assert.deepEqual(fs.log.slice(0, 2), [["write", `${DIR}\\.engine-settings.json.tmp-r1`], ["rename", `${DIR}\\.engine-settings.json.tmp-r1`, SETTINGS]]);
  assert.equal(fs.files.get(SETTINGS), '{"a":2}');
  for (const [kind, phase] of [["write", "before"], ["write", "partial"], ["write", "after"], ["rename", "before"]]) {
    const f2 = memFs({ [SETTINGS]: '{"a":1}' });
    f2.fail[kind] = (x) => (x.includes(".tmp-") ? phase : null);
    await assert.rejects(writeAtomic(f2, SETTINGS, '{"a":9}', { p }));
    assert.equal(f2.files.get(SETTINGS), '{"a":1}', `${kind}/${phase}`);
    assert.deepEqual(tmpNames(f2), [], `${kind}/${phase}`);
  }
  // 교체는 됐는데 직후 오류(rename after) — 새 내용으로 통째 바뀌어 있음(반쪽 없음)
  const f3 = memFs({ [SETTINGS]: '{"a":1}' });
  f3.fail.rename = () => "after";
  await assert.rejects(writeAtomic(f3, SETTINGS, '{"a":3}', { p }));
  assert.equal(f3.files.get(SETTINGS), '{"a":3}');
  // 쓰기 뒤 교체 전 중단 + 임시 파일 지우기도 실패 → 원본 그대로, 임시 파일만 남음(다음 쓰기는 다른 이름)
  const f4 = memFs({ [SETTINGS]: '{"a":1}' });
  f4.fail.rename = () => "before";
  f4.fail.rm = () => "before";
  await assert.rejects(writeAtomic(f4, SETTINGS, '{"a":4}', { p, rand: () => "x" }));
  assert.equal(f4.files.get(SETTINGS), '{"a":1}');
  assert.equal(tmpNames(f4).length, 1);
});

test("설정 — 없으면 빈 객체, 모르는 칸 보존, 손상은 빈 객체로 덮지 않음", async () => {
  const fs = memFs();
  const s = createSettingsStore({ file: SETTINGS, fs, p });
  assert.deepEqual(await s.read(), { value: {} });
  await s.update({ tier: "high" });
  const fs2 = memFs({ [SETTINGS]: JSON.stringify({ modelsDir: "D:\\M", futureField: { x: 1 }, imageDir: "E:\\I" }) });
  const s2 = createSettingsStore({ file: SETTINGS, fs: fs2, p });
  await s2.update({ imageOutDir: "E:\\그림" });
  assert.deepEqual(json(fs2, SETTINGS), { modelsDir: "D:\\M", futureField: { x: 1 }, imageDir: "E:\\I", imageOutDir: "E:\\그림" });
  for (const bad of ["{not json", "[1,2]", "null", '"text"', "7"]) {
    const f = memFs({ [SETTINGS]: bad });
    const st = createSettingsStore({ file: SETTINGS, fs: f, p });
    assert.equal((await st.read()).corrupt !== undefined, true, bad);
    await assert.rejects(st.update({ a: 1 }), SettingsCorruptError);
    await assert.rejects(st.commit({ jobId: "j", set: { a: 1 } }), SettingsCorruptError);
    assert.equal(f.files.get(SETTINGS), bad); // 그대로
    assert.ok(!f.log.some((l) => l[0] === "write"));
  }
});

test("설정 — 동시 갱신은 한 번에 하나씩, 서로 덮지 않음", async () => {
  const fs = memFs({ [SETTINGS]: '{"keep":true}' });
  const s = createSettingsStore({ file: SETTINGS, fs, p });
  await Promise.all(Array.from({ length: 20 }, (_, i) => s.update({ [`k${i}`]: i })));
  const v = json(fs, SETTINGS);
  assert.equal(v.keep, true);
  for (let i = 0; i < 20; i++) assert.equal(v[`k${i}`], i);
  // 중간 하나가 실패해도 다음 갱신은 계속되고, 실패한 것만 빠짐
  let n = 0;
  fs.fail.write = (f) => (f.includes(".tmp-") && ++n === 2 ? "before" : null);
  const rs = await Promise.allSettled([s.update({ a: 1 }), s.update({ b: 2 }), s.update({ c: 3 })]);
  assert.deepEqual(rs.map((r) => r.status), ["fulfilled", "rejected", "fulfilled"]);
  const v2 = json(fs, SETTINGS);
  assert.deepEqual([v2.a, v2.b, v2.c], [1, undefined, 3]);
});

test("설정 commit — gen +1·lastJob·바꿀 칸을 한 번의 교체로, 실패하면 셋 다 그대로", async () => {
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 7, lastJob: "old", imageDir: "C:\\Old\\ImageModels", modelsDir: "D:\\M", other: 1 }) });
  const s = createSettingsStore({ file: SETTINGS, fs, p });
  const writes = fs.log.length;
  await s.commit({ jobId: "job1", set: { imageDir: "E:\\R\\ImageModels", modelsDir: "E:\\R\\MusicModels" } });
  assert.deepEqual(json(fs, SETTINGS), { gen: 8, lastJob: "job1", imageDir: "E:\\R\\ImageModels", modelsDir: "E:\\R\\MusicModels", other: 1 });
  assert.equal(fs.log.slice(writes).filter((l) => l[0] === "write").length, 1); // 한 번에
  const fresh = memFs();
  await createSettingsStore({ file: SETTINGS, fs: fresh, p }).commit({ jobId: "j", set: {} });
  assert.deepEqual(json(fresh, SETTINGS), { gen: 1, lastJob: "j" });
  for (const phase of ["before", "partial"]) {
    const f = memFs({ [SETTINGS]: JSON.stringify({ gen: 3, lastJob: "a", modelsDir: "D:\\M" }) });
    f.fail.write = (x) => (x.includes(".tmp-") ? phase : null);
    await assert.rejects(createSettingsStore({ file: SETTINGS, fs: f, p }).commit({ jobId: "b", set: { modelsDir: "E:\\X" } }));
    assert.deepEqual(json(f, SETTINGS), { gen: 3, lastJob: "a", modelsDir: "D:\\M" });
  }
  for (const gen of [-1, 1.5, "3", null]) {
    const f = memFs({ [SETTINGS]: JSON.stringify({ gen }) });
    await assert.rejects(createSettingsStore({ file: SETTINGS, fs: f, p }).commit({ jobId: "b", set: {} }), SettingsCorruptError);
    assert.deepEqual(json(f, SETTINGS), { gen });
  }
  await assert.rejects(s.commit({ jobId: "", set: {} }), TypeError);
});

const STEPS = [
  { kind: "image", method: "rename", from: "C:\\Old\\ImageModels", to: "E:\\R\\ImageModels", fromId: "1:2" },
  { kind: "music", method: "copy", from: "D:\\M", to: "E:\\R\\MusicModels", fromId: "3:4" },
];
const plan = (steps) => rootMoveOps({ ok: true, noop: false, steps });
const OPS = plan(STEPS);
const START = { jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS };

const nativePaths = { gen: 7, imageDir: "D:\\OldImage", modelsDir: "D:\\OldMusic" };
const nativeSteps = [
  { kind: "image", method: "copy", from: nativePaths.imageDir, to: "E:\\Root\\Image_Model", fromId: "1:2" },
  { kind: "music", method: "copy", from: nativePaths.modelsDir, to: "E:\\Root\\Music_Model", fromId: "1:3" },
];
const encodeV2 = (record) => Buffer.from(JSON.stringify(record, null, 2));
function v2Fixture() {
  return {
    format: 2,
    rev: 0,
    plan: { jobId: "job-a", genBefore: 7, steps: nativeSteps, ops: plan(nativeSteps), intents: [{ i: 0, op: "prepare", state: "intent" }] },
    prepareNative: nativeSteps.map(({ kind, to }) => ({ kind, parent: p.dirname(to), parentId: null, name: p.basename(to), targetId: null, phase: "pending" })),
  };
}

test("모의 새 저널 — 정규 v2만 해석하고 기존 읽기/복구로 내부 plan을 넘기지 않음", async () => {
  const v2 = v2Fixture();
  const bytes = encodeV2(v2);
  assert.deepEqual(decodeNativePrepareRecord(bytes, p), v2);
  const altered = [
    { ...v2, extra: true },
    { ...v2, format: 3 },
    { ...v2, rev: 1 },
    { ...v2, plan: { ...v2.plan, jobId: "../wrong" } },
    { ...v2, plan: { ...v2.plan, intents: [{ i: 0, op: "prepare", state: "done" }] } },
    { ...v2, prepareNative: [...v2.prepareNative].reverse() },
    { ...v2, prepareNative: [{ ...v2.prepareNative[0], parent: "D:\\Other" }, v2.prepareNative[1]] },
    { ...v2, prepareNative: [{ ...v2.prepareNative[0], parentId: "4:5" }, v2.prepareNative[1]] },
    { ...v2, prepareNative: [v2.prepareNative[0], { ...v2.prepareNative[1], phase: "mkdir-intent", parentId: "4:5" }], rev: 1 },
  ];
  for (const record of altered) assert.equal(decodeNativePrepareRecord(encodeV2(record), p), null);
  assert.equal(decodeNativePrepareRecord(Buffer.concat([bytes, Buffer.from("\n")]), p), null);
  const f = memFs({ [JOURNAL]: bytes.toString() });
  const prior = createMoveJournal({ file: JOURNAL, fs: f, p });
  assert.deepEqual(await prior.read(), { blocked: "version-2" });
  assert.deepEqual(recoveryInput(await prior.read()), { state: "failed", reason: "needs-check", detail: "journal-version-2" });
});

test("모의 새 저널 — 기존 기록·임시 잔류·불명 상태는 작업 번호 발급과 임시 쓰기 0", async () => {
  const v2 = v2Fixture();
  const old = encodeV2(v2.plan);
  for (const [bytes, stages, detail] of [
    [old, [], "prior-record"],
    [encodeV2(v2), [], "prior-record"],
    [encodeV2({ ...v2, format: 3 }), [], "prior-record"],
    [Buffer.from("{corrupt"), [], "prior-record"],
    [null, ["unknown-stage"], "prior-record"],
    [undefined, [], "journal-unknown"],
  ]) {
    const effects = [];
    const acquire = async () => ({
      owns: async () => true,
      inspect: async () => ({ bytes, stages, settings: nativePaths }),
      openStage: async () => effects.push("open"),
      replace: async () => effects.push("replace"),
      release: async () => (effects.push("release"), true),
    });
    const record = createNativePrepareJournal({ acquire, p, issueJobId: () => effects.push("issue") });
    const result = await record.run({ genBefore: 7, steps: nativeSteps }, () => effects.push("prepare"));
    assert.deepEqual(result, { state: "needs-check", detail });
    assert.deepEqual(effects, ["release"]);
  }
});

test("모의 새 저널 — 검증된 소유·설정·계획 없이는 최초 기록을 쓰지 않는다", async () => {
  const good = { genBefore: 7, steps: nativeSteps };
  const malformed = { ...nativeSteps[0], to: "E:\\Root\\Wrong_Model" };
  for (const [input, owns, expected, release] of [
    [good, false, "ownership-lost", true],
    [{ ...good, genBefore: 8 }, true, "settings-changed", true],
    [{ ...good, steps: [malformed] }, true, "plan-invalid", false],
    [{ ...good, steps: nativeSteps.map((step) => ({ ...step, from: step.to })) }, true, "plan-invalid", false],
    [{ ...good, steps: [{ ...nativeSteps[0], preexisting: true, toId: "4:2" }] }, true, "plan-invalid", false],
  ]) {
    const calls = [];
    const acquire = async () => {
      calls.push("acquire");
      return {
        owns: async () => owns,
        inspect: async () => ({ bytes: null, stages: [], settings: nativePaths }),
        openStage: async () => calls.push("open"),
        replace: async () => calls.push("replace"),
        release: async () => (calls.push("release"), true),
      };
    };
    const journal = createNativePrepareJournal({ acquire, p, issueJobId: () => calls.push("issue") });
    assert.deepEqual(await journal.run(input, () => calls.push("prepare")), { state: "needs-check", detail: expected });
    assert.deepEqual(calls, release ? ["acquire", "release"] : []);
  }
});

test("작업 기록 — 저장 실행 순서는 표준 rootMoveOps와 정확히 같아야, 의도는 0부터 빈틈없이(Master msg_3884853870c7)", async () => {
  const J = (over) => ({ jobId: "j", genBefore: 0, steps: STEPS, ops: OPS, intents: [], ...over });
  // 정상 계획들(이름 바꾸기·복사·설정만·섞임)은 통과
  const RENAME = [STEPS[0]];
  const COPY = [STEPS[1]];
  const SETONLY = [{ kind: "image", method: "set", from: "", to: "E:\\R\\ImageModels" }, { kind: "music", method: "set", from: "D:\\M", to: "E:\\R\\MusicModels", adopted: true }];
  for (const steps of [RENAME, COPY, SETONLY, STEPS]) assert.equal(journalShapeOk(J({ steps, ops: plan(steps) })), true, JSON.stringify(steps));
  assert.equal(journalShapeOk(J({ intents: [{ i: 0, op: "prepare", state: "done" }, { i: 1, op: "copy", kind: "music", state: "intent" }] })), true);
  const swapped = [...OPS];
  [swapped[1], swapped[2]] = [swapped[2], swapped[1]];
  const bads = {
    "빈 steps·ops": J({ steps: [], ops: [] }),
    "빈 ops": J({ ops: [] }),
    "commit만 done(앞 단계 없음)": J({ intents: [{ i: 4, op: "commit", state: "done" }] }),
    "건너뜀 0→2": J({ intents: [{ i: 0, op: "prepare", state: "done" }, { i: 2, op: "rename", kind: "image", state: "intent" }] }),
    "1부터 시작": J({ intents: [{ i: 1, op: "copy", kind: "music", state: "done" }] }),
    "순서 바뀐 ops": J({ ops: swapped }),
    "복사 대상 경로 바뀜": J({ ops: OPS.map((o) => (o.op === "copy" ? { ...o, to: "F:\\Evil" } : o)) }),
    "확정 설정 값 바뀜": J({ ops: OPS.map((o) => (o.op === "commit" ? { ...o, set: { ...o.set, modelsDir: "F:\\Evil" } } : o)) }),
    "정리 대상 바뀜": J({ ops: OPS.map((o) => (o.op === "cleanup-originals" ? { ...o, paths: ["C:\\Windows"] } : o)) }),
    "단계 누락": J({ ops: OPS.filter((o) => o.op !== "verify") }),
    "단계 끼워 넣음": J({ ops: [...OPS, { op: "cleanup-originals", paths: [] }] }),
    "steps와 ops 불일치(경로)": J({ steps: [STEPS[0], { ...STEPS[1], from: "D:\\Other" }] }),
  };
  for (const [name, j] of Object.entries(bads)) {
    assert.equal(journalShapeOk(j), false, name);
    // 디스크에 있으면 복구는 needs-check, 쓰기·삭제 0
    const f = memFs({ [JOURNAL]: JSON.stringify(j) });
    const jj = createMoveJournal({ file: JOURNAL, fs: f, p });
    const r = await jj.read();
    assert.deepEqual([recoveryInput(r).state, recoveryInput(r).reason], ["failed", "needs-check"], name);
    await assert.rejects(jj.start(START), JournalBusyError);
    await assert.rejects(jj.done(0));
    assert.ok(!f.log.some((l) => l[0] === "write" || l[0] === "rm"), name);
  }
  // 시작 때 잘못된 계획은 기록 자체를 만들지 않음
  for (const [name, j] of Object.entries(bads)) {
    if (j.intents.length) continue;
    const f = memFs();
    await assert.rejects(createMoveJournal({ file: JOURNAL, fs: f, p }).start(j), TypeError, name);
    assert.equal(f.files.has(JOURNAL), false, name);
  }
  // 정상 계획 전체 흐름 + 재시작 뒤 이어서
  const f = memFs();
  const jr = createMoveJournal({ file: JOURNAL, fs: f, p });
  await jr.start(START);
  for (const [i, o] of OPS.entries()) {
    const again = createMoveJournal({ file: JOURNAL, fs: f, p }); // 단계마다 재시작해도 이어짐
    await again.intent(i, o.op, o.kind);
    await again.done(i);
  }
  const done = await jr.read();
  assert.equal(done.journal.intents.length, OPS.length);
  assert.equal(recoveryInput(done).state, "recovering");
});

test("작업 기록 — 시작·intent·done, 다시 켠 뒤(새 인스턴스) 그대로 읽힘, 이미 있으면 덮지 않음", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  assert.equal(await j.read(), null);
  assert.deepEqual(recoveryInput(await j.read()), { state: "idle" });
  await j.start(START);
  await j.intent(0, "prepare");
  await j.done(0);
  await j.intent(1, "copy", "music");
  const again = createMoveJournal({ file: JOURNAL, fs, p }); // 재시작
  const r = await again.read();
  assert.deepEqual(r.journal.intents, [{ i: 0, op: "prepare", state: "done" }, { i: 1, op: "copy", kind: "music", state: "intent" }]);
  assert.deepEqual(recoveryInput(r), { state: "recovering", journal: r.journal });
  await assert.rejects(again.start({ ...START, jobId: "job2" }), JournalBusyError);
  assert.equal((await again.read()).journal.jobId, "job1");
  await again.clear();
  assert.equal(await again.read(), null);
  await again.clear();
});

test("작업 기록 — 계획과 다른 단계·번호·종류·순서는 쓰지 않음(쓰기 0)", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  await j.start(START);
  await j.intent(0, "prepare");
  const snap = fs.files.get(JOURNAL);
  await assert.rejects(j.intent(1, "copy", "music")); // 앞 단계(0) 아직 안 끝남
  await j.done(0);
  const snap2 = fs.files.get(JOURNAL);
  for (const [i, op, kind] of [[-1, "prepare"], [6, "commit"], [1, "rename", "image"], [1, "copy", "image"], [1, "copy"], [2, "rename", "image"].slice(0, 0), [0, "prepare"], [1, "delete-everything"], [1.5, "copy", "music"], ["1", "copy", "music"]]) {
    if (i === undefined) continue;
    await assert.rejects(j.intent(i, op, kind), undefined, `${i} ${op} ${kind}`);
    assert.equal(fs.files.get(JOURNAL), snap2);
  }
  assert.notEqual(snap, snap2);
  await assert.rejects(j.done(1)); // 의도 없는 단계
  await assert.rejects(j.done(0)); // 이미 끝난 단계
  // 동시에 같은 단계 의도 두 번 → 하나만
  const rs = await Promise.allSettled([j.intent(1, "copy", "music"), j.intent(1, "copy", "music")]);
  assert.deepEqual(rs.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
  assert.equal((await j.read()).journal.intents.length, 2);
  // 시작 내용이 모호하면 기록 자체를 만들지 않음
  for (const bad of [{ ...START, steps: [null] }, { ...START, ops: [{ op: "copy", kind: "image" }] }, { ...START, steps: [{ ...STEPS[0], fromId: "" }] }, { ...START, steps: [STEPS[0], STEPS[0]] }, { ...START, genBefore: -1 }]) {
    const f = memFs();
    await assert.rejects(createMoveJournal({ file: JOURNAL, fs: f, p }).start(bad), TypeError);
    assert.equal(f.files.has(JOURNAL), false);
  }
});

test("작업 기록 — 쓰기 실패하면 직전 기록 그대로, 손상·모호한 기록은 needs-check(쓰기·삭제 0)", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  await j.start({ ...START, genBefore: 0 });
  await j.intent(0, "prepare");
  const before = fs.files.get(JOURNAL);
  for (const phase of ["before", "partial"]) {
    fs.fail.write = (x) => (x.includes(".tmp-") ? phase : null);
    await assert.rejects(j.done(0));
    assert.equal(fs.files.get(JOURNAL), before, phase);
  }
  fs.fail.write = () => null;
  const base = { jobId: "x", genBefore: 0, steps: STEPS, ops: OPS, intents: [] };
  const bads = [
    "{oops",
    "[]",
    JSON.stringify({ ...base, steps: [null] }), // Master 재현
    JSON.stringify({ ...base, intents: [{ i: -1, op: "prepare", state: "intent" }] }), // Master 재현
    JSON.stringify({ ...base, steps: [null], intents: [{ i: -1, op: "prepare", state: "intent" }] }),
    JSON.stringify({ ...base, intents: [{ i: 9, op: "commit", state: "done" }] }),
    JSON.stringify({ ...base, intents: [{ i: 1, op: "rename", kind: "image", state: "done" }] }),
    JSON.stringify({ ...base, intents: [{ i: 1, op: "copy", state: "done" }] }),
    JSON.stringify({ ...base, intents: [{ i: 1, op: "copy", kind: "music", state: "done" }, { i: 0, op: "prepare", state: "done" }] }),
    JSON.stringify({ ...base, intents: [{ i: 0, op: "prepare", state: "intent" }, { i: 1, op: "copy", kind: "music", state: "intent" }] }),
    JSON.stringify({ ...base, intents: [{ i: 0, op: "prepare", state: "maybe" }] }),
    JSON.stringify({ ...base, ops: [{ op: "rm-rf" }] }),
    JSON.stringify({ ...base, ops: undefined }),
    JSON.stringify({ ...base, steps: [{ kind: "video", method: "copy", from: "a", to: "b", fromId: "1" }] }),
    JSON.stringify({ ...base, steps: [{ kind: "music", method: "copy", from: "D:\\M", to: "E:\\R" }] }),
    JSON.stringify({ ...base, jobId: "" }),
  ];
  for (const bad of bads) {
    const f = memFs({ [JOURNAL]: bad });
    const jj = createMoveJournal({ file: JOURNAL, fs: f, p });
    const r = await jj.read();
    assert.ok(r.corrupt, bad);
    assert.deepEqual([recoveryInput(r).state, recoveryInput(r).reason], ["failed", "needs-check"], bad);
    await assert.rejects(jj.start(START), JournalBusyError);
    await assert.rejects(jj.intent(0, "prepare"));
    await assert.rejects(jj.done(0));
    assert.equal(f.files.get(JOURNAL), bad);
    assert.ok(!f.log.some((l) => l[0] === "write" || l[0] === "rm"), bad);
  }
});

test("확정 재호출 — 같은 작업·같은 내용은 처음 세대 그대로, 다른 내용·세대 불일치·범위 초과는 변경 0", async () => {
  const set = { imageDir: "E:\\R\\ImageModels", modelsDir: "E:\\R\\MusicModels" };
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 3, lastJob: "old", imageDir: "C:\\Old\\ImageModels", modelsDir: "D:\\M", extra: "keep" }) });
  const s = createSettingsStore({ file: SETTINGS, fs, p });
  const first = await s.commit({ jobId: "job1", set, genBefore: 3 });
  assert.equal(first.gen, 4);
  const writes = fs.log.filter((l) => l[0] === "write").length;
  const again = await s.commit({ jobId: "job1", set, genBefore: 3 }); // Master 재현: 3→4 다음 두 번째
  assert.equal(again.gen, 4);
  assert.equal(again.alreadyCommitted, true);
  assert.equal(fs.log.filter((l) => l[0] === "write").length, writes); // 쓰기 0
  const disk = fs.files.get(SETTINGS);
  await assert.rejects(s.commit({ jobId: "job1", set: { ...set, modelsDir: "F:\\X" } }), CommitConflictError);
  await assert.rejects(s.commit({ jobId: "job2", set, genBefore: 3 }), CommitConflictError); // 세대 불일치
  assert.equal(fs.files.get(SETTINGS), disk);
  assert.equal(json(fs, SETTINGS).extra, "keep");
  // 세대 범위 초과
  const big = memFs({ [SETTINGS]: JSON.stringify({ gen: Number.MAX_SAFE_INTEGER }) });
  await assert.rejects(createSettingsStore({ file: SETTINGS, fs: big, p }).commit({ jobId: "j", set: {} }), SettingsCorruptError);
  assert.deepEqual(json(big, SETTINGS), { gen: Number.MAX_SAFE_INTEGER });
  await assert.rejects(s.commit({ jobId: "j", set: {}, genBefore: -2 }), TypeError);
});

test("확정 — 교체 뒤 응답 유실(rename 직후 오류) → 디스크 재확인으로 같은 작업을 두 번 확정하지 않음", async () => {
  const set = { imageDir: "E:\\R\\ImageModels" };
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 3, lastJob: "old", imageDir: "C:\\Old\\ImageModels" }) });
  const s = createSettingsStore({ file: SETTINGS, fs, p });
  fs.fail.rename = () => "after";
  await assert.rejects(s.commit({ jobId: "job1", set, genBefore: 3 })); // 호출한 쪽은 실패로 보임
  fs.fail.rename = () => null;
  assert.deepEqual(json(fs, SETTINGS), { gen: 4, lastJob: "job1", imageDir: "E:\\R\\ImageModels" }); // 실제로는 반영됨
  const retry = await s.commit({ jobId: "job1", set, genBefore: 3 });
  assert.deepEqual([retry.gen, retry.alreadyCommitted], [4, true]);
  assert.equal(json(fs, SETTINGS).gen, 4); // 두 번 올라가지 않음
  // 직렬 갱신·미지 필드와 함께 섞여도 보존
  await Promise.all([s.update({ a: 1 }), s.commit({ jobId: "job1", set }), s.update({ b: 2 })]);
  assert.deepEqual(json(fs, SETTINGS), { gen: 4, lastJob: "job1", imageDir: "E:\\R\\ImageModels", a: 1, b: 2 });
});

// ── Master msg_8a4fef3ddaeb — 작업 기록 조건부 삭제(clearIfSame) ──
const tokenOf = (r) => ({ jobId: r.journal.jobId, genBefore: r.journal.genBefore, fp: JSON.stringify(r.journal) });
const rmCount = (fs) => fs.log.filter((x) => x[0] === "rm").length;
const completedPrepare = { ...START, intents: [{ i: 0, op: "prepare", state: "done" }] };
const preparedFs = () => memFs({ [JOURNAL]: JSON.stringify(completedPrepare) });

test("명시 형식·손상·미확정 복사 준비의 기록 바이트는 구형 갱신이나 삭제로 바뀌지 않는다", async () => {
  const v2 = { format: 2, rev: 0, plan: completedPrepare, prepareNative: [] };
  for (const [value, read, detail] of [
    [v2, { blocked: "version-2" }, "journal-version-2"],
    [{ ...completedPrepare, format: 2 }, { blocked: "version-2" }, "journal-version-2"],
    [{ ...v2, format: 3 }, { blocked: "version-unsupported" }, "journal-version-unsupported"],
    [null, { corrupt: "not-object" }, "journal-not-object"],
  ]) {
    const bytes = JSON.stringify(value, null, 2) + "\r\n";
    const fs = memFs({ [JOURNAL]: bytes });
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    const token = tokenOf({ journal: completedPrepare });
    assert.deepEqual(await j.read(), read);
    assert.deepEqual(recoveryInput(read), { state: "failed", reason: "needs-check", detail });
    await assert.rejects(j.start(START), JournalBusyError);
    await assert.rejects(j.done(0));
    await assert.rejects(j.clear(), { code: "JOURNAL_NEEDS_CHECK" });
    if (read.corrupt) await assert.rejects(j.clearIfSame(token), { code: "JOURNAL_CORRUPT" });
    else assert.deepEqual(await j.clearIfSame(token), { cleared: false });
    assert.equal(fs.files.get(JOURNAL), bytes);
    assert.deepEqual(fs.log, []);
  }
  for (const intents of [[], [{ i: 0, op: "prepare", state: "intent" }]]) {
    const bytes = JSON.stringify({ ...START, intents }, null, 2);
    const fs = memFs({ [JOURNAL]: bytes });
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    const read = await j.read();
    assert.deepEqual(recoveryInput(read), { state: "failed", reason: "needs-check", detail: "prepare-pending" });
    assert.deepEqual(await j.clearIfSame(tokenOf(read)), { cleared: false });
    await assert.rejects(j.clear(), { code: "JOURNAL_NEEDS_CHECK" });
    assert.equal(fs.files.get(JOURNAL), bytes);
    assert.deepEqual(fs.log, []);
  }
});

test("확인된 부재와 읽기 거부/경로 아님을 구분하고 복사 없는 구형 기록은 복구한다", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  assert.equal(await j.read(), null);
  assert.deepEqual(recoveryInput(null), { state: "idle" });
  assert.deepEqual(recoveryInput(undefined), { state: "failed", reason: "needs-check", detail: "journal-unknown" });
  for (const code of ["EACCES", "ENOTDIR"]) {
    fs.readFile = async () => { throw err(code); };
    await assert.rejects(j.read(), { code });
    await assert.rejects(j.clearIfSame(tokenOf({ journal: completedPrepare })), { code });
    assert.deepEqual(fs.log, []);
  }
  for (const steps of [[STEPS[0]], [{ kind: "image", method: "set", from: "", to: STEPS[0].to }]]) {
    const rec = { ...START, steps, ops: plan(steps), intents: [{ i: 0, op: "prepare", state: "intent" }] };
    const legacyFs = memFs({ [JOURNAL]: JSON.stringify(rec) });
    const legacy = createMoveJournal({ file: JOURNAL, fs: legacyFs, p });
    const read = await legacy.read();
    assert.deepEqual(recoveryInput(read), { state: "recovering", journal: rec });
    assert.deepEqual(await legacy.clearIfSame(tokenOf(read)), { cleared: true });
  }
});

const parentUnknown = { state: "failed", reason: "needs-check", detail: "journal-parent-unknown" };
const journalReadUnknown = { state: "failed", reason: "needs-check", detail: "journal-read" };
const parentStats = (directory, link = false) => ({ isDirectory: () => directory, isSymbolicLink: () => link });

test("부모 조회가 있는 저장소는 ENOENT와 확인된 디렉터리에서만 정확한 부재를 반환한다", async () => {
  const privateError = (code) => Object.assign(new Error(`비공개 경로 ${DIR}`), { code, path: DIR });
  const cases = [
    ["폴더", () => parentStats(true), { state: "idle" }],
    ["일반 파일", () => parentStats(false), parentUnknown],
    ["링크/정션", () => parentStats(true, true), parentUnknown],
    ["상위 부재", () => { throw privateError("ENOENT"); }, parentUnknown],
    ["상위 권한 오류", () => { throw privateError("EACCES"); }, parentUnknown],
    ["상위 불명", () => ({}), parentUnknown],
  ];
  for (const [name, stat, expected] of cases) {
    const fs = memFs();
    const calls = [];
    const rawRead = fs.readFile;
    fs.readFile = async (f) => {
      calls.push(["readFile", f]);
      return rawRead(f);
    };
    fs.lstat = async (f) => {
      calls.push(["lstat", f]);
      return stat();
    };
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    const value = await j.read();
    assert.deepEqual(recoveryInput(value), expected, name);
    if (expected.state === "idle") assert.equal(value, null);
    assert.deepEqual(calls, [["readFile", JOURNAL], ["lstat", DIR]], name);
    assert.equal(JSON.stringify(value).includes("비공개"), false, name);
    assert.deepEqual(fs.log, []);
  }

  const fs = memFs();
  let parentReads = 0;
  fs.lstat = async () => { parentReads += 1; };
  fs.readFile = async () => { throw privateError("EACCES"); };
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  assert.deepEqual(recoveryInput(await j.read()), journalReadUnknown);
  fs.readFile = async () => JSON.stringify(completedPrepare);
  assert.deepEqual(await j.read(), { journal: completedPrepare });
  assert.deepEqual(fs.log, []);
  for (const code of ["ENOENT", "ENOTDIR"]) {
    fs.readFile = async () => { throw privateError(code); };
    assert.deepEqual(await createSettingsStore({ file: SETTINGS, fs, p }).read(), { value: {} });
  }
  assert.equal(parentReads, 0);
});

test("실제 합성 폴더의 저널 부재는 직계 부모가 디렉터리일 때만 확정한다", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "fms-owner-journal-parent-"));
  const folder = path.join(root, "folder");
  const file = path.join(root, "parent-file");
  const link = path.join(root, "parent-link");
  const missing = path.join(root, "missing");
  const leaf = (parent) => path.join(parent, "model-root-move.json");
  const ignoreAbsence = (error) => {
    if (error.code !== "ENOENT") throw error;
  };
  t.after(async () => {
    await rm(link, { force: true });
    await rm(file, { force: true });
    await rmdir(folder).catch(ignoreAbsence);
    assert.deepEqual(await readdir(root), []);
    await rmdir(root);
    await assert.rejects(lstat(root), { code: "ENOENT" });
  });
  await mkdir(folder);
  await writeFile(file, "synthetic only", { flag: "wx" });
  await symlink(folder, link, process.platform === "win32" ? "junction" : "dir");
  const fs = { readFile, lstat };
  const read = (parent, adapter = fs) => createMoveJournal({ file: leaf(parent), fs: adapter }).read();
  const fileParentCode = await readFile(leaf(file)).then(() => assert.fail("일반 파일에 하위 기록이 있음"), (error) => error.code);
  assert.ok(["ENOENT", "ENOTDIR"].includes(fileParentCode));
  assert.deepEqual(recoveryInput(await read(file)), fileParentCode === "ENOENT" ? parentUnknown : journalReadUnknown);
  assert.equal(await read(folder), null);
  assert.deepEqual(recoveryInput(await read(link)), parentUnknown);
  assert.deepEqual(recoveryInput(await read(missing)), parentUnknown);
  const deniedPaths = [];
  const denied = { readFile, lstat: async (f) => {
    deniedPaths.push(f);
    throw Object.assign(new Error(`비공개 경로 ${f}`), { code: "EACCES", path: f });
  } };
  assert.deepEqual(recoveryInput(await read(folder, denied)), parentUnknown);
  assert.deepEqual(deniedPaths, [folder]);
  assert.deepEqual(await readdir(folder), []);
  assert.equal(await readFile(file, "utf8"), "synthetic only");
});

test("조건부 삭제 — 같은 기록이면 지우고 삭제 확인 뒤 { cleared: true }(freeze), 다시 부르면 없음 → false", async () => {
  const fs = preparedFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  const tok = tokenOf(await j.read());
  const r = await j.clearIfSame(tok);
  assert.deepEqual(r, { cleared: true });
  assert.ok(Object.isFrozen(r));
  assert.equal(fs.files.has(JOURNAL), false);
  assert.deepEqual(await j.clearIfSame(tok), { cleared: false }); // 없음은 성공 아님
  assert.equal(rmCount(fs), 1);
});

test("조건부 삭제 — 다른 작업·같은 번호 새 세대·내용 변경(intent 진행)은 { cleared: false }, 기록 그대로", async () => {
  const base = completedPrepare;
  for (const [name, replace] of [
    ["다른 작업", (fs) => fs.files.set(JOURNAL, JSON.stringify({ ...base, jobId: "job2" }, null, 2))],
    ["같은 번호 새 세대", (fs) => fs.files.set(JOURNAL, JSON.stringify({ ...base, genBefore: START.genBefore + 1 }, null, 2))],
    ["내용 변경", async (fs, j) => {
      await j.intent(1, "copy", "music");
    }],
  ]) {
    const fs = preparedFs();
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    const tok = tokenOf(await j.read());
    await replace(fs, j);
    const before = fs.files.get(JOURNAL);
    assert.deepEqual(await j.clearIfSame(tok), { cleared: false }, name);
    assert.equal(fs.files.get(JOURNAL), before, name);
    assert.equal(rmCount(fs), 0, name);
  }
});

test("조건부 삭제 — 구형·잘못된 식별값, 손상 기록, 읽기·삭제 오류, 삭제 중 ENOENT, 삭제 뒤 남음은 예외(성공 아님)·기록 보존", async () => {
  const setup = async () => {
    const fs = preparedFs();
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    return { fs, j, tok: tokenOf(await j.read()) };
  };
  // 구형·잘못된 식별값(세대 없음·지문 없음·빈 값 등)
  for (const bad of [null, "job1", { jobId: "job1", fp: "x" }, { jobId: "job1", genBefore: 7 }, { jobId: "", genBefore: 7, fp: "x" }, { jobId: "job1", genBefore: -1, fp: "x" }, { jobId: "job1", genBefore: "7", fp: "x" }]) {
    const { fs, j } = await setup();
    await assert.rejects(j.clearIfSame(bad), TypeError, JSON.stringify(bad));
    assert.equal(fs.files.has(JOURNAL), true);
    assert.equal(rmCount(fs), 0);
  }
  // 손상 기록
  {
    const { fs, j, tok } = await setup();
    fs.files.set(JOURNAL, "{bad");
    await assert.rejects(j.clearIfSame(tok), (e) => e.code === "JOURNAL_CORRUPT");
    assert.equal(fs.files.get(JOURNAL), "{bad");
  }
  // 읽기 오류
  {
    const { fs, j, tok } = await setup();
    fs.readFile = async () => Promise.reject(err("EACCES"));
    await assert.rejects(j.clearIfSame(tok), (e) => e.code === "EACCES");
    assert.equal(rmCount(fs), 0);
  }
  // 삭제 오류
  {
    const { fs, j, tok } = await setup();
    fs.fail.rm = () => "before";
    await assert.rejects(j.clearIfSame(tok), (e) => e.code === "EBUSY");
    assert.equal(fs.files.has(JOURNAL), true);
  }
  // 삭제하려는 순간 ENOENT(다른 곳에서 사라짐) — 성공으로 올리지 않음
  {
    const { fs, j, tok } = await setup();
    fs.rm = async () => Promise.reject(err("ENOENT"));
    await assert.rejects(j.clearIfSame(tok), (e) => e.code === "JOURNAL_CLEAR_UNKNOWN");
  }
  // 삭제가 성공이라 했는데 파일이 남음
  {
    const { fs, j, tok } = await setup();
    fs.rm = async () => {};
    await assert.rejects(j.clearIfSame(tok), (e) => e.code === "JOURNAL_CLEAR_UNKNOWN");
    assert.equal(fs.files.has(JOURNAL), true);
  }
});

test("조건부 삭제 — 같은 인스턴스의 지연된 경쟁 변경은 직렬 구간을 넘지 못함(앞뒤 순서대로만)", async () => {
  // 변경이 먼저 줄 서면 → 조건부 삭제는 바뀐 기록을 보고 false
  {
    const fs = preparedFs();
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    const tok = tokenOf(await j.read());
    const [a, b] = await Promise.all([j.intent(1, "copy", "music"), j.clearIfSame(tok)]);
    assert.equal(a.intents.length, 2);
    assert.deepEqual(b, { cleared: false });
    assert.equal(fs.files.has(JOURNAL), true);
  }
  // 조건부 삭제가 먼저이고 읽기가 느릴 때, 그 사이 들어온 변경은 삭제가 끝난 뒤에야 실행 → 변경 대상 없음
  {
    const fs = preparedFs();
    const j = createMoveJournal({ file: JOURNAL, fs, p });
    const tok = tokenOf(await j.read());
    const realRead = fs.readFile.bind(fs);
    let release;
    const gate = new Promise((r) => (release = r));
    let slow = true;
    fs.readFile = async (f) => {
      if (slow) {
        slow = false;
        await gate;
      }
      return realRead(f);
    };
    const c = j.clearIfSame(tok);
    const m = j.intent(1, "copy", "music"); // 지연 중에 들어온 경쟁 변경
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(fs.log.filter((x) => x[0] === "write").length, 0); // 변경이 끼어들지 못함
    release();
    assert.deepEqual(await c, { cleared: true });
    await assert.rejects(m, /작업 기록이 없습니다/);
    assert.equal(fs.files.has(JOURNAL), false);
  }
});

test("한계 기록 — 직렬화는 한 인스턴스 안에서만: 다른 인스턴스(다른 프로세스 대역)가 비교와 삭제 사이에 바꾸면 막지 못함", async () => {
  // 실제 파일 소유권·잠금은 실제 어댑터 연결 단계의 별도 조건 — 이 시험은 그 한계가 아직 있음을 고정해 둔다
  const fs = preparedFs();
  const a = createMoveJournal({ file: JOURNAL, fs, p });
  const tok = tokenOf(await a.read());
  const realRm = fs.rm.bind(fs);
  fs.rm = async (f) => {
    fs.files.set(JOURNAL, JSON.stringify({ ...START, jobId: "job2", intents: [] }, null, 2)); // 다른 인스턴스가 끼어들어 교체
    return realRm(f);
  };
  assert.deepEqual(await a.clearIfSame(tok), { cleared: true }); // 교체된 기록까지 지워짐 — 인스턴스 밖 경쟁은 이 모듈 범위 밖
  assert.equal(fs.files.has(JOURNAL), false);
});
