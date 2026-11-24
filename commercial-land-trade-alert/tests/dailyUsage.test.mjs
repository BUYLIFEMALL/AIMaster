// 오늘 수집 사용량 웹 표시(2026-11-24): 계정 일치 때만 숫자, 「모름」과 실제 0 구분, 확장은 숫자만 넘김, 한도 판정은 기존 값 그대로
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { readDailyUsage } from "../src/lib/dailyUsage.ts";

const ORIGIN = "https://commercial-land-trade-alert.buylife.xyz";
const CURRENT = readFileSync(new URL("../extension/web-bridge.js", import.meta.url), "utf8");
// 옛 확장(v1.36 — 사용량 칸이 없던 판): 이 기능 커밋 바로 앞의 같은 파일
const LEGACY = execFileSync("git", ["show", "d877af5ac^:commercial-land-trade-alert/extension/web-bridge.js"], { encoding: "utf8" });

// web-bridge.js를 가짜 페이지·확장 안에서 실제로 돌려 ping 응답을 받는다
async function ping(source, { storage, usageReply = { pagesToday: 12, maxPages: 200, limitToday: false }, email, origin = ORIGIN, sameWindow = true }) {
  let handler;
  const sent = [];
  const posted = [];
  const win = {
    addEventListener: (type, fn) => { if (type === "message") handler = fn; },
    postMessage: (data) => posted.push(data),
  };
  const chrome = {
    storage: { local: { get: async () => ({ ...storage }) } },
    runtime: {
      getManifest: () => ({ version_name: "v1.37" }),
      sendMessage: async (msg) => { sent.push(JSON.parse(JSON.stringify(msg))); if (usageReply instanceof Error) throw usageReply; return usageReply; },
    },
  };
  vm.runInNewContext(source, { window: win, location: { origin }, chrome, String, Number });
  if (!handler) return { result: undefined, sent, posted };
  const data = { source: "clta-app", type: "ping", requestId: "r1" };
  if (email !== undefined) data.email = email;
  await handler({ source: sameWindow ? win : {}, origin: ORIGIN, data });
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  // vm 안에서 만든 객체는 프로토타입이 달라 깊은 비교가 어긋나므로 JSON으로 옮긴다(실제 postMessage도 복제 전달)
  const result = posted[0] ? JSON.parse(JSON.stringify(posted[0].result)) : undefined;
  return { result, sent, posted };
}

const CONNECTED = { extToken: "pat_" + "a".repeat(64), connectedEmail: "Owner@Example.com" };

test("계정 일치(대소문자 무시): 숫자 세 개만 담기고 화면은 ok", async () => {
  const { result, sent } = await ping(CURRENT, { storage: CONNECTED, email: "owner@example.com" });
  assert.deepEqual(result.usage, { pagesToday: 12, maxPages: 200, limitToday: false });
  assert.equal(result.usageAccount, "same");
  assert.deepEqual(sent, [{ type: "usage" }]);
  assert.deepEqual(readDailyUsage(result), { kind: "ok", pagesToday: 12, maxPages: 200, limitToday: false, percent: 6 });
});

test("계정 불일치: 확장에 묻지도 않고 숫자 없음, 화면은 mismatch(아무것도 안 그림)", async () => {
  const { result, sent } = await ping(CURRENT, { storage: CONNECTED, email: "other@example.com" });
  assert.equal(result.usage, null);
  assert.equal(result.usageAccount, "mismatch");
  assert.deepEqual(sent, []);
  assert.deepEqual(readDailyUsage(result), { kind: "mismatch" });
});

test("계정을 안 보낸 기존 ping 호출: 예전 칸 그대로, 숫자 없음", async () => {
  const { result, sent } = await ping(CURRENT, { storage: CONNECTED });
  assert.equal(result.ok, true);
  assert.equal(result.connected, true);
  assert.equal(result.email, "Owner@Example.com");
  assert.equal(result.version, "v1.37");
  assert.equal(result.usage, null);
  assert.equal(result.usageAccount, "mismatch");
  assert.deepEqual(sent, []);
});

test("연결 계정 이메일 미확인(토큰만 있음): 대조 불가라 숫자 없음", async () => {
  const { result, sent } = await ping(CURRENT, { storage: { extToken: CONNECTED.extToken, connectedEmail: null }, email: "" });
  assert.equal(result.usage, null);
  assert.equal(result.usageAccount, "mismatch");
  assert.deepEqual(sent, []);
});

test("같은 계정인데 확장 응답이 깨지거나 실패: unavailable(숫자 없음, 0 아님)", async () => {
  for (const usageReply of [new Error("closed"), { pagesToday: "3", maxPages: 200, limitToday: false }, null]) {
    const { result } = await ping(CURRENT, { storage: CONNECTED, email: "owner@example.com", usageReply });
    assert.equal(result.usage, null);
    assert.deepEqual(readDailyUsage(result), { kind: "unavailable" });
  }
});

