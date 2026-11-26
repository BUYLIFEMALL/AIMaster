// ENGINE-STARTUP-RECOVERY-P4 — 기동 복구 판정 시험(실제 dispatcher + planRecovery + 메모리 persist 주입, 실제 OS·포트·파일·엔진 0)
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createMoveJournal } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { planRecovery } from "../src/observe.mjs";
import { createRecoveryDispatcher } from "../src/dispatch.mjs";
import { createEngineSettings, bootSettings } from "../src/engineSettings.mjs";
import { BOOT_HOLD_MESSAGE, BOOT_HOLD_STAGE, classifyBootRecovery, runBootRecovery } from "../src/bootRecovery.mjs";
import { SCOPED_SITE_ORIGINS } from "../src/security.mjs";
import { claimFailureLines, createInitGuard, createStartupOwner, STARTING_MESSAGE } from "../src/startup.mjs";
import { resolveStartupProductRead } from "../src/startupProductRead.mjs";
import { readStartupBoundary } from "../src/startupReadBoundary.mjs";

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
const OTHER_STEPS = [{ kind: "image", method: "rename", from: "F:\\A\\ImageModels", to: "F:\\B\\ImageModels", fromId: "9:9" }];
const err = (code) => Object.assign(new Error(code), { code });

function memFs(initial = {}) {
  const files = new Map(Object.entries(initial));
  const fs = {
    files,
    onRead: null,
    async readFile(f) {
      if (fs.onRead) fs.onRead(f);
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
  return fs;
}

function world(dirs) {
  const calls = [];
  const fail = { at: null };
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
    realpath: async (d) => d,
    marker: async (d, jobId) => dirs[d]?.marker === jobId,
    complete: async (d, jobId) => dirs[d]?.complete === jobId,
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

/** 기동 복구 주입 묶음 — 설정·기록·세계를 메모리로, 실제 dispatcher·planRecovery 그대로 */
async function rig({ settings, upTo, dirs }) {
  const fs = memFs({ [SETTINGS]: JSON.stringify(settings) });
  const eng = createEngineSettings({ file: SETTINGS, fs, p });
  const journal = createMoveJournal({ file: JOURNAL, fs, p });
  await journal.start({ jobId: "job1", genBefore: 7, steps: STEPS, ops: OPS });
  for (let i = 0; i <= upTo; i++) {
    await journal.intent(i, OPS[i].op, OPS[i].kind);
    if (i < upTo) await journal.done(i);
  }
  const w = world(dirs);
  const settingsReader = { read: () => eng.store.read() };
  const plan = () => planRecovery({ settings: settingsReader, journal, probe: w.probe, p });
  const recovery = createRecoveryDispatcher({ plan, fx: w.fx, journal });
  return { fs, eng, journal, w, recovery };
}
const EXPLICIT = { gen: 7, lastJob: "old", imageDir: OLD_IMG, modelsDir: MUS, tier: "xl", keep: 1 };
const MID_DIRS = () => ({ [NEW_IMG]: { dev: 5, ino: 11 }, [MUS]: { dev: 7, ino: 22 }, [NEW_MUS]: { dev: 9, ino: 1, marker: "job1", complete: "job1" } });
const OPTS = [{ id: "turbo", supported: true }, { id: "xl", supported: true }];
const DEF = { id: "turbo" };

test("주입 없음 — 기존 기동 그대로 열림", async () => {
  assert.deepEqual({ ...(await runBootRecovery()) }, { open: true, detail: "not-injected", injected: false });
  assert.deepEqual({ ...(await runBootRecovery({ recovery: null })) }, { open: true, detail: "not-injected", injected: false });
});

test("명시 경로 정상 — 실제 dispatcher가 되돌리고 정리 확인(settled)되면 열림, 그 뒤 최신 설정으로 경로·음질 적용", async () => {
  const r = await rig({ settings: EXPLICIT, upTo: 2, dirs: MID_DIRS() });
  const g = await runBootRecovery({ recovery: r.recovery });
  assert.deepEqual({ ...g }, { open: true, detail: "settled", injected: true });
  assert.deepEqual(r.w.calls, [`remove-marked ${NEW_MUS}`, `rename ${NEW_IMG} -> ${OLD_IMG}`]);
  assert.equal(await r.journal.read(), null); // 기록 정리됨
  // 열린 뒤에만 최신 설정을 다시 읽어 적용(main과 같은 순서)
  const boot = bootSettings(await r.eng.status(), { dataDir: DIR, options: OPTS, defaultProfile: DEF });
  assert.deepEqual([boot.heavyDir, boot.custom, boot.profile.id, boot.imageDir, boot.settleImage], [MUS, true, "xl", OLD_IMG, true]);
});

test("기본 경로 증거 부족(설정에 경로 칸 없음) — 보류·할 일 0·기록 보존", async () => {
  const r = await rig({ settings: { gen: 7, lastJob: "old", tier: "xl" }, upTo: 2, dirs: MID_DIRS() });
  const g = await runBootRecovery({ recovery: r.recovery });
  assert.deepEqual({ ...g }, { open: false, detail: "settings-path-unknown", injected: true });
  assert.deepEqual(r.w.calls, []);
  assert.notEqual(await r.journal.read(), null);
});

test("정리 실패 — 첫 동작 실패면 보류(op-failed), 기록 보존", async () => {
  const r = await rig({ settings: EXPLICIT, upTo: 2, dirs: MID_DIRS() });
  r.w.fail.at = 1;
  const g = await runBootRecovery({ recovery: r.recovery });
  assert.deepEqual([g.open, g.detail], [false, "op-failed"]);
  assert.notEqual(await r.journal.read(), null);
});

test("교체 — 계획 뒤 기록이 다른 작업으로 바뀌면 보류(journal-changed)·동작 0·대체 기록 보존", async () => {
  const r = await rig({ settings: EXPLICIT, upTo: 2, dirs: MID_DIRS() });
  const other = JSON.stringify({ jobId: "job2", genBefore: 7, steps: OTHER_STEPS, ops: rootMoveOps({ ok: true, noop: false, steps: OTHER_STEPS }), intents: [] }, null, 2);
  let journalReads = 0;
  r.fs.onRead = (f) => {
    if (f !== JOURNAL) return;
    journalReads += 1;
    if (journalReads === 3) r.fs.files.set(JOURNAL, other); // dispatcher 선행 읽기 → planRecovery 읽기 → 이 직전에 교체
  };
  const g = await runBootRecovery({ recovery: r.recovery });
  assert.equal(g.open, false);
  assert.equal(r.w.calls.length, 0);
  assert.equal(r.fs.files.get(JOURNAL), other);
});

test("재진입 — 같은 dispatcher가 실행 중이면 두 번째는 busy로 보류", async () => {
  const r = await rig({ settings: EXPLICIT, upTo: 2, dirs: MID_DIRS() });
  const [a, b] = await Promise.all([runBootRecovery({ recovery: r.recovery }), runBootRecovery({ recovery: r.recovery })]);
  assert.deepEqual([a.open, b.open, b.detail], [true, false, "busy"]);
});

test("결과 판정 — 정확히 idle·settled(평범한 값)만 열림, 그 밖·getter·예외는 보류, detail은 안전한 코드만", async () => {
  assert.equal(classifyBootRecovery({ state: "idle", settled: true, done: 0, total: 0 }).open, true);
  for (const [r, d] of [
    [{ state: "idle" }, "not-settled"],
    [{ state: "idle", settled: "true" }, "not-settled"],
    [{ state: "recovering", done: 1, total: 2 }, "recovering"],
    [{ state: "busy" }, "busy"],
    [{ state: "failed", reason: "needs-check", detail: "identity-alias" }, "identity-alias"],
    [{ state: "failed", detail: "C:\\Users\\secret path" }, "failed"],
    [{ state: "failed", detail: "x".repeat(80) }, "failed"],
    [{ state: "weird" }, "recovery-unknown"],
    [null, "recovery-unknown"],
    [[], "recovery-unknown"],
    ["idle", "recovery-unknown"],
  ]) assert.deepEqual([classifyBootRecovery(r).open, classifyBootRecovery(r).detail], [false, d], JSON.stringify(r));
  const getterState = { get state() {
    return "idle";
  }, settled: true };
  assert.deepEqual([classifyBootRecovery(getterState).open, classifyBootRecovery(getterState).detail], [false, "recovery-unknown"]);
  const throwing = new Proxy({}, { getOwnPropertyDescriptor() {
    throw new Error("C:\\secret");
  } });
  assert.equal(classifyBootRecovery(throwing).open, false);
  // 실행기 모양 오류·예외(원문 비공개)
  assert.deepEqual([(await runBootRecovery({ recovery: {} })).detail, (await runBootRecovery({ recovery: { run: 1 } })).detail], ["recovery-invalid", "recovery-invalid"]);
  const boom = await runBootRecovery({ recovery: { run: async () => Promise.reject(new Error("D:\\private\\path")) } });
  assert.deepEqual([boom.open, boom.detail], [false, "recovery-error"]);
  assert.ok(!/[A-Za-z]:\\/.test(BOOT_HOLD_MESSAGE) && !/[A-Za-z]:\\/.test(BOOT_HOLD_STAGE));
  assert.ok(Object.isFrozen(boom));
});

test("main.mjs 게이트 순서 — 보관함 초기화 뒤·설정 재조회·그림 정리·대기열·활성 앞에서 판정, 보류면 경로 쓰기 0, 실제 복구 미연결", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/main.mjs", import.meta.url)), "utf8");
  const at = (s, from = 0) => {
    const i = src.indexOf(s, from);
    assert.ok(i >= 0, `없음: ${s}`);
    return i;
  };
  const gate = at("const bootGate = await runBootRecovery({ recovery: bootRecovery });");
  assert.ok(at("initGuard.install()") < gate && at("await library.init();") < gate);
  for (const s of ["const boot = bootSettings(bootGate.open ? await engineSettings.status()", "await settleImageDir({", "const queue = createQueue({", "owner.activate(gateway.listeners(\"request\")[0])"]) assert.ok(gate < at(s), s);
  // (moveModels 등 함수 정의는 소스상 위에 있어도 활성 뒤에만 불린다 — 아래에서 함수마다 보류 확인이 동작보다 앞인지 본다)
  // 실제 복구 어댑터·환경 스위치 미연결
  assert.match(src, /const bootRecovery = undefined;/);
  assert.doesNotMatch(src, /process\.env\.FMS_[A-Z_]*RECOVER/);
  // 보류 확인 위치(각 함수 첫 줄 근처, 동작보다 앞)
  const guardBefore = (fnStart, action) => {
    const f = at(fnStart);
    assert.ok(at("bootHeld()", f) < at(action, f), `${fnStart} → ${action}`);
  };
  guardBefore("async function moveModels(", "await mkdir(to, { recursive: true });");
  guardBefore("async function removeStorageItem(", "await removeBestEffort(p)");
  guardBefore("const moveImageModels = async (target, mode) => {", "return moveImageModelsNow(target, mode);");
  guardBefore("async function setQuality(", "await saveEngineSettings({ tier: opt.id });");
  guardBefore("removeEngine: async (id) => {", "await removePyEngine(heavyDir, e);");
  guardBefore("const queue = createQueue({", "if (!sharedTurn(job, scopedQueue)) return false;");
  assert.match(src, /canRun: \(job\) => !bootHeld\(\) && sharedTurn\(job, queue\)/);
  // 음악 시작 보류·상태 고정 문구·경로 비공개
  const tail = at("// ▼ 기동 마무리 구간");
  assert.ok(at("if (bootHeld()) {", tail) < at("} else if (!device.supported) {", tail) && at("} else if (!device.supported) {", tail) < at("await ensureTools(", tail));
  assert.match(src, /modelsDir: bootHeld\(\) \? "" : heavyDir/);
  assert.match(src, /state\.stage = BOOT_HOLD_STAGE;\n\s+state\.error = BOOT_HOLD_MESSAGE;/);
  // 보류면 최신 설정을 읽지 않고 기본 판정(그림 정리 0)
  assert.match(src, /bootGate\.open \? await engineSettings\.status\(\) : \{ ok: false, why: `recovery-\$\{bootGate\.detail\}` \}/);
  // Master msg_8a371911d05f: 보류면 정상 핸들러를 켜지 않고(시작 리스너 유지) 연결 코드도 보이지 않음
  assert.match(src, /if \(bootGate\.open\) owner\.activate\(gateway\.listeners\("request"\)\[0\]\);/);
  assert.equal(src.split("owner.activate(").length - 1, 1);
  assert.match(src, /gatewayOpen = bootGate\.open;\nif \(gatewayOpen && pendingPairCode\) showPairCode\(pendingPairCode\);/);
});

test("보류 상태 HTTP 경계 — 시작 리스너만: 상태는 고정 문구·ready false, OPTIONS 204, 연결·보관함·쓰기 요청 503(경로·예외 원문 0)", async () => {
  const { EventEmitter } = await import("node:events");
  const { createStartupOwner, STARTING_MESSAGE } = await import("../src/startup.mjs");
  let server;
  const createServer = (listener) => {
    server = new EventEmitter();
    server.listener = listener;
    server.listen = () => process.nextTick(() => server.emit("listening"));
    server.close = (cb) => cb?.();
    return server;
  };
  // main과 같은 보류 상태(고정 문구)
  const state = { ready: false, stage: BOOT_HOLD_STAGE, mode: "gpu", device: "cuda", note: "", error: BOOT_HOLD_MESSAGE };
  const owner = createStartupOwner({ port: 47821, version: "x", getState: () => ({ ...state }), createServer });
  await owner.claim(); // 보류면 activate를 부르지 않는다
  const call = (method, url, origin = "http://localhost:3000") =>
    new Promise((resolve) => {
      const res = { status: 0, body: "" };
      server.listener({ method, url, headers: { origin } }, {
        writeHead(st) {
          res.status = st;
        },
        end(b) {
          res.body = b ?? "";
          resolve(res);
        },
      });
    });
  const st = await call("GET", "/status");
  const body = JSON.parse(st.body);
  assert.deepEqual([st.status, body.ready, body.stage, body.error], [200, false, BOOT_HOLD_STAGE, BOOT_HOLD_MESSAGE]);
  assert.ok(!/[A-Za-z]:\\/.test(st.body)); // 경로 없음
  assert.equal((await call("OPTIONS", "/pair")).status, 204);
  for (const [m, u] of [["POST", "/pair"], ["GET", "/library"], ["POST", "/library/art"], ["POST", "/queue"], ["POST", "/storage/move"], ["POST", "/storage/remove"], ["POST", "/image-models/folder"], ["POST", "/quality"], ["DELETE", "/engines/x"]]) {
    const r = await call(m, u);
    assert.deepEqual([r.status, JSON.parse(r.body).error], [503, STARTING_MESSAGE], `${m} ${u}`);
  }
  assert.equal(owner.active, false);
});

// ── P4-HOLD(Master msg_7a47ba307943) — main.mjs의 실제 구간 코드를 그대로 실행해 호출 수·상태 확인 ──
const MAIN_SRC = readFileSync(fileURLToPath(new URL("../src/main.mjs", import.meta.url)), "utf8");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const segment = (name) => {
  const a = MAIN_SRC.indexOf(`// ▼ ${name}`);
  const b = MAIN_SRC.indexOf(`// ▲ ${name}`);
  assert.ok(a >= 0 && b > a, `구간 없음: ${name}`);
  return MAIN_SRC.slice(a, b);
};

const ENTRY_PARENT = "D:\\synthetic\\Anchor";
const ENTRY_DIR = p.join(ENTRY_PARENT, "FreeMusicEngine");
const ENTRY_PARENT_ID = "11:99";
const ENTRY_DIR_ID = "11:100";
const ENTRY_SETTINGS_ID = "11:101";
const ENTRY_CONFIG = Object.freeze({
  exePath: "D:\\synthetic\\resources\\engine\\bin\\fms-owner.exe",
  startupExecutableSha256: "3731e058284844cffca128bc444ea2ba8c1520df20495d5f8f02a38ccc939575",
});
const ENTRY_HOLD_STAGE = "기동 상태 확인 필요";
const ENTRY_HOLD_MESSAGE = "엔진 데이터 폴더의 초기화 조건을 확인할 때까지 시작을 보류합니다.";

function entryProbe(outcome, trace, beforeReply) {
  const noFolder = outcome === "data-dir-absent";
  const hasSettings = ["existing-settings", "corrupt-settings"].includes(outcome);
  const setting = { name: "engine-settings.json", kind: "file", id: ENTRY_SETTINGS_ID, plain: true };
  return {
    async lookup(parentId, name) {
      trace.push("lookup");
      assert.deepEqual({ parentId, name }, { parentId: ENTRY_PARENT_ID, name: "FreeMusicEngine" });
      if (beforeReply) await beforeReply("lookup");
      if (outcome === "unsupported") {
        throw Object.assign(new Error("D:\\synthetic\\private-path"), { code: "UNSUPPORTED_VOLUME" });
      }
      return {
        parentId, name, parentKind: "directory", parentPlain: true, supported: true, direct: true,
        complete: true, kind: noFolder ? "absent" : "directory", childId: noFolder ? null : ENTRY_DIR_ID,
        childPlain: noFolder ? null : true,
      };
    },
    async list(dirId) {
      trace.push("list");
      assert.equal(dirId, ENTRY_DIR_ID);
      if (beforeReply) await beforeReply("list");
      return { dirId, kind: "directory", plain: true, complete: true, entries: hasSettings ? [setting] : [] };
    },
    async read(dirId, name, limit) {
      trace.push("settings-proof");
      assert.deepEqual([dirId, name, limit], [ENTRY_DIR_ID, setting.name, 65536]);
      if (beforeReply) await beforeReply("settings-proof");
      return {
        dirId, entryId: setting.id, openedId: setting.id, finalId: setting.id, kind: "file",
        plain: true, linkCount: 1, eof: true,
        bytes: Buffer.from(outcome === "corrupt-settings" ? "{" : '{"gen":4,"private":"fixture-placeholder"}'),
      };
    },
  };
}

async function runEntry({
  startupReadConfig, outcome, claimCode, dataDir = ENTRY_DIR,
  beforeProbeReply, afterListening, afterObservation, beforeParentReply,
} = {}) {
  const trace = [];
  const logs = [];
  const observed = [];
  const state = { ready: false, stage: "시작 중", error: "" };
  const stopped = Symbol("expected process exit");
  const proc = Object.assign(new EventEmitter(), {
    exit(code) {
      trace.push(["exit", code]);
      throw stopped;
    },
  });
  const server = new EventEmitter();
  server.listening = false;
  let listener, owner;
  server.listen = () => {
    trace.push("claim");
    server.listening = !claimCode;
    server.emit(claimCode ? "error" : "listening", claimCode ? err(claimCode) : undefined);
    if (!claimCode) afterListening?.({ owner, server });
  };
  server.close = (done) => { server.listening = false; trace.push("close"); done(); };
  const deps = {
    startupReadConfig, dataDir, path, process: proc, state, SCOPED_SITE_ORIGINS,
    VERSION: "fixture", GATEWAY_PORT: 47821, claimFailureLines, resolveStartupProductRead,
    logLine: (line) => logs.push(line),
    createStartupOwner(options) {
      owner = createStartupOwner({ ...options, createServer(fn) { listener = fn; return server; } });
      const activate = owner.activate;
      const release = owner.release;
      owner.activate = (handler) => { trace.push("activate"); return activate(handler); };
      owner.release = () => { trace.push("release"); return release(); };
      return owner;
    },
    createInitGuard(options) {
      const guard = createInitGuard({ ...options, proc });
      return {
        install() { trace.push("guard-install"); guard.install(); },
        uninstall() { trace.push("guard-uninstall"); guard.uninstall(); },
      };
    },
    async fsLstat(file, options) {
      assert.deepEqual([file, options], [ENTRY_PARENT, { bigint: true }]);
      if (beforeParentReply) await beforeParentReply({ operation: "lstat", owner, server });
      return { dev: 11n, ino: 99n, isDirectory: () => true, isSymbolicLink: () => false };
    },
    async fsRealpath(file) {
      assert.equal(file, ENTRY_PARENT);
      if (beforeParentReply) await beforeParentReply({ operation: "realpath", owner, server });
      return file;
    },
    createStartupOwnerReadAdapter(opts) {
      trace.push("adapter");
      assert.deepEqual(opts, { ...ENTRY_CONFIG, parent: ENTRY_PARENT, parentId: ENTRY_PARENT_ID });
      if (outcome === "adapter-throws") throw new Error("D:\\synthetic\\private-path");
      const beforeRead = beforeProbeReply
        ? (operation) => beforeProbeReply({ operation, owner, server, trace, observed, state })
        : undefined;
      return entryProbe(outcome, trace, beforeRead);
    },
    async readStartupBoundary(input) {
      trace.push("read-boundary");
      if (outcome === "read-throws") throw new Error("D:\\synthetic\\private-path");
      const result = await readStartupBoundary(input);
      observed.push(result);
      if (afterObservation) await afterObservation({ owner, server, result, probe: input.probe, trace });
      return result;
    },
    tokensFile: p.join(dataDir, "paired.json"),
    async mkdir() { trace.push("mkdir"); },
    async readFile() { trace.push("tokens-read"); return '{"tokens":[]}'; },
    async writeFile() { trace.push("write"); },
    createScopedTokens() {
      trace.push("scoped-create");
      return { async load() { trace.push("scoped-load"); } };
    },
    newToken() { trace.push("token"); return "fixture"; },
    createLibrary() {
      trace.push("library-create");
      return { async init() { trace.push("library-init"); } };
    },
  };
  if (beforeProbeReply || afterListening || afterObservation) {
    // These doubles make a caught attempt to enter any later stage visible.
    for (const name of ["runBootRecovery", "saveEngineSettings", "createQueue", "ensureTools", "spawn", "spawnSync", "createWriteStream"]) {
      deps[name] = () => {
        trace.push(name);
        throw new Error("unexpected synthetic startup effect");
      };
    }
  }
  const mainEntry = MAIN_SRC.slice(MAIN_SRC.indexOf("// ▼ 첫 초기화 진입 구간"));
  assert.ok(mainEntry.startsWith(segment("첫 초기화 진입 구간")));
  // Selected cases execute the entire remaining source. Legacy exercises its real first initializers.
  const code = startupReadConfig === undefined
    ? mainEntry.slice(0, mainEntry.indexOf("const queueSourceDir")) + "\n}"
    : mainEntry;
  const names = Object.keys(deps);
  const run = new AsyncFunction(...names, code);
  try {
    await run(...names.map((name) => deps[name]));
  } catch (error) {
    if (error !== stopped) throw error;
  }

  return {
    trace, logs, observed, state, owner, proc,
    emitConnectionError(error) { server.emit("error", error); },
    request(method, url, origin) {
      let status, headers, body;
      listener({ method, url, headers: { origin } }, {
        writeHead(code, responseHeaders) { status = code; headers = responseHeaders; },
        end(value) { body = value; },
      });
      return { status, headers, body };
    },
  };
}

test("명시적 검수 모드가 없으면 기존 폴더·토큰·보관함 순서를 보존한다", async () => {
  assert.match(MAIN_SRC, /const startupReadConfig = selectStartupProductRead\(/);
  const r = await runEntry();
  assert.deepEqual(r.trace, ["claim", "guard-install", "mkdir", "tokens-read", "scoped-create", "scoped-load", "token", "library-create", "library-init"]);
  assert.deepEqual(r.state, { ready: false, stage: "시작 중", error: "" });
  assert.deepEqual(r.observed, []);
});

test("기본 미주입에서는 늦은 연결 오류의 기존 문구와 초기화 순서를 보존한다", async () => {
  const r = await runEntry();
  r.emitConnectionError(new Error("fixture connection diagnostic"));
  assert.deepEqual(r.logs, ["⚠ 연결 문 오류: fixture connection diagnostic"]);
  assert.deepEqual(r.trace, ["claim", "guard-install", "mkdir", "tokens-read", "scoped-create", "scoped-load", "token", "library-create", "library-init"]);
  assert.deepEqual(r.state, { ready: false, stage: "시작 중", error: "" });
});

test("합성 보류의 늦은 연결 오류에서 원문이 로그와 상태 응답에 남지 않는다", async () => {
  const marker = "fixture-private-connection";
  for (const startupReadConfig of [ENTRY_CONFIG, null]) {
    const r = await runEntry({ startupReadConfig, outcome: "existing-settings" });
    const before = [...r.trace];
    r.emitConnectionError(new Error(marker));
    assert.deepEqual(r.logs, ["⚠ 연결 문 오류가 발생했습니다."]);
    const origin = SCOPED_SITE_ORIGINS[0];
    const status = r.request("GET", "/status", origin);
    assert.equal(status.status, 200);
    assert.deepEqual(JSON.parse(status.body), {
      name: "AI 무료음악 자동화 엔진", version: "fixture", ready: false, stage: ENTRY_HOLD_STAGE, error: ENTRY_HOLD_MESSAGE,
    });
    assert.doesNotMatch(JSON.stringify({ logs: r.logs, status }), new RegExp(marker));
    assert.equal(r.request("OPTIONS", "/pair", origin).status, 204);
    assert.equal(r.request("POST", "/pair", origin).status, 503);
    assert.deepEqual(r.trace, before);
    assert.equal(r.owner.claimed, true);
    assert.equal(r.owner.active, false);
  }
});

test("합성 보류의 연결 오류 처리에서 message getter에 접근하지 않는다", async () => {
  const r = await runEntry({ startupReadConfig: ENTRY_CONFIG, outcome: "unsupported" });
  const before = [...r.trace];
  let reads = 0;
  r.emitConnectionError({
    get message() {
      reads++;
      throw new Error("fixture-private-getter");
    },
  });
  assert.equal(reads, 0);
  assert.deepEqual(r.logs, ["⚠ 연결 문 오류가 발생했습니다."]);
  assert.deepEqual(r.trace, before);
  assert.deepEqual(r.state, { ready: false, stage: ENTRY_HOLD_STAGE, error: ENTRY_HOLD_MESSAGE });
  assert.equal(r.owner.claimed, true);
  assert.equal(r.owner.active, false);
});

function assertSelectedReadHeld(r) {
  assert.equal(r.owner.active, false);
  assert.deepEqual(r.state, { ready: false, stage: ENTRY_HOLD_STAGE, error: ENTRY_HOLD_MESSAGE });
  assert.equal(r.owner.server.listenerCount("listening"), 0);
  assert.equal(r.owner.server.listenerCount("close"), 0);
  assert.equal(r.owner.server.listenerCount("error"), 1);
  assert.equal(r.proc.listenerCount("uncaughtException"), 0);
  assert.equal(r.proc.listenerCount("unhandledRejection"), 0);

  // A captured listener can verify the response format after a simulated
  // close even though the closed transport could not accept a new request.
  const origin = SCOPED_SITE_ORIGINS[0];
  const status = r.request("GET", "/status", origin);
  assert.equal(status.status, 200);
  assert.deepEqual(JSON.parse(status.body), {
    name: "AI 무료음악 자동화 엔진", version: "fixture", ready: false, stage: ENTRY_HOLD_STAGE, error: ENTRY_HOLD_MESSAGE,
  });
  const denied = r.request("POST", "/queue", origin);
  assert.deepEqual([denied.status, JSON.parse(denied.body).error], [503, STARTING_MESSAGE]);
}

const READ_ENTRY = ["claim", "guard-install", "adapter", "read-boundary"];
const COMPLETE_READ = ["lookup", "list", "settings-proof", "list", "settings-proof", "lookup"];
const PRIVATE_CONNECTION_ERROR = "fixture-private-pending-read-connection";
const SAFE_CONNECTION_LOG = "⚠ 연결 문 오류가 발생했습니다.";

test("선택 읽기 대기 중 연결 권위가 사라지면 해당 응답과 후속 대역 호출을 차단한다", async (t) => {
  const reportError = ({ server }) => server.emit("error", new Error(PRIVATE_CONNECTION_ERROR));
  const reportClose = ({ server }) => server.emit("close");
  const release = ({ owner }) => owner.release();
  const reClaim = async ({ owner }) => {
    await owner.release();
    await owner.claim();
  };
  for (const [name, call, interrupt, actions, claimed, logs, reject] of [
    ["첫 조회 중 error", 0, reportError, [], true, [SAFE_CONNECTION_LOG]],
    ["첫 목록 중 close", 1, reportClose, [], true, []],
    ["첫 설정 응답 중 release", 2, release, ["release", "close"], false, []],
    ["둘째 설정 응답 중 close", 4, reportClose, [], true, []],
    ["둘째 설정 응답 중 해제 후 새 listening", 4, reClaim, ["release", "close", "claim"], true, []],
    ["최종 조회 중 새 listening", 5, ({ server }) => server.emit("listening"), [], true, []],
    ["둘째 설정 응답 중 error와 응답 거절", 4, reportError, [], true, [SAFE_CONNECTION_LOG], true],
    ["연결 유지 중 첫 설정 응답 거절", 2, undefined, [], true, [], true],
    ["정상인 둘째 설정 응답", 4, undefined, [], true, []],
  ]) {
    await t.test(name, async () => {
      const paused = Promise.withResolvers();
      const resume = Promise.withResolvers();
      let calls = 0;
      const prefix = [...READ_ENTRY, ...COMPLETE_READ.slice(0, call + 1)];
      const pending = runEntry({
        startupReadConfig: ENTRY_CONFIG,
        outcome: "existing-settings",
        async beforeProbeReply(atRead) {
          if (calls++ !== call) return;
          paused.resolve(atRead);
          await resume.promise;
          if (reject) throw new Error(PRIVATE_CONNECTION_ERROR);
        },
      });
      try {
        const atRead = await Promise.race([
          paused.promise,
          pending.then(() => { throw new Error("read finished before the fixture reached its barrier"); }),
        ]);
        assert.equal(atRead.owner.server, atRead.server);
        assert.equal(atRead.owner.claimed, true);
        assert.equal(atRead.operation, COMPLETE_READ[call]);
        assert.equal(atRead.state.ready, false);
        assert.deepEqual(atRead.trace, prefix);
        assert.deepEqual(atRead.observed, []);
        if (interrupt) await interrupt(atRead);
        assert.equal(atRead.owner.claimed, claimed);
        assert.deepEqual(atRead.observed, []);
        assert.deepEqual(atRead.trace, [...prefix, ...actions]);
      } finally {
        resume.resolve();
      }
      const r = await pending;
      const completed = !interrupt && !reject;
      assert.deepEqual(r.trace, [
        ...prefix, ...actions, ...(completed ? COMPLETE_READ.slice(call + 1) : []), "guard-uninstall",
      ]);
      assert.equal(calls, completed ? COMPLETE_READ.length : call + 1);
      assert.equal(r.owner.claimed, claimed);
      assert.deepEqual(r.logs, logs);
      assert.equal(r.observed.length, 1);
      if (completed) {
        assert.deepEqual(r.observed[0], {
          state: "observed", kind: "existing-settings", dirId: ENTRY_DIR_ID,
          settings: { fileId: ENTRY_SETTINGS_ID, gen: 4, value: { gen: 4, private: "fixture-placeholder" } },
        });
      } else {
        assert.equal(r.observed[0].state, "failed");
        assert.equal(r.observed[0].reason, "needs-check");
        assert.doesNotMatch(JSON.stringify(r.observed), /fixture-private|fixture-placeholder/);
      }
      assertSelectedReadHeld(r);
    });
  }
});

test("선택 읽기 대기 중 close 통지 전 수신 중단을 관측하면 같은 회차를 폐기한다", async (t) => {
  for (const notifyLater of [false, true]) {
    await t.test(notifyLater ? "늦은 close 통지" : "close 통지 없음", async (t) => {
      const paused = Promise.withResolvers();
      const resume = Promise.withResolvers();
      const prefix = [...READ_ENTRY, ...COMPLETE_READ.slice(0, 3)];
      let atCompletion;
      let reopened;
      let closeEvents = 0;
      const pending = runEntry({
        startupReadConfig: ENTRY_CONFIG,
        outcome: "existing-settings",
        async beforeProbeReply(atRead) {
          if (atRead.operation !== "settings-proof" || atCompletion) return;
          paused.resolve(atRead);
          await resume.promise;
        },
        async afterObservation({ owner, server, result, probe, trace }) {
          atCompletion = { claimed: owner.claimed, listening: server.listening, result, trace: [...trace] };
          if (notifyLater) {
            closeEvents++;
            server.emit("close");
          }
          // Reporting true again cannot revive the authority of this claim.
          server.listening = true;
          reopened = await probe.lookup(ENTRY_PARENT_ID, "FreeMusicEngine").then(
            () => "accepted",
            (error) => error.message,
          );
        },
      });
      try {
        const { owner, server, trace, observed } = await Promise.race([
          paused.promise,
          pending.then(() => { throw new Error("read finished before the fixture reached its barrier"); }),
        ]);
        assert.equal(owner.server, server);
        assert.equal(owner.claimed, true);
        assert.equal(server.listening, true);
        assert.deepEqual(trace, prefix);
        assert.deepEqual(observed, []);
        // Node can stop accepting new connections before it emits close.
        server.listening = false;
        assert.equal(owner.claimed, true);
        assert.equal(closeEvents, 0);
      } finally {
        resume.resolve();
      }
      const r = await pending;
      t.diagnostic(`additional calls before observation ended: ${atCompletion.trace.length - prefix.length}`);
      assert.deepEqual(atCompletion, {
        claimed: true, listening: false,
        result: { state: "failed", reason: "needs-check", detail: "settings-read-unknown" },
        trace: prefix,
      });
      assert.equal(closeEvents, notifyLater ? 1 : 0);
      assert.equal(reopened, "startup-read-authority-lost");
      assert.equal(r.owner.claimed, true);
      assert.equal(r.owner.server.listening, true);
      assert.deepEqual(r.trace, [...prefix, "guard-uninstall"]);
      assert.deepEqual(r.logs, []);
      assertSelectedReadHeld(r);
    });
  }
});

test("선택 읽기 대기 중 감시는 claim 직후 이벤트도 읽기 전에 차단한다", async (t) => {
  for (const event of ["error", "close", "listening"]) {
    await t.test(event, async () => {
      const r = await runEntry({
        startupReadConfig: ENTRY_CONFIG,
        outcome: "existing-settings",
        afterListening({ server }) {
          server.emit(event, event === "error" ? new Error(PRIVATE_CONNECTION_ERROR) : undefined);
        },
      });
      assert.deepEqual(r.trace, ["claim", "guard-install", "guard-uninstall"]);
      assert.deepEqual(r.observed, []);
      assert.deepEqual(r.logs, event === "error" ? [SAFE_CONNECTION_LOG] : []);
      assertSelectedReadHeld(r);
    });
  }
  await t.test("부모 정체성 응답 중 close", async () => {
    const metadata = [];
    const r = await runEntry({
      startupReadConfig: ENTRY_CONFIG,
      beforeParentReply({ operation, server }) {
        metadata.push(operation);
        server.emit("close");
      },
    });
    assert.deepEqual(metadata, ["lstat"]);
    assert.deepEqual(r.trace, ["claim", "guard-install", "guard-uninstall"]);
    assert.deepEqual(r.observed, []);
    assertSelectedReadHeld(r);
  });
});

test("선택 읽기 대기 중 최종 판정이 끝난 뒤에도 처음 연결 권위를 다시 확인한다", async () => {
  let authorityChecks = 0;
  const r = await runEntry({
    startupReadConfig: ENTRY_CONFIG,
    outcome: "existing-settings",
    afterObservation({ owner, server, result }) {
      assert.equal(result.kind, "existing-settings");
      const claimed = Object.getOwnPropertyDescriptor(owner, "claimed");
      Object.defineProperty(owner, "claimed", {
        get() {
          authorityChecks++;
          return claimed.get.call(owner);
        },
      });
      server.emit("close");
    },
  });
  assert.equal(authorityChecks, 1);
  assert.deepEqual(r.trace, [...READ_ENTRY, ...COMPLETE_READ, "guard-uninstall"]);
  assertSelectedReadHeld(r);

  const before = [...r.trace];
  r.owner.server.emit("close");
  r.owner.server.emit("listening");
  r.emitConnectionError(new Error(PRIVATE_CONNECTION_ERROR));
  assert.deepEqual(r.trace, before);
  assert.deepEqual(r.logs, [SAFE_CONNECTION_LOG]);
  assertSelectedReadHeld(r);
});

test("선택 읽기 대기 중 사용한 대역도 범위가 끝난 뒤에는 다시 호출할 수 없다", async () => {
  let probe;
  const r = await runEntry({
    startupReadConfig: ENTRY_CONFIG,
    outcome: "existing-settings",
    afterObservation(observation) { probe = observation.probe; },
  });
  assert.equal(r.observed[0].kind, "existing-settings");
  assert.equal(r.owner.claimed, true);
  assert.deepEqual(r.trace, [...READ_ENTRY, ...COMPLETE_READ, "guard-uninstall"]);
  await assert.rejects(probe.lookup(ENTRY_PARENT_ID, "FreeMusicEngine"), { message: "startup-read-authority-lost" });
  assert.deepEqual(r.trace, [...READ_ENTRY, ...COMPLETE_READ, "guard-uninstall"]);
  assertSelectedReadHeld(r);
});

test("포트 확보 실패면 주입 여부와 무관하게 읽기와 초기화에 진입하지 않는다", async () => {
  for (const startupReadConfig of [undefined, ENTRY_CONFIG]) {
    for (const claimCode of ["EADDRINUSE", "EACCES"]) {
      const r = await runEntry({ startupReadConfig, claimCode });
      assert.deepEqual(r.trace, ["claim", ["exit", 1]]);
      assert.equal(r.owner.claimed, false);
      assert.deepEqual(r.logs, claimFailureLines(err(claimCode), 47821));
      assert.deepEqual(r.observed, []);
      assert.deepEqual(r.owner.server.eventNames(), []);
    }
  }
});

for (const [outcome, readTrace] of [
  ["existing-settings", ["lookup", "list", "settings-proof", "list", "settings-proof", "lookup"]],
  ["corrupt-settings", ["lookup", "list", "settings-proof"]],
  ["settings-absent", ["lookup", "list", "list", "lookup"]],
  ["data-dir-absent", ["lookup", "lookup"]],
  ["unsupported", ["lookup"]],
  ["adapter-throws", []],
  ["read-throws", []],
]) {
  test(`선택된 첫 초기화 읽기 결과는 모두 기존 리스너에서 보류 (${outcome})`, async () => {
    const r = await runEntry({ startupReadConfig: ENTRY_CONFIG, outcome });
    assert.deepEqual(r.trace, ["claim", "guard-install", "adapter",
      ...(outcome === "adapter-throws" ? [] : ["read-boundary", ...readTrace]), "guard-uninstall"]);
    const expectedProof = ["adapter-throws", "read-throws"].includes(outcome) ? [] :
      [["unsupported", "corrupt-settings"].includes(outcome) ? "needs-check" : outcome];
    assert.deepEqual(r.observed.map((result) => result.kind ?? result.reason), expectedProof);
    if (outcome === "corrupt-settings") assert.equal(r.observed[0].detail, "settings-corrupt");
    assert.deepEqual(r.state, { ready: false, stage: ENTRY_HOLD_STAGE, error: ENTRY_HOLD_MESSAGE });
    assert.deepEqual(r.logs, []);
    assert.equal(r.owner.claimed, true);
    assert.equal(r.owner.active, false);
    assert.equal(r.proc.listenerCount("uncaughtException"), 0);
    assert.equal(r.proc.listenerCount("unhandledRejection"), 0);

    const origin = SCOPED_SITE_ORIGINS[0];
    const status = r.request("GET", "/status", origin);
    assert.equal(status.status, 200);
    const body = JSON.parse(status.body);
    assert.deepEqual([body.ready, body.stage, body.error], [false, ENTRY_HOLD_STAGE, ENTRY_HOLD_MESSAGE]);
    assert.doesNotMatch(status.body, /private|fixture-placeholder|engine-settings|11:10[01]|[A-Za-z]:\\/);
    const options = r.request("OPTIONS", "/pair", origin);
    assert.equal(options.status, 204);
    assert.equal(options.headers["Access-Control-Allow-Origin"], origin);
    assert.equal(r.request("OPTIONS", "/pair", "https://forbidden.invalid").status, 403);
    assert.equal(r.request("GET", "/status", "https://forbidden.invalid").status, 403);
    for (const [method, url] of [["POST", "/pair"], ["GET", "/library"], ["POST", "/queue"]]) {
      const denied = r.request(method, url, origin);
      assert.deepEqual([denied.status, JSON.parse(denied.body).error], [503, STARTING_MESSAGE]);
    }
  });
}

test("선택된 모드의 누락된 핀이나 대상 경로 불일치는 기존 쓰기 경로를 선택하지 않는다", async () => {
  for (const options of [
    { startupReadConfig: null },
    { startupReadConfig: ENTRY_CONFIG, dataDir: p.join(ENTRY_PARENT, "wrong-leaf") },
  ]) {
    const r = await runEntry(options);
    assert.deepEqual(r.trace, ["claim", "guard-install", "guard-uninstall"]);
    assert.deepEqual(r.state, { ready: false, stage: ENTRY_HOLD_STAGE, error: ENTRY_HOLD_MESSAGE });
    assert.deepEqual(r.observed, []);
    assert.equal(r.owner.claimed, true);
    assert.equal(r.owner.active, false);
  }
});

/** 기동 마무리 구간 실행 — held·장치·도구 유무 조합에서 부수 작업 호출 수 */
async function runTail({ held, supported = true, uv = true, ffmpegPresent = true, musicFails = false }) {
  const n = { ensureTools: 0, useTools: 0, hasFfmpeg: 0, hasUv: 0, startMusic: 0 };
  const logs = [];
  const state = { ready: false, stage: held ? BOOT_HOLD_STAGE : "시작 중", error: held ? BOOT_HOLD_MESSAGE : "" };
  const deps = {
    bootHeld: () => held,
    state,
    BOOT_HOLD_STAGE,
    BOOT_HOLD_MESSAGE,
    logLine: (s) => logs.push(s),
    device: { supported, reason: "이 PC는 지원하지 않습니다." },
    hasUv: () => (n.hasUv++, uv),
    ensureTools: async (_d, ids, { onStage }) => {
      n.ensureTools++;
      onStage(`${ids[0]} 받는 중`);
    },
    dataDir: "C:\\Data",
    useTools: () => n.useTools++,
    hasFfmpeg: () => (n.hasFfmpeg++, ffmpegPresent),
    startMusicEngine: async () => {
      n.startMusic++;
      if (musicFails) throw new Error("음악 엔진 실패");
      state.ready = true;
      state.stage = "준비됨";
    },
    library: { dir: "C:\\Songs" },
  };
  const names = Object.keys(deps);
  const fn = new AsyncFunction(...names, "__ffmpeg", `let ffmpeg = __ffmpeg;\n${segment("기동 마무리 구간")}\nreturn ffmpeg;`);
  await fn(...names.map((k) => deps[k]), ffmpegPresent);
  return { n, state, logs };
}

test("기동 마무리(실제 코드 실행) — 보류면 장치와 상관없이 도구 받기·설치·음악 0, 고정 보류 상태 유지", async () => {
  for (const supported of [true, false]) {
    for (const uv of [true, false]) {
      const r = await runTail({ held: true, supported, uv, ffmpegPresent: false });
      assert.deepEqual(r.n, { ensureTools: 0, useTools: 0, hasFfmpeg: 0, hasUv: 0, startMusic: 0 }, `supported=${supported} uv=${uv}`);
      assert.deepEqual([r.state.stage, r.state.error, r.state.ready], [BOOT_HOLD_STAGE, BOOT_HOLD_MESSAGE, false]); // 미지원 문구로 덮지 않음
      assert.equal(r.logs.length, 1);
    }
  }
});

test("기동 마무리(실제 코드 실행) — 열림·주입 없음은 기존 순서: 미지원 안내 / 도구 받기 → 도구 적용 → 음악 시작", async () => {
  const uns = await runTail({ held: false, supported: false });
  assert.deepEqual([uns.state.stage, uns.state.error, uns.n.startMusic, uns.n.ensureTools], ["미지원", "이 PC는 지원하지 않습니다.", 0, 0]);
  const fresh = await runTail({ held: false, uv: false, ffmpegPresent: false });
  assert.deepEqual(fresh.n, { ensureTools: 2, useTools: 1, hasFfmpeg: 1, hasUv: 1, startMusic: 1 });
  assert.deepEqual([fresh.state.stage, fresh.state.ready], ["준비됨", true]);
  const ready = await runTail({ held: false });
  assert.deepEqual(ready.n, { ensureTools: 0, useTools: 1, hasFfmpeg: 1, hasUv: 1, startMusic: 1 });
  const bad = await runTail({ held: false, musicFails: true });
  assert.deepEqual([bad.state.stage, bad.state.error], ["오류", "음악 엔진 실패"]);
});

/** 대기열 읽기 구간 실행 */
async function runQueueLoads(open) {
  const n = { load: 0, scopedLoad: 0 };
  const queue = { load: async () => n.load++ };
  const scopedQueue = { load: async () => n.scopedLoad++ };
  const fn = new AsyncFunction("bootGate", "queue", "scopedQueue", "logLine", segment("대기열 읽기 구간"));
  await fn(Object.freeze({ open }), queue, scopedQueue, () => {});
  return n;
}

test("대기열 읽기(실제 코드 실행) — 보류면 두 대기열 읽기(정리·원곡 사본 지우기·다시 저장 포함) 0, 열림이면 각 1회", async () => {
  assert.deepEqual(await runQueueLoads(false), { load: 0, scopedLoad: 0 });
  assert.deepEqual(await runQueueLoads(true), { load: 1, scopedLoad: 1 });
  // 구간 밖에서 대기열을 읽거나 정리하는 최상위 호출 없음
  assert.equal(MAIN_SRC.split("await queue.load()").length - 1, 1);
  assert.equal(MAIN_SRC.split("await scopedQueue.load()").length - 1, 1);
});
