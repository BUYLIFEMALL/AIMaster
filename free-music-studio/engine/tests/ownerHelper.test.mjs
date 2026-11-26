// 보조 실행 파일 읽기 호출부 R1-READ 집중 시험(Master msg_afadafc2557c)
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { spawn as nodeSpawn } from "node:child_process";
import { copyFileSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import nodePath from "node:path";
import { createOwnerHelper, parseReply, hasDuplicateKeys, validOwnerId } from "../src/ownerHelper.mjs";
import { MARKER_PREFIX } from "../src/modelProbe.mjs";
import { ADOPT_LOCK_NAME } from "../src/adoptLock.mjs";
const statSyncBig = (q) => statSync(q, { bigint: true });

const EXE = "C:\\Tools\\fms-owner\\fms-owner.exe";
const ABS = "D:\\fms-sample\\Models";

/** 가짜 자식 — script(child, requestLine)로 동작을 정한다 */
function fakeSpawn(script, record = []) {
  return (cmd, args, opts) => {
    const child = new EventEmitter();
    child.pid = 4242;
    child.killed = [];
    child.kill = (s) => child.killed.push(s ?? "TERM");
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    let input = "";
    child.stdin = new Writable({
      write(c, _e, cb) {
        input += c;
        cb();
      },
      final(cb) {
        cb();
        setImmediate(() => script(child, input));
      },
    });
    record.push({ cmd, args, opts, child, input: () => input });
    return child;
  };
}
const reply = (child, text, code = 0, signal = null) => {
  child.stdout.end(text);
  child.stderr.end();
  setImmediate(() => child.emit("close", code, signal));
};
const echo = (body) => (child, input) => {
  const { id } = JSON.parse(input);
  reply(child, JSON.stringify({ id, ...body }) + "\n");
};
const mk = (script, extra = {}) => {
  const rec = [];
  return { h: createOwnerHelper({ exePath: EXE, spawn: fakeSpawn(script, rec), platform: "win32", ...extra }), rec };
};

test("version — 정확한 모양만 성공, 실행 옵션·요청 한 줄", async () => {
  const { h, rec } = mk(echo({ ok: true, result: { version: "r0", protocol: 1, ops: ["version", "volumeInfo"] } }));
  const r = await h.version();
  assert.deepEqual({ ...r }, { ok: true, version: "r0", protocol: 1 });
  assert.equal(Object.isFrozen(r), true);
  assert.equal(rec.length, 1);
  assert.equal(rec[0].cmd, EXE);
  assert.deepEqual(rec[0].args, []);
  assert.equal(rec[0].opts.shell, false);
  assert.equal(rec[0].opts.windowsHide, true);
  assert.deepEqual(Object.keys(rec[0].opts.env).filter((k) => k !== "SystemRoot"), []);
  const sent = rec[0].input();
  assert.equal(sent.endsWith("\n") && sent.indexOf("\n") === sent.length - 1, true);
  assert.deepEqual(JSON.parse(sent), { id: 1, op: "version" });
});

test("legacy version and volume reads keep their result and bypass startup pin inspection", async () => {
  let inspected = 0;
  const { h, rec } = mk((child, input) => {
    const { id, op } = JSON.parse(input);
    const result = op === "version"
      ? { version: "r6", protocol: 1, ops: ["version", "volumeInfo", "readStartupEvidence"] }
      : { supported: true };
    reply(child, JSON.stringify({ id, ok: true, result }) + "\n");
  }, {
    startupExecutableSha256: "a".repeat(64),
    startupFiles: { async lstat() { inspected++; throw new Error("startup only"); } },
  });
  assert.deepEqual(await h.version(), { ok: true, version: "r6", protocol: 1 });
  assert.deepEqual(await h.volumeInfo(ABS), { ok: true, supported: true });
  assert.deepEqual(rec.map(({ input }) => JSON.parse(input()).op), ["version", "volumeInfo"]);
  assert.equal(inspected, 0);
});

test("volumeInfo — supported·정해진 코드 통과, 모르는 코드·모양은 IO", async () => {
  const ok = await mk(echo({ ok: true, result: { supported: true } })).h.volumeInfo(ABS);
  assert.deepEqual({ ...ok }, { ok: true, supported: true });
  for (const code of ["ENOENT", "UNSUPPORTED_VOLUME", "UNPROVABLE", "IO", "BAD_ARGS", "BAD_OP"]) {
    const r = await mk(echo({ ok: false, code })).h.volumeInfo(ABS);
    assert.deepEqual({ ...r }, { ok: false, code });
  }
  const bads = [
    { ok: false, code: "EPERM" },
    { ok: false, code: "ENOENT", why: "x" },
    { ok: true, result: { supported: false } },
    { ok: true, result: { supported: true, name: "NTFS" } },
    { ok: true, result: { supported: "true" } },
    { ok: true, result: {} },
    { ok: true },
    { ok: "true", result: { supported: true } },
  ];
  for (const b of bads) assert.deepEqual({ ...(await mk(echo(b)).h.volumeInfo(ABS)) }, { ok: false, code: "IO" }, JSON.stringify(b));
  // 요청에 경로 그대로 1회
  const { h, rec } = mk(echo({ ok: true, result: { supported: true } }));
  await h.volumeInfo(ABS);
  assert.deepEqual(JSON.parse(rec[0].input()), { id: 1, op: "volumeInfo", args: { path: ABS } });
});

test("응답 줄·id·크기·종료 상태가 어긋나면 IO", async () => {
  const cases = [
    ["id 다름", (c, i) => reply(c, JSON.stringify({ id: JSON.parse(i).id + 1, ok: true, result: { supported: true } }) + "\n")],
    ["id 문자열", (c, i) => reply(c, JSON.stringify({ id: String(JSON.parse(i).id), ok: true, result: { supported: true } }) + "\n")],
    ["두 줄", (c, i) => { const l = JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { supported: true } }); reply(c, l + "\n" + l + "\n"); }],
    ["줄바꿈 없음", (c, i) => reply(c, JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { supported: true } }))],
    ["CRLF", (c, i) => reply(c, JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { supported: true } }) + "\r\n")],
    ["빈 출력", (c) => reply(c, "")],
    ["JSON 아님", (c) => reply(c, "hello\n")],
    ["깨진 UTF-8", (c) => reply(c, Buffer.from([0xff, 0xfe, 0x0a]))],
    ["BOM", (c, i) => reply(c, "\ufeff" + JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { supported: true } }) + "\n")],
    ["종료 코드 1", (c, i) => reply(c, JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { supported: true } }) + "\n", 1)],
    ["신호 종료", (c, i) => reply(c, JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { supported: true } }) + "\n", null, "SIGTERM")],
    ["중도 종료(출력 없음)", (c) => { c.stdout.end(); setImmediate(() => c.emit("close", null, "SIGKILL")); }],
  ];
  for (const [name, s] of cases) assert.deepEqual({ ...(await mk(s).h.volumeInfo(ABS)) }, { ok: false, code: "IO" }, name);
  // 크기 상한 초과 → 묶음 종료 요청 + IO
  const rec = [];
  const h = createOwnerHelper({ exePath: EXE, platform: "linux", p: nodePath.win32, maxReplyBytes: 64, spawn: fakeSpawn((c) => { c.stdout.write("x".repeat(100)); setImmediate(() => { c.stdout.end(); c.emit("close", null, "SIGKILL"); }); }, rec) });
  assert.deepEqual({ ...(await h.version()) }, { ok: false, code: "IO" });
  assert.deepEqual(rec[0].child.killed, ["SIGKILL"]);
});

