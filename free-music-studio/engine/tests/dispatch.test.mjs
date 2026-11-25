// ENGINE-SYNTHETIC-DISPATCH — 복구 동작 전달 시험(메모리 세계 하나를 probe·fx가 함께 씀, 실제 OS 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createMoveJournal, createSettingsStore } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { planRecovery } from "../src/observe.mjs";
import { classifyPlan, createRecoveryDispatcher, snapshotPlan } from "../src/dispatch.mjs";

const p = path.win32;
const DIR = "C:\\Users\\u\\AppData\\Local\\FreeMusicEngine";
const SETTINGS = `${DIR}\\engine-settings.json`;
const JOURNAL = `${DIR}\\model-root-move.json`;
const OLD_IMG = "C:\\Old\\ImageModels";
const MUS = "D:\\M";
const NEW_IMG = "E:\\R\\ImageModels";
const NEW_MUS = "E:\\R\\MusicModels";
const STEPS = [
  { kind: "image", method: "rename", from: OLD_IMG, to: NEW_IMG, fromId: "5:11" },
  { kind: "music", method: "copy", from: MUS, to: NEW_MUS, fromId: "7:22" },
];
const OPS = rootMoveOps({ ok: true, noop: false, steps: STEPS });
const err = (code) => Object.assign(new Error(code), { code });

function memFs(initial = {}) {
  const files = new Map(Object.entries(initial));
  return {
    files,
    async readFile(f) {
      if (!files.has(f)) throw err("ENOENT");
      return files.get(f);
    },
    async writeFile(f, t) {
      files.set(f, String(t));
    },
    async rename(a, b) {
      files.set(b, files.get(a));
      files.delete(a);
    },
    async rm(f) {
      if (!files.has(f)) throw err("ENOENT");
      files.delete(f);
    },
  };
}

/** 메모리 세계 — dirs[경로] = { dev, ino, marker?, complete? }. probe는 읽기, fx는 바꾸기(호출 기록·실패 주입) */
function world(dirs) {
  const calls = [];
  const fail = { at: null }; // fx 호출 번호(1부터)가 같으면 실패
  let n = 0;
  const step = (name) => {
    n += 1;
    calls.push(name);
    if (fail.at === n) throw err("EIO");
  };
  const probe = {
    async stat(d) {
      if (!dirs[d]) throw err("ENOENT");
      return { exists: true, dev: dirs[d].dev, ino: dirs[d].ino };
    },
    async realpath(d) {
      return d;
    },
    async marker(d, jobId) {
      return dirs[d]?.marker === jobId;
    },
    async complete(d, jobId) {
      return dirs[d]?.complete === jobId;
    },
  };
  const fx = {
    async rename(a, b) {
      step(`rename ${a} -> ${b}`);
      if (!dirs[a] || dirs[b]) throw err("EEXIST");
      dirs[b] = dirs[a];
      delete dirs[a];
    },
    async removeMarked(d, jobId) {
      step(`remove-marked ${d}`);
      if (dirs[d]?.marker !== jobId) throw err("EPERM");
      delete dirs[d];
    },
    async removeOriginal(d) {
      step(`remove-original ${d}`);
      delete dirs[d];
    },
  };
  return { dirs, calls, fail, probe, fx };
}

/** 메모리 조건부 삭제 — 실제 기록 저장소(read·clear) 위에 덧씌운다. 같은 기록일 때만 지움(실제 어댑터의 원자성은 별도 연결 조건) */
function ownedJournal(journal) {
  return {
    read: () => journal.read(),
    async clearIfSame(token) {
      const cur = await journal.read();
      if (!cur || !cur.journal || cur.journal.jobId !== token.jobId || JSON.stringify(cur.journal) !== token.fp) return { cleared: false };
      await journal.clear();
      return { cleared: true };
    },
  };
}
async function env({ upTo, commit = false, dirs }) {
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS, keep: 1 }) });
  const settings = createSettingsStore({ file: SETTINGS, fs, p });
  const journal = createMoveJournal({ file: JOURNAL, fs, p });
  await journal.start({ jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS });
  for (let i = 0; i <= upTo; i++) {
    await journal.intent(i, OPS[i].op, OPS[i].kind);
    if (i < upTo) await journal.done(i);
  }
  if (commit) await settings.commit({ jobId: "job1", set: { imageDir: NEW_IMG, modelsDir: NEW_MUS }, genBefore: 7 });
  const w = world(dirs);
  const plan = () => planRecovery({ settings, journal, probe: w.probe, p });
  return { fs, settings, journal, w, plan, d: createRecoveryDispatcher({ plan, fx: w.fx, journal: ownedJournal(journal) }) };
}
const settingsOf = (fs) => JSON.parse(fs.files.get(SETTINGS));

