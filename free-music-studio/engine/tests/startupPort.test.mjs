// ENGINE-STARTUP-P5-PORT-FIXTURE(Master msg_e585e3cba4d1) — 실제 자식 프로세스 두 개로 시작 소유권 경합·인계 시험.
// 127.0.0.1에 OS가 고른 임시 포트(운영 47821 아님), mkdtemp 시험 폴더의 합성 파일만 쓴다. 이 시험이 만든 자식만 끄고,
// 모든 대기는 시간 제한, 끝나거나 실패하면 남은 자식·임시 폴더를 정리한다.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CHILD = fileURLToPath(new URL("./startupPortChild.mjs", import.meta.url));
const WAIT_MS = 15_000;
const children = new Set();
const dirs = new Set();

// P5-CLEANUP(Master msg_95394b1f7045): 끝·실패 때 추적한 시험 자식만 정리하고 실제 종료를 확인한 뒤, 검증한 시험 폴더만 지운다.
// 정리 오류는 숨기지 않고 모아서 실패로 보고한다.
after(async () => {
  const errors = await cleanupAll();
  if (errors.length) throw new Error(`시험 정리 실패: ${errors.join(" / ")}`);
});

/** 시간 제한 — 성공·오류 어느 쪽이든 타이머를 해제한다 */
async function withTimeout(promise, ms, message) {
  let t;
  try {
    return await Promise.race([promise, new Promise((_, j) => (t = setTimeout(() => j(new Error(message)), ms)))]);
  } finally {
    clearTimeout(t);
  }
}
const isDone = (c) => c.exitCode !== null || c.signalCode !== null || !!c.spawnError;

/** 시험 자식 하나 멈추기 — close 요청 → graceMs 안에 안 끝나면 SIGKILL → killMs 안에 실제 종료 확인(못 하면 오류) */
async function stopChild(c, { graceMs = 3000, killMs = 10_000 } = {}) {
  if (!children.has(c)) throw new Error("이 시험이 만든 자식이 아닙니다.");
  if (isDone(c)) return { forced: false, ...(await c.exited) };
  try {
    c.stdin.write("close\n");
  } catch {}
  try {
    return { forced: false, ...(await withTimeout(c.exited, graceMs, "close 시간 초과")) };
  } catch {
    c.kill("SIGKILL");
    return { forced: true, ...(await withTimeout(c.exited, killMs, `강제 종료 뒤에도 끝나지 않음(pid ${c.pid})`)) };
  }
}

/** 이 시험이 mkdtemp로 만든 폴더만 — os.tmpdir() 바로 아래·fms-port-fixture- 접두사 확인 뒤 삭제, 삭제 후 없음 확인 */
async function removeTempDir(d) {
  const abs = path.resolve(d);
  if (path.dirname(abs) !== path.resolve(os.tmpdir()) || !path.basename(abs).startsWith("fms-port-fixture-")) throw new Error(`시험 폴더가 아님: ${abs}`);
  await rm(abs, { recursive: true, force: true });
  const gone = await stat(abs).then(() => false, (e) => e.code === "ENOENT");
  if (!gone) throw new Error(`시험 폴더가 남음: ${abs}`);
  dirs.delete(d);
}

/**
 * 정리(P5-KEEPDIR, Master msg_d911c8024fb7) — 자식마다 멈추고, 실제 종료를 확인하지 못한 자식이 쓰던 폴더(c.dir)는 보존·오류 보고.
 * 종료가 확인된 자식들만 쓰던 추적 폴더만 지운다(같은 폴더를 여러 자식이 쓰면 하나라도 미확인이면 보존).
 * 시험에서 멈추기·지우기·목록을 대역으로 바꿀 수 있다.
 */
async function cleanupAll({ stop = (c) => stopChild(c, { graceMs: 2000 }), removeDir = removeTempDir, childSet = children, dirSet = dirs } = {}) {
  const errors = [];
  const keep = new Set();
  for (const c of childSet) {
    try {
      await stop(c);
    } catch (e) {
      errors.push(e.message);
      if (c.dir) keep.add(path.resolve(c.dir));
    }
  }
  for (const d of [...dirSet]) {
    if (keep.has(path.resolve(d))) {
      errors.push(`종료 미확인 자식이 쓰던 시험 폴더를 보존함: ${d}`);
      continue;
    }
    try {
      await removeDir(d);
    } catch (e) {
      errors.push(e.message);
    }
  }
  return errors;
}

