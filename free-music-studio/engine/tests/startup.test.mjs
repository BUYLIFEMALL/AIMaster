// ENGINE-STARTUP-OWNERSHIP-P1 — 시작 소유권 시험(가짜 서버 주입, 실제 포트·사용자 폴더·음악 엔진 0)
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { claimFailureLines, createInitGuard, createStartupOwner, STARTING_MESSAGE } from "../src/startup.mjs";

const err = (code) => Object.assign(new Error(code), { code });
const SITE = "http://localhost:3000"; // 개발 주소(허용 출처)

/** 가짜 서버 — mode: "listen"(다음 차례에 listening) | { error: code }(다음 차례에 error) | "throw"(listen 동기 예외) | "manual"(직접 신호) */
function fakeServerFactory(mode) {
  const made = [];
  const createServer = (listener) => {
    const s = new EventEmitter();
    s.listener = listener;
    s.listenCalls = [];
    s.closed = false;
    s.listen = (port, host) => {
      s.listenCalls.push([port, host]);
      if (mode === "throw") throw err("ERR_SOCKET_BAD_PORT");
      if (mode === "listen") process.nextTick(() => s.emit("listening"));
      else if (mode && mode.error) process.nextTick(() => s.emit("error", err(mode.error)));
    };
    s.close = (cb) => {
      s.closed = true;
      cb?.();
    };
    s.connectionsClosed = 0;
    s.closeAllConnections = () => {
      s.connectionsClosed += 1;
    };
    made.push(s);
    return s;
  };
  return { createServer, made };
}

/** 가짜 요청·응답으로 서버 핸들러를 부른다 */
async function call(server, method, url, origin) {
  const res = { status: 0, headers: {}, body: "" };
  await new Promise((resolve) => {
    const r = {
      writeHead(st, h) {
        res.status = st;
        res.headers = h ?? {};
      },
      end(b) {
        res.body = b ?? "";
        resolve();
      },
    };
    server.listener({ method, url, headers: origin ? { origin } : {} }, r);
  });
  res.json = res.body ? JSON.parse(res.body) : null;
  return res;
}

const ownerWith = (mode, state = { ready: false, stage: "시작 중" }) => {
  const f = fakeServerFactory(mode);
  const owner = createStartupOwner({ port: 47821, version: "9.9.9", getState: () => state, createServer: f.createServer });
  return { owner, server: f.made[0], state };
};

test("정상 순서 — listening 뒤 소유, 초기화 전에는 상태 확인만, 핸들러를 켜면 정상 요청이 그쪽으로", async () => {
  const { owner, server, state } = ownerWith("listen");
  assert.equal(owner.claimed, false);
  await owner.claim();
  assert.deepEqual(server.listenCalls, [[47821, "127.0.0.1"]]);
  assert.deepEqual([owner.claimed, owner.active], [true, false]);
  // 초기화 중 상태 — 지금 상태를 그대로(진행 단계 바뀌면 따라감), ready는 항상 false
  state.stage = "보관함 읽는 중";
  const st = await call(server, "GET", "/status", SITE);
  assert.equal(st.status, 200);
  assert.deepEqual(st.json, { name: "AI 무료음악 자동화 엔진", version: "9.9.9", ready: false, stage: "보관함 읽는 중" });
  assert.equal(st.headers["Access-Control-Allow-Origin"], SITE);
  // 출처 없는 상태 확인(데스크톱 실행기)도 됨
  assert.equal((await call(server, "GET", "/status")).status, 200);
  // 연결·쓰기·프로세스 제어 등 정상 요청은 503 고정 문구
  for (const [m, u] of [["POST", "/pair"], ["POST", "/queue"], ["POST", "/storage/move"], ["DELETE", "/library/abc"], ["GET", "/queue"], ["POST", "/model-root/apply"]]) {
    const r = await call(server, m, u, SITE);
    assert.deepEqual([r.status, r.json], [503, { error: STARTING_MESSAGE }], `${m} ${u}`);
  }
  assert.equal((await call(server, "OPTIONS", "/pair", SITE)).status, 204);
  assert.equal((await call(server, "GET", "/status", "https://evil.example")).status, 403);
  // 정상 핸들러로 바꾸면 모든 요청이 그쪽으로
  const seen = [];
  owner.activate((req, res) => {
    seen.push(`${req.method} ${req.url}`);
    res.writeHead(200, {});
    res.end("{}");
  });
  assert.equal(owner.active, true);
  await call(server, "POST", "/pair", SITE);
  await call(server, "GET", "/status", SITE);
  assert.deepEqual(seen, ["POST /pair", "GET /status"]);
});

