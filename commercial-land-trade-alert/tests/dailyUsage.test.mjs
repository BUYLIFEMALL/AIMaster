// 오늘 수집 사용량 웹 표시(2026-11-24): 「모름」과 실제 0을 구분, 확장은 숫자만 넘김, 한도 판정은 기존 값 그대로
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readDailyUsage } from "../src/lib/dailyUsage.ts";

test("확장 응답 없음·ok 아님은 missing", () => {
  assert.deepEqual(readDailyUsage(null), { kind: "missing" });
  assert.deepEqual(readDailyUsage(undefined), { kind: "missing" });
  assert.deepEqual(readDailyUsage({ ok: false, connected: true, usage: { pagesToday: 3, maxPages: 200, limitToday: false } }), { kind: "missing" });
});

test("연결 안 된 확장은 disconnected", () => {
  assert.deepEqual(readDailyUsage({ ok: true, connected: false }), { kind: "disconnected" });
});

test("옛 확장(usage 없음)·잘못된 값은 unknown — 0으로 그리지 않는다", () => {
  assert.deepEqual(readDailyUsage({ ok: true, connected: true }), { kind: "unknown" });
  assert.deepEqual(readDailyUsage({ ok: true, connected: true, usage: null }), { kind: "unknown" });
  for (const usage of [
    { pagesToday: "3", maxPages: 200, limitToday: false },
    { pagesToday: -1, maxPages: 200, limitToday: false },
    { pagesToday: 1.5, maxPages: 200, limitToday: false },
    { pagesToday: 3, maxPages: 0, limitToday: false },
    { pagesToday: 3, maxPages: 200 },
  ]) assert.equal(readDailyUsage({ ok: true, connected: true, usage }).kind, "unknown", JSON.stringify(usage));
});

test("실제 0페이지는 ok·0%", () => {
  assert.deepEqual(readDailyUsage({ ok: true, connected: true, usage: { pagesToday: 0, maxPages: 200, limitToday: false } }),
    { kind: "ok", pagesToday: 0, maxPages: 200, limitToday: false, percent: 0 });
});

test("한도 도달·초과는 100%로 자르고 limitToday는 확장 값 그대로", () => {
  const v = readDailyUsage({ ok: true, connected: true, usage: { pagesToday: 206, maxPages: 200, limitToday: true } });
  assert.equal(v.kind, "ok");
  assert.equal(v.percent, 100);
  assert.equal(v.limitToday, true);
  const w = readDailyUsage({ ok: true, connected: true, usage: { pagesToday: 59, maxPages: 200, limitToday: false } });
  assert.equal(w.percent, 30);
});

test("확장 usage 메시지는 숫자 세 개만 돌려주고 수집과 같은 한도 값을 쓴다", () => {
  const bg = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  const m = bg.match(/if \(msg\.type === "usage"\) \{([\s\S]*?)\n {6}\}/);
  assert.ok(m, "usage 처리부 없음");
  const body = m[1];
  assert.match(body, /reply\(\{ pagesToday: [^}]*, maxPages: RULES\.maxPagesPerDay, limitToday: limitDate === today \}\)/);
  assert.doesNotMatch(body, /extToken|connectedEmail|log|settingsCache|lastResult/);
  // 수집 쪽 한도 판정은 그대로
  assert.match(bg, /if \(\(await pagesToday\(\)\) >= RULES\.maxPagesPerDay\)/);
});

test("web-bridge ping은 출처 제한을 유지하고 usage를 숫자만 골라 담는다(실패 시 null)", () => {
  const wb = readFileSync(new URL("../extension/web-bridge.js", import.meta.url), "utf8");
  assert.match(wb, /if \(location\.origin !== "https:\/\/commercial-land-trade-alert\.buylife\.xyz"\) return;/);
  assert.match(wb, /if \(event\.source !== window \|\| event\.origin !== location\.origin\) return;/);
  assert.match(wb, /let usage = null;/);
  assert.match(wb, /usage = \{ pagesToday: u\.pagesToday, maxPages: u\.maxPages, limitToday: u\.limitToday \}/);
  assert.match(wb, /catch \{ usage = null; \}/);
  assert.match(wb, /connected: !!extToken, email: connectedEmail \|\| null, usage \}/);
});