test("저장 전 중단 — 계획 순서대로 전달, 다시 관측해 할 일 0이면 기록 지우고 idle·settled", async () => {
  const e = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } } });
  const r = await e.d.run();
  assert.deepEqual(r, { state: "idle", settled: true, done: 2, total: 2 });
  assert.deepEqual(e.w.calls, [`remove-marked ${NEW_MUS}`, `rename ${NEW_IMG} -> ${OLD_IMG}`]);
  assert.deepEqual(Object.keys(e.w.dirs).sort(), [OLD_IMG, MUS].sort()); // 원래대로
  assert.equal(await e.journal.read(), null);
  assert.equal(settingsOf(e.fs).gen, 7); // 설정 그대로
  assert.deepEqual(await e.d.run(), { state: "idle", settled: true, done: 0, total: 0 }); // 다시 불러도 동작 0
  assert.equal(e.w.calls.length, 2);
});

test("중간 실패 → 즉시 멈추고 failed·기록 보존, 다시 실행하면 남은 일만(중복 실행 0)", async () => {
  const e = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1" } } });
  e.w.fail.at = 2; // 두 번째 동작(rename) 실패
  const r1 = await e.d.run();
  assert.deepEqual([r1.state, r1.reason, r1.detail, r1.done, r1.total], ["failed", "needs-check", "op-failed", 1, 2]);
  assert.notEqual(await e.journal.read(), null); // 기록 보존
  e.w.fail.at = null;
  const r2 = await e.d.run();
  assert.deepEqual(r2, { state: "idle", settled: true, done: 1, total: 1 });
  assert.equal(e.w.calls.filter((c) => c.startsWith("remove-marked")).length, 1); // 같은 동작 두 번 0
  assert.deepEqual(Object.keys(e.w.dirs).sort(), [OLD_IMG, MUS].sort());
});

test("저장 후 중단 — 원본 정리만 전달, 설정 세대 그대로", async () => {
  const e = await env({ upTo: 4, commit: true, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } } });
  const r = await e.d.run();
  assert.deepEqual(r, { state: "idle", settled: true, done: 1, total: 1 });
  assert.deepEqual(e.w.calls, [`remove-original ${MUS}`]);
  assert.equal(settingsOf(e.fs).gen, 8);
  assert.equal(settingsOf(e.fs).keep, 1);
  assert.equal(await e.journal.read(), null);
});

test("재진입 — 실행 중 다시 부르면 busy·동작 0", async () => {
  const e = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } } });
  let release;
  const gate = new Promise((r) => (release = r));
  const orig = e.w.fx.rename;
  e.w.fx.rename = async (a, b) => {
    await gate;
    return orig(a, b);
  };
  const first = e.d.run();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(e.d.running, true);
  assert.deepEqual(await e.d.run(), { state: "busy", done: 0, total: 0 });
  release();
  assert.equal((await first).state, "idle");
  assert.equal(e.w.calls.length, 1);
});

test("불명·잘못된 계획·기록 없음 → 동작 0(기록 보존)", async () => {
  // 정체성 별칭 → planRecovery needs-check
  const e = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 7, ino: 22 }, [MUS]: { dev: 7, ino: 22 } } });
  const r = await e.d.run();
  assert.deepEqual([r.state, r.reason, r.done], ["failed", "needs-check", 0]);
  assert.equal(e.w.calls.length, 0);
  assert.notEqual(await e.journal.read(), null);
  // 계획 모양이 틀리면 하나도 하지 않음(앞의 정상 동작도)
  const fakePlans = [
    { state: "recovering", ops: [{ op: "rename", kind: "image", from: NEW_IMG, to: OLD_IMG }, { op: "delete-everything", path: "C:\\" }] },
    { state: "recovering", ops: [{ op: "remove-marked", kind: "music" }] },
    { state: "recovering", ops: "x" },
    { state: "weird", ops: [] },
    null,
  ];
  for (const fp of fakePlans) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const fs = memFs();
    const journal = createMoveJournal({ file: JOURNAL, fs, p });
    await journal.start({ jobId: "job1", genBefore: 0, steps: STEPS, ops: OPS });
    await journal.intent(0, "prepare");
    await journal.done(0);
    const d = createRecoveryDispatcher({ plan: async () => fp, fx: w.fx, journal: ownedJournal(journal) });
    const out = await d.run();
    assert.equal(out.state, "failed", JSON.stringify(fp));
    assert.equal(w.calls.length, 0, JSON.stringify(fp));
    assert.notEqual(await journal.read(), null);
  }
  // 계획이 예외를 던져도 동작 0
  const w = world({});
  const fs = memFs();
  const journal = createMoveJournal({ file: JOURNAL, fs, p });
  await journal.start({ jobId: "job1", genBefore: 0, steps: STEPS, ops: OPS });
  await journal.intent(0, "prepare");
  await journal.done(0);
  assert.equal((await createRecoveryDispatcher({ plan: async () => Promise.reject(new Error("x")), fx: w.fx, journal: ownedJournal(journal) }).run()).detail, "plan-error");
  // 기록이 없으면 계획이 할 일이 있다고 해도 동작 0
  const w2 = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const none = createRecoveryDispatcher({ plan: async () => ({ state: "recovering", ops: [{ op: "rename", kind: "image", from: NEW_IMG, to: OLD_IMG }] }), fx: w2.fx, journal: createMoveJournal({ file: JOURNAL, fs: memFs(), p }) });
  assert.deepEqual(await none.run(), { state: "idle", settled: true, done: 0, total: 0 });
  assert.equal(w2.calls.length, 0);
});