test("연결 문을 잡지 못하면(EADDRINUSE·EACCES·동기 예외) 거절·소유 0·핸들러 켜기 불가", async () => {
  for (const mode of [{ error: "EADDRINUSE" }, { error: "EACCES" }, "throw"]) {
    const { owner, server } = ownerWith(mode);
    const code = await owner.claim().then(
      () => "resolved",
      (e) => e.code
    );
    assert.equal(code, mode === "throw" ? "ERR_SOCKET_BAD_PORT" : mode.error);
    assert.equal(owner.claimed, false);
    assert.throws(() => owner.activate(() => {}), /연결 문을 잡기 전/);
    assert.equal(server.listenerCount("error") + server.listenerCount("listening"), 0); // 기다리던 리스너 정리
    await owner.release(); // 잡지 못했으면 닫을 것 없음
    assert.equal(server.closed, false);
  }
});

test("지연 listening — 신호가 올 때까지 소유하지 않음, 두 번 잡기 거절", async () => {
  const { owner, server } = ownerWith("manual");
  let settled = false;
  const p = owner.claim().then(() => (settled = true));
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual([settled, owner.claimed], [false, false]);
  assert.throws(() => owner.activate(() => {}));
  await assert.rejects(owner.claim(), /이미/);
  server.emit("listening");
  await p;
  assert.deepEqual([settled, owner.claimed], [true, true]);
  // listening 뒤에 온 error는 claim에 영향 없음(리스너 제거됨)
  assert.equal(server.listenerCount("error"), 0);
});

test("패배 쪽 — 연결 문을 못 잡으면 초기화 동작(쓰기·기록·끄기·받기) 0", async () => {
  // main.mjs와 같은 모양: claim 실패면 종료, 성공해야 init
  const run = async (mode) => {
    const calls = [];
    const { owner } = ownerWith(mode);
    try {
      await owner.claim();
    } catch {
      return calls;
    }
    for (const step of ["mkdir", "library.init", "settleImageDir", "queue.load", "activate", "ensureTools", "aceLog", "killStale", "startMusic"]) calls.push(step);
    return calls;
  };
  assert.deepEqual(await run({ error: "EADDRINUSE" }), []);
  assert.deepEqual(await run({ error: "EACCES" }), []);
  assert.deepEqual(await run("throw"), []);
  assert.equal((await run("listen")).length, 9);
});

test("초기화 실패 — 안내·정리·소유권 해제 뒤 종료 코드 1, 한 번만, 해제 뒤에는 반응 0", async () => {
  const { owner, server } = ownerWith("listen");
  await owner.claim();
  const proc = new EventEmitter();
  const logs = [];
  const exits = [];
  let cleaned = 0;
  const guard = createInitGuard({ owner, log: (s) => logs.push(s), exit: (c) => exits.push(c), proc, cleanup: () => cleaned++ });
  guard.install();
  proc.emit("uncaughtException", new Error("보관함 설정을 읽지 못함"));
  proc.emit("unhandledRejection", new Error("두 번째"));
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(logs, ["⚠ 엔진을 준비하지 못했습니다: 보관함 설정을 읽지 못함"]);
  assert.deepEqual([cleaned, exits, server.closed, owner.claimed], [1, [1], true, false]);
  assert.equal(server.connectionsClosed, 1); // 열려 있던 연결 종료 + 포트 해제(close)
  // 해제 뒤 같은 소유자에 정상 핸들러를 켤 수 없음
  assert.throws(() => owner.activate(() => {}));
  // 종료(exit)는 해제가 끝난 뒤에 — 해제가 늦어도 순서 유지
  {
    const f = fakeServerFactory("listen");
    const o = createStartupOwner({ port: 47821, version: "x", getState: () => ({}), createServer: f.createServer });
    await o.claim();
    const order = [];
    const srv = f.made[0];
    srv.close = (cb) => {
      order.push("close");
      setTimeout(() => {
        order.push("closed");
        cb();
      }, 10);
    };
    const p2 = new EventEmitter();
    createInitGuard({ owner: o, log: () => {}, exit: (c) => order.push(`exit ${c}`), proc: p2 }).install();
    p2.emit("uncaughtException", new Error("x"));
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(order, ["close", "closed", "exit 1"]);
  }
  // 해제(uninstall)한 보호는 반응하지 않음
  const proc2 = new EventEmitter();
  const { owner: o2 } = ownerWith("listen");
  await o2.claim();
  const ex2 = [];
  const g2 = createInitGuard({ owner: o2, log: () => {}, exit: (c) => ex2.push(c), proc: proc2 });
  g2.install();
  g2.uninstall();
  assert.equal(proc2.listenerCount("uncaughtException") + proc2.listenerCount("unhandledRejection"), 0);
  assert.equal(o2.claimed, true);
  assert.deepEqual(ex2, []);
});