test("version 모양 엄격 — 버전 형식·protocol·ops", async () => {
  const bads = [
    { version: "v1", protocol: 1, ops: ["version", "volumeInfo"] },
    { version: "r0", protocol: 2, ops: ["version", "volumeInfo"] },
    { version: "r0", protocol: 1, ops: ["version"] },
    { version: "r0", protocol: 1, ops: "version,volumeInfo" },
    { version: "r0", protocol: 1, ops: ["version", "volumeInfo"], extra: 1 },
  ];
  for (const b of bads) assert.deepEqual({ ...(await mk(echo({ ok: true, result: b })).h.version()) }, { ok: false, code: "IO" }, JSON.stringify(b));
});

test("표준 오류·경로 원문은 결과에 없음", async () => {
  const s = (c, i) => {
    c.stderr.write("secret D:\\fms-sample\\Models panic");
    reply(c, JSON.stringify({ id: JSON.parse(i).id, ok: false, code: "ENOENT" }) + "\n");
  };
  const r = await mk(s).h.volumeInfo(ABS);
  assert.equal(JSON.stringify(r), '{"ok":false,"code":"ENOENT"}');
});

test("실행 파일을 못 띄우면 UNPROVABLE, 다른 오류는 IO", async () => {
  const errSpawn = (code, withPid) => () => {
    const c = new EventEmitter();
    if (withPid) c.pid = 9;
    c.stdin = new Writable({ write(_c, _e, cb) { cb(); } });
    c.stdout = new PassThrough();
    c.stderr = new PassThrough();
    c.kill = () => {};
    setImmediate(() => { c.emit("error", Object.assign(new Error("x"), { code })); if (withPid) c.emit("close", null, null); });
    return c;
  };
  assert.deepEqual({ ...(await createOwnerHelper({ exePath: EXE, platform: "win32", spawn: errSpawn("ENOENT") }).version()) }, { ok: false, code: "UNPROVABLE" });
  assert.deepEqual({ ...(await createOwnerHelper({ exePath: EXE, platform: "win32", spawn: errSpawn("EACCES") }).version()) }, { ok: false, code: "UNPROVABLE" });
  assert.deepEqual({ ...(await createOwnerHelper({ exePath: EXE, platform: "win32", spawn: errSpawn("EPIPE", true) }).version()) }, { ok: false, code: "IO" });
  const throwing = createOwnerHelper({ exePath: EXE, platform: "win32", spawn: () => { throw new Error("boom"); } });
  assert.deepEqual({ ...(await throwing.version()) }, { ok: false, code: "UNPROVABLE" });
});

test("실행 파일 경로가 고정 절대 경로가 아니면 띄우지 않음", async () => {
  for (const exePath of [undefined, "", "fms-owner.exe", "C:\\Tools\\..\\x.exe", "C:\\Tools\\a\0b.exe", 5]) {
    let n = 0;
    const h = createOwnerHelper({ exePath, platform: "win32", spawn: () => { n++; throw new Error("x"); } });
    assert.deepEqual({ ...(await h.version()) }, { ok: false, code: "UNPROVABLE" });
    assert.deepEqual({ ...(await h.volumeInfo(ABS)) }, { ok: false, code: "UNPROVABLE" });
    assert.equal(n, 0, String(exePath));
  }
});

test("입력 검사 — 잘못된 경로는 띄우지 않고 BAD_ARGS", async () => {
  let n = 0;
  const h = createOwnerHelper({ exePath: EXE, platform: "win32", spawn: () => { n++; throw new Error("x"); } });
  for (const bad of [undefined, null, 5, "", "relative\\x", "D:x", "D:\\a\0b", "D:\\" + "a".repeat(32767)]) assert.deepEqual({ ...(await h.volumeInfo(bad)) }, { ok: false, code: "BAD_ARGS" });
  assert.equal(n, 0);
});

test("시간 초과 — 묶음 종료 뒤 IO, 자동 재요청 0, 다음 호출은 독립", async () => {
  const rec = [];
  let call = 0;
  const spawn = fakeSpawn((c, i) => {
    call++;
    if (call === 1) return; // 응답·종료 없음(멈춤)
    echo({ ok: true, result: { supported: true } })(c, i);
  }, rec);
  const killer = [];
  const h = createOwnerHelper({
    exePath: EXE,
    platform: "win32",
    timeoutMs: 30,
    exitGraceMs: 30,
    spawn: (cmd, args, opts) => {
      if (cmd === "taskkill.exe") {
        killer.push(args);
        const k = new EventEmitter();
        return k;
      }
      return spawn(cmd, args, opts);
    },
  });
  const t0 = Date.now();
  assert.deepEqual({ ...(await h.volumeInfo(ABS)) }, { ok: false, code: "IO" });
  assert.ok(Date.now() - t0 < 1000);
  assert.deepEqual(killer, [["/PID", "4242", "/T", "/F"]]);
  assert.equal(rec.length, 1); // 재요청 0
  const second = await h.volumeInfo(ABS);
  assert.deepEqual({ ...second }, { ok: true, supported: true });
  assert.equal(rec.length, 2);
  assert.equal(JSON.parse(rec[1].input()).id, 2);
  // 시간 초과 뒤 늦게 온 종료·출력은 결과를 바꾸지 않음
  rec[0].child.stdout.end(JSON.stringify({ id: 1, ok: true, result: { supported: true } }) + "\n");
  rec[0].child.emit("close", 0, null);
});

