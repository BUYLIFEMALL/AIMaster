// ENGINE-MODEL-ROOT-EXEC-OBSERVE — 관측·판단 시험(메모리 fs + 가짜 읽기 probe, 실제 OS·수행 0)
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createMoveJournal, createSettingsStore } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { classifyJournalRead, isFullRealPath, nextHoldGen, planRecovery, settingsGen } from "../src/observe.mjs";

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

async function setup({ settings = { gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS, extra: 1 }, genBefore = 7, upTo = 0, commit = false } = {}) {
  const fs = memFs(settings === null ? {} : { [SETTINGS]: typeof settings === "string" ? settings : JSON.stringify(settings) });
  const store = createSettingsStore({ file: SETTINGS, fs, p });
  const journal = createMoveJournal({ file: JOURNAL, fs, p });
  await journal.start({ jobId: "job1", genBefore, steps: STEPS, ops: OPS });
  for (let i = 0; i <= upTo; i++) {
    await journal.intent(i, OPS[i].op, OPS[i].kind);
    if (i === 0 || i < upTo) await journal.done(i);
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

test("복사 준비 미확정·명시 형식·읽기 실패는 설정과 probe보다 먼저 보류한다", async () => {
  const legacy = { jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS, intents: [] };
  const confirmed = { ...legacy, intents: [{ i: 0, op: "prepare", state: "done" }] };
  const v2 = { format: 2, rev: 0, plan: confirmed, prepareNative: [] };
  const cases = [
    [legacy, "prepare-pending"],
    [{ ...legacy, intents: [{ i: 0, op: "prepare", state: "intent" }] }, "prepare-pending"],
    [v2, "journal-version-2"],
    [{ ...confirmed, format: 2 }, "journal-version-2"],
    [{ ...confirmed, format: 3 }, "journal-version-unsupported"],
  ];
  const calls = [];
  const settings = { read: async () => { calls.push("settings"); } };
  const onProbe = async () => { calls.push("probe"); };
  const probe = { stat: onProbe, marker: onProbe, complete: onProbe, realpath: onProbe };
  for (const [record, detail] of cases) {
    const fs = memFs({ [JOURNAL]: JSON.stringify(record) });
    const disk = createMoveJournal({ file: JOURNAL, fs, p });
    for (const journal of [disk, { read: async () => ({ journal: record }) }]) {
      assert.deepEqual(await planRecovery({ journal, settings, probe, p }), { state: "failed", reason: "needs-check", detail, ops: [] });
    }
    assert.deepEqual(fs.log, []);
  }
  for (const code of ["EACCES", "ENOTDIR"]) {
    const journal = { read: async () => { throw err(code); } };
    assert.deepEqual(await planRecovery({ journal, settings, probe, p }), { state: "failed", reason: "needs-check", detail: "journal-read", ops: [] });
  }
  assert.deepEqual(calls, []);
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
  // gen 없는 예전 설정 + 기록 genBefore 0 → 준비를 마쳤지만 대상이 없으면 할 일 없음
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

// ── Master msg_48e2935a4ee5 보완 ──
const OK_DIRS = { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } };

test("읽기 거절·형식 불명 — 기록·설정 읽기 실패나 이상한 응답은 확정 부재가 아니라 needs-check", async () => {
  const e = await setup({ upTo: 0 });
  const throwing = { read: async () => Promise.reject(Object.assign(new Error("EACCES"), { code: "EACCES" })) };
  const odd = (v) => ({ read: async () => v });
  for (const [name, args] of [
    ["기록 읽기 거절", { journal: throwing }],
    ["기록 응답 문자열", { journal: odd("x") }],
    ["기록 응답 빈 객체", { journal: odd({}) }],
    ["설정 읽기 거절", { settings: throwing }],
    ["설정 응답 null", { settings: odd(null) }],
    ["설정 값 배열", { settings: odd({ value: [] }) }],
    ["설정 값 없음", { settings: odd({}) }],
  ]) {
    const r = await planRecovery({ settings: e.settings, journal: e.journal, probe: fakeProbe(OK_DIRS), p, ...args });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []], name);
  }
});

test("관측 응답 형식 불명 — stat null·exists 불명·정체성 타입 섞임·실경로 이상 → needs-check(예외 없이)", async () => {
  const mk = (statOf, realOf) => ({
    async stat(d) {
      return statOf(d);
    },
    async realpath(d) {
      return realOf ? realOf(d) : d;
    },
    async marker() {
      return false;
    },
    async complete() {
      return false;
    },
  });
  const base = (d) => (d === OLD_IMG ? { exists: true, dev: 5, ino: 11 } : d === MUS ? { exists: true, dev: 7, ino: 22 } : { exists: false });
  const cases = {
    "stat null": mk((d) => (d === OLD_IMG ? null : base(d))),
    "stat 문자열": mk((d) => (d === OLD_IMG ? "yes" : base(d))),
    "exists 칸 없음": mk((d) => (d === OLD_IMG ? { dev: 5, ino: 11 } : base(d))),
    "exists 문자열": mk((d) => (d === OLD_IMG ? { exists: "true", dev: 5, ino: 11 } : base(d))),
    "대상 stat null(부재로 보지 않음)": mk((d) => (d === NEW_MUS ? null : base(d))),
    "정체성 타입 섞임": mk((d) => (d === OLD_IMG ? { exists: true, dev: 5n, ino: 11 } : base(d))),
    "정체성 문자열": mk((d) => (d === OLD_IMG ? { exists: true, dev: "5", ino: "11" } : base(d))),
    "실경로 예외": mk(base, () => {
      throw new Error("EPERM");
    }),
    "실경로 빈 값": mk(base, () => ""),
    "실경로 상대 경로": mk(base, () => "relative\\x"),
    "실경로 객체": mk(base, () => ({})),
  };
  for (const [name, probe] of Object.entries(cases)) {
    const e = await setup({ upTo: 0 });
    const before = e.fs.log.length;
    const r = await planRecovery({ ...e, probe, p });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []], name);
    assert.equal(e.fs.log.length, before, name);
  }
  // 명시 exists:false와 정확한 ENOENT만 부재로 인정 — 정상 판단
  const e = await setup({ upTo: 0 });
  const r = await planRecovery({ ...e, probe: mk(base), p });
  assert.deepEqual(r, { state: "idle", ops: [], committed: false });
});