/** OS가 고른 빈 임시 포트 */
async function freePort() {
  const s = net.createServer();
  await new Promise((r, j) => s.listen(0, "127.0.0.1", r).once("error", j));
  const { port } = s.address();
  await new Promise((r) => s.close(r));
  assert.notEqual(port, 47821);
  return port;
}
async function tempDir() {
  const d = await mkdtemp(path.join(os.tmpdir(), "fms-port-fixture-"));
  dirs.add(d);
  return d;
}

/** 자식 하나 — events: stdout JSON 줄 목록 */
function spawnChild(port, dir, { execPath = process.execPath } = {}) {
  const c = spawn(execPath, [CHILD], {
    env: { ...process.env, FMS_PORT_FIXTURE: "1", FMS_PORT_FIXTURE_PORT: String(port), FMS_PORT_FIXTURE_DIR: dir },
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  children.add(c);
  c.dir = dir; // 정리 때 종료 미확인이면 이 폴더는 보존
  c.events = [];
  c.stderrText = "";
  let buf = "";
  c.stdout.setEncoding("utf8");
  c.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) c.events.push(JSON.parse(line));
      c.emit("event");
    }
  });
  c.stderr.setEncoding("utf8");
  c.stderr.on("data", (d) => (c.stderrText += d));
  // 끝남 = exit 또는 spawn 실패(error) — 실패해도 대기가 걸려 있지 않게
  c.exited = new Promise((r) => {
    c.once("exit", (code, signal) => r({ code, signal }));
    c.once("error", (e) => {
      c.spawnError = e;
      r({ code: null, signal: null, error: e.code ?? "spawn-error" });
      c.emit("exit-like");
    });
  });
  c.stdin.on("error", () => {}); // 끝난 자식에 쓰기(EPIPE) 무시
  return c;
}
/** 조건이 맞는 사건이 올 때까지(시간 제한) */
function waitEvent(c, pred, ms = WAIT_MS) {
  return new Promise((resolve, reject) => {
    const check = () => {
      const e = c.events.find(pred);
      if (e) {
        cleanup();
        resolve(e);
      }
    };
    const onExit = () => setImmediate(() => {
      check();
      cleanup();
      reject(new Error(`자식이 끝남(사건 없음): ${JSON.stringify(c.events)} ${c.stderrText}`));
    });
    const t = setTimeout(() => {
      cleanup();
      reject(new Error(`시간 초과: ${JSON.stringify(c.events)} ${c.stderrText}`));
    }, ms);
    const cleanup = () => {
      clearTimeout(t);
      c.off("event", check);
      c.off("exit", onExit);
      c.off("exit-like", onExit);
    };
    c.on("event", check);
    c.once("exit", onExit);
    c.once("exit-like", onExit);
    if (c.spawnError) return onExit();
    check();
  });
}
const waitExit = (c, ms = WAIT_MS) => withTimeout(c.exited, ms, `종료 시간 초과(pid ${c.pid})`);
const send = (c, cmd) => {
  try {
    c.stdin.write(`${cmd}\n`);
  } catch {}
};

/** 시험 폴더 상태(파일 이름 → 내용) */
async function snapshot(dir) {
  const out = {};
  for (const f of (await readdir(dir)).sort()) out[f] = await readFile(path.join(dir, f), "utf8");
  return out;
}
/** 소유 중 상태 확인 — 시작 리스너의 준비 응답 */
function getStatus(port) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/status", timeout: 5000 }, (res) => {
      let b = "";
      res.on("data", (d) => (b += d));
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(b) }));
    });
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
  });
}

