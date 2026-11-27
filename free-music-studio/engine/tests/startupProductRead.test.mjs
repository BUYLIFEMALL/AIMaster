// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../../NOTICE 참고.

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { win32 as path } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { resolveStartupProductRead, selectStartupProductRead } from "../src/startupProductRead.mjs";

const INSTALL = "C:\\Install Fixture";
const RESOURCES = path.join(INSTALL, "resources");
const ENTRY = path.join(RESOURCES, "engine", "src", "main.mjs");
const EXECUTABLE = path.join(INSTALL, "FreeMusicEngine.exe");
const OWNER = path.join(RESOURCES, "engine", "bin", "fms-owner.exe");
const PARENT = "D:\\Fixture Data";
const DATA = path.join(PARENT, "FreeMusicEngine");
const MODE = "--fms-startup-read-verification";
const PIN = {
  platform: "win32", arch: "x64", sourceSha: "ecac5f99132503018fef728a89bb91e563620a59",
  version: "r6", protocol: 1, sha256: "a".repeat(64),
};
const PIN_TEXT = JSON.stringify(PIN);
const launch = (overrides) => ({
  platform: "win32", arch: "x64", executable: EXECUTABLE, entry: ENTRY,
  args: [MODE, RESOURCES, PIN_TEXT], ...overrides,
});

test("only an explicit packaged Windows runner takes the product verification arguments", () => {
  const selected = selectStartupProductRead(launch());
  assert.deepEqual(selected, { exePath: OWNER, startupExecutableSha256: PIN.sha256 });
  assert.equal(Object.isFrozen(selected), true);
  for (const overrides of [
    { args: [] }, { args: ["--hidden", MODE, RESOURCES, PIN_TEXT] },
    { platform: "darwin" }, { arch: "arm64" }, { executable: "C:\\Dev\\node.exe" },
    { executable: "C:\\Dev\\electron.exe" },
  ]) assert.equal(selectStartupProductRead(launch(overrides)), undefined);
});

test("the selected runner holds for a missing or altered pin and resource layout", () => {
  const pinCases = [
    "", "{", "null", PIN_TEXT.replace("\"protocol\":1", "\"protocol\":1,\"protocol\":1"),
    JSON.stringify({ ...PIN, sha256: "A".repeat(64) }), JSON.stringify({ ...PIN, version: "r5" }),
    JSON.stringify({ ...PIN, protocol: 2 }), JSON.stringify({ ...PIN, arch: "arm64" }),
    JSON.stringify({ ...PIN, sourceSha: "ecac5f991" }), JSON.stringify({ ...PIN, exePath: OWNER }),
  ];
  for (const pin of pinCases) assert.equal(selectStartupProductRead(launch({ args: [MODE, RESOURCES, pin] })), null);
  for (const overrides of [
    { args: [MODE] }, { args: [MODE, RESOURCES, PIN_TEXT, "extra"] },
    { args: [MODE, path.join(INSTALL, "other"), PIN_TEXT] },
    { args: [MODE, "\\\\server\\resources", PIN_TEXT] },
    { entry: path.join(RESOURCES, "engine", "test", "main.mjs") },
    { executable: "FreeMusicEngine.exe" },
  ]) assert.equal(selectStartupProductRead(launch(overrides)), null);
});

test("parent identity comes from exact read-only metadata without narrowing bigint values", async () => {
  const calls = [];
  const pinned = selectStartupProductRead(launch());
  const parent = await resolveStartupProductRead(pinned, {
    dataDir: DATA,
    async lstat(file, opts) {
      calls.push(["lstat", file, opts]);
      return { dev: 4294967295n, ino: 18446744073709551615n, isDirectory: () => true, isSymbolicLink: () => false };
    },
    async realpath(file) { calls.push(["realpath", file]); return file; },
  });
  assert.deepEqual(parent, { parent: PARENT, parentId: "4294967295:18446744073709551615", ...pinned });
  assert.deepEqual(calls, [["lstat", PARENT, { bigint: true }], ["realpath", PARENT]]);
});

