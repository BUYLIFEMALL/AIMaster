// ENGINE-STARTUP-P5-PORT-FIXTURE(Master msg_e585e3cba4d1) — 실제 자식 프로세스 두 개로 시작 소유권 경합·인계 시험.
// 127.0.0.1에 OS가 고른 임시 포트(운영 47821 아님), mkdtemp 시험 폴더의 합성 파일만 쓴다. 이 시험이 만든 자식만 끄고,
// 모든 대기는 시간 제한, 끝나거나 실패하면 남은 자식·임시 폴더를 정리한다.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CHILD = fileURLToPath(new URL("./startupPortChild.mjs", import.meta.url));
const WAIT_MS = 15_000;
const children = new Set();
const dirs = new Set();

after(async () => {
  for (const c of children) if (c.exitCode === null && c.signalCode === null) c.kill("SIGKILL");
  for (const d of dirs) await rm(d, { recursive: true, force: true }).catch(() => {});
});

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
function spawnChild(port, dir) {
  const c = spawn(process.execPath, [CHILD], {
    env: { ...process.env, FMS_PORT_FIXTURE: "1", FMS_PORT_FIXTURE_PORT: String(port), FMS_PORT_FIXTURE_DIR: dir },
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  children.add(c);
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
  c.exited = new Promise((r) => c.once("exit", (code, signal) => r({ code, signal })));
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
    };
    c.on("event", check);
    c.once("exit", onExit);
    check();
  });
}
const waitExit = (c, ms = WAIT_MS) => Promise.race([c.exited, new Promise((_, j) => setTimeout(() => j(new Error("종료 시간 초과")), ms))]);
const send = (c, cmd) => c.stdin.write(`${cmd}\n`);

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
  const r = await new Promise((res) => c.once("exit", (code) => res(code)));
  assert.equal(r, 0);
});