test("두 자식 동시 경합(5회) — 승자 하나, 패자는 EADDRINUSE·종료 3·쓰기/로그/도구/kill 0", { timeout: 120_000 }, async () => {
  for (let round = 0; round < 5; round++) {
    const port = await freePort();
    const dir = await tempDir();
    const a = spawnChild(port, dir);
    const b = spawnChild(port, dir);
    await Promise.all([waitEvent(a, (e) => e.event === "ready"), waitEvent(b, (e) => e.event === "ready")]);
    send(a, "go");
    send(b, "go");
    const outcome = (c) => waitEvent(c, (e) => e.event === "claimed" || e.event === "claim-failed");
    const [ea, eb] = await Promise.all([outcome(a), outcome(b)]);
    const winners = [[a, ea], [b, eb]].filter(([, e]) => e.event === "claimed");
    const losers = [[a, ea], [b, eb]].filter(([, e]) => e.event === "claim-failed");
    assert.equal(winners.length, 1, `round ${round}: ${JSON.stringify([ea, eb])}`);
    assert.equal(losers.length, 1);
    const [win] = winners[0];
    const [lose, le] = losers[0];
    assert.equal(le.code, "EADDRINUSE");
    assert.deepEqual(await waitExit(lose), { code: 3, signal: null });
    // 패자 흔적 0 — 파일 이름·내용 어디에도 패자 pid 없음
    const snap = await snapshot(dir);
    assert.deepEqual(Object.keys(snap), [`owner-${win.pid}.json`, "fake-effects.txt", "log.txt"].sort());
    assert.equal(snap["log.txt"], `claimed ${win.pid}\n`);
    assert.equal(snap["fake-effects.txt"], `tools ${win.pid}\nkill-stale ${win.pid}\n`);
    assert.ok(!JSON.stringify(snap).includes(String(lose.pid)));
    // 승자는 실제로 연결 문을 열고 준비 응답(초기화 전)
    const st = await getStatus(port);
    assert.deepEqual([st.status, st.body.ready], [200, false]);
    send(win, "close");
    await waitEvent(win, (e) => e.event === "released");
    assert.deepEqual(await waitExit(win), { code: 0, signal: null });
  }
});

test("정상 닫기 인계 — 승자가 release하고 끝나면 새 자식이 같은 포트를 다시 잡음, 기존 파일 그대로", { timeout: 60_000 }, async () => {
  const port = await freePort();
  const dir = await tempDir();
  const a = spawnChild(port, dir);
  await waitEvent(a, (e) => e.event === "ready");
  send(a, "go");
  await waitEvent(a, (e) => e.event === "claimed");
  const before = await snapshot(dir);
  send(a, "close");
  assert.deepEqual(await waitExit(a), { code: 0, signal: null });
  const b = spawnChild(port, dir);
  await waitEvent(b, (e) => e.event === "ready");
  send(b, "go");
  await waitEvent(b, (e) => e.event === "claimed");
  const after1 = await snapshot(dir);
  assert.equal(after1[`owner-${a.pid}.json`], before[`owner-${a.pid}.json`]); // 앞 주인 파일 보존
  assert.equal(after1["log.txt"], `claimed ${a.pid}\nclaimed ${b.pid}\n`);
  send(b, "close");
  await waitExit(b);
});

test("강제 종료 인계 — 이 시험이 만든 승자만 강제로 끄면 포트가 풀려 새 자식이 잡음, 파일 보존", { timeout: 60_000 }, async () => {
  const port = await freePort();
  const dir = await tempDir();
  const a = spawnChild(port, dir);
  await waitEvent(a, (e) => e.event === "ready");
  send(a, "go");
  await waitEvent(a, (e) => e.event === "claimed");
  const before = await snapshot(dir);
  a.kill("SIGKILL"); // 윈도우는 TerminateProcess — 신호 처리·release 없이 끝남
  const ex = await waitExit(a);
  assert.ok(ex.code !== 0 || ex.signal);
  const b = spawnChild(port, dir);
  await waitEvent(b, (e) => e.event === "ready");
  send(b, "go");
  await waitEvent(b, (e) => e.event === "claimed");
  const after1 = await snapshot(dir);
  for (const [f, text] of Object.entries(before)) assert.ok(after1[f].startsWith(text), f); // 앞 주인 기록 그대로(뒤에 새 주인 줄만 덧붙음)
  send(b, "close");
  await waitExit(b);
});

test("fixture 안전 — 시험 환경값 없이 실행하면 아무것도 하지 않고 종료 0", { timeout: 30_000 }, async () => {
  const c = spawn(process.execPath, [CHILD], { env: { ...process.env, FMS_PORT_FIXTURE: "" }, stdio: "ignore", windowsHide: true });
  children.add(c);
  c.exited = new Promise((res) => c.once("exit", (code, signal) => res({ code, signal })));
  assert.deepEqual(await waitExit(c), { code: 0, signal: null });
});

