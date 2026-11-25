// ENGINE-MODEL-ROOT-EXEC-PERSISTENCE — 원자 설정 저장소·작업 기록 시험(가짜 메모리 fs, 실제 OS 파일 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createMoveJournal, createSettingsStore, recoveryInput, SettingsCorruptError, JournalBusyError, writeAtomic } from "../src/persist.mjs";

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

test("작업 기록 — 시작·intent·done, 다시 켠 뒤(새 인스턴스) 그대로 읽힘, 이미 있으면 덮지 않음", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  assert.equal(await j.read(), null);
  assert.deepEqual(recoveryInput(await j.read()), { state: "idle" });
  await j.start({ jobId: "job1", genBefore: 7, steps: STEPS });
  await j.intent(0, "prepare");
  await j.done(0);
  await j.intent(1, "copy", "music");
  const again = createMoveJournal({ file: JOURNAL, fs, p }); // 재시작
  const r = await again.read();
  assert.deepEqual(r.journal.intents, [{ i: 0, op: "prepare", state: "done" }, { i: 1, op: "copy", kind: "music", state: "intent" }]);
  assert.deepEqual(recoveryInput(r), { state: "recovering", journal: r.journal });
  await assert.rejects(again.start({ jobId: "job2", genBefore: 8, steps: [] }), JournalBusyError);
  assert.equal((await again.read()).journal.jobId, "job1");
  await again.clear();
  assert.equal(await again.read(), null);
  await again.clear(); // 없어도 오류 아님
});

test("작업 기록 — 쓰기 실패하면 직전 기록 그대로, 손상·모양 틀림은 needs-check(지우지 않음)", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  await j.start({ jobId: "job1", genBefore: 0, steps: STEPS });
  await j.intent(0, "prepare");
  const before = fs.files.get(JOURNAL);
  for (const phase of ["before", "partial"]) {
    fs.fail.write = (x) => (x.includes(".tmp-") ? phase : null);
    await assert.rejects(j.done(0));
    assert.equal(fs.files.get(JOURNAL), before, phase);
  }
  fs.fail.write = () => null;
  fs.fail.rename = () => "before";
  await assert.rejects(j.intent(1, "copy", "music"));
  assert.equal(fs.files.get(JOURNAL), before);
  fs.fail.rename = () => null;
  await assert.rejects(j.done(9)); // 의도 없는 단계
  await assert.rejects(j.intent(1, "delete-everything"));
  for (const bad of ["{oops", "[]", JSON.stringify({ jobId: "x", genBefore: -1, steps: [], intents: [] }), JSON.stringify({ jobId: "x", genBefore: 0, steps: [], intents: [{ i: 0, op: "rm-rf", state: "intent" }] }), JSON.stringify({ jobId: "", genBefore: 0, steps: [], intents: [] })]) {
    const f = memFs({ [JOURNAL]: bad });
    const jj = createMoveJournal({ file: JOURNAL, fs: f, p });
    const r = await jj.read();
    assert.ok(r.corrupt, bad);
    assert.equal(recoveryInput(r).state, "failed");
    assert.equal(recoveryInput(r).reason, "needs-check");
    await assert.rejects(jj.start({ jobId: "n", genBefore: 0, steps: [] }), JournalBusyError); // 손상 기록도 덮지 않음
    await assert.rejects(jj.intent(0, "prepare"));
    assert.equal(f.files.get(JOURNAL), bad);
  }
});

test("작업 기록 — 동시 intent/done도 한 번에 하나씩(빠짐 없음)", async () => {
  const fs = memFs();
  const j = createMoveJournal({ file: JOURNAL, fs, p });
  await j.start({ jobId: "job1", genBefore: 1, steps: STEPS });
  await Promise.all(Array.from({ length: 10 }, (_, i) => j.intent(i, "copy", "music")));
  await Promise.all(Array.from({ length: 10 }, (_, i) => j.done(i)));
  const r = await j.read();
  assert.equal(r.journal.intents.length, 10);
  assert.ok(r.journal.intents.every((x) => x.state === "done"));
});