test("정리 확인 전에는 recovering — 동작 뒤 다시 관측해 할 일이 남거나 기록 지우기 실패면 기록 보존", async () => {
  // fx가 일을 한 척만 하는 경우(세계 변화 없음) → 재관측에 할 일 남음 → recovering
  const e = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } } });
  e.w.fx.rename = async () => {
    e.w.calls.push("noop-rename");
  };
  const r = await e.d.run();
  assert.deepEqual(r, { state: "recovering", done: 1, total: 1 });
  assert.notEqual(await e.journal.read(), null);
  // 기록 지우기 실패 → recovering(다음에 다시 확인)
  const e2 = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } } });
  e2.journal.clear = async () => Promise.reject(err("EBUSY"));
  const r2 = await e2.d.run();
  assert.deepEqual([r2.state, r2.detail], ["failed", "clear-unknown"]); // 삭제 오류 → 보존·중단(Master msg_eea1920c1ca3)
  assert.notEqual(await e2.journal.read(), null);
});

// ── Master msg_90bbbe72e0a3 재현·보완 ──
const GOOD = { jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS, intents: [{ i: 0, op: "prepare", state: "done" }] };
const RENAME_OP = { op: "rename", kind: "image", from: NEW_IMG, to: OLD_IMG };
/** 주입 기록 — read 응답을 차례대로 돌려주고, clear 호출을 센다 */
function injectedJournal(responses) {
  let i = 0;
  const j = {
    clears: 0,
    async read() {
      const r = responses[Math.min(i, responses.length - 1)];
      i += 1;
      return typeof r === "function" ? r() : r;
    },
    plainClears: 0,
    async clear() {
      j.plainClears += 1; // 전달 모듈은 부르면 안 됨
    },
    async clearIfSame(token) {
      const r = responses[Math.min(i, responses.length - 1)];
      const cur = typeof r === "function" ? r() : r;
      if (!cur || !cur.journal || JSON.stringify(cur.journal) !== token.fp) return { cleared: false };
      j.clears += 1;
      return { cleared: true };
    },
  };
  return j;
}

test("재현 — journal과 corrupt가 함께인 응답은 fx 0·기록 지우기 0", async () => {
  const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const journal = injectedJournal([{ journal: GOOD, corrupt: "parse" }]);
  const d = createRecoveryDispatcher({ plan: async () => ({ state: "recovering", ops: [RENAME_OP] }), fx: w.fx, journal });
  const r = await d.run();
  assert.deepEqual([r.state, r.reason], ["failed", "needs-check"]);
  assert.deepEqual([w.calls.length, journal.clears], [0, 0]);
  // 모양 틀린 단일 기록·빈 corrupt 등도 같음
  for (const resp of [{ journal: { ...GOOD, steps: [null] } }, { corrupt: "" }, { journal: GOOD, extra: 1 }, undefined]) {
    const jj = injectedJournal([resp]);
    const out = await createRecoveryDispatcher({ plan: async () => ({ state: "recovering", ops: [RENAME_OP] }), fx: w.fx, journal: jj }).run();
    assert.equal(out.state, "failed", JSON.stringify(resp));
    assert.deepEqual([w.calls.length, jj.clears], [0, 0]);
  }
});