test("지연·실패 정리 — 정상 종료 요청을 무시하는 시험 자식은 강제 종료·실제 종료 확인 뒤 포트가 풀리고, 시험 폴더는 검증 후 삭제", { timeout: 60_000 }, async () => {
  const port = await freePort();
  const dir = await tempDir();
  const a = spawnChild(port, dir);
  await waitEvent(a, (e) => e.event === "ready");
  send(a, "go");
  await waitEvent(a, (e) => e.event === "claimed");
  send(a, "ignore-close");
  await waitEvent(a, (e) => e.event === "ignoring-close");
  const t0 = Date.now();
  const r = await stopChild(a, { graceMs: 500 });
  assert.equal(r.forced, true);
  assert.ok(isDone(a));
  assert.ok(a.events.some((e) => e.event === "close-ignored")); // close를 받았지만 무시 → 강제 종료 경로
  assert.ok(Date.now() - t0 < 10_000);
  // 이미 끝난 자식은 바로 돌아옴(다시 끄지 않음)
  assert.equal((await stopChild(a)).forced, false);
  // 포트 재획득
  const b = spawnChild(port, dir);
  await waitEvent(b, (e) => e.event === "ready");
  send(b, "go");
  await waitEvent(b, (e) => e.event === "claimed");
  assert.equal((await stopChild(b)).forced, false); // 정상 close
  // 이 시험 폴더만 검증 후 삭제, 삭제 확인
  await removeTempDir(dir);
  assert.equal(await stat(dir).then(() => true, () => false), false);
  // 시험 폴더가 아닌 경로는 지우지 않음
  await assert.rejects(removeTempDir(os.tmpdir()), /시험 폴더가 아님/);
  await assert.rejects(removeTempDir(path.join(os.tmpdir(), "other-dir")), /시험 폴더가 아님/);
});

test("spawn 실패 — 실행 파일이 없어도 대기가 걸리지 않고 바로 실패로 끝남", { timeout: 30_000 }, async () => {
  const dir = await tempDir();
  const c = spawnChild(await freePort(), dir, { execPath: path.join(dir, "no-such-node.exe") });
  const t0 = Date.now();
  await assert.rejects(waitEvent(c, (e) => e.event === "ready"), /자식이 끝남/);
  const ex = await waitExit(c);
  assert.equal(ex.error, "ENOENT");
  assert.ok(Date.now() - t0 < 5000);
  assert.equal((await stopChild(c)).forced, false);
});

test("종료 미확인 자식의 폴더 보존(P5-KEEPDIR) — 공유 폴더의 두 자식 중 하나라도 종료 미확인이면 그 폴더는 남기고 오류 보고, 다른 폴더만 삭제", { timeout: 30_000 }, async () => {
  const shared = await tempDir();
  const other = await tempDir();
  // 대역 자식(실제 프로세스 아님) — 공유 폴더에 둘, 다른 폴더에 하나
  const ok1 = { name: "ok1", dir: shared };
  const stuck = { name: "stuck", dir: shared };
  const ok2 = { name: "ok2", dir: other };
  const stopped = [];
  const stop = async (c) => {
    stopped.push(c.name);
    if (c === stuck) throw new Error("강제 종료 뒤에도 끝나지 않음(대역)");
  };
  const removed = [];
  const removeDir = async (d) => {
    removed.push(d);
    await removeTempDir(d);
  };
  const errors = await cleanupAll({ stop, removeDir, childSet: new Set([ok1, stuck, ok2]), dirSet: new Set([shared, other]) });
  assert.deepEqual(stopped, ["ok1", "stuck", "ok2"]); // 실패가 있어도 나머지 자식은 계속 정리
  assert.deepEqual(removed, [other]);
  assert.equal(await stat(shared).then(() => true, () => false), true); // 보존
  assert.equal(await stat(other).then(() => true, () => false), false); // 삭제됨
  assert.deepEqual(errors, ["강제 종료 뒤에도 끝나지 않음(대역)", `종료 미확인 자식이 쓰던 시험 폴더를 보존함: ${shared}`]);
  // 모두 종료 확인되면 공유 폴더도 정상 삭제(기존 정리 동작 유지)
  const errors2 = await cleanupAll({ stop: async () => {}, childSet: new Set([ok1, stuck]), dirSet: new Set([shared]) });
  assert.deepEqual(errors2, []);
  assert.equal(await stat(shared).then(() => true, () => false), false);
  // 폴더 기록이 없는 자식이 실패해도 추적 폴더 판단에 영향 없음, 추적 밖 경로는 지우지 않음
  const third = await tempDir();
  const errors3 = await cleanupAll({ stop: async () => Promise.reject(new Error("실패")), childSet: new Set([{ name: "nodir" }]), dirSet: new Set([third]) });
  assert.deepEqual(errors3, ["실패"]);
  assert.equal(await stat(third).then(() => true, () => false), false);
});