test("교차 단계 별칭 — 그림 출발↔음악 대상, 두 출발, 두 대상의 실경로 겹침·정체성 같음 → needs-check", async () => {
  const cases = {
    "그림 출발 실경로 = 음악 대상": { ...OK_DIRS, [NEW_MUS]: { dev: 9, ino: 1, real: OLD_IMG } },
    "음악 출발이 그림 대상 안": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22, real: `${NEW_IMG}\\in` }, [NEW_IMG]: { dev: 3, ino: 3 } },
    "두 출발 겹침": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22, real: `${OLD_IMG}\\music` } },
    "그림 출발과 음악 대상 정체성 같음": { ...OK_DIRS, [NEW_MUS]: { dev: 5, ino: 11 } },
    "두 출발 정체성 같음": { [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 5, ino: 11 } },
    "두 대상 정체성 같음": { [MUS]: { dev: 7, ino: 22 }, [NEW_IMG]: { dev: 3, ino: 3 }, [NEW_MUS]: { dev: 3, ino: 3 } },
  };
  for (const [name, dirs] of Object.entries(cases)) {
    const e = await setup({ upTo: 2 });
    const r = await planRecovery({ ...e, probe: fakeProbe(dirs), p });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []], name);
  }
});

test("정상 합성 — 이름 바꾸기·복사·채택(설정만) 계획과 기존 세대 보존", async () => {
  const SET_STEPS = [{ kind: "image", method: "set", from: "", to: NEW_IMG }, { kind: "music", method: "set", from: MUS, to: NEW_MUS, adopted: true }];
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 2, lastJob: "a", modelsDir: MUS }) });
  const settings = createSettingsStore({ file: SETTINGS, fs, p });
  const journal = createMoveJournal({ file: JOURNAL, fs, p });
  const ops = rootMoveOps({ ok: true, noop: false, steps: SET_STEPS });
  await journal.start({ jobId: "jobS", genBefore: 2, steps: SET_STEPS, ops });
  // 채택 대상(우리 표시 없음, 다른 내용 있음)은 지우지 않음 — 저장 전이면 할 일 0
  const r = await planRecovery({ settings, journal, probe: fakeProbe({ [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 9 } }), p });
  assert.deepEqual(r, { state: "idle", ops: [], committed: false });
  assert.equal(JSON.parse(fs.files.get(SETTINGS)).gen, 2);
  // 이름 바꾸기·복사 정상 흐름(저장 뒤) — 원본 정리 계획만, gen 그대로 8
  const e = await setup({ upTo: 4, commit: true });
  const r2 = await planRecovery({ ...e, probe: fakeProbe({ [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } }), p });
  assert.deepEqual(r2.ops, [{ op: "cleanup-original", kind: "music", path: MUS }]);
  assert.equal(JSON.parse(e.fs.files.get(SETTINGS)).gen, 8);
});