test("재현 — idle인데 할 일이 있는 계획·recovering인데 할 일 0인 계획은 fx 0·기록 지우기 0", async () => {
  for (const pl of [{ state: "idle", ops: [RENAME_OP] }, { state: "recovering", ops: [] }]) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const journal = injectedJournal([{ journal: GOOD }]);
    const r = await createRecoveryDispatcher({ plan: async () => pl, fx: w.fx, journal }).run();
    assert.deepEqual([r.state, r.detail], ["failed", "plan-shape"], JSON.stringify(pl));
    assert.deepEqual([w.calls.length, journal.clears], [0, 0]);
  }
});

test("같은 기록 확인 — 계획 사이·지우기 직전에 기록이 바뀌거나 교체되면 동작·지우기 0", async () => {
  const OTHER = { ...GOOD, jobId: "job2" };
  const cases = {
    "계획 사이 다른 작업으로 교체": [{ journal: GOOD }, { journal: OTHER }],
    "계획 사이 사라짐": [{ journal: GOOD }, null],
    "계획 사이 손상": [{ journal: GOOD }, { corrupt: "parse" }],
    "계획 사이 진행 기록 추가": [{ journal: GOOD }, { journal: { ...GOOD, intents: [{ i: 0, op: "prepare", state: "intent" }] } }],
  };
  for (const [name, responses] of Object.entries(cases)) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const journal = injectedJournal(responses);
    const r = await createRecoveryDispatcher({ plan: async () => ({ state: "recovering", ops: [RENAME_OP] }), fx: w.fx, journal }).run();
    assert.deepEqual([r.state, r.detail], ["failed", "journal-changed"], name);
    assert.deepEqual([w.calls.length, journal.clears], [0, 0], name);
  }
  // 동작 뒤 지우기 직전에 교체 → 동작은 했지만 지우기 0
  const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const journal = injectedJournal([{ journal: GOOD }, { journal: GOOD }, { journal: OTHER }]);
  let calls = 0;
  const plan = async () => (calls++ === 0 ? { state: "recovering", ops: [RENAME_OP] } : { state: "idle", ops: [] });
  const r = await createRecoveryDispatcher({ plan, fx: w.fx, journal }).run();
  assert.deepEqual([r.state, r.detail, r.done], ["failed", "journal-changed", 1]);
  assert.equal(journal.clears, 0);
  // 같은 기록이 계속 유지되면 정상 지우기 1회
  const w2 = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const j2 = injectedJournal([{ journal: GOOD }]);
  let c2 = 0;
  const r2 = await createRecoveryDispatcher({ plan: async () => (c2++ === 0 ? { state: "recovering", ops: [RENAME_OP] } : { state: "idle", ops: [] }), fx: w2.fx, journal: j2 }).run();
  assert.deepEqual([r2.state, r2.settled, j2.clears, w2.calls.length], ["idle", true, 1, 1]);
});

// ── Master msg_e367c3d924ed(Mac msg_5103eb8f7f4c) — 계획 배열 빈 칸 사전 거절 ──
test("계획 배열의 앞·중간·끝 빈 칸은 동작 전에 거절(fx 0·clear 0), 검사 뒤 배열이 바뀌어도 실행은 굳힌 계획대로", async () => {
  const OP2 = { op: "remove-marked", kind: "music", path: NEW_MUS };
  const sparse = (len, filled) => {
    const a = new Array(len);
    for (const [i, v] of Object.entries(filled)) a[Number(i)] = v;
    return a;
  };
  const cases = {
    "중간 빈 칸(Master 재현)": sparse(3, { 0: RENAME_OP, 2: OP2 }),
    "앞 빈 칸": sparse(2, { 1: RENAME_OP }),
    "끝 빈 칸": sparse(2, { 0: RENAME_OP }),
    "모두 빈 칸": new Array(2),
    "undefined 칸": [RENAME_OP, undefined],
    "null 칸": [RENAME_OP, null],
  };
  for (const [name, ops] of Object.entries(cases)) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const journal = injectedJournal([{ journal: GOOD }]);
    const r = await createRecoveryDispatcher({ plan: async () => ({ state: "recovering", ops }), fx: w.fx, journal }).run();
    assert.deepEqual([r.state, r.detail], ["failed", "plan-shape"], name);
    assert.deepEqual([w.calls.length, journal.clears], [0, 0], name);
  }
  // 칸을 읽을 때마다 값이 바뀌는 계획 — 굳힌 복사본 재검사로 거절
  let reads = 0;
  const tricky = [RENAME_OP];
  Object.defineProperty(tricky, 0, { get: () => (reads++ < 1 ? RENAME_OP : { op: "delete-everything" }), enumerable: true });
  const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const jt = injectedJournal([{ journal: GOOD }]);
  const rt = await createRecoveryDispatcher({ plan: async () => ({ state: "recovering", ops: tricky }), fx: w.fx, journal: jt }).run();
  assert.deepEqual([rt.state, w.calls.length, jt.clears], ["failed", 0, 0]);
  // 검사 뒤 원래 배열을 바꿔도(실행 중 추가) 굳힌 계획만 실행
  const w2 = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const live = [RENAME_OP];
  const j2 = injectedJournal([{ journal: GOOD }]);
  let c2 = 0;
  const origRename = w2.fx.rename;
  w2.fx.rename = async (a, b) => {
    live.push({ op: "cleanup-original", kind: "music", path: "C:\Windows" });
    return origRename(a, b);
  };
  const r2 = await createRecoveryDispatcher({ plan: async () => (c2++ === 0 ? { state: "recovering", ops: live } : { state: "idle", ops: [] }), fx: w2.fx, journal: j2 }).run();
  assert.deepEqual([r2.state, r2.done, r2.total, w2.calls.length], ["idle", 1, 1, 1]);
});