test("invalid selection or a different data leaf cannot look up the filesystem", async () => {
  const pinned = selectStartupProductRead(launch());
  let calls = 0;
  const lstat = () => { calls++; };
  for (const [pin, dataDir] of [
    [null, DATA], [pinned, "relative\\FreeMusicEngine"], [pinned, "\\\\server\\data\\FreeMusicEngine"],
    [pinned, "D:\\Other\\..\\FreeMusicEngine"], [pinned, path.join(PARENT, "OtherEngine")],
    [pinned, path.join(PARENT, "FreeMusicEngine") + "\\"],
  ]) assert.equal(await resolveStartupProductRead(pin, { dataDir, lstat }), null);
  assert.equal(calls, 0);
});

test("unproven metadata returns a hold before handing a parent to the helper", async () => {
  const pinned = selectStartupProductRead(launch());
  const plain = { dev: 55n, ino: 123n, isDirectory: () => true, isSymbolicLink: () => false };
  for (const change of [
    { isDirectory: () => false }, { isSymbolicLink: () => true }, { ino: 0n }, { ino: 123 },
    { dev: -1n }, { dev: 4294967296n }, { ino: 18446744073709551616n },
  ]) {
    let realpathCalls = 0;
    assert.equal(await resolveStartupProductRead(pinned, {
      dataDir: DATA, lstat: async () => ({ ...plain, ...change }), realpath: async () => { realpathCalls++; },
    }), null);
    assert.equal(realpathCalls, 0);
  }
  for (const realpath of [async () => "E:\\Moved", async () => { throw new Error("fixture permission"); }]) {
    assert.equal(await resolveStartupProductRead(pinned, { dataDir: DATA, lstat: async () => plain, realpath }), null);
  }
});

const DESKTOP = readFileSync(new URL("../../desktop/main.cjs", import.meta.url), "utf8");
const SNAPSHOT_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