test("시간 초과 뒤 종료가 확인되면 유예를 기다리지 않음, 동시 호출은 서로 섞이지 않음", async () => {
  const spawn = fakeSpawn((c, i) => {
    const { id, args } = JSON.parse(i);
    const delay = args?.path?.endsWith("slow") ? 20 : 0;
    setTimeout(() => reply(c, JSON.stringify({ id, ok: false, code: args?.path?.endsWith("slow") ? "ENOENT" : "UNSUPPORTED_VOLUME" }) + "\n"), delay);
  });
  const h = createOwnerHelper({ exePath: EXE, platform: "win32", spawn });
  const [a, b] = await Promise.all([h.volumeInfo("D:\\x\\slow"), h.volumeInfo("D:\\x\\fast")]);
  assert.equal(a.code, "ENOENT");
  assert.equal(b.code, "UNSUPPORTED_VOLUME");
  // 종료 확인 경로: kill 뒤 close가 오면 바로 IO
  const rec = [];
  const h2 = createOwnerHelper({ exePath: EXE, platform: "linux", p: nodePath.win32, timeoutMs: 20, exitGraceMs: 5000, spawn: fakeSpawn(() => {}, rec) });
  const p = h2.version();
  setTimeout(() => rec[0].child.emit("close", null, "SIGKILL"), 40);
  const t0 = Date.now();
  assert.deepEqual({ ...(await p) }, { ok: false, code: "IO" });
  assert.ok(Date.now() - t0 < 1000);
  assert.deepEqual(rec[0].child.killed, ["SIGKILL"]);
});

test("중복 키 — 상위·result 안 같은 키는 값이 같아도 IO, 이스케이프 키도 같은 키", () => {
  const io = (s) => parseReply(Buffer.from(s + "\n"), 1, s.includes("version") && !s.includes("supported") ? "version" : "volumeInfo").code;
  const U = String.fromCharCode(92) + "u0073"; // s = s
  const dups = [
    '{"id":1,"id":1,"ok":true,"result":{"supported":true}}',
    '{"id":1,"ok":true,"ok":true,"result":{"supported":true}}',
    '{"id":1,"ok":true,"result":{"supported":true,"supported":true}}',
    '{"id":1,"ok":true,"result":{"supported":false,"supported":true}}',
    '{"id":1,"ok":true,"result":{"supported":true},"result":{"supported":true}}',
    '{"id":1,"ok":true,"result":{"supported":true,"' + U + 'upported":true}}',
    '{"id":1,"ok":false,"code":"IO","code":"ENOENT"}',
    '{"id":1,"ok":true,"result":{"version":"r0","protocol":1,"ops":["version","volumeInfo"],"protocol":1}}',
  ];
  for (const d of dups) assert.equal(io(d), "IO", d);
  // 중복 아님 — 문자열 값 안 문구, 다른 객체의 같은 키, 공백·키 순서
  assert.equal(hasDuplicateKeys('{"a":"\\"a\\":1,","b":{"a":1},"c":[{"a":1},{"a":2}]}'), false);
  assert.equal(hasDuplicateKeys('{"a":{"x":1},"b":{"x":1}}'), false);
  assert.equal(hasDuplicateKeys('[{"a":1},{"a":1}]'), false);
  assert.equal(hasDuplicateKeys('{"a":[1,{"a":2}]}'), false);
  assert.equal(hasDuplicateKeys('{"a":1, "b":[{"c":1}], "a":2}'), true);
  assert.deepEqual({ ...parseReply(Buffer.from('{ "result" : { "supported" : true } , "ok" : true , "id" : 1 }\n'), 1, "volumeInfo") }, { ok: true, supported: true });
  assert.deepEqual({ ...parseReply(Buffer.from('{"id":1,"ok":true,"result":{"version":"r0","protocol":1,"ops":["version","volumeInfo"]}}\n'), 1, "version") }, { ok: true, version: "r0", protocol: 1 });
});

test("parseReply 직접 — 다른 op·배열 id", () => {
  assert.equal(parseReply(Buffer.from('{"id":1,"ok":true,"result":{"supported":true}}\n'), 1, "other").code, "IO");
  assert.equal(parseReply(Buffer.from('[1]\n'), 1, "version").code, "IO");
});