// ── Master msg_206249872562(Mac msg_b427b15cd7a6) — 한 번 굳힌 계획 사본 ──
test("계획 캡처 — 읽는 중 길이가 줄거나 늘거나 상태·배열이 바뀌면 동작·지우기 0", async () => {
  const OP2 = { op: "remove-marked", kind: "music", path: NEW_MUS };
  // Master 재현: recovering 배열 길이가 읽히는 중 2 → 0
  let lenReads = 0;
  const shrinking = new Proxy([RENAME_OP, OP2], {
    get(t, k, r) {
      if (k === "length") return lenReads++ < 1 ? 2 : 0;
      return Reflect.get(t, k, r);
    },
  });
  let pReads = 0;
  const swapOps = { state: "recovering", get ops() {
    return pReads++ < 1 ? [RENAME_OP, OP2] : [];
  } };
  let sReads = 0;
  const swapState = { get state() {
    return sReads++ < 2 ? "recovering" : "idle";
  }, ops: [RENAME_OP] };
  const growing = [RENAME_OP];
  Object.defineProperty(growing, 0, { get() {
    growing.push(OP2);
    return RENAME_OP;
  }, enumerable: true, configurable: true });
  const cases = { "길이 2→0(재현)": { state: "recovering", ops: shrinking }, "ops 배열 교체": swapOps, "상태 바뀜": swapState, "읽을 때 늘어남": { state: "recovering", ops: growing } };
  for (const [name, pl] of Object.entries(cases)) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const journal = injectedJournal([{ journal: GOOD }]);
    let n = 0;
    const r = await createRecoveryDispatcher({ plan: async () => (n++ === 0 ? pl : { state: "idle", ops: [] }), fx: w.fx, journal }).run();
    assert.deepEqual([r.state, r.settled, w.calls.length, journal.clears], ["failed", undefined, 0, 0], name);
  }
});

test("정리 확인도 굳힌 사본 — 후관측 계획이 읽는 중 바뀌면 지우기 0(recovering 유지)", async () => {
  const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const journal = injectedJournal([{ journal: GOOD }]);
  let reads = 0;
  const flaky = { state: "idle", get ops() {
    return reads++ < 1 ? [] : [RENAME_OP];
  } };
  let n = 0;
  const r = await createRecoveryDispatcher({ plan: async () => (n++ === 0 ? { state: "recovering", ops: [RENAME_OP] } : flaky), fx: w.fx, journal }).run();
  assert.deepEqual([r.state, r.done, journal.clears], ["recovering", 1, 0]);
});

test("사본은 원본의 나중 변경과 무관, 정상 idle·recovering만 사본 생성", () => {
  const src = { state: "recovering", ops: [{ ...RENAME_OP }] };
  const snap = snapshotPlan(src);
  src.ops[0].to = "C:\Windows";
  src.ops.push({ op: "cleanup-original", kind: "music", path: "C:\\" });
  src.state = "idle";
  assert.deepEqual(snap, { state: "recovering", ops: [RENAME_OP] });
  assert.ok(Object.isFrozen(snap) && Object.isFrozen(snap.ops) && Object.isFrozen(snap.ops[0]));
  assert.deepEqual(snapshotPlan({ state: "idle", ops: [] }), { state: "idle", ops: [] });
  for (const bad of [null, {}, { state: "idle", ops: [RENAME_OP] }, { state: "recovering", ops: [] }, { state: "failed", ops: [] }, { state: "recovering", ops: "x" }, { state: "recovering", ops: [{ ...RENAME_OP, from: 3 }] }]) assert.equal(snapshotPlan(bad), null, JSON.stringify(bad));
  const getterOp = { op: "rename", kind: "image", from: NEW_IMG, get to() {
    return OLD_IMG;
  } };
  assert.equal(snapshotPlan({ state: "recovering", ops: [getterOp] }), null); // 필드 getter도 거절
  assert.equal(snapshotPlan({ get state() {
    throw new Error("boom");
  }, ops: [] }), null);
});