test("실제 0페이지는 ok·0%로 그린다", async () => {
  const { result } = await ping(CURRENT, { storage: CONNECTED, email: "owner@example.com", usageReply: { pagesToday: 0, maxPages: 200, limitToday: false } });
  assert.deepEqual(readDailyUsage(result), { kind: "ok", pagesToday: 0, maxPages: 200, limitToday: false, percent: 0 });
});

test("옛 확장(v1.36 web-bridge 실제 코드): 칸이 없어 unknown — 0으로 그리지 않는다", async () => {
  const { result, sent } = await ping(LEGACY, { storage: CONNECTED, email: "owner@example.com" });
  assert.equal("usage" in result, false);
  assert.deepEqual(sent, []);
  assert.deepEqual(readDailyUsage(result), { kind: "unknown" });
});

test("출처 검사 유지: 다른 사이트·다른 창 메시지에는 응답하지 않는다", async () => {
  assert.equal((await ping(CURRENT, { storage: CONNECTED, email: "owner@example.com", origin: "https://evil.example" })).posted.length, 0);
  assert.equal((await ping(CURRENT, { storage: CONNECTED, email: "owner@example.com", sameWindow: false })).posted.length, 0);
});

test("판정 함수 경계: 응답 없음·연결 안 됨·100% 자르기", () => {
  assert.deepEqual(readDailyUsage(null), { kind: "missing" });
  assert.deepEqual(readDailyUsage({ ok: false }), { kind: "missing" });
  assert.deepEqual(readDailyUsage({ ok: true, connected: false, usage: null, usageAccount: "mismatch" }), { kind: "disconnected" });
  const v = readDailyUsage({ ok: true, connected: true, usageAccount: "same", usage: { pagesToday: 206, maxPages: 200, limitToday: true } });
  assert.equal(v.kind === "ok" && v.percent, 100);
  assert.equal(v.kind === "ok" && v.limitToday, true);
  // usageAccount가 "same"이 아니면 usage가 있어도 쓰지 않는다
  assert.deepEqual(readDailyUsage({ ok: true, connected: true, usageAccount: "mismatch", usage: { pagesToday: 1, maxPages: 200, limitToday: false } }), { kind: "mismatch" });
});

test("확장 usage 메시지는 숫자 세 개만 돌려주고 수집과 같은 한도 값을 쓴다", () => {
  const bg = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  const m = bg.match(/if \(msg\.type === "usage"\) \{([\s\S]*?)\n {6}\}/);
  assert.ok(m, "usage 처리부 없음");
  assert.match(m[1], /reply\(\{ pagesToday: [^}]*, maxPages: RULES\.maxPagesPerDay, limitToday: limitDate === today \}\)/);
  assert.doesNotMatch(m[1], /extToken|connectedEmail|log|settingsCache|lastResult/);
  assert.match(bg, /if \(\(await pagesToday\(\)\) >= RULES\.maxPagesPerDay\)/);
});

test("화면 문구는 0시 즉시 시작을 약속하지 않고, 컴포넌트는 로그인 계정을 보낸다", () => {
  const c = readFileSync(new URL("../src/components/dashboard/DailyUsage.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(c, /0시/);
  assert.match(c, /다음 예약 회차부터 다시 모아요/);
  assert.match(c, /askExtension<UsagePing>\("ping", 2500, \{ email \}\)/);
  const page = readFileSync(new URL("../src/app/(dashboard)/dashboard/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<DailyUsage email=\{user\.email \?\? ""\} \/>/);
});

test("계정이 바뀌면 새 응답 전에도 이전 계정 결과를 그리지 않는다(Mac 검수 경계)", () => {
  const c = readFileSync(new URL("../src/components/dashboard/DailyUsage.tsx", import.meta.url), "utf8");
  assert.match(c, /setAnswer\(\{ email, view: readDailyUsage\(p\) \}\)/);
  assert.match(c, /const view = answer && answer\.email === email \? answer\.view : null;/);
  assert.doesNotMatch(c, /setView\(/);
});

test("결과 화면(/results)도 같은 DailyUsage에 로그인 계정을 넘기고, 감춤 상태는 빈 칸을 남기지 않는다(2026-11-25)", () => {
  const r = readFileSync(new URL("../src/app/(dashboard)/results/page.tsx", import.meta.url), "utf8");
  assert.match(r, /import \{ DailyUsage \} from "@\/components\/dashboard\/DailyUsage";/);
  assert.match(r, /<div className="mb-4 empty:hidden">\s*<DailyUsage email=\{user\.email \?\? ""\} \/>\s*<\/div>/);
  // 기존 결과 화면 경로는 그대로
  assert.match(r, /const user = await requireUser\(\);/);
  assert.match(r, /<ResultsClient email=\{user\.email \?\? ""\} \/>/);
  assert.ok(r.indexOf("<DailyUsage") < r.indexOf("<ResultsClient"), "사용량 줄은 결과 표 위");
  // 화면 전용 사본을 만들지 않는다(계정 전환·늦은 응답 방어는 컴포넌트 한 곳)
  assert.doesNotMatch(r, /askExtension|readDailyUsage|useState/);
});
