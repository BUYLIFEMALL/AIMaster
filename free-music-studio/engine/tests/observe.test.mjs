// ENGINE-MODEL-ROOT-EXEC-OBSERVE — 관측·판단 시험(메모리 fs + 가짜 읽기 probe, 실제 OS·수행 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createMoveJournal, createSettingsStore } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { nextHoldGen, planRecovery, settingsGen } from "../src/observe.mjs";

const p = path.win32;
const DIR = "C:\\Users\\u\\AppData\\Local\\FreeMusicEngine";
const SETTINGS = `${DIR}\\engine-settings.json`;
const JOURNAL = `${DIR}\\model-root-move.json`;
const err = (code) => Object.assign(new Error(code), { code });

function memFs(initial = {}) {
  const files = new Map(Object.entries(initial));
  const log = [];
  return {
    files,
    log,
    async readFile(f) {
      if (!files.has(f)) throw err("ENOENT");
      return files.get(f);
    },
    async writeFile(f, t) {
      log.push(["write", f]);
      files.set(f, String(t));
    },
    async rename(a, b) {
      log.push(["rename", a, b]);
      files.set(b, files.get(a));
      files.delete(a);
    },
    async rm(f) {
      log.push(["rm", f]);
      files.delete(f);
    },
  };
}

/** 가짜 읽기 probe — dirs[경로] = { dev, ino, real?, marker?, complete? } 또는 { error } */
function fakeProbe(dirs) {
  const calls = [];
  return {
    calls,
    async stat(d) {
      calls.push(["stat", d]);
      const x = dirs[d];
      if (!x) throw err("ENOENT");
      if (x.error) throw err(x.error);
      return { exists: true, dev: x.dev, ino: x.ino };
    },
    async realpath(d) {
      calls.push(["realpath", d]);
      return dirs[d]?.real ?? d;
    },
    async marker(d, jobId) {
      if (dirs[d]?.markerError) throw err("EIO");
      return dirs[d]?.marker === jobId;
    },
    async complete(d, jobId) {
      return dirs[d]?.complete === jobId;
    },
  };
}

const OLD_IMG = "C:\\Old\\ImageModels";
const MUS = "D:\\M";
const NEW_IMG = "E:\\R\\ImageModels";
const NEW_MUS = "E:\\R\\MusicModels";
const STEPS = [
  { kind: "image", method: "rename", from: OLD_IMG, to: NEW_IMG, fromId: "5:11" },
  { kind: "music", method: "copy", from: MUS, to: NEW_MUS, fromId: "7:22" },
];
const OPS = rootMoveOps({ ok: true, noop: false, steps: STEPS });

async function setup({ settings = { gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS, extra: 1 }, genBefore = 7, upTo = -1, commit = false } = {}) {
  const fs = memFs(settings === null ? {} : { [SETTINGS]: typeof settings === "string" ? settings : JSON.stringify(settings) });
  const store = createSettingsStore({ file: SETTINGS, fs, p });
  const journal = createMoveJournal({ file: JOURNAL, fs, p });
  await journal.start({ jobId: "job1", genBefore, steps: STEPS, ops: OPS });
  for (let i = 0; i <= upTo; i++) {
    await journal.intent(i, OPS[i].op, OPS[i].kind);
    if (i < upTo) await journal.done(i);
  }
  if (commit) await store.commit({ jobId: "job1", set: { imageDir: NEW_IMG, modelsDir: NEW_MUS }, genBefore });
  // 「다시 켜기」 — 새 인스턴스로 읽는다
  return { fs, settings: createSettingsStore({ file: SETTINGS, fs, p }), journal: createMoveJournal({ file: JOURNAL, fs, p }) };
}

test("작업 기록 없음 → idle, 손상 기록 → needs-check(쓰기·삭제 0)", async () => {
  const fs = memFs({ [SETTINGS]: "{}" });
  const r = await planRecovery({ settings: createSettingsStore({ file: SETTINGS, fs, p }), journal: createMoveJournal({ file: JOURNAL, fs, p }), probe: fakeProbe({}), p });
  assert.deepEqual(r, { state: "idle", ops: [] });
  const bad = memFs({ [SETTINGS]: "{}", [JOURNAL]: '{"jobId":"x"}' });
  const r2 = await planRecovery({ settings: createSettingsStore({ file: SETTINGS, fs: bad, p }), journal: createMoveJournal({ file: JOURNAL, fs: bad, p }), probe: fakeProbe({}), p });
  assert.deepEqual([r2.state, r2.reason, r2.ops], ["failed", "needs-check", []]);
  assert.equal(bad.log.length, 0);
});