// ── Master msg_bef4bd04a0e5(Mac msg_76627971122b) 보완 ──
test("완전 경로 판정 — 윈도우 드라이브·완전 UNC·POSIX 절대만, 루트 상대·드라이브 상대·불완전 UNC·장치 경로는 아님", () => {
  const win = path.win32;
  for (const ok of ["C:\\x", "c:/x", "E:\\", "\\\\nas\\share", "\\\\nas\\share\\x\\y", "//nas/share/x"]) assert.equal(isFullRealPath(ok, win), true, ok);
  for (const bad of ["\\foo", "/foo", "C:foo", "C:", "\\\\server", "\\\\server\\", "\\\\server\\\\", "\\\\?\\C:\\x", "\\\\.\\C:\\x", "//?/C:/x", "\\\\?\\UNC\\nas\\s", "relative\\x", "", null, 3, "C:\\x\0y"]) assert.equal(isFullRealPath(bad, win), false, String(bad));
  const posix = path.posix;
  for (const ok of ["/data/x", "/"]) assert.equal(isFullRealPath(ok, posix), true, ok);
  for (const bad of ["data/x", "", "C:\\x"]) assert.equal(isFullRealPath(bad, posix), false, bad);
});

test("관측 — 실경로가 볼륨 없는 루트 상대·드라이브 상대·불완전 UNC·장치 경로면 needs-check, 완전 UNC는 정상", async () => {
  for (const bad of ["\\Old\\ImageModels", "C:Old\\ImageModels", "\\\\server", "\\\\server\\", "\\\\?\\C:\\Old\\ImageModels", "\\\\.\\C:\\Old\\ImageModels"]) {
    const e = await setup({ upTo: 0 });
    const before = e.fs.log.length;
    const r = await planRecovery({ ...e, probe: fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11, real: bad }, [MUS]: { dev: 7, ino: 22 } }), p });
    assert.deepEqual([r.state, r.reason, r.detail, r.ops], ["failed", "needs-check", "realpath-unknown", []], bad);
    assert.equal(e.fs.log.length, before, bad);
  }
  const e = await setup({ upTo: 0 });
  const r = await planRecovery({ ...e, probe: fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11, real: "\\\\nas\\share\\ImageModels" }, [MUS]: { dev: 7, ino: 22, real: "\\\\nas\\share\\Music" } }), p });
  assert.deepEqual(r, { state: "idle", ops: [], committed: false });
});