// ── 실제 짝(R0 고정 실행 파일 + 고유 합성 폴더) — FMS_OWNER_EXE·FMS_OWNER_TESTROOT가 있을 때만 ──
test("실제 R0 실행 파일과 짝 검증", { skip: !(process.env.FMS_OWNER_EXE && process.env.FMS_OWNER_TESTROOT) }, async () => {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const work = mkdtempSync(nodePath.join(root, "r1-"));
  try {
    const models = nodePath.join(work, "Models");
    mkdirSync(models);
    const snap = () => JSON.stringify(readdirSync(work, { recursive: true }).sort().map((n) => [n, statSync(nodePath.join(work, n)).mtimeMs]));
    const before = snap();
    const h = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    const v = await h.version();
    assert.equal(v.ok, true);
    assert.match(v.version, /^r\d+$/);
    assert.equal(v.protocol, 1);
    assert.deepEqual({ ...(await h.volumeInfo(models)) }, { ok: true, supported: true });
    assert.deepEqual({ ...(await h.volumeInfo(nodePath.join(models, "missing"))) }, { ok: false, code: "ENOENT" });
    assert.deepEqual({ ...(await h.volumeInfo(nodePath.join(models, "missing", "deeper"))) }, { ok: false, code: "ENOENT" });
    const [x, y] = await Promise.all([h.volumeInfo(models), h.volumeInfo(nodePath.join(work, "none"))]);
    assert.deepEqual([x.ok, y.code], [true, "ENOENT"]);
    assert.equal(snap(), before);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

// ── W1 mkdirOwned(Master msg_ed287f2582cc) ──
const PID = "3663679476:10414574138328950";
const UNKNOWN = { ok: false, code: "IO", created: "unknown", needsCheck: true };

test("mkdirOwned — 성공 모양·요청 한 줄, 정해진 코드는 created:false, IO는 생성 여부 불명", async () => {
  const { h, rec } = mk(echo({ ok: true, result: { id: "3663679476:10414574138328951" } }));
  assert.deepEqual({ ...(await h.mkdirOwned(ABS, PID, "Image_Model")) }, { ok: true, id: "3663679476:10414574138328951" });
  assert.deepEqual(JSON.parse(rec[0].input()), { id: 1, op: "mkdirOwned", args: { parent: ABS, parentId: PID, name: "Image_Model" } });
  for (const code of ["BAD_ARGS", "ENOENT", "OWNER_MISMATCH", "UNSUPPORTED_VOLUME", "UNPROVABLE", "EEXIST", "BAD_OP"]) {
    assert.deepEqual({ ...(await mk(echo({ ok: false, code })).h.mkdirOwned(ABS, PID, "Music_Model")) }, { ok: false, code, created: false }, code);
  }
  assert.deepEqual({ ...(await mk(echo({ ok: false, code: "IO" })).h.mkdirOwned(ABS, PID, "Music_Model")) }, UNKNOWN);
  const bads = [
    { ok: true, result: { id: "1" } },
    { ok: true, result: { id: "01:2" } },
    { ok: true, result: { id: "4294967296:1" } },
    { ok: true, result: { id: "1:18446744073709551616" } },
    { ok: true, result: { id: 5 } },
    { ok: true, result: { id: "1:2", created: true } },
    { ok: true, result: { supported: true } },
    { ok: false, code: "EPERM" },
  ];
  for (const b of bads) assert.deepEqual({ ...(await mk(echo(b)).h.mkdirOwned(ABS, PID, "Image_Model")) }, UNKNOWN, JSON.stringify(b));
  const exit1 = (c, i) => reply(c, JSON.stringify({ id: JSON.parse(i).id, ok: true, result: { id: "1:2" } }) + "\n", 1);
  assert.deepEqual({ ...(await mk(exit1).h.mkdirOwned(ABS, PID, "Image_Model")) }, UNKNOWN);
  // 다른 op에서는 OWNER_MISMATCH·EEXIST가 정해진 코드가 아님
  assert.deepEqual({ ...(await mk(echo({ ok: false, code: "EEXIST" })).h.volumeInfo(ABS)) }, { ok: false, code: "IO" });
  // 실행 파일 경로가 틀려 띄우지 않으면 생성 0
  const miss = createOwnerHelper({ exePath: "fms-owner.exe", platform: "win32" });
  assert.deepEqual({ ...(await miss.mkdirOwned(ABS, PID, "Image_Model")) }, { ok: false, code: "UNPROVABLE", created: false });
});

test("mkdirOwned — 시간 초과·중도 종료는 불명·needsCheck, 재요청 0", async () => {
  const rec = [];
  const h = createOwnerHelper({ exePath: EXE, platform: "linux", p: nodePath.win32, timeoutMs: 20, exitGraceMs: 20, spawn: fakeSpawn(() => {}, rec) });
  assert.deepEqual({ ...(await h.mkdirOwned(ABS, PID, "Image_Model")) }, UNKNOWN);
  assert.equal(rec.length, 1);
  const crashScript = (c) => {
    c.stdout.end();
    setImmediate(() => c.emit("close", null, "SIGKILL"));
  };
  assert.deepEqual({ ...(await mk(crashScript).h.mkdirOwned(ABS, PID, "Music_Model")) }, UNKNOWN);
});

test("mkdirOwned — 입력 검사(이름 고정 두 개·정체성 형식·절대 경로)는 띄우지 않고 BAD_ARGS", async () => {
  let n = 0;
  const h = createOwnerHelper({ exePath: EXE, platform: "win32", spawn: () => { n++; throw new Error("x"); } });
  const bad = [
    [ABS, PID, "image_model"], [ABS, PID, "Image_Models"], [ABS, PID, "ImageModels"], [ABS, PID, "Image_Output"], [ABS, PID, ""], [ABS, PID, undefined],
    [ABS, "1", "Image_Model"], [ABS, "01:2", "Image_Model"], [ABS, "4294967296:1", "Image_Model"], [ABS, "1:18446744073709551616", "Image_Model"], [ABS, 12, "Image_Model"],
    ["relative\\x", PID, "Image_Model"], ["D:x", PID, "Image_Model"], ["D:\\a\0b", PID, "Image_Model"], [undefined, PID, "Image_Model"],
  ];
  for (const a of bad) assert.deepEqual({ ...(await h.mkdirOwned(...a)) }, { ok: false, code: "BAD_ARGS", created: false }, JSON.stringify(a));
  assert.equal(n, 0);
  assert.equal(validOwnerId("4294967295:18446744073709551615"), true);
  assert.equal(validOwnerId("0:0"), true);
});

// 실제 짝 — FMS_OWNER_EXE(제품 빌드)·FMS_OWNER_TESTROOT, 선택 FMS_OWNER_TEST_EXE(시험 태그 빌드, 옆에 .delay-ms)
test("W1 실제 짝 — 생성 정체성 = Node lstat, 이미 있음·경합·작업 중 교체·시간 초과", { skip: !(process.env.FMS_OWNER_EXE && process.env.FMS_OWNER_TESTROOT && process.platform === "win32") }, async () => {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const work = mkdtempSync(nodePath.join(root, "w1js-"));
  const idOf = (q) => {
    const s = statSyncBig(q);
    return `${s.dev}:${s.ino}`;
  };
  try {
    const parent = nodePath.join(work, "Root");
    mkdirSync(parent);
    const h = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    const r = await h.mkdirOwned(parent, idOf(parent), "Image_Model");
    assert.equal(r.ok, true);
    assert.equal(r.id, idOf(nodePath.join(parent, "Image_Model")));
    assert.deepEqual(readdirSync(nodePath.join(parent, "Image_Model")), []);
    assert.deepEqual({ ...(await h.mkdirOwned(parent, idOf(parent), "Image_Model")) }, { ok: false, code: "EEXIST", created: false });
    assert.deepEqual({ ...(await h.mkdirOwned(nodePath.join(work, "None"), idOf(parent), "Image_Model")) }, { ok: false, code: "ENOENT", created: false });
    const other = nodePath.join(work, "Other");
    mkdirSync(other);
    assert.deepEqual({ ...(await h.mkdirOwned(parent, idOf(other), "Music_Model")) }, { ok: false, code: "OWNER_MISMATCH", created: false });
    // 같은 이름 경합 — 보조 파일 프로세스 여럿, 정확히 하나만 성공
    const race = await Promise.all(Array.from({ length: 6 }, () => h.mkdirOwned(parent, idOf(parent), "Music_Model")));
    assert.equal(race.filter((x) => x.ok).length, 1);
    assert.equal(race.filter((x) => !x.ok && x.code === "EEXIST").length, 5);
    assert.deepEqual(readdirSync(parent).sort(), ["Image_Model", "Music_Model"]);
    const tex = process.env.FMS_OWNER_TEST_EXE;
    if (tex) {
      // 작업 중 교체 — 생성 직후 대기 동안 부모 이름 바꾸기 실패, 요청은 성공
      const p2 = nodePath.join(work, "Root2");
      mkdirSync(p2);
      writeFileSync(tex + ".delay-ms", "1500");
      const th = createOwnerHelper({ exePath: tex, timeoutMs: 8000 });
      const pending = th.mkdirOwned(p2, idOf(p2), "Image_Model");
      await new Promise((res) => setTimeout(res, 600));
      assert.throws(() => renameSync(p2, p2 + "-moved"));
      const ok2 = await pending;
      assert.equal(ok2.ok, true);
      assert.equal(ok2.id, idOf(nodePath.join(p2, "Image_Model")));
      // 시간 초과 — 생성 직후 대기 중 끊김 → 불명·needsCheck, 남은 것은 그 이름 0 또는 1개뿐
      const p3 = nodePath.join(work, "Root3");
      mkdirSync(p3);
      writeFileSync(tex + ".delay-ms", "5000");
      const th2 = createOwnerHelper({ exePath: tex, timeoutMs: 500, exitGraceMs: 3000 });
      assert.deepEqual({ ...(await th2.mkdirOwned(p3, idOf(p3), "Music_Model")) }, UNKNOWN);
      const left = readdirSync(p3);
      assert.ok(left.length === 0 || (left.length === 1 && left[0] === "Music_Model"), JSON.stringify(left));
      rmSync(tex + ".delay-ms", { force: true });
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("W2 openOwned — 정확한 요청과 응답, 불확실한 응답은 needsCheck", async () => {
  const jobId = "A" + "_-0".repeat(21);
  const { h, rec } = mk(echo({ ok: true, result: { written: true } }));
  const result = await h.openOwned(ABS, PID, jobId);
  assert.deepEqual(result, { ok: true, written: true });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(rec.length, 1);
  assert.equal(rec[0].input(), JSON.stringify({ id: 1, op: "openOwned", args: { target: ABS, targetId: PID, jobId } }) + "\n");
  for (const code of ["BAD_ARGS", "ENOENT", "OWNER_MISMATCH", "UNSUPPORTED_VOLUME", "UNPROVABLE", "EEXIST", "BAD_OP"]) {
    assert.deepEqual(await mk(echo({ ok: false, code })).h.openOwned(ABS, PID, jobId), { ok: false, code, created: false }, code);
  }
  for (const b of [
    { ok: false, code: "IO" },
    { ok: false, code: "SOME_ERROR" },
    { ok: false, code: "EEXIST", path: ABS },
    { ok: true, result: {} },
    { ok: true, result: { written: false } },
    { ok: true, result: { written: 1 } },
    { ok: true, result: { written: true, jobId } },
  ]) {
    assert.deepEqual(await mk(echo(b)).h.openOwned(ABS, PID, jobId), UNKNOWN, JSON.stringify(b));
  }
  const duplicate = (c) => reply(c, '{"id":1,"ok":true,"result":{"written":true,"written":true}}\n');
  assert.deepEqual(await mk(duplicate).h.openOwned(ABS, PID, jobId), UNKNOWN);
  const exit1 = (c) => reply(c, '{"id":1,"ok":true,"result":{"written":true}}\n', 1);
  assert.deepEqual(await mk(exit1).h.openOwned(ABS, PID, jobId), UNKNOWN);
});

test("W2 openOwned — 잘못된 인자는 실행하지 않고, 중도 종료와 시간 초과는 재시도하지 않음", async () => {
  const bad = mk(() => {});
  for (const jobId of ["", "_leading", "-leading", "a/b", "a\\b", "a:b", "a.b", "a b", "job\n", "a\0b", "é", "a".repeat(65), null, 1]) {
    assert.deepEqual(await bad.h.openOwned(ABS, PID, jobId), { ok: false, code: "BAD_ARGS", created: false });
  }
  for (const [target, targetId] of [["relative", PID], ["D:relative", PID], [ABS, "1:0"], [ABS, "1:18446744073709551616"]]) {
    assert.deepEqual(await bad.h.openOwned(target, targetId, "ID"), { ok: false, code: "BAD_ARGS", created: false });
  }
  assert.equal(bad.rec.length, 0);
  const timeout = mk(() => {}, { platform: "linux", p: nodePath.win32, timeoutMs: 20, exitGraceMs: 20 });
  assert.deepEqual(await timeout.h.openOwned(ABS, PID, "ID"), UNKNOWN);
  assert.equal(timeout.rec.length, 1);
  const crash = mk((child) => reply(child, "", null, "SIGKILL"));
  assert.deepEqual(await crash.h.openOwned(ABS, PID, "ID"), UNKNOWN);
  assert.equal(crash.rec.length, 1);
});

const windowsFixtureAvailable = process.platform === "win32" && process.env.FMS_OWNER_EXE && process.env.FMS_OWNER_TESTROOT;

test("W2 실제 짝 — W1에서 얻은 정체성, 정확한 표식 바이트, 배타 생성", { skip: !windowsFixtureAvailable }, async () => {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const work = mkdtempSync(nodePath.join(root, "w2js-"));
  try {
    const h = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    const stat = statSyncBig(work);
    const { ok, id } = await h.mkdirOwned(work, `${stat.dev}:${stat.ino}`, "Image_Model");
    assert.equal(ok, true);
    const target = nodePath.join(work, "Image_Model");
    assert.deepEqual(await h.openOwned(target, "0:1", "Job_9-a"), { ok: false, code: "OWNER_MISMATCH", created: false });
    assert.deepEqual(readdirSync(target), []);
    const jobId = "Job_9-a";
    const race = await Promise.all(Array.from({ length: 6 }, () => h.openOwned(target, id, jobId)));
    assert.equal(race.filter((r) => r.ok && r.written === true).length, 1);
    assert.equal(race.filter((r) => r.code === "EEXIST" && r.created === false).length, 5);
    const name = MARKER_PREFIX + jobId;
    assert.deepEqual(readdirSync(target), [name]);
    assert.deepEqual(readFileSync(nodePath.join(target, name)), Buffer.from(jobId, "utf8"));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

async function checkInterruptedOwnedWrite(op, name, jobId) {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const work = mkdtempSync(nodePath.join(root, "owned-write-timeout-"));
  try {
    const exe = nodePath.join(work, "fms-owner-test.exe");
    copyFileSync(process.env.FMS_OWNER_TEST_EXE, exe);
    writeFileSync(exe + ".delay-ms", "8000");
    const target = nodePath.join(work, "Target");
    mkdirSync(target);
    const stat = statSyncBig(target);
    const id = `${stat.dev}:${stat.ino}`;
    let calls = 0;
    const h = createOwnerHelper({
      exePath: exe,
      timeoutMs: 3000,
      spawn(cmd, args, opts) {
        if (cmd === exe) calls++;
        return nodeSpawn(cmd, args, opts);
      },
    });
    const marker = nodePath.join(target, name);
    const pending = h[op](target, id, jobId);
    const deadline = Date.now() + 2000;
    while (!readdirSync(target).includes(name) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    assert.deepEqual(readdirSync(target), [name]);
    assert.throws(() => renameSync(target, target + "-moved"));
    assert.throws(() => renameSync(marker, marker + "-moved"));
    assert.deepEqual(await pending, UNKNOWN);
    assert.equal(calls, 1);
    assert.deepEqual(readdirSync(target), [name]);
    assert.equal(readFileSync(marker).length, 0);
    const prod = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    assert.deepEqual(await prod[op](target, id, jobId), { ok: false, code: "EEXIST", created: false });
    assert.equal(readFileSync(marker).length, 0);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

test("W2 실제 짝 — 생성 직후 중단된 표식은 남기고 재시도하지 않음", { skip: !(windowsFixtureAvailable && process.env.FMS_OWNER_TEST_EXE) }, async () => {
  await checkInterruptedOwnedWrite("openOwned", MARKER_PREFIX + "Interrupted", "Interrupted");
});

test("W3 createAdoptLock — 정확한 요청·잠금 ID와 응답, 불확실하면 needsCheck", async () => {
  const lockId = "3663679476:10414574138328951";
  const jobId = "A" + "_-0".repeat(21);
  const { h, rec } = mk(echo({ ok: true, result: { lockId } }));
  const result = await h.createAdoptLock(ABS, PID, jobId);
  assert.deepEqual(result, { ok: true, lockId });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(rec.length, 1);
  assert.equal(rec[0].input(), JSON.stringify({ id: 1, op: "createAdoptLock", args: { target: ABS, targetId: PID, jobId } }) + "\n");
  for (const code of ["BAD_ARGS", "ENOENT", "OWNER_MISMATCH", "UNSUPPORTED_VOLUME", "UNPROVABLE", "EEXIST", "BAD_OP"]) {
    assert.deepEqual(await mk(echo({ ok: false, code })).h.createAdoptLock(ABS, PID, jobId), { ok: false, code, created: false }, code);
  }
  for (const b of [
    { ok: false, code: "IO" },
    { ok: false, code: "UNLISTED" },
    { ok: false, code: "EEXIST", lockId },
    { ok: true, result: { id: lockId } },
    { ok: true, result: { lockId, written: true } },
    { ok: true, result: { lockId: null } },
    { ok: true, result: { lockId: "1:0" } },
    { ok: true, result: { lockId: "01:2" } },
    { ok: true, result: { lockId: "4294967296:2" } },
    { ok: true, result: { lockId: "1:18446744073709551616" } },
  ]) {
    assert.deepEqual(await mk(echo(b)).h.createAdoptLock(ABS, PID, jobId), UNKNOWN, JSON.stringify(b));
  }
  const duplicate = (c) => reply(c, '{"id":1,"ok":true,"result":{"lockId":"1:2","lockId":"1:2"}}\n');
  assert.deepEqual(await mk(duplicate).h.createAdoptLock(ABS, PID, jobId), UNKNOWN);
  const exit1 = (c) => reply(c, '{"id":1,"ok":true,"result":{"lockId":"1:2"}}\n', 1);
  assert.deepEqual(await mk(exit1).h.createAdoptLock(ABS, PID, jobId), UNKNOWN);
});

test("W3 createAdoptLock — 잘못된 인자는 실행 0, 중도 종료나 시간 초과는 재시도 0", async () => {
  const bad = mk(() => {});
  for (const jobId of ["", "_leading", "a/b", "a\\b", "a:b", "a.b", "a b", "job\n", "a\0b", "é", "a".repeat(65), null, 1]) {
    assert.deepEqual(await bad.h.createAdoptLock(ABS, PID, jobId), { ok: false, code: "BAD_ARGS", created: false });
  }
  for (const [target, targetId] of [["relative", PID], [ABS, "1:0"], [ABS, "1:18446744073709551616"]]) {
    assert.deepEqual(await bad.h.createAdoptLock(target, targetId, "ID"), { ok: false, code: "BAD_ARGS", created: false });
  }
  assert.equal(bad.rec.length, 0);
  const timeout = mk(() => {}, { platform: "linux", p: nodePath.win32, timeoutMs: 20, exitGraceMs: 20 });
  assert.deepEqual(await timeout.h.createAdoptLock(ABS, PID, "ID"), UNKNOWN);
  assert.equal(timeout.rec.length, 1);
  const crash = mk((child) => reply(child, "", null, "SIGKILL"));
  assert.deepEqual(await crash.h.createAdoptLock(ABS, PID, "ID"), UNKNOWN);
  assert.equal(crash.rec.length, 1);
});

test("W3 실제 짝 — 잠금 ID가 lstat과 같고 경합에서 한 요청만 쓰기", { skip: !windowsFixtureAvailable }, async () => {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const target = mkdtempSync(nodePath.join(root, "w3js-"));
  try {
    const { dev, ino } = lstatSync(target, { bigint: true });
    const targetId = `${dev}:${ino}`;
    const h = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    assert.deepEqual(await h.createAdoptLock(target, "0:1", "Other"), { ok: false, code: "OWNER_MISMATCH", created: false });
    assert.deepEqual(readdirSync(target), []);
    const jobs = Array.from({ length: 6 }, (_, i) => `Adopt-_${i}`);
    const attempts = await Promise.all(jobs.map((jobId) => h.createAdoptLock(target, targetId, jobId)));
    const winner = attempts.findIndex((r) => r.ok);
    assert.ok(winner >= 0);
    assert.equal(attempts.filter((r) => r.code === "EEXIST" && r.created === false).length, 5);
    assert.deepEqual(readdirSync(target), [ADOPT_LOCK_NAME]);
    const lock = nodePath.join(target, ADOPT_LOCK_NAME);
    const lstat = lstatSync(lock, { bigint: true });
    assert.equal(lstat.isFile(), true);
    assert.equal(lstat.isSymbolicLink(), false);
    assert.deepEqual(attempts[winner], { ok: true, lockId: `${lstat.dev}:${lstat.ino}` });
    assert.deepEqual(readFileSync(lock), Buffer.from(jobs[winner], "utf8"));
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("W3 실제 짝 — 생성 직후 중단된 잠금은 남기고 재시도하지 않음", { skip: !(windowsFixtureAvailable && process.env.FMS_OWNER_TEST_EXE) }, async () => {
  await checkInterruptedOwnedWrite("createAdoptLock", ADOPT_LOCK_NAME, "AdoptInterrupted");
});

test("W4 readAdoptLock — 정확한 요청과 ID·내용, 부재와 읽기 실패 구분", async () => {
  const lockId = "3663679476:10414574138328951";
  const jobId = "A" + "_-0".repeat(21);
  const { h, rec } = mk(echo({ ok: true, result: { lockId, jobId } }));
  const result = await h.readAdoptLock(ABS, PID);
  assert.deepEqual(result, { ok: true, lockId, jobId });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(rec.length, 1);
  assert.equal(rec[0].input(), JSON.stringify({ id: 1, op: "readAdoptLock", args: { target: ABS, targetId: PID } }) + "\n");
  for (const code of ["BAD_ARGS", "ENOENT", "OWNER_MISMATCH", "UNSUPPORTED_VOLUME", "UNPROVABLE", "IO", "BAD_OP"]) {
    assert.deepEqual(await mk(echo({ ok: false, code })).h.readAdoptLock(ABS, PID), { ok: false, code }, code);
  }
  for (const body of [
    { ok: false, code: "EEXIST" },
    { ok: false, code: "ENOENT", jobId },
    { ok: true, result: { lockId } },
    { ok: true, result: { lockId, jobId, exists: true } },
    { ok: true, result: { lockId: "1:0", jobId } },
    { ok: true, result: { lockId: "01:2", jobId } },
    { ok: true, result: { lockId, jobId: "" } },
    { ok: true, result: { lockId, jobId: "Job\n" } },
    { ok: true, result: { lockId, jobId: "Jobé" } },
    { ok: true, result: { lockId, jobId: "x".repeat(65) } },
  ]) {
    assert.deepEqual(await mk(echo(body)).h.readAdoptLock(ABS, PID), { ok: false, code: "IO" }, JSON.stringify(body));
  }
  const duplicate = (c) => reply(c, '{"id":1,"ok":true,"result":{"lockId":"1:2","jobId":"A","jobId":"A"}}\n');
  assert.deepEqual(await mk(duplicate).h.readAdoptLock(ABS, PID), { ok: false, code: "IO" });
  const exit1 = (c) => reply(c, '{"id":1,"ok":false,"code":"ENOENT"}\n', 1);
  assert.deepEqual(await mk(exit1).h.readAdoptLock(ABS, PID), { ok: false, code: "IO" });
});

test("W4 readAdoptLock — 잘못된 입력은 시작 0, 비정상 종료나 시간 초과는 재시도 0", async () => {
  const bad = mk(() => {});
  for (const [target, id] of [["relative", PID], ["D:relative", PID], [ABS, "1:0"], [ABS, "1:18446744073709551616"]]) {
    assert.deepEqual(await bad.h.readAdoptLock(target, id), { ok: false, code: "BAD_ARGS" });
  }
  assert.equal(bad.rec.length, 0);
  const timeout = mk(() => {}, { platform: "linux", p: nodePath.win32, timeoutMs: 20, exitGraceMs: 20 });
  assert.deepEqual(await timeout.h.readAdoptLock(ABS, PID), { ok: false, code: "IO" });
  assert.equal(timeout.rec.length, 1);
  const crash = mk((child) => reply(child, "", null, "SIGKILL"));
  assert.deepEqual(await crash.h.readAdoptLock(ABS, PID), { ok: false, code: "IO" });
  assert.equal(crash.rec.length, 1);
});

test("W4 실제 짝 — W3 잠금의 식별자·내용, W2 표식 보존, 대상 변경 구분", { skip: !windowsFixtureAvailable }, async () => {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const target = mkdtempSync(nodePath.join(root, "w4js-"));
  try {
    const { dev, ino } = lstatSync(target, { bigint: true });
    const targetId = `${dev}:${ino}`;
    const h = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    assert.deepEqual(await h.readAdoptLock(target, targetId), { ok: false, code: "ENOENT" });
    assert.deepEqual(await h.readAdoptLock(nodePath.join(target, "missing"), targetId), { ok: false, code: "OWNER_MISMATCH" });
    assert.deepEqual(await h.readAdoptLock(target, "0:1"), { ok: false, code: "OWNER_MISMATCH" });
    const jobId = "A" + "_-0".repeat(21);
    assert.deepEqual(await h.openOwned(target, targetId, jobId), { ok: true, written: true });
    const created = await h.createAdoptLock(target, targetId, jobId);
    assert.equal(created.ok, true);
    const lock = nodePath.join(target, ADOPT_LOCK_NAME);
    const marker = nodePath.join(target, MARKER_PREFIX + jobId);
    const now = lstatSync(lock, { bigint: true });
    const mtime = now.mtimeNs;
    assert.deepEqual(await h.readAdoptLock(target, targetId), { ok: true, lockId: `${now.dev}:${now.ino}`, jobId });
    assert.equal(created.lockId, `${now.dev}:${now.ino}`);
    assert.equal(lstatSync(lock, { bigint: true }).mtimeNs, mtime);
    assert.deepEqual(readFileSync(lock), Buffer.from(jobId, "utf8"));
    assert.deepEqual(readFileSync(marker), Buffer.from(jobId, "utf8"));
    assert.deepEqual(readdirSync(target).sort(), [ADOPT_LOCK_NAME, MARKER_PREFIX + jobId]);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("W5 listTargetChildren — 경로 없이 직계 항목만, 빈 목록과 실패 분리", async () => {
  const entries = [
    { name: "한글.txt", kind: "file", id: "3663679476:21" },
    { name: "Child", kind: "directory", id: "3663679476:22" },
  ];
  const { h, rec } = mk(echo({ ok: true, result: { entries } }));
  const result = await h.listTargetChildren(ABS, PID);
  assert.deepEqual(result, { ok: true, entries });
  assert.equal(Object.isFrozen(result.entries), true);
  assert.equal(Object.isFrozen(result.entries[0]), true);
  assert.equal(rec[0].input(), JSON.stringify({ id: 1, op: "listTargetChildren", args: { target: ABS, targetId: PID } }) + "\n");
  assert.deepEqual(await mk(echo({ ok: true, result: { entries: [] } })).h.listTargetChildren(ABS, PID), { ok: true, entries: [] });
  for (const code of ["BAD_ARGS", "BAD_OP", "OWNER_MISMATCH", "UNSUPPORTED_VOLUME", "UNPROVABLE", "IO"]) {
    assert.deepEqual(await mk(echo({ ok: false, code })).h.listTargetChildren(ABS, PID), { ok: false, code });
  }
  const [first, second] = entries;
  const invalid = [
    { entries: null }, { entries, path: ABS }, { entries: [...entries, { ...first, kind: "junction" }] },
    { entries: [{ ...first, rel: "Child" }] }, { entries: [{ ...first, id: "30:0" }] },
    { entries: [{ ...first, id: "1:3" }] },
    { entries: [second, { ...first, name: "child" }] }, { entries: [first, { ...second, id: first.id }] },
    { entries: Array.from({ length: 25 }, (_, i) => ({ ...first, name: `file-${i}`, id: `3663679476:${i + 1}` })) },
  ];
  for (const name of ["", ".", "..", "a/b", "b\\c", "D:stream", "A.", "A ", "A\0", "A\u202e", "\ud800", "A".repeat(129), "가".repeat(43), "NUL.txt", "COM1 .txt"]) {
    invalid.push({ entries: [{ ...first, name }] });
  }
  for (const body of invalid) {
    assert.deepEqual(await mk(echo({ ok: true, result: body })).h.listTargetChildren(ABS, PID), { ok: false, code: "IO" }, JSON.stringify(body));
  }
  const bad = mk(() => {});
  assert.deepEqual(await bad.h.listTargetChildren("relative", PID), { ok: false, code: "BAD_ARGS" });
  assert.deepEqual(await bad.h.listTargetChildren(ABS, "1:0"), { ok: false, code: "BAD_ARGS" });
  assert.equal(bad.rec.length, 0);
});

test("W5 listTargetChildren — LF 포함 4096바이트까지만 응답으로 처리", async () => {
  const json = '{"id":1,"ok":true,"result":{"entries":[]}}';
  const line = json.padEnd(4095) + "\n";
  assert.deepEqual(parseReply(Buffer.from(line), 1, "listTargetChildren"), { ok: true, entries: [] });
  const oversized = " " + line;
  assert.deepEqual(parseReply(Buffer.from(oversized), 1, "listTargetChildren"), { ok: false, code: "IO" });
  const test = mk((c) => reply(c, oversized), { platform: "linux", p: nodePath.win32, maxReplyBytes: 8192 });
  assert.deepEqual(await test.h.listTargetChildren(ABS, PID), { ok: false, code: "IO" });
  assert.equal(test.rec.length, 1);
  assert.equal(test.rec[0].child.killed.length, 1);
});

test("W5 실제 짝 — 검증된 빈 폴더·직계 ID와 W2~W4 보존, 응답 상한", { skip: !windowsFixtureAvailable }, async () => {
  const root = process.env.FMS_OWNER_TESTROOT;
  assert.ok(nodePath.isAbsolute(root) && /fms-owner/.test(root));
  const work = mkdtempSync(nodePath.join(root, "w5js-"));
  const idOf = (path) => {
    const { dev, ino } = lstatSync(path, { bigint: true });
    return `${dev}:${ino}`;
  };
  try {
    const target = nodePath.join(work, "Target");
    mkdirSync(target);
    const targetId = idOf(target);
    const h = createOwnerHelper({ exePath: process.env.FMS_OWNER_EXE });
    assert.deepEqual(await h.listTargetChildren(target, targetId), { ok: true, entries: [] });
    assert.deepEqual(await h.listTargetChildren(target, "0:1"), { ok: false, code: "OWNER_MISMATCH" });
    const nested = nodePath.join(target, "Child");
    mkdirSync(nested);
    const ignored = nodePath.join(nested, "가".repeat(43));
    writeFileSync(ignored, "nested");
    const job = "Job_5";
    assert.deepEqual(await h.openOwned(target, targetId, job), { ok: true, written: true });
    const created = await h.createAdoptLock(target, targetId, job);
    assert.equal(created.ok, true);
    const marker = MARKER_PREFIX + job;
    assert.deepEqual(await h.listTargetChildren(target, targetId), {
      ok: true,
      entries: [
        { name: ADOPT_LOCK_NAME, kind: "file", id: idOf(nodePath.join(target, ADOPT_LOCK_NAME)) },
        { name: marker, kind: "file", id: idOf(nodePath.join(target, marker)) },
        { name: "Child", kind: "directory", id: idOf(nested) },
      ],
    });
    assert.deepEqual(await h.readAdoptLock(target, targetId), { ok: true, lockId: created.lockId, jobId: job });
    assert.equal(readFileSync(ignored, "utf8"), "nested");
    assert.equal(readFileSync(nodePath.join(target, marker), "utf8"), job);
    const escaped = nodePath.join(work, "Oversize");
    mkdirSync(escaped);
    const largeNames = Array.from({ length: 8 }, (_, i) => `F${i}-${"&".repeat(125)}`);
    for (const name of largeNames) writeFileSync(nodePath.join(escaped, name), "keep");
    assert.deepEqual(await h.listTargetChildren(escaped, idOf(escaped)), { ok: false, code: "UNPROVABLE" });
    assert.deepEqual(readdirSync(escaped).sort(), largeNames);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