async function launchDesktop({ packaged = true, platform = "win32", arch = "x64", enabled = true,
  pinText = PIN_TEXT, executable = EXECUTABLE, status = { ready: true }, snapshot } = {}) {
  const trace = [];
  const snapshotTimers = [];
  let ready;
  const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), exitCode: null });
  const app = {
    isPackaged: packaged, requestSingleInstanceLock: () => true,
    setAsDefaultProtocolClient: () => trace.push("register-protocol"), getVersion: () => "0.8.8",
    getLoginItemSettings: () => ({ openAtLogin: false }), setLoginItemSettings: () => trace.push("register-autostart"),
    getPath: () => "C:\\Fixture Settings", on() {}, whenReady: () => ({ then: (start) => { ready = start; } }),
  };
  const desktopDir = path.join(RESOURCES, "app.asar");
  const web = {
    AbortSignal,
    URL, // 데스크톱 main.cjs가 받기 주소 검사에 URL을 쓴다(3980ed71f) — 실제 Electron에는 항상 있음
    process: {
      platform, arch, execPath: executable, resourcesPath: RESOURCES,
      argv: [executable, "app", ...(snapshot ? [] : ["--hidden"]), MODE, RESOURCES, PIN_TEXT],
      env: { LOCALAPPDATA: PARENT, FMS_STARTUP_READ_VERIFICATION: "1", PATH: "C:\\Fake Owner", FMS_DESKTOP_SNAPSHOT: snapshot },
    },
    __dirname: desktopDir,
    require(name) {
      if (name === "./package.json") return { fmsStartupReadVerification: enabled };
      if (name === "node:path") return path;
      if (name === "node:os") return { homedir: () => PARENT };
      if (name === "node:fs") return {
        readFileSync(file) {
          if (file === path.join(desktopDir, "startup-owner-pin.json")) {
            trace.push("pin-read");
            if (pinText === null) throw new Error("fixture missing pin");
            return pinText;
          }
          return '{}';
        },
        mkdirSync() { trace.push("desktop-mkdir"); },
        writeFileSync(file, bytes) {
          trace.push(file === snapshot ? ["snapshot-write", file, bytes] : "desktop-save");
        },
      };
      if (name === "node:child_process") return {
        spawn(file, args) { trace.push(["spawn", file, [...args]]); return child; },
        spawnSync(file, args) {
          trace.push(file);
          if (file === "powershell.exe") return { stdout: '[{"pid":123,"cmd":"node src/main.mjs"}]' };
          return { args };
        },
      };
      if (name === "electron") return {
        app, ipcMain: { handle() {} }, Tray: class { on() {} setToolTip() {} setContextMenu() {} },
        BrowserWindow: class extends EventEmitter {
          constructor() {
            super();
            this.webContents = Object.assign(new EventEmitter(), {
              send() {},
              async capturePage() {
                trace.push("snapshot-capture");
                return { toPNG: () => SNAPSHOT_BYTES };
              },
            });
          }
          loadFile() { queueMicrotask(() => this.webContents.emit("did-finish-load")); }
          show() {}
          focus() {}
          isDestroyed() { return false; } // 실제 Electron 창에 있는 함수 — main.cjs가 보내기 전에 확인(3980ed71f)
        },
        Menu: { buildFromTemplate: (items) => items }, nativeImage: { createFromPath: () => ({ resize: () => ({}) }) },
      };
      throw new Error(`unexpected fixture import ${name}`);
    },
    setInterval() {},
    setTimeout(fn, delay) {
      if (delay === 8000) {
        trace.push("snapshot-timer");
        snapshotTimers.push(fn);
        return;
      }
      trace.push("timer");
      queueMicrotask(fn);
    },
    async fetch(url) {
      if (url.includes("127.0.0.1")) { trace.push("prior-status"); return { ok: true, json: async () => status }; }
      trace.push("latest");
      return { ok: false };
    },
  };
  const desktop = runInNewContext(`(() => {\n${DESKTOP}\nreturn { settings: shell_, selected: STARTUP_READ_VERIFICATION, getStatus };\n})()`, web);
  await ready();
  for (const run of snapshotTimers) await run();
  return { ...desktop, trace, child };
}

test("desktop verification never stops a prior engine or starts over after a lost claim", async () => {
  for (const pinText of [PIN_TEXT, null, "a".repeat(1025)]) {
    const { selected, trace, child } = await launchDesktop({ pinText });
    assert.equal(selected, true);
    assert.deepEqual(trace, ["pin-read", ["spawn", EXECUTABLE, [ENTRY, MODE, RESOURCES, pinText === PIN_TEXT ? PIN_TEXT : ""]]]);
    const [, executable, [entry, ...args]] = trace[1];
    assert.deepEqual(selectStartupProductRead(launch({ executable, entry, args })),
      pinText === PIN_TEXT ? { exePath: OWNER, startupExecutableSha256: PIN.sha256 } : null);
    child.emit("exit", 1);
    assert.equal(trace.length, 2);
  }
  const renamed = await launchDesktop({ executable: path.join(INSTALL, "Other.exe") });
  assert.equal(renamed.selected, true);
  assert.deepEqual(renamed.trace, []);
  assert.match(renamed.settings.message, /확인할 수 없습니다/);
});

test("desktop ordinary packages, other platforms, and development retain their launch arguments", async () => {
  for (const flags of [{ enabled: false }, { platform: "darwin" }, { arch: "arm64" }, { packaged: false }]) {
    const { selected, trace } = await launchDesktop(flags);
    assert.equal(selected, false);
    assert.deepEqual(trace.find(Array.isArray), ["spawn", EXECUTABLE, [ENTRY]]);
    assert.equal(trace.includes("pin-read"), false);
    assert.equal(trace.includes("prior-status"), true);
    assert.equal(trace.includes("desktop-save"), true);
    assert.equal(trace.includes("register-protocol"), flags.packaged !== false);
    assert.equal(trace.includes("taskkill"), flags.platform !== "darwin");
  }
});