test("설정 손상·gen 이상 → needs-check, gen 칸 없는 예전 설정은 0으로(계약)", async () => {
  for (const s of ["{broken", JSON.stringify({ gen: -1 }), JSON.stringify({ gen: "7" }), JSON.stringify({ gen: 1.5 })]) {
    const e = await setup({ settings: s, genBefore: 0 });
    const before = e.fs.log.length;
    const r = await planRecovery({ ...e, probe: fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } }), p });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []], s);
    assert.equal(e.fs.log.length, before);
  }
  assert.equal(settingsGen({}), 0);
  assert.equal(settingsGen({ gen: 3 }), 3);
  assert.equal(settingsGen({ gen: null }), null);
  // gen 없는 예전 설정 + 기록 genBefore 0 → 정상 판단(시작 전 끊김 = 할 일 없음)
  const e = await setup({ settings: { imageDir: OLD_IMG, modelsDir: MUS }, genBefore: 0 });
  const r = await planRecovery({ ...e, probe: fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } }), p });
  assert.deepEqual(r, { state: "idle", ops: [], committed: false });
});

test("저장 전 끊김 — 관측으로 원래대로 되돌릴 계획만(수행·쓰기 0)", async () => {
  // 음악 복사 중(표시 있음) + 그림 이름 바꾸기 의도 후 이름이 바뀜(대상에 원래 정체성)
  const e = await setup({ upTo: 2 });
  const before = e.fs.log.length;
  const probe = fakeProbe({ [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } });
  const r = await planRecovery({ ...e, probe, p });
  assert.deepEqual(r.ops, [{ op: "remove-marked", kind: "music", path: NEW_MUS }, { op: "rename", kind: "image", from: NEW_IMG, to: OLD_IMG }]);
  assert.equal(r.state, "recovering");
  assert.equal(e.fs.log.length, before); // 설정·기록 쓰기 0
  assert.ok(probe.calls.every((c) => c[0] === "stat" || c[0] === "realpath")); // probe는 읽기만
});

test("설정 교체 뒤 끊김 — gen+lastJob 확인 뒤 원본 정리 계획만", async () => {
  const e = await setup({ upTo: 4, commit: true });
  const r = await planRecovery({ ...e, probe: fakeProbe({ [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } }), p });
  assert.deepEqual([r.state, r.committed, r.ops], ["recovering", true, [{ op: "cleanup-original", kind: "music", path: MUS }]]);
  // 세대가 하나 더 올라가 있으면(다른 일) → needs-check
  const e2 = await setup({ upTo: 4, commit: true });
  await e2.settings.update({ gen: 9 });
  const r2 = await planRecovery({ ...e2, probe: fakeProbe({ [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } }), p });
  assert.deepEqual([r2.state, r2.reason, r2.ops], ["failed", "needs-check", []]);
});

test("관측 실패·정체성 없음·표시 읽기 실패·실제 경로 겹침 → needs-check, 할 일 0", async () => {
  const cases = {
    "stat 권한 오류": { [OLD_IMG]: { error: "EACCES" }, [MUS]: { dev: 7, ino: 22 } },
    "정체성 없음": { [OLD_IMG]: { dev: 5 }, [MUS]: { dev: 7, ino: 22 } },
    "정체성 음수": { [OLD_IMG]: { dev: 5, ino: -1 }, [MUS]: { dev: 7, ino: 22 } },
    "표시 읽기 실패": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, markerError: true } },
    "출발·대상 실제 경로 같음(정션)": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 7, ino: 22, real: MUS } },
    "대상이 출발 안쪽": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, real: `${MUS}\\sub` } },
    "두 대상 겹침": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_IMG]: { dev: 3, ino: 3 }, [NEW_MUS]: { dev: 4, ino: 4, real: `${NEW_IMG}\\x` } },
  };
  for (const [name, dirs] of Object.entries(cases)) {
    const e = await setup({ upTo: 1 });
    const before = e.fs.log.length;
    const r = await planRecovery({ ...e, probe: fakeProbe(dirs), p });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []], name);
    assert.equal(e.fs.log.length, before, name);
  }
  // bigint 정체성도 받음(실제 stat({bigint:true}) 대비)
  const e = await setup({ upTo: 0 });
  const r = await planRecovery({ ...e, probe: fakeProbe({ [OLD_IMG]: { dev: 5n, ino: 11n }, [MUS]: { dev: 7n, ino: 22n } }), p });
  assert.equal(r.state === "failed", false);
});

test("내부 단조 세대 — 보류에 들어갈 때만 +1, 내려가지 않음(fixture)", () => {
  const seq = [false, true, true, false, true, false, false, true];
  let gen = 0;
  let was = false;
  const out = [];
  for (const h of seq) {
    gen = nextHoldGen(gen, was, h);
    was = h;
    out.push(gen);
  }
  assert.deepEqual(out, [0, 1, 1, 1, 2, 2, 2, 3]);
  for (const bad of [-1, 1.5, "1", null]) assert.throws(() => nextHoldGen(bad, false, true), TypeError);
});