// ── Master msg_798a45708c67(Mac msg_608d1573dcd4) — 계획 단일 판정 ──
test("재현 — 상태를 두 번 읽는 사이 recovering→idle로 바뀌는 계획은 동작 0·지우기 0, 상태·detail getter는 한 번도 실행 안 함", async () => {
  let stateReads = 0;
  const repro = {
    get state() {
      return stateReads++ < 1 ? "recovering" : "idle";
    },
    ops: [],
  };
  let detailReads = 0;
  const failedWithGetter = {
    state: "failed",
    get detail() {
      detailReads++;
      return "x";
    },
    ops: [],
  };
  for (const [name, pl] of [["state getter(재현)", repro], ["detail getter", failedWithGetter], ["state getter+정상 ops", { get state() {
    stateReads++;
    return "recovering";
  }, ops: [RENAME_OP] }]]) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const journal = injectedJournal([{ journal: GOOD }]);
    let n = 0;
    const r = await createRecoveryDispatcher({ plan: async () => (n++ === 0 ? pl : { state: "idle", ops: [] }), fx: w.fx, journal }).run();
    assert.deepEqual([r.state, r.settled, w.calls.length, journal.clears], ["failed", undefined, 0, 0], name);
  }
  assert.deepEqual([stateReads, detailReads], [0, 0]);
});

test("후관측 계획의 state getter도 실행하지 않고 recovering 유지(지우기 0)", async () => {
  let reads = 0;
  const after = { get state() {
    reads++;
    return "idle";
  }, ops: [] };
  const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const journal = injectedJournal([{ journal: GOOD }]);
  let n = 0;
  const r = await createRecoveryDispatcher({ plan: async () => (n++ === 0 ? { state: "recovering", ops: [RENAME_OP] } : after), fx: w.fx, journal }).run();
  assert.deepEqual([r.state, r.done, journal.clears, reads], ["recovering", 1, 0, 0]);
});

test("단일 판정 — 정상 idle·recovering·failed(data)는 그대로, 불명·accessor는 unknown", () => {
  assert.deepEqual(classifyPlan({ state: "idle", ops: [] }), { kind: "ok", snap: { state: "idle", ops: [] } });
  assert.equal(classifyPlan({ state: "recovering", ops: [RENAME_OP] }).kind, "ok");
  assert.deepEqual(classifyPlan({ state: "failed", reason: "needs-check", detail: "identity-alias", ops: [] }), { kind: "failed", detail: "identity-alias" });
  assert.deepEqual(classifyPlan({ state: "failed" }), { kind: "failed", detail: "plan-failed" });
  for (const [name, pl] of [["null", null], ["배열", []], ["상태 없음", { ops: [] }], ["상태 숫자", { state: 1, ops: [] }], ["모르는 상태", { state: "weird", ops: [] }]]) assert.deepEqual(classifyPlan(pl), { kind: "unknown", detail: "plan-unknown" }, name);
  for (const [name, pl] of [["ops 없음", { state: "idle" }], ["ops getter", { state: "idle", get ops() {
    return [];
  } }], ["state getter", { get state() {
    return "idle";
  }, ops: [] }], ["idle+ops", { state: "idle", ops: [RENAME_OP] }]]) assert.equal(classifyPlan(pl).kind, "unknown", name);
});

test("실제 planRecovery 흐름 보존 — 정상 복구·불명(needs-check) 판정이 그대로 전달됨", async () => {
  const e = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } } });
  assert.deepEqual(await e.d.run(), { state: "idle", settled: true, done: 1, total: 1 });
  const bad = await env({ upTo: 2, dirs: { [NEW_IMG]: { dev: 7, ino: 22 }, [MUS]: { dev: 7, ino: 22 } } });
  const r = await bad.d.run();
  assert.deepEqual([r.state, r.reason, r.detail, bad.w.calls.length], ["failed", "needs-check", "identity-alias", 0]);
});