test("desktop verification accepts only the limited verification status", async (t) => {
  const verificationStatus = { ready: false, startupReadVerification: true };
  assert.equal(await (await launchDesktop()).getStatus(), null);
  assert.equal(await (await launchDesktop({ status: verificationStatus })).getStatus(), verificationStatus);
  for (const [name, status] of [
    ["marked ready", { ready: true, startupReadVerification: true }],
    ["missing readiness", { startupReadVerification: true }],
    ["nonboolean readiness", { ready: 0, startupReadVerification: true }],
    ["ordinary unready", { ready: false }],
  ]) {
    await t.test(name, async () => {
      assert.equal(await (await launchDesktop({ status })).getStatus(), null);
    });
  }
  const ordinaryStatus = { ready: true, paired: true };
  assert.equal(await (await launchDesktop({ enabled: false, status: ordinaryStatus })).getStatus(), ordinaryStatus);
});

test("desktop snapshot stays off in verification and remains available in ordinary launches", async (t) => {
  const snapshot = "C:\\Fixture\\desktop.png";
  const capture = ["snapshot-timer", "snapshot-capture", ["snapshot-write", snapshot, SNAPSHOT_BYTES]];
  const cases = [
    ["verification", {}, []],
    ["ordinary package", { enabled: false }, capture],
    ["development", { packaged: false }, capture],
  ];
  for (const [name, flags, expected] of cases) {
    await t.test(name, async () => {
      const { trace } = await launchDesktop({ ...flags, snapshot });
      const captures = trace.filter((event) => (Array.isArray(event) ? event[0] : event).startsWith("snapshot-"));
      assert.deepEqual(captures, expected);
    });
  }
});

test("temporary port discovery and data path tools run only during ordinary startup", async (t) => {
  const source = readFileSync(new URL("../src/main.mjs", import.meta.url), "utf8");
  const start = source.indexOf("\n", source.indexOf("const VERSION ="));
  const end = source.indexOf("const engineSettingsFile =");
  const status = source.indexOf("const state = { ready: false");
  const claim = source.indexOf("// ▼ 첫 초기화 진입 구간");
  assert.ok(start >= 0 && end > start && status > end && claim > status);
  const prelude = source.slice(start, end).replace("fileURLToPath(import.meta.url)", "entryPath");
  const script = `(async () => {\n${prelude}\n${source.slice(status, claim)}\nreturn { state, port: ACESTEP_PORT };\n})()`;
  for (const [name, args] of [
    ["verified pin", [MODE, RESOURCES, PIN_TEXT]], ["missing pin", [MODE, RESOURCES, ""]],
    ["malformed pin", [MODE, RESOURCES, "{"]], ["ordinary startup", []],
  ]) {
    await t.test(name, async () => {
      const effects = [];
      const verifying = args.length > 0;
      const discover = async () => {
        effects.push("port-discovery");
        if (verifying) throw new Error("fixture temporary port discovery rejected");
        return 43111;
      };
      const context = {
        entryPath: ENTRY, selectStartupProductRead, path, pickFreePort: discover, pickAcestepPort: discover,
        process: { platform: "win32", arch: "x64", execPath: EXECUTABLE, argv: [EXECUTABLE, ENTRY, ...args],
          env: { FMS_DATA_DIR: DATA } },
        useTools: () => effects.push("useTools"), hasNvidia: () => effects.push("hasNvidia"),
        nvidiaVramGb: () => effects.push("nvidiaVramGb"), hasFfmpeg: () => effects.push("hasFfmpeg"),
        chooseDevice: () => { effects.push("chooseDevice"); return { device: "cuda" }; },
      };
      const { state, port } = await runInNewContext(script, context);
      assert.deepEqual(effects, verifying ? [] : ["port-discovery", "useTools", "hasNvidia", "chooseDevice", "nvidiaVramGb", "hasFfmpeg"]);
      assert.equal(port, verifying ? null : 43111);
      assert.equal(state.startupReadVerification, verifying ? true : undefined);
      assert.equal(state.ready, false);
    });
  }
});