test("관측 — 주입 기록이 모양 검사를 건너뛰어도 잘못된 steps·ops·intents는 needs-check(ops 0)", async () => {
  const good = { jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS, intents: [{ i: 0, op: "prepare", state: "done" }] };
  const bads = {
    "steps [null]": { ...good, steps: [null] },
    "빈 steps·ops": { ...good, steps: [], ops: [] },
    "ops 순서 바뀜": { ...good, ops: [OPS[0], OPS[2], OPS[1], ...OPS.slice(3)] },
    "ops 경로 바뀜": { ...good, ops: OPS.map((o) => (o.op === "copy" ? { ...o, to: "F:\\Evil" } : o)) },
    "음수 intent": { ...good, intents: [{ i: -1, op: "prepare", state: "intent" }] },
    "앞 단계 없는 commit done": { ...good, intents: [{ i: 4, op: "commit", state: "done" }] },
    "fromId 없음": { ...good, steps: [{ ...STEPS[0], fromId: "" }, STEPS[1]], ops: rootMoveOps({ ok: true, noop: false, steps: [{ ...STEPS[0], fromId: "" }, STEPS[1]] }) },
  };
  for (const [name, journalValue] of Object.entries(bads)) {
    const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS }) });
    const ledger = { read: async () => ({ journal: journalValue }) }; // 검사를 건너뛰는 주입 저장소
    const probe = fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1" } });
    const r = await planRecovery({ settings: createSettingsStore({ file: SETTINGS, fs, p }), journal: ledger, probe, p });
    assert.deepEqual([r.state, r.reason, r.detail, r.ops], ["failed", "needs-check", "journal-shape", []], name);
    assert.equal(probe.calls.length, 0, name); // 경로 관측도 하지 않음
  }
  // 정상 주입 기록은 그대로 판단
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS }) });
  const r = await planRecovery({ settings: createSettingsStore({ file: SETTINGS, fs, p }), journal: { read: async () => ({ journal: good }) }, probe: fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } }), p });
  assert.deepEqual(r, { state: "idle", ops: [], committed: false });
});

// ── Master msg_bb4121827a2c(Mac msg_1b2c223ac550) 보완 ──
test("기록 읽기 응답 분류 — 정확한 없음·검증된 정상만 진행, 모호·비일관·손상은 needs-check(예외·설정·경로 조회 0)", async () => {
  const good = { jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS, intents: [{ i: 0, op: "prepare", state: "done" }] };
  assert.deepEqual(classifyJournalRead(null), { kind: "absent" });
  assert.deepEqual(classifyJournalRead({ journal: good }), { kind: "journal", journal: good });
  assert.deepEqual(classifyJournalRead({ corrupt: "parse" }), { kind: "corrupt", detail: "journal-parse" });
  const ambiguous = {
    undefined: undefined,
    false: false,
    0: 0,
    "빈 문자열": "",
    "corrupt 빈 문자열(Mac 반례)": { corrupt: "" },
    "corrupt false": { corrupt: false },
    "corrupt null": { corrupt: null },
    "corrupt 0": { corrupt: 0 },
    "corrupt 객체": { corrupt: {} },
    "journal null": { journal: null },
    "journal false": { journal: false },
    "journal 빈 객체": { journal: {} },
    "정상+손상 함께": { journal: good, corrupt: "parse" },
    "정상+모르는 칸": { journal: good, extra: 1 },
    "손상+모르는 칸": { corrupt: "parse", note: "x" },
    "빈 객체": {},
    배열: [good],
  };
  for (const [name, v] of Object.entries(ambiguous)) {
    const c = classifyJournalRead(v);
    assert.notEqual(c.kind, "absent", name);
    assert.notEqual(c.kind, "journal", name);
    // planRecovery에서도 예외 없이 needs-check, 설정 읽기·경로 조회 0
    let settingsReads = 0;
    const settings = { read: async () => (settingsReads++, { value: {} }) };
    const probe = fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } });
    const r = await planRecovery({ settings, journal: { read: async () => v }, probe, p });
    assert.deepEqual([r.state, r.reason, r.ops], ["failed", "needs-check", []], name);
    assert.equal(settingsReads, 0, name);
    assert.equal(probe.calls.length, 0, name);
  }
  // 정상 진행 두 가지는 그대로
  const fs = memFs({ [SETTINGS]: JSON.stringify({ gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS }) });
  const st = createSettingsStore({ file: SETTINGS, fs, p });
  assert.deepEqual(await planRecovery({ settings: st, journal: { read: async () => null }, probe: fakeProbe({}), p }), { state: "idle", ops: [] });
  assert.deepEqual(await planRecovery({ settings: st, journal: { read: async () => ({ journal: good }) }, probe: fakeProbe({ [OLD_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 } }), p }), { state: "idle", ops: [], committed: false });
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