// ── Master msg_eea1920c1ca3(Mac msg_954abbd1486d) — 기록 소유 확인과 조건부 삭제 ──
/** 상태를 가진 메모리 기록 저장소 — n번째 읽기 뒤 hook으로 기록을 바꿔 넣을 수 있다. clearIfSame은 지금 기록과 소유값이 같을 때만 지움 */
function storeJournal(initial, { afterRead } = {}) {
  const s = { rec: initial, reads: 0, clears: 0, plainClears: 0, tokens: [] };
  s.read = async () => {
    const out = s.rec === null ? null : { journal: s.rec };
    s.reads += 1;
    if (afterRead) afterRead(s.reads, s);
    return out;
  };
  s.clear = async () => {
    s.plainClears += 1;
    s.rec = null;
  };
  s.clearIfSame = async (token) => {
    s.tokens.push(token);
    if (s.rec === null || s.rec.jobId !== token.jobId || s.rec.genBefore !== token.genBefore || JSON.stringify(s.rec) !== token.fp) return { cleared: false };
    s.clears += 1;
    s.rec = null;
    return { cleared: true };
  };
  return s;
}
const okPlan = () => {
  let n = 0;
  return async () => (n++ === 0 ? { state: "recovering", ops: [RENAME_OP] } : { state: "idle", ops: [] });
};

test("복사 준비 미확정·명시 형식·손상·읽기 거부에서는 계획이나 파일 어댑터를 부르지 않는다", async () => {
  const v2 = { format: 2, rev: 0, plan: GOOD, prepareNative: [] };
  const cases = [
    [{ journal: { ...GOOD, intents: [] } }, "prepare-pending"],
    [{ journal: { ...GOOD, intents: [{ i: 0, op: "prepare", state: "intent" }] } }, "prepare-pending"],
    [{ journal: v2 }, "journal-version-2"],
    [{ journal: { ...GOOD, ...v2 } }, "journal-version-2"],
    [{ blocked: "version-unsupported" }, "journal-version-unsupported"],
    [{ corrupt: "parse" }, "journal-parse"],
    [undefined, "journal-unknown"],
    [err("EACCES"), "journal-read"],
  ];
  for (const [record, detail] of cases) {
    const calls = [];
    const called = async () => { calls.push("effect"); };
    const plan = async () => {
      calls.push("plan");
      return { state: "idle", ops: [] }; // 주입 계획이 완료라고 해도 기록을 지우지 않는다.
    };
    const journal = {
      read: async () => {
        if (record instanceof Error) throw record;
        return record;
      },
      clearIfSame: called,
      clear: called,
    };
    const fx = { rename: called, removeMarked: called, removeOriginal: called };
    assert.deepEqual(await createRecoveryDispatcher({ plan, fx, journal }).run(), { state: "failed", reason: "needs-check", detail, done: 0, total: 0 });
    assert.deepEqual(calls, [], detail);
  }
});

test("주입된 remove-marked는 완료된 v1의 정확한 복사 종류·대상과 어긋나면 전체 동작 0", async () => {
  const steps = [STEPS[0]];
  const onlyRename = { ...GOOD, steps, ops: rootMoveOps({ ok: true, steps }) };
  const cases = [
    [GOOD, { op: "remove-marked", kind: "music", path: NEW_IMG }],
    [GOOD, { op: "remove-marked", kind: "image", path: NEW_MUS }],
    [onlyRename, { op: "remove-marked", kind: "image", path: NEW_IMG }],
    [{ ...onlyRename, intents: [] }, { op: "remove-marked", kind: "image", path: NEW_IMG }],
  ];
  for (const [record, remove] of cases) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const journal = storeJournal(record);
    const plan = async () => ({ state: "recovering", ops: [RENAME_OP, remove] });
    const result = await createRecoveryDispatcher({ plan, fx: w.fx, journal }).run();
    assert.deepEqual([result.reason, result.detail, result.done], ["needs-check", "remove-marked-unconfirmed", 0]);
    assert.deepEqual(w.calls, []);
    assert.deepEqual(journal.tokens, []);
    assert.equal(journal.rec, record);
  }
});

test("첫 복구 파일 동작 뒤 기록이 교체되면 나머지 표식 정리와 조건부 삭제가 중단된다", async () => {
  const pending = { ...GOOD, intents: [{ i: 0, op: "prepare", state: "intent" }] };
  const next = { op: "remove-marked", kind: "music", path: NEW_MUS };
  for (const replacement of [pending, { format: 2, rev: 0, plan: GOOD, prepareNative: [] }]) {
    const journal = storeJournal(GOOD);
    const calls = [];
    const fx = {
      rename: async () => {
        calls.push("rename");
        journal.rec = replacement;
      },
      removeMarked: async () => { calls.push("remove-marked"); },
    };
    const plan = async () => ({ state: "recovering", ops: [RENAME_OP, next] });
    const result = await createRecoveryDispatcher({ plan, fx, journal }).run();
    assert.deepEqual(result, { state: "failed", reason: "needs-check", detail: "journal-changed", done: 1, total: 2 });
    assert.deepEqual(calls, ["rename"]);
    assert.deepEqual(journal.tokens, []);
    assert.equal(journal.clears + journal.plainClears, 0);
    assert.equal(journal.rec, replacement);
  }
});