test("연결 문 실패 안내 — 0.8.8 문구 그대로", () => {
  assert.deepEqual(claimFailureLines(err("EADDRINUSE"), 47821), [
    "\n⚠ 엔진이 이미 켜져 있습니다(연결 문 47821번을 다른 엔진이 쓰는 중).",
    "   예전 엔진 창을 닫고 다시 실행해 주세요. 창이 안 보이면 PowerShell에서:",
    "   netstat -ano | findstr 47821   → 맨 끝 숫자(PID)를 확인한 뒤   taskkill /PID <숫자> /T /F",
  ]);
  assert.deepEqual(claimFailureLines(err("EACCES"), 47821), ["⚠ 연결 문을 열지 못했습니다: EACCES"]);
});

test("main.mjs 시작 순서 — 연결 문 소유 전에는 읽기만, 쓰기·받기·끄기·음악 시작은 소유 뒤, 정상 핸들러는 초기화 뒤", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/main.mjs", import.meta.url)), "utf8");
  const at = (s) => {
    const i = src.indexOf(s);
    assert.ok(i >= 0, `없음: ${s}`);
    return i;
  };
  const claim = at("await owner.claim()");
  const guard = at("initGuard.install()");
  const activate = at("owner.activate(gateway.listeners(\"request\")[0])");
  // 소유 전 최상위(들여쓰기 없는 줄)의 await는 읽기 두 가지뿐
  // 함수 정의 줄(= async (…) => / async function)은 실행이 아니므로 뺀다
  const topLines = src.slice(0, claim).split("\n").filter((l) => /^\S/.test(l) && !/=\s*async\s*\(|^async function|^function /.test(l));
  const before = topLines.filter((l) => /\bawait\b/.test(l));
  // P2-FRESH(Master msg_76a1df708b2c): 설정 읽기도 소유 뒤로 옮겨 소유 전 최상위 await는 하나(빈 번호 고르기)만
  assert.deepEqual(before.map((l) => l.trim()), ["const ACESTEP_PORT = await pickFreePort();"]);
  assert.doesNotMatch(src, /startSettings/);
  // 기동 설정 한 번 읽기는 소유·보관함 초기화 뒤, 그림 폴더 정리(경로 처음 쓰기) 직전
  const boot = at("const boot = bootSettings(bootGate.open ? await engineSettings.status()");
  assert.ok(boot > guard && boot > at("await library.init();") && boot < at("await settleImageDir({") && boot < activate);
  assert.equal(src.split("await engineSettings.status()").length - 1, 1);
  // 소유 전 최상위 줄에 쓰기·끄기·받기·로그 열기 호출 없음
  for (const l of topLines) assert.doesNotMatch(l, /\b(mkdir|writeFile|createWriteStream|killStaleAcestep|ensureTools|startMusicEngine|library\.init|settleImageDir)\(/, l);
  // 초기화 쓰기는 소유(보호 설치) 뒤·핸들러 켜기 앞
  for (const s of ["await mkdir(dataDir, { recursive: true });", "await library.init();", "await settleImageDir({", "await queue.load();", "await scopedQueue.load()"]) {
    const i = at(s);
    assert.ok(i > guard && i < activate, s);
  }
  assert.ok(claim < guard && guard < activate);
  // 받기·음악 시작은 핸들러를 켠 뒤(맨 끝 시작 묶음)
  for (const s of ["if (!hasUv()) await ensureTools(", "if (!ffmpeg) await ensureTools(", "    await startMusicEngine();\n    logLine(\"✔ 준비됨"]) assert.ok(at(s) > activate, s);
  // 게이트웨이 서버를 따로 listen하지 않음(연결 문은 owner 하나)
  assert.doesNotMatch(src, /gateway\.listen\(|\.listen\(GATEWAY_PORT/);
  assert.ok(at("initGuard.uninstall()") > activate);
});