test("조건부 삭제 — 같은 기록이면 한 호출로 지우고 idle·settled, 소유값은 처음 읽은 기록의 작업 번호·세대·지문", async () => {
  const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const j = storeJournal(GOOD);
  const r = await createRecoveryDispatcher({ plan: okPlan(), fx: w.fx, journal: j }).run();
  assert.deepEqual(r, { state: "idle", settled: true, done: 1, total: 1 });
  assert.deepEqual([j.clears, j.plainClears, j.rec, j.tokens.length], [1, 0, null, 1]);
  assert.deepEqual(j.tokens[0], { jobId: "job1", genBefore: 7, fp: JSON.stringify(GOOD) });
  assert.ok(Object.isFrozen(j.tokens[0]));
});

test("재현 — 마지막 읽기 뒤 기록이 교체되면(다른 작업·같은 번호 새 세대·내용 변경) 대체 기록은 살아 있고 무조건 삭제 0", async () => {
  const cases = {
    "다른 작업": { ...GOOD, jobId: "job2" },
    "같은 번호 새 세대": { ...GOOD, genBefore: 8 },
    "같은 번호 내용 변경": { ...GOOD, intents: [{ i: 0, op: OPS[0].op, kind: OPS[0].kind }] },
  };
  for (const [name, replacement] of Object.entries(cases)) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    // 읽기 1(선행)·2(계획 뒤)·3(지우기 직전 마지막 읽기) — 세 번째 읽기 직후 교체를 주입
    const j = storeJournal(GOOD, { afterRead: (n, s) => {
      if (n === 3) s.rec = replacement;
    } });
    const r = await createRecoveryDispatcher({ plan: okPlan(), fx: w.fx, journal: j }).run();
    assert.equal(j.reads, 3, name);
    assert.deepEqual([r.state, r.reason, r.detail, r.settled, r.done], ["failed", "needs-check", "journal-changed", undefined, 1], name);
    assert.deepEqual([j.clears, j.plainClears], [0, 0], name);
    assert.equal(j.rec, replacement, name); // 대체 기록 보존
  }
});

test("조건부 삭제 메서드 누락·오류·불명 응답 → 기록 보존·중단, 무조건 clear 대체 0", async () => {
  // 누락: 동작 전에 멈춤(fx 0)
  const w0 = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const j0 = storeJournal(GOOD);
  delete j0.clearIfSame;
  const r0 = await createRecoveryDispatcher({ plan: okPlan(), fx: w0.fx, journal: j0 }).run();
  assert.deepEqual([r0.state, r0.detail, w0.calls.length, j0.plainClears, j0.rec], ["failed", "clear-unsupported", 0, 0, GOOD]);
  // 오류: 지워졌는지 모름 → clear-unknown, plain clear 0
  const w1 = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const j1 = storeJournal(GOOD);
  j1.clearIfSame = async () => Promise.reject(err("EBUSY"));
  const r1 = await createRecoveryDispatcher({ plan: okPlan(), fx: w1.fx, journal: j1 }).run();
  assert.deepEqual([r1.state, r1.detail, r1.settled, j1.plainClears, j1.rec], ["failed", "clear-unknown", undefined, 0, GOOD]);
  // 불명 응답: 정확히 { cleared: true }만 성공
  const weird = [undefined, null, true, {}, { cleared: "yes" }, { cleared: 1 }, { cleared: true, extra: 1 }, [true], { get cleared() {
    return true;
  } }];
  for (const resp of weird) {
    const w = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
    const j = storeJournal(GOOD);
    j.clearIfSame = async () => resp;
    const r = await createRecoveryDispatcher({ plan: okPlan(), fx: w.fx, journal: j }).run();
    assert.deepEqual([r.state, r.detail, r.settled, j.plainClears], ["failed", "clear-unknown", undefined, 0], String(JSON.stringify(resp)));
  }
  // 명시적 거절 { cleared: false } → journal-changed
  const w2 = world({ [NEW_IMG]: { dev: 5, ino: 11 } });
  const j2 = storeJournal(GOOD);
  j2.clearIfSame = async () => ({ cleared: false });
  const r2 = await createRecoveryDispatcher({ plan: okPlan(), fx: w2.fx, journal: j2 }).run();
  assert.deepEqual([r2.state, r2.detail, j2.plainClears, j2.rec], ["failed", "journal-changed", 0, GOOD]);
});
